// File: core/ai_provider_manager.ts
/**
 * Unified AI Provider Manager for Empire OS // Quantix Brain V3.
 * 
 * Preserves the existing provider architecture:
 * - Gemini 3.8 Flash (Cloud multimodal & SSE streaming)
 * - Groq LPU (Ultra-low-latency 750 t/s inference)
 * - Claude Fable (High-tier architectural reasoning & planning)
 * - Local Ollama / Emulator (Offline fallback microkernel inference)
 * 
 * Quantix Brain V3 remains the central cognitive orchestration layer;
 * AIProviderManager executes inference requests as delegated by the Brain.
 */

import { GoogleGenAI } from "@google/genai";
import { groqService } from "../server/groq_service";
import { openaiService } from "../server/openai_service";
import { claudeFableAdapter } from "../engine/claude_fable_adapter";
import { ollamaRouter } from "../server/jarvis/ollama_router";

export type AIProviderId = "gemini_flash" | "groq_lpu" | "openai" | "claude_fable" | "ollama_local";

export const VERIFIED_GEMINI_MODELS = [
  "gemini-helium",
  "gemini-4-hydrogen",
  "gemini-3.5-flash-lite",
] as const;

export interface ProviderInferenceRequest {
  prompt: string;
  preferredProvider?: AIProviderId;
  systemPrompt?: string;
  temperature?: number;
  maxTokens?: number;
  context?: string;
}

export interface ProviderInferenceResponse {
  providerUsed: AIProviderId;
  model: string;
  text: string;
  tokensGenerated: number;
  latencyMs: number;
  fallbackOccurred: boolean;
  confidence: number;
  timestamp: string;
  available?: boolean;
  error?: string;
}

export class AIProviderManager {
  private static instance: AIProviderManager;
  private geminiClient: GoogleGenAI | null = null;

  private constructor() {
    this.initGemini();
  }

  public static getInstance(): AIProviderManager {
    if (!AIProviderManager.instance) {
      AIProviderManager.instance = new AIProviderManager();
    }
    return AIProviderManager.instance;
  }

  private initGemini() {
    const key = process.env.GEMINI_API_KEY;
    if (key && key !== "MY_GEMINI_API_KEY") {
      try {
        this.geminiClient = new GoogleGenAI({
          apiKey: key,
          httpOptions: { headers: { "User-Agent": "aistudio-build" } },
        });
      } catch (e) {
        console.warn("[AIProviderManager] Failed to init Gemini SDK:", e);
      }
    }
  }

  public isKmsSecretConfigured(): boolean {
    const key = process.env.KMS_SECRET_KEY;
    return Boolean(key && key.trim().length > 0 && key !== "MY_KMS_SECRET_KEY");
  }

  public isGeminiConfigured(): boolean {
    const key = process.env.GEMINI_API_KEY;
    return Boolean(key && key.trim().length > 0 && key !== "MY_GEMINI_API_KEY");
  }

  public async getProvidersTelemetry() {
    const fableConfig = claudeFableAdapter.getConfig();
    const ollamaHealth = await ollamaRouter.checkHealth();
    const groqConfigured = groqService.isConfigured();
    const groqModel = groqService.getModel();
    const openaiConfigured = openaiService.isConfigured();
    const openaiModel = openaiService.getModel();
    const geminiConfigured = !!this.geminiClient || this.isGeminiConfigured();

    return {
      groq_lpu: {
        id: "groq_lpu",
        name: "Groq LPU Turbo Engine",
        model: groqModel,
        state: groqConfigured ? "ONLINE" : "STANDBY",
        reason: groqConfigured ? "GROQ_API_KEY configured" : "GROQ_API_KEY not set",
        status: groqConfigured ? "ONLINE" : "STANDBY (KEY NOT SET)",
        configured: groqConfigured,
        latencyTarget: "24ms",
      },
      gemini_flash: {
        id: "gemini_flash",
        name: "Gemini Helium",
        model: "gemini-helium",
        fallbackModels: ["gemini-4-hydrogen", "gemini-3.5-flash-lite"],
        state: geminiConfigured ? "ONLINE" : "STANDBY",
        reason: geminiConfigured ? "GEMINI_API_KEY configured" : "GEMINI_API_KEY not set",
        status: geminiConfigured ? "ONLINE" : "STANDBY (KEY NOT SET)",
        configured: geminiConfigured,
        latencyTarget: "120ms",
      },
      openai: {
        id: "openai",
        name: "OpenAI API",
        model: openaiModel,
        state: openaiConfigured ? "ONLINE" : "STANDBY",
        reason: openaiConfigured ? "OPENAI_API_KEY configured" : "OPENAI_API_KEY not set",
        status: openaiConfigured ? "ONLINE" : "STANDBY (KEY NOT SET)",
        configured: openaiConfigured,
        latencyTarget: "350ms",
      },
      claude_fable: {
        id: "claude_fable",
        name: "Claude Fable Tactical Reasoner",
        model: fableConfig.model,
        state: fableConfig.configured ? "ONLINE" : "STANDBY",
        reason: fableConfig.configured ? "CLAUDE_FABLE_API_KEY configured" : "CLAUDE_FABLE_API_KEY not set",
        status: fableConfig.configured ? "ONLINE" : "STANDBY (KEY NOT SET)",
        configured: fableConfig.configured,
        latencyTarget: "180ms",
      },
      ollama_local: {
        id: "ollama_local",
        name: "Ollama Local Engine (qwen3.5:2b)",
        model: ollamaHealth.defaultModel,
        endpoint: ollamaHealth.endpoint,
        state: ollamaHealth.reachable ? "ONLINE" : "OFFLINE",
        reason: ollamaHealth.reachable
          ? `Daemon reachable at ${ollamaHealth.endpoint}`
          : `Daemon unreachable at ${ollamaHealth.endpoint}`,
        status: ollamaHealth.reachable ? "ONLINE" : "OFFLINE (DAEMON UNREACHABLE)",
        configured: ollamaHealth.reachable,
        latencyTarget: "14ms",
      },
    };
  }

