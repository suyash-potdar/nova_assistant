import { VectorDocumentRepository } from "../../documents/domain/vector-document.repository";
import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";

export class RagService {
  constructor(
    private vectorDocumentRepo: VectorDocumentRepository,
    private aiRuntime: AiRuntimePort,
  ) {}

  async retrieveContext(
    userId: string,
    queryText: string,
    limit = 5,
  ): Promise<string> {
    try {
      const queryVector = await this.aiRuntime.embed(queryText);
      const matches = await this.vectorDocumentRepo.search(
        userId,
        queryVector,
        limit,
      );

      if (matches.length === 0) {
        return "";
      }

      const formatted = matches
        .map(
          (m, i) =>
            `[Document Context #${i + 1}]\nSource: "${m.filename}"\nContent:\n${m.text}`,
        )
        .join("\n\n---\n\n");

      return formatted;
    } catch (e) {
      console.error("Failed to retrieve RAG context:", e);
      return "";
    }
  }
}

export const RAG_SERVICE_TOKEN = "RagService";
