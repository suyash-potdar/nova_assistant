import { Db, Collection, ObjectId } from "mongodb";
import { MessageRepository } from "../domain/message.repository";
import { Message } from "../domain/message.entity";

interface MessageDocument {
  _id?: ObjectId;
  conversationId: ObjectId;
  role: "user" | "assistant" | "system" | "tool";
  content: string;
  createdAt: Date;
}

export class MongoMessageRepository implements MessageRepository {
  private collection: Collection<MessageDocument>;

  constructor(db: Db) {
    this.collection = db.collection<MessageDocument>("messages");
  }

  async findByConversationId(conversationId: string): Promise<Message[]> {
    if (!ObjectId.isValid(conversationId)) return [];
    const docs = await this.collection
      .find({ conversationId: new ObjectId(conversationId) })
      .sort({ createdAt: 1 })
      .toArray();
    return docs.map((d) => this.mapToEntity(d));
  }

  async create(message: Omit<Message, "id" | "createdAt">): Promise<Message> {
    const doc: MessageDocument = {
      conversationId: new ObjectId(message.conversationId),
      role: message.role,
      content: message.content,
      createdAt: new Date(),
    };
    const result = await this.collection.insertOne(doc);
    return {
      id: result.insertedId.toString(),
      conversationId: message.conversationId,
      role: message.role,
      content: message.content,
      createdAt: doc.createdAt,
    };
  }

  async deleteByConversationId(conversationId: string): Promise<void> {
    if (!ObjectId.isValid(conversationId)) return;
    await this.collection.deleteMany({
      conversationId: new ObjectId(conversationId),
    });
  }

  private mapToEntity(doc: MessageDocument): Message {
    return {
      id: doc._id!.toString(),
      conversationId: doc.conversationId.toString(),
      role: doc.role,
      content: doc.content,
      createdAt: doc.createdAt,
    };
  }
}
