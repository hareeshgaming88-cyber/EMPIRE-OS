// File: core/ai_provider_manager.ts
/**
 * Unified AI Provider Manager for Empire OS // Quantix Brain V3.
 *
 * Multi-model engine with manual provider/model selection and automatic failover:
 * - Gemini Flash (Primary) via @google/genai Interactions API
 * - Groq LPU via OpenAI-compatible chat completions API (GROQ_API_KEY)
 * - OpenRouter via https://openrouter.ai/api/v1/chat/completions (OPENROUTER_API_KEY)
 *
 * API keys are read only on the server and are never returned to clients.
 */

import { GoogleGenAI } from "@google/genai";

export type AIProviderId = "gemini_flash" | "groq_lpu" | "openrouter" | "openai" | "claude_fable" | "ollama_local";
export type SelectableProviderId = "gemini_flash" | "groq_lpu" | "openrouter";

// Prioritized by verified free-tier latency in this environment
export const VERIFIED_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-helium",
  "gemini-4-hydrogen",
] as const;

export const GROQ_MODELS = [
  "llama-3.3-70b-versatile",
  "llama-3.1-8b-instant",
] as const;

export const OPENROUTER_MODELS = [
  "meta-llama/llama-3.3-70b-instruct:free",
  "deepseek/deepseek-chat:free",
  "google/gemini-2.5-flash",
] as const;

export const OPENROUTER_API_URL = "https://openrouter.ai/api/v1/chat/completions";
export const GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions";

export interface AIModelOption {
  id: string;
  provider: SelectableProviderId;
  providerLabel: string;
  model: string;
  label: string;
  tier: "primary" | "free" | "standard";
  configured: boolean;
  notes: string;
}

interface ModelDefinition {
  provider: SelectableProviderId;
  providerLabel: string;
  model: string;
  label: string;
  tier: AIModelOption["tier"];
  notes: string;
}

const MODEL_DEFINITIONS: ModelDefinition[] = [
  {
    provider: "gemini_flash",
    providerLabel: "Gemini (Primary)",
    model: "gemini-3.5-flash-lite",
    label: "Gemini 3.5 Flash Lite (Primary)",
    tier: "primary",
    notes: "Built-in primary reasoning model with automatic OpenRouter failover.",
  },
  {
    provider: "gemini_flash",
    providerLabel: "Gemini (Primary)",
    model: "gemini-helium",
    label: "Gemini Helium",
    tier: "primary",
    notes: "Gemini secondary model.",
  },
  {
    provider: "gemini_flash",
    providerLabel: "Gemini (Primary)",
    model: "gemini-4-hydrogen",
    label: "Gemini 4 Hydrogen",
    tier: "primary",
    notes: "Gemini deep-reasoning fallback model.",
  },
  {
    provider: "groq_lpu",
    providerLabel: "Groq",
    model: "llama-3.3-70b-versatile",
    label: "Groq — Llama 3.3 70B Versatile",
    tier: "standard",
    notes: "Fast Groq LPU inference. Requires GROQ_API_KEY on the server.",
  },
  {
    provider: "groq_lpu",
    providerLabel: "Groq",
    model: "llama-3.1-8b-instant",
    label: "Groq — Llama 3.1 8B Instant",
    tier: "standard",
    notes: "Low-latency Groq LPU model. Requires GROQ_API_KEY on the server.",
  },
  {
    provider: "openrouter",
    providerLabel: "OpenRouter",
    model: "meta-llama/llama-3.3-70b-instruct:free",
    label: "OpenRouter — Llama 3.3 70B Instruct (Free)",
    tier: "free",
    notes: "Free OpenRouter model. Requires OPENROUTER_API_KEY on the server.",
  },
  {
    provider: "openrouter",
    providerLabel: "OpenRouter",
    model: "deepseek/deepseek-chat:free",
    label: "OpenRouter — DeepSeek Chat (Free)",
    tier: "free",
    notes: "Free OpenRouter reasoning model. Requires OPENROUTER_API_KEY on the server.",
  },
  {
    provider: "openrouter",
    providerLabel: "OpenRouter",
    model: "google/gemini-2.5-flash",
    label: "OpenRouter — Google Gemini 2.5 Flash",
    tier: "standard",
    notes: "Gemini 2.5 Flash routed through OpenRouter. Requires OPENROUTER_API_KEY.",
  },
];

