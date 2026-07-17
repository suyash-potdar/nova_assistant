import type { ToolHandler } from "../tool.registry";

export const webSearchTool: ToolHandler = {
  name: "web_search",
  description:
    "Searches the web (currently disabled — Nova is an offline assistant)",
  alwaysEnabled: false,
  async execute(args: Record<string, unknown>): Promise<string> {
    // Stub — architecture is ready. Swap this body with a real SearXNG or
    // DuckDuckGo adapter to enable web search in a future milestone.
    const query = String(args.query ?? "");
    return (
      `Web search is currently disabled in offline mode.\n` +
      `Query attempted: "${query}"\n` +
      `To enable web search, connect Nova to a local SearXNG instance.`
    );
  },
};
