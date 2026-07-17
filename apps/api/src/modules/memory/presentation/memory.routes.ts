import {
  FastifyInstance,
  FastifyPluginOptions,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import { MemoryService } from "../application/memory.service";
import { requireAuth } from "../../auth";
import container from "../../../shared/di/container";

export async function memoryRoutes(
  fastify: FastifyInstance,
  options: FastifyPluginOptions,
) {
  const memoryService = container.resolve<MemoryService>("MemoryService");

  fastify.get(
    "/",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const status = req.query ? (req.query as any).status : undefined;
      const memories = await memoryService.getMemories(userId, status);
      return reply.send({ data: memories });
    },
  );

  fastify.get(
    "/timeline",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const active = await memoryService.getMemories(userId, "active");
      const proposed = await memoryService.getMemories(userId, "proposed");
      const contradictions = await memoryService.getMemories(userId, "contradiction");
      const all = [...active, ...proposed, ...contradictions].sort(
        (a, b) => b.recency.getTime() - a.recency.getTime()
      );
      return reply.send({ data: all });
    },
  );

  fastify.post<{ Params: { id: string } }>(
    "/:id/confirm",
    { preHandler: requireAuth },
    async (req, reply: FastifyReply) => {
      const id = req.params.id;
      await memoryService.confirmMemory(id);
      return reply.send({ data: { success: true } });
    },
  );

  fastify.post<{ Params: { id: string }; Body: { resolution: "keep_new" | "keep_old" | "merge"; mergedContent?: string } }>(
    "/:id/resolve",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["resolution"],
          properties: {
            resolution: { type: "string", enum: ["keep_new", "keep_old", "merge"] },
            mergedContent: { type: "string" }
          }
        }
      }
    },
    async (req, reply: FastifyReply) => {
      const userId = req.user!.id;
      const id = req.params.id;
      const { resolution, mergedContent } = req.body;
      await memoryService.resolveContradiction(userId, id, resolution, mergedContent);
      return reply.send({ data: { success: true } });
    },
  );

  fastify.patch<{ Params: { id: string }; Body: { content: string } }>(
    "/:id",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["content"],
          properties: {
            content: { type: "string", minLength: 1 },
          },
        },
      },
    },
    async (req, reply: FastifyReply) => {
      const id = req.params.id;
      const { content } = req.body;
      await memoryService.updateMemoryContent(id, content);
      return reply.send({ data: { success: true } });
    },
  );

  fastify.delete<{ Params: { id: string } }>(
    "/:id",
    { preHandler: requireAuth },
    async (req, reply: FastifyReply) => {
      const id = req.params.id;
      await memoryService.deleteMemory(id);
      return reply.send({ data: { success: true } });
    },
  );
}
