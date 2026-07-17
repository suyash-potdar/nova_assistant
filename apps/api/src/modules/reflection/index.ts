import { Db } from "mongodb";
import container from "../../shared/di/container";
import { AiRuntimePort } from "../../shared/ports/ai-runtime.port";
import { MemoryService } from "../memory/application/memory.service";
import { ReflectionService } from "./application/reflection.service";

export function registerReflectionModule(db: Db): ReflectionService {
  const aiRuntime = container.resolve<AiRuntimePort>("AiRuntimePort");
  const memoryService = container.resolve<MemoryService>("MemoryService");

  const reflectionService = new ReflectionService(db, aiRuntime, memoryService);
  container.register("ReflectionService", reflectionService);
  return reflectionService;
}

export function startReflectionCron(
  reflectionService: ReflectionService,
): NodeJS.Timeout {
  // Run every 30 minutes
  const intervalMs = 30 * 60 * 1000;

  const timer = setInterval(async () => {
    console.log(
      "[ReflectionCron] Running semantic reflection for active users...",
    );
    await reflectionService.runReflectionForActiveUsers().catch((e) => {
      console.error("[ReflectionCron] Error:", e);
    });
  }, intervalMs);

  // Don't block process exit
  timer.unref();

  console.log("[ReflectionCron] Scheduled — runs every 30 minutes.");
  return timer;
}

export * from "./application/reflection.service";
