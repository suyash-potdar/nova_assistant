import { GraphNode } from "./graph-node.entity";
import { GraphEdge } from "./graph-edge.entity";

export interface GraphRepository {
  // Nodes
  createNode(
    node: Omit<GraphNode, "id" | "createdAt" | "updatedAt">,
  ): Promise<GraphNode>;
  findNodeById(id: string): Promise<GraphNode | null>;
  findNodeByLabel(
    userId: string,
    label: string,
    entityType?: GraphNode["entityType"],
  ): Promise<GraphNode | null>;
  findNodesByUserId(
    userId: string,
    options?: { entityType?: GraphNode["entityType"]; limit?: number },
  ): Promise<GraphNode[]>;
  searchNodes(
    userId: string,
    query: string,
    limit?: number,
  ): Promise<GraphNode[]>;

  // Edges
  createEdge(edge: Omit<GraphEdge, "id" | "createdAt">): Promise<GraphEdge>;
  findEdgesForNode(nodeId: string): Promise<GraphEdge[]>;
  findEdgesByUserId(userId: string, limit?: number): Promise<GraphEdge[]>;
  findEdge(
    sourceNodeId: string,
    targetNodeId: string,
    relationType: GraphEdge["relationType"],
  ): Promise<GraphEdge | null>;
}

export const GRAPH_REPOSITORY_TOKEN = "GraphRepository";
