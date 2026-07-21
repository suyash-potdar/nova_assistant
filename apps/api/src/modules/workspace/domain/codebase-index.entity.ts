export interface CodebaseIndex {
  id: string;
  userId: string;
  repoPath: string;
  repoName: string;
  branch: string;
  fileTreeSummary: string;
  keyDependencies: string[];
  indexedAt: Date;
}
