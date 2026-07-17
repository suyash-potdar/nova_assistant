import { describe, it, expect, vi, beforeEach } from "vitest";
import { MemoryService } from "./memory.service";
import { MemoryRepository } from "../domain/memory.repository";
import { VectorMemoryRepository } from "../domain/vector-memory.repository";
import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";
import { ContradictionDetectorService } from "./contradiction-detector.service";
import { MemoryLifecycleService } from "./memory-lifecycle.service";

describe("MemoryService", () => {
  let memoryRepo: MemoryRepository;
  let vectorMemoryRepo: VectorMemoryRepository;
  let aiRuntime: AiRuntimePort;
  let contradictionDetector: ContradictionDetectorService;
  let lifecycleService: MemoryLifecycleService;
  let memoryService: MemoryService;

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

    aiRuntime = {
      chat: vi.fn(),
      chatStream: vi.fn(),
      embed: vi.fn(),
    } as unknown as AiRuntimePort;

    contradictionDetector = {
      detectRelation: vi.fn().mockResolvedValue({ relation: "distinct" }),
    } as unknown as ContradictionDetectorService;

    lifecycleService = {
      calculateRetention: vi.fn(),
      processDecayCycle: vi.fn(),
      reinforceMemory: vi.fn(),
    } as unknown as MemoryLifecycleService;

    memoryService = new MemoryService(
      memoryRepo,
      vectorMemoryRepo,
      aiRuntime,
      contradictionDetector,
      lifecycleService,
    );
  });

  it("should create proposed memory successfully", async () => {
    const mockMemory = {
      id: "mem_1",
      userId: "user_1",
      content: "hello",
      type: "episodic" as const,
      status: "proposed" as const,
      importance: 0.5,
      confidence: 1.0,
      frequency: 1,
      recency: new Date(),
      source: "direct",
      verificationStatus: "unverified" as const,
      semanticLinks: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    vi.mocked(memoryRepo.create).mockResolvedValue(mockMemory);
    vi.mocked(aiRuntime.embed).mockResolvedValue([0.1]);
    vi.mocked(vectorMemoryRepo.search).mockResolvedValue([]);

    const result = await memoryService.proposeMemory(
      "user_1",
      "hello",
      "episodic",
    );
    expect(result).toEqual(mockMemory);
    expect(memoryRepo.create).toHaveBeenCalledWith({
      userId: "user_1",
      content: "hello",
      type: "episodic",
      status: "proposed",
      importance: 0.5,
      confidence: 1.0,
      frequency: 1,
      recency: expect.any(Date),
      source: "direct",
      verificationStatus: "unverified",
      semanticLinks: [],
    });
  });

  it("should confirm memory and index to vector store", async () => {
    const mockMemory = {
      id: "mem_1",
      userId: "user_1",
      content: "hello",
      type: "episodic" as const,
      status: "proposed" as const,
      importance: 0.5,
      confidence: 1.0,
      frequency: 1,
      recency: new Date(),
      source: "direct",
      verificationStatus: "unverified" as const,
      semanticLinks: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    vi.mocked(memoryRepo.findById).mockResolvedValue(mockMemory);
    vi.mocked(aiRuntime.embed).mockResolvedValue([0.1, 0.2]);

    await memoryService.confirmMemory("mem_1");

    expect(memoryRepo.update).toHaveBeenCalledWith("mem_1", {
      status: "active",
      verificationStatus: "verified",
    });
    expect(aiRuntime.embed).toHaveBeenCalledWith("hello");
    expect(vectorMemoryRepo.upsert).toHaveBeenCalledWith(
      {
        id: "mem_1",
        userId: "user_1",
        content: "hello",
      },
      [0.1, 0.2],
    );
  });
});
