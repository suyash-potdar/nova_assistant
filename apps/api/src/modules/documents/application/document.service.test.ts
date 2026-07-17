import { describe, it, expect, vi, beforeEach } from 'vitest';
import { DocumentService } from './document.service';
import { DocumentRepository } from '../domain/document.repository';
import { VectorDocumentRepository } from '../domain/vector-document.repository';
import { AiRuntimePort } from '../../../shared/ports/ai-runtime.port';

describe('DocumentService', () => {
  let documentRepo: DocumentRepository;
  let vectorDocumentRepo: VectorDocumentRepository;
  let aiRuntime: AiRuntimePort;
  let documentService: DocumentService;

  beforeEach(() => {
    documentRepo = {
      findById: vi.fn(),
      findByUserId: vi.fn(),
      create: vi.fn(),
      updateStatus: vi.fn(),
      delete: vi.fn(),
    } as unknown as DocumentRepository;

    vectorDocumentRepo = {
      upsertMany: vi.fn(),
      search: vi.fn(),
      deleteByDocumentId: vi.fn(),
    } as unknown as VectorDocumentRepository;

    aiRuntime = {
      chat: vi.fn(),
      chatStream: vi.fn(),
      embed: vi.fn(),
    } as unknown as AiRuntimePort;

    documentService = new DocumentService(
      documentRepo,
      vectorDocumentRepo,
      aiRuntime,
      './test_storage_documents'
    );
  });

  it('should create document in mongo and trigger process pipeline', async () => {
    const mockDoc = {
      id: 'doc_1',
      userId: 'user_1',
      filename: 'test.txt',
      mimeType: 'text/plain',
      storagePath: 'test_path',
      status: 'processing' as const,
      chunkCount: 0,
      createdAt: new Date(),
    };

    vi.mocked(documentRepo.create).mockResolvedValue(mockDoc);

    const buffer = Buffer.from('this is dummy text file content');
    const result = await documentService.uploadAndProcessDocument(
      'user_1',
      'test.txt',
      'text/plain',
      buffer
    );

    expect(result).toEqual(mockDoc);
    expect(documentRepo.create).toHaveBeenCalled();
  });
});
