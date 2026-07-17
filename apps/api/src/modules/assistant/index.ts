import container from "../../shared/di/container";
import { AiRuntimePort } from "../../shared/ports/ai-runtime.port";
import { ConversationService } from "../conversation/application/conversation.service";
import { MemoryService } from "../memory/application/memory.service";
import { MemoryExtractor } from "../memory/application/memory-extractor.service";
import { AssistantService } from "./application/assistant.service";

export function registerAssistantModule() {
  const aiRuntime = container.resolve<AiRuntimePort>("AiRuntimePort");
  const conversationService = container.resolve<ConversationService>(
    "ConversationService",
  );
  const memoryService = container.resolve<MemoryService>("MemoryService");
  const memoryExtractor = container.resolve<MemoryExtractor>("MemoryExtractor");

  const assistantService = new AssistantService(
    aiRuntime,
    conversationService,
    memoryService,
    memoryExtractor,
  );
  container.register("AssistantService", assistantService);
}

export * from "./application/assistant.service";
