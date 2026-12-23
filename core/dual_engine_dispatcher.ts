// File: core/dual_engine_dispatcher.ts
/**
 * Master Quantix Blueprint - Core Module: Dual-Engine Dispatcher
 * 
 * Manages dual-engine routing between:
 * 1. Claude Fable Engine (High-tier cognitive reasoning, security evaluations, architectural planning)
 * 2. Ollama Local Engine (Offline low-latency microkernel inference, on-device telemetry analysis)
 * 
 * Fully autonomous with zero external cloud dependencies required.
 */

import { claudeFableAdapter, ClaudeFableReasoningResponse } from "../engine/claude_fable_adapter";
import { ollamaRouter, OllamaRouteResponse } from "../server/jarvis/ollama_router";
import { eventBusService, LogLevel } from "../server/event_bus_service";

export type DispatcherEngineChoice = "auto" | "claude_fable" | "ollama_local";

export interface DualEngineDispatchRequest {
  prompt: string;
  context?: string;
  preferredEngine?: DispatcherEngineChoice;
  systemState?: Record<string, any>;
  temperature?: number;
  maxTokens?: number;
}

export interface DualEngineDispatchResponse {
  engineSelected: "CLAUDE_FABLE" | "OLLAMA_LOCAL";
  source: string;
  output: string;
  structuredPlan?: any;
  confidence: number;
  latencyMs: number;
  tokensGenerated: number;
  telemetry: {
    claudeConfigured: boolean;
    ollamaReachable: boolean;
    queueDepth: number;
  };
}

export class DualEngineDispatcher {
  private static instance: DualEngineDispatcher;

  private constructor() {}

  public static getInstance(): DualEngineDispatcher {
    if (!DualEngineDispatcher.instance) {
      DualEngineDispatcher.instance = new DualEngineDispatcher();
    }
    return DualEngineDispatcher.instance;
  }

  public async getEngineTelemetry() {
    const fableConfig = claudeFableAdapter.getConfig();
    const ollamaHealth = await ollamaRouter.checkHealth();

    return {
      claudeFable: {
        configured: fableConfig.configured,
        endpoint: fableConfig.endpoint,
        model: fableConfig.model,
        status: fableConfig.configured ? "ONLINE (API READY)" : "ONLINE (MOCK FALLBACK ACTIVE)",
      },
      ollamaLocal: {
        reachable: ollamaHealth.reachable,
        endpoint: ollamaHealth.endpoint,
        model: ollamaHealth.defaultModel,
        status: ollamaHealth.reachable ? "ONLINE (DAEMON CONNECTED)" : "STANDBY (LOCAL EMULATOR)",
      },
      activePolicy: "Quantix Master Routing: High-Reasoning -> Claude Fable; Local/Edge -> Ollama",
    };
  }

  public async dispatch(request: DualEngineDispatchRequest): Promise<DualEngineDispatchResponse> {
    const startTime = Date.now();
    const choice = request.preferredEngine || "auto";

    // Decision Logic:
    // If user requests Ollama specifically OR intent is local telemetry/speed: choose Ollama
    // Otherwise, default to Claude Fable Engine for superior cognitive and security reasoning
    const shouldUseOllama = 
      choice === "ollama_local" || 
      (choice === "auto" && (request.prompt.toLowerCase().includes("local") || request.prompt.toLowerCase().includes("offline")));

    if (shouldUseOllama) {
      const ollamaRes: OllamaRouteResponse = await ollamaRouter.routeWorkload({
        prompt: request.prompt,
        systemPrompt: request.context || "Quantix Dual-Engine Local Runner",
        temperature: request.temperature,
        maxTokens: request.maxTokens,
      });

      return {
        engineSelected: "OLLAMA_LOCAL",
        source: ollamaRes.source,
        output: ollamaRes.output,
        confidence: 0.94,
        latencyMs: ollamaRes.durationMs,
        tokensGenerated: ollamaRes.tokensGenerated,
        telemetry: {
          claudeConfigured: claudeFableAdapter.isConfigured(),
          ollamaReachable: ollamaRes.source === "OLLAMA_LOCAL",
          queueDepth: ollamaRes.workload.queueLength,
        },
      };
    }

    // Default: Claude Fable Engine
    const fableRes: ClaudeFableReasoningResponse = await claudeFableAdapter.executeReasoning({
      prompt: request.prompt,
      systemContext: request.context,
      systemState: request.systemState,
      temperature: request.temperature,
      maxTokens: request.maxTokens,
    });

    const latencyMs = Date.now() - startTime;

    // Log to Event Bus
    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[Dual-Engine Dispatcher] Dispatched to ${fableRes.source} (${latencyMs}ms)`,
      tokens: fableRes.tokensUsed,
      source_agent: "DUAL_ENGINE_DISPATCHER",
    });

    return {
      engineSelected: "CLAUDE_FABLE",
      source: fableRes.source,
      output: fableRes.thoughtProcess + (fableRes.rawOutput ? `\n\n${fableRes.rawOutput}` : ""),
      structuredPlan: fableRes.strategicPlan,
      confidence: fableRes.confidenceScore,
      latencyMs,
      tokensGenerated: fableRes.tokensUsed,
      telemetry: {
        claudeConfigured: claudeFableAdapter.isConfigured(),
        ollamaReachable: false,
        queueDepth: 0,
      },
    };
  }
}

export const dualEngineDispatcher = DualEngineDispatcher.getInstance();
