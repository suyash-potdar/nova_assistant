import { describe, it, expect, vi, beforeEach } from "vitest";
import { AutomationEngineService } from "./automation-engine.service";
import { AutomationRepository } from "../domain/automation.repository";

describe("AutomationEngineService", () => {
  let automationRepo: AutomationRepository;
  let service: AutomationEngineService;

  beforeEach(() => {
    automationRepo = {
      createRule: vi.fn(),
      findRulesByUserId: vi.fn().mockResolvedValue([]),
      updateRule: vi.fn(),
      deleteRule: vi.fn(),
      createWatchedFolder: vi.fn(),
      findWatchedFoldersByUserId: vi.fn(),
      deleteWatchedFolder: vi.fn(),
      createExecutionLog: vi.fn(),
      findRecentExecutionLogs: vi.fn(),
    };

    service = new AutomationEngineService(automationRepo);
  });

  it("should create rule successfully", async () => {
    const mockRule = {
      id: "rule_1",
      userId: "user_1",
      name: "Auto Summary",
      enabled: true,
      triggerType: "file_created" as const,
      triggerConfig: {},
      actionType: "auto_index_document" as const,
      actionConfig: {},
      createdAt: new Date(),
    };
    vi.mocked(automationRepo.createRule).mockResolvedValue(mockRule);

    const result = await service.createRule("user_1", {
      name: "Auto Summary",
      enabled: true,
      triggerType: "file_created",
      triggerConfig: {},
      actionType: "auto_index_document",
      actionConfig: {},
    });

    expect(result).toEqual(mockRule);
  });

  it("should evaluate active rules and record execution log when event is triggered", async () => {
    const activeRule = {
      id: "rule_1",
      userId: "user_1",
      name: "Auto Indexer",
      enabled: true,
      triggerType: "file_created" as const,
      triggerConfig: {},
      actionType: "auto_index_document" as const,
      actionConfig: {},
      createdAt: new Date(),
    };

    vi.mocked(automationRepo.findRulesByUserId).mockResolvedValue([activeRule]);

    await service.triggerEvent("user_1", "file_created", {
      title: "specs.pdf",
    });
    expect(automationRepo.createExecutionLog).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "success",
        action: "auto_index_document",
      }),
    );
  });
});
