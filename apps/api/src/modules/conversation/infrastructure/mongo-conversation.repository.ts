import { Db, Collection, ObjectId } from "mongodb";
import { ConversationRepository } from "../domain/conversation.repository";
import { Conversation } from "../domain/conversation.entity";

interface ConversationDocument {
  _id?: ObjectId;
  userId: ObjectId;
  title: string;
  createdAt: Date;
  updatedAt: Date;
}

export class MongoConversationRepository implements ConversationRepository {
  private collection: Collection<ConversationDocument>;

  constructor(db: Db) {
    this.collection = db.collection<ConversationDocument>("conversations");
  }

  async findById(id: string): Promise<Conversation | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    if (!doc) return null;
    return this.mapToEntity(doc);
  }

  async findByUserId(userId: string): Promise<Conversation[]> {
    if (!ObjectId.isValid(userId)) return [];
    const docs = await this.collection
      .find({ userId: new ObjectId(userId) })
      .sort({ updatedAt: -1 })
      .toArray();
    return docs.map((d) => this.mapToEntity(d));
  }

  async create(
    conversation: Omit<Conversation, "id" | "createdAt" | "updatedAt">,
  ): Promise<Conversation> {
    const doc: ConversationDocument = {
      userId: new ObjectId(conversation.userId),
      title: conversation.title,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const result = await this.collection.insertOne(doc);
    return {
      id: result.insertedId.toString(),
      userId: conversation.userId,
      title: doc.title,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  async updateTitle(id: string, title: string): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { title, updatedAt: new Date() } },
    );
  }

  async delete(id: string): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.collection.deleteOne({ _id: new ObjectId(id) });
  }

  private mapToEntity(doc: ConversationDocument): Conversation {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      title: doc.title,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }
}
