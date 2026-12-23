import { ollamaRouter } from "../server/jarvis/ollama_router";

/**
 * Master Quantix Blueprint - Engine Module: Ollama Local Engine Adapter
 * Manages local offline LLM inference via Ollama daemon (http://localhost:11434).
 */
export interface OllamaConfig {
  endpoint: string;
  model: string;
  timeoutMs: number;
}

export class OllamaAdapter {
  private static instance: OllamaAdapter;
  private endpoint: string;
  private model: string;

  private constructor() {
    this.endpoint = process.env.OLLAMA_HOST || process.env.OLLAMA_BASE_URL || "http://localhost:11434";
    this.model = process.env.OLLAMA_MODEL || "qwen3.5:2b";
  }

  public static getInstance(): OllamaAdapter {
    if (!OllamaAdapter.instance) {
      OllamaAdapter.instance = new OllamaAdapter();
    }
    return OllamaAdapter.instance;
  }

  public async generateLocalInference(prompt: string): Promise<{
    response: string;
    model: string;
    latencyMs: number;
    available: boolean;
    error?: string;
  }> {
    const start = Date.now();
    const res = await ollamaRouter.routeWorkload({
      prompt,
      model: this.model,
    });

    return {
      response: res.output,
      model: res.model,
      latencyMs: Date.now() - start,
      available: res.success,
      error: res.error,
    };
  }
}

export const ollamaAdapter = OllamaAdapter.getInstance();
