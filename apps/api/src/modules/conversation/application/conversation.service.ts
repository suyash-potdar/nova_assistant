import { ConversationRepository } from "../domain/conversation.repository";
import { MessageRepository } from "../domain/message.repository";
import { Conversation } from "../domain/conversation.entity";
import { Message } from "../domain/message.entity";
import { NotFoundError } from "../../../shared/errors/app-error";

export class ConversationService {
  constructor(
    private conversationRepo: ConversationRepository,
    private messageRepo: MessageRepository,
  ) {}

  async createConversation(
    userId: string,
    title: string,
  ): Promise<Conversation> {
    return this.conversationRepo.create({ userId, title });
  }

  async getConversation(id: string): Promise<Conversation> {
    const convo = await this.conversationRepo.findById(id);
    if (!convo) {
      throw new NotFoundError("Conversation not found");
    }
    return convo;
  }

  async getUserConversations(userId: string): Promise<Conversation[]> {
    return this.conversationRepo.findByUserId(userId);
  }

  async getConversationMessages(conversationId: string): Promise<Message[]> {
    return this.messageRepo.findByConversationId(conversationId);
  }

  async addMessage(
    conversationId: string,
    role: Message["role"],
    content: string,
  ): Promise<Message> {
    const convo = await this.conversationRepo.findById(conversationId);
    if (!convo) {
      throw new NotFoundError("Conversation not found");
    }

    const message = await this.messageRepo.create({
      conversationId,
      role,
      content,
    });
    await this.conversationRepo.updateTitle(conversationId, convo.title);
    return message;
  }

  async deleteConversation(id: string): Promise<void> {
    await this.messageRepo.deleteByConversationId(id);
    await this.conversationRepo.delete(id);
  }
}

export const CONVERSATION_SERVICE_TOKEN = "ConversationService";