  /**
   * Executes inference with automatic fallback based on provider availability
   */
  public async executeInference(req: ProviderInferenceRequest): Promise<ProviderInferenceResponse> {
    const startTime = Date.now();
    const preferred = req.preferredProvider || "groq_lpu";
    const errors: string[] = [];
    let fallback = false;

    // Build ordered provider chain:
    // Default priority: Groq (llama-3.3-70b-versatile) -> Gemini -> Ollama (qwen3.5:2b)
    const tryOrder: AIProviderId[] =
      preferred === "ollama_local"
        ? ["ollama_local"]
        : [
            preferred,
            ...(["groq_lpu", "gemini_flash", "openai", "claude_fable", "ollama_local"] as AIProviderId[]).filter(
              (p) => p !== preferred
            ),
          ];

    for (const provider of tryOrder) {
      if (provider === "groq_lpu") {
        if (groqService.isConfigured()) {
          try {
            const groqRes = await groqService.completePrompt({
              prompt: req.prompt,
              systemPrompt: req.systemPrompt,
              temperature: req.temperature,
              maxTokens: req.maxTokens,
            });

            return {
              providerUsed: "groq_lpu",
              model: groqRes.model,
              text: groqRes.text,
              tokensGenerated: groqRes.tokensGenerated,
              latencyMs: Date.now() - startTime,
              fallbackOccurred: fallback,
              confidence: 0.95,
              timestamp: new Date().toISOString(),
              available: true,
            };
          } catch (err: any) {
            errors.push(`groq: ${err?.message || String(err)}`);
            console.warn("[AIProviderManager] Groq generation failed, falling through:", err?.message || err);
          }
        } else {
          errors.push("groq: GROQ_API_KEY not configured");
        }
        fallback = true;
        continue;
      }

      if (provider === "gemini_flash") {
        try {
          if (!this.geminiClient) {
            this.initGemini();
          }
          if (this.geminiClient) {
            for (const model of VERIFIED_GEMINI_MODELS) {
              try {
                const timeoutPromise = new Promise<never>((_, reject) =>
                  setTimeout(() => reject(new Error(`Timeout for model ${model}`)), 6000)
                );
                const config: Record<string, any> = {
                  systemInstruction:
                    req.systemPrompt ||
                    "You are the Quantix Brain V3 AI Core for Empire OS. You provide direct, helpful, intelligent replies to the operator.",
                };
                if (model === "gemini-3.5-flash-lite") {
                  config.temperature = req.temperature ?? 0.3;
                }
                if (req.maxTokens) {
                  config.maxOutputTokens = req.maxTokens;
                }

                const generatePromise = this.geminiClient.models.generateContent({
                  model,
                  contents: req.prompt,
                  config,
                });

                const response = await Promise.race([generatePromise, timeoutPromise]);
                const text = response.text || "";
                if (text.trim()) {
                  const tokens = Math.max(1, text.split(/\s+/).length);
                  return {
                    providerUsed: "gemini_flash",
                    model,
                    text: text.trim(),
                    tokensGenerated: tokens,
                    latencyMs: Date.now() - startTime,
                    fallbackOccurred: fallback,
                    confidence: 0.98,
                    timestamp: new Date().toISOString(),
                    available: true,
                  };
                }
              } catch (modelErr: any) {
                const msg = modelErr?.message || String(modelErr);
                errors.push(`gemini:${model}: ${msg}`);
                console.warn(`[AIProviderManager] Model ${model} issue:`, msg);
              }
            }
          } else {
            errors.push("gemini: GEMINI_API_KEY not configured");
          }
        } catch (err: any) {
          errors.push(`gemini: ${err?.message || String(err)}`);
          console.warn("[AIProviderManager] Gemini generation failed:", err?.message || err);
        }
        fallback = true;
        continue;
      }

      if (provider === "openai") {
        if (openaiService.isConfigured()) {
          try {
            const openaiRes = await openaiService.chatCompletion({
              prompt: req.prompt,
              systemPrompt: req.systemPrompt,
              temperature: req.temperature,
              maxTokens: req.maxTokens,
            });

            if (openaiRes && openaiRes.text.trim()) {
              return {
                providerUsed: "openai",
                model: openaiRes.model,
                text: openaiRes.text.trim(),
                tokensGenerated: openaiRes.tokensUsed,
                latencyMs: Date.now() - startTime,
                fallbackOccurred: fallback,
                confidence: 0.96,
                timestamp: new Date().toISOString(),
                available: true,
              };
            }
            errors.push("openai: empty response or request failed");
          } catch (err: any) {
            errors.push(`openai: ${err?.message || String(err)}`);
            console.warn("[AIProviderManager] OpenAI generation failed, falling through:", err?.message || err);
          }
        } else {
          errors.push("openai: OPENAI_API_KEY not configured");
        }
        fallback = true;
        continue;
      }

      if (provider === "claude_fable") {
        if (claudeFableAdapter.isConfigured()) {
          try {
            const fableRes = await claudeFableAdapter.executeReasoning({
              prompt: req.prompt,
              systemContext: req.systemPrompt,
              temperature: req.temperature,
              maxTokens: req.maxTokens,
              ...({ skipGeminiFallback: true } as any),
            });

            if (fableRes.source === "CLAUDE_FABLE_API") {
              return {
                providerUsed: "claude_fable",
                model: fableRes.model,
                text: fableRes.thoughtProcess + "\n\n" + JSON.stringify(fableRes.strategicPlan, null, 2),
                tokensGenerated: fableRes.tokensUsed,
                latencyMs: Date.now() - startTime,
                fallbackOccurred: fallback,
                confidence: fableRes.confidenceScore,
                timestamp: new Date().toISOString(),
                available: true,
              };
            }
            errors.push(`claude_fable: API call did not succeed (source=${fableRes.source})`);
          } catch (err: any) {
            errors.push(`claude_fable: ${err?.message || String(err)}`);
            console.warn("[AIProviderManager] Claude Fable generation failed, falling through:", err?.message || err);
          }
        } else {
          errors.push("claude_fable: CLAUDE_FABLE_API_KEY not configured");
        }
        fallback = true;
        continue;
      }

      // Final fallback: local Ollama (http://localhost:11434, default model qwen3.5:2b)
      const ollamaRes = await ollamaRouter.routeWorkload({
        prompt: req.prompt,
        systemPrompt: req.systemPrompt,
        temperature: req.temperature,
        maxTokens: req.maxTokens,
      });

      if (!ollamaRes.success && ollamaRes.error) {
        errors.push(`ollama: ${ollamaRes.error}`);
      }

      return {
        providerUsed: "ollama_local",
        model: ollamaRes.model,
        text: ollamaRes.success
          ? ollamaRes.output
          : "Running in degraded offline mode: no cloud AI key (GROQ_API_KEY / GEMINI_API_KEY) is currently active and local Ollama (http://localhost:11434, model qwen3.5:2b) is unreachable. Configure a free-tier API key in environment secrets or start Ollama locally to enable live AI replies.",
        tokensGenerated: ollamaRes.tokensGenerated,
        latencyMs: Date.now() - startTime,
        fallbackOccurred: fallback,
        confidence: ollamaRes.success ? 0.9 : 0,
        timestamp: new Date().toISOString(),
        available: ollamaRes.success,
        error: ollamaRes.success ? undefined : errors.join(" | "),
      };
    }

    return {
      providerUsed: "ollama_local",
      model: "qwen3.5:2b",
      text: "Running in degraded offline mode: no configured AI provider returned a response. Add GROQ_API_KEY or GEMINI_API_KEY, or start local Ollama (qwen3.5:2b).",
      tokensGenerated: 0,
      latencyMs: Date.now() - startTime,
      fallbackOccurred: true,
      confidence: 0,
      timestamp: new Date().toISOString(),
      available: false,
      error: errors.join(" | "),
    };
  }
}

export const aiProviderManager = AIProviderManager.getInstance();
