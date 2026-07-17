import { Db, Collection, ObjectId } from "mongodb";
import { AuthRepository } from "../domain/auth.repository";
import { User } from "../domain/user.entity";

interface UserDocument {
  _id?: ObjectId;
  username: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

export class MongoAuthRepository implements AuthRepository {
  private collection: Collection<UserDocument>;

  constructor(db: Db) {
    this.collection = db.collection<UserDocument>("users");
  }

  async findByUsername(username: string): Promise<User | null> {
    const doc = await this.collection.findOne({ username });
    if (!doc) return null;
    return this.mapToEntity(doc);
  }

  async findById(id: string): Promise<User | null> {
    if (!ObjectId.isValid(id)) return null;
    const doc = await this.collection.findOne({ _id: new ObjectId(id) });
    if (!doc) return null;
    return this.mapToEntity(doc);
  }

  async create(
    user: Omit<User, "id" | "createdAt" | "updatedAt">,
  ): Promise<User> {
    const doc: UserDocument = {
      username: user.username,
      passwordHash: user.passwordHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const result = await this.collection.insertOne(doc);
    return {
      id: result.insertedId.toString(),
      username: doc.username,
      passwordHash: doc.passwordHash,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }

  private mapToEntity(doc: UserDocument): User {
    return {
      id: doc._id!.toString(),
      username: doc.username,
      passwordHash: doc.passwordHash,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    };
  }
}
