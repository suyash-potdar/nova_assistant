import container from "../../shared/di/container";
import { AiRuntimePort } from "../../shared/ports/ai-runtime.port";
import { ConversationService } from "../conversation/application/conversation.service";
import { MemoryService } from "../memory/application/memory.service";
import { MemoryExtractor } from "../memory/application/memory-extractor.service";
import { RagService } from "../rag/application/rag.service";
import { SettingsService } from "../settings/application/settings.service";
import { AssistantService } from "./application/assistant.service";

export function registerAssistantModule() {
  const aiRuntime = container.resolve<AiRuntimePort>("AiRuntimePort");
  const conversationService = container.resolve<ConversationService>(
    "ConversationService",
  );
  const memoryService = container.resolve<MemoryService>("MemoryService");
  const memoryExtractor = container.resolve<MemoryExtractor>("MemoryExtractor");
  const ragService = container.resolve<RagService>("RagService");
  const settingsService = container.resolve<SettingsService>("SettingsService");

  const assistantService = new AssistantService(
    aiRuntime,
    conversationService,
    memoryService,
    memoryExtractor,
    ragService,
    // Lazy resolver — called per-request so settings changes take effect immediately
    (userId?: string) =>
      userId ? settingsService.getEnabledTools(userId) : Promise.resolve([]),
  );
  container.register("AssistantService", assistantService);
}

export * from "./application/assistant.service";
