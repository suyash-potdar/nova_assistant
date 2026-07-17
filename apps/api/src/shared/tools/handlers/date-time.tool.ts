import type { ToolHandler } from "../tool.registry";

export const dateTimeTool: ToolHandler = {
  name: "date_time",
  description: "Returns the current date, time, and timezone",
  alwaysEnabled: true,
  async execute(_args: Record<string, unknown>): Promise<string> {
    const now = new Date();

    const istTime = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "Asia/Kolkata",
    });

    const utcTime = now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZone: "UTC",
    });

    const dateStr = now.toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "Asia/Kolkata",
    });

    return (
      `Current date: ${dateStr}\n` +
      `Current time (IST): ${istTime}\n` +
      `Current time (UTC): ${utcTime}\n` +
      `ISO 8601: ${now.toISOString()}`
    );
  },
};
