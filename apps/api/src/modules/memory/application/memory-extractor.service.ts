import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";
import { MEMORY_EXTRACT_PROMPT } from "@nova/prompts";

export interface ProposedMemory {
  content: string;
  type: "episodic" | "preference" | "semantic";
}

export class MemoryExtractor {
  constructor(private aiRuntime: AiRuntimePort) {}

  async extractProposedMemories(
    userMessage: string,
    assistantMessage: string,
  ): Promise<ProposedMemory[]> {
    const contextStr = `User: ${userMessage}\nAssistant: ${assistantMessage}`;
    const prompt = `${MEMORY_EXTRACT_PROMPT}\n${contextStr}\n\nJSON Output:`;

    try {
      const response = await this.aiRuntime.chat(
        [
          {
            role: "system",
            content:
              "You are a JSON-only parser. Never output markdown wraps or markdown codeblocks, just the raw JSON.",
          },
          { role: "user", content: prompt },
        ],
        { temperature: 0.1 },
      );

      let cleanResponse = response.trim();
      if (cleanResponse.startsWith("```")) {
        cleanResponse = cleanResponse
          .replace(/^```json/i, "")
          .replace(/^```/, "")
          .replace(/```$/, "")
          .trim();
      }

      if (!cleanResponse || cleanResponse === "[]") {
        return [];
      }

      const parsed = JSON.parse(cleanResponse);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (item) => item.content && item.type,
        ) as ProposedMemory[];
      }
    } catch (e) {
      console.error("Failed to extract proposed memories:", e);
    }
    return [];
  }
}
export const MEMORY_EXTRACTOR_TOKEN = "MemoryExtractor";
