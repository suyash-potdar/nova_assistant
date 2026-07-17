import { dateTimeTool } from "./handlers/date-time.tool";
import { calculatorTool } from "./handlers/calculator.tool";
import { memorySearchTool } from "./handlers/memory-search.tool";
import { webSearchTool } from "./handlers/web-search.tool";

export interface ToolHandler {
  name: string;
  description: string;
  /** If true, tool is always available regardless of user settings */
  alwaysEnabled: boolean;
  execute(args: Record<string, unknown>, userId?: string): Promise<string>;
}

export interface ToolCallResult {
  toolName: string;
  result: string;
  blocked: boolean;
}

const ALL_TOOLS: ToolHandler[] = [
  dateTimeTool,
  calculatorTool,
  memorySearchTool,
  webSearchTool,
];

export class ToolRegistry {
  private tools = new Map<string, ToolHandler>();

  constructor() {
    for (const tool of ALL_TOOLS) {
      this.tools.set(tool.name, tool);
    }
  }

  /** Names of all tools that are always on + those enabled by user settings */
  getEnabledToolNames(userEnabledTools: string[]): string[] {
    const names: string[] = [];
    for (const tool of this.tools.values()) {
      if (tool.alwaysEnabled || userEnabledTools.includes(tool.name)) {
        names.push(tool.name);
      }
    }
    return names;
  }

  getAllToolMeta(): {
    name: string;
    description: string;
    alwaysEnabled: boolean;
  }[] {
    return Array.from(this.tools.values()).map((t) => ({
      name: t.name,
      description: t.description,
      alwaysEnabled: t.alwaysEnabled,
    }));
  }

  /**
   * Parse a TOOL_CALL line from LLM output.
   * Returns null if the line is not a valid tool call.
   */
  parseToolCall(
    line: string,
  ): { name: string; args: Record<string, unknown> } | null {
    const prefix = "TOOL_CALL:";
    const idx = line.indexOf(prefix);
    if (idx === -1) return null;

    const jsonPart = line.slice(idx + prefix.length).trim();
    try {
      const parsed = JSON.parse(jsonPart);
      if (
        parsed &&
        typeof parsed === "object" &&
        typeof parsed.name === "string"
      ) {
        return { name: parsed.name, args: parsed.args ?? {} };
      }
    } catch {
      // Not valid JSON
    }
    return null;
  }

  /**
   * Execute a named tool.
   * Returns a blocked result if the tool is not in the enabled set.
   */
  async execute(
    name: string,
    args: Record<string, unknown>,
    userId: string,
    userEnabledTools: string[],
  ): Promise<ToolCallResult> {
    const tool = this.tools.get(name);

    if (!tool) {
      return {
        toolName: name,
        result: `Unknown tool: "${name}". Available tools: ${this.getEnabledToolNames(userEnabledTools).join(", ")}.`,
        blocked: false,
      };
    }

    const isEnabled = tool.alwaysEnabled || userEnabledTools.includes(name);

    if (!isEnabled) {
      return {
        toolName: name,
        result: `Tool "${name}" is disabled. The user has not enabled it in their settings.`,
        blocked: true,
      };
    }

    try {
      const result = await tool.execute(args, userId);
      return { toolName: name, result, blocked: false };
    } catch (e) {
      return {
        toolName: name,
        result: `Tool "${name}" encountered an error: ${(e as Error).message}`,
        blocked: false,
      };
    }
  }
}

/** Singleton — shared across all requests */
export const toolRegistry = new ToolRegistry();
