import type { ToolHandler } from "../tool.registry";
import container from "../../di/container";
import type { MemoryService } from "../../../modules/memory/application/memory.service";

export const memorySearchTool: ToolHandler = {
  name: "memory_search",
  description: "Searches the user's own memory bank for relevant memories",
  alwaysEnabled: true,
  async execute(
    args: Record<string, unknown>,
    userId?: string,
  ): Promise<string> {
    const query = String(args.query ?? "");
    if (!query) return "No search query provided.";
    if (!userId) return "No user context available for memory search.";

    try {
      const memoryService = container.resolve<MemoryService>("MemoryService");
      const results = await memoryService.searchRelevantMemories(
        userId,
        query,
        5,
      );
      if (results.length === 0) {
        return `No memories found matching: "${query}"`;
      }
      return `Found ${results.length} relevant memories:\n${results.map((r, i) => `${i + 1}. ${r}`).join("\n")}`;
    } catch (e) {
      return `Memory search failed: ${(e as Error).message}`;
    }
  },
};
