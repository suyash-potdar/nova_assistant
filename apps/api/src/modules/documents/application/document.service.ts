import fs from "fs";
import path from "path";
import pdf from "pdf-parse";
import mammoth from "mammoth";
import { DocumentRepository } from "../domain/document.repository";
import { VectorDocumentRepository } from "../domain/vector-document.repository";
import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";
import { Document } from "../domain/document.entity";
import { TextSplitter } from "./text-splitter";
import { NotFoundError } from "../../../shared/errors/app-error";

export class DocumentService {
  private storageDir: string;

  constructor(
    private documentRepo: DocumentRepository,
    private vectorDocumentRepo: VectorDocumentRepository,
    private aiRuntime: AiRuntimePort,
    storageDir = path.join(__dirname, "../../../../storage/documents"),
  ) {
    this.storageDir = storageDir;
    if (!fs.existsSync(this.storageDir)) {
      fs.mkdirSync(this.storageDir, { recursive: true });
    }
  }

  async listUserDocuments(userId: string): Promise<Document[]> {
    return this.documentRepo.findByUserId(userId);
  }

  async uploadAndProcessDocument(
    userId: string,
    filename: string,
    mimeType: string,
    fileBuffer: Buffer,
  ): Promise<Document> {
    const fileId =
      new Date().getTime().toString() +
      "_" +
      Math.random().toString(36).substring(7);
    const ext = path.extname(filename);
    const storagePath = path.join(this.storageDir, `${fileId}${ext}`);

    await fs.promises.writeFile(storagePath, fileBuffer);

    const doc = await this.documentRepo.create({
      userId,
      filename,
      mimeType,
      storagePath,
      status: "processing",
      chunkCount: 0,
    });

    this.processDocument(doc.id, storagePath, mimeType, userId, filename).catch(
      (err) => {
        console.error(`Pipeline failure for document ${doc.id}:`, err);
      },
    );

    return doc;
  }

  async deleteDocument(id: string): Promise<void> {
    const doc = await this.documentRepo.findById(id);
    if (!doc) {
      throw new NotFoundError("Document not found");
    }

    try {
      await this.vectorDocumentRepo.deleteByDocumentId(id);
    } catch (e) {
      console.error(`Failed to delete Qdrant points for document ${id}:`, e);
    }

    if (fs.existsSync(doc.storagePath)) {
      try {
        fs.unlinkSync(doc.storagePath);
      } catch (e) {
        console.error(
          `Failed to delete file on disk at ${doc.storagePath}:`,
          e,
        );
      }
    }

    await this.documentRepo.delete(id);
  }

  private async processDocument(
    docId: string,
    storagePath: string,
    mimeType: string,
    userId: string,
    filename: string,
  ): Promise<void> {
    try {
      let text = "";

      if (mimeType === "application/pdf") {
        const fileBuffer = await fs.promises.readFile(storagePath);
        const data = await pdf(fileBuffer);
        text = data.text || "";
      } else if (
        mimeType ===
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
      ) {
        const result = await mammoth.extractRawText({ path: storagePath });
        text = result.value || "";
      } else {
        text = await fs.promises.readFile(storagePath, "utf-8");
      }

      if (!text.trim()) {
        throw new Error("No text extracted from document");
      }

      const chunks = TextSplitter.split(text, 800, 150);
      if (chunks.length === 0) {
        throw new Error("Splitter produced 0 text chunks");
      }

      const vectors: number[][] = [];
      for (const chunk of chunks) {
        const v = await this.aiRuntime.embed(chunk);
        vectors.push(v);
      }

      const vectorChunks = chunks.map((chunk, i) => ({
        id: "",
        userId,
        documentId: docId,
        filename,
        text: chunk,
        chunkIndex: i,
      }));

      await this.vectorDocumentRepo.upsertMany(vectorChunks, vectors);
      await this.documentRepo.updateStatus(docId, "indexed", chunks.length);
    } catch (e: any) {
      console.error(`Error processing document ${docId}:`, e);
      await this.documentRepo.updateStatus(docId, "failed");
    }
  }
}

export const DOCUMENT_SERVICE_TOKEN = "DocumentService";
