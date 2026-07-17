import { Db, Collection, ObjectId } from "mongodb";
import { MemoryRepository } from "../domain/memory.repository";
import { Memory } from "../domain/memory.entity";

interface MemoryDocument {
  _id?: ObjectId;
  userId: ObjectId;
  type: "episodic" | "preference" | "semantic";
  content: string;
  status: "proposed" | "active";
  importance: number;
  createdAt: Date;
  updatedAt: Date;
}

export class MongoMemoryRepository implements MemoryRepository {
  private collection: Collection<MemoryDocument>;

  constructor(db: Db) {
    this.collection = db.collection<MemoryDocument>("memories");
  }

  async findById(id: string): Promise<Memory | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    if (!doc) return null;
    return this.mapToEntity(doc);
  }

  async findByUserId(
    userId: string,
    filters?: { status?: Memory["status"]; type?: Memory["type"] },
  ): Promise<Memory[]> {
    if (!ObjectId.isValid(userId)) return [];

    const query: any = { userId: new ObjectId(userId) };
    if (filters?.status) query.status = filters.status;
    if (filters?.type) query.type = filters.type;

    const docs = await this.collection
      .find(query)
      .sort({ createdAt: -1 })
      .toArray();
    return docs.map((d) => this.mapToEntity(d));
  }

  async create(
    memory: Omit<Memory, "id" | "createdAt" | "updatedAt">,
  ): Promise<Memory> {
    const doc: MemoryDocument = {
      userId: new ObjectId(memory.userId),
      type: memory.type,
      content: memory.content,
      status: memory.status,
      importance: memory.importance,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const result = await this.collection.insertOne(doc);
    return {
      id: result.insertedId.toString(),
      userId: memory.userId,
      type: memory.type,
      content: memory.content,
      status: memory.status,
      importance: memory.importance,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  async updateStatus(id: string, status: Memory["status"]): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { status, updatedAt: new Date() } },
    );
  }

  async updateContent(id: string, content: string): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { content, updatedAt: new Date() } },
    );
  }

  async delete(id: string): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.collection.deleteOne({ _id: new ObjectId(id) });
  }

  private mapToEntity(doc: MemoryDocument): Memory {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      type: doc.type,
      content: doc.content,
      status: doc.status,
      importance: doc.importance,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }
}
