export interface WorkspaceSnapshot {
  id: string;
  userId: string;
  projectId: string;
  projectName: string;
  activeFilePath?: string;
  openFiles: string[];
  recentTaskIds: string[];
  recentNoteIds: string[];
  summary: string;
  timestamp: Date;
}
