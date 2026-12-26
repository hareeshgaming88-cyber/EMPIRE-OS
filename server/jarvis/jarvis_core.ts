// File: server/jarvis/jarvis_core.ts

import { eventBusService, LogLevel } from "../event_bus_service";
import { ollamaRouter, OllamaRouteResponse } from "./ollama_router";
import { actionGate, JARVIS_SAFETY_POLICY_PROMPT } from "../../core/security/action_gate";
import { kmsDefenseService } from "../../core/kms_defense_service";
import { toolRegistry } from "../../core/tools";
import { aiProviderManager } from "../../core/ai_provider_manager";

export interface ConnectedModule {
  id: string;
  name: string;
  category: "game_engine" | "figma_bridge" | "app_builder" | "security" | "telemetry" | "self_install";
  status: "ONLINE" | "BUSY" | "STANDBY";
  lastPingMs: number;
  eventSubscriptions: string[];
}

export interface JarvisCommandIntent {
  rawCommand: string;
  targetModule: "game_engine" | "figma_bridge" | "app_builder" | "security" | "broadcast" | "self_install";
  action: string;
  parameters: Record<string, any>;
  aiRouting: "OLLAMA_LOCAL" | "GEMINI_CLOUD" | "HYBRID";
}

export interface JarvisCommandExecutionResult {
  executionId: string;
  timestamp: string;
  command: string;
  status: "EXECUTED" | "CONFIRMATION_REQUIRED" | "BLOCKED" | "FAILED";
  intent: JarvisCommandIntent;
  aiResponse: OllamaRouteResponse;
  capabilityResult?: any;
  confirmationDetails?: {
    requiredScope: string;
    riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    category: string;
    warningMessage: string;
  };
  eventBusAck: {
    eventId: string;
    success: boolean;
    routedTo: string[];
  };
  durationMs: number;
}

export class JarvisCore {
  private static instance: JarvisCore;
  private registeredModules: Map<string, ConnectedModule> = new Map();
  private executionHistory: JarvisCommandExecutionResult[] = [];

  private constructor() {
    this.initializeModules();
    this.listenToEventBus();
  }

  public static getInstance(): JarvisCore {
    if (!JarvisCore.instance) {
      JarvisCore.instance = new JarvisCore();
    }
    return JarvisCore.instance;
  }

  private initializeModules() {
    const defaultModules: ConnectedModule[] = [
      {
        id: "mod-game",
        name: "Game & Canvas Physics Engine",
        category: "game_engine",
        status: "ONLINE",
        lastPingMs: 14,
        eventSubscriptions: ["game.spawn_wave", "game.speed_boost", "game.collision_matrix", "game.reset"],
      },
      {
        id: "mod-figma",
        name: "Figma Bridge & Design Token Sync",
        category: "figma_bridge",
        status: "ONLINE",
        lastPingMs: 22,
        eventSubscriptions: ["figma.sync_tokens", "figma.export_layout", "figma.theme_palette"],
      },
      {
        id: "mod-builder",
        name: "In-OS App Builder & Mobile Simulator",
        category: "app_builder",
        status: "ONLINE",
        lastPingMs: 18,
        eventSubscriptions: ["app.hot_reload", "app.compile_dart", "app.switch_target", "app.deploy_apk"],
      },
      {
        id: "mod-security",
        name: "Zero-Trust Security Sandbox",
        category: "security",
        status: "ONLINE",
        lastPingMs: 9,
        eventSubscriptions: ["security.kms_rotate", "security.audit_ports", "security.isolate_process"],
      },
      {
        id: "mod-toolsmith",
        name: "Autonomous Self-Installer & Tool Smith",
        category: "self_install",
        status: "ONLINE",
        lastPingMs: 11,
        eventSubscriptions: ["system.install_package", "system.create_tool", "system.self_install_tool"],
      },
    ];

    for (const mod of defaultModules) {
      this.registeredModules.set(mod.id, mod);
    }
  }

