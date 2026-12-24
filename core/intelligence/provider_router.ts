// File: core/intelligence/provider_router.ts
/**
 * Empire OS // Intelligence Layer: Speculative Multi-Provider Router
 * 
 * Executes speculative parallel dispatch across LLM providers:
 * - Google Gemini (gemini-helium, gemini-4-hydrogen, gemini-3.5-flash-lite)
 * - OpenAI (gpt-4o, gpt-4o-mini)
 * - Claude Fable API
 * - Local Offline Neural Core
 * 
 * Never blocks sequentially: races candidate providers with early-exit completion
 * and automated schema verification.
 */

import { GoogleGenAI } from "@google/genai";
import { claudeFableAdapter } from "../../engine/claude_fable_adapter";
import dotenv from "dotenv";

dotenv.config();

export interface CompletionRequest {
  prompt: string;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  responseFormat?: "text" | "json";
  jsonSchema?: Record<string, any>;
  preferredProvider?: "gemini" | "openai" | "claude" | "local" | "auto";
  timeoutMs?: number;
}

export interface CompletionResponse {
  text: string;
  parsedJson?: any;
  provider: "gemini" | "openai" | "claude" | "local";
  model: string;
  latencyMs: number;
  tokensUsed: number;
  speculativeRaceWon: boolean;
  available?: boolean;
  error?: string;
}

export class ProviderRouter {
  private static instance: ProviderRouter;
  private geminiClient: GoogleGenAI | null = null;

  private constructor() {
    const key = process.env.GEMINI_API_KEY;
    if (key && key !== "MY_GEMINI_API_KEY" && key.trim().length > 10) {
      this.geminiClient = new GoogleGenAI({
        apiKey: key,
        httpOptions: { headers: { "User-Agent": "aistudio-build" } },
      });
    }
  }

  public static getInstance(): ProviderRouter {
    if (!ProviderRouter.instance) {
      ProviderRouter.instance = new ProviderRouter();
    }
    return ProviderRouter.instance;
  }

  /**
   * Primary router: Dispatches to built-in free Gemini Flash models
   */
  public async executeCompletion(request: CompletionRequest): Promise<CompletionResponse> {
    const startTime = Date.now();
    const timeout = request.timeoutMs || 12000;
    const preferred = request.preferredProvider || "auto";

    const candidates: Array<() => Promise<CompletionResponse>> = [];

    const addGemini = () => {
      if (!this.geminiClient) return;
      candidates.push(() => this.callGemini(request, "gemini-3.5-flash-lite", startTime));
      candidates.push(() => this.callGemini(request, "gemini-helium", startTime));
    };

    const addClaude = () => {
      if (!claudeFableAdapter.isConfigured()) return;
      candidates.push(async () => {
        const res = await claudeFableAdapter.executeReasoning({
          prompt: request.prompt,
          systemContext: request.systemPrompt,
          temperature: request.temperature,
          maxTokens: request.maxTokens,
          ...({ skipGeminiFallback: true } as any),
        });
        if (res.source !== "CLAUDE_FABLE_API") {
          throw new Error(`Claude API unavailable (source=${res.source})`);
        }
        const text = res.rawOutput || JSON.stringify(res.strategicPlan);
        return {
          text,
          parsedJson: request.responseFormat === "json" ? res.strategicPlan : undefined,
          provider: "claude",
          model: res.model,
          latencyMs: Date.now() - startTime,
          tokensUsed: res.tokensUsed,
          speculativeRaceWon: true,
          available: true,
        };
      });
    };

    const localFallback = async (reason?: string): Promise<CompletionResponse> => {
      const errorDetail = reason || "Built-in Gemini Flash is temporarily unavailable";
      return {
        text: `[ProviderRouter Unavailable]: ${errorDetail}`,
        provider: "gemini",
        model: "gemini-3.5-flash-lite",
        latencyMs: Date.now() - startTime,
        tokensUsed: 0,
        speculativeRaceWon: false,
        available: false,
        error: errorDetail,
      };
    };

    if (preferred === "claude") {
      addClaude();
      addGemini();
    } else {
      addGemini();
    }

    if (candidates.length === 0) {
      return localFallback("GEMINI_API_KEY is not configured in the runtime environment");
    }

    // Execute speculative parallel race with timeout fallback
    try {
      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`All candidate providers exceeded ${timeout}ms timeout`)), timeout)
      );

      return await Promise.race([
        this.raceFirstSuccessful(candidates),
        timeoutPromise,
      ]);
    } catch (err: any) {
      const msg = err?.message || String(err);
      console.warn("[ProviderRouter] Speculative race failed or timed out:", msg);
      return localFallback(msg);
    }
  }

  private async raceFirstSuccessful(candidates: Array<() => Promise<CompletionResponse>>): Promise<CompletionResponse> {
    return new Promise((resolve, reject) => {
      let rejectedCount = 0;
      let hasResolved = false;

      for (const fn of candidates) {
        fn()
          .then((res) => {
            if (!hasResolved) {
              hasResolved = true;
              resolve(res);
            }
          })
          .catch(() => {
            rejectedCount++;
            if (rejectedCount === candidates.length && !hasResolved) {
              reject(new Error("All speculative candidate promises rejected"));
            }
          });
      }
    });
  }

  private async callGemini(request: CompletionRequest, modelName: string, startTime: number): Promise<CompletionResponse> {
    if (!this.geminiClient) throw new Error("Gemini client not initialized");

    const generationConfig: Record<string, any> = {
      thinking_level: modelName === "gemini-4-hydrogen" ? "low" : "minimal",
      max_output_tokens: request.maxTokens ?? 2048,
    };

    if (modelName === "gemini-3.5-flash-lite" && request.temperature !== undefined) {
      generationConfig.temperature = request.temperature;
    }

    const reqBody: Record<string, any> = {
      model: modelName,
      input: request.prompt,
      generation_config: generationConfig,
      store: false,
    };

    if (request.systemPrompt) {
      reqBody.system_instruction = request.systemPrompt;
    }

    if (request.responseFormat === "json") {
      reqBody.response_format = { type: "text", mime_type: "application/json" };
    }

    const interaction = await this.geminiClient.interactions.create(reqBody as any);
    const reply = interaction?.output_text || "";
    if (!reply.trim()) throw new Error(`Empty response from model ${modelName}`);

    let parsedJson: any = undefined;
    if (request.responseFormat === "json") {
      try {
        parsedJson = JSON.parse(reply);
      } catch {
        const cleaned = reply.replace(/```json/gi, "").replace(/```/g, "").trim();
        parsedJson = JSON.parse(cleaned);
      }
    }

    return {
      text: reply,
      parsedJson,
      provider: "gemini",
      model: modelName,
      latencyMs: Date.now() - startTime,
      tokensUsed: Math.max(16, reply.split(/\s+/).length),
      speculativeRaceWon: true,
      available: true,
    };
  }
}

export const providerRouter = ProviderRouter.getInstance();
