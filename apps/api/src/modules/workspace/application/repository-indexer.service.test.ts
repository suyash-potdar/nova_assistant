import { describe, it, expect, vi, beforeEach } from "vitest";
import { RepositoryIndexerService } from "./repository-indexer.service";
import { WorkspaceRepository } from "../domain/workspace.repository";
import fs from "fs";

vi.mock("fs");

describe("RepositoryIndexerService", () => {
  let workspaceRepo: WorkspaceRepository;
  let service: RepositoryIndexerService;

  beforeEach(() => {
    workspaceRepo = {
      createSnapshot: vi.fn(),
      findRecentSnapshots: vi.fn(),
      findLatestSnapshotForProject: vi.fn(),
      saveCodebaseIndex: vi.fn(),
      findCodebaseIndexByPath: vi.fn(),
      findCodebaseIndexesByUserId: vi.fn(),
    };

    service = new RepositoryIndexerService(workspaceRepo);
  });

  it("should parse package.json and save codebase index", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.readFileSync).mockReturnValue(
      JSON.stringify({
        dependencies: { fastify: "^4.0.0", mongodb: "^6.0.0" },
      }),
    );
    vi.mocked(fs.readdirSync).mockReturnValue([]);

    const mockIndex = {
      id: "index_1",
      userId: "user_1",
      repoPath: "d:\\Project\\nova_assistant",
      repoName: "nova_assistant",
      branch: "main",
      fileTreeSummary: "",
      keyDependencies: ["fastify", "mongodb"],
      indexedAt: new Date(),
    };

    vi.mocked(workspaceRepo.saveCodebaseIndex).mockResolvedValue(mockIndex);

    const result = await service.indexRepository(
      "user_1",
      "d:\\Project\\nova_assistant",
      "nova_assistant",
    );
    expect(result).toEqual(mockIndex);
    expect(workspaceRepo.saveCodebaseIndex).toHaveBeenCalledWith(
      expect.objectContaining({
        repoName: "nova_assistant",
        keyDependencies: expect.arrayContaining(["fastify", "mongodb"]),
      }),
    );
  });
});
