import fs from "fs";
import path from "path";
import { AutomationRepository } from "../domain/automation.repository";
import { WatchedFolder } from "../domain/automation-rule.entity";

export class FolderWatcherService {
  private activeWatchers: Map<string, fs.FSWatcher> = new Map();

  constructor(private automationRepo: AutomationRepository) {}

  async addWatchedFolder(
    userId: string,
    folderPath: string,
  ): Promise<WatchedFolder> {
    const absolutePath = path.resolve(folderPath);
    if (!fs.existsSync(absolutePath)) {
      throw new Error(`Directory path does not exist: ${absolutePath}`);
    }

    const folder = await this.automationRepo.createWatchedFolder({
      userId,
      path: absolutePath,
      enabled: true,
      autoIndex: true,
    });

    this.startWatching(folder);
    return folder;
  }

  async removeWatchedFolder(id: string): Promise<void> {
    const watcher = this.activeWatchers.get(id);
    if (watcher) {
      watcher.close();
      this.activeWatchers.delete(id);
    }
    await this.automationRepo.deleteWatchedFolder(id);
  }

  async getWatchedFolders(userId: string): Promise<WatchedFolder[]> {
    return this.automationRepo.findWatchedFoldersByUserId(userId);
  }

  async initWatchers(userId: string): Promise<void> {
    const folders =
      await this.automationRepo.findWatchedFoldersByUserId(userId);
    for (const folder of folders) {
      if (folder.enabled && fs.existsSync(folder.path)) {
        this.startWatching(folder);
      }
    }
  }

  private startWatching(folder: WatchedFolder): void {
    if (this.activeWatchers.has(folder.id)) return;

    try {
      const watcher = fs.watch(folder.path, (eventType, filename) => {
        if (!filename || filename.startsWith(".")) return;
        const filePath = path.join(folder.path, filename);
        if (eventType === "rename" || eventType === "change") {
          this.handleFileEvent(folder, filePath).catch((err) => {
            console.error(
              `Error processing file watcher event for ${filePath}:`,
              err,
            );
          });
        }
      });
      this.activeWatchers.set(folder.id, watcher);
    } catch (e) {
      console.error(`Failed to watch folder ${folder.path}:`, e);
    }
  }

  private async handleFileEvent(
    folder: WatchedFolder,
    filePath: string,
  ): Promise<void> {
    if (!fs.existsSync(filePath)) return;
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) return;

    const ext = path.extname(filePath).toLowerCase();
    const validExts = [".txt", ".md", ".pdf", ".json", ".csv"];
    if (!validExts.includes(ext)) return;

    // Log automatic document detection
    await this.automationRepo.createExecutionLog({
      userId: folder.userId,
      trigger: `file_created:${path.basename(filePath)}`,
      action: "auto_index_document",
      status: "success",
      details: `Detected new document in ${folder.path}: ${path.basename(filePath)}`,
    });
  }
}
