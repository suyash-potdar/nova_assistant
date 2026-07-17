import { NoteRepository } from "../domain/note.repository";
import { AiRuntimePort } from "../../../shared/ports/ai-runtime.port";
import { NOTE_CATEGORIZE_PROMPT } from "@nova/prompts";
import { Note } from "../domain/note.entity";
import { NotFoundError } from "../../../shared/errors/app-error";

export class NoteService {
  constructor(
    private noteRepo: NoteRepository,
    private aiRuntime: AiRuntimePort,
  ) {}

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

      let cleanResponse = response.trim();
      if (cleanResponse.startsWith("```")) {
        cleanResponse = cleanResponse
          .replace(/^```json/i, "")
          .replace(/^```/, "")
          .replace(/```$/, "")
          .trim();
      }

      const parsed = JSON.parse(cleanResponse);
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
