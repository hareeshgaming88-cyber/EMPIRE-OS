// File: server/jarvis/ollama_router.ts
import { JARVIS_SAFETY_POLICY_PROMPT } from "../../core/security/action_gate";

export interface OllamaModelInfo {
  name: string;
  size?: number;
  digest?: string;
  modified_at?: string;
}

export interface OllamaRouteRequest {
  prompt: string;
  model?: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
  localOnly?: boolean;
}

export interface OllamaRouteResponse {
  success: boolean;
  reachable?: boolean;
  error?: string;
  model: string;
  source: "OLLAMA_LOCAL" | "LOCAL_FALLBACK_ENGINE" | "GEMINI_CLOUD" | "GROQ_LPU" | "OPENROUTER";
  output: string;
  tokensGenerated: number;
  durationMs: number;
  workload: {
    queueLength: number;
    cpuLoadPercent: number;
    memoryAllocatedMb: number;
  };
}

export class OllamaRouter {
  private static instance: OllamaRouter;
  private endpoint: string;
  private defaultModel: string;
  private isOllamaReachable: boolean = false;
  private activeQueueLength: number = 0;

  private constructor() {
    this.endpoint = process.env.OLLAMA_BASE_URL || process.env.OLLAMA_HOST || "http://localhost:11434";
    this.defaultModel = process.env.OLLAMA_MODEL || "qwen3.5:2b";
  }

  public static getInstance(): OllamaRouter {
    if (!OllamaRouter.instance) {
      OllamaRouter.instance = new OllamaRouter();
    }
    return OllamaRouter.instance;
  }

  public async checkHealth(): Promise<{ reachable: boolean; endpoint: string; defaultModel: string }> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1200);

      const res = await fetch(`${this.endpoint}/api/tags`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      this.isOllamaReachable = res.ok;
    } catch {
      this.isOllamaReachable = false;
    }

    return {
      reachable: this.isOllamaReachable,
      endpoint: this.endpoint,
      defaultModel: this.defaultModel,
    };
  }

  public async listModels(): Promise<string[]> {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1500);
      const res = await fetch(`${this.endpoint}/api/tags`, { signal: controller.signal });
      clearTimeout(timeoutId);
      if (res.ok) {
        const data = await res.json();
        if (data.models && Array.isArray(data.models)) {
          return data.models.map((m: any) => m.name);
        }
      }
    } catch {
      // daemon unreachable
    }
    return [];
  }

  public async routeWorkload(req: OllamaRouteRequest): Promise<OllamaRouteResponse> {
    const startTime = Date.now();
    this.activeQueueLength++;

    const model = req.model || this.defaultModel;
    let lastError = `Ollama daemon unreachable at ${this.endpoint}`;
    if (req.localOnly) {
      try {
        const hostname = new URL(this.endpoint).hostname.toLowerCase().replace(/^\[|\]$/g, "");
        const isLoopback =
          hostname === "localhost" ||
          hostname === "::1" ||
          /^127(?:\.\d{1,3}){3}$/.test(hostname);
        if (!isLoopback) {
          this.activeQueueLength = Math.max(0, this.activeQueueLength - 1);
          return {
            success: false,
            reachable: false,
            error: "Local-only inference requires an Ollama endpoint on loopback.",
            model,
            source: "LOCAL_FALLBACK_ENGINE",
            output: "Local-only inference refused a non-loopback Ollama endpoint.",
            tokensGenerated: 0,
            durationMs: Date.now() - startTime,
            workload: {
              queueLength: this.activeQueueLength,
              cpuLoadPercent: 0,
              memoryAllocatedMb: 0,
            },
          };
        }
      } catch {
        this.activeQueueLength = Math.max(0, this.activeQueueLength - 1);
        return {
          success: false,
          reachable: false,
          error: "Local-only inference requires a valid loopback Ollama endpoint.",
          model,
          source: "LOCAL_FALLBACK_ENGINE",
          output: "Local-only inference refused an invalid Ollama endpoint.",
          tokensGenerated: 0,
          durationMs: Date.now() - startTime,
          workload: {
            queueLength: this.activeQueueLength,
            cpuLoadPercent: 0,
            memoryAllocatedMb: 0,
          },
        };
      }
    }

    // Re-check daemon reachability when currently marked offline
    if (!this.isOllamaReachable) {
      await this.checkHealth();
    }

    // Attempt real Ollama daemon generation
    if (this.isOllamaReachable) {
      const controller = new AbortController();
      const timeoutMs = Math.max(1000, Math.min(60000, req.timeoutMs ?? 8000));
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(`${this.endpoint}/api/generate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            prompt: req.prompt,
            system: req.systemPrompt || `You are JARVIS, the central operating intelligence of Empire OS.\n${JARVIS_SAFETY_POLICY_PROMPT}`,
            stream: false,
            options: {
              temperature: req.temperature ?? 0.3,
              num_predict: req.maxTokens ?? 256,
            },
          }),
          signal: controller.signal,
        });

        if (res.ok) {
          const data = await res.json();
          const output = data.response || "";
          this.activeQueueLength = Math.max(0, this.activeQueueLength - 1);
          return {
            success: true,
            reachable: true,
            model,
            source: "OLLAMA_LOCAL",
            output,
            tokensGenerated: data.eval_count || Math.ceil(output.length / 4),
            durationMs: Date.now() - startTime,
            workload: {
              queueLength: this.activeQueueLength,
              cpuLoadPercent: 42,
              memoryAllocatedMb: 3840,
            },
          };
        }

        lastError = `Ollama HTTP ${res.status} for model ${model}`;
        this.isOllamaReachable = false;
      } catch (err: any) {
        lastError = err?.message || lastError;
        this.isOllamaReachable = false;
      } finally {
        clearTimeout(timeoutId);
      }
    }

    this.activeQueueLength = Math.max(0, this.activeQueueLength - 1);

    return {
      success: false,
      reachable: false,
      error: lastError,
      model,
      source: "LOCAL_FALLBACK_ENGINE",
      output: `[Ollama Unavailable]: ${lastError}. Start a local Ollama daemon or configure a cloud AI provider API key.`,
      tokensGenerated: 0,
      durationMs: Date.now() - startTime,
      workload: {
        queueLength: this.activeQueueLength,
        cpuLoadPercent: 0,
        memoryAllocatedMb: 0,
      },
    };
  }
}

export const ollamaRouter = OllamaRouter.getInstance();
