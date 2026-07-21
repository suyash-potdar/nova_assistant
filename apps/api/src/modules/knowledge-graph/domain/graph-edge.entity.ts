export type RelationType =
  | "relates_to"
  | "references"
  | "created_for"
  | "depends_on"
  | "mentions"
  | "belongs_to";

export interface GraphEdge {
  id: string;
  userId: string;
  sourceNodeId: string;
  targetNodeId: string;
  relationType: RelationType;
  weight: number; // 0.1 to 1.0
  createdAt: Date;
}
