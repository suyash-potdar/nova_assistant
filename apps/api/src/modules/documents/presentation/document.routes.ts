import {
  FastifyInstance,
  FastifyPluginOptions,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import { DocumentService } from "../application/document.service";
import { requireAuth } from "../../auth";
import container from "../../../shared/di/container";
import { ValidationError } from "../../../shared/errors/app-error";

export async function documentRoutes(
  fastify: FastifyInstance,
  options: FastifyPluginOptions,
) {
  const documentService = container.resolve<DocumentService>("DocumentService");

  fastify.get(
    "/",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const docs = await documentService.listUserDocuments(userId);
      return reply.send({ data: docs });
    },
  );

  fastify.post(
    "/",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const data = await req.file();

      if (!data) {
        throw new ValidationError("No file uploaded");
      }

      const fileBuffer = await data.toBuffer();
      const doc = await documentService.uploadAndProcessDocument(
        userId,
        data.filename,
        data.mimetype,
        fileBuffer,
      );

      return reply.status(201).send({ data: doc });
    },
  );

  fastify.delete(
    "/:id",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const { id } = req.params as { id: string };
      await documentService.deleteDocument(id);
      return reply.send({ data: { success: true } });
    },
  );
}
