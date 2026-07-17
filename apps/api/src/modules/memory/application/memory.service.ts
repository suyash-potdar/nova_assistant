import { MemoryRepository } from "../domain/memory.repository";
import { VectorMemoryRepository } from "../domain/vector-memory.repository";
import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";
import { Memory } from "../domain/memory.entity";
import { NotFoundError } from "../../../shared/errors/app-error";
import { ContradictionDetectorService } from "./contradiction-detector.service";
import { MemoryLifecycleService } from "./memory-lifecycle.service";

export class MemoryService {
  constructor(
    private memoryRepo: MemoryRepository,
    private vectorMemoryRepo: VectorMemoryRepository,
    private aiRuntime: AiRuntimePort,
    private contradictionDetector: ContradictionDetectorService,
    private lifecycleService: MemoryLifecycleService
  ) {}

  async proposeMemory(
    userId: string,
    content: string,
    type: Memory["type"],
  ): Promise<Memory> {
    const vector = await this.aiRuntime.embed(content).catch(() => []);
    let closestMatch: Memory | null = null;
    if (vector.length > 0) {
      const matches = await this.vectorMemoryRepo.search(userId, vector, 1);
      if (matches.length > 0) {
        closestMatch = await this.memoryRepo.findById(matches[0].memoryId);
      }
    }

    if (closestMatch && closestMatch.status === "active") {
      const check = await this.contradictionDetector.detectRelation(content, closestMatch);
      if (check.relation === "duplicate") {
        await this.lifecycleService.reinforceMemory(closestMatch.id);
        const updated = await this.memoryRepo.findById(closestMatch.id);
        return updated!;
      } else if (check.relation === "contradiction") {
        await this.memoryRepo.update(closestMatch.id, { status: "contradiction" });
        const now = new Date();
        return this.memoryRepo.create({
          userId,
          content,
          type,
          status: "proposed",
          importance: 0.5,
          confidence: 0.8,
          frequency: 1,
          recency: now,
          source: "direct",
          verificationStatus: "unverified",
          semanticLinks: [
            { targetMemoryId: closestMatch.id, relationType: "contradicts" }
          ]
        });
      }
    }

    const now = new Date();
    return this.memoryRepo.create({
      userId,
      content,
      type,
      status: "proposed",
      importance: 0.5,
      confidence: 1.0,
      frequency: 1,
      recency: now,
      source: "direct",
      verificationStatus: "unverified",
      semanticLinks: []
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

    const contradictionLink = memory.semanticLinks.find(l => l.relationType === "contradicts");
    if (contradictionLink) {
      await this.memoryRepo.updateStatus(contradictionLink.targetMemoryId, "archived");
      try {
        await this.vectorMemoryRepo.delete(contradictionLink.targetMemoryId);
      } catch (e) {
        console.error("Failed to archive vector memory on resolution:", e);
      }
    }

    await this.memoryRepo.update(id, {
      status: "active",
      verificationStatus: "verified"
    });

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

  async resolveContradiction(
    userId: string,
    memoryId: string,
    resolution: "keep_new" | "keep_old" | "merge",
    mergedContent?: string
  ): Promise<void> {
    const memory = await this.memoryRepo.findById(memoryId);
    if (!memory || memory.userId !== userId) {
      throw new NotFoundError("Memory not found");
    }

    const contradictionLink = memory.semanticLinks.find(l => l.relationType === "contradicts");
    if (!contradictionLink) return;

    const oldMemoryId = contradictionLink.targetMemoryId;

    if (resolution === "keep_new") {
      await this.confirmMemory(memoryId);
    } else if (resolution === "keep_old") {
      await this.memoryRepo.updateStatus(oldMemoryId, "active");
      await this.memoryRepo.delete(memoryId);
    } else if (resolution === "merge" && mergedContent) {
      await this.memoryRepo.updateContent(oldMemoryId, mergedContent);
      await this.memoryRepo.update(oldMemoryId, { status: "active", verificationStatus: "verified" });
      try {
        const vector = await this.aiRuntime.embed(mergedContent);
        await this.vectorMemoryRepo.upsert(
          { id: oldMemoryId, userId, content: mergedContent },
          vector
        );
      } catch (err) {
        console.error("Failed to update vector on merge:", err);
      }
      await this.memoryRepo.delete(memoryId);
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

      for (const match of matches) {
        this.lifecycleService.reinforceMemory(match.memoryId).catch(e => {
          console.error("Failed to reinforce memory during search:", e);
        });
      }

      return matches.map((m) => m.content);
    } catch (e) {
      console.error("Failed to search relevant memories:", e);
      return [];
    }
  }
}

export const MEMORY_SERVICE_TOKEN = "MemoryService";
