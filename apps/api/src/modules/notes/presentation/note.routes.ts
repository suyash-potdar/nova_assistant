import {
  FastifyInstance,
  FastifyPluginOptions,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import { NoteService } from "../application/note.service";
import { requireAuth } from "../../auth";
import container from "../../../shared/di/container";

export async function noteRoutes(
  fastify: FastifyInstance,
  options: FastifyPluginOptions,
) {
  const noteService = container.resolve<NoteService>("NoteService");

  fastify.get(
    "/",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const notes = await noteService.listNotes(userId);
      return reply.send({ data: notes });
    },
  );

  fastify.post(
    "/",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          required: ["title", "content"],
          properties: {
            title: { type: "string", minLength: 1 },
            content: { type: "string" },
          },
        },
      },
    },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const { title, content } = req.body as { title: string; content: string };
      const note = await noteService.createNote(userId, title, content);
      return reply.status(201).send({ data: note });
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
            content: { type: "string" },
          },
        },
      },
    },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const { id } = req.params as { id: string };
      const body = req.body as { title?: string; content?: string };
      const note = await noteService.updateNote(userId, id, body);
      return reply.send({ data: note });
    },
  );

  fastify.delete(
    "/:id",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const { id } = req.params as { id: string };
      await noteService.deleteNote(userId, id);
      return reply.send({ data: { success: true } });
    },
  );
}
