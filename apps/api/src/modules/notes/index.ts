import { Db } from "mongodb";
import container from "../../shared/di/container";
import { MongoNoteRepository } from "./infrastructure/mongo-note.repository";
import { NoteService } from "./application/note.service";
import { AiRuntimePort } from "../../shared/ports/ai-runtime.port";

export function registerNotesModule(db: Db) {
  const noteRepo = new MongoNoteRepository(db);
  container.register("NoteRepository", noteRepo);

  const aiRuntime = container.resolve<AiRuntimePort>("AiRuntimePort");
  const noteService = new NoteService(noteRepo, aiRuntime);
  container.register("NoteService", noteService);
}

export * from "./application/note.service";
export * from "./domain/note.entity";
export * from "./presentation/note.routes";
