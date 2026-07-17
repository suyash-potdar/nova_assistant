# System Architecture Document
## Offline AI Personal Assistant

---

## 1. Architectural Style

Clean Architecture with Domain-Driven Design, organized as **independent modules** communicating through well-defined interfaces and an internal event bus. Each module owns its own domain models, repository interfaces, and services. No module imports another module's internals — only its public interface (a `index.ts` barrel exposing contracts, not implementation).

```
┌─────────────────────────────────────────────────────────┐
│                     Presentation Layer                   │
│         React Native (mobile/desktop shell) — deferred    │
│         v1: Minimal web frontend (React + Vite)           │
└───────────────────────┬───────────────────────────────────┘
                         │ REST / WebSocket (Fastify)
┌───────────────────────▼───────────────────────────────────┐
│                    API Layer (Fastify)                     │
│   Route handlers → validate input → call Application Layer │
└───────────────────────┬───────────────────────────────────┘
┌───────────────────────▼───────────────────────────────────┐
│                  Application Layer (Services)               │
│   Use-case orchestration per module. No framework code here.│
└──────┬───────────┬───────────┬───────────┬─────────────────┘
       │            │           │           │
┌──────▼───┐ ┌──────▼────┐ ┌───▼──────┐ ┌──▼─────────┐
│  Domain   │ │  Memory   │ │  Tools   │ │  AI Runtime │
│  Modules  │ │  System   │ │  System  │ │  (Ollama)   │
└──────┬────┘ └─────┬─────┘ └────┬─────┘ └──────┬──────┘
       │             │            │              │
┌──────▼─────────────▼────────────▼──────────────▼────────┐
│              Infrastructure Layer (Repositories)          │
│   MongoDB · Qdrant · Redis · Filesystem · Ollama client    │
└─────────────────────────────────────────────────────────┘
```

