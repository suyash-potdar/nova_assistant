export interface Memory {
  id: string;
  userId: string;
  type: "episodic" | "preference" | "semantic";
  content: string;
  status: "proposed" | "active" | "archived" | "contradiction";
  importance: number; // 0.0 to 1.0
  confidence: number; // 0.0 to 1.0
  frequency: number;  // recall counter
  recency: Date;      // last accessed
  source: string;     // e.g., "conversation:{id}"
  verificationStatus: "unverified" | "verified" | "refuted";
  semanticLinks: {
    targetMemoryId: string;
    relationType: string;
  }[];
  createdAt: Date;
  updatedAt: Date;
}
