import {
  FastifyInstance,
  FastifyPluginOptions,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import { TaskService } from "../application/task.service";
import { requireAuth } from "../../auth";
import container from "../../../shared/di/container";

export async function taskRoutes(
  fastify: FastifyInstance,
  options: FastifyPluginOptions,
) {
  const taskService = container.resolve<TaskService>("TaskService");

  fastify.get(
    "/",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const tasks = await taskService.listTasks(userId);
      return reply.send({ data: tasks });
    },
  );

  fastify.post(
    "/",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["title"],
          properties: {
            title: { type: "string", minLength: 1 },
          },
        },
      },
    },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const { title } = req.body as { title: string };
      const task = await taskService.createTask(userId, title);
      return reply.status(201).send({ data: task });
    },
  );

  fastify.patch(
    "/:id",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          properties: {
            title: { type: "string", minLength: 1 },
            completed: { type: "boolean" },
            priority: { type: "string", enum: ["low", "medium", "high"] },
          },
        },
      },
    },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const { id } = req.params as { id: string };
      const body = req.body as {
        title?: string;
        completed?: boolean;
        priority?: "low" | "medium" | "high";
      };
      const task = await taskService.updateTask(userId, id, body);
      return reply.send({ data: task });
    },
  );

  fastify.delete(
    "/:id",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const { id } = req.params as { id: string };
      await taskService.deleteTask(userId, id);
      return reply.send({ data: { success: true } });
    },
  );
}