**Dependency rule:** dependencies point inward. Domain modules never import Fastify, Mongo drivers, or Ollama SDKs directly — they depend on repository *interfaces*, which are implemented in the Infrastructure layer and injected at startup (constructor injection via a lightweight DI container, e.g. `tsyringe` or a hand-rolled composition root — recommend hand-rolled for a project this size to avoid a dependency you don't need yet).

## 2. Why This Structure (design rationale)

- **Module independence** means the deferred features (Voice, Vision, Agents, Calendar, Email) can be built later as new modules that consume the same Memory/Tools/AI Runtime contracts, without touching existing modules.
- **Repository pattern** decouples domain logic from MongoDB/Qdrant specifics — if you later swap Qdrant for another vector store, only the infrastructure implementation changes.
- **Event-driven design** (internal EventEmitter or lightweight message bus, not a full message broker at this scale) lets modules react to things without direct coupling — e.g., when a Document is uploaded, the RAG module fires `document.uploaded`, and the Embeddings module listens and generates chunks/vectors, without Documents module knowing Embeddings exists.
- **Service Layer** is where "explain the architecture, then generate code" actually lives — this is the layer with business logic and is the one most worth reviewing carefully per milestone.

## 3. Folder Structure

```
ai-assistant/
├── apps/
│   ├── api/                      # Fastify backend
│   │   ├── src/
│   │   │   ├── modules/
│   │   │   │   ├── auth/
│   │   │   │   ├── assistant/
│   │   │   │   ├── memory/
│   │   │   │   │   ├── domain/
│   │   │   │   │   ├── application/
│   │   │   │   │   ├── infrastructure/
│   │   │   │   │   └── index.ts
│   │   │   │   ├── conversation/
│   │   │   │   ├── notes/
│   │   │   │   ├── tasks/
│   │   │   │   ├── documents/
│   │   │   │   ├── rag/
│   │   │   │   ├── embeddings/
│   │   │   │   ├── search/
│   │   │   │   ├── tools/
│   │   │   │   └── settings/
│   │   │   ├── shared/
│   │   │   │   ├── events/       # internal event bus
│   │   │   │   ├── di/           # composition root
│   │   │   │   ├── errors/
│   │   │   │   └── types/
│   │   │   ├── infrastructure/
│   │   │   │   ├── mongodb/
│   │   │   │   ├── qdrant/
│   │   │   │   ├── redis/
│   │   │   │   └── ollama/
│   │   │   ├── plugins/          # fastify plugins (auth, cors, etc.)
│   │   │   └── server.ts
│   │   └── test/
│   └── web/                      # v1 frontend (React + Vite)
│       └── src/
│           ├── features/         # mirrors backend modules
│           ├── components/
│           └── lib/
├── packages/
│   ├── shared-types/              # types shared between api/web
│   └── prompts/                   # prompt templates, versioned
├── infra/
│   └── docker-compose.yml
└── docs/
```

Each `modules/<name>/` follows: `domain/` (entities, value objects, repository interfaces) → `application/` (services, use cases) → `infrastructure/` (repository implementations) → `index.ts` (public barrel: routes + DI registration).

## 4. Database Design

### 4.1 MongoDB (source of truth for structured data)

```typescript
// users
{ _id, username, passwordHash, createdAt, settings: {...} }

// conversations
{ _id, userId, title, createdAt, updatedAt, archived: boolean }

// messages
{ _id, conversationId, role: 'user'|'assistant'|'tool', content, toolCalls?: [...], createdAt }

// memories
{
  _id, userId, type: 'episodic'|'semantic'|'preference'|'procedural',
  content, sourceRef?: { type, id },     // where this memory came from
  importance: number,                     // 0-1, used for retention/decay
  lastAccessedAt, createdAt, expiresAt?,
  embeddingId?: string                    // pointer to Qdrant vector
}

// notes
{ _id, userId, title, contentMarkdown, tags: [], attachments: [], versionHistory: [...], createdAt, updatedAt }

// tasks
{ _id, userId, title, description, status, priority, dueDate?, recurrence?, createdAt }

// documents
{ _id, userId, filename, mimeType, storagePath, status: 'processing'|'indexed'|'failed', chunkCount, createdAt }
```

### 4.2 Qdrant (vector storage)

One collection per embedding "namespace" to keep retrieval scoped and fast:
- `memories` — memory embeddings (BGE-M3, 1024-dim)
- `documents` — document chunk embeddings
- `conversations` — optional, for semantic conversation search

Each point payload includes `userId`, `sourceId`, `sourceType` for filtering — never rely on vector similarity alone to enforce data isolation.

### 4.3 Redis

- Session/auth tokens
- Working memory (current conversation's short-term context, TTL-bound)
- Job queue for background indexing (embeddings generation) — using a lightweight queue like BullMQ, which runs on Redis

## 5. API Specification (v1 surface — REST + one WebSocket)

```
POST   /api/auth/login
POST   /api/auth/logout

GET    /api/conversations
POST   /api/conversations
GET    /api/conversations/:id/messages
POST   /api/conversations/:id/messages        # triggers assistant turn
WS     /api/conversations/:id/stream           # streamed token responses

GET    /api/memories
PATCH  /api/memories/:id                       # user can edit
DELETE /api/memories/:id                       # user can delete — trust requirement

GET    /api/notes
POST   /api/notes
PATCH  /api/notes/:id
DELETE /api/notes/:id

GET    /api/tasks
POST   /api/tasks
PATCH  /api/tasks/:id

POST   /api/documents                          # multipart upload
GET    /api/documents/:id/status                # indexing progress

GET    /api/search?q=...&types=notes,tasks,documents,conversations
```

All routes require an auth session except `/api/auth/login`. Every response follows `{ data, error }` envelope; errors use a shared `AppError` taxonomy (`ValidationError`, `NotFoundError`, `AuthError`, `ModelUnavailableError`) mapped to HTTP status codes in one central error-handling Fastify hook — not scattered per-route.

## 6. AI Runtime Integration

Ollama is accessed only through an `AiRuntimePort` interface in `shared/`, implemented by an `OllamaAdapter`. This is the single seam that lets you swap models per task (e.g., route coding questions to Qwen Coder, general chat to Qwen3 8B) via a `ModelRouter` service, and lets you later add vision/voice without touching call sites elsewhere in the app.

```typescript
interface AiRuntimePort {
  chat(params: ChatParams): AsyncIterable<ChatChunk>;
  embed(text: string): Promise<number[]>;
}
```

## 7. Deployment (Docker Compose, local-only)

```yaml
services:
  mongodb: ...
  qdrant: ...
  redis: ...
  ollama: ...
  api:
    depends_on: [mongodb, qdrant, redis, ollama]
  web:
    depends_on: [api]
```

Everything runs on `localhost` with no external network egress required after initial model pulls. Data volumes for MongoDB/Qdrant are encrypted at the filesystem level (LUKS on Linux, FileVault on macOS, BitLocker on Windows) — the application does not attempt to reinvent disk encryption; it documents the requirement and, where the OS API allows, verifies it's enabled at first run.