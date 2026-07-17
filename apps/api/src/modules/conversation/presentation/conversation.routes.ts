import {
  FastifyInstance,
  FastifyPluginOptions,
  FastifyReply,
  FastifyRequest,
} from "fastify";
import { ConversationService } from "../application/conversation.service";
import { AssistantService } from "../../assistant/application/assistant.service";
import { requireAuth } from "../../auth";
import { requireConversationOwner } from "./conversation.middleware";
import container from "../../../shared/di/container";

export async function conversationRoutes(
  fastify: FastifyInstance,
  options: FastifyPluginOptions,
) {
  const convoService = container.resolve<ConversationService>(
    "ConversationService",
  );

  // List all conversations
  fastify.get(
    "/",
    { preHandler: requireAuth },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const conversations = await convoService.getUserConversations(userId);
      return reply.send({ data: conversations });
    },
  );

  // Create new conversation
  fastify.post(
    "/",
    {
      preHandler: requireAuth,
      schema: {
        body: {
          type: "object",
          properties: {
            title: { type: "string", minLength: 1 },
          },
        },
      },
    },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const userId = req.user!.id;
      const { title } = req.body as { title?: string };
      const convoTitle = title || "New Chat";
      const convo = await convoService.createConversation(userId, convoTitle);
      return reply.status(201).send({ data: convo });
    },
  );

  // List messages for a thread
  fastify.get(
    "/:id/messages",
    {
      preHandler: [requireAuth, requireConversationOwner],
    },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const { id } = req.params as { id: string };
      const messages = await convoService.getConversationMessages(id);
      return reply.send({ data: messages });
    },
  );

  // Delete conversation
  fastify.delete(
    "/:id",
    {
      preHandler: [requireAuth, requireConversationOwner],
    },
    async (req: FastifyRequest, reply: FastifyReply) => {
      const { id } = req.params as { id: string };
      await convoService.deleteConversation(id);
      return reply.send({ data: { success: true } });
    },
  );

  // Streaming WebSocket chat endpoint
  fastify.get(
    "/:id/stream",
    {
      websocket: true,
      preHandler: [requireAuth, requireConversationOwner],
    },
    (socket, req: FastifyRequest) => {
      const assistantService =
        container.resolve<AssistantService>("AssistantService");
      const { id } = req.params as { id: string };
      const conversationId = id;

      socket.on("message", async (messageBuffer: any) => {
        try {
          const data = JSON.parse(messageBuffer.toString());
          if (data.type === "message" && data.content) {
            const userMessage = data.content;

            const stream = assistantService.generateResponseStream(
              conversationId,
              userMessage,
            );
            for await (const chunk of stream) {
              socket.send(JSON.stringify({ type: "chunk", content: chunk }));
            }
            socket.send(JSON.stringify({ type: "done" }));
          }
        } catch (err: any) {
          socket.send(JSON.stringify({ type: "error", message: err.message }));
        }
      });
    },
  );
}
