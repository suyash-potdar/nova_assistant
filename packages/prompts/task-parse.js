"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TASK_PARSE_PROMPT = void 0;
const TASK_PARSE_PROMPT = (currentDateStr) => `You are an AI task extraction service.
Your task is to parse a task description and extract structured fields:
- Priority: low, medium, or high (default: medium, set high if urgent terms like "asap", "urgently", "critical" are present).
- Category: e.g. Work, Personal, Shopping, Finance, Health, Home.
- Tags: array of tags/keywords.
- DueDate: Calculate the due date. The current reference date is: "${currentDateStr}". 
  If the task implies a deadline (like "tomorrow", "by monday", "in 3 days"), convert it to an ISO date string (YYYY-MM-DD format). If no due date is mentioned, set it to null.

Format the output strictly as a JSON object:
{
  "priority": "low" | "medium" | "high",
  "category": "string",
  "tags": ["tag1", "tag2"],
  "dueDate": "YYYY-MM-DD" | null
}

Do not write any markdown codeblocks or explanations. Just return raw JSON.

Task Description:
`;
exports.TASK_PARSE_PROMPT = TASK_PARSE_PROMPT;
