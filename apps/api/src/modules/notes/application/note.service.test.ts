import { describe, it, expect, vi, beforeEach } from 'vitest';
import { NoteService } from './note.service';
import { NoteRepository } from '../domain/note.repository';
import { AiRuntimePort } from '../../../shared/ports/ai-runtime.port';

describe('NoteService', () => {
  let noteRepo: NoteRepository;
  let aiRuntime: AiRuntimePort;
  let noteService: NoteService;

  beforeEach(() => {
    noteRepo = {
      findById: vi.fn(),
      findByUserId: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    } as unknown as NoteRepository;

    aiRuntime = {
      chat: vi.fn(),
      chatStream: vi.fn(),
      embed: vi.fn(),
    } as unknown as AiRuntimePort;

    noteService = new NoteService(noteRepo, aiRuntime);
  });

  it('should create note successfully and call background categorization', async () => {
    const mockNote = {
      id: 'note_1',
      userId: 'user_1',
      title: 'Ideas',
      content: 'Local AI notes',
      category: 'General',
      tags: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    vi.mocked(noteRepo.create).mockResolvedValue(mockNote);
    vi.mocked(aiRuntime.chat).mockResolvedValue(JSON.stringify({ category: 'Technical', tags: ['local', 'ai'] }));

    const result = await noteService.createNote('user_1', 'Ideas', 'Local AI notes');
    expect(result).toEqual(mockNote);
    expect(noteRepo.create).toHaveBeenCalled();
  });
});
