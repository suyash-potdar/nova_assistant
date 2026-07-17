import { Db } from "mongodb";
import container from "../../shared/di/container";
import { MongoTaskRepository } from "./infrastructure/mongo-task.repository";
import { TaskService } from "./application/task.service";
import { AiRuntimePort } from "../../shared/ports/ai-runtime.port";

export function registerTasksModule(db: Db) {
  const taskRepo = new MongoTaskRepository(db);
  container.register("TaskRepository", taskRepo);

  const aiRuntime = container.resolve<AiRuntimePort>("AiRuntimePort");
  const taskService = new TaskService(taskRepo, aiRuntime);
  container.register("TaskService", taskService);
}

export * from "./application/task.service";
export * from "./domain/task.entity";
export * from "./presentation/task.routes";
