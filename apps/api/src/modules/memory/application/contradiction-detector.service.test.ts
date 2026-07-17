import { describe, it, expect, vi, beforeEach } from "vitest";
import { ContradictionDetectorService } from "./contradiction-detector.service";
import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";
import { Memory } from "../domain/memory.entity";

describe("ContradictionDetectorService", () => {
  let aiRuntime: AiRuntimePort;
  let service: ContradictionDetectorService;

  beforeEach(() => {
    aiRuntime = {
      chat: vi.fn(),
      chatStream: vi.fn(),
      embed: vi.fn(),
    } as unknown as AiRuntimePort;

    service = new ContradictionDetectorService(aiRuntime);
  });

  it("should detect a contradiction and return relation details", async () => {
    const existingMemory: Memory = {
      id: "m1",
      userId: "u1",
      type: "preference",
      content: "I prefer coffee in the morning.",
      status: "active",
      importance: 0.8,
      confidence: 1.0,
      frequency: 1,
      recency: new Date(),
      source: "test",
      verificationStatus: "verified",
      semanticLinks: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const mockLlmResponse = `
    {
      "relation": "contradiction",
      "explanation": "Proposed fact says they prefer tea instead of coffee now.",
      "mergedContent": "I prefer tea in the morning."
    }
    `;
    vi.mocked(aiRuntime.chat).mockResolvedValue(mockLlmResponse);

    const result = await service.detectRelation("Actually, I prefer tea in the morning now.", existingMemory);
    expect(result.relation).toBe("contradiction");
    expect(result.matchedMemoryId).toBe("m1");
    expect(result.mergedContent).toBe("I prefer tea in the morning.");
  });

  it("should return distinct if LLM output fails to parse", async () => {
    const existingMemory: Memory = {
      id: "m1",
      userId: "u1",
      type: "preference",
      content: "I prefer coffee in the morning.",
      status: "active",
      importance: 0.8,
      confidence: 1.0,
      frequency: 1,
      recency: new Date(),
      source: "test",
      verificationStatus: "verified",
      semanticLinks: [],
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.mocked(aiRuntime.chat).mockResolvedValue("invalid json output");

    const result = await service.detectRelation("I like soccer.", existingMemory);
    expect(result.relation).toBe("distinct");
  });
});
