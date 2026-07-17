import {
  AiRuntimePort,
  ChatMessage,
} from "../../../shared/ports/ai-runtime.port";
import { ConversationService } from "../../conversation/application/conversation.service";
import { MemoryService } from "../../memory/application/memory.service";
import { MemoryExtractor } from "../../memory/application/memory-extractor.service";
import { SYSTEM_CHAT_PROMPT } from "@nova/prompts";

export class AssistantService {
  constructor(
    private aiRuntime: AiRuntimePort,
    private conversationService: ConversationService,
    private memoryService: MemoryService,
    private memoryExtractor: MemoryExtractor,
  ) {}

  async *generateResponseStream(
    conversationId: string,
    userMessageContent: string,
  ): AsyncGenerator<string, void, unknown> {
    // 1. Fetch convo to retrieve userId
    const convo =
      await this.conversationService.getConversation(conversationId);
    const userId = convo.userId;

    // 2. Persist user message
    await this.conversationService.addMessage(
      conversationId,
      "user",
      userMessageContent,
    );

    // 3. Search relevant user memories from vector store
    const relevantMemories = await this.memoryService.searchRelevantMemories(
      userId,
      userMessageContent,
    );
    let memoriesContext = "";
    if (relevantMemories.length > 0) {
      memoriesContext = `\n\n[USER DATA & RECALLED MEMORIES]:\n- ${relevantMemories.join("\n- ")}`;
    }

    // 4. Fetch thread history
    const history =
      await this.conversationService.getConversationMessages(conversationId);

    // 5. Format history with system prompt & memories
    const formattedMessages: ChatMessage[] = [
      { role: "system", content: SYSTEM_CHAT_PROMPT + memoriesContext },
      ...history.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
    ];

    // 6. Retrieve Ollama response stream
    const stream = await this.aiRuntime.chatStream(formattedMessages);
    let fullResponseContent = "";

    for await (const chunk of stream) {
      fullResponseContent += chunk;
      yield chunk;
    }

    // 7. Persist assistant message response
    await this.conversationService.addMessage(
      conversationId,
      "assistant",
      fullResponseContent,
    );

    // 8. Extract memories in the background asynchronously
    this.memoryExtractor
      .extractProposedMemories(userMessageContent, fullResponseContent)
      .then(async (proposals) => {
        for (const p of proposals) {
          await this.memoryService.proposeMemory(userId, p.content, p.type);
        }
      })
      .catch((err) => {
        console.error("Background memory extraction failed:", err);
      });
  }
}

export const ASSISTANT_SERVICE_TOKEN = "AssistantService";
