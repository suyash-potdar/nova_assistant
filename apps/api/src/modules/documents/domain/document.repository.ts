import { Document } from "./document.entity";

export interface DocumentRepository {
  findById(id: string): Promise<Document | null>;
  findByUserId(userId: string): Promise<Document[]>;
  create(doc: Omit<Document, "id" | "createdAt">): Promise<Document>;
  updateStatus(
    id: string,
    status: Document["status"],
    chunkCount?: number,
  ): Promise<void>;
  delete(id: string): Promise<void>;
}

export const DOCUMENT_REPOSITORY_TOKEN = "DocumentRepository";
