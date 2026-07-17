export interface ChatMessage {
  role: "user" | "assistant" | "system" | "tool";
  content: string;
}

export interface ChatOptions {
  model?: string;
  temperature?: number;
}

export interface AiRuntimePort {
  chat(messages: ChatMessage[], options?: ChatOptions): Promise<string>;
  chatStream(
    messages: ChatMessage[],
    options?: ChatOptions,
  ): Promise<AsyncIterable<string>>;
  embed(text: string): Promise<number[]>;
}

export const AI_RUNTIME_PORT_TOKEN = "AiRuntimePort";
