import { Db } from "mongodb";
import container from "../../shared/di/container";
import { MongoDocumentRepository } from "./infrastructure/mongo-document.repository";
import { QdrantDocumentRepository } from "./infrastructure/qdrant-document.repository";
import { DocumentService } from "./application/document.service";
import { AiRuntimePort } from "../../shared/ports/ai-runtime.port";

export async function registerDocumentsModule(db: Db) {
  const documentRepo = new MongoDocumentRepository(db);
  container.register("DocumentRepository", documentRepo);

  const qdrantUrl = process.env.QDRANT_URL || "http://127.0.0.1:6333";
  const vectorDocumentRepo = new QdrantDocumentRepository(qdrantUrl);
  await vectorDocumentRepo.initializeCollection();
  container.register("VectorDocumentRepository", vectorDocumentRepo);

  const aiRuntime = container.resolve<AiRuntimePort>("AiRuntimePort");
  const documentService = new DocumentService(
    documentRepo,
    vectorDocumentRepo,
    aiRuntime,
  );
  container.register("DocumentService", documentService);
}

export * from "./application/document.service";
export * from "./domain/document.entity";
export * from "./domain/vector-document.repository";
export * from "./presentation/document.routes";
