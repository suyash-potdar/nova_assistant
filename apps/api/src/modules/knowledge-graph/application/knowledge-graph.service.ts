import { GraphRepository } from "../domain/graph.repository";
import { GraphNode, EntityType } from "../domain/graph-node.entity";
import { GraphEdge, RelationType } from "../domain/graph-edge.entity";
import { GraphExtractorService } from "./graph-extractor.service";

export interface GraphData {
  nodes: GraphNode[];
  edges: GraphEdge[];
}

export class KnowledgeGraphService {
  constructor(
    private graphRepo: GraphRepository,
    private extractor: GraphExtractorService,
    private db?: import("mongodb").Db,
  ) {}

  async getOrCreateNode(
    userId: string,
    label: string,
    entityType: EntityType,
    sourceRefId?: string,
    metadata?: Record<string, unknown>,
  ): Promise<GraphNode> {
    const existing = await this.graphRepo.findNodeByLabel(
      userId,
      label,
      entityType,
    );
    if (existing) {
      if (sourceRefId && !existing.sourceRefId) {
        // update reference id if not set
      }
      return existing;
    }

    return this.graphRepo.createNode({
      userId,
      label,
      entityType,
      sourceRefId,
      metadata,
    });
  }

  async linkNodes(
    userId: string,
    sourceNodeId: string,
    targetNodeId: string,
    relationType: RelationType,
    weight = 1.0,
  ): Promise<GraphEdge> {
    const existing = await this.graphRepo.findEdge(
      sourceNodeId,
      targetNodeId,
      relationType,
    );
    if (existing) return existing;

    return this.graphRepo.createEdge({
      userId,
      sourceNodeId,
      targetNodeId,
      relationType,
      weight,
    });
  }

  async ingestContentEntity(
    userId: string,
    sourceType: EntityType,
    sourceRefId: string,
    label: string,
    content: string,
  ): Promise<GraphNode> {
    // 1. Create/find source node
    const sourceNode = await this.getOrCreateNode(
      userId,
      label,
      sourceType,
      sourceRefId,
    );

    // 2. Extract entities from label + content
    const fullText = `${label}\n${content}`;
    const extracted = this.extractor.extractEntitiesFromText(fullText);

    // 3. Link each extracted entity to source node
    for (const item of extracted) {
      const targetNode = await this.getOrCreateNode(
        userId,
        item.label,
        item.entityType,
      );
      await this.linkNodes(
        userId,
        sourceNode.id,
        targetNode.id,
        item.relationType,
      );
    }

    return sourceNode;
  }

  async syncAllDatabaseEntities(
    db?: import("mongodb").Db,
  ): Promise<{ count: number }> {
    const targetDb = db || this.db;
    if (!targetDb) return { count: 0 };
    let count = 0;
    try {
      // 1. Sync Notes
      const notes = await targetDb.collection("notes").find({}).toArray();
      for (const n of notes) {
        const userIdStr = n.userId?.toString();
        if (userIdStr && n.title) {
          await this.ingestContentEntity(
            userIdStr,
            "note",
            n._id.toString(),
            n.title,
            `${n.title}\n${n.content || ""}`,
          );
          count++;
        }
      }

      // 2. Sync Tasks
      const tasks = await targetDb.collection("tasks").find({}).toArray();
      for (const t of tasks) {
        const userIdStr = t.userId?.toString();
        if (userIdStr && t.title) {
          await this.ingestContentEntity(
            userIdStr,
            "task",
            t._id.toString(),
            t.title,
            t.title,
          );
          count++;
        }
      }

      // 3. Sync Documents
      const docs = await targetDb.collection("documents").find({}).toArray();
      for (const d of docs) {
        const userIdStr = d.userId?.toString();
        if (userIdStr && d.filename) {
          await this.ingestContentEntity(
            userIdStr,
            "document",
            d._id.toString(),
            d.filename,
            d.filename,
          );
          count++;
        }
      }

      // 4. Sync Memories
      const memories = await targetDb
        .collection("memories")
        .find({ status: "active" })
        .toArray();
      for (const m of memories) {
        const userIdStr = m.userId?.toString();
        if (userIdStr && m.content) {
          await this.ingestContentEntity(
            userIdStr,
            "memory",
            m._id.toString(),
            m.content.substring(0, 40) + "...",
            m.content,
          );
          count++;
        }
      }
    } catch (e) {
      console.error("[KnowledgeGraph] Sync database entities failed:", e);
    }

    console.log(
      `[KnowledgeGraph] Synced ${count} existing workspace items into the graph.`,
    );
    return { count };
  }

  async getGraphData(
    userId: string,
    centerNodeId?: string,
    depth = 2,
    limit = 100,
  ): Promise<GraphData> {
    if (centerNodeId) {
      // Neighborhood traversal
      const visitedNodeIds = new Set<string>([centerNodeId]);
      const edgesList: GraphEdge[] = [];
      let currentLevel = [centerNodeId];

      for (let d = 0; d < depth; d++) {
        const nextLevel: string[] = [];
        for (const nodeId of currentLevel) {
          const edges = await this.graphRepo.findEdgesForNode(nodeId);
          for (const edge of edges) {
            if (!edgesList.some((e) => e.id === edge.id)) {
              edgesList.push(edge);
            }
            const otherId =
              edge.sourceNodeId === nodeId
                ? edge.targetNodeId
                : edge.sourceNodeId;
            if (!visitedNodeIds.has(otherId)) {
              visitedNodeIds.add(otherId);
              nextLevel.push(otherId);
            }
          }
        }
        currentLevel = nextLevel;
        if (visitedNodeIds.size >= limit) break;
      }

      const nodes: GraphNode[] = [];
      for (const id of Array.from(visitedNodeIds)) {
        const n = await this.graphRepo.findNodeById(id);
        if (n) nodes.push(n);
      }

      return { nodes, edges: edgesList };
    }

    // Full / default user graph
    const nodes = await this.graphRepo.findNodesByUserId(userId, { limit });
    const edges = await this.graphRepo.findEdgesByUserId(userId, limit * 2);
    return { nodes, edges };
  }

  async searchGraph(userId: string, query: string): Promise<GraphData> {
    const matchingNodes = await this.graphRepo.searchNodes(userId, query, 10);
    if (matchingNodes.length === 0) return { nodes: [], edges: [] };

    const nodeIds = new Set<string>(matchingNodes.map((n) => n.id));
    const edgesList: GraphEdge[] = [];

    for (const node of matchingNodes) {
      const edges = await this.graphRepo.findEdgesForNode(node.id);
      for (const edge of edges) {
        if (!edgesList.some((e) => e.id === edge.id)) {
          edgesList.push(edge);
        }
        nodeIds.add(edge.sourceNodeId);
        nodeIds.add(edge.targetNodeId);
      }
    }

    const nodes: GraphNode[] = [];
    for (const id of Array.from(nodeIds)) {
      const n = await this.graphRepo.findNodeById(id);
      if (n) nodes.push(n);
    }

    return { nodes, edges: edgesList };
  }
}

export const KNOWLEDGE_GRAPH_SERVICE_TOKEN = "KnowledgeGraphService";
