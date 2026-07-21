import { Db } from "mongodb";
import container from "../../shared/di/container";
import { MongoWorkspaceRepository } from "./infrastructure/mongo-workspace.repository";
import { RepositoryIndexerService } from "./application/repository-indexer.service";
import { WorkspaceContextService } from "./application/workspace-context.service";

export async function registerWorkspaceModule(db: Db): Promise<void> {
  const repo = new MongoWorkspaceRepository(db);
  await repo.ensureIndexes();
  container.register("WorkspaceRepository", repo);

  const indexer = new RepositoryIndexerService(repo);
  container.register("RepositoryIndexerService", indexer);

  const contextService = new WorkspaceContextService(repo, db);
  container.register("WorkspaceContextService", contextService);
}

export * from "./application/workspace-context.service";
export * from "./application/repository-indexer.service";
export * from "./domain/workspace-snapshot.entity";
export * from "./domain/codebase-index.entity";
export * from "./presentation/workspace.routes";
