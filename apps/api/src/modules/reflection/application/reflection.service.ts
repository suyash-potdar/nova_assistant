import { Db, ObjectId } from "mongodb";
import {
  AiRuntimePort,
  ChatMessage,
} from "../../../shared/ports/ai-runtime.port";
import { MemoryService } from "../../memory/application/memory.service";

const REFLECTION_PROMPT = `You are a memory consolidation system for a personal AI assistant.
You will be given:
1. Recent conversation messages
2. Existing semantic memories

Your task: identify 1-3 new factual insights or behavioral patterns about the user that are NOT already captured in the existing memories.

Focus on:
- Work patterns, projects, or goals
- Preferences (communication style, topics of interest)
- Recurring themes or habits
- Technical skills or domains of expertise

Rules:
- Be specific and concise (max 1 sentence per insight)
- Only output genuinely NEW information not already in existing memories
- If there is nothing new to add, output: NONE
- Output one insight per line, no numbering or bullet points

EXISTING MEMORIES:
{memories}

RECENT CONVERSATIONS:
{conversations}

New insights (or NONE):`;

export class ReflectionService {
  constructor(
    private db: Db,
    private aiRuntime: AiRuntimePort,
    private memoryService: MemoryService,
  ) {}

  async runReflection(userId: string): Promise<number> {
    if (!ObjectId.isValid(userId)) return 0;

    // 1. Fetch last 20 messages across recent conversations
    const recentMessages = await this.fetchRecentMessages(userId, 20);
    if (recentMessages.length < 3) return 0; // Not enough context

    // 2. Fetch existing semantic memories
    const existingMemories = await this.memoryService.getMemories(
      userId,
      "active",
    );
    const semanticMemories = existingMemories
      .filter((m) => m.type === "semantic")
      .map((m) => m.content)
      .slice(0, 20);

    // 3. Format the prompt
    const conversationText = recentMessages
      .map((m) => `[${m.role}]: ${m.content}`)
      .join("\n");
    const memoriesText =
      semanticMemories.length > 0 ? semanticMemories.join("\n") : "(none yet)";

    const prompt = REFLECTION_PROMPT.replace(
      "{memories}",
      memoriesText,
    ).replace("{conversations}", conversationText);

    // 4. Ask LLM to synthesise insights
    let response: string;
    try {
      response = await this.aiRuntime.chat(
        [{ role: "user", content: prompt }],
        { temperature: 0.3 },
      );
    } catch (e) {
      console.error("[ReflectionService] LLM call failed:", e);
      return 0;
    }

    if (response.trim() === "NONE" || !response.trim()) return 0;

    // 5. Parse insights — one per line
    const insights = response
      .split("\n")
      .map((l) => l.trim())
      .filter(
        (l) =>
          l.length > 10 &&
          l !== "NONE" &&
          !l.startsWith("#") &&
          !l.startsWith("-"),
      )
      .slice(0, 3);

    // 6. Propose each insight as a semantic memory
    let count = 0;
    for (const insight of insights) {
      try {
        await this.memoryService.proposeMemory(userId, insight, "semantic");
        count++;
      } catch (e) {
        console.error("[ReflectionService] Failed to propose memory:", e);
      }
    }

    console.log(
      `[ReflectionService] userId=${userId} — synthesised ${count} new insights`,
    );
    return count;
  }

  /** Run reflection for all users who had activity in the last 24 hours */
  async runReflectionForActiveUsers(): Promise<void> {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const activeUserIds = await this.db
      .collection("messages")
      .distinct("userId", { createdAt: { $gte: oneDayAgo } });

    for (const userId of activeUserIds) {
      const userIdStr =
        userId instanceof ObjectId ? userId.toString() : String(userId);
      await this.runReflection(userIdStr).catch((e) =>
        console.error(`[ReflectionService] Error for user ${userIdStr}:`, e),
      );
    }
  }

  private async fetchRecentMessages(
    userId: string,
    limit: number,
  ): Promise<{ role: string; content: string }[]> {
    try {
      const docs = await this.db
        .collection("messages")
        .find({ userId: new ObjectId(userId) })
        .sort({ createdAt: -1 })
        .limit(limit)
        .toArray();

      return docs.reverse().map((d) => ({
        role: String(d.role),
        content: String(d.content),
      }));
    } catch {
      return [];
    }
  }
}
