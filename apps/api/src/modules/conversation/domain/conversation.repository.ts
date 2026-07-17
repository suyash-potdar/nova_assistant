import { Conversation } from "./conversation.entity";

export interface ConversationRepository {
  findById(id: string): Promise<Conversation | null>;
  findByUserId(userId: string): Promise<Conversation[]>;
  create(
    conversation: Omit<Conversation, "id" | "createdAt" | "updatedAt">,
  ): Promise<Conversation>;
  updateTitle(id: string, title: string): Promise<void>;
  delete(id: string): Promise<void>;
}

export const CONVERSATION_REPOSITORY_TOKEN = "ConversationRepository";
