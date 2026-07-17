import { Task } from "./task.entity";

export interface TaskRepository {
  findById(id: string): Promise<Task | null>;
  findByUserId(userId: string): Promise<Task[]>;
  create(task: Omit<Task, "id" | "createdAt" | "updatedAt">): Promise<Task>;
  update(
    id: string,
    task: Partial<Omit<Task, "id" | "userId" | "createdAt" | "updatedAt">>,
  ): Promise<void>;
  delete(id: string): Promise<void>;
}

export const TASK_REPOSITORY_TOKEN = "TaskRepository";
