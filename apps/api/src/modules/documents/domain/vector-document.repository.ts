export interface VectorDocumentChunk {
  id: string;
  userId: string;
  documentId: string;
  filename: string;
  text: string;
  chunkIndex: number;
}

export interface VectorDocumentRepository {
  upsertMany(chunks: VectorDocumentChunk[], vectors: number[][]): Promise<void>;
  search(
    userId: string,
    queryVector: number[],
    limit?: number,
  ): Promise<{ filename: string; text: string; score: number }[]>;
  deleteByDocumentId(documentId: string): Promise<void>;
}

export const VECTOR_DOCUMENT_REPOSITORY_TOKEN = "VectorDocumentRepository";
