import { Db, Collection, ObjectId } from "mongodb";
import { WorkspaceRepository } from "../domain/workspace.repository";
import { WorkspaceSnapshot } from "../domain/workspace-snapshot.entity";
import { CodebaseIndex } from "../domain/codebase-index.entity";

interface SnapshotDocument {
  _id?: ObjectId;
  userId: ObjectId;
  projectId: string;
  projectName: string;
  activeFilePath?: string;
  openFiles: string[];
  recentTaskIds: string[];
  recentNoteIds: string[];
  summary: string;
  timestamp: Date;
}

interface IndexDocument {
  _id?: ObjectId;
  userId: ObjectId;
  repoPath: string;
  repoName: string;
  branch: string;
  fileTreeSummary: string;
  keyDependencies: string[];
  indexedAt: Date;
}

export class MongoWorkspaceRepository implements WorkspaceRepository {
  private snapshotCol: Collection<SnapshotDocument>;
  private indexCol: Collection<IndexDocument>;

  constructor(db: Db) {
    this.snapshotCol = db.collection<SnapshotDocument>("workspace_snapshots");
    this.indexCol = db.collection<IndexDocument>("codebase_indexes");
  }

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.snapshotCol.createIndex({ userId: 1, timestamp: -1 }),
      this.snapshotCol.createIndex({ userId: 1, projectId: 1 }),
      this.indexCol.createIndex({ userId: 1, repoPath: 1 }, { unique: true }),
    ]);
  }

  async createSnapshot(
    snapshot: Omit<WorkspaceSnapshot, "id" | "timestamp">,
  ): Promise<WorkspaceSnapshot> {
    const doc: SnapshotDocument = {
      userId: new ObjectId(snapshot.userId),
      projectId: snapshot.projectId,
      projectName: snapshot.projectName,
      activeFilePath: snapshot.activeFilePath,
      openFiles: snapshot.openFiles || [],
      recentTaskIds: snapshot.recentTaskIds || [],
      recentNoteIds: snapshot.recentNoteIds || [],
      summary: snapshot.summary || "",
      timestamp: new Date(),
    };
    const res = await this.snapshotCol.insertOne(doc);
    return this.mapSnapshot({ ...doc, _id: res.insertedId });
  }

  async findRecentSnapshots(
    userId: string,
    limit = 20,
  ): Promise<WorkspaceSnapshot[]> {
    if (!ObjectId.isValid(userId)) return [];
    const docs = await this.snapshotCol
      .find({ userId: new ObjectId(userId) })
      .sort({ timestamp: -1 })
      .limit(limit)
      .toArray();
    return docs.map((d) => this.mapSnapshot(d));
  }

  async findLatestSnapshotForProject(
    userId: string,
    projectId: string,
  ): Promise<WorkspaceSnapshot | null> {
    if (!ObjectId.isValid(userId)) return null;
    const doc = await this.snapshotCol.findOne(
      { userId: new ObjectId(userId), projectId },
      { sort: { timestamp: -1 } },
    );
    return doc ? this.mapSnapshot(doc) : null;
  }

  async saveCodebaseIndex(
    index: Omit<CodebaseIndex, "id" | "indexedAt">,
  ): Promise<CodebaseIndex> {
    const filter = {
      userId: new ObjectId(index.userId),
      repoPath: index.repoPath,
    };
    const update = {
      $set: {
        repoName: index.repoName,
        branch: index.branch,
        fileTreeSummary: index.fileTreeSummary,
        keyDependencies: index.keyDependencies,
        indexedAt: new Date(),
      },
    };
    const res = await this.indexCol.findOneAndUpdate(filter, update, {
      upsert: true,
      returnDocument: "after",
    });

    return this.mapIndex(res!);
  }

  async findCodebaseIndexByPath(
    userId: string,
    repoPath: string,
  ): Promise<CodebaseIndex | null> {
    if (!ObjectId.isValid(userId)) return null;
    const doc = await this.indexCol.findOne({
      userId: new ObjectId(userId),
      repoPath,
    });
    return doc ? this.mapIndex(doc) : null;
  }

  async findCodebaseIndexesByUserId(userId: string): Promise<CodebaseIndex[]> {
    if (!ObjectId.isValid(userId)) return [];
    const docs = await this.indexCol
      .find({ userId: new ObjectId(userId) })
      .sort({ indexedAt: -1 })
      .toArray();
    return docs.map((d) => this.mapIndex(d));
  }

  private mapSnapshot(doc: SnapshotDocument): WorkspaceSnapshot {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      projectId: doc.projectId,
      projectName: doc.projectName,
      activeFilePath: doc.activeFilePath,
      openFiles: doc.openFiles,
      recentTaskIds: doc.recentTaskIds,
      recentNoteIds: doc.recentNoteIds,
      summary: doc.summary,
      timestamp: doc.timestamp,
    };
  }

  private mapIndex(doc: IndexDocument): CodebaseIndex {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      repoPath: doc.repoPath,
      repoName: doc.repoName,
      branch: doc.branch,
      fileTreeSummary: doc.fileTreeSummary,
      keyDependencies: doc.keyDependencies,
      indexedAt: doc.indexedAt,
    };
  }
}
