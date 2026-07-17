import { Db, Collection, ObjectId } from "mongodb";
import { MemoryRepository } from "../domain/memory.repository";
import { Memory } from "../domain/memory.entity";

interface MemoryDocument {
  _id?: ObjectId;
  userId: ObjectId;
  type: "episodic" | "preference" | "semantic";
  content: string;
  status: "proposed" | "active" | "archived" | "contradiction";
  importance: number;
  confidence: number;
  frequency: number;
  recency: Date;
  source: string;
  verificationStatus: "unverified" | "verified" | "refuted";
  semanticLinks: {
    targetMemoryId: ObjectId;
    relationType: string;
  }[];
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
    const now = new Date();
    const doc: MemoryDocument = {
      userId: new ObjectId(memory.userId),
      type: memory.type,
      content: memory.content,
      status: memory.status,
      importance: memory.importance,
      confidence: memory.confidence ?? 1.0,
      frequency: memory.frequency ?? 1,
      recency: memory.recency ?? now,
      source: memory.source ?? "direct",
      verificationStatus: memory.verificationStatus ?? "unverified",
      semanticLinks: (memory.semanticLinks ?? []).map((l) => ({
        targetMemoryId: new ObjectId(l.targetMemoryId),
        relationType: l.relationType,
      })),
      createdAt: now,
      updatedAt: now,
    };
    const result = await this.collection.insertOne(doc);
    return {
      id: result.insertedId.toString(),
      userId: memory.userId,
      type: memory.type,
      content: memory.content,
      status: memory.status,
      importance: memory.importance,
      confidence: doc.confidence,
      frequency: doc.frequency,
      recency: doc.recency,
      source: doc.source,
      verificationStatus: doc.verificationStatus,
      semanticLinks: memory.semanticLinks ?? [],
      createdAt: now,
      updatedAt: now,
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

  async update(
    id: string,
    updates: Partial<Omit<Memory, "id" | "userId" | "createdAt" | "updatedAt">>,
  ): Promise<void> {
    if (!ObjectId.isValid(id)) return;

    const mongoUpdates: any = { ...updates };
    if (updates.semanticLinks) {
      mongoUpdates.semanticLinks = updates.semanticLinks.map((l) => ({
        targetMemoryId: new ObjectId(l.targetMemoryId),
        relationType: l.relationType,
      }));
    }

    await this.collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: { ...mongoUpdates, updatedAt: new Date() } },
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
      confidence: doc.confidence ?? 1.0,
      frequency: doc.frequency ?? 1,
      recency: doc.recency ?? doc.createdAt,
      source: doc.source ?? "direct",
      verificationStatus: doc.verificationStatus ?? "unverified",
      semanticLinks: (doc.semanticLinks ?? []).map((l) => ({
        targetMemoryId: l.targetMemoryId.toString(),
        relationType: l.relationType,
      })),
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }
}
