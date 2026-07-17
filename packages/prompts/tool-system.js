"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TOOL_SYSTEM_PROMPT = void 0;
/**
 * Tool-call system prompt fragment.
 * Injected into the system prompt when tools are enabled.
 */
const TOOL_SYSTEM_PROMPT = (enabledTools) => `
[TOOL SYSTEM]
You have access to the following tools: ${enabledTools.join(", ")}.

When you need to use a tool, emit EXACTLY this format on its own line — nothing before or after on that line:
TOOL_CALL: {"name": "<tool_name>", "args": {<args_json>}}

Available tools and their argument schemas:
- date_time: {} (no args required — returns current date, time, and timezone)
- calculator: {"expression": "<safe arithmetic expression>"} (e.g. "sqrt(144) + 2^8")
- memory_search: {"query": "<search query>"} (searches the user's own memory bank)
- web_search: {"query": "<search query>"} (currently disabled)

Rules:
1. Only call a tool when you genuinely need real-time or computed information.
2. Do NOT call a tool if the answer is already in the conversation context.
3. After receiving a tool result (a message with role "tool"), use it to compose your final answer.
4. If a tool is not listed above, do not attempt to call it.
`;
exports.TOOL_SYSTEM_PROMPT = TOOL_SYSTEM_PROMPT;
