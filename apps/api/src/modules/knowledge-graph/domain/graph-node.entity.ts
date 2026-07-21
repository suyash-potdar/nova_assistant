export type EntityType =
  | "project"
  | "note"
  | "task"
  | "person"
  | "document"
  | "conversation"
  | "memory"
  | "topic";

export interface GraphNode {
  id: string;
  userId: string;
  entityType: EntityType;
  label: string;
  sourceRefId?: string; // e.g. ObjectId string of original note/task/doc
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}
