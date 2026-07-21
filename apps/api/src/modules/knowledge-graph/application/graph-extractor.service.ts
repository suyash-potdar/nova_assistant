import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";

export interface ExtractedEntity {
  label: string;
  entityType: "project" | "person" | "topic";
  relationType: "mentions" | "belongs_to" | "references";
}

export class GraphExtractorService {
  constructor(private aiRuntime: AiRuntimePort) {}

  /**
   * Fast pattern extraction for @person, #project, and keywords.
   */
  extractEntitiesFromText(text: string): ExtractedEntity[] {
    const results: ExtractedEntity[] = [];
    if (!text) return results;

    // 1. Extract @person mentions (e.g. @Alex, @John_Doe)
    const personMatches = text.match(/@([a-zA-Z0-9_]+)/g);
    if (personMatches) {
      for (const m of personMatches) {
        const name = m.substring(1).replace(/_/g, " ").trim();
        if (
          name &&
          !results.some((r) => r.label.toLowerCase() === name.toLowerCase())
        ) {
          results.push({
            label: name,
            entityType: "person",
            relationType: "mentions",
          });
        }
      }
    }

    // 2. Extract #project tags (e.g. #nova_assistant, #backend)
    const projectMatches = text.match(/#([a-zA-Z0-9_]+)/g);
    if (projectMatches) {
      for (const p of projectMatches) {
        const projName = p.substring(1).replace(/_/g, " ").trim();
        if (
          projName &&
          !results.some((r) => r.label.toLowerCase() === projName.toLowerCase())
        ) {
          results.push({
            label: projName,
            entityType: "project",
            relationType: "belongs_to",
          });
        }
      }
    }

    return results;
  }

  /**
   * Deep extraction via LLM for complex context (e.g., key concepts in documents).
   */
  async extractEntitiesWithLlm(text: string): Promise<ExtractedEntity[]> {
    const patternResults = this.extractEntitiesFromText(text);

    if (!text || text.length < 50) return patternResults;

    const prompt = `Analyze the text below and extract key entities.
Output ONLY a JSON array of objects with keys: "label" (string), "entityType" ("project" | "person" | "topic"), "relationType" ("mentions" | "belongs_to" | "references").

TEXT:
"${text.substring(0, 1000)}"

JSON Output:`;

    try {
      const response = await this.aiRuntime.chat(
        [
          {
            role: "system",
            content:
              "You are a JSON-only entity extractor. Do not output markdown codeblocks.",
          },
          { role: "user", content: prompt },
        ],
        { temperature: 0.1 },
      );

      let clean = response.trim();
      if (clean.startsWith("```")) {
        clean = clean
          .replace(/^```json/i, "")
          .replace(/^```/, "")
          .replace(/```$/, "")
          .trim();
      }

      const parsed = JSON.parse(clean);
      if (Array.isArray(parsed)) {
        for (const item of parsed) {
          if (item && item.label && item.entityType) {
            if (
              !patternResults.some(
                (r) =>
                  r.label.toLowerCase() === String(item.label).toLowerCase(),
              )
            ) {
              patternResults.push({
                label: String(item.label),
                entityType: item.entityType,
                relationType: item.relationType || "references",
              });
            }
          }
        }
      }
    } catch {
      // Fall back to pattern results if LLM extraction fails or yields non-JSON
    }

    return patternResults;
  }
}
