import { WorkspaceSnapshot } from "./workspace-snapshot.entity";
import { CodebaseIndex } from "./codebase-index.entity";

export interface WorkspaceRepository {
  // Snapshots
  createSnapshot(
    snapshot: Omit<WorkspaceSnapshot, "id" | "timestamp">,
  ): Promise<WorkspaceSnapshot>;
  findRecentSnapshots(
    userId: string,
    limit?: number,
  ): Promise<WorkspaceSnapshot[]>;
  findLatestSnapshotForProject(
    userId: string,
    projectId: string,
  ): Promise<WorkspaceSnapshot | null>;

  // Codebase Indexes
  saveCodebaseIndex(
    index: Omit<CodebaseIndex, "id" | "indexedAt">,
  ): Promise<CodebaseIndex>;
  findCodebaseIndexByPath(
    userId: string,
    repoPath: string,
  ): Promise<CodebaseIndex | null>;
  findCodebaseIndexesByUserId(userId: string): Promise<CodebaseIndex[]>;
}

export const WORKSPACE_REPOSITORY_TOKEN = "WorkspaceRepository";
