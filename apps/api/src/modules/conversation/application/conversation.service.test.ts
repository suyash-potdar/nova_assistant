import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ConversationService } from './conversation.service';
import { ConversationRepository } from '../domain/conversation.repository';
import { MessageRepository } from '../domain/message.repository';

describe('ConversationService', () => {
  let conversationRepo: ConversationRepository;
  let messageRepo: MessageRepository;
  let conversationService: ConversationService;

  beforeEach(() => {
    conversationRepo = {
      findById: vi.fn(),
      findByUserId: vi.fn(),
      create: vi.fn(),
      updateTitle: vi.fn(),
      delete: vi.fn(),
    } as unknown as ConversationRepository;

    messageRepo = {
      findByConversationId: vi.fn(),
      create: vi.fn(),
      deleteByConversationId: vi.fn(),
    } as unknown as MessageRepository;

    conversationService = new ConversationService(conversationRepo, messageRepo);
  });

  it('should create conversation successfully', async () => {
    const mockConvo = { id: 'convo_1', userId: 'user_1', title: 'New Chat', createdAt: new Date(), updatedAt: new Date() };
    vi.mocked(conversationRepo.create).mockResolvedValue(mockConvo);

    const result = await conversationService.createConversation('user_1', 'New Chat');
    expect(result).toEqual(mockConvo);
  });

  it('should add message to conversation and update timestamp', async () => {
    const mockConvo = { id: 'convo_1', userId: 'user_1', title: 'New Chat', createdAt: new Date(), updatedAt: new Date() };
    const mockMsg = { id: 'msg_1', conversationId: 'convo_1', role: 'user' as const, content: 'hello', createdAt: new Date() };
    
    vi.mocked(conversationRepo.findById).mockResolvedValue(mockConvo);
    vi.mocked(messageRepo.create).mockResolvedValue(mockMsg);

    const result = await conversationService.addMessage('convo_1', 'user', 'hello');
    expect(result).toEqual(mockMsg);
    expect(conversationRepo.updateTitle).toHaveBeenCalledWith('convo_1', 'New Chat');
  });
});
