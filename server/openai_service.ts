// File: server/openai_service.ts
/**
 * Legacy compatibility shim — OpenAI is no longer required.
 * The app runs exclusively on the built-in free Gemini Flash model.
 */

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
  private model: string = "gemini-3.5-flash-lite";

  private constructor() {}

  public static getInstance(): OpenAIService {
    if (!OpenAIService.instance) {
      OpenAIService.instance = new OpenAIService();
    }
    return OpenAIService.instance;
  }

  public isConfigured(): boolean {
    return false;
  }

  public getModel(): string {
    return this.model;
  }

  public async chat(
    _message: string,
    _history: Array<{ role: "user" | "assistant"; content: string }> = [],
    _systemPrompt?: string,
    _options?: { temperature?: number; maxTokens?: number }
  ): Promise<OpenAIChatResult | null> {
    return null;
  }

  public async chatCompletion(_params: {
    prompt: string;
    systemPrompt?: string;
    temperature?: number;
    maxTokens?: number;
  }): Promise<{ text: string; model: string; tokensUsed: number } | null> {
    return null;
  }
}

export const openaiService = OpenAIService.getInstance();
