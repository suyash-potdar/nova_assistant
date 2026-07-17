import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryLifecycleService } from "./memory-lifecycle.service";
import { MemoryRepository } from "../domain/memory.repository";
import { VectorMemoryRepository } from "../domain/vector-memory.repository";
import { Memory } from "../domain/memory.entity";

describe("MemoryLifecycleService", () => {
  let memoryRepo: MemoryRepository;
  let vectorMemoryRepo: VectorMemoryRepository;
  let service: MemoryLifecycleService;

  beforeEach(() => {
    memoryRepo = {
      findById: vi.fn(),
      findByUserId: vi.fn(),
      create: vi.fn(),
      updateStatus: vi.fn(),
      updateContent: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    } as unknown as MemoryRepository;

    vectorMemoryRepo = {
      upsert: vi.fn(),
      search: vi.fn(),
      delete: vi.fn(),
    } as unknown as VectorMemoryRepository;

    service = new MemoryLifecycleService(memoryRepo, vectorMemoryRepo);
  });

  it("should calculate retention properly", () => {
    const memory: Memory = {
      id: "m1",
      userId: "u1",
      type: "semantic",
      content: "test fact",
      status: "active",
      importance: 0.8,
      confidence: 1.0,
      frequency: 2,
      recency: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
      source: "test",
      verificationStatus: "verified",
      semanticLinks: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const retention = service.calculateRetention(memory);
    // strength = 0.8 * 2 = 1.6
    // t = 2 days
    // R = e^(-2 / 1.6) = e^(-1.25) approx 0.286
    expect(retention).toBeCloseTo(0.287, 2);
  });

  it("should archive decaying active memories", async () => {
    const decayingMemory: Memory = {
      id: "m1",
      userId: "u1",
      type: "semantic",
      content: "test fact",
      status: "active",
      importance: 0.1, // very low strength
      confidence: 1.0,
      frequency: 1,
      recency: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000), // 20 days ago
      source: "test",
      verificationStatus: "unverified",
      semanticLinks: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.mocked(memoryRepo.findByUserId).mockResolvedValue([decayingMemory]);

    const result = await service.processDecayCycle("u1");
    expect(result.archivedCount).toBe(1);
    expect(memoryRepo.updateStatus).toHaveBeenCalledWith("m1", "archived");
    expect(vectorMemoryRepo.delete).toHaveBeenCalledWith("m1");
  });

  it("should reinforce memory by incrementing frequency and updating recency", async () => {
    const memory: Memory = {
      id: "m1",
      userId: "u1",
      type: "semantic",
      content: "test fact",
      status: "active",
      importance: 0.5,
      confidence: 1.0,
      frequency: 5,
      recency: new Date(),
      source: "test",
      verificationStatus: "verified",
      semanticLinks: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.mocked(memoryRepo.findById).mockResolvedValue(memory);

    await service.reinforceMemory("m1");
    expect(memoryRepo.update).toHaveBeenCalledWith("m1", {
      frequency: 6,
      recency: expect.any(Date),
    });
  });
});
