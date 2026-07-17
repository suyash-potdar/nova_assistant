import {
  VectorDocumentChunk,
  VectorDocumentRepository,
} from "../domain/vector-document.repository";

export class QdrantDocumentRepository implements VectorDocumentRepository {
  private baseUrl: string;
  private collectionName = "documents";

  constructor(baseUrl = "http://127.0.0.1:6333") {
    this.baseUrl = baseUrl;
  }

  private toUUID(documentId: string, chunkIndex: number): string {
    const cleanOid = documentId.replace(/[^a-fA-F0-9]/g, "");
    const cleanIndex = chunkIndex.toString(16).padStart(8, "0");
    const combined = cleanOid + cleanIndex; // exactly 32 hex chars
    return `${combined.substring(0, 8)}-${combined.substring(8, 12)}-${combined.substring(12, 16)}-${combined.substring(16, 20)}-${combined.substring(20)}`;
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
              size: 1024, // BGE-M3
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
      console.error("Qdrant collection initialization error:", e);
    }
  }

  async upsertMany(
    chunks: VectorDocumentChunk[],
    vectors: number[][],
  ): Promise<void> {
    const points = chunks.map((chunk, i) => ({
      id: this.toUUID(chunk.documentId, chunk.chunkIndex),
      vector: vectors[i],
      payload: {
        userId: chunk.userId,
        documentId: chunk.documentId,
        filename: chunk.filename,
        text: chunk.text,
        chunkIndex: chunk.chunkIndex,
      },
    }));

    const res = await fetch(
      `${this.baseUrl}/collections/${this.collectionName}/points?wait=true`,
      {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ points }),
      },
    );

    if (!res.ok) {
      const err = await res.text();
      throw new Error(`Qdrant batch upsert failed: ${res.statusText} - ${err}`);
    }
  }

  async search(
    userId: string,
    queryVector: number[],
    limit = 5,
  ): Promise<{ filename: string; text: string; score: number }[]> {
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
      const err = await res.text();
      throw new Error(`Qdrant search failed: ${res.statusText} - ${err}`);
    }

    const payload = (await res.json()) as any;
    const results = payload.result || [];
    return results.map((r: any) => ({
      filename: r.payload?.filename || "Unknown",
      text: r.payload?.text || "",
      score: r.score,
    }));
  }

  async deleteByDocumentId(documentId: string): Promise<void> {
    const res = await fetch(
      `${this.baseUrl}/collections/${this.collectionName}/points/delete?wait=true`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          filter: {
            must: [
              {
                key: "documentId",
                match: {
                  value: documentId,
                },
              },
            ],
          },
        }),
      },
    );

    if (!res.ok) {
      const err = await res.text();
      throw new Error(
        `Qdrant points deletion failed: ${res.statusText} - ${err}`,
      );
    }
  }
}
export const VECTOR_DOCUMENT_REPOSITORY_TOKEN = "VectorDocumentRepository";
