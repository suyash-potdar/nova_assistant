import {
  VectorMemory,
  VectorMemoryRepository,
} from "../domain/vector-memory.repository";

export class QdrantMemoryRepository implements VectorMemoryRepository {
  private baseUrl: string;
  private collectionName = "memories";

  constructor(baseUrl = "http://127.0.0.1:6333") {
    this.baseUrl = baseUrl;
  }

  private toUUID(mongoId: string): string {
    const clean = mongoId.replace(/[^a-fA-F0-9]/g, "");
    if (clean.length !== 24) {
      throw new Error(`Invalid Mongo ID format: ${mongoId}`);
    }
    return `${clean.substring(0, 8)}-${clean.substring(8, 12)}-${clean.substring(12, 16)}-${clean.substring(16, 20)}-${clean.substring(20)}00000000`;
  }

  async initializeCollection(): Promise<void> {
    try {
      const checkRes = await fetch(
        `${this.baseUrl}/collections/${this.collectionName}`,
      );
      if (checkRes.ok) return;

      const createRes = await fetch(
        `${this.baseUrl}/collections/${this.collectionName}`,
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            vectors: {
              size: 1024, // dimensions for BGE-M3 model
              distance: "Cosine",
            },
          }),
        },
      );

      if (!createRes.ok) {
        throw new Error(
          `Failed to create Qdrant collection: ${createRes.statusText}`,
        );
      }
    } catch (e) {
      console.error("Qdrant initialization error:", e);
    }
  }

  async upsert(memory: VectorMemory, vector: number[]): Promise<void> {
    const pointId = this.toUUID(memory.id);
    const res = await fetch(
      `${this.baseUrl}/collections/${this.collectionName}/points?wait=true`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          points: [
            {
              id: pointId,
              vector,
              payload: {
                userId: memory.userId,
                memoryId: memory.id,
                content: memory.content,
              },
            },
          ],
        }),
      },
    );

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Qdrant upsert failed: ${res.statusText} - ${errorText}`);
    }
  }

  async search(
    userId: string,
    queryVector: number[],
    limit = 5,
  ): Promise<{ memoryId: string; content: string; score: number }[]> {
    const res = await fetch(
      `${this.baseUrl}/collections/${this.collectionName}/points/search`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vector: queryVector,
          limit,
          filter: {
            must: [
              {
                key: "userId",
                match: {
                  value: userId,
                },
              },
            ],
          },
          with_payload: true,
        }),
      },
    );

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Qdrant search failed: ${res.statusText} - ${errorText}`);
    }

    const payload = (await res.json()) as any;
    const results = payload.result || [];
    return results.map((r: any) => ({
      memoryId: r.payload?.memoryId || "",
      content: r.payload?.content || "",
      score: r.score,
    }));
  }

  async delete(memoryId: string): Promise<void> {
    const pointId = this.toUUID(memoryId);
    const res = await fetch(
      `${this.baseUrl}/collections/${this.collectionName}/points/delete?wait=true`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          points: [pointId],
        }),
      },
    );

    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Qdrant delete failed: ${res.statusText} - ${errorText}`);
    }
  }
}