export interface AIChatTurn {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ProviderInferenceRequest {
  prompt: string;
  preferredProvider?: AIProviderId;
  preferredModel?: string;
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

interface ProviderAttemptResult {
  ok: boolean;
  response?: ProviderInferenceResponse;
  error?: string;
  quotaLimited?: boolean;
}

const DEFAULT_SYSTEM_PROMPT =
  "You are the Quantix Brain V3 AI Core for Empire OS. Provide direct, helpful, intelligent replies.";

function isQuotaOrRateLimitMessage(message: string): boolean {
  const lower = message.toLowerCase();
  return (
    lower.includes("429") ||
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("rate_limit") ||
    lower.includes("resource_exhausted") ||
    lower.includes("too many requests") ||
    lower.includes("exceeded")
  );
}

export class AIProviderManager {
  private static instance: AIProviderManager;
  private geminiClient: GoogleGenAI | null = null;
  private cachedKey = "";
  private openRouterApiKey = "";
  private groqApiKey = "";
  private selectedProvider: SelectableProviderId = "gemini_flash";
  private selectedModel: string = VERIFIED_GEMINI_MODELS[0];

  private constructor() {
    this.openRouterApiKey = process.env.OPENROUTER_API_KEY?.trim() || "";
    this.groqApiKey = process.env.GROQ_API_KEY?.trim() || "";
    this.initGemini();
  }

  public static getInstance(): AIProviderManager {
    if (!AIProviderManager.instance) {
      AIProviderManager.instance = new AIProviderManager();
    }
    return AIProviderManager.instance;
  }

  /**
   * Called by server.ts after reading process.env secrets on the backend.
   * Keys stay in server memory and are never sent to the browser.
   */
  public configureProviders(config: { openRouterApiKey?: string; groqApiKey?: string } = {}): void {
    if (typeof config.openRouterApiKey === "string") {
      this.openRouterApiKey = config.openRouterApiKey.trim();
    }
    if (typeof config.groqApiKey === "string") {
      this.groqApiKey = config.groqApiKey.trim();
    }
    this.initGemini();
  }

  private initGemini() {
    const key = process.env.GEMINI_API_KEY?.trim() || "";
    if (key && key !== "MY_GEMINI_API_KEY") {
      if (!this.geminiClient || this.cachedKey !== key) {
        try {
          this.geminiClient = new GoogleGenAI({
            apiKey: key,
            httpOptions: { headers: { "User-Agent": "aistudio-build" } },
          });
          this.cachedKey = key;
        } catch (e) {
          console.warn("[AIProviderManager] Failed to init Gemini SDK:", e);
        }
      }
    }
  }

  private getOpenRouterKey(): string {
    const key = (this.openRouterApiKey || process.env.OPENROUTER_API_KEY || "").trim();
    return key && key !== "MY_OPENROUTER_API_KEY" ? key : "";
  }

  private getGroqKey(): string {
    const key = (this.groqApiKey || process.env.GROQ_API_KEY || "").trim();
    return key && key !== "MY_GROQ_API_KEY" ? key : "";
  }

  public isKmsSecretConfigured(): boolean {
    // KMS runs autonomously with local key generation; no KMS_SECRET_KEY required
    return true;
  }

  public isGeminiConfigured(): boolean {
    const key = process.env.GEMINI_API_KEY?.trim() || "";
    return Boolean(key && key.length > 0 && key !== "MY_GEMINI_API_KEY");
  }

  public isOpenRouterConfigured(): boolean {
    return Boolean(this.getOpenRouterKey());
  }

  public isGroqConfigured(): boolean {
    return Boolean(this.getGroqKey());
  }

  private normalizeSelectableProvider(provider?: string): SelectableProviderId {
    if (provider === "groq_lpu" || provider === "groq") return "groq_lpu";
    if (provider === "openrouter") return "openrouter";
    return "gemini_flash";
  }

  private getModelsForProvider(provider: SelectableProviderId): readonly string[] {
    if (provider === "groq_lpu") return GROQ_MODELS;
    if (provider === "openrouter") return OPENROUTER_MODELS;
    return VERIFIED_GEMINI_MODELS;
  }

  public isModelAllowed(provider: string, model: string): boolean {
    const normalized = this.normalizeSelectableProvider(provider);
    return this.getModelsForProvider(normalized).includes(model);
  }

