import fs from "fs";
import path from "path";
import { WorkspaceRepository } from "../domain/workspace.repository";
import { CodebaseIndex } from "../domain/codebase-index.entity";

export class RepositoryIndexerService {
  constructor(private workspaceRepo: WorkspaceRepository) {}

  async indexRepository(
    userId: string,
    repoPath: string,
    repoName?: string,
  ): Promise<CodebaseIndex> {
    const absolutePath = path.resolve(repoPath);
    const resolvedName = repoName || path.basename(absolutePath);

    let keyDependencies: string[] = [];
    let fileTreeSummary = "";

    // 1. Read package.json if exists
    const pkgPath = path.join(absolutePath, "package.json");
    if (fs.existsSync(pkgPath)) {
      try {
        const pkgContent = JSON.parse(fs.readFileSync(pkgPath, "utf-8"));
        const deps = Object.keys(pkgContent.dependencies || {});
        const devDeps = Object.keys(pkgContent.devDependencies || {});
        keyDependencies = Array.from(new Set([...deps, ...devDeps])).slice(
          0,
          15,
        );
      } catch {
        // Ignore invalid json
      }
    }

    // 2. Generate file tree summary
    fileTreeSummary = this.buildFileTreeSummary(absolutePath, 2);

    return this.workspaceRepo.saveCodebaseIndex({
      userId,
      repoPath: absolutePath,
      repoName: resolvedName,
      branch: "main",
      fileTreeSummary,
      keyDependencies,
    });
  }

  private buildFileTreeSummary(
    dirPath: string,
    maxDepth: number,
    currentDepth = 0,
  ): string {
    if (!fs.existsSync(dirPath) || currentDepth > maxDepth) return "";

    const lines: string[] = [];
    try {
      const entries = fs.readdirSync(dirPath, { withFileTypes: true });
      for (const entry of entries) {
        if (
          entry.name.startsWith(".") ||
          entry.name === "node_modules" ||
          entry.name === "dist" ||
          entry.name === "build"
        ) {
          continue;
        }

        const indent = "  ".repeat(currentDepth);
        if (entry.isDirectory()) {
          lines.push(`${indent}📁 ${entry.name}/`);
          if (currentDepth < maxDepth) {
            const sub = this.buildFileTreeSummary(
              path.join(dirPath, entry.name),
              maxDepth,
              currentDepth + 1,
            );
            if (sub) lines.push(sub);
          }
        } else {
          lines.push(`${indent}📄 ${entry.name}`);
        }
      }
    } catch {
      // Ignore unreadable dirs
    }

    return lines.join("\n");
  }
}
