import { Db, Collection, ObjectId } from "mongodb";
import { TaskRepository } from "../domain/task.repository";
import { Task } from "../domain/task.entity";

interface TaskDocument {
  _id?: ObjectId;
  userId: ObjectId;
  title: string;
  completed: boolean;
  priority: "low" | "medium" | "high";
  dueDate: Date | null;
  tags: string[];
  category: string;
  createdAt: Date;
  updatedAt: Date;
}

export class MongoTaskRepository implements TaskRepository {
  private collection: Collection<TaskDocument>;

  constructor(db: Db) {
    this.collection = db.collection<TaskDocument>("tasks");
  }

  async findById(id: string): Promise<Task | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    if (!doc) return null;
    return this.mapToEntity(doc);
  }

  async findByUserId(userId: string): Promise<Task[]> {
    if (!ObjectId.isValid(userId)) return [];
    const docs = await this.collection
      .find({ userId: new ObjectId(userId) })
      .sort({ createdAt: -1 })
      .toArray();
    return docs.map((d) => this.mapToEntity(d));
  }

  async create(
    task: Omit<Task, "id" | "createdAt" | "updatedAt">,
  ): Promise<Task> {
    const now = new Date();
    const documentDoc: TaskDocument = {
      userId: new ObjectId(task.userId),
      title: task.title,
      completed: task.completed,
      priority: task.priority,
      dueDate: task.dueDate,
      tags: task.tags,
      category: task.category,
      createdAt: now,
      updatedAt: now,
    };
    const result = await this.collection.insertOne(documentDoc);
    return {
      id: result.insertedId.toString(),
      userId: task.userId,
      title: task.title,
      completed: task.completed,
      priority: task.priority,
      dueDate: task.dueDate,
      tags: task.tags,
      category: task.category,
      createdAt: now,
      updatedAt: now,
    };
  }

  async update(
    id: string,
    task: Partial<Omit<Task, "id" | "userId" | "createdAt" | "updatedAt">>,
  ): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.collection.updateOne(
      { _id: new ObjectId(id) },
      {
        $set: {
          ...task,
          updatedAt: new Date(),
        },
      },
    );
  }

  async delete(id: string): Promise<void> {
    if (!ObjectId.isValid(id)) return;
    await this.collection.deleteOne({ _id: new ObjectId(id) });
  }

  private mapToEntity(doc: TaskDocument): Task {
    return {
      id: doc._id!.toString(),
      userId: doc.userId.toString(),
      title: doc.title,
      completed: doc.completed,
      priority: doc.priority,
      dueDate: doc.dueDate,
      tags: doc.tags,
      category: doc.category,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }
}
