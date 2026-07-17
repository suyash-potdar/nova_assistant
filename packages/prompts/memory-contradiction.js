"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.MEMORY_CONTRADICTION_PROMPT = void 0;
exports.MEMORY_CONTRADICTION_PROMPT = `You are a memory consolidation analyzer.
Compare the following two statements:
Statement A (Active memory): "{statementA}"
Statement B (Proposed memory): "{statementB}"

Determine the relationship between them:
1. "duplicate" - Statement B contains the same factual content as Statement A, or is a subset of Statement A.
2. "contradiction" - Statement B directly conflicts with, corrects, or updates facts inside Statement A (e.g. changing locations, preferences, project names).
3. "distinct" - The statements are about different topics or do not conflict/duplicate each other.

Format the output strictly as a JSON object:
{
  "relation": "duplicate" | "contradiction" | "distinct",
  "explanation": "concise explanation of why they relate this way",
  "mergedContent": "A single consolidated statement combining the facts correctly. For contradiction, use the newer Statement B as the correct source. For duplicate, merge details."
}

Do not write any markdown codeblocks or explanations. Just return raw JSON.
`;
