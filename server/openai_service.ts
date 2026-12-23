// File: server/openai_service.ts
import OpenAI from "openai";

export interface OpenAIChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface OpenAIChatResult {
  reply: string;
  tokens: number;
  model: string;
  latencyMs: number;
}

export class OpenAIService {
  private static instance: OpenAIService;
  private client: OpenAI | null = null;
  private model: string;

  private constructor() {
    this.model = process.env.OPENAI_MODEL || "gpt-4o";
    this.initClient();
  }

  public static getInstance(): OpenAIService {
    if (!OpenAIService.instance) {
      OpenAIService.instance = new OpenAIService();
    }
    return OpenAIService.instance;
  }

  private initClient(): OpenAI | null {
    const key = process.env.OPENAI_API_KEY;
    if (key && key.trim().length > 10 && key !== "MY_OPENAI_API_KEY") {
      if (!this.client) {
        try {
          this.client = new OpenAI({ apiKey: key });
        } catch (err) {
          console.warn("[OpenAIService] Failed to initialize OpenAI client:", err);
        }
      }
      return this.client;
    }
    return null;
  }

  public isConfigured(): boolean {
    const key = process.env.OPENAI_API_KEY;
    return Boolean(key && key.trim().length > 10 && key !== "MY_OPENAI_API_KEY");
  }

  public getModel(): string {
    return this.model;
  }

  public async chat(
    message: string,
    history: Array<{ role: "user" | "assistant"; content: string }> = [],
    systemPrompt?: string,
    options?: { temperature?: number; maxTokens?: number }
  ): Promise<OpenAIChatResult | null> {
    const client = this.initClient();
    if (!client || !this.isConfigured()) {
      return null;
    }

    const startTime = Date.now();
    try {
      const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [];

      if (systemPrompt) {
        messages.push({ role: "system", content: systemPrompt });
      }

      // Add deep-copy context history
      for (const item of history.slice(-16)) {
        messages.push({
          role: item.role === "user" ? "user" : "assistant",
          content: item.content,
        });
      }

      messages.push({ role: "user", content: message });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("OpenAI request timed out after 8000ms")), 8000)
      );

      const completionPromise = client.chat.completions.create({
        model: this.model,
        messages,
        max_tokens: options?.maxTokens ?? 4096,
        temperature: options?.temperature ?? 0.3,
      });

      const response = await Promise.race([completionPromise, timeoutPromise]);
      const reply = response.choices?.[0]?.message?.content || "";

      if (reply.trim()) {
        const latencyMs = Date.now() - startTime;
        return {
          reply,
          tokens: response.usage?.completion_tokens || Math.max(16, reply.split(/\s+/).length),
          model: this.model,
          latencyMs,
        };
      }
      return null;
    } catch (err: any) {
      console.warn("[OpenAIService] OpenAI chat completion failed:", err?.message || err);
      return null;
    }
  }

  public async chatCompletion(params: {
    prompt: string;
    systemPrompt?: string;
    temperature?: number;
    maxTokens?: number;
  }): Promise<{ text: string; model: string; tokensUsed: number } | null> {
    const res = await this.chat(params.prompt, [], params.systemPrompt, {
      temperature: params.temperature,
      maxTokens: params.maxTokens,
    });
    if (!res) return null;
    return {
      text: res.reply,
      model: res.model,
      tokensUsed: res.tokens,
    };
  }
}

export const openaiService = OpenAIService.getInstance();
