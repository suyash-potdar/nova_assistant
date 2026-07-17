import {
  AiRuntimePort,
  ChatMessage,
} from "../../../shared/ports/ai-runtime.port";
import { ConversationService } from "../../conversation/application/conversation.service";
import { MemoryService } from "../../memory/application/memory.service";
import { MemoryExtractor } from "../../memory/application/memory-extractor.service";
import { RagService } from "../../rag/application/rag.service";
import { toolRegistry } from "../../../shared/tools/tool.registry";
import { SYSTEM_CHAT_PROMPT, TOOL_SYSTEM_PROMPT } from "@nova/prompts";

export class AssistantService {
  constructor(
    private aiRuntime: AiRuntimePort,
    private conversationService: ConversationService,
    private memoryService: MemoryService,
    private memoryExtractor: MemoryExtractor,
    private ragService: RagService,
    /** Resolver that returns tool names the user has explicitly enabled */
    private userToolSettings: (
      userId: string,
    ) => Promise<string[]> = async () => [],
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

    // 4. Retrieve RAG document context
    const documentContext = await this.ragService.retrieveContext(
      userId,
      userMessageContent,
    );
    let docContext = "";
    if (documentContext) {
      docContext = `\n\n[RELEVANT LOCAL DOCUMENT CONTEXT]:\n${documentContext}\n\nUse the document context above to answer the query where applicable. Cite the source file names when referencing facts.`;
    }

    // 5. Fetch thread history
    const history =
      await this.conversationService.getConversationMessages(conversationId);

    // 6. Resolve which tools are enabled for this user
    const userEnabled = await this.userToolSettings(userId).catch(() => []);
    const enabledToolNames = toolRegistry.getEnabledToolNames(userEnabled);
    const toolPromptFragment =
      enabledToolNames.length > 0 ? TOOL_SYSTEM_PROMPT(enabledToolNames) : "";

    // 7. Format messages with system prompt, memories, docs, and tool instructions
    const systemPrompt =
      SYSTEM_CHAT_PROMPT + memoriesContext + docContext + toolPromptFragment;

    const formattedMessages: ChatMessage[] = [
      { role: "system", content: systemPrompt },
      ...history.map((msg) => ({
        role: msg.role,
        content: msg.content,
      })),
    ];

    // 8. First LLM pass — may produce a TOOL_CALL line
    const firstPassStream = await this.aiRuntime.chatStream(formattedMessages);
    let firstPassContent = "";
    for await (const chunk of firstPassStream) {
      firstPassContent += chunk;
    }

    // 9. Detect TOOL_CALL in the first-pass output
    const lines = firstPassContent.split("\n");
    let toolCallLine: string | null = null;
    for (const line of lines) {
      if (line.includes("TOOL_CALL:")) {
        toolCallLine = line;
        break;
      }
    }

    if (toolCallLine) {
      const parsed = toolRegistry.parseToolCall(toolCallLine);

      if (parsed) {
        // 10a. Execute the tool
        const toolResult = await toolRegistry.execute(
          parsed.name,
          parsed.args,
          userId,
          userEnabled,
        );

        const toolResultText = `[Tool: ${toolResult.toolName}]\n${toolResult.result}`;

        // 10b. Second LLM pass with tool result injected
        const messagesWithTool: ChatMessage[] = [
          ...formattedMessages,
          { role: "assistant", content: firstPassContent },
          { role: "tool", content: toolResultText },
        ];

        const secondPassStream =
          await this.aiRuntime.chatStream(messagesWithTool);
        let fullResponseContent = "";

        for await (const chunk of secondPassStream) {
          fullResponseContent += chunk;
          yield chunk;
        }

        await this.conversationService.addMessage(
          conversationId,
          "assistant",
          fullResponseContent,
        );

        this.runBackgroundMemoryExtraction(
          userId,
          userMessageContent,
          fullResponseContent,
        );
        return;
      }
    }

    // 10c. No tool call — stream first pass directly to client
    let fullResponseContent = "";

    // Re-stream first pass content chunk by chunk for consistent UX
    const chunkSize = 20;
    for (let i = 0; i < firstPassContent.length; i += chunkSize) {
      const chunk = firstPassContent.slice(i, i + chunkSize);
      fullResponseContent += chunk;
      yield chunk;
    }

    await this.conversationService.addMessage(
      conversationId,
      "assistant",
      fullResponseContent,
    );

    this.runBackgroundMemoryExtraction(
      userId,
      userMessageContent,
      fullResponseContent,
    );
  }

  private runBackgroundMemoryExtraction(
    userId: string,
    userMessage: string,
    assistantResponse: string,
  ): void {
    this.memoryExtractor
      .extractProposedMemories(userMessage, assistantResponse)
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
