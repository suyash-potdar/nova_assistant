import { describe, it, expect, vi, beforeEach } from "vitest";
import { ReflectionService } from "./reflection.service";

describe("ReflectionService", () => {
  let reflectionService: ReflectionService;
  let mockDb: any;
  let mockAiRuntime: any;
  let mockMemoryService: any;

  beforeEach(() => {
    mockDb = {
      collection: vi.fn().mockReturnValue({
        distinct: vi.fn().mockResolvedValue([]),
        find: vi.fn().mockReturnValue({
          sort: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          toArray: vi.fn().mockResolvedValue([
            { role: "user", content: "I am working on a TypeScript project" },
            { role: "assistant", content: "That sounds like a great project!" },
            {
              role: "user",
              content: "It involves building a local AI assistant",
            },
          ]),
        }),
      }),
    };

    mockAiRuntime = {
      chat: vi
        .fn()
        .mockResolvedValue(
          "User is building a local AI assistant in TypeScript",
        ),
      chatStream: vi.fn(),
      embed: vi.fn(),
    };

    mockMemoryService = {
      getMemories: vi.fn().mockResolvedValue([]),
      proposeMemory: vi.fn().mockResolvedValue({}),
    };

    reflectionService = new ReflectionService(
      mockDb,
      mockAiRuntime,
      mockMemoryService,
    );
  });

  it("should return 0 if userId is invalid", async () => {
    const count = await reflectionService.runReflection("invalid-id");
    expect(count).toBe(0);
  });

  it("should call the LLM with a reflection prompt", async () => {
    const count = await reflectionService.runReflection(
      "507f1f77bcf86cd799439011",
    );
    expect(mockAiRuntime.chat).toHaveBeenCalled();
    expect(count).toBeGreaterThan(0);
  });

  it("should propose synthesised insights as semantic memories", async () => {
    await reflectionService.runReflection("507f1f77bcf86cd799439011");
    expect(mockMemoryService.proposeMemory).toHaveBeenCalledWith(
      "507f1f77bcf86cd799439011",
      expect.any(String),
      "semantic",
    );
  });

  it("should return 0 when LLM responds with NONE", async () => {
    mockAiRuntime.chat.mockResolvedValue("NONE");
    const count = await reflectionService.runReflection(
      "507f1f77bcf86cd799439011",
    );
    expect(count).toBe(0);
    expect(mockMemoryService.proposeMemory).not.toHaveBeenCalled();
  });

  it("should return 0 when fewer than 3 messages exist", async () => {
    mockDb.collection.mockReturnValue({
      distinct: vi.fn().mockResolvedValue([]),
      find: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        toArray: vi.fn().mockResolvedValue([{ role: "user", content: "Hi" }]),
      }),
    });
    const count = await reflectionService.runReflection(
      "507f1f77bcf86cd799439011",
    );
    expect(count).toBe(0);
  });
});
