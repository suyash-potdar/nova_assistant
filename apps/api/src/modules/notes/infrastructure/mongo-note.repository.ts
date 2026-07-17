import { Db, Collection, ObjectId } from "mongodb";
import { NoteRepository } from "../domain/note.repository";
import { Note } from "../domain/note.entity";

interface NoteDocument {
  _id?: ObjectId;
  userId: ObjectId;
  title: string;
  content: string;
  tags: string[];
  category: string;
  createdAt: Date;
  updatedAt: Date;
}

export class MongoNoteRepository implements NoteRepository {
  private collection: Collection<NoteDocument>;

  constructor(db: Db) {
    this.collection = db.collection<NoteDocument>("notes");
  }

  async findById(id: string): Promise<Note | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    if (!doc) return null;
    return this.mapToEntity(doc);
  }

  async findByUserId(userId: string): Promise<Note[]> {
    if (!ObjectId.isValid(userId)) return [];
    const docs = await this.collection
      .find({ userId: new ObjectId(userId) })
      .sort({ updatedAt: -1 })
      .toArray();
    return docs.map((d) => this.mapToEntity(d));
  }

  async create(
    note: Omit<Note, "id" | "createdAt" | "updatedAt">,
  ): Promise<Note> {
    const now = new Date();
    const documentDoc: NoteDocument = {
      userId: new ObjectId(note.userId),
      title: note.title,
      content: note.content,
      tags: note.tags,
      category: note.category,
      createdAt: now,
      updatedAt: now,
    };
    const result = await this.collection.insertOne(documentDoc);
    return {
      id: result.insertedId.toString(),
      userId: note.userId,
      title: note.title,
      content: note.content,
      tags: note.tags,
      category: note.category,
      createdAt: now,
      updatedAt: now,
    };
  }

  async update(
    id: string,
    note: Partial<Omit<Note, "id" | "userId" | "createdAt" | "updatedAt">>,
  ): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          ...note,
          updatedAt: new Date(),
        },
      },
    );
  }

  async delete(id: string): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.collection.deleteOne({ _id: new ObjectId(id) });
  }

  private mapToEntity(doc: NoteDocument): Note {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      title: doc.title,
      content: doc.content,
      tags: doc.tags,
      category: doc.category,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }
}
