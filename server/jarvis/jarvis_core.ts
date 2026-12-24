// File: server/jarvis/jarvis_core.ts

import { eventBusService, LogLevel } from "../event_bus_service";
import { ollamaRouter, OllamaRouteResponse } from "./ollama_router";
import { actionGate, JARVIS_SAFETY_POLICY_PROMPT } from "../../core/security/action_gate";
import { kmsDefenseService } from "../../core/kms_defense_service";

export interface ConnectedModule {
  id: string;
  name: string;
  category: "game_engine" | "figma_bridge" | "app_builder" | "security" | "telemetry";
  status: "ONLINE" | "BUSY" | "STANDBY";
  lastPingMs: number;
  eventSubscriptions: string[];
}

export interface JarvisCommandIntent {
  rawCommand: string;
  targetModule: "game_engine" | "figma_bridge" | "app_builder" | "security" | "broadcast";
  action: string;
  parameters: Record<string, any>;
  aiRouting: "OLLAMA_LOCAL" | "GEMINI_CLOUD" | "HYBRID";
}

export interface JarvisCommandExecutionResult {
  executionId: string;
  timestamp: string;
  command: string;
  status: "EXECUTED" | "CONFIRMATION_REQUIRED" | "BLOCKED";
  intent: JarvisCommandIntent;
  aiResponse: OllamaRouteResponse;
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

    // 3. Route via Local AI (Ollama) with strict safety policy prompt
    const aiResponse = await ollamaRouter.routeWorkload({
      prompt: rawCommand,
      systemPrompt: `You are JARVIS Core in Empire OS.\n${JARVIS_SAFETY_POLICY_PROMPT}\n\nProcess this directive for the ${intent.targetModule} module: ${intent.action}. Return concise tactical instructions.`,
      temperature: 0.2,
    });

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
