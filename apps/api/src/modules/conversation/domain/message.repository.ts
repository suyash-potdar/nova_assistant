import { Message } from "./message.entity";

export interface MessageRepository {
  findByConversationId(conversationId: string): Promise<Message[]>;
  create(message: Omit<Message, "id" | "createdAt">): Promise<Message>;
  deleteByConversationId(conversationId: string): Promise<void>;
}

export const MESSAGE_REPOSITORY_TOKEN = "MessageRepository";
