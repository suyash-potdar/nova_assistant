"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NOTE_CATEGORIZE_PROMPT = void 0;
exports.NOTE_CATEGORIZE_PROMPT = `You are an AI note organization service.
Your task is to analyze the note below and categorize it.
Determine the most appropriate category (e.g., Work, Personal, Technical, Learning, Ideas) and extract relevant tags/keywords.

Format the output strictly as a JSON object:
{
  "category": "A single category word, e.g., Work",
  "tags": ["tag1", "tag2", "tag3"]
}

If nothing is found, return:
{
  "category": "General",
  "tags": []
}

Do not write any markdown codeblocks or explanations. Just return raw JSON.

Note:
`;
