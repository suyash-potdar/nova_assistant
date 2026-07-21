import { describe, it, expect, vi, beforeEach } from "vitest";
import { WorkspaceContextService } from "./workspace-context.service";
import { WorkspaceRepository } from "../domain/workspace.repository";
import { Db } from "mongodb";

describe("WorkspaceContextService", () => {
  let workspaceRepo: WorkspaceRepository;
  let db: Db;
  let service: WorkspaceContextService;

  beforeEach(() => {
    workspaceRepo = {
      createSnapshot: vi.fn(),
      findRecentSnapshots: vi.fn().mockResolvedValue([]),
      findLatestSnapshotForProject: vi.fn().mockResolvedValue(null),
      saveCodebaseIndex: vi.fn(),
      findCodebaseIndexByPath: vi.fn(),
      findCodebaseIndexesByUserId: vi.fn(),
    };

    db = {
      collection: vi.fn().mockReturnValue({
        find: vi.fn().mockReturnValue({
          sort: vi.fn().mockReturnValue({
            limit: vi.fn().mockReturnValue({
              toArray: vi.fn().mockResolvedValue([]),
            }),
          }),
        }),
      }),
    } as unknown as Db;

    service = new WorkspaceContextService(workspaceRepo, db);
  });

  it("should record workspace snapshot", async () => {
    const mockSnapshot = {
      id: "snap_1",
      userId: "user_1",
      projectId: "proj_1",
      projectName: "Project Nova",
      openFiles: ["server.ts"],
      recentTaskIds: [],
      recentNoteIds: [],
      summary: "Working on server routes",
      timestamp: new Date(),
    };

    vi.mocked(workspaceRepo.createSnapshot).mockResolvedValue(mockSnapshot);

    const result = await service.recordSnapshot("user_1", {
      projectId: "proj_1",
      projectName: "Project Nova",
      openFiles: ["server.ts"],
      recentTaskIds: [],
      recentNoteIds: [],
      summary: "Working on server routes",
    });

    expect(result).toEqual(mockSnapshot);
    expect(workspaceRepo.createSnapshot).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user_1",
        projectName: "Project Nova",
      }),
    );
  });

  it("should generate context restoration packet", async () => {
    const packet = await service.restoreContext("507f1f77bcf86cd799439011");
    expect(packet).toHaveProperty("activeProjectName");
    expect(packet).toHaveProperty("restorationPrompt");
    expect(packet.restorationPrompt).toContain("Restored context");
  });
});
