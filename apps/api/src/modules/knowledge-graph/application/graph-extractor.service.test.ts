import { describe, it, expect, vi, beforeEach } from "vitest";
import { GraphExtractorService } from "./graph-extractor.service";
import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";

describe("GraphExtractorService", () => {
  let aiRuntime: AiRuntimePort;
  let service: GraphExtractorService;

  beforeEach(() => {
    aiRuntime = {
      chat: vi.fn(),
      chatStream: vi.fn(),
      embed: vi.fn(),
    } as unknown as AiRuntimePort;

    service = new GraphExtractorService(aiRuntime);
  });

  it("should extract @person and #project pattern entities from text", () => {
    const text =
      "Discussed the architectural vision with @Alex regarding #nova_assistant and #backend.";
    const results = service.extractEntitiesFromText(text);

    expect(results).toHaveLength(3);
    expect(results).toContainEqual({
      label: "Alex",
      entityType: "person",
      relationType: "mentions",
    });
    expect(results).toContainEqual({
      label: "nova assistant",
      entityType: "project",
      relationType: "belongs_to",
    });
    expect(results).toContainEqual({
      label: "backend",
      entityType: "project",
      relationType: "belongs_to",
    });
  });

  it("should combine pattern and LLM extracted entities when using LLM extraction", async () => {
    const text =
      "Working on project with @Sarah regarding #database optimization.";
    const mockLlmResponse = JSON.stringify([
      {
        label: "Vector Search",
        entityType: "topic",
        relationType: "references",
      },
    ]);

    vi.mocked(aiRuntime.chat).mockResolvedValue(mockLlmResponse);

    const results = await service.extractEntitiesWithLlm(text);
    expect(results.map((r) => r.label)).toContain("Sarah");
    expect(results.map((r) => r.label)).toContain("database");
    expect(results.map((r) => r.label)).toContain("Vector Search");
  });
});
