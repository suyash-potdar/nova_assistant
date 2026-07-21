import { AutomationRepository } from "../domain/automation.repository";
import { AutomationRule, ExecutionLog } from "../domain/automation-rule.entity";

export class AutomationEngineService {
  constructor(private automationRepo: AutomationRepository) {}

  async createRule(
    userId: string,
    rule: Omit<AutomationRule, "id" | "userId" | "createdAt">,
  ): Promise<AutomationRule> {
    return this.automationRepo.createRule({
      userId,
      ...rule,
    });
  }

  async listRules(userId: string): Promise<AutomationRule[]> {
    return this.automationRepo.findRulesByUserId(userId);
  }

  async toggleRule(id: string, enabled: boolean): Promise<void> {
    await this.automationRepo.updateRule(id, { enabled });
  }

  async deleteRule(id: string): Promise<void> {
    await this.automationRepo.deleteRule(id);
  }

  async getExecutionLogs(userId: string): Promise<ExecutionLog[]> {
    return this.automationRepo.findRecentExecutionLogs(userId, 50);
  }

  async triggerEvent(
    userId: string,
    triggerType: AutomationRule["triggerType"],
    eventPayload: { title?: string; path?: string; details?: string },
  ): Promise<void> {
    const rules = await this.automationRepo.findRulesByUserId(userId);
    const activeRules = rules.filter(
      (r) => r.enabled && r.triggerType === triggerType,
    );

    for (const rule of activeRules) {
      try {
        await this.executeRule(rule, eventPayload);
        await this.automationRepo.updateRule(rule.id, {
          lastRunAt: new Date(),
        });
        await this.automationRepo.createExecutionLog({
          userId,
          ruleId: rule.id,
          trigger: `${triggerType}:${eventPayload.title || eventPayload.path || "event"}`,
          action: rule.actionType,
          status: "success",
          details: `Executed rule "${rule.name}" for ${rule.actionType}`,
        });
      } catch (e: any) {
        await this.automationRepo.createExecutionLog({
          userId,
          ruleId: rule.id,
          trigger: triggerType,
          action: rule.actionType,
          status: "failure",
          details: `Rule "${rule.name}" failed: ${e?.message || String(e)}`,
        });
      }
    }
  }

  private async executeRule(
    rule: AutomationRule,
    payload: { title?: string; path?: string; details?: string },
  ): Promise<void> {
    switch (rule.actionType) {
      case "auto_index_document":
        // Simulated document vector indexing action
        break;
      case "create_summary_note":
        // Simulated auto summary note creation
        break;
      case "extract_knowledge_graph":
        // Simulated graph extraction action
        break;
    }
  }
}

export const AUTOMATION_ENGINE_SERVICE_TOKEN = "AutomationEngineService";
