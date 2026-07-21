import { describe, it, expect, vi, beforeEach } from "vitest";
import { KnowledgeGraphService } from "./knowledge-graph.service";
import { GraphRepository } from "../domain/graph.repository";
import { GraphExtractorService } from "./graph-extractor.service";

describe("KnowledgeGraphService", () => {
  let graphRepo: GraphRepository;
  let extractor: GraphExtractorService;
  let service: KnowledgeGraphService;

  beforeEach(() => {
    graphRepo = {
      createNode: vi.fn(),
      findNodeById: vi.fn(),
      findNodeByLabel: vi.fn(),
      findNodesByUserId: vi.fn(),
      searchNodes: vi.fn(),
      createEdge: vi.fn(),
      findEdgesForNode: vi.fn(),
      findEdgesByUserId: vi.fn(),
      findEdge: vi.fn(),
    } as unknown as GraphRepository;

    extractor = {
      extractEntitiesFromText: vi.fn().mockReturnValue([]),
      extractEntitiesWithLlm: vi.fn().mockResolvedValue([]),
    } as unknown as GraphExtractorService;

    service = new KnowledgeGraphService(graphRepo, extractor);
  });

  it("should get or create node successfully", async () => {
    vi.mocked(graphRepo.findNodeByLabel).mockResolvedValue(null);
    const mockNode = {
      id: "node_1",
      userId: "user_1",
      entityType: "project" as const,
      label: "Nova",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    vi.mocked(graphRepo.createNode).mockResolvedValue(mockNode);

    const result = await service.getOrCreateNode("user_1", "Nova", "project");
    expect(result).toEqual(mockNode);
    expect(graphRepo.createNode).toHaveBeenCalledWith({
      userId: "user_1",
      label: "Nova",
      entityType: "project",
      sourceRefId: undefined,
      metadata: undefined,
    });
  });

  it("should link nodes and return edge", async () => {
    vi.mocked(graphRepo.findEdge).mockResolvedValue(null);
    const mockEdge = {
      id: "edge_1",
      userId: "user_1",
      sourceNodeId: "node_1",
      targetNodeId: "node_2",
      relationType: "relates_to" as const,
      weight: 1.0,
      createdAt: new Date(),
    };
    vi.mocked(graphRepo.createEdge).mockResolvedValue(mockEdge);

    const edge = await service.linkNodes(
      "user_1",
      "node_1",
      "node_2",
      "relates_to",
    );
    expect(edge).toEqual(mockEdge);
  });

  it("should ingest content entity and auto-link extracted child entities", async () => {
    const sourceNode = {
      id: "source_1",
      userId: "user_1",
      entityType: "note" as const,
      label: "My Note",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const targetNode = {
      id: "target_1",
      userId: "user_1",
      entityType: "person" as const,
      label: "Alex",
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    vi.mocked(graphRepo.findNodeByLabel)
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    vi.mocked(graphRepo.createNode)
      .mockResolvedValueOnce(sourceNode)
      .mockResolvedValueOnce(targetNode);
    vi.mocked(extractor.extractEntitiesFromText).mockReturnValue([
      { label: "Alex", entityType: "person", relationType: "mentions" },
    ]);

    const result = await service.ingestContentEntity(
      "user_1",
      "note",
      "ref_123",
      "My Note",
      "Met with @Alex",
    );
    expect(result).toEqual(sourceNode);
    expect(graphRepo.createEdge).toHaveBeenCalled();
  });
});
