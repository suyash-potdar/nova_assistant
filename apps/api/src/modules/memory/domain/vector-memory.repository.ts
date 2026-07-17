export interface VectorMemory {
  id: string;
  userId: string;
  content: string;
}

export interface VectorMemoryRepository {
  upsert(memory: VectorMemory, vector: number[]): Promise<void>;
  search(
    userId: string,
    queryVector: number[],
    limit?: number,
  ): Promise<{ memoryId: string; content: string; score: number }[]>;
  delete(memoryId: string): Promise<void>;
}

export const VECTOR_MEMORY_REPOSITORY_TOKEN = "VectorMemoryRepository";
