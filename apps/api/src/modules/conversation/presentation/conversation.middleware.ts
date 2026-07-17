import { FastifyReply, FastifyRequest } from "fastify";
import { ConversationService } from "../application/conversation.service";
import container from "../../../shared/di/container";
import { AuthError } from "../../../shared/errors/app-error";

export async function requireConversationOwner(
  req: FastifyRequest,
  reply: FastifyReply,
) {
  const { id } = req.params as { id: string };
  const convoId = id;
  const user = req.user;
  if (!user) {
    throw new AuthError("Authentication required");
  }
  const convoService = container.resolve<ConversationService>(
    "ConversationService",
  );
  const convo = await convoService.getConversation(convoId);
  if (convo.userId !== user.id) {
    throw new AuthError("You do not have access to this conversation");
  }
}
