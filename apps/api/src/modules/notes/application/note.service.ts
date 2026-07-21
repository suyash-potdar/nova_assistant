import { NoteRepository } from "../domain/note.repository";
import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";
import { NOTE_CATEGORIZE_PROMPT } from "@nova/prompts";
import { Note } from "../domain/note.entity";
import { NotFoundError } from "../../../shared/errors/app-error";
import { parseJSONObject } from "../../../shared/utils/json";
import { KnowledgeGraphService } from "../../knowledge-graph/application/knowledge-graph.service";
import container from "../../../shared/di/container";

export class NoteService {
  constructor(
    private noteRepo: NoteRepository,
    private aiRuntime: AiRuntimePort,
    private graphService?: KnowledgeGraphService,
  ) {}

  private getGraphService(): KnowledgeGraphService | null {
    if (this.graphService) return this.graphService;
    try {
      return container.resolve<KnowledgeGraphService>("KnowledgeGraphService");
    } catch {
      return null;
    }
  }

  async listNotes(userId: string): Promise<Note[]> {
    return this.noteRepo.findByUserId(userId);
  }

  async createNote(
    userId: string,
    title: string,
    content: string,
  ): Promise<Note> {
    const note = await this.noteRepo.create({
      userId,
      title,
      content,
      category: "General",
      tags: [],
    });

    this.categorizeNoteInBackground(note.id, title, content).catch((err) => {
      console.error(
        `Failed background note categorization for ${note.id}:`,
        err,
      );
    });

    const graph = this.getGraphService();
    if (graph) {
      graph
        .ingestContentEntity(
          userId,
          "note",
          note.id,
          title,
          `${title}\n${content}`,
        )
        .catch((err) => console.error("Failed graph ingestion for note:", err));
    }

    return note;
  }

  async updateNote(
    userId: string,
    id: string,
    updates: { title?: string; content?: string },
  ): Promise<Note> {
    const note = await this.noteRepo.findById(id);
    if (!note || note.userId !== userId) {
      throw new NotFoundError("Note not found");
    }

    await this.noteRepo.update(id, updates);

    const finalTitle = updates.title ?? note.title;
    const finalContent = updates.content ?? note.content;
    this.categorizeNoteInBackground(id, finalTitle, finalContent).catch(
      (err) => {
        console.error(`Failed background note categorization for ${id}:`, err);
      },
    );

    const graph = this.getGraphService();
    if (graph) {
      graph
        .ingestContentEntity(
          userId,
          "note",
          id,
          finalTitle,
          `${finalTitle}\n${finalContent}`,
        )
        .catch((err) => console.error("Failed graph update for note:", err));
    }

    const updated = await this.noteRepo.findById(id);
    return updated!;
  }

  async deleteNote(userId: string, id: string): Promise<void> {
    const note = await this.noteRepo.findById(id);
    if (!note || note.userId !== userId) {
      throw new NotFoundError("Note not found");
    }
    await this.noteRepo.delete(id);
  }

  private async categorizeNoteInBackground(
    id: string,
    title: string,
    content: string,
  ): Promise<void> {
    const context = `Title: ${title}\nContent:\n${content}`;
    try {
      const response = await this.aiRuntime.chat(
        [
          {
            role: "system",
            content:
              "You are a JSON-only parser. Do not wrap output in markdown code blocks.",
          },
          { role: "user", content: `${NOTE_CATEGORIZE_PROMPT}\n${context}` },
        ],
        { temperature: 0.1 },
      );

      const parsed = parseJSONObject<any>(response);
      if (parsed && typeof parsed === "object") {
        const category = parsed.category || "General";
        const tags = Array.isArray(parsed.tags) ? parsed.tags : [];
        await this.noteRepo.update(id, { category, tags });
      }
    } catch (e) {
      console.error("Note categorization parsing failed:", e);
    }
  }
}

export const NOTE_SERVICE_TOKEN = "NoteService";