  public setSelectedModel(provider: string, model?: string): { provider: SelectableProviderId; model: string } {
    const normalized = this.normalizeSelectableProvider(provider);
    const allowed = this.getModelsForProvider(normalized);
    const requested = typeof model === "string" ? model.trim() : "";
    const chosen = requested && (allowed as readonly string[]).includes(requested) ? requested : allowed[0];
    this.selectedProvider = normalized;
    this.selectedModel = chosen;
    return this.getSelectedModel();
  }

  public getSelectedModel(): { provider: SelectableProviderId; model: string } {
    return { provider: this.selectedProvider, model: this.selectedModel };
  }

  public getModelCatalog() {
    const configuredByProvider: Record<SelectableProviderId, boolean> = {
      gemini_flash: this.isGeminiConfigured(),
      groq_lpu: this.isGroqConfigured(),
      openrouter: this.isOpenRouterConfigured(),
    };

    const models: AIModelOption[] = MODEL_DEFINITIONS.map((def) => ({
      id: `${def.provider}::${def.model}`,
      provider: def.provider,
      providerLabel: def.providerLabel,
      model: def.model,
      label: def.label,
      tier: def.tier,
      configured: configuredByProvider[def.provider],
      notes: def.notes,
    }));

    const providers = (["gemini_flash", "groq_lpu", "openrouter"] as SelectableProviderId[]).map((id) => ({
      id,
      label:
        id === "gemini_flash" ? "Gemini (Primary)" : id === "groq_lpu" ? "Groq" : "OpenRouter",
      configured: configuredByProvider[id],
      models: models.filter((m) => m.provider === id),
    }));

    return {
      active: this.getSelectedModel(),
      failover: {
        enabled: true,
        target: "openrouter" as const,
        trigger: "Gemini quota or rate-limit errors fail over automatically to OpenRouter.",
      },
      providers,
      models,
    };
  }

  public async getProvidersTelemetry() {
    const geminiConfigured = this.isGeminiConfigured();
    const groqConfigured = this.isGroqConfigured();
    const openRouterConfigured = this.isOpenRouterConfigured();
    const selected = this.getSelectedModel();

    return {
      gemini_flash: {
        id: "gemini_flash",
        name: "Gemini Flash (Primary)",
        model: selected.provider === "gemini_flash" ? selected.model : VERIFIED_GEMINI_MODELS[0],
        fallbackModels: ["gemini-helium", "gemini-4-hydrogen"],
        state: geminiConfigured ? "ONLINE" : "STANDBY",
        reason: geminiConfigured
          ? "Active — Gemini primary engine with automatic OpenRouter failover"
          : "GEMINI_API_KEY not detected in runtime environment",
        status: geminiConfigured ? "ONLINE" : "STANDBY (KEY NOT SET)",
        configured: geminiConfigured,
        latencyTarget: "460ms",
      },
      groq_lpu: {
        id: "groq_lpu",
        name: "Groq LPU",
        model: selected.provider === "groq_lpu" ? selected.model : GROQ_MODELS[0],
        models: [...GROQ_MODELS],
        state: groqConfigured ? "ONLINE" : "STANDBY",
        reason: groqConfigured
          ? "Active — GROQ_API_KEY configured on server"
          : "GROQ_API_KEY not detected; Groq selection falls back to OpenRouter/Gemini",
        status: groqConfigured ? "ONLINE" : "STANDBY (KEY NOT SET)",
        configured: groqConfigured,
        latencyTarget: "180ms",
      },
      openrouter: {
        id: "openrouter",
        name: "OpenRouter (Multi-Model + Failover)",
        model: selected.provider === "openrouter" ? selected.model : OPENROUTER_MODELS[0],
        models: [...OPENROUTER_MODELS],
        endpoint: OPENROUTER_API_URL,
        state: openRouterConfigured ? "ONLINE" : "STANDBY",
        reason: openRouterConfigured
          ? "Active — OPENROUTER_API_KEY configured on server"
          : "OPENROUTER_API_KEY not detected in runtime environment",
        status: openRouterConfigured ? "ONLINE" : "STANDBY (KEY NOT SET)",
        configured: openRouterConfigured,
        latencyTarget: "620ms",
      },
      openai: {
        id: "openai",
        name: "OpenAI API (Not Required)",
        model: VERIFIED_GEMINI_MODELS[0],
        state: "STANDBY",
        reason: "Not required — use Gemini, Groq, or OpenRouter",
        status: "NOT REQUIRED",
        configured: false,
        latencyTarget: "n/a",
      },
      claude_fable: {
        id: "claude_fable",
        name: "Claude Fable (Optional)",
        model: VERIFIED_GEMINI_MODELS[0],
        state: "STANDBY",
        reason: "Not required — use Gemini, Groq, or OpenRouter",
        status: "NOT REQUIRED",
        configured: false,
        latencyTarget: "n/a",
      },
      ollama_local: {
        id: "ollama_local",
        name: "Local Ollama (Optional)",
        model: "empire-neural-dialogue-v3",
        endpoint: process.env.OLLAMA_BASE_URL || process.env.OLLAMA_HOST || "",
        state: "STANDBY",
        reason: "Local microkernel fallback available",
        status: "STANDBY",
        configured: false,
        latencyTarget: "n/a",
      },
    };
  }

