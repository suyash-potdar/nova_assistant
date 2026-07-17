import { Db } from "mongodb";
import container from "../../shared/di/container";
import { MongoMemoryRepository } from "./infrastructure/mongo-memory.repository";
import { QdrantMemoryRepository } from "./infrastructure/qdrant-memory.repository";
import { MemoryService } from "./application/memory.service";
import { MemoryExtractor } from "./application/memory-extractor.service";
import { ContradictionDetectorService } from "./application/contradiction-detector.service";
import { MemoryLifecycleService } from "./application/memory-lifecycle.service";
import { AiRuntimePort } from "../../shared/ports/ai-runtime.port";

export async function registerMemoryModule(db: Db) {
  const memoryRepo = new MongoMemoryRepository(db);
  container.register("MemoryRepository", memoryRepo);

  const qdrantUrl = process.env.QDRANT_URL || "http://127.0.0.1:6333";
  const vectorMemoryRepo = new QdrantMemoryRepository(qdrantUrl);
  await vectorMemoryRepo.initializeCollection();
  container.register("VectorMemoryRepository", vectorMemoryRepo);

  const aiRuntime = container.resolve<AiRuntimePort>("AiRuntimePort");

  const contradictionDetector = new ContradictionDetectorService(aiRuntime);
  container.register("ContradictionDetectorService", contradictionDetector);

  const lifecycleService = new MemoryLifecycleService(memoryRepo, vectorMemoryRepo);
  container.register("MemoryLifecycleService", lifecycleService);

  const memoryService = new MemoryService(
    memoryRepo,
    vectorMemoryRepo,
    aiRuntime,
    contradictionDetector,
    lifecycleService
  );
  container.register("MemoryService", memoryService);

  const memoryExtractor = new MemoryExtractor(aiRuntime);
  container.register("MemoryExtractor", memoryExtractor);
}

export * from "./application/memory.service";
export * from "./application/memory-extractor.service";
export * from "./application/memory-lifecycle.service";
export * from "./domain/memory.entity";
export * from "./presentation/memory.routes";
