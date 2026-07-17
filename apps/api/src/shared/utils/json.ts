/**
 * Safely extracts and parses a JSON array from string input that may contain markdown wrappers or extra conversational text.
 */
export function parseJSONArray<T>(input: string): T[] {
  let clean = input.trim();
  const firstBracket = clean.indexOf("[");
  const lastBracket = clean.lastIndexOf("]");
  if (firstBracket !== -1 && lastBracket !== -1 && lastBracket > firstBracket) {
    clean = clean.substring(firstBracket, lastBracket + 1);
  }
  const parsed = JSON.parse(clean);
  if (!Array.isArray(parsed)) {
    throw new Error("Parsed result is not a JSON array");
  }
  return parsed as T[];
}

/**
 * Safely extracts and parses a JSON object from string input that may contain markdown wrappers or extra conversational text.
 */
export function parseJSONObject<T>(input: string): T {
  let clean = input.trim();
  const firstBrace = clean.indexOf("{");
  const lastBrace = clean.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    clean = clean.substring(firstBrace, lastBrace + 1);
  }
  const parsed = JSON.parse(clean);
  if (typeof parsed !== "object" || parsed === null || Array.isArray(parsed)) {
    throw new Error("Parsed result is not a JSON object");
  }
  return parsed as T;
}