  private listenToEventBus() {
    eventBusService.on("event", (evt) => {
      // Monitor inter-module traffic passing through the bus
      if (evt.type.startsWith("jarvis.") || evt.type.startsWith("game.") || evt.type.startsWith("figma.") || evt.type.startsWith("app.")) {
        eventBusService.emitLog({
          level: LogLevel.INFO,
          message: `[JARVIS BRIDGE] Inter-module event observed: ${evt.type} from ${evt.source_agent}`,
          tokens: 6,
          source_agent: "JARVIS_CORE",
        });
      }
    });
  }

  public getModules(): ConnectedModule[] {
    return Array.from(this.registeredModules.values());
  }

  public async processCommand(
    rawCommand: string,
    forcedRouting?: "OLLAMA_LOCAL" | "GEMINI_CLOUD" | "HYBRID",
    consentToken?: string
  ): Promise<JarvisCommandExecutionResult> {
    const startTime = Date.now();
    const executionId = `jarvis-exec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    // 1. Parse intent
    const intent = this.parseIntent(rawCommand, forcedRouting);

    // 2. Kernel Action Gate check BEFORE any event dispatch or execution
    const gate = actionGate.classifyUiCommand({
      target: intent.targetModule,
      action: intent.action,
      parameters: intent.parameters,
      rawText: rawCommand,
    });

    if (gate.status === "BLOCKED") {
      kmsDefenseService.appendAuditEntry({
        type: "violation",
        source: "JARVIS_ACTION_GATE",
        details: { executionId, rawCommand, intent, reason: gate.reason },
      });
      const blockedResult: JarvisCommandExecutionResult = {
        executionId,
        timestamp: new Date().toISOString(),
        command: rawCommand,
        status: "BLOCKED",
        intent,
        aiResponse: {
          success: false,
          model: "empire-action-gate-v2",
          source: "LOCAL_FALLBACK_ENGINE",
          output: `[KERNEL ACTION GATE // BLOCKED] ${gate.reason}`,
          tokensGenerated: 0,
          durationMs: Date.now() - startTime,
          workload: { queueLength: 0, cpuLoadPercent: 0, memoryAllocatedMb: 0 },
        },
        eventBusAck: { eventId: "blocked", success: false, routedTo: [] },
        durationMs: Date.now() - startTime,
      };
      this.executionHistory.unshift(blockedResult);
      if (this.executionHistory.length > 50) this.executionHistory.pop();
      return blockedResult;
    }

    if (gate.status === "CONFIRMATION_REQUIRED") {
      const token = typeof consentToken === "string" ? consentToken.trim() : "";
      const verified =
        token &&
        token !== "NONE" &&
        kmsDefenseService.verifyCapabilityToken(token, gate.requiredScope).valid;

      if (!verified) {
        const warningMessage = gate.warningMessage || gate.reason;
        kmsDefenseService.appendAuditEntry({
          type: "violation",
          source: "JARVIS_ACTION_GATE",
          details: {
            executionId,
            rawCommand,
            targetModule: intent.targetModule,
            action: intent.action,
            requiredScope: gate.requiredScope,
            reason: "AWAITING_EXPLICIT_UI_CONFIRMATION",
          },
        });
        const pendingResult: JarvisCommandExecutionResult = {
          executionId,
          timestamp: new Date().toISOString(),
          command: rawCommand,
          status: "CONFIRMATION_REQUIRED",
          intent,
          confirmationDetails: {
            requiredScope: gate.requiredScope,
            riskLevel: gate.riskLevel,
            category: gate.category,
            warningMessage,
          },
          aiResponse: {
            success: false,
            model: "empire-action-gate-v2",
            source: "LOCAL_FALLBACK_ENGINE",
            output: `[APPROVAL REQUIRED — ${gate.riskLevel}] ${warningMessage}\nScope: ${gate.requiredScope}\nNo action was executed. Confirm in the UI to proceed.`,
            tokensGenerated: 0,
            durationMs: Date.now() - startTime,
            workload: { queueLength: 0, cpuLoadPercent: 0, memoryAllocatedMb: 0 },
          },
          eventBusAck: { eventId: "awaiting-ui-confirmation", success: false, routedTo: [] },
          durationMs: Date.now() - startTime,
        };
        this.executionHistory.unshift(pendingResult);
        if (this.executionHistory.length > 50) this.executionHistory.pop();
        return pendingResult;
      }
    }

    // 3. Autonomous Self-Installing & Tool-Building intents execute through toolRegistry after gate approval
    if (intent.targetModule === "self_install") {
      const toolName =
        intent.action === "install_package"
          ? "install_package"
          : intent.action === "create_tool"
          ? "create_tool"
          : "self_install_tool";
      const toolParams = {
        ...intent.parameters,
        ...(consentToken ? { consentToken } : {}),
      };
      const toolResult = await toolRegistry.executeTool(toolName, toolParams, { consentToken });

      if (toolResult.status === "CONFIRMATION_REQUIRED") {
        const warningMessage = toolResult.confirmationDetails?.warningMessage || toolResult.summary;
        const pendingResult: JarvisCommandExecutionResult = {
          executionId,
          timestamp: new Date().toISOString(),
          command: rawCommand,
          status: "CONFIRMATION_REQUIRED",
          intent,
          confirmationDetails: {
            requiredScope: toolResult.confirmationDetails?.requiredScope || gate.requiredScope,
            riskLevel: (toolResult.confirmationDetails?.riskLevel as any) || gate.riskLevel,
            category: gate.category,
            warningMessage,
          },
          aiResponse: {
            success: false,
            model: "empire-action-gate-v2",
            source: "LOCAL_FALLBACK_ENGINE",
            output: `[APPROVAL REQUIRED — ${gate.riskLevel}] ${warningMessage}\nScope: ${gate.requiredScope}\nNo action was executed. Confirm in the UI to proceed.`,
            tokensGenerated: 0,
            durationMs: Date.now() - startTime,
            workload: { queueLength: 0, cpuLoadPercent: 0, memoryAllocatedMb: 0 },
          },
          eventBusAck: { eventId: "awaiting-ui-confirmation", success: false, routedTo: [] },
          durationMs: Date.now() - startTime,
        };
        this.executionHistory.unshift(pendingResult);
        if (this.executionHistory.length > 50) this.executionHistory.pop();
        return pendingResult;
      }

      const capabilityOk = toolResult.status === "SUCCESS";
      const aiResponse: OllamaRouteResponse = {
        success: capabilityOk,
        model: "empire-self-installer-v1",
        source: "LOCAL_FALLBACK_ENGINE",
        output: toolResult.summary,
        tokensGenerated: Math.max(8, toolResult.summary.split(/\s+/).length),
        durationMs: toolResult.durationMs,
        workload: { queueLength: 0, cpuLoadPercent: 0, memoryAllocatedMb: 0 },
      };
      const busAck = await eventBusService.publishEvent({
        id: `evt-jarvis-self-install-${Date.now()}`,
        type: `system.${intent.action}`,
        source_agent: "JARVIS_SELF_INSTALLER",
        payload: JSON.stringify({
          executionId,
          directive: intent.action,
          parameters: intent.parameters,
          tool: toolName,
          toolStatus: toolResult.status,
          summary: toolResult.summary,
          timestamp: new Date().toISOString(),
        }),
        metadata: {
          routed_by: "JARVIS_CORE",
          capability: toolName,
          action_gate_status: gate.status,
        },
      });
      const result: JarvisCommandExecutionResult = {
        executionId,
        timestamp: new Date().toISOString(),
        command: rawCommand,
        status: toolResult.status === "BLOCKED" ? "BLOCKED" : capabilityOk ? "EXECUTED" : "FAILED",
        intent,
        aiResponse,
        capabilityResult: toolResult,
        eventBusAck: {
          eventId: busAck.event_id,
          success: busAck.success,
          routedTo: ["Autonomous Self-Installer & Tool Smith"],
        },
        durationMs: Date.now() - startTime,
      };
      this.executionHistory.unshift(result);
      if (this.executionHistory.length > 50) this.executionHistory.pop();
      return result;
    }

    // 4. Route through the selected AI model (Gemini/Groq/OpenRouter) or local Ollama
    const jarvisSystemPrompt = `You are JARVIS Core in Empire OS.\n${JARVIS_SAFETY_POLICY_PROMPT}\n\nProcess this directive for the ${intent.targetModule} module: ${intent.action}. Return concise tactical instructions.`;
    let aiResponse: OllamaRouteResponse | null = null;
    if (forcedRouting === "GEMINI_CLOUD" || forcedRouting === "HYBRID") {
      try {
        const inference = await aiProviderManager.executeInference({
          prompt: rawCommand,
          systemPrompt: jarvisSystemPrompt,
          temperature: 0.2,
        });
        if (inference.available !== false && inference.text.trim()) {
          const source: OllamaRouteResponse["source"] =
            inference.providerUsed === "openrouter"
              ? "OPENROUTER"
              : inference.providerUsed === "groq_lpu"
              ? "GROQ_LPU"
              : "GEMINI_CLOUD";
          aiResponse = {
            success: true,
            model: inference.model,
            source,
            output: inference.text,
            tokensGenerated: inference.tokensGenerated,
            durationMs: inference.latencyMs,
            workload: {
              queueLength: 0,
              cpuLoadPercent: 18,
              memoryAllocatedMb: 512,
            },
          };
        }
      } catch (err) {
        console.warn("[JarvisCore] Selected AI provider failed, falling back to Ollama:", err);
      }
    }
    if (!aiResponse) {
      aiResponse = await ollamaRouter.routeWorkload({
        prompt: rawCommand,
        systemPrompt: jarvisSystemPrompt,
        temperature: 0.2,
      });
    }

    // 4. Dispatch to Inter-Module Event Bus
    const eventType = `${intent.targetModule}.${intent.action}`;
    const busAck = await eventBusService.publishEvent({
      id: `evt-jarvis-${Date.now()}`,
      type: eventType,
      source_agent: "JARVIS_CENTRAL_CORE",
      payload: JSON.stringify({
        executionId,
        directive: intent.action,
        parameters: intent.parameters,
        aiExplanation: aiResponse.output,
        timestamp: new Date().toISOString(),
      }),
      metadata: {
        routed_by: "JARVIS_CORE",
        ai_engine: aiResponse.source,
        action_gate_status: gate.status,
      },
    });

    // 5. Update module statuses
    const targetMod = Array.from(this.registeredModules.values()).find(m => m.category === intent.targetModule);
    const routedTo = targetMod ? [targetMod.name] : ["All Subsystems (Broadcast)"];

    const result: JarvisCommandExecutionResult = {
      executionId,
      timestamp: new Date().toISOString(),
      command: rawCommand,
      status: "EXECUTED",
      intent,
      aiResponse,
      eventBusAck: {
        eventId: busAck.event_id,
        success: busAck.success,
        routedTo,
      },
      durationMs: Date.now() - startTime,
    };

    this.executionHistory.unshift(result);
    if (this.executionHistory.length > 50) {
      this.executionHistory.pop();
    }

    return result;
  }

  private parseIntent(command: string, forcedRouting?: "OLLAMA_LOCAL" | "GEMINI_CLOUD" | "HYBRID"): JarvisCommandIntent {
    const lower = command.toLowerCase();
    const routing = forcedRouting || "OLLAMA_LOCAL";

    // Autonomous self-install / tool-building detection (package install, new React tool component, or both)
    const genericInstallNames = new Set([
      "package", "library", "module", "dependency", "the", "a", "an", "and", "for", "tool", "component", "widget", "new", "with", "it",
    ]);
    const packageMatch =
      /\b(?:npm|pip3?|python\s+-m\s+pip)\s+install\s+([@a-z0-9][\w./@-]*)/i.exec(lower) ||
      /\binstall\s+(?:the\s+|a\s+|an\s+)?(?:npm\s+|pip\s+|python\s+)?(?:package|library|module|dependency)\s+([@a-z0-9][\w./@-]*)/i.exec(lower) ||
      /\binstall\s+([@a-z0-9][\w./@-]*)/i.exec(lower);
    const packageName =
      packageMatch && !genericInstallNames.has(packageMatch[1].toLowerCase()) ? packageMatch[1] : undefined;
    const wantsInstall =
      Boolean(packageName) ||
      /\b(?:npm|pip3?)\s+install\b/i.test(lower) ||
      /\binstall\s+(?:the\s+|a\s+|an\s+)?(?:package|library|module|dependency)\b/i.test(lower);
    const wantsToolBuild =
      /\b(?:create|build|make|generate|forge|add)\b.{0,30}\b(?:tool|component|widget)\b/i.test(lower) ||
      /\b(?:new|another)\s+(?:tool|component|widget)\b/i.test(lower) ||
      /\b(?:tool|component|widget)\s+(?:called|named)\b/i.test(lower);

    if (wantsInstall || wantsToolBuild) {
      const manager = /\b(?:pip3?|python)\b/i.test(lower) ? "pip" : "npm";
      const namedMatch =
        /\b(?:tool|component|widget)\s+(?:called|named)\s+["']?([a-zA-Z][a-zA-Z0-9 _-]{1,40})["']?/i.exec(command) ||
        /\b(?:called|named)\s+["']?([a-zA-Z][a-zA-Z0-9 _-]{1,40})["']?\s+(?:tool|component|widget)/i.exec(command);
      let toolName = namedMatch ? namedMatch[1].trim() : "";
      if (!toolName && packageName) {
        const base = packageName
          .replace(/^@[^/]+\//, "")
          .replace(/@.*$/, "")
          .replace(/[^a-zA-Z0-9]+/g, " ")
          .trim();
        if (base) toolName = `${base} tool`;
      }
      if (!toolName && wantsToolBuild) toolName = "custom tool";

      const action = wantsInstall && wantsToolBuild ? "self_install_tool" : wantsInstall ? "install_package" : "create_tool";
      return {
        rawCommand: command,
        targetModule: "self_install",
        action,
        parameters: {
          requirement: command,
          ...(packageName ? { packageName } : {}),
          manager,
          ...(toolName ? { name: toolName, toolName } : {}),
          description: `Built from user request: ${command}`,
        },
        aiRouting: routing,
      };
    }

    if (lower.includes("security") || lower.includes("kms") || lower.includes("audit") || lower.includes("shield") || lower.includes("firewall") || lower.includes("isolate")) {
      return {
        rawCommand: command,
        targetModule: "security",
        action: lower.includes("isolate") ? "isolate_process" : "kms_rotate",
        parameters: { ring: 0, zeroTrustToken: "VALID" },
        aiRouting: routing,
      };
    }

    if (lower.includes("game") || lower.includes("laser") || lower.includes("score") || lower.includes("physics")) {
      return {
        rawCommand: command,
        targetModule: "game_engine",
        action: lower.includes("speed") ? "speed_boost" : lower.includes("reset") ? "reset" : "spawn_wave",
        parameters: { speedMultiplier: 1.5, enemyCount: 12 },
        aiRouting: routing,
      };
    }

    if (lower.includes("figma") || lower.includes("design") || lower.includes("design token") || lower.includes("color") || lower.includes("palette")) {
      return {
        rawCommand: command,
        targetModule: "figma_bridge",
        action: lower.includes("theme") ? "theme_palette" : "sync_tokens",
        parameters: { primaryCyan: "#00E5FF", accentPink: "#FF0055", typography: "Orbitron" },
        aiRouting: routing,
      };
    }

    if (lower.includes("app") || lower.includes("flutter") || lower.includes("reload") || lower.includes("mobile") || lower.includes("builder")) {
      return {
        rawCommand: command,
        targetModule: "app_builder",
        action: lower.includes("dart") ? "compile_dart" : "hot_reload",
        parameters: { targetBezel: "CyberPhone Pro", hotReloadLatencyMs: 24 },
        aiRouting: routing,
      };
    }

    return {
      rawCommand: command,
      targetModule: "broadcast",
      action: "system_broadcast",
      parameters: { message: command },
      aiRouting: routing,
    };
  }

  public getHistory(): JarvisCommandExecutionResult[] {
    return this.executionHistory;
  }
}

export const jarvisCore = JarvisCore.getInstance();
