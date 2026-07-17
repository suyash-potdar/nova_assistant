import container from "../../shared/di/container";
import { VectorDocumentRepository } from "../documents/domain/vector-document.repository";
import { AiRuntimePort } from "../../shared/ports/ai-runtime.port";
import { RagService } from "./application/rag.service";

export function registerRagModule() {
  const vectorDocRepo = container.resolve<VectorDocumentRepository>(
    "VectorDocumentRepository",
  );
  const aiRuntime = container.resolve<AiRuntimePort>("AiRuntimePort");

  const ragService = new RagService(vectorDocRepo, aiRuntime);
  container.register("RagService", ragService);
}

export * from "./application/rag.service";
