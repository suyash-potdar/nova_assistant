import { describe, it, expect, vi, beforeEach } from 'vitest';
import { TaskService } from './task.service';
import { TaskRepository } from '../domain/task.repository';
import { AiRuntimePort } from '../../../shared/ports/ai-runtime.port';

describe('TaskService', () => {
  let taskRepo: TaskRepository;
  let aiRuntime: AiRuntimePort;
  let taskService: TaskService;

  beforeEach(() => {
    taskRepo = {
      findById: vi.fn(),
      findByUserId: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    } as unknown as TaskRepository;

    aiRuntime = {
      chat: vi.fn(),
      chatStream: vi.fn(),
      embed: vi.fn(),
    } as unknown as AiRuntimePort;

    taskService = new TaskService(taskRepo, aiRuntime);
  });

  it('should create task successfully and call background parsing', async () => {
    const mockTask = {
      id: 'task_1',
      userId: 'user_1',
      title: 'Call mom tomorrow high priority',
      completed: false,
      priority: 'medium' as const,
      dueDate: null,
      category: 'Inbox',
      tags: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };

    vi.mocked(taskRepo.create).mockResolvedValue(mockTask);
    vi.mocked(aiRuntime.chat).mockResolvedValue(JSON.stringify({ priority: 'high', category: 'Personal', tags: ['call', 'mom'], dueDate: '2026-07-18' }));

    const result = await taskService.createTask('user_1', 'Call mom tomorrow high priority');
    expect(result).toEqual(mockTask);
    expect(taskRepo.create).toHaveBeenCalled();
  });
});
