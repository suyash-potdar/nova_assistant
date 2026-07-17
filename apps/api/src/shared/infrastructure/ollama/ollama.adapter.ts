import {
  AiRuntimePort,
  ChatMessage,
  ChatOptions,
} from "../../ports/ai-runtime.port";

export class OllamaAdapter implements AiRuntimePort {
  private baseUrl: string;
  private defaultModel: string;

  constructor(
    baseUrl = "http://127.0.0.1:11434",
    defaultModel = "qwen2.5:1.5b",
  ) {
    this.baseUrl = baseUrl;
    this.defaultModel = defaultModel;
  }

  async chat(messages: ChatMessage[], options?: ChatOptions): Promise<string> {
    const model = options?.model || this.defaultModel;
    const temperature = options?.temperature ?? 0.7;

    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        options: { temperature },
        stream: false,
      }),
    });

    if (!res.ok) {
      throw new Error(`Ollama Chat error: ${res.statusText}`);
    }

    const payload = (await res.json()) as any;
    return payload.message?.content || "";
  }

  async chatStream(
    messages: ChatMessage[],
    options?: ChatOptions,
  ): Promise<AsyncIterable<string>> {
    const model = options?.model || this.defaultModel;
    const temperature = options?.temperature ?? 0.7;

    const res = await fetch(`${this.baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model,
        messages,
        options: { temperature },
        stream: true,
      }),
    });

    if (!res.ok) {
      throw new Error(`Ollama Chat stream error: ${res.statusText}`);
    }

    if (!res.body) {
      throw new Error("Ollama stream response body is null");
    }

    const body = res.body;

    return {
      async *[Symbol.asyncIterator]() {
        let buffer = "";
        const decoder = new TextDecoder();

        if (typeof (body as any)[Symbol.asyncIterator] === "function") {
          for await (const chunk of body as any) {
            buffer += decoder.decode(chunk, { stream: true });
            const lines = buffer.split("\n");
            buffer = lines.pop() || "";

            for (const line of lines) {
              if (line.trim()) {
                try {
                  const json = JSON.parse(line);
                  if (json.message?.content) {
                    yield json.message.content;
                  }
                } catch (e) {
                  // Ignore parsing errors for malformed lines
                }
              }
            }
          }
        } else if (typeof (body as any).getReader === "function") {
          const reader = (body as any).getReader();
          try {
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;

              buffer += decoder.decode(value, { stream: true });
              const lines = buffer.split("\n");
              buffer = lines.pop() || "";

              for (const line of lines) {
                if (line.trim()) {
                  try {
                    const json = JSON.parse(line);
                    if (json.message?.content) {
                      yield json.message.content;
                    }
                  } catch (e) {
                    // Ignore parsing errors for malformed lines
                  }
                }
              }
            }
          } finally {
            reader.releaseLock();
          }
        } else {
          throw new Error("Response body is not readable");
        }

        if (buffer.trim()) {
          try {
            const json = JSON.parse(buffer);
            if (json.message?.content) {
              yield json.message.content;
            }
          } catch (e) {
            // Ignore
          }
        }
      },
    };
  }

  async embed(text: string): Promise<number[]> {
    const res = await fetch(`${this.baseUrl}/api/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "bge-m3",
        prompt: text,
      }),
    });

    if (!res.ok) {
      throw new Error(`Ollama Embeddings error: ${res.statusText}`);
    }

    const payload = (await res.json()) as any;
    return payload.embedding || [];
  }
}
