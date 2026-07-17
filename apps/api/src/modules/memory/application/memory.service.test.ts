import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryService } from './memory.service';
import { MemoryRepository } from '../domain/memory.repository';
import { VectorMemoryRepository } from '../domain/vector-memory.repository';
import { AiRuntimePort } from '../../../shared/ports/ai-runtime.port';

describe('MemoryService', () => {
  let memoryRepo: MemoryRepository;
  let vectorMemoryRepo: VectorMemoryRepository;
  let aiRuntime: AiRuntimePort;
  let memoryService: MemoryService;

  beforeEach(() => {
    memoryRepo = {
      findById: vi.fn(),
      findByUserId: vi.fn(),
      create: vi.fn(),
      updateStatus: vi.fn(),
      updateContent: vi.fn(),
      delete: vi.fn(),
    } as unknown as MemoryRepository;

    vectorMemoryRepo = {
      upsert: vi.fn(),
      search: vi.fn(),
      delete: vi.fn(),
    } as unknown as VectorMemoryRepository;

    aiRuntime = {
      chat: vi.fn(),
      chatStream: vi.fn(),
      embed: vi.fn(),
    } as unknown as AiRuntimePort;

    memoryService = new MemoryService(memoryRepo, vectorMemoryRepo, aiRuntime);
  });

  it('should create proposed memory successfully', async () => {
    const mockMemory = { id: 'mem_1', userId: 'user_1', content: 'hello', type: 'episodic' as const, status: 'proposed' as const, importance: 0.5, createdAt: new Date(), updatedAt: new Date() };
    vi.mocked(memoryRepo.create).mockResolvedValue(mockMemory);

    const result = await memoryService.proposeMemory('user_1', 'hello', 'episodic');
    expect(result).toEqual(mockMemory);
    expect(memoryRepo.create).toHaveBeenCalledWith({
      userId: 'user_1',
      content: 'hello',
      type: 'episodic',
      status: 'proposed',
      importance: 0.5
    });
  });

  it('should confirm memory and index to vector store', async () => {
    const mockMemory = { id: 'mem_1', userId: 'user_1', content: 'hello', type: 'episodic' as const, status: 'proposed' as const, importance: 0.5, createdAt: new Date(), updatedAt: new Date() };
    vi.mocked(memoryRepo.findById).mockResolvedValue(mockMemory);
    vi.mocked(aiRuntime.embed).mockResolvedValue([0.1, 0.2]);

    await memoryService.confirmMemory('mem_1');

    expect(memoryRepo.updateStatus).toHaveBeenCalledWith('mem_1', 'active');
    expect(aiRuntime.embed).toHaveBeenCalledWith('hello');
    expect(vectorMemoryRepo.upsert).toHaveBeenCalledWith({
      id: 'mem_1',
      userId: 'user_1',
      content: 'hello'
    }, [0.1, 0.2]);
  });
});
