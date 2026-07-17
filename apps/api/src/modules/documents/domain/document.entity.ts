export interface Document {
  id: string;
  userId: string;
  filename: string;
  mimeType: string;
  storagePath: string;
  status: "processing" | "indexed" | "failed";
  chunkCount: number;
  createdAt: Date;
}
