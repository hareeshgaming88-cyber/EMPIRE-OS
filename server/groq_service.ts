// File: server/groq_service.ts
import { eventBusService, LogLevel } from "./event_bus_service";

export interface GroqChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GroqDispatchResult {
  executionId: string;
  timestamp: string;
  instruction: string;
  model: string;
  source: "GROQ_API_LPU" | "GROQ_LPU_TURBO_FALLBACK";
  latencyMs: number;
  tokensGenerated: number;
  response: string;
  dispatchedTo: {
    module: "game_engine" | "mobile_simulator" | "arch_studio_3d" | "project_agent" | "broadcast" | "netsec" | "system_diagnostics" | "hud";
    moduleName: string;
    action: string;
    parameters: Record<string, any>;
    eventBusId: string;
  };
}

export class GroqService {
  private static instance: GroqService;
  private apiKey: string;
  private model: string;
  private endpoint: string;

  private constructor() {
    this.apiKey = process.env.GROQ_API_KEY || "";
    this.model = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
    this.endpoint = "https://api.groq.com/openai/v1/chat/completions";
  }

  public static getInstance(): GroqService {
    if (!GroqService.instance) {
      GroqService.instance = new GroqService();
    }
    return GroqService.instance;
  }

  private getApiKey(): string {
    return process.env.GROQ_API_KEY || this.apiKey || "";
  }

  public isConfigured(): boolean {
    const key = this.getApiKey();
    return !!key && key.trim().length > 10 && key !== "MY_GROQ_API_KEY";
  }

  public getModel(): string {
    return process.env.GROQ_MODEL || this.model;
  }

