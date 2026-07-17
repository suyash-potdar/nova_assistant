import { Db, ObjectId } from "mongodb";

export interface SearchResult {
  type: "note" | "task" | "conversation" | "document";
  id: string;
  title: string;
  excerpt: string;
}

export class SearchService {
  constructor(private db: Db) {}

  async ensureIndexes(): Promise<void> {
    await Promise.all([
      this.db
        .collection("notes")
        .createIndex(
          { title: "text", content: "text" },
          { name: "notes_text_idx", default_language: "english" },
        ),
      this.db
        .collection("tasks")
        .createIndex(
          { title: "text" },
          { name: "tasks_text_idx", default_language: "english" },
        ),
      this.db
        .collection("conversations")
        .createIndex(
          { title: "text" },
          { name: "conversations_text_idx", default_language: "english" },
        ),
      this.db
        .collection("documents")
        .createIndex(
          { filename: "text" },
          { name: "documents_text_idx", default_language: "english" },
        ),
    ]);
  }

  async search(userId: string, query: string): Promise<SearchResult[]> {
    if (!query || query.trim().length < 2) return [];
    if (!ObjectId.isValid(userId)) return [];

    const userObjectId = new ObjectId(userId);
    const textFilter = { $text: { $search: query } };
    const projection = { score: { $meta: "textScore" } };
    const limit = 8;

    const [notes, tasks, conversations, documents] = await Promise.all([
      // Search Notes
      this.db
        .collection("notes")
        .find({ userId: userObjectId, ...textFilter }, { projection })
        .sort({ score: { $meta: "textScore" } })
        .limit(limit)
        .toArray()
        .then((docs) =>
          docs.map((d) => ({
            type: "note" as const,
            id: d._id!.toString(),
            title: d.title || "Untitled Note",
            excerpt: this.makeExcerpt(d.content, query),
          })),
        )
        .catch(() => [] as SearchResult[]),

      // Search Tasks
      this.db
        .collection("tasks")
        .find({ userId: userObjectId, ...textFilter }, { projection })
        .sort({ score: { $meta: "textScore" } })
        .limit(limit)
        .toArray()
        .then((docs) =>
          docs.map((d) => ({
            type: "task" as const,
            id: d._id!.toString(),
            title: d.title,
            excerpt: d.completed
              ? "Completed"
              : `Priority: ${d.priority || "medium"}`,
          })),
        )
        .catch(() => [] as SearchResult[]),

      // Search Conversations
      this.db
        .collection("conversations")
        .find({ userId: userObjectId, ...textFilter }, { projection })
        .sort({ score: { $meta: "textScore" } })
        .limit(limit)
        .toArray()
        .then((docs) =>
          docs.map((d) => ({
            type: "conversation" as const,
            id: d._id!.toString(),
            title: d.title || "Untitled Chat",
            excerpt: `Chat from ${new Date(d.createdAt).toLocaleDateString()}`,
          })),
        )
        .catch(() => [] as SearchResult[]),

      // Search Documents (filename match — also try regex fallback)
      this.db
        .collection("documents")
        .find({
          userId: userObjectId,
          $or: [textFilter, { filename: { $regex: query, $options: "i" } }],
        })
        .limit(limit)
        .toArray()
        .then((docs) =>
          docs.map((d) => ({
            type: "document" as const,
            id: d._id!.toString(),
            title: d.filename,
            excerpt: `${d.mimeType === "application/pdf" ? "PDF" : "Document"} · ${d.chunkCount ?? 0} chunks`,
          })),
        )
        .catch(() => [] as SearchResult[]),
    ]);

    // Interleave by type so all types appear near the top
    const merged: SearchResult[] = [];
    const groups = [notes, conversations, tasks, documents];
    const maxLen = Math.max(...groups.map((g) => g.length));
    for (let i = 0; i < maxLen; i++) {
      for (const group of groups) {
        if (group[i]) merged.push(group[i]);
      }
    }

    return merged.slice(0, 20);
  }

  private makeExcerpt(content: string = "", query: string): string {
    if (!content) return "";
    const lower = content.toLowerCase();
    const idx = lower.indexOf(query.toLowerCase().split(" ")[0]);
    if (idx === -1)
      return content.slice(0, 80) + (content.length > 80 ? "…" : "");
    const start = Math.max(0, idx - 30);
    const end = Math.min(content.length, idx + 70);
    return (
      (start > 0 ? "…" : "") +
      content.slice(start, end) +
      (end < content.length ? "…" : "")
    );
  }
}

export const SEARCH_SERVICE_TOKEN = "SearchService";
