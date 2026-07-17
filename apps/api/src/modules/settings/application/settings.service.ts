import { Db, Collection, ObjectId } from "mongodb";

interface UserSettingsDocument {
  _id?: ObjectId;
  userId: ObjectId;
  enabledTools: string[];
  updatedAt: Date;
}

export class SettingsService {
  private collection: Collection<UserSettingsDocument>;

  constructor(db: Db) {
    this.collection = db.collection<UserSettingsDocument>("user_settings");
  }

  async getEnabledTools(userId: string): Promise<string[]> {
    if (!ObjectId.isValid(userId)) return [];
    const doc = await this.collection.findOne({
      userId: new ObjectId(userId),
    });
    return doc?.enabledTools ?? [];
  }

  async setEnabledTools(userId: string, enabledTools: string[]): Promise<void> {
    if (!ObjectId.isValid(userId)) return;
    await this.collection.updateOne(
      { userId: new ObjectId(userId) },
      {
        $set: {
          enabledTools,
          updatedAt: new Date(),
        },
        $setOnInsert: { userId: new ObjectId(userId) },
      },
      { upsert: true },
    );
  }

  async toggleTool(
    userId: string,
    toolName: string,
    enabled: boolean,
  ): Promise<string[]> {
    const current = await this.getEnabledTools(userId);
    let updated: string[];

    if (enabled) {
      updated = current.includes(toolName) ? current : [...current, toolName];
    } else {
      updated = current.filter((t) => t !== toolName);
    }

    await this.setEnabledTools(userId, updated);
    return updated;
  }
}
