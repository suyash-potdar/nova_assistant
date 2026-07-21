import { Db } from "mongodb";
import container from "../../shared/di/container";
import { MongoGraphRepository } from "./infrastructure/mongo-graph.repository";
import { GraphExtractorService } from "./application/graph-extractor.service";
import { KnowledgeGraphService } from "./application/knowledge-graph.service";
import { AiRuntimePort } from "../../shared/ports/ai-runtime.port";

export async function registerKnowledgeGraphModule(db: Db): Promise<void> {
  const graphRepo = new MongoGraphRepository(db);
  await graphRepo.ensureIndexes();
  container.register("GraphRepository", graphRepo);

  const aiRuntime = container.resolve<AiRuntimePort>("AiRuntimePort");

  const extractor = new GraphExtractorService(aiRuntime);
  container.register("GraphExtractorService", extractor);

  const graphService = new KnowledgeGraphService(graphRepo, extractor, db);
  container.register("KnowledgeGraphService", graphService);

  // Background sync existing database items into the graph
  graphService.syncAllDatabaseEntities().catch((err) => {
    console.error("[KnowledgeGraph] Startup entity sync failed:", err);
  });
}

export * from "./application/knowledge-graph.service";
export * from "./application/graph-extractor.service";
export * from "./domain/graph-node.entity";
export * from "./domain/graph-edge.entity";
export * from "./presentation/knowledge-graph.routes";
