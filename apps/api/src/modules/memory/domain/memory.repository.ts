import { Memory } from "./memory.entity";

export interface MemoryRepository {
  findById(id: string): Promise<Memory | null>;
  findByUserId(
    userId: string,
    filters?: { status?: Memory["status"]; type?: Memory["type"] },
  ): Promise<Memory[]>;
  create(
    memory: Omit<Memory, "id" | "createdAt" | "updatedAt">,
  ): Promise<Memory>;
  updateStatus(id: string, status: Memory["status"]): Promise<void>;
  updateContent(id: string, content: string): Promise<void>;
  update(
    id: string,
    updates: Partial<Omit<Memory, "id" | "userId" | "createdAt" | "updatedAt">>,
  ): Promise<void>;
  delete(id: string): Promise<void>;
}

export const MEMORY_REPOSITORY_TOKEN = "MemoryRepository";