  /**
   * Executes inference with the selected engine and automatic fallback:
   * Gemini -> OpenRouter (on quota/rate-limit or unavailability)
   * Groq -> OpenRouter -> Gemini
   * OpenRouter -> Gemini
   */
  public async executeInference(req: ProviderInferenceRequest): Promise<ProviderInferenceResponse> {
    const startTime = Date.now();
    const errors: string[] = [];
    this.initGemini();

    const explicitProvider =
      req.preferredProvider === "gemini_flash" ||
      req.preferredProvider === "groq_lpu" ||
      req.preferredProvider === "openrouter"
        ? (req.preferredProvider as SelectableProviderId)
        : undefined;
    const requestedProvider = explicitProvider || this.selectedProvider;

    let requestedModel = typeof req.preferredModel === "string" ? req.preferredModel.trim() : "";
    if (requestedModel && !this.isModelAllowed(requestedProvider, requestedModel)) {
      requestedModel = "";
    }
    if (!requestedModel) {
      requestedModel =
        requestedProvider === this.selectedProvider &&
        (this.getModelsForProvider(requestedProvider) as readonly string[]).includes(this.selectedModel)
          ? this.selectedModel
          : this.getModelsForProvider(requestedProvider)[0];
    }

    const chain: SelectableProviderId[] =
      requestedProvider === "gemini_flash"
        ? ["gemini_flash", "openrouter"]
        : requestedProvider === "groq_lpu"
        ? ["groq_lpu", "openrouter", "gemini_flash"]
        : ["openrouter", "gemini_flash"];

    let quotaTriggered = false;
    let lastModel = requestedModel;

    for (let i = 0; i < chain.length; i++) {
      const provider = chain[i];
      const modelForProvider = provider === requestedProvider ? requestedModel : undefined;
      const attempt = await this.tryProvider(provider, req, startTime, modelForProvider);
      if (attempt.ok && attempt.response) {
        const response = attempt.response;
        if (i > 0) {
          response.fallbackOccurred = true;
        }
        return response;
      }
      lastModel = modelForProvider || this.getModelsForProvider(provider)[0];
      if (attempt.error) errors.push(attempt.error);
      if (attempt.quotaLimited) quotaTriggered = true;

      // Only Gemini quota/rate-limit failures are required to fail over to OpenRouter.
      // Other providers continue along their fallback chain.
      if (provider === "gemini_flash" && attempt.quotaLimited && chain.includes("openrouter")) {
        const openRouterIndex = chain.indexOf("openrouter");
        if (openRouterIndex > i + 1) {
          // Jump straight to OpenRouter on quota/rate-limit.
          chain.splice(i + 1, openRouterIndex - i - 1);
        }
      }
    }

    const quotaHint = quotaTriggered
      ? " Gemini quota/rate limit reached; OpenRouter failover was attempted."
      : "";
    return {
      providerUsed: requestedProvider,
      model: lastModel,
      text: `The AI service is temporarily unavailable.${quotaHint} Please try again shortly.`,
      tokensGenerated: 0,
      latencyMs: Date.now() - startTime,
      fallbackOccurred: true,
      confidence: 0,
      timestamp: new Date().toISOString(),
      available: false,
      error: errors.join(" | "),
    };
  }

  private async tryProvider(
    provider: SelectableProviderId,
    req: ProviderInferenceRequest,
    startTime: number,
    preferredModel?: string
  ): Promise<ProviderAttemptResult> {
    if (provider === "gemini_flash") {
      return this.tryGemini(req, startTime, preferredModel);
    }
    if (provider === "openrouter") {
      return this.tryOpenRouter(req, startTime, preferredModel);
    }
    return this.tryGroq(req, startTime, preferredModel);
  }

