import { Db } from "mongodb";
import container from "../../shared/di/container";
import { MongoConversationRepository } from "./infrastructure/mongo-conversation.repository";
import { MongoMessageRepository } from "./infrastructure/mongo-message.repository";
import { ConversationService } from "./application/conversation.service";

export function registerConversationModule(db: Db) {
  const conversationRepo = new MongoConversationRepository(db);
  container.register("ConversationRepository", conversationRepo);

  const messageRepo = new MongoMessageRepository(db);
  container.register("MessageRepository", messageRepo);

  const conversationService = new ConversationService(
    conversationRepo,
    messageRepo,
  );
  container.register("ConversationService", conversationService);
}

export * from "./application/conversation.service";
export * from "./domain/conversation.entity";
export * from "./domain/message.entity";
export * from "./presentation/conversation.routes";
export * from "./presentation/conversation.middleware";
