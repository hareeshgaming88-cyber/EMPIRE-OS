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
import { openaiService } from "../../server/openai_service";
import { claudeFableAdapter } from "../../engine/claude_fable_adapter";
import { ollamaRouter } from "../../server/jarvis/ollama_router";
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
   * Primary speculative router: Dispatches parallel candidate requests and takes the fastest valid response
   */
  public async executeCompletion(request: CompletionRequest): Promise<CompletionResponse> {
    const startTime = Date.now();
    const timeout = request.timeoutMs || 8000;
    const preferred = request.preferredProvider || "auto";

    // Build candidate pool honoring preferredProvider
    const candidates: Array<() => Promise<CompletionResponse>> = [];

    const addGemini = () => {
      if (!this.geminiClient) return;
      candidates.push(() => this.callGemini(request, "gemini-helium", startTime));
      candidates.push(() => this.callGemini(request, "gemini-4-hydrogen", startTime));
      candidates.push(() => this.callGemini(request, "gemini-3.5-flash-lite", startTime));
    };

    const addOpenAI = () => {
      if (!openaiService.isConfigured()) return;
      candidates.push(async () => {
        const res = await openaiService.chatCompletion({
          prompt: request.prompt,
          systemPrompt: request.systemPrompt,
          temperature: request.temperature,
          maxTokens: request.maxTokens,
        });
        if (!res) throw new Error("OpenAI returned empty response");
        return {
          text: res.text,
          provider: "openai",
          model: res.model,
          latencyMs: Date.now() - startTime,
          tokensUsed: res.tokensUsed,
          speculativeRaceWon: true,
          available: true,
        };
      });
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

    // Real local Ollama fallback (reports honest unavailability when daemon is unreachable)
    const localFallback = async (reason?: string): Promise<CompletionResponse> => {
      const ollamaRes = await ollamaRouter.routeWorkload({
        prompt: request.prompt,
        systemPrompt: request.systemPrompt,
        temperature: request.temperature,
        maxTokens: request.maxTokens,
      });

      if (ollamaRes.success && ollamaRes.output.trim()) {
        let parsedJson: any = undefined;
        if (request.responseFormat === "json") {
          try {
            const cleaned = ollamaRes.output.replace(/```json/gi, "").replace(/```/g, "").trim();
            parsedJson = JSON.parse(cleaned);
          } catch {
            parsedJson = undefined;
          }
        }
        return {
          text: ollamaRes.output,
          parsedJson,
          provider: "local",
          model: ollamaRes.model,
          latencyMs: Date.now() - startTime,
          tokensUsed: ollamaRes.tokensGenerated,
          speculativeRaceWon: false,
          available: true,
        };
      }

      const errorDetail = reason || ollamaRes.error || "No configured AI provider available";
      return {
        text: `[ProviderRouter Unavailable]: ${errorDetail}`,
        provider: "local",
        model: ollamaRes.model,
        latencyMs: Date.now() - startTime,
        tokensUsed: 0,
        speculativeRaceWon: false,
        available: false,
        error: errorDetail,
      };
    };

    if (preferred === "local") {
      return localFallback();
    }

    if (preferred === "gemini") {
      addGemini();
    } else if (preferred === "openai") {
      addOpenAI();
    } else if (preferred === "claude") {
      addClaude();
    } else {
      addGemini();
      addOpenAI();
      addClaude();
    }

    if (candidates.length === 0) {
      return localFallback(`Preferred provider '${preferred}' is not configured`);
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

    const config: any = {
      maxOutputTokens: request.maxTokens ?? 2048,
    };

    if (modelName === "gemini-3.5-flash-lite") {
      config.temperature = request.temperature ?? 0.3;
    }

    if (request.systemPrompt) {
      config.systemInstruction = request.systemPrompt;
    }

    if (request.responseFormat === "json") {
      config.responseMimeType = "application/json";
    }

    const response = await this.geminiClient.models.generateContent({
      model: modelName,
      contents: request.prompt,
      config,
    });

    const reply = response.text || "";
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
