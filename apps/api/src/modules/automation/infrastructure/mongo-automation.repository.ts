import { Db, Collection, ObjectId } from "mongodb";
import { AutomationRepository } from "../domain/automation.repository";
import {
  AutomationRule,
  WatchedFolder,
  ExecutionLog,
} from "../domain/automation-rule.entity";

interface RuleDocument {
  _id?: ObjectId;
  userId: ObjectId;
  name: string;
  enabled: boolean;
  triggerType: AutomationRule["triggerType"];
  triggerConfig: AutomationRule["triggerConfig"];
  actionType: AutomationRule["actionType"];
  actionConfig: Record<string, unknown>;
  lastRunAt?: Date;
  createdAt: Date;
}

interface FolderDocument {
  _id?: ObjectId;
  userId: ObjectId;
  path: string;
  enabled: boolean;
  autoIndex: boolean;
  createdAt: Date;
}

interface LogDocument {
  _id?: ObjectId;
  userId: ObjectId;
  ruleId?: ObjectId;
  trigger: string;
  action: string;
  status: "success" | "failure";
  details: string;
  timestamp: Date;
}

export class MongoAutomationRepository implements AutomationRepository {
  private rulesCol: Collection<RuleDocument>;
  private foldersCol: Collection<FolderDocument>;
  private logsCol: Collection<LogDocument>;

  constructor(db: Db) {
    this.rulesCol = db.collection<RuleDocument>("automation_rules");
    this.foldersCol = db.collection<FolderDocument>(
      "automation_watched_folders",
    );
    this.logsCol = db.collection<LogDocument>("automation_execution_logs");
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.rulesCol.createIndex({ userId: 1 }),
      this.foldersCol.createIndex({ userId: 1, path: 1 }, { unique: true }),
      this.logsCol.createIndex({ userId: 1, timestamp: -1 }),
    ]);
  }

  async createRule(
    rule: Omit<AutomationRule, "id" | "createdAt">,
  ): Promise<AutomationRule> {
    const doc: RuleDocument = {
      userId: new ObjectId(rule.userId),
      name: rule.name,
      enabled: rule.enabled,
      triggerType: rule.triggerType,
      triggerConfig: rule.triggerConfig,
      actionType: rule.actionType,
      actionConfig: rule.actionConfig,
      createdAt: new Date(),
    };
    const res = await this.rulesCol.insertOne(doc);
    return this.mapRule({ ...doc, _id: res.insertedId });
  }

  async findRulesByUserId(userId: string): Promise<AutomationRule[]> {
    if (!ObjectId.isValid(userId)) return [];
    const docs = await this.rulesCol
      .find({ userId: new ObjectId(userId) })
      .toArray();
    return docs.map((d) => this.mapRule(d));
  }

  async updateRule(
    id: string,
    updates: Partial<AutomationRule>,
  ): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    const setFields: any = {};
    if (updates.name !== undefined) setFields.name = updates.name;
    if (updates.enabled !== undefined) setFields.enabled = updates.enabled;
    if (updates.lastRunAt !== undefined)
      setFields.lastRunAt = updates.lastRunAt;

    await this.rulesCol.updateOne(
      { _id: new ObjectId(id) },
      { $set: setFields },
    );
  }

  async deleteRule(id: string): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.rulesCol.deleteOne({ _id: new ObjectId(id) });
  }

  async createWatchedFolder(
    folder: Omit<WatchedFolder, "id" | "createdAt">,
  ): Promise<WatchedFolder> {
    const doc: FolderDocument = {
      userId: new ObjectId(folder.userId),
      path: folder.path,
      enabled: folder.enabled,
      autoIndex: folder.autoIndex,
      createdAt: new Date(),
    };
    const res = await this.foldersCol.insertOne(doc);
    return this.mapFolder({ ...doc, _id: res.insertedId });
  }

  async findWatchedFoldersByUserId(userId: string): Promise<WatchedFolder[]> {
    if (!ObjectId.isValid(userId)) return [];
    const docs = await this.foldersCol
      .find({ userId: new ObjectId(userId) })
      .toArray();
    return docs.map((d) => this.mapFolder(d));
  }

  async deleteWatchedFolder(id: string): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.foldersCol.deleteOne({ _id: new ObjectId(id) });
  }

  async createExecutionLog(
    log: Omit<ExecutionLog, "id" | "timestamp">,
  ): Promise<ExecutionLog> {
    const doc: LogDocument = {
      userId: new ObjectId(log.userId),
      ruleId:
        log.ruleId && ObjectId.isValid(log.ruleId)
          ? new ObjectId(log.ruleId)
          : undefined,
      trigger: log.trigger,
      action: log.action,
      status: log.status,
      details: log.details,
      timestamp: new Date(),
    };
    const res = await this.logsCol.insertOne(doc);
    return this.mapLog({ ...doc, _id: res.insertedId });
  }

  async findRecentExecutionLogs(
    userId: string,
    limit = 50,
  ): Promise<ExecutionLog[]> {
    if (!ObjectId.isValid(userId)) return [];
    const docs = await this.logsCol
      .find({ userId: new ObjectId(userId) })
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
    return docs.map((d) => this.mapLog(d));
  }

  private mapRule(doc: RuleDocument): AutomationRule {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      name: doc.name,
      enabled: doc.enabled,
      triggerType: doc.triggerType,
      triggerConfig: doc.triggerConfig,
      actionType: doc.actionType,
      actionConfig: doc.actionConfig,
      lastRunAt: doc.lastRunAt,
      createdAt: doc.createdAt,
    };
  }

  private mapFolder(doc: FolderDocument): WatchedFolder {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      path: doc.path,
      enabled: doc.enabled,
      autoIndex: doc.autoIndex,
      createdAt: doc.createdAt,
    };
  }

  private mapLog(doc: LogDocument): ExecutionLog {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      ruleId: doc.ruleId?.toString(),
      trigger: doc.trigger,
      action: doc.action,
      status: doc.status,
      details: doc.details,
      timestamp: doc.timestamp,
    };
  }
}
