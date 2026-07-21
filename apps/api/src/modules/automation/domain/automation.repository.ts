import {
  AutomationRule,
  WatchedFolder,
  ExecutionLog,
} from "./automation-rule.entity";

export interface AutomationRepository {
  // Rules
  createRule(
    rule: Omit<AutomationRule, "id" | "createdAt">,
  ): Promise<AutomationRule>;
  findRulesByUserId(userId: string): Promise<AutomationRule[]>;
  updateRule(id: string, updates: Partial<AutomationRule>): Promise<void>;
  deleteRule(id: string): Promise<void>;

  // Watched Folders
  createWatchedFolder(
    folder: Omit<WatchedFolder, "id" | "createdAt">,
  ): Promise<WatchedFolder>;
  findWatchedFoldersByUserId(userId: string): Promise<WatchedFolder[]>;
  deleteWatchedFolder(id: string): Promise<void>;

  // Execution Logs
  createExecutionLog(
    log: Omit<ExecutionLog, "id" | "timestamp">,
  ): Promise<ExecutionLog>;
  findRecentExecutionLogs(
    userId: string,
    limit?: number,
  ): Promise<ExecutionLog[]>;
}

export const AUTOMATION_REPOSITORY_TOKEN = "AutomationRepository";