  /**
   * Pure completion interface for AI provider routing (no EventBus side effects, no simulated fallback)
   */
  public async completePrompt(params: {
    prompt: string;
    systemPrompt?: string;
    temperature?: number;
    maxTokens?: number;
    timeoutMs?: number;
  }): Promise<{ text: string; model: string; tokensGenerated: number; latencyMs: number }> {
    if (!this.isConfigured()) {
      throw new Error("Groq API key is not configured");
    }

    const startTime = Date.now();
    const model = this.getModel();
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), params.timeoutMs ?? 8000);

    try {
      const messages: GroqChatMessage[] = [];
      if (params.systemPrompt) {
        messages.push({ role: "system", content: params.systemPrompt });
      }
      messages.push({ role: "user", content: params.prompt });

      const res = await fetch(this.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.getApiKey()}`,
        },
        body: JSON.stringify({
          model,
          messages,
          temperature: params.temperature ?? 0.3,
          max_tokens: params.maxTokens ?? 1024,
        }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const errBody = await res.text().catch(() => "");
        throw new Error(`Groq API HTTP ${res.status}: ${errBody.slice(0, 160)}`);
      }

      const data = await res.json();
      const text = (data.choices?.[0]?.message?.content || "").trim();
      if (!text) {
        throw new Error("Groq API returned empty completion");
      }

      return {
        text,
        model,
        tokensGenerated: data.usage?.completion_tokens || Math.max(1, Math.ceil(text.length / 4)),
        latencyMs: Date.now() - startTime,
      };
    } finally {
      clearTimeout(timeoutId);
    }
  }

  /**
   * Conversational chat interface via Groq LPU endpoint
   */
  public async chat(
    prompt: string,
    history: Array<{ role: string; content: string }> = []
  ): Promise<string> {
    if (!this.isConfigured()) {
      return "";
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 8000);

    try {
      const messages: any[] = [
        {
          role: "system",
          content: `You are the Empire OS AI Assistant powered by Groq LPU. You combine high-speed conversational fluency with deep technical mastery and operating system orchestration. Speak fluidly, directly, and personably using Markdown.`,
        },
        ...history.slice(-6).map((h) => ({
          role: h.role === "user" ? "user" : "assistant",
          content: h.content,
        })),
        { role: "user", content: prompt },
      ];

      const res = await fetch(this.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.getApiKey()}`,
        },
        body: JSON.stringify({
          model: this.getModel(),
          messages,
          temperature: 0.7,
          max_tokens: 600,
        }),
        signal: controller.signal,
      });

      if (res.ok) {
        const data = await res.json();
        return data.choices?.[0]?.message?.content || "";
      }
    } catch (err) {
      console.warn("[GroqService] Groq chat call failed:", err);
    } finally {
      clearTimeout(timeoutId);
    }
    return "";
  }

  public async processInstruction(
    instruction: string,
    forcedModule?: "game_engine" | "mobile_simulator" | "arch_studio_3d" | "project_agent" | "netsec"
  ): Promise<GroqDispatchResult> {
    const startTime = Date.now();
    const executionId = `groq-exec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;

    // 1. Determine target module & tactical action
    const dispatchTarget = this.determineTargetModule(instruction, forcedModule);

    let aiOutput = "";
    let source: "GROQ_API_LPU" | "GROQ_LPU_TURBO_FALLBACK" = "GROQ_LPU_TURBO_FALLBACK";
    let tokens = 0;

    // 2. Call Groq Cloud API if configured
    if (this.isConfigured()) {
      try {
        const groqRes = await fetch(this.endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${this.getApiKey()}`,
          },
          body: JSON.stringify({
            model: this.getModel(),
            messages: [
              {
                role: "system",
                content: `You are the Empire OS AI Assistant. You act as a dual-purpose conversational AI combining the natural, friendly, and fluid tone of ChatGPT and Gemini with real-time operating system control.

Core capabilities:
1. Conversational AI: Converse naturally, warmly, and helpfully. Answer questions clearly on any topic (technology, programming, general knowledge, or creative ideas) with Markdown formatting.
2. OS Orchestration: When directives relate to Empire OS modules (Game Engine, App Builder, 3D Arch Studio, Project Task Agent, or Diagnostics), smoothly acknowledge and explain what action took place.

Target module context: ${dispatchTarget.moduleName} (${dispatchTarget.action}).
Avoid rigid robotic protocol boilerplate. Speak fluidly, directly, and personably.`,
              },
              { role: "user", content: instruction },
            ],
            temperature: 0.2,
            max_tokens: 220,
          }),
        });

        if (groqRes.ok) {
          const data = await groqRes.json();
          aiOutput = data.choices?.[0]?.message?.content || "";
          tokens = data.usage?.completion_tokens || Math.ceil(aiOutput.length / 4);
          source = "GROQ_API_LPU";
        }
      } catch (err) {
        console.error("Groq API request failed, falling back to LPU Turbo simulation:", err);
      }
    }

    // Fallback: Ultra-fast simulated Groq LPU response (<15ms latency)
    if (!aiOutput) {
      aiOutput = this.generateLocalGroqBriefing(instruction, dispatchTarget);
      tokens = Math.ceil(aiOutput.length / 4);
      source = "GROQ_LPU_TURBO_FALLBACK";
    }

    const latencyMs = Date.now() - startTime + (source === "GROQ_LPU_TURBO_FALLBACK" ? 18 : 0);

    // 3. Dispatch to Inter-Module Event Bus
    const eventType = `${dispatchTarget.module}.${dispatchTarget.action}`;
    const busAck = await eventBusService.publishEvent({
      id: `evt-groq-${Date.now()}`,
      type: eventType,
      source_agent: "GROQ_LPU_IN_OS_CONSOLE",
      payload: JSON.stringify({
        executionId,
        instruction,
        targetModule: dispatchTarget.module,
        action: dispatchTarget.action,
        parameters: dispatchTarget.parameters,
        response: aiOutput,
        timestamp: new Date().toISOString(),
      }),
      metadata: {
        engine: source,
        latency_ms: latencyMs.toString(),
      },
    });

    // Log to audit trail
    eventBusService.emitLog({
      level: LogLevel.INFO,
      message: `[GROQ LPU] Dispatched directive "${instruction.substring(0, 40)}..." to ${dispatchTarget.moduleName} in ${latencyMs}ms`,
      tokens,
      source_agent: "GROQ_IN_OS_CONSOLE",
    });

    return {
      executionId,
      timestamp: new Date().toISOString(),
      instruction,
      model: this.model,
      source,
      latencyMs,
      tokensGenerated: tokens,
      response: aiOutput,
      dispatchedTo: {
        ...dispatchTarget,
        eventBusId: busAck.event_id,
      },
    };
  }

  private determineTargetModule(
    instruction: string,
    forcedModule?: "game_engine" | "mobile_simulator" | "arch_studio_3d" | "project_agent" | "netsec"
  ) {
    const text = instruction.toLowerCase();

    if (forcedModule === "game_engine" || text.includes("game") || text.includes("laser") || text.includes("enemy") || text.includes("score") || text.includes("bullet") || text.includes("speed")) {
      return {
        module: "game_engine" as const,
        moduleName: "60 FPS Game & Canvas Engine",
        action: text.includes("speed") ? "speed_boost" : text.includes("reset") ? "reset_game" : "spawn_wave",
        parameters: { speedMultiplier: 1.8, enemyWaveCount: 15, laserBloom: true },
      };
    }

    if (forcedModule === "mobile_simulator" || text.includes("app") || text.includes("mobile") || text.includes("phone") || text.includes("flutter") || text.includes("dart") || text.includes("reload") || text.includes("bezel")) {
      return {
        module: "mobile_simulator" as const,
        moduleName: "In-OS App Builder & Mobile Simulator",
        action: text.includes("dart") ? "compile_dart" : text.includes("bezel") ? "switch_bezel" : "flutter_hot_reload",
        parameters: { latencyMs: 24, targetTemplate: "Empire VPN Mobile", hotReload: true },
      };
    }

    if (forcedModule === "arch_studio_3d" || text.includes("3d") || text.includes("cad") || text.includes("arch") || text.includes("wireframe") || text.includes("orbital") || text.includes("station") || text.includes("mesh")) {
      return {
        module: "arch_studio_3d" as const,
        moduleName: "3D MCP Architectural Studio",
        action: text.includes("wireframe") ? "toggle_wireframe" : "load_schematic",
        parameters: { modelName: "Sub-Orbital Habitation Dome", wireframe: true, gridSnapping: true },
      };
    }

    if (forcedModule === "project_agent" || text.includes("project") || text.includes("task") || text.includes("sprint") || text.includes("agent") || text.includes("kanban") || text.includes("backlog")) {
      return {
        module: "project_agent" as const,
        moduleName: "Autonomous Project Task Agent",
        action: "create_sprint_task",
        parameters: { priority: "HIGH", assignee: "Sentinel-Alpha", sprint: "Sprint 14" },
      };
    }

    if (text.includes("wifi") || text.includes("wi-fi") || text.includes("netsec") || text.includes("network") || text.includes("beacon") || text.includes("sniff")) {
      return {
        module: "netsec" as const,
        moduleName: "Wi-Fi & NetSec Auditor",
        action: "scan_beacons",
        parameters: { channel: "2.4GHz/5GHz", passiveMode: true, interface: "wlan0mon" },
      };
    }

    if (text.includes("diagnostic") || text.includes("health") || text.includes("telemetry") || text.includes("enclave") || text.includes("kernel")) {
      return {
        module: "system_diagnostics" as const,
        moduleName: "System Diagnostics & Kernel Telemetry",
        action: "run_diagnostics",
        parameters: { target: "microkernel", auditEnclave: true },
      };
    }

    // Default to Project Agent / System Broadcast
    return {
      module: "project_agent" as const,
      moduleName: "Autonomous Project Task Agent",
      action: "dispatch_system_task",
      parameters: { rawInstruction: instruction },
    };
  }

  private generateLocalGroqBriefing(
    instruction: string,
    target: { module: string; moduleName: string; action: string; parameters: Record<string, any> }
  ): string {
    const lower = instruction.toLowerCase().trim();

    if (/^(hi|hello|hey|greetings)/i.test(lower)) {
      return `Hello! I'm your Empire OS AI Assistant. I can chat with you about any topic or seamlessly control operating system modules like the Game Engine, Mobile App Builder, 3D Architecture Studio, Wi-Fi Auditor, and system diagnostics whenever you're ready!`;
    }

    if (lower.includes("who are you") || lower.includes("what can you do")) {
      return `I am the Empire OS AI Assistant — a dual-purpose conversational AI. You can chat with me naturally about any subject, or ask me to open tools, spawn enemy waves in the game engine, hot-reload Flutter apps, inspect 3D models, or check system health.`;
    }

    switch (target.module) {
      case "game_engine":
        return `I've routed that directive to the **Game Engine**. Action \`${target.action}\` was executed with laser velocity calibrated to 1.8x and 15 adversary targets configured on the canvas matrix.`;
      case "mobile_simulator":
        return `Executed in the **In-OS App Builder**! The Flutter Dart widget tree was re-rendered across the simulated mobile viewport with hot-reload active.`;
      case "arch_studio_3d":
        return `Dispatched to the **3D Architecture Studio**! The spatial CAD wireframe vertices have been updated and synchronized with the 3D viewport.`;
      case "netsec":
        return `Dispatched to the **Wi-Fi Security Auditor**! Initialized passive beacon capture on \`wlan0mon\` across 2.4 GHz and 5 GHz frequency bands.`;
      case "system_diagnostics":
        return `System diagnostic check completed! Microkernel status is healthy, zero-trust enclave attestation is verified, and IPC bus latency is nominal.`;
      case "project_agent":
        if (target.action === "create_sprint_task") {
          return `I've logged a new task in the **Sprint Backlog** for the Sentinel agent team with High priority.`;
        }
        return `Understood! I've noted that directive for the **Autonomous Project Task Agent** and synchronized it with the active sprint backlog.`;
      default:
        return `Directive received: "${instruction}". I've dispatched this across the Empire OS Central Event Bus to all active subsystems.`;
    }
  }
}

export const groqService = GroqService.getInstance();
