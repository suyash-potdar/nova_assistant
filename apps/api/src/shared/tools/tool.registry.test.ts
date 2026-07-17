import { describe, it, expect, beforeEach } from "vitest";
import { ToolRegistry } from "./tool.registry";

describe("ToolRegistry", () => {
  let registry: ToolRegistry;

  beforeEach(() => {
    registry = new ToolRegistry();
  });

  it("should include always-enabled tools in the enabled set regardless of user settings", () => {
    const enabled = registry.getEnabledToolNames([]);
    expect(enabled).toContain("date_time");
    expect(enabled).toContain("calculator");
    expect(enabled).toContain("memory_search");
  });

  it("should NOT include web_search when user has not enabled it", () => {
    const enabled = registry.getEnabledToolNames([]);
    expect(enabled).not.toContain("web_search");
  });

  it("should include web_search when user explicitly enables it", () => {
    const enabled = registry.getEnabledToolNames(["web_search"]);
    expect(enabled).toContain("web_search");
  });

  it("should parse a valid TOOL_CALL line", () => {
    const line =
      'TOOL_CALL: {"name": "calculator", "args": {"expression": "2+2"}}';
    const parsed = registry.parseToolCall(line);
    expect(parsed).not.toBeNull();
    expect(parsed!.name).toBe("calculator");
    expect(parsed!.args.expression).toBe("2+2");
  });

  it("should return null for a non-tool-call line", () => {
    const result = registry.parseToolCall("This is a normal response.");
    expect(result).toBeNull();
  });

  it("should execute calculator and return correct result", async () => {
    const result = await registry.execute(
      "calculator",
      { expression: "2 + 2" },
      "user123",
      [],
    );
    expect(result.blocked).toBe(false);
    expect(result.result).toContain("4");
  });

  it("should execute date_time and return date information", async () => {
    const result = await registry.execute("date_time", {}, "user123", []);
    expect(result.blocked).toBe(false);
    expect(result.result).toContain("Current date:");
    expect(result.result).toContain("Current time (IST):");
    expect(result.result).toContain("Current time (UTC):");
  });

  it("should block a disabled tool", async () => {
    const result = await registry.execute(
      "web_search",
      { query: "hello" },
      "user123",
      [], // web_search not in user's enabled list
    );
    expect(result.blocked).toBe(true);
    expect(result.result).toContain("disabled");
  });

  it("should execute a tool when user has enabled it", async () => {
    const result = await registry.execute(
      "web_search",
      { query: "hello" },
      "user123",
      ["web_search"], // user enabled it
    );
    expect(result.blocked).toBe(false);
    // The stub should still return a disabled message but not be blocked
    expect(result.result).toContain("offline mode");
  });

  it("should handle unknown tool gracefully", async () => {
    const result = await registry.execute(
      "nonexistent_tool",
      {},
      "user123",
      [],
    );
    expect(result.blocked).toBe(false);
    expect(result.result).toContain("Unknown tool");
  });
});