  private async tryGemini(
    req: ProviderInferenceRequest,
    startTime: number,
    preferredModel?: string
  ): Promise<ProviderAttemptResult> {
    if (!this.geminiClient) {
      return {
        ok: false,
        error: "gemini: GEMINI_API_KEY not configured in runtime environment",
      };
    }

    const models = this.orderModels(preferredModel, VERIFIED_GEMINI_MODELS);
    const errors: string[] = [];
    let quotaLimited = false;

    for (let i = 0; i < models.length; i++) {
      const model = models[i];
      const maxAttempts = model === "gemini-3.5-flash-lite" ? 2 : 1;
      const timeoutMs = model === "gemini-4-hydrogen" ? 28000 : 22000;

      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          const timeoutPromise = new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error(`Timeout for model ${model}`)), timeoutMs);
          });

          const generationConfig: Record<string, any> = {
            thinking_level: model === "gemini-4-hydrogen" ? "low" : "minimal",
          };
          if (model === "gemini-3.5-flash-lite" && req.temperature !== undefined) {
            generationConfig.temperature = req.temperature;
          }
          if (req.maxTokens) {
            generationConfig.max_output_tokens = req.maxTokens;
          }

          const interactionPromise = this.geminiClient.interactions.create({
            model,
            input: req.prompt,
            system_instruction: req.systemPrompt || DEFAULT_SYSTEM_PROMPT,
            generation_config: generationConfig,
            store: false,
          });

