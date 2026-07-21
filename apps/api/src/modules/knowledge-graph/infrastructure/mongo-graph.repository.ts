import { Db, Collection, ObjectId } from "mongodb";
import { GraphRepository } from "../domain/graph.repository";
import { GraphNode, EntityType } from "../domain/graph-node.entity";
import { GraphEdge, RelationType } from "../domain/graph-edge.entity";

interface NodeDocument {
  _id?: ObjectId;
  userId: ObjectId;
  entityType: EntityType;
  label: string;
  sourceRefId?: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

interface EdgeDocument {
  _id?: ObjectId;
  userId: ObjectId;
  sourceNodeId: ObjectId;
  targetNodeId: ObjectId;
  relationType: RelationType;
  weight: number;
  createdAt: Date;
}

export class MongoGraphRepository implements GraphRepository {
  private nodesCollection: Collection<NodeDocument>;
  private edgesCollection: Collection<EdgeDocument>;

  constructor(db: Db) {
    this.nodesCollection = db.collection<NodeDocument>("graph_nodes");
    this.edgesCollection = db.collection<EdgeDocument>("graph_edges");
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.nodesCollection.createIndex({ userId: 1, label: 1 }),
      this.nodesCollection.createIndex({ userId: 1, entityType: 1 }),
      this.nodesCollection.createIndex(
        { label: "text" },
        { name: "graph_nodes_text_idx", default_language: "english" },
      ),
      this.edgesCollection.createIndex({ sourceNodeId: 1 }),
      this.edgesCollection.createIndex({ targetNodeId: 1 }),
      this.edgesCollection.createIndex({
        sourceNodeId: 1,
        targetNodeId: 1,
        relationType: 1,
      }),
    ]);
  }

  async createNode(
    node: Omit<GraphNode, "id" | "createdAt" | "updatedAt">,
  ): Promise<GraphNode> {
    const now = new Date();
    const doc: NodeDocument = {
      userId: new ObjectId(node.userId),
      entityType: node.entityType,
      label: node.label,
      sourceRefId: node.sourceRefId,
      metadata: node.metadata,
      createdAt: now,
      updatedAt: now,
    };
    const res = await this.nodesCollection.insertOne(doc);
    return this.mapNodeToEntity({ ...doc, _id: res.insertedId });
  }

  async findNodeById(id: string): Promise<GraphNode | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await this.nodesCollection.findOne({ _id: new ObjectId(id) });
    return doc ? this.mapNodeToEntity(doc) : null;
  }

  async findNodeByLabel(
    userId: string,
    label: string,
    entityType?: EntityType,
  ): Promise<GraphNode | null> {
    if (!ObjectId.isValid(userId)) return null;
    const query: any = {
      userId: new ObjectId(userId),
      label: { $regex: `^${escapeRegex(label)}$`, $options: "i" },
    };
    if (entityType) query.entityType = entityType;

    const doc = await this.nodesCollection.findOne(query);
    return doc ? this.mapNodeToEntity(doc) : null;
  }

  async findNodesByUserId(
    userId: string,
    options?: { entityType?: EntityType; limit?: number },
  ): Promise<GraphNode[]> {
    if (!ObjectId.isValid(userId)) return [];
    const query: any = { userId: new ObjectId(userId) };
    if (options?.entityType) query.entityType = options.entityType;

    const cursor = this.nodesCollection.find(query).sort({ updatedAt: -1 });
    if (options?.limit) cursor.limit(options.limit);
    const docs = await cursor.toArray();
    return docs.map((d) => this.mapNodeToEntity(d));
  }

  async searchNodes(
    userId: string,
    query: string,
    limit = 20,
  ): Promise<GraphNode[]> {
    if (!ObjectId.isValid(userId) || !query.trim()) return [];
    const userObjId = new ObjectId(userId);
    const docs = await this.nodesCollection
      .find({
        userId: userObjId,
        $or: [
          { $text: { $search: query } },
          { label: { $regex: query, $options: "i" } },
        ],
      })
      .limit(limit)
      .toArray();

    return docs.map((d) => this.mapNodeToEntity(d));
  }

  async createEdge(
    edge: Omit<GraphEdge, "id" | "createdAt">,
  ): Promise<GraphEdge> {
    const now = new Date();
    const doc: EdgeDocument = {
      userId: new ObjectId(edge.userId),
      sourceNodeId: new ObjectId(edge.sourceNodeId),
      targetNodeId: new ObjectId(edge.targetNodeId),
      relationType: edge.relationType,
      weight: edge.weight ?? 1.0,
      createdAt: now,
    };
    const res = await this.edgesCollection.insertOne(doc);
    return this.mapEdgeToEntity({ ...doc, _id: res.insertedId });
  }

  async findEdgesForNode(nodeId: string): Promise<GraphEdge[]> {
    if (!ObjectId.isValid(nodeId)) return [];
    const objId = new ObjectId(nodeId);
    const docs = await this.edgesCollection
      .find({ $or: [{ sourceNodeId: objId }, { targetNodeId: objId }] })
      .toArray();
    return docs.map((d) => this.mapEdgeToEntity(d));
  }

  async findEdgesByUserId(userId: string, limit = 200): Promise<GraphEdge[]> {
    if (!ObjectId.isValid(userId)) return [];
    const docs = await this.edgesCollection
      .find({ userId: new ObjectId(userId) })
      .limit(limit)
      .toArray();
    return docs.map((d) => this.mapEdgeToEntity(d));
  }

  async findEdge(
    sourceNodeId: string,
    targetNodeId: string,
    relationType: RelationType,
  ): Promise<GraphEdge | null> {
    if (!ObjectId.isValid(sourceNodeId) || !ObjectId.isValid(targetNodeId))
      return null;
    const doc = await this.edgesCollection.findOne({
      sourceNodeId: new ObjectId(sourceNodeId),
      targetNodeId: new ObjectId(targetNodeId),
      relationType,
    });
    return doc ? this.mapEdgeToEntity(doc) : null;
  }

  private mapNodeToEntity(doc: NodeDocument): GraphNode {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      entityType: doc.entityType,
      label: doc.label,
      sourceRefId: doc.sourceRefId,
      metadata: doc.metadata,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  private mapEdgeToEntity(doc: EdgeDocument): GraphEdge {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      sourceNodeId: doc.sourceNodeId.toString(),
      targetNodeId: doc.targetNodeId.toString(),
      relationType: doc.relationType,
      weight: doc.weight,
      createdAt: doc.createdAt,
    };
  }
}

function escapeRegex(text: string): string {
  return text.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, "\\$&");
}
