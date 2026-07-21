export type TriggerType =
  | "file_created"
  | "note_created"
  | "task_completed"
  | "scheduled_cron";

export type ActionType =
  | "auto_index_document"
  | "create_summary_note"
  | "extract_knowledge_graph";

export interface AutomationRule {
  id: string;
  userId: string;
  name: string;
  enabled: boolean;
  triggerType: TriggerType;
  triggerConfig: { pathPattern?: string; cronExpression?: string };
  actionType: ActionType;
  actionConfig: Record<string, unknown>;
  lastRunAt?: Date;
  createdAt: Date;
}

export interface WatchedFolder {
  id: string;
  userId: string;
  path: string;
  enabled: boolean;
  autoIndex: boolean;
  createdAt: Date;
}

export interface ExecutionLog {
  id: string;
  userId: string;
  ruleId?: string;
  trigger: string;
  action: string;
  status: "success" | "failure";
  details: string;
  timestamp: Date;
}
