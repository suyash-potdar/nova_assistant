import { WorkspaceRepository } from "../domain/workspace.repository";
import { WorkspaceSnapshot } from "../domain/workspace-snapshot.entity";
import { Db, ObjectId } from "mongodb";

export interface ActivityItem {
  id: string;
  type: "snapshot" | "note" | "task" | "document";
  title: string;
  description: string;
  timestamp: Date;
  groupLabel: "Today" | "Yesterday" | "Earlier";
}

export interface ContextRestorationPacket {
  latestSnapshot: WorkspaceSnapshot | null;
  activeProjectName: string;
  recentOpenFiles: string[];
  pendingTasks: Array<{ id: string; title: string }>;
  recentNotes: Array<{ id: string; title: string }>;
  restorationPrompt: string;
}

export class WorkspaceContextService {
  constructor(
    private workspaceRepo: WorkspaceRepository,
    private db: Db,
  ) {}

  async recordSnapshot(
    userId: string,
    data: Omit<WorkspaceSnapshot, "id" | "userId" | "timestamp">,
  ): Promise<WorkspaceSnapshot> {
    return this.workspaceRepo.createSnapshot({
      userId,
      ...data,
    });
  }

  async getActivityTimeline(userId: string): Promise<ActivityItem[]> {
    if (!ObjectId.isValid(userId)) return [];
    const userObjId = new ObjectId(userId);
    const activities: ActivityItem[] = [];

    const now = new Date();
    const todayStart = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
    );
    const yesterdayStart = new Date(todayStart.getTime() - 86400000);

    const getGroupLabel = (date: Date): "Today" | "Yesterday" | "Earlier" => {
      if (date >= todayStart) return "Today";
      if (date >= yesterdayStart) return "Yesterday";
      return "Earlier";
    };

    // 1. Fetch recent Snapshots
    const snapshots = await this.workspaceRepo.findRecentSnapshots(userId, 10);
    for (const s of snapshots) {
      activities.push({
        id: `snap_${s.id}`,
        type: "snapshot",
        title: `Session in ${s.projectName}`,
        description: s.summary || `Opened ${s.openFiles.length} files`,
        timestamp: s.timestamp,
        groupLabel: getGroupLabel(s.timestamp),
      });
    }

    // 2. Fetch recent Notes
    const notes = await this.db
      .collection("notes")
      .find({ userId: userObjId })
      .sort({ updatedAt: -1 })
      .limit(10)
      .toArray();

    for (const n of notes) {
      activities.push({
        id: `note_${n._id.toString()}`,
        type: "note",
        title: `Note: ${n.title}`,
        description: n.category || "General note",
        timestamp: n.updatedAt || n.createdAt || now,
        groupLabel: getGroupLabel(n.updatedAt || n.createdAt || now),
      });
    }

    // 3. Fetch recent Tasks
    const tasks = await this.db
      .collection("tasks")
      .find({ userId: userObjId })
      .sort({ updatedAt: -1 })
      .limit(10)
      .toArray();

    for (const t of tasks) {
      activities.push({
        id: `task_${t._id.toString()}`,
        type: "task",
        title: `Task: ${t.title}`,
        description: t.completed ? "Completed" : `Priority: ${t.priority}`,
        timestamp: t.updatedAt || t.createdAt || now,
        groupLabel: getGroupLabel(t.updatedAt || t.createdAt || now),
      });
    }

    // Sort descending by timestamp
    activities.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
    return activities;
  }

  async restoreContext(
    userId: string,
    projectId?: string,
  ): Promise<ContextRestorationPacket> {
    const userObjId = new ObjectId(userId);

    const snapshot = projectId
      ? await this.workspaceRepo.findLatestSnapshotForProject(userId, projectId)
      : (await this.workspaceRepo.findRecentSnapshots(userId, 1))[0] || null;

    const projectName = snapshot?.projectName || "Default Workspace";
    const openFiles = snapshot?.openFiles || [];

    // Pending Tasks
    const tasks = await this.db
      .collection("tasks")
      .find({ userId: userObjId, completed: false })
      .sort({ updatedAt: -1 })
      .limit(5)
      .toArray();

    // Recent Notes
    const notes = await this.db
      .collection("notes")
      .find({ userId: userObjId })
      .sort({ updatedAt: -1 })
      .limit(5)
      .toArray();

    const restorationPrompt = `Restored context for ${projectName}. Active open files: [${openFiles.join(
      ", ",
    )}]. ${tasks.length} pending tasks remaining.`;

    return {
      latestSnapshot: snapshot,
      activeProjectName: projectName,
      recentOpenFiles: openFiles,
      pendingTasks: tasks.map((t) => ({
        id: t._id.toString(),
        title: t.title,
      })),
      recentNotes: notes.map((n) => ({ id: n._id.toString(), title: n.title })),
      restorationPrompt,
    };
  }
}

export const WORKSPACE_CONTEXT_SERVICE_TOKEN = "WorkspaceContextService";
