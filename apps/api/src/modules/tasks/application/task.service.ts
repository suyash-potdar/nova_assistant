import { TaskRepository } from "../domain/task.repository";
import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";
import { TASK_PARSE_PROMPT } from "@nova/prompts";
import { Task } from "../domain/task.entity";
import { NotFoundError } from "../../../shared/errors/app-error";
import { parseJSONObject } from "../../../shared/utils/json";
import { KnowledgeGraphService } from "../../knowledge-graph/application/knowledge-graph.service";
import container from "../../../shared/di/container";

export class TaskService {
  constructor(
    private taskRepo: TaskRepository,
    private aiRuntime: AiRuntimePort,
    private graphService?: KnowledgeGraphService,
  ) {}

  private getGraphService(): KnowledgeGraphService | null {
    if (this.graphService) return this.graphService;
    try {
      return container.resolve<KnowledgeGraphService>("KnowledgeGraphService");
    } catch {
      return null;
    }
  }

  async listTasks(userId: string): Promise<Task[]> {
    return this.taskRepo.findByUserId(userId);
  }

  async createTask(userId: string, title: string): Promise<Task> {
    const task = await this.taskRepo.create({
      userId,
      title,
      completed: false,
      priority: "medium",
      dueDate: null,
      category: "Inbox",
      tags: [],
    });

    this.parseTaskInBackground(task.id, title).catch((err) => {
      console.error(`Failed background task parsing for ${task.id}:`, err);
    });

    const graph = this.getGraphService();
    if (graph) {
      graph
        .ingestContentEntity(userId, "task", task.id, title, title)
        .catch((err) => console.error("Failed graph ingestion for task:", err));
    }

    return task;
  }

  async updateTask(
    userId: string,
    id: string,
    updates: Partial<Omit<Task, "id" | "userId" | "createdAt" | "updatedAt">>,
  ): Promise<Task> {
    const task = await this.taskRepo.findById(id);
    if (!task || task.userId !== userId) {
      throw new NotFoundError("Task not found");
    }

    await this.taskRepo.update(id, updates);

    if (updates.title !== undefined) {
      this.parseTaskInBackground(id, updates.title).catch((err) => {
        console.error(`Failed background task parsing for ${id}:`, err);
      });

      const graph = this.getGraphService();
      if (graph) {
        graph
          .ingestContentEntity(userId, "task", id, updates.title, updates.title)
          .catch((err) => console.error("Failed graph update for task:", err));
      }
    }

    const updated = await this.taskRepo.findById(id);
    return updated!;
  }

  async deleteTask(userId: string, id: string): Promise<void> {
    const task = await this.taskRepo.findById(id);
    if (!task || task.userId !== userId) {
      throw new NotFoundError("Task not found");
    }
    await this.taskRepo.delete(id);
  }

  private async parseTaskInBackground(
    id: string,
    title: string,
  ): Promise<void> {
    const nowStr = new Date().toISOString().substring(0, 10);
    const prompt = TASK_PARSE_PROMPT(nowStr);

    try {
      const response = await this.aiRuntime.chat(
        [
          {
            role: "system",
            content:
              "You are a JSON-only parser. Do not wrap output in markdown code blocks.",
          },
          { role: "user", content: `${prompt}\n${title}` },
        ],
        { temperature: 0.1 },
      );

      const parsed = parseJSONObject<any>(response);
      if (parsed && typeof parsed === "object") {
        const priority =
          parsed.priority === "low" ||
          parsed.priority === "medium" ||
          parsed.priority === "high"
            ? parsed.priority
            : "medium";
        const category = parsed.category || "Inbox";
        const tags = Array.isArray(parsed.tags) ? parsed.tags : [];

        let dueDate: Date | null = null;
        if (parsed.dueDate && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dueDate)) {
          dueDate = new Date(parsed.dueDate);
        }

        await this.taskRepo.update(id, { priority, category, tags, dueDate });
      }
    } catch (e) {
      console.error("Task parsing failed:", e);
    }
  }
}

export const TASK_SERVICE_TOKEN = "TaskService";
