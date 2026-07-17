import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";
import { MEMORY_CONTRADICTION_PROMPT } from "@nova/prompts";
import { Memory } from "../domain/memory.entity";
import { parseJSONObject } from "../../../shared/utils/json";

export interface ContradictionResult {
  relation: "duplicate" | "contradiction" | "distinct";
  matchedMemoryId?: string;
  mergedContent?: string;
}

export class ContradictionDetectorService {
  constructor(private aiRuntime: AiRuntimePort) {}

  async detectRelation(proposedContent: string, existingMemory: Memory): Promise<ContradictionResult> {
    const prompt = MEMORY_CONTRADICTION_PROMPT
      .replace("{statementA}", existingMemory.content)
      .replace("{statementB}", proposedContent);

    try {
      const response = await this.aiRuntime.chat([
        { role: "system", content: "You are a JSON-only parser. Do not wrap output in markdown code blocks." },
        { role: "user", content: prompt }
      ], { temperature: 0.1 });

      const parsed = parseJSONObject<any>(response);
      if (parsed && typeof parsed === "object") {
        return {
          relation: parsed.relation || "distinct",
          matchedMemoryId: existingMemory.id,
          mergedContent: parsed.mergedContent
        };
      }
    } catch (e) {
      console.error("Contradiction detection failed to parse LLM response:", e);
    }

    return { relation: "distinct" };
  }
}
