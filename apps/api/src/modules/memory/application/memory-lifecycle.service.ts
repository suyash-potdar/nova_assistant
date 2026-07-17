import { MemoryRepository } from "../domain/memory.repository";
import { VectorMemoryRepository } from "../domain/vector-memory.repository";
import { Memory } from "../domain/memory.entity";

export class MemoryLifecycleService {
  constructor(
    private memoryRepo: MemoryRepository,
    private vectorMemoryRepo: VectorMemoryRepository
  ) {}

  calculateRetention(memory: Memory, now = new Date()): number {
    const tMs = now.getTime() - memory.recency.getTime();
    const tDays = Math.max(0, tMs / (1000 * 60 * 60 * 24));
    const strength = Math.max(0.1, memory.importance * memory.frequency);
    return Math.exp(-tDays / strength);
  }

  async processDecayCycle(userId: string): Promise<{ archivedCount: number }> {
    const activeMemories = await this.memoryRepo.findByUserId(userId, { status: "active" });
    let archivedCount = 0;
    const now = new Date();

    for (const memory of activeMemories) {
      const R = this.calculateRetention(memory, now);
      if (R < 0.15) {
        if (memory.verificationStatus !== "verified" || memory.importance < 0.3) {
          await this.memoryRepo.updateStatus(memory.id, "archived");
          try {
            await this.vectorMemoryRepo.delete(memory.id);
          } catch (e) {
            console.error(`Failed to prune active vector memory ${memory.id}:`, e);
          }
          archivedCount++;
        }
      }
    }

    return { archivedCount };
  }

  async reinforceMemory(id: string): Promise<void> {
    const memory = await this.memoryRepo.findById(id);
    if (!memory) return;

    const newFrequency = memory.frequency + 1;
    await this.memoryRepo.update(id, {
      frequency: newFrequency,
      recency: new Date()
    });
  }
}
export const MEMORY_LIFECYCLE_SERVICE_TOKEN = "MemoryLifecycleService";
