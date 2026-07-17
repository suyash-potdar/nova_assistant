# Product Requirements Document (PRD)
## Offline AI Personal Assistant ("Second Brain")

**Version:** 0.1 (Foundational)
**Status:** Draft for Milestone 0

---

## 1. Vision

A privacy-first personal assistant that runs entirely on the user's own hardware. No data ever leaves the device unless the user explicitly exports it. The assistant accumulates memory over time and becomes progressively more useful — it should feel less like a chatbot and more like a second brain that knows the user's projects, habits, documents, and goals.

**Non-goals for v1:** multi-user support, cloud sync, mobile-first parity with desktop, real-time collaboration. These are explicitly deferred (see Roadmap) so v1 stays shippable.

## 2. Target User

A power user (developer, founder, researcher, or knowledge worker) who:
- Is privacy-conscious and doesn't want their notes/documents/conversations touching a third-party cloud.
- Has hardware capable of running local LLMs (see Hardware Tiers below).
- Wants a unified place for notes, tasks, calendar, and document knowledge instead of five separate apps.

## 3. Hardware Tiers (critical constraint that shapes everything downstream)

| Tier | Hardware | What runs well |
|---|---|---|
| Minimum | 8GB RAM, no dGPU | Qwen3 8B at Q4 quantization, text-only, no vision, STT/TTS run sequentially not concurrently |
| Recommended | 16GB+ RAM or 8GB+ VRAM | Qwen3 8B + BGE-M3 embeddings concurrently, Whisper small |
| Full experience | 24GB+ VRAM or Apple Silicon M-series 32GB+ | All models loaded concurrently: reasoning + vision + embeddings + STT/TTS with acceptable latency |

The product must **detect available hardware at first run** and adjust which models are auto-loaded vs. loaded-on-demand. This is a first-class requirement, not an afterthought — it's the difference between the product working and the product being unusable.

## 4. Core User Stories (v1 scope)

1. As a user, I can have a persistent chat conversation with the assistant that remembers prior context across sessions.
2. As a user, I can upload documents (PDF, DOCX, TXT, MD) and ask questions about them (RAG).
3. As a user, I can create and manage notes and tasks, and the assistant can suggest/organize them.
4. As a user, I can search across all my conversations, notes, tasks, and documents from one search bar.
5. As a user, my data is stored locally and encrypted at rest.
6. As a user, I can see what the assistant "remembers" about me and edit/delete individual memories (this is a trust requirement, not optional).

## 5. Deferred to v2+ (explicitly out of scope for the first working build)

- Voice mode (wake word, streaming STT/TTS, interrupt-to-speak)
- Vision/image understanding
- Browser automation via Playwright
- Multi-agent orchestration (Planner/Research/Writer/Reasoning/Reflection agents)
- Calendar and Email integration
- Knowledge graph construction
- Desktop app packaging (Tauri/Electron)
- Mobile app (React Native)

**Rationale:** Your spec lists ~25 capability areas and 9 agent types. Building all of them before anything works means months before a single working milestone. Instead, v1 ships a real, working core (chat + memory + RAG + notes/tasks + search) on a web/API backend with a minimal frontend, then each deferred item becomes its own milestone that plugs into the same architecture without rework. Nothing below is designed in a way that blocks these — the module boundaries (Tools, Agents, Memory) are built to accept them later.

## 6. Success Criteria for v1

- Cold start (backend + all default models loaded) under 30s on the Recommended tier.
- Chat response first-token latency under 2s on Recommended tier.
- RAG retrieval returns relevant chunks in under 1s for a 500-document corpus.
- Zero data written unencrypted to disk.
- A user can uninstall/reinstall and, after restoring their data directory, have full memory/history intact.

## 7. Key Product Risks

| Risk | Mitigation |
|---|---|
| Local models are noticeably worse than GPT-4/Claude-class models for reasoning/tool-calling | Set expectations in UX copy; use structured prompting and smaller tool surfaces to compensate; allow model swap-out per module |
| Memory system becomes a junk drawer (irrelevant recall pollutes context) | Explicit memory review/edit UI from day one (User Story 6); relevance scoring + decay, not "store everything forever" |
| Users on low-end hardware get a broken first impression | Hardware detection + tiered defaults (Section 3) is a Milestone 1 requirement, not deferred |
| Scope creep re-creating Copilot/Apple Intelligence feature-for-feature stalls the project indefinitely | Roadmap enforces one working milestone at a time; deferred list above is intentionally explicit |