import { Db, Collection, ObjectId } from "mongodb";
import { DocumentRepository } from "../domain/document.repository";
import { Document } from "../domain/document.entity";

interface DocumentDocument {
  _id?: ObjectId;
  userId: ObjectId;
  filename: string;
  mimeType: string;
  storagePath: string;
  status: "processing" | "indexed" | "failed";
  chunkCount: number;
  createdAt: Date;
}

export class MongoDocumentRepository implements DocumentRepository {
  private collection: Collection<DocumentDocument>;

  constructor(db: Db) {
    this.collection = db.collection<DocumentDocument>("documents");
  }

  async findById(id: string): Promise<Document | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    if (!doc) return null;
    return this.mapToEntity(doc);
  }

  async findByUserId(userId: string): Promise<Document[]> {
    if (!ObjectId.isValid(userId)) return [];
    const docs = await this.collection
      .find({ userId: new ObjectId(userId) })
      .sort({ createdAt: -1 })
      .toArray();
    return docs.map((d) => this.mapToEntity(d));
  }

  async create(doc: Omit<Document, "id" | "createdAt">): Promise<Document> {
    const documentDoc: DocumentDocument = {
      userId: new ObjectId(doc.userId),
      filename: doc.filename,
      mimeType: doc.mimeType,
      storagePath: doc.storagePath,
      status: doc.status,
      chunkCount: doc.chunkCount,
      createdAt: new Date(),
    };
    const result = await this.collection.insertOne(documentDoc);
    return {
      id: result.insertedId.toString(),
      userId: doc.userId,
      filename: doc.filename,
      mimeType: doc.mimeType,
      storagePath: doc.storagePath,
      status: doc.status,
      chunkCount: doc.chunkCount,
      createdAt: documentDoc.createdAt,
    };
  }

  async updateStatus(
    id: string,
    status: Document["status"],
    chunkCount?: number,
  ): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    const update: any = { status };
    if (chunkCount !== undefined) {
      update.chunkCount = chunkCount;
    }

    await this.collection.updateOne(
      { _id: new ObjectId(id) },
      { $set: update },
    );
  }

  async delete(id: string): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.collection.deleteOne({ _id: new ObjectId(id) });
  }

  private mapToEntity(doc: DocumentDocument): Document {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      filename: doc.filename,
      mimeType: doc.mimeType,
      storagePath: doc.storagePath,
      status: doc.status,
      chunkCount: doc.chunkCount,
      createdAt: doc.createdAt,
    };
  }
}
