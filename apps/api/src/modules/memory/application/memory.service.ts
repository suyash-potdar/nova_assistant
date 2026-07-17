import { MemoryRepository } from "../domain/memory.repository";
import { VectorMemoryRepository } from "../domain/vector-memory.repository";
import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";
import { Memory } from "../domain/memory.entity";
import { NotFoundError } from "../../../shared/errors/app-error";

export class MemoryService {
  constructor(
    private memoryRepo: MemoryRepository,
    private vectorMemoryRepo: VectorMemoryRepository,
    private aiRuntime: AiRuntimePort,
  ) {}

  async proposeMemory(
    userId: string,
    content: string,
    type: Memory["type"],
  ): Promise<Memory> {
    return this.memoryRepo.create({
      userId,
      content,
      type,
      status: "proposed",
      importance: 0.5,
    });
  }

  async getMemories(
    userId: string,
    status?: Memory["status"],
  ): Promise<Memory[]> {
    return this.memoryRepo.findByUserId(userId, { status });
  }

  async confirmMemory(id: string): Promise<void> {
    const memory = await this.memoryRepo.findById(id);
    if (!memory) {
      throw new NotFoundError("Memory not found");
    }

    await this.memoryRepo.updateStatus(id, "active");

    try {
      const vector = await this.aiRuntime.embed(memory.content);
      await this.vectorMemoryRepo.upsert(
        {
          id: memory.id,
          userId: memory.userId,
          content: memory.content,
        },
        vector,
      );
    } catch (err) {
      console.error("Failed to index memory in vector store:", err);
    }
  }

  async updateMemoryContent(id: string, content: string): Promise<void> {
    const memory = await this.memoryRepo.findById(id);
    if (!memory) {
      throw new NotFoundError("Memory not found");
    }

    await this.memoryRepo.updateContent(id, content);

    if (memory.status === "active") {
      try {
        const vector = await this.aiRuntime.embed(content);
        await this.vectorMemoryRepo.upsert(
          {
            id: memory.id,
            userId: memory.userId,
            content,
          },
          vector,
        );
      } catch (err) {
        console.error("Failed to update vector memory:", err);
      }
    }
  }

  async deleteMemory(id: string): Promise<void> {
    const memory = await this.memoryRepo.findById(id);
    if (!memory) {
      throw new NotFoundError("Memory not found");
    }

    await this.memoryRepo.delete(id);

    if (memory.status === "active") {
      try {
        await this.vectorMemoryRepo.delete(id);
      } catch (e) {
        console.error("Failed to delete vector memory:", e);
      }
    }
  }

  async searchRelevantMemories(
    userId: string,
    queryText: string,
    limit = 4,
  ): Promise<string[]> {
    try {
      const queryVector = await this.aiRuntime.embed(queryText);
      const matches = await this.vectorMemoryRepo.search(
        userId,
        queryVector,
        limit,
      );
      return matches.map((m) => m.content);
    } catch (e) {
      console.error("Failed to search relevant memories:", e);
      return [];
    }
  }
}

export const MEMORY_SERVICE_TOKEN = "MemoryService";
