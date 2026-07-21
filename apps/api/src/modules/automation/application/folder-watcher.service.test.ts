import { describe, it, expect, vi, beforeEach } from "vitest";
import { FolderWatcherService } from "./folder-watcher.service";
import { AutomationRepository } from "../domain/automation.repository";
import fs from "fs";

vi.mock("fs");

describe("FolderWatcherService", () => {
  let automationRepo: AutomationRepository;
  let service: FolderWatcherService;

  beforeEach(() => {
    automationRepo = {
      createRule: vi.fn(),
      findRulesByUserId: vi.fn(),
      updateRule: vi.fn(),
      deleteRule: vi.fn(),
      createWatchedFolder: vi.fn(),
      findWatchedFoldersByUserId: vi.fn(),
      deleteWatchedFolder: vi.fn(),
      createExecutionLog: vi.fn(),
      findRecentExecutionLogs: vi.fn(),
    };

    service = new FolderWatcherService(automationRepo);
  });

  it("should add watched folder if directory exists", async () => {
    vi.mocked(fs.existsSync).mockReturnValue(true);
    vi.mocked(fs.watch).mockReturnValue({ close: vi.fn() } as any);

    const mockFolder = {
      id: "folder_1",
      userId: "user_1",
      path: "d:\\test_dir",
      enabled: true,
      autoIndex: true,
      createdAt: new Date(),
    };
    vi.mocked(automationRepo.createWatchedFolder).mockResolvedValue(mockFolder);

    const result = await service.addWatchedFolder("user_1", "d:\\test_dir");
    expect(result).toEqual(mockFolder);
    expect(automationRepo.createWatchedFolder).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: "user_1",
        path: expect.stringContaining("test_dir"),
      }),
    );
  });
});
