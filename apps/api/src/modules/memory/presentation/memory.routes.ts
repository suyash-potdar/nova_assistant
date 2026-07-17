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

  fastify.post<{ Params: { id: string } }>(
    "/:id/confirm",
    { preHandler: requireAuth },
    async (req, reply: FastifyReply) => {
      const id = req.params.id;
      await memoryService.confirmMemory(id);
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
