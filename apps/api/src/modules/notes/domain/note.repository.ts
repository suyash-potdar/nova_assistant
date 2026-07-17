import { Note } from "./note.entity";

export interface NoteRepository {
  findById(id: string): Promise<Note | null>;
  findByUserId(userId: string): Promise<Note[]>;
  create(note: Omit<Note, "id" | "createdAt" | "updatedAt">): Promise<Note>;
  update(
    id: string,
    note: Partial<Omit<Note, "id" | "userId" | "createdAt" | "updatedAt">>,
  ): Promise<void>;
  delete(id: string): Promise<void>;
}

export const NOTE_REPOSITORY_TOKEN = "NoteRepository";
