import { Db } from "mongodb";
import container from "../../shared/di/container";
import { SearchService } from "./application/search.service";

export async function registerSearchModule(db: Db): Promise<void> {
  const searchService = new SearchService(db);
  // Create text indexes if not already present
  await searchService.ensureIndexes();
  container.register("SearchService", searchService);
}

export * from "./application/search.service";
export * from "./presentation/search.routes";
