# Development Roadmap & Standards
## Offline AI Personal Assistant

---

## 1. Milestone Plan

Each milestone leaves the app in a working, demoable state. No milestone starts before the previous one runs end-to-end.

**Milestone 1 — Foundation**
Docker Compose stack (Mongo, Qdrant, Redis, Ollama) boots clean. Fastify server with health check, DI composition root, error-handling hook, and the `auth` module (local username/password, session in Redis). Empty React+Vite frontend that can log in. Hardware detection script that picks default model tier.
*Done when:* fresh clone → `docker compose up` → login works.

**Milestone 2 — Conversation + AI Runtime**
`AiRuntimePort`/`OllamaAdapter`, `conversation` and `assistant` modules, streaming chat over WebSocket, messages persisted to Mongo.
*Done when:* user can chat with Qwen3 8B and see streamed responses, conversation persists across restart.

**Milestone 3 — Memory System (working memory + episodic first)**
`memory` module: working memory (Redis, TTL) feeding conversation context; episodic memory writes (assistant proposes, user can accept/edit/reject — not silent auto-write); memory review UI.
*Done when:* assistant recalls something from a prior session correctly, and user can see/delete it.

**Milestone 4 — Documents + RAG**
`documents`, `embeddings`, `rag` modules. Upload PDF/DOCX/TXT/MD → chunk → embed via BGE-M3 → store in Qdrant → retrieval-augmented chat.
*Done when:* user uploads a PDF and gets accurate answers with source attribution.

**Milestone 5 — Notes & Tasks**
`notes` and `tasks` modules with CRUD, tags, and AI-assisted summarization/suggestion using the existing AiRuntimePort (no new infra).
*Done when:* full CRUD works and assistant can create a task from a chat message on request.

**Milestone 6 — Universal Search**
`search` module federating Mongo text search + Qdrant semantic search across conversations/notes/tasks/documents.
*Done when:* one query returns ranked results across all types.

**Milestone 7 — Semantic/Preference Memory + Tool System v1**
Promote episodic memories to semantic/preference memory via a reflection job; introduce `tools` module with a small, safe initial set (file read/write within a sandboxed directory, calculator) exposed to the model via structured tool-calling.
*Done when:* assistant tool-calls correctly and respects the sandbox.

**Milestone 8+ (v2, each a separate milestone, built on the same module boundaries)**
Voice (STT/TTS), Vision, Browser automation, Calendar/Email integration, multi-agent orchestration (Planner/Research/Writer/Reflection), desktop packaging (Tauri), mobile (React Native), knowledge graph.

## 2. Coding Standards

- TypeScript strict mode everywhere (`strict: true`, no implicit `any`).
- Every module's public surface is its `index.ts` barrel — nothing outside imports from `domain/` or `infrastructure/` directly.
- Interfaces prefixed `I` avoided (community has moved away from it) — instead, repository interfaces live in `domain/repositories/*.repository.ts` and are named for what they do, e.g. `MemoryRepository`.
- No business logic in Fastify route handlers — handlers call one application service method and map the result.
- All async I/O wrapped with explicit error types, never bare `throw new Error(string)`.
- Prompt templates live in `packages/prompts`, versioned, never inlined as string literals in services.
- Commits/PRs scoped to one module or one milestone slice — no drive-by cross-module changes.

## 3. Security Guidelines

- Passwords hashed with argon2id, never bcrypt-with-default-cost.
- Session tokens are opaque, stored in Redis with TTL, never JWT-with-long-expiry for this use case (local single-user app doesn't need JWT's statelessness — opaque tokens are simpler to revoke).
- File-system tool access is sandboxed to a configured root directory; path traversal explicitly tested against (`../` sequences, symlinks).
- All Fastify routes validate input via JSON Schema (Fastify's built-in validation), not ad-hoc checks in handlers.
- Local API binds to `127.0.0.1` only by default; exposing to LAN requires explicit opt-in setting with a warning.
- Audit log (append-only Mongo collection) for: memory deletions, tool executions that touch the filesystem, auth events.
- Dependency scanning (`npm audit` / Dependabot equivalent) as a CI step from Milestone 1 on, since this project pulls in many packages over time.

## 4. Testing Strategy

- **Unit tests** for all Application-layer services, with repository interfaces mocked — this is where Clean Architecture pays off, since these tests need no Docker services running.
- **Integration tests** per module against real Mongo/Qdrant/Redis via `testcontainers`, run in CI.
- **Contract tests** for the `AiRuntimePort` — a fake adapter is used in unit tests; a real Ollama integration test suite runs separately (slower, tagged, not on every commit).
- **E2E tests** (Playwright) for the critical path only: login → chat → upload doc → RAG answer → logout. Not exhaustive UI coverage in v1.

## 5. Deployment Plan

- v1 target: `docker compose up` on the developer's own machine. No cloud deployment target — this is explicitly a local-first product.
- Model pulls (`ollama pull qwen3:8b` etc.) happen via a setup script, not baked into the Docker image, to keep image size sane and let users choose quantization based on their hardware tier (Section 3 of PRD).
- Versioned data migrations for MongoDB (a small migration runner, e.g. `migrate-mongo`) from Milestone 1 on — retrofitting migrations after the schema has evolved is far more painful than starting with them.

## 6. What Happens Next

Milestone 1 is ready to start. It requires no product decisions beyond what's already specified — it's Docker Compose + Fastify skeleton + auth + hardware detection. I'd suggest confirming two things before I generate code:
1. Package manager preference (npm / pnpm / yarn) — pnpm is a good fit for this monorepo shape if you don't already have a preference.
2. Whether local auth should be single-user only for v1 (implied by "Local Authentication" in your spec and by the deferred multi-user note in the PRD) — I'll assume yes unless you say otherwise.