import { describe, it, expect, vi, beforeEach } from "vitest";
import { SearchService } from "./search.service";

function makeDb(overrides: Record<string, any> = {}) {
  const makeCol = (docs: any[]) => ({
    createIndex: vi.fn().mockResolvedValue(undefined),
    find: vi.fn().mockReturnValue({
      sort: vi.fn().mockReturnThis(),
      limit: vi.fn().mockReturnThis(),
      toArray: vi.fn().mockResolvedValue(docs),
    }),
  });

  return {
    collection: vi.fn((name: string) => {
      return overrides[name] ?? makeCol([]);
    }),
  } as any;
}

describe("SearchService", () => {
  it("should return empty array for a query shorter than 2 chars", async () => {
    const db = makeDb();
    const svc = new SearchService(db);
    const results = await svc.search("507f1f77bcf86cd799439011", "a");
    expect(results).toEqual([]);
  });

  it("should return empty array for invalid userId", async () => {
    const db = makeDb();
    const svc = new SearchService(db);
    const results = await svc.search("not-an-object-id", "hello");
    expect(results).toEqual([]);
  });

  it("should merge and interleave results from multiple collections", async () => {
    const { ObjectId } = await import("mongodb");
    const userId = new ObjectId();

    const noteDoc = {
      _id: new ObjectId(),
      title: "Test Note",
      content: "hello world",
      userId,
    };
    const taskDoc = {
      _id: new ObjectId(),
      title: "Test Task",
      completed: false,
      priority: "high",
      userId,
    };
    const convoDoc = {
      _id: new ObjectId(),
      title: "Test Chat",
      createdAt: new Date(),
      userId,
    };

    const makeTextCol = (docs: any[]) => ({
      createIndex: vi.fn().mockResolvedValue(undefined),
      find: vi.fn().mockReturnValue({
        sort: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        toArray: vi.fn().mockResolvedValue(docs),
      }),
    });

    const db = {
      collection: vi.fn((name: string) => {
        if (name === "notes") return makeTextCol([noteDoc]);
        if (name === "tasks") return makeTextCol([taskDoc]);
        if (name === "conversations") return makeTextCol([convoDoc]);
        if (name === "documents") return makeTextCol([]);
        return makeTextCol([]);
      }),
    } as any;

    const svc = new SearchService(db);
    const results = await svc.search(userId.toString(), "test");
    expect(results.length).toBe(3);
    expect(results.map((r) => r.type)).toContain("note");
    expect(results.map((r) => r.type)).toContain("task");
    expect(results.map((r) => r.type)).toContain("conversation");
  });
});
