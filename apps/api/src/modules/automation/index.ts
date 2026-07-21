import { Db } from "mongodb";
import container from "../../shared/di/container";
import { MongoAutomationRepository } from "./infrastructure/mongo-automation.repository";
import { FolderWatcherService } from "./application/folder-watcher.service";
import { AutomationEngineService } from "./application/automation-engine.service";

export async function registerAutomationModule(db: Db): Promise<void> {
  const repo = new MongoAutomationRepository(db);
  await repo.ensureIndexes();
  container.register("AutomationRepository", repo);

  const watcherService = new FolderWatcherService(repo);
  container.register("FolderWatcherService", watcherService);

  const engineService = new AutomationEngineService(repo);
  container.register("AutomationEngineService", engineService);
}

export * from "./application/automation-engine.service";
export * from "./application/folder-watcher.service";
export * from "./domain/automation-rule.entity";
export * from "./presentation/automation.routes";