          const interaction = await Promise.race([interactionPromise, timeoutPromise]);
          const text = interaction?.output_text || "";
          if (text.trim()) {
            const tokens = Math.max(1, text.split(/\s+/).length);
            return {
              ok: true,
              response: {
                providerUsed: "gemini_flash",
                model,
                text: text.trim(),
                tokensGenerated: tokens,
                latencyMs: Date.now() - startTime,
                fallbackOccurred: i > 0 || model !== models[0],
                confidence: 0.98,
                timestamp: new Date().toISOString(),
                available: true,
              },
            };
          }
          errors.push(`gemini:${model}: empty response`);
          break;
        } catch (modelErr: any) {
          const msg = modelErr?.message || String(modelErr);
          errors.push(`gemini:${model}: ${msg}`);
          const isQuota = isQuotaOrRateLimitMessage(msg);
          if (isQuota) {
            quotaLimited = true;
            break;
          }
          const isTransient =
            msg.includes("503") || msg.includes("high demand") || msg.includes("UNAVAILABLE");
          if (isTransient && attempt < maxAttempts) {
            await new Promise((r) => setTimeout(r, 450));
            continue;
          }
          break;
        } finally {
          if (timer) clearTimeout(timer);
        }
      }

      if (quotaLimited) break;
    }

    return {
      ok: false,
      error: errors.join(" | ") || "gemini: unavailable",
      quotaLimited,
    };
  }

  private async tryOpenRouter(
    req: ProviderInferenceRequest,
    startTime: number,
    preferredModel?: string
  ): Promise<ProviderAttemptResult> {
    const key = this.getOpenRouterKey();
    if (!key) {
      return {
        ok: false,
        error: "openrouter: OPENROUTER_API_KEY not configured in runtime environment",
      };
    }

    const models = this.orderModels(preferredModel, OPENROUTER_MODELS);
    const errors: string[] = [];

    for (let i = 0; i < models.length; i++) {
      const model = models[i];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 25000);
      try {
        const messages: AIChatTurn[] = [];
        if (req.systemPrompt) {
          messages.push({ role: "system", content: req.systemPrompt });
        } else {
          messages.push({ role: "system", content: DEFAULT_SYSTEM_PROMPT });
        }
        messages.push({ role: "user", content: req.prompt });

        const body: Record<string, any> = {
          model,
          messages,
        };
        if (req.temperature !== undefined) body.temperature = req.temperature;
        if (req.maxTokens) body.max_tokens = req.maxTokens;

        const res = await fetch(OPENROUTER_API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${key}`,
            "HTTP-Referer": process.env.OPENROUTER_SITE_URL || "https://empire-os.local",
            "X-Title": "Empire OS",
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        const rawText = await res.text();
        let data: any = null;
        try {
          data = JSON.parse(rawText);
        } catch {
          data = null;
        }

        if (!res.ok) {
          const detail =
            (data && (data?.error?.message || data?.error)) ||
            rawText.slice(0, 180) ||
            `HTTP ${res.status}`;
          errors.push(`openrouter:${model}: HTTP ${res.status} ${String(detail)}`);
          continue;
        }

        const text = data?.choices?.[0]?.message?.content;
        if (typeof text !== "string" || !text.trim()) {
          errors.push(`openrouter:${model}: empty response`);
          continue;
        }

        const usageTokens = Number(data?.usage?.total_tokens);
        const tokens = Number.isFinite(usageTokens) && usageTokens > 0
          ? Math.round(usageTokens)
          : Math.max(1, text.trim().split(/\s+/).length);

        return {
          ok: true,
          response: {
            providerUsed: "openrouter",
            model: String(data?.model || model),
            text: text.trim(),
            tokensGenerated: tokens,
            latencyMs: Date.now() - startTime,
            fallbackOccurred: i > 0 || model !== models[0],
            confidence: 0.95,
            timestamp: new Date().toISOString(),
            available: true,
          },
        };
      } catch (err: any) {
        const msg = err?.name === "AbortError" ? `Timeout for model ${model}` : err?.message || String(err);
        errors.push(`openrouter:${model}: ${msg}`);
      } finally {
        clearTimeout(timer);
      }
    }

    const joined = errors.join(" | ");
    return {
      ok: false,
      error: joined || "openrouter: unavailable",
      quotaLimited: isQuotaOrRateLimitMessage(joined),
    };
  }

  private async tryGroq(
    req: ProviderInferenceRequest,
    startTime: number,
    preferredModel?: string
  ): Promise<ProviderAttemptResult> {
    const key = this.getGroqKey();
    if (!key) {
      return {
        ok: false,
        error: "groq: GROQ_API_KEY not configured in runtime environment",
      };
    }

    const models = this.orderModels(preferredModel, GROQ_MODELS);
    const errors: string[] = [];

    for (let i = 0; i < models.length; i++) {
      const model = models[i];
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 20000);
      try {
        const messages: AIChatTurn[] = [];
        messages.push({ role: "system", content: req.systemPrompt || DEFAULT_SYSTEM_PROMPT });
        messages.push({ role: "user", content: req.prompt });

        const body: Record<string, any> = { model, messages };
        if (req.temperature !== undefined) body.temperature = req.temperature;
        if (req.maxTokens) body.max_tokens = req.maxTokens;

        const res = await fetch(GROQ_API_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify(body),
          signal: controller.signal,
        });

        const rawText = await res.text();
        let data: any = null;
        try {
          data = JSON.parse(rawText);
        } catch {
          data = null;
        }

        if (!res.ok) {
          const detail =
            (data && (data?.error?.message || data?.error)) ||
            rawText.slice(0, 180) ||
            `HTTP ${res.status}`;
          errors.push(`groq:${model}: HTTP ${res.status} ${String(detail)}`);
          continue;
        }

        const text = data?.choices?.[0]?.message?.content;
        if (typeof text !== "string" || !text.trim()) {
          errors.push(`groq:${model}: empty response`);
          continue;
        }

        const usageTokens = Number(data?.usage?.total_tokens);
        const tokens = Number.isFinite(usageTokens) && usageTokens > 0
          ? Math.round(usageTokens)
          : Math.max(1, text.trim().split(/\s+/).length);

        return {
          ok: true,
          response: {
            providerUsed: "groq_lpu",
            model: String(data?.model || model),
            text: text.trim(),
            tokensGenerated: tokens,
            latencyMs: Date.now() - startTime,
            fallbackOccurred: i > 0 || model !== models[0],
            confidence: 0.96,
            timestamp: new Date().toISOString(),
            available: true,
          },
        };
      } catch (err: any) {
        const msg = err?.name === "AbortError" ? `Timeout for model ${model}` : err?.message || String(err);
        errors.push(`groq:${model}: ${msg}`);
      } finally {
        clearTimeout(timer);
      }
    }

    const joined = errors.join(" | ");
    return {
      ok: false,
      error: joined || "groq: unavailable",
      quotaLimited: isQuotaOrRateLimitMessage(joined),
    };
  }

  private orderModels(preferred: string | undefined, list: readonly string[]): string[] {
    const result: string[] = [];
    if (preferred && list.includes(preferred)) result.push(preferred);
    for (const model of list) {
      if (!result.includes(model)) result.push(model);
    }
    return result;
  }
}

export const aiProviderManager = AIProviderManager.getInstance();
