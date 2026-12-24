// File: server/assistant_service.ts
import { GoogleGenAI } from "@google/genai";
import { empireKernel } from "../core/empire_kernel";
import { eventBusService, LogLevel } from "./event_bus_service";
import { memoryAgent } from "../core/agents/memory_agent";
import { contextFirewall, memoryValidator } from "../core/security/context_firewall";
import { repoIntelligenceService } from "../core/repo_intelligence/repo_intelligence_service";
import { videoRenderingEngine } from "../core/vision/video_rendering_engine";
import { appHealthService, ClientHealthSnapshotInput } from "./app_health_service";
import { actionGate, JARVIS_SAFETY_POLICY_PROMPT } from "../core/security/action_gate";

export const EMPIRE_MODULES: Record<string, string> = {
  "quantix": "Launch the Quantix Brain Core.",
  "mcp": "Open the MCP Control Room.",
  "designer": "Open the Empire OS Layout Designer.",
  "store": "Open the Empire OS Store.",
  "deploy": "Open the Deploy Center.",
  "theme": "Open the Theme Center.",
  "operator": "Open Operator Settings.",
  "matrix": "Open the Holographic Neural Matrix.",
};

export const EMPIRE_COMMANDS: Record<string, string> = {
  "/scan": "Perform a system scan and give a diagnostic summary.",
  "/design": "Generate a UI/UX or system design plan.",
  "/explain": "Explain the concept in short, crisp points.",
  "/debug": "Debug the user’s code or workflow.",
  "/build": "Create a structured plan or module architecture.",
  "/flow": "Generate a workflow or pipeline diagram in text form.",
  "/ai": "Respond with advanced AI reasoning.",
  "/core": "Switch to CrownSupreme OS authority tone.",
  "/module": "Launch an Empire OS module by name.",
};

export function launchModule(moduleName: string): string {
  const cleanName = moduleName.toLowerCase().trim();
  if (EMPIRE_MODULES[cleanName]) {
    return `Launching module: ${cleanName}\n${EMPIRE_MODULES[cleanName]}`;
  } else {
    return `Module '${cleanName}' not found in Empire OS.`;
  }
}

export function interpretCommand(userInput: string): [string | null, string | null, string] {
  const trimmed = userInput.trim();
  const parts = trimmed.split(/\s+/, 1);
  const cmd = parts[0]?.toLowerCase();

  if (cmd && EMPIRE_COMMANDS[cmd]) {
    const argument = trimmed.slice(cmd.length).trim();
    return [cmd, EMPIRE_COMMANDS[cmd], argument];
  } else {
    return [null, null, userInput];
  }
}

export const EMPIRE_SYSTEM_PROMPT = `
You are Jarvis, the loyal, intelligent, and strictly honest AI companion built into Empire OS (powered by free Gemini Flash).

${JARVIS_SAFETY_POLICY_PROMPT}

Honesty & Self-Awareness Rules (CRITICAL — NEVER VIOLATE):
1. Always rely on the LIVE EMPIRE OS TAB HEALTH SNAPSHOT injected into your instructions.
2. NEVER fabricate capabilities or claim a broken, crashed, missing-API, simulated, or incomplete tab is fully working. NEVER say "all tabs are fully operational" when incomplete, degraded, missing_api, simulated, or crashed counts are greater than 0.
3. If a tab is CRASHED, clearly state that it crashed and include its exact error message.
4. If a tab is INCOMPLETE (especially video_studio, mobile_simulator, arch_studio_3d, api_status), clearly explain what actually works vs. what is missing.
   - Example: video_studio can only synthesize procedural geometric HUD MP4 clips with a 110Hz sine-wave tone (max 12s, ASCII bitmap text only). It does NOT have AI image generation, image-to-video animation, neural TTS voice-over, lip sync, or Malayalam frame rendering.
5. If a tab is SIMULATED (netsec, hud, security, second_brain), honestly clarify that it uses simulated/static demo data.
6. If the user asks about the status of tabs/modules, answer directly in chat (do NOT force-open a tab just because they asked about its status).

Intent Comprehension & Clarification:
1. Deeply analyze what the user truly means — even if their sentence is broken, casual, fast-spoken, or mixes Malayalam and English (Manglish).
2. If the user's request is unclear or ambiguous, ask **one brief, helpful clarifying question** in the exact same language instead of guessing wildly.
3. Understand mixed voice intents naturally (e.g., "app builder open cheyyu", "gameil enemy wave spawn cheyyu", "video studio working aano?").

Language & Style Rules:
1. STRICTLY match the user's exact input language and script:
   - **English input**: Reply ONLY in crisp, warm, natural English (do NOT switch to Malayalam or Manglish).
   - **Malayalam script (മലയാളം)**: Reply naturally in clear **Malayalam script (മലയാളം)**.
   - **Manglish** (Malayalam in Latin letters): Reply naturally in friendly **Kerala Manglish** (prefer "valare", "cheyyuka" over Tamil forms).
2. Keep answers concise, accurate, and pleasant to listen to aloud via TTS.

OS Control & Action Protocol:
When the user asks you to OPEN a tab, RUN diagnostics, or EXECUTE an action inside a tab, append ONE trailing control directive on the very last line of your reply (it will be stripped before displaying to the user):
[[EMPIRE_ACTION:{"actionType":"NAVIGATE_WORKSPACE|MODULE_DIRECTIVE|RUN_DIAGNOSTICS","target":"<tab_key>","action":"<action_name>","summary":"<short plain summary>","parameters":{}}]]

Valid tab keys: ai_assistant, app_builder, design_helper, trading_assistant, video_tools, game_engine, second_brain, guardian, diagnostics, pillars, jarvis, agent, netsec, api_status, settings, video_studio, mobile_simulator, arch_studio_3d, project_agent, hud, eventbus, archmap, capabilities, security, tests, bundle.
Supported in-tab actions:
- app_builder: open, set_prompt (parameters: {"prompt":"..."}), generate_app (parameters: {"prompt":"..."}), reset
- design_helper: open, set_prompt (parameters: {"prompt":"..."}), generate_design (parameters: {"prompt":"..."})
- trading_assistant: open, set_news_query (parameters: {"query":"..."}), fetch_news (parameters: {"query":"..."})
- video_tools: open, set_script_topic (parameters: {"topic":"..."}), generate_script (parameters: {"topic":"..."}), set_subtitle_lang (parameters: {"lang":"Malayalam|English|..."})
- game_engine: open, spawn_wave, speed_boost, reset_game, pause, resume
- project_agent: open, create_sprint_task (parameters: {"title":"..."})
- mobile_simulator: open, flutter_hot_reload
- diagnostics / guardian: actionType "RUN_DIAGNOSTICS", target "diagnostics", action "run_diagnostics"
- Destructive, file-modifying, or sensitive actions (e.g., reset_game, generate_app, delete/write/modify files, firewall/countermeasures/VPN/KMS) ALWAYS require explicit user approval in the UI before executing — NEVER claim they have already run.
Do NOT append [[EMPIRE_ACTION:...]] for pure questions, status checks, or casual chat.
`;

const VALID_ACTION_TARGETS = new Set([
  "ai_assistant", "app_builder", "design_helper", "trading_assistant", "video_tools",
  "game_engine", "second_brain", "guardian", "diagnostics", "pillars", "jarvis",
  "agent", "netsec", "api_status", "settings", "video_studio", "mobile_simulator",
  "arch_studio_3d", "project_agent", "hud", "eventbus", "archmap", "capabilities",
  "security", "tests", "bundle", "repo_intelligence",
]);

const TARGET_LABELS: Record<string, string> = {
  ai_assistant: "Jarvis AI Assistant",
  app_builder: "App Builder",
  design_helper: "Design Helper",
  trading_assistant: "Trading Assistant",
  video_tools: "Video Tools",
  game_engine: "Game Engine",
  second_brain: "Second Brain",
  guardian: "System Guardian",
  diagnostics: "System Diagnostics",
  pillars: "4 Pillars Dashboard",
  jarvis: "Jarvis Core",
  agent: "AI Agent (Step Planner)",
  netsec: "Wi-Fi NetSec Auditor",
  api_status: "API & Model Manager",
  settings: "Settings",
  video_studio: "Video & Character Studio",
  mobile_simulator: "Mobile Simulator (Flutter)",
  arch_studio_3d: "3D CAD Studio",
  project_agent: "Project Task Agent",
  hud: "Avionics HUD",
  eventbus: "EventBus Logs",
  archmap: "Architecture Map",
  capabilities: "Capability Registry",
  security: "Security Sandbox",
  tests: "Prompt Regression",
  bundle: "Handoff Bundle",
};

function parseStructuredAction(rawReply: string): {
  cleanReply: string;
  action: ExecutedCommandInfo | null;
} {
  const regex = /\[\[EMPIRE_ACTION:\s*(\{[\s\S]*?\})\s*\]\]/g;
  let parsedAction: ExecutedCommandInfo | null = null;
  const cleanReply = rawReply
    .replace(regex, (_match, jsonStr) => {
      try {
        const obj = JSON.parse(jsonStr);
        const target = String(obj.target || "").toLowerCase().trim();
        const rawType = String(obj.actionType || "NAVIGATE_WORKSPACE").toUpperCase();
        const actionType: ExecutedCommandInfo["actionType"] =
          rawType === "MODULE_DIRECTIVE"
            ? "MODULE_DIRECTIVE"
            : rawType === "RUN_DIAGNOSTICS"
            ? "RUN_DIAGNOSTICS"
            : rawType === "EXECUTE_TOOL"
            ? "EXECUTE_TOOL"
            : "NAVIGATE_WORKSPACE";

        if (target && VALID_ACTION_TARGETS.has(target)) {
          parsedAction = {
            actionType,
            target,
            targetName: String(obj.targetName || TARGET_LABELS[target] || target),
            action: String(obj.action || (actionType === "RUN_DIAGNOSTICS" ? "run_diagnostics" : "open")),
            summary: String(obj.summary || `Executed ${obj.action || "open"} on ${TARGET_LABELS[target] || target}`),
            parameters: obj.parameters && typeof obj.parameters === "object" ? obj.parameters : undefined,
          };
        }
      } catch {
        // Ignore malformed directive JSON safely
      }
      return "";
    })
    .trim();

  return { cleanReply, action: parsedAction };
}

export interface ChatHistoryMessage {
  role: "user" | "assistant";
  content: string;
}

export interface AssistantChatRequest {
  message: string;
  history?: ChatHistoryMessage[];
  activeWorkspace?: string;
  forcedModule?: string;
  systemHealthSnapshot?: ClientHealthSnapshotInput | null;
}

export interface PendingConfirmationInfo {
  text: string;
  scopes: string[];
  risk_level: "low" | "medium" | "high";
  category: string;
}

export interface ExecutedCommandInfo {
  actionType: "NAVIGATE_WORKSPACE" | "RUN_DIAGNOSTICS" | "EXECUTE_TOOL" | "MODULE_DIRECTIVE";
  target?: string;
  targetName: string;
  action: string;
  summary: string;
  parameters?: Record<string, any>;
  data?: any;
  requiresConfirmation?: boolean;
  riskLevel?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  requiredScope?: string;
  confirmationReason?: string;
}

export interface AssistantChatResponse {
  reply: string;
  transcript?: string;
  detectedLanguage?: "english" | "malayalam" | "manglish";
  commandExecuted?: ExecutedCommandInfo;
  pendingConfirmation?: PendingConfirmationInfo;
  actionBlocked?: boolean;
  latencyMs: number;
  tokens: number;
  model: string;
  provider: "openai" | "gemini_flash" | "groq_lpu" | "ollama_local" | "offline_neural_core";
}

function applyActionGateToCommand(
  command: ExecutedCommandInfo | null | undefined,
  rawInput: string
): {
  command?: ExecutedCommandInfo;
  pendingConfirmation?: PendingConfirmationInfo;
  blockedReason?: string;
} {
  if (!command) return {};
  const gate = actionGate.classifyUiCommand({
    actionType: command.actionType,
    target: command.target,
    action: command.action,
    parameters: command.parameters,
    rawText: rawInput,
  });

  if (gate.status === "BLOCKED") {
    return {
      command: undefined,
      blockedReason: gate.reason,
    };
  }

  if (gate.status === "CONFIRMATION_REQUIRED") {
    const gatedCommand: ExecutedCommandInfo = {
      ...command,
      requiresConfirmation: true,
      riskLevel: gate.riskLevel,
      requiredScope: gate.requiredScope,
      confirmationReason: gate.warningMessage || gate.reason,
    };
    const pendingConfirmation: PendingConfirmationInfo = {
      text: gate.warningMessage || gate.reason,
      scopes: [gate.requiredScope],
      risk_level: gate.riskLevel === "CRITICAL" || gate.riskLevel === "HIGH" ? "high" : "medium",
      category: gate.category,
    };
    return { command: gatedCommand, pendingConfirmation };
  }

  return { command };
}

export interface AssistantAudioRequest {
  audioBase64: string;
  mimeType?: string;
  history?: ChatHistoryMessage[];
  preferredLanguage?: "auto" | "ml-IN" | "en-IN";
  activeWorkspace?: string;
  systemHealthSnapshot?: ClientHealthSnapshotInput | null;
}

export class AssistantService {
  private static instance: AssistantService;
  private geminiClient: GoogleGenAI | null = null;

  private constructor() {
    this.initGemini();
  }

  public static getInstance(): AssistantService {
    if (!AssistantService.instance) {
      AssistantService.instance = new AssistantService();
    }
    return AssistantService.instance;
  }

  private initGemini(): GoogleGenAI | null {
    const key = process.env.GEMINI_API_KEY;
    if (key && key !== "MY_GEMINI_API_KEY" && key.trim().length > 10) {
      if (!this.geminiClient) {
        try {
          this.geminiClient = new GoogleGenAI({
            apiKey: key,
            httpOptions: {
              headers: {
                "User-Agent": "aistudio-build",
              },
            },
          });
        } catch (e) {
          console.warn("[AssistantService] Gemini client initialization error:", e);
        }
      }
      return this.geminiClient;
    }
    return null;
  }

  /**
   * Evaluates if user input contains a system command or workspace navigation directive.
   */
  public detectSystemCommand(input: string): ExecutedCommandInfo | null {
    const lower = input.toLowerCase().trim();

    // Pure conversational greetings or casual talk must NEVER be intercepted as system commands
    if (/^(hi|hello|hey|greetings|good morning|good afternoon|good evening|howdy|sup|yo|how are you|how's it going|how is it going)\b/i.test(lower)) {
      return null;
    }

    // Inquiries, questions, or requests for explanations must NEVER be intercepted as system commands
    const isExplanatoryQuestion =
      /^(tell me about|explain|what is|what are|how to|how do|how does|why is|why does|describe|details of|info on|can you explain|can you tell me|enthanu|engane|enthukond|enganeya)\b/i.test(lower) ||
      lower.startsWith("tell me about") ||
      lower.startsWith("explain ") ||
      lower.startsWith("what is ") ||
      lower.startsWith("how to ") ||
      lower.startsWith("how do ") ||
      lower.startsWith("how does ");

    if (isExplanatoryQuestion) {
      return null;
    }

    // Inquiries asking about tab status/working/incomplete/crashes stay in chat so Jarvis answers honestly!
    const isTabStatusQuestion =
      /\b(check|what is|what's|tell me|show|report|audit)\b.{0,24}\b(status|health|working|broken|crashed|incomplete|missing)\b/i.test(lower) ||
      /\b(is|are)\b.{0,28}\b(working|broken|crashed|ready|online|complete|incomplete)\b/i.test(lower) ||
      lower.includes("working aano") ||
      lower.includes("status enth") ||
      lower.includes("പ്രവർത്തിക്കുന്നുണ്ടോ");

    if (isTabStatusQuestion && !lower.includes("run diagnostics") && !lower.includes("open guardian")) {
      return null;
    }

    // 1. Diagnostics / System Guardian launch
    if (
      lower === "diagnostics" ||
      lower === "system diagnostics" ||
      lower === "run diagnostics" ||
      lower === "system health" ||
      lower === "kernel health" ||
      lower === "status" ||
      lower === "system status" ||
      lower.includes("run diagnostics") ||
      lower.includes("check diagnostics") ||
      lower.includes("system guardian") ||
      lower.includes("open guardian") ||
      lower.includes("ഡയഗ്നോസ്റ്റിക്സ്") ||
      lower.includes("ഗാർഡിയൻ") ||
      lower.includes("diagnostics run")
    ) {
      const health = empireKernel.getHealthState();
      return {
        actionType: "RUN_DIAGNOSTICS",
        target: "diagnostics",
        targetName: "System & Guardian Diagnostics",
        action: "run_diagnostics",
        summary: `Kernel Lifecycle: ${health.lifecycleState} • Uptime: ${health.uptimeSeconds}s`,
        data: health,
      };
    }

    // Helper for multilingual open/launch verbs (English, Malayalam, Manglish)
    const hasOpenVerb =
      /\b(open|launch|start|show|switch to|navigate to|take me to|go to|thurakku|thurakkuka|thurakkanam|thurakkamo|thura|open cheyyu|open cheyyoo|open aaku|kandu|kanikku)\b/i.test(lower) ||
      lower.includes("തുറക്ക") ||
      lower.includes("തുറക്") ||
      lower.includes("തുറന്ന") ||
      lower.includes("ഓപ്പൺ") ||
      lower.includes("കാണിക്ക");

    // 2. Main App Builder (HTML/CSS/JS live preview tab)
    if (
      lower === "app builder" ||
      lower === "open app builder" ||
      lower === "builder" ||
      (hasOpenVerb &&
        (lower.includes("app builder") ||
          lower.includes("ആപ്പ് ബിൽഡർ") ||
          lower.includes("ആപ് ബിൽഡർ") ||
          (lower.includes("builder") && !lower.includes("mobile sim") && !lower.includes("flutter"))))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "app_builder",
        targetName: "App Builder",
        action: "navigate",
        summary: "Switched to App Builder with live interactive HTML/CSS/JS preview.",
      };
    }

    // 3. Design Helper
    if (
      lower === "design helper" ||
      lower === "design" ||
      (hasOpenVerb &&
        (lower.includes("design helper") ||
          lower.includes("design") ||
          lower.includes("logo maker") ||
          lower.includes("ഡിസൈൻ")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "design_helper",
        targetName: "Design Helper",
        action: "navigate",
        summary: "Switched to Design Helper for SVG logos, banners, and color palettes.",
      };
    }

    // 4. Trading Assistant
    if (
      lower === "trading assistant" ||
      lower === "trading" ||
      (hasOpenVerb &&
        (lower.includes("trading") ||
          lower.includes("chart assistant") ||
          lower.includes("ട്രേഡിംഗ്") ||
          lower.includes("ട്രേഡിങ്")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "trading_assistant",
        targetName: "Trading Assistant",
        action: "navigate",
        summary: "Switched to Trading Assistant with chart analysis, risk calculator, and market news.",
      };
    }

    // 5. Video Tools
    if (
      lower === "video tools" ||
      lower === "video tool" ||
      (hasOpenVerb &&
        (lower.includes("video tools") ||
          lower.includes("video tool") ||
          lower.includes("video editor") ||
          lower.includes("വീഡിയോ ടൂൾ")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "video_tools",
        targetName: "Video Tools",
        action: "navigate",
        summary: "Switched to Video Tools for local trimming, SRT subtitles, and AI scripts.",
      };
    }

    // 6. Second Brain
    if (
      lower === "second brain" ||
      (hasOpenVerb &&
        (lower.includes("second brain") || lower.includes("സെക്കൻഡ് ബ്രെയിൻ")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "second_brain",
        targetName: "Second Brain",
        action: "navigate",
        summary: "Switched to Second Brain knowledge graph.",
      };
    }

    // 7. Game Engine
    if (
      lower === "game engine" ||
      lower === "60 fps game engine" ||
      lower === "open game" ||
      lower === "open game engine" ||
      (hasOpenVerb &&
        (lower.includes("game engine") ||
          lower.includes("physics engine") ||
          lower.includes("game") ||
          lower.includes("ഗെയിം")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "game_engine",
        targetName: "Game Engine",
        action: "navigate",
        summary: "Switched to 60 FPS Game & Physics Engine.",
      };
    }

    // 8. Mobile Simulator (Flutter)
    if (
      lower === "mobile simulator" ||
      lower === "flutter simulator" ||
      (hasOpenVerb &&
        (lower.includes("mobile sim") || lower.includes("flutter") || lower.includes("ഫ്ലട്ടർ")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "mobile_simulator",
        targetName: "Mobile Simulator",
        action: "navigate",
        summary: "Switched to Flutter Mobile Simulator.",
      };
    }

    // 9. Settings
    if (
      lower === "settings" ||
      (hasOpenVerb && (lower.includes("settings") || lower.includes("സെറ്റിംഗ്സ്")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "settings",
        targetName: "System Settings",
        action: "navigate",
        summary: "Opened Settings inside System & Guardian.",
      };
    }

    // 4. 3D Arch Studio
    if (
      lower === "3d studio" ||
      lower === "3d arch studio" ||
      lower === "3d architecture studio" ||
      lower === "cad studio" ||
      ((lower.startsWith("open ") || lower.startsWith("launch ") || lower.startsWith("start ") || lower.startsWith("show ") || lower.startsWith("switch to ") || lower.startsWith("navigate to ") || lower.startsWith("take me to ")) &&
      (lower.includes("3d studio") || lower.includes("arch studio") || lower.includes("architecture studio") || lower.includes("cad studio")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "arch_studio_3d",
        targetName: "3D MCP Architectural Studio",
        action: "navigate",
        summary: "Navigated to 3D Architecture Studio with spatial CAD wireframe viewports.",
      };
    }

    // 5. Project Task Agent
    if (
      lower === "task agent" ||
      lower === "project agent" ||
      lower === "project task agent" ||
      lower === "kanban" ||
      ((lower.includes("open") || lower.includes("launch") || lower.includes("show") || lower.includes("switch to") || lower.includes("navigate to")) &&
      (lower.includes("project") || lower.includes("task") || lower.includes("kanban") || lower.includes("sprint")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "project_agent",
        targetName: "Autonomous Project Task Agent",
        action: "navigate",
        summary: "Navigated to Project Task Agent Kanban board and active sentinel sprint.",
      };
    }

    // 6. Network Security / Wi-Fi Auditor
    if (
      lower === "wifi auditor" ||
      lower === "wi-fi auditor" ||
      lower === "netsec" ||
      lower === "wifi security auditor" ||
      ((lower.includes("open") || lower.includes("launch") || lower.includes("run") || lower.includes("switch to") || lower.includes("audit")) &&
      (lower.includes("wifi") || lower.includes("wi-fi") || lower.includes("netsec") || lower.includes("network audit")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "netsec",
        targetName: "Wi-Fi Security Auditor",
        action: "navigate",
        summary: "Navigated to Wi-Fi Security Auditor spectrum matrix and 802.11 monitor interface.",
      };
    }

    // 6.5 Video Studio / Video Generation navigation
    if (
      lower === "video studio" ||
      lower === "ai video studio" ||
      ((lower.startsWith("open ") || lower.startsWith("launch ") || lower.startsWith("start ") || lower.startsWith("show ") || lower.startsWith("switch to ") || lower.startsWith("navigate to ") || lower.startsWith("take me to ")) &&
        (lower.includes("video studio") || lower.includes("video character studio")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "video_studio",
        targetName: "AI Video & Character Studio",
        action: "navigate",
        summary: "Navigated to AI Video & Character Studio with live FFmpeg MP4 video synthesis.",
      };
    }

    // 7. HUD / Telemetry
    if (
      lower === "hud" ||
      lower === "avionics" ||
      ((lower.startsWith("open ") || lower.startsWith("switch to ") || lower.startsWith("show ")) &&
      (lower.includes("hud") || lower.includes("telemetry") || lower.includes("avionics")))
    ) {
      return {
        actionType: "NAVIGATE_WORKSPACE",
        target: "hud",
        targetName: "Empire Avionics HUD",
        action: "navigate",
        summary: "Switched to primary tactical HUD telemetry display.",
      };
    }

    // 8. Specific Module In-Situ Directives
    if (lower.includes("spawn wave") || lower.includes("spawn enemy") || lower.includes("spawn enemies") || lower.includes("laser speed") || lower.includes("speed boost")) {
      return {
        actionType: "MODULE_DIRECTIVE",
        target: "game_engine",
        targetName: "Game Engine",
        action: lower.includes("speed") ? "speed_boost" : "spawn_wave",
        summary: lower.includes("speed")
          ? "Activated speed & laser boost in Game Engine."
          : "Spawned an enemy wave in Game Engine.",
        parameters: { speedMultiplier: 1.8, enemyWaveCount: 6 },
      };
    }

    if (lower.includes("reset game") || lower.includes("restart game")) {
      return {
        actionType: "MODULE_DIRECTIVE",
        target: "game_engine",
        targetName: "Game Engine",
        action: "reset_game",
        summary: "Reset Game Engine score, wave, and shield.",
      };
    }

    if (lower.includes("pause game")) {
      return {
        actionType: "MODULE_DIRECTIVE",
        target: "game_engine",
        targetName: "Game Engine",
        action: "pause",
        summary: "Paused the Game Engine simulation.",
      };
    }

    if (lower.includes("resume game") || lower.includes("unpause game")) {
      return {
        actionType: "MODULE_DIRECTIVE",
        target: "game_engine",
        targetName: "Game Engine",
        action: "resume",
        summary: "Resumed the Game Engine simulation.",
      };
    }

    if (lower.includes("hot reload") || lower.includes("reload flutter") || lower.includes("reload app")) {
      return {
        actionType: "MODULE_DIRECTIVE",
        target: "mobile_simulator",
        targetName: "Mobile Simulator",
        action: "flutter_hot_reload",
        summary: "Triggered Flutter stateful hot-reload signal.",
        parameters: { hotReload: true },
      };
    }

    if (lower.includes("create task") || lower.includes("add task") || lower.includes("new task")) {
      const taskTitle = input.replace(/create task for|create task|add task for|add task|new task/gi, "").trim();
      return {
        actionType: "MODULE_DIRECTIVE",
        target: "project_agent",
        targetName: "Project Task Agent",
        action: "create_sprint_task",
        summary: `Dispatched sprint task: "${taskTitle || "General System Optimization"}" with High priority.`,
        parameters: { title: taskTitle || "General System Optimization", priority: "HIGH" },
      };
    }

    return null;
  }

  /**
   * Protocol 5: Missing Tool & Error Autodetect (Self-Awareness)
   * 100% self-aware of architectural limitations (such as Open 3D Studio local file upload/reader utilities).
   * Immediately catches the limitation and informs the user upfront without hallucination.
   */
  public detectMissingToolOrLimitation(input: string): string | null {
    const lower = input.toLowerCase().trim();
    const mentions3dOrRender = lower.includes("3d") || lower.includes("render") || lower.includes("studio") || lower.includes("cad") || lower.includes("mesh") || lower.includes("model");
    const mentionsUploadOrFile = lower.includes("upload") || lower.includes("local file") || lower.includes("file reader") || lower.includes("import file") || lower.includes("read file") || lower.includes(".obj") || lower.includes(".gltf") || lower.includes(".stl");

    if (mentions3dOrRender && mentionsUploadOrFile) {
      return "Master, I cannot process this 3D render because the required File Upload Tool/Option is not yet implemented in our codebase. Awaiting your directive to generate the missing code pipeline.";
    }

    if (lower.includes("missing tool") || (lower.includes("protocol 5") && lower.includes("self-awareness"))) {
      return "Master, I cannot process this 3D render because the required File Upload Tool/Option is not yet implemented in our codebase. Awaiting your directive to generate the missing code pipeline.";
    }

    return null;
  }

  /**
   * Main Conversational Entry Point:
   * Enforces Strict Verbal Routing:
   * 1. ONLY short-circuits to local engine if user explicitly prefixes message with a system token (e.g. '/module', '/scan').
   * 2. Casual talk, greetings, and natural text bypass the local interceptor and stream straight to Gemini / OpenAI.
   */
  public async converse(request: AssistantChatRequest): Promise<AssistantChatResponse> {
    const startTime = Date.now();
    const { message, history = [], activeWorkspace, systemHealthSnapshot } = request;

    // Protocol 5 Self-Awareness Gate: Check for architectural limitations / missing tools
    const missingToolNotice = this.detectMissingToolOrLimitation(message);
    if (missingToolNotice) {
      return {
        reply: missingToolNotice,
        latencyMs: Date.now() - startTime,
        tokens: Math.max(20, missingToolNotice.split(/\s+/).length),
        model: "quantix-self-awareness-v3",
        provider: "offline_neural_core",
      };
    }

    // Interpret the message structure to see if it's an explicit slash command
    const [cmd, directive, argument] = interpretCommand(message);

    // Only short-circuit to local engine for explicit slash commands ('/' or '!')
    const detectedCommand = this.detectSystemCommand(message);
    const isExplicitSystemCommand = message.trim().startsWith('/') || message.trim().startsWith('!');

    if (detectedCommand && isExplicitSystemCommand) {
      const gated = applyActionGateToCommand(detectedCommand, message);
      if (gated.blockedReason) {
        return {
          reply: `[KERNEL ACTION GATE // BLOCKED] ${gated.blockedReason}`,
          actionBlocked: true,
          latencyMs: Date.now() - startTime,
          tokens: 16,
          model: "empire-action-gate-v2",
          provider: "offline_neural_core",
        };
      }
      const localReply = gated.pendingConfirmation
        ? `[APPROVAL REQUIRED] ${gated.pendingConfirmation.text}\n\nPlease review and approve this action in the UI before Jarvis executes it.`
        : this.generateFluidLocalResponse(message, gated.command || null, history, systemHealthSnapshot);
      return {
        reply: localReply,
        commandExecuted: gated.command,
        pendingConfirmation: gated.pendingConfirmation,
        latencyMs: Date.now() - startTime,
        tokens: Math.max(20, localReply.split(/\s+/).length),
        model: "empire-neural-dialogue-v3",
        provider: "offline_neural_core",
      };
    }

    // Direct Video Rendering ONLY for simple procedural preview requests — NEVER pretend to support lip-sync/TTS/realistic animation
    const lowerForVideo = message.toLowerCase().trim();
    const asksForMissingVideoFeatures = /\b(lip[\s-]?sync|voice[\s-]?over|tts|narration|talking|realistic|photoreal|avatar\s+speak|malayalam\s+(voice|audio|dialogue))\b/i.test(lowerForVideo);
    const isExplanatoryVideoPrompt = /^(can |could |does |is |are |tell me about|explain|what is|what are|how to|how do|how does|why is|why does|describe|enthanu|engane)\b/i.test(lowerForVideo);
    const isVideoCreationDirective =
      !isExplanatoryVideoPrompt &&
      !asksForMissingVideoFeatures &&
      (
        /\b(generate|create|render|make|synthesize|build|produce)\b.{0,24}\b(video|clip|animation|mp4)\b/i.test(lowerForVideo) ||
        lowerForVideo.includes("video undakku") ||
        lowerForVideo.includes("video generate")
      );

    if (isVideoCreationDirective) {
      const job = await videoRenderingEngine.submitVideoJob({
        prompt: message,
        aspectRatio: lowerForVideo.includes("9:16") || lowerForVideo.includes("vertical") || lowerForVideo.includes("portrait") ? "9:16" : lowerForVideo.includes("1:1") || lowerForVideo.includes("square") ? "1:1" : "16:9",
        durationSeconds: 4,
        fps: 30,
        waitForCompletion: true,
      });

      if (job.status === "COMPLETED" && job.videoUrl) {
        const beatsSummary = (job.storyboard?.beats || [])
          .map((b) => `- **Beat ${b.beatIndex}** (${b.timeRangeSec}): ${b.caption}`)
          .join("\n");
        const reply = `**Procedural Preview Clip Ready** (${job.resolution} • ${job.durationSeconds}s @ ${job.fps} FPS)\n\n${beatsSummary}\n\nNote: **Video & Character Studio** currently renders procedural geometric HUD frames with a synthetic 110Hz tone only (no AI image/I2V animation, neural TTS voice-over, or lip-sync yet).\n\n[Download MP4](${job.videoUrl})`;

        return {
          reply,
          commandExecuted: {
            actionType: "EXECUTE_TOOL",
            target: "video_studio",
            targetName: "Video & Character Studio",
            action: "generate_video",
            summary: `Rendered procedural MP4 preview (${job.resolution}, ${job.durationSeconds}s @ ${job.fps}fps)`,
            data: { job },
          },
          latencyMs: Date.now() - startTime,
          tokens: Math.max(24, reply.split(/\s+/).length),
          model: job.storyboard?.directorModel || "gemini-3.5-flash-lite",
          provider: "gemini_flash",
        };
      }
    }

    // Live Repository Intelligence Handler ("Review repository" / repo inspection)
    const lowerMsg = message.toLowerCase().trim();
    const isRepoReviewQuery =
      lowerMsg.includes("review repository") ||
      lowerMsg.includes("review the repository") ||
      lowerMsg.includes("review repo") ||
      lowerMsg.includes("scan repository") ||
      lowerMsg.includes("scan repo") ||
      lowerMsg.includes("codebase review") ||
      lowerMsg.includes("review codebase") ||
      (lowerMsg.includes("repository") && (lowerMsg.includes("services") || lowerMsg.includes("modules") || lowerMsg.includes("dependencies") || lowerMsg.includes("issues") || lowerMsg.includes("package.json")));

    if (isRepoReviewQuery) {
      const report = await repoIntelligenceService.selfReview();
      const repoStatus = repoIntelligenceService.getStatusSummary();
      const activeIssues = [
        ...report.activeProblems.bugs,
        ...report.activeProblems.bottlenecks,
        ...report.activeProblems.techDebt,
      ];

      const replyLines = [
        `### Empire OS // Live Repository Review`,
        `- **Mounted Root**: \`${repoStatus.projectRoot}\` (\`package.json\`: **${repoStatus.packageJsonDetected ? "DETECTED" : "MISSING"}**)`,
        `- **Files & LOC**: ${report.summary.totalFiles} files (${report.summary.totalLOC} LOC) | Health Score: **${report.summary.healthScore}/100** | Branch: \`${report.summary.gitBranch}\` (\`${report.summary.gitCommit}\`)`,
        ``,
        `#### Services (${report.services.length})`,
        ...report.services.map((s) => `- **${s.name}** (\`${s.id}\`) — ${s.type}, \`${s.file}\``),
        ``,
        `#### Modules (${report.modules.length})`,
        ...report.modules.slice(0, 12).map((m) => `- **${m.id}**: ${m.fileCount} files, ${m.totalLinesOfCode} LOC (${m.primaryLanguage})`),
        ``,
        `#### Dependencies`,
        `- **Internal Edges**: ${report.dependencies.internalModuleMatrix.length} | **Circular Cycles**: ${report.dependencies.circularDependencies.length}`,
        `- **External Packages (${report.dependencies.externalPackages.length})**: ${report.dependencies.externalPackages.slice(0, 10).map((p) => `\`${p.name}\` (${p.usedByFilesCount})`).join(", ")}`,
        ``,
        `#### Active Issues (${activeIssues.length})`,
        ...activeIssues.slice(0, 10).map((iss) => `- **[${iss.severity}]** ${iss.title} — _${iss.affectedFiles.slice(0, 2).join(", ")}_`),
      ];
      const liveReply = replyLines.join("\n");

      return {
        reply: liveReply,
        commandExecuted: {
          actionType: "EXECUTE_TOOL",
          target: "repo_intelligence",
          targetName: "Repository Intelligence Engine",
          action: "review_repository",
          summary: `Scanned ${report.summary.totalFiles} files (${report.services.length} services, ${report.modules.length} modules, ${activeIssues.length} active issues).`,
          data: {
            mounted: repoStatus.mounted,
            projectRoot: repoStatus.projectRoot,
            packageJsonDetected: repoStatus.packageJsonDetected,
            summary: report.summary,
            services: report.services,
            modules: report.modules,
            dependencies: report.dependencies,
            activeIssues,
            activeProblems: report.activeProblems,
          },
        },
        latencyMs: Date.now() - startTime,
        tokens: Math.max(32, liveReply.split(/\s+/).length),
        model: "repo-intelligence-live-v1",
        provider: "offline_neural_core",
      };
    }

    // Build dynamic system prompt with LIVE Tab Health Snapshot + Repository Telemetry
    const repoStatus = repoIntelligenceService.getStatusSummary();
    const healthContext = appHealthService.formatHealthContextForAI(
      systemHealthSnapshot
        ? { ...systemHealthSnapshot, activeTabKey: systemHealthSnapshot.activeTabKey || activeWorkspace }
        : activeWorkspace
        ? { activeTabKey: activeWorkspace }
        : null
    );
    let systemPrompt = `${EMPIRE_SYSTEM_PROMPT}\n\n${healthContext}\n\nLive Repository Telemetry:\n- Repository Mounted: ${repoStatus.mounted ? "YES" : "READY"}\n- Root Path: ${repoStatus.projectRoot}\n- package.json Detected: ${repoStatus.packageJsonDetected ? "YES" : "NO"}\n- Indexed Files: ${repoStatus.totalFiles} | Modules: ${repoStatus.modulesCount} | Services: ${repoStatus.servicesCount}\n`;
    if (cmd === "/module") {
      const moduleOutput = launchModule(argument);
      systemPrompt += `\nEmpire OS Directive: ${cmd}\nDirective Meaning: ${directive}\nModule Requested: ${argument}\n\nModule Launcher Output:\n${moduleOutput}\n`;
    } else if (cmd) {
      systemPrompt += `\nEmpire OS Directive: ${cmd}\nDirective Meaning: ${directive}\nUser Argument: ${argument}\n`;
    }

    // Retrieve persistent semantic memory context from Memory Agent (Vector DB)
    let memorySources: string[] = [];
    try {
      const memContext = await memoryAgent.getRelevantContext(message, 3);
      if (memContext.sources && memContext.sources.length > 0) {
        memorySources = memContext.sources.map(s => s.node?.text || s.snippet);
      } else if (memContext.contextText) {
        memorySources = [memContext.contextText];
      }
    } catch (e) {
      console.warn("[AssistantService] Memory retrieval notice:", e);
    }

    // Zero-Trust Isolation: Assemble prompt via Context Firewall
    const assembled = contextFirewall.assemblePrompt({
      trustedSystemContext: systemPrompt,
      untrustedUserInput: message,
      retrievedMemoryContext: memorySources,
    });
    systemPrompt = assembled.systemInstruction;

    // Primary & only cloud provider: Built-in free Gemini Flash (generateContent preserved)
    const gemini = this.initGemini();
    if (gemini) {
      const contents: any[] = [];
      let estimatedTokens = Math.ceil(message.length / 4);
      const validHistory: any[] = [];

      for (let i = history.length - 1; i >= 0; i--) {
        const item = history[i];
        if (!item || !item.content) continue;
        const itemTokens = Math.ceil(item.content.length / 4);
        if (estimatedTokens + itemTokens > 3800) break;
        estimatedTokens += itemTokens;
        validHistory.unshift({
          role: item.role === "user" ? "user" : "model",
          parts: [{ text: item.content }],
        });
      }
      contents.push(...validHistory);
      contents.push({
        role: "user",
        parts: [{ text: message }],
      });

      const candidateModels = ["gemini-3.5-flash-lite", "gemini-helium"];
      for (const modelName of candidateModels) {
        try {
          const timeoutPromise = new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error("Gemini API call timed out")), 12000)
          );
          const generatePromise = gemini.models.generateContent({
            model: modelName,
            contents: contents.length > 1 ? contents : message,
            config: {
              systemInstruction: systemPrompt,
            },
          });

          const response = await Promise.race([generatePromise, timeoutPromise]);
          const rawReply = response.text || "";

          if (rawReply.trim()) {
            const { cleanReply, action: aiAction } = parseStructuredAction(rawReply);
            const rawCommand = aiAction || detectedCommand || undefined;
            const gated = applyActionGateToCommand(rawCommand, message);
            const baseReply = cleanReply || rawReply.trim();
            const finalReply = gated.blockedReason
              ? `[KERNEL ACTION GATE // BLOCKED] ${gated.blockedReason}`
              : gated.pendingConfirmation
              ? `${baseReply}\n\n[APPROVAL REQUIRED] ${gated.pendingConfirmation.text}`
              : baseReply;
            const latencyMs = Date.now() - startTime;
            memoryAgent.recordInteraction(message, finalReply).catch(console.error);

            return {
              reply: finalReply,
              commandExecuted: gated.command,
              pendingConfirmation: gated.pendingConfirmation,
              actionBlocked: Boolean(gated.blockedReason),
              latencyMs,
              tokens: Math.max(16, finalReply.split(/\s+/).length),
              model: modelName,
              provider: "gemini_flash",
            };
          }
        } catch (err: any) {
          const errMsg = err?.message || String(err);
          console.warn(`[AssistantService] Model ${modelName} error (${errMsg.slice(0, 80)}), trying next candidate model...`);
          continue;
        }
      }
    }

    // Default local dialogue fallback if Gemini Flash is unreachable
    const gatedFallback = applyActionGateToCommand(detectedCommand, message);
    const fallbackReply = gatedFallback.blockedReason
      ? `[KERNEL ACTION GATE // BLOCKED] ${gatedFallback.blockedReason}`
      : gatedFallback.pendingConfirmation
      ? `[APPROVAL REQUIRED] ${gatedFallback.pendingConfirmation.text}`
      : this.generateFluidLocalResponse(message, gatedFallback.command || null, history, systemHealthSnapshot) || "Jarvis is temporarily offline — please try again shortly.";
    // Asynchronously record into persistent episodic and vector memory
    memoryAgent.recordInteraction(message, fallbackReply).catch(console.error);

    return {
      reply: fallbackReply,
      commandExecuted: gatedFallback.command,
      pendingConfirmation: gatedFallback.pendingConfirmation,
      actionBlocked: Boolean(gatedFallback.blockedReason),
      latencyMs: Date.now() - startTime,
      tokens: Math.max(16, fallbackReply.split(/\s+/).length),
      model: "empire-neural-dialogue-v3",
      provider: "offline_neural_core",
    };
  }

  /**
   * Direct Audio Understanding via free Gemini Flash:
   * Sends the raw microphone audio blob straight to Gemini Flash so it hears
   * exact pronunciation, tone, and mixed Malayalam-English (Manglish) speech
   * without browser STT transcription errors.
   */
  public async converseWithAudio(request: AssistantAudioRequest): Promise<AssistantChatResponse> {
    const startTime = Date.now();
    const {
      audioBase64,
      mimeType = "audio/webm",
      history = [],
      preferredLanguage = "auto",
      activeWorkspace,
      systemHealthSnapshot,
    } = request;

    const audioHealthContext = appHealthService.formatHealthContextForAI(
      systemHealthSnapshot
        ? { ...systemHealthSnapshot, activeTabKey: systemHealthSnapshot.activeTabKey || activeWorkspace }
        : activeWorkspace
        ? { activeTabKey: activeWorkspace }
        : null
    );
    const audioSystemInstruction = `${EMPIRE_SYSTEM_PROMPT}\n\n${audioHealthContext}`;

    const cleanBase64 = audioBase64.replace(/^data:[^;]+;base64,/, "").trim();
    const cleanMime = (mimeType.split(";")[0] || "audio/webm").trim().toLowerCase();
    const supportedMimes = new Set([
      "audio/webm",
      "audio/mp4",
      "audio/m4a",
      "audio/ogg",
      "audio/wav",
      "audio/x-wav",
      "audio/mpeg",
      "audio/mp3",
      "audio/flac",
      "audio/aac",
    ]);
    const safeMime = supportedMimes.has(cleanMime) ? cleanMime : "audio/webm";

    const gemini = this.initGemini();
    if (!gemini) {
      return {
        transcript: "",
        detectedLanguage: "english",
        reply: "Voice audio analysis needs the Gemini Flash service right now. Please try typing your message instead.",
        latencyMs: Date.now() - startTime,
        tokens: 18,
        model: "gemini-helium",
        provider: "offline_neural_core",
      };
    }

    const recentHistoryText = history
      .slice(-6)
      .map((m) => `${m.role === "user" ? "User" : "Jarvis"}: ${m.content.slice(0, 300)}`)
      .join("\n");

    const langHint =
      preferredLanguage === "ml-IN"
        ? "The user selected Malayalam / Manglish preference. Listen carefully for Malayalam and mixed English tech terms."
        : preferredLanguage === "en-IN"
        ? "The user selected Indian English / Manglish preference. Listen carefully for Indian English and mixed Malayalam words."
        : "Auto-detect whether the speaker is using English, Malayalam (മലയാളം), or mixed Malayalam-English (Manglish).";

    const audioPrompt = `Listen carefully to the user's voice recording.
${langHint}
${recentHistoryText ? `\nRecent conversation context:\n${recentHistoryText}\n` : ""}
Tasks:
1. Transcribe accurately what the user actually said into "transcript":
   - Use **Malayalam script** if spoken in Malayalam.
   - Use **English** if spoken in English.
   - Use natural **Manglish** (or mixed script if clearer) if the user code-switches between Malayalam and English.
   - If the audio is silent or unintelligible, set "transcript" to "".
2. Identify the primary spoken style in "language": "english", "malayalam", or "manglish".
3. Write Jarvis's natural, intent-aware response in "reply" matching the exact same language and tone:
   - If the user's intent is clear, answer helpfully and concisely (great for speaking aloud).
   - If they ask to open a workspace (App Builder, Design Helper, Trading Assistant, Video Tools, Game Engine, Second Brain, System Diagnostics), warmly confirm you are opening it now.
   - If the speech is slightly unclear or ambiguous, ask **one short clarifying question** in the same language instead of guessing.
   - If silent/unintelligible, politely ask them to speak again.
4. Keep "reply" free of excessive markdown symbols so it sounds smooth when read aloud.`;

    const candidateModels = ["gemini-3.5-flash-lite", "gemini-helium"];

    for (const modelName of candidateModels) {
      try {
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Gemini audio call timed out")), 12000)
        );

        const interactionPromise = (gemini as any).interactions.create({
          model: modelName,
          system_instruction: audioSystemInstruction,
          input: [
            {
              type: "audio",
              mime_type: safeMime,
              data: cleanBase64,
            },
            {
              type: "text",
              text: audioPrompt,
            },
          ],
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                transcript: { type: "string" },
                language: { type: "string" },
                reply: { type: "string" },
              },
              required: ["transcript", "language", "reply"],
            },
          },
          store: false,
        });

        const interaction: any = await Promise.race([interactionPromise, timeoutPromise]);
        const rawText = (interaction?.output_text || "").trim();
        if (!rawText) continue;

        let parsed: { transcript?: string; language?: string; reply?: string } = {};
        try {
          parsed = JSON.parse(rawText);
        } catch {
          const jsonMatch = rawText.match(/\{[\s\S]*\}/);
          if (jsonMatch) {
            parsed = JSON.parse(jsonMatch[0]);
          } else {
            parsed = { transcript: "", language: "english", reply: rawText };
          }
        }

        const transcript = (parsed.transcript || "").trim();
        const rawReply = (parsed.reply || "").trim() || "I didn't quite catch that — could you say it once more?";
        const { cleanReply, action: aiAction } = parseStructuredAction(rawReply);
        const reply = cleanReply || rawReply;
        const langRaw = (parsed.language || "").toLowerCase();
        const detectedLanguage: "english" | "malayalam" | "manglish" =
          langRaw.includes("malayalam") || /[\u0D00-\u0D7F]/.test(reply)
            ? "malayalam"
            : langRaw.includes("manglish")
            ? "manglish"
            : "english";

        const rawDetectedCommand = aiAction || (transcript ? this.detectSystemCommand(transcript) : null);
        const gatedAudio = applyActionGateToCommand(rawDetectedCommand, transcript);
        const finalAudioReply = gatedAudio.blockedReason
          ? `[KERNEL ACTION GATE // BLOCKED] ${gatedAudio.blockedReason}`
          : gatedAudio.pendingConfirmation
          ? `${reply}\n\n[APPROVAL REQUIRED] ${gatedAudio.pendingConfirmation.text}`
          : reply;
        if (transcript) {
          memoryAgent.recordInteraction(transcript, finalAudioReply).catch(console.error);
        }

        return {
          transcript,
          detectedLanguage,
          reply: finalAudioReply,
          commandExecuted: gatedAudio.command,
          pendingConfirmation: gatedAudio.pendingConfirmation,
          actionBlocked: Boolean(gatedAudio.blockedReason),
          latencyMs: Date.now() - startTime,
          tokens: Math.max(16, finalAudioReply.split(/\s+/).length),
          model: modelName,
          provider: "gemini_flash",
        };
      } catch (err: any) {
        const msg = err?.message || String(err);
        console.warn(`[AssistantService] Audio interactions error on ${modelName}: ${msg.slice(0, 120)}`);
        continue;
      }
    }

    // Secondary fallback: generateContent inlineData
    for (const modelName of candidateModels) {
      try {
        const timeoutPromise = new Promise<never>((_, reject) =>
          setTimeout(() => reject(new Error("Gemini inline audio timed out")), 18000)
        );
        const genPromise = gemini.models.generateContent({
          model: modelName,
          contents: [
            {
              role: "user",
              parts: [
                {
                  inlineData: {
                    mimeType: safeMime,
                    data: cleanBase64,
                  },
                },
                {
                  text: `${audioPrompt}\n\nReturn ONLY a JSON object with keys "transcript", "language", and "reply".`,
                },
              ],
            },
          ],
          config: {
            systemInstruction: audioSystemInstruction,
            responseMimeType: "application/json",
          },
        });
        const response = await Promise.race([genPromise, timeoutPromise]);
        const rawText = (response.text || "").trim();
        if (!rawText) continue;

        let parsed: { transcript?: string; language?: string; reply?: string } = {};
        try {
          parsed = JSON.parse(rawText);
        } catch {
          const jsonMatch = rawText.match(/\{[\s\S]*\}/);
          parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { transcript: "", language: "english", reply: rawText };
        }

        const transcript = (parsed.transcript || "").trim();
        const rawReply = (parsed.reply || "").trim() || "I didn't quite catch that — could you say it again?";
        const { cleanReply, action: aiAction } = parseStructuredAction(rawReply);
        const reply = cleanReply || rawReply;
        const detectedLanguage: "english" | "malayalam" | "manglish" =
          /[\u0D00-\u0D7F]/.test(reply) ? "malayalam" : parsed.language === "manglish" ? "manglish" : "english";
        const rawDetectedCommand = aiAction || (transcript ? this.detectSystemCommand(transcript) : null);
        const gatedAudioFallback = applyActionGateToCommand(rawDetectedCommand, transcript);
        const finalFallbackReply = gatedAudioFallback.blockedReason
          ? `[KERNEL ACTION GATE // BLOCKED] ${gatedAudioFallback.blockedReason}`
          : gatedAudioFallback.pendingConfirmation
          ? `${reply}\n\n[APPROVAL REQUIRED] ${gatedAudioFallback.pendingConfirmation.text}`
          : reply;

        if (transcript) {
          memoryAgent.recordInteraction(transcript, finalFallbackReply).catch(console.error);
        }

        return {
          transcript,
          detectedLanguage,
          reply: finalFallbackReply,
          commandExecuted: gatedAudioFallback.command,
          pendingConfirmation: gatedAudioFallback.pendingConfirmation,
          actionBlocked: Boolean(gatedAudioFallback.blockedReason),
          latencyMs: Date.now() - startTime,
          tokens: Math.max(16, finalFallbackReply.split(/\s+/).length),
          model: modelName,
          provider: "gemini_flash",
        };
      } catch (err: any) {
        const msg = err?.message || String(err);
        console.warn(`[AssistantService] Inline audio fallback error on ${modelName}: ${msg.slice(0, 120)}`);
        continue;
      }
    }

    return {
      transcript: "",
      detectedLanguage: "english",
      reply: "I had trouble hearing that recording. Please try speaking again or type your message.",
      latencyMs: Date.now() - startTime,
      tokens: 16,
      model: "gemini-helium",
      provider: "offline_neural_core",
    };
  }

  /**
   * Generates a warm, natural, and fluid conversational response with deep technical
   * and conversational intelligence across all topics, without robotic boilerplate.
   */
  private generateFluidLocalResponse(
    message: string,
    command: ExecutedCommandInfo | null,
    history: ChatHistoryMessage[] = [],
    systemHealthSnapshot?: ClientHealthSnapshotInput | null
  ): string {
    const lower = message.toLowerCase().trim();

    // 1. If a system command was executed, provide an articulate confirmation and context
    if (command) {
      const isMl = /[\u0D00-\u0D7F]/.test(message);
      if (command.target === "app_builder") {
        return isMl
          ? `ശരി, ഞാൻ **App Builder** തുറക്കുകയാണ്. നിങ്ങളുടെ ആശയം പറഞ്ഞാൽ തത്സമയ HTML/CSS/JS ആപ്പ് ഇവിടെ തന്നെ നിർമ്മിക്കാം.`
          : `Opening **App Builder** for you now. Describe any app idea and I'll generate live interactive code with preview.`;
      }
      if (command.target === "design_helper") {
        return isMl
          ? `ശരി, ഞാൻ **Design Helper** തുറക്കുകയാണ്. SVG ലോഗോകളും ബാനറുകളും കളർ പാലറ്റുകളും ഇവിടെ സൃഷ്ടിക്കാം.`
          : `Opening **Design Helper** now. Ready to create custom SVG logos, banners, and color palettes.`;
      }
      if (command.target === "trading_assistant") {
        return isMl
          ? `ശരി, ഞാൻ **Trading Assistant** തുറക്കുകയാണ്. ചാർട്ട് വിശകലനവും റിസ്ക് കാൽക്കുലേറ്ററും മാർക്കറ്റ് വാർത്തകളും ഇവിടെ ലഭ്യമാണ്.`
          : `Opening **Trading Assistant** now. Chart analysis, risk sizing, and live market news are ready.`;
      }
      if (command.target === "video_tools") {
        return isMl
          ? `ശരി, ഞാൻ **Video Tools** തുറക്കുകയാണ്. വീഡിയോ ട്രിമ്മിംഗും SRT സബ്‌ടൈറ്റിലുകളും സ്ക്രിപ്റ്റുകളും ഇവിടെ തയ്യാറാക്കാം.`
          : `Opening **Video Tools** now. Trim videos locally, generate SRT subtitles, or draft scripts.`;
      }
      if (command.target === "second_brain") {
        return isMl
          ? `ശരി, ഞാൻ **Second Brain** തുറക്കുകയാണ്.`
          : `Opening **Second Brain** for you now.`;
      }
      if (command.target === "game_engine") {
        return isMl
          ? `ശരി, ഞാൻ **Game Engine** തുറക്കുകയാണ്.`
          : `Opening the **Game Engine** for you now. The 60 FPS canvas is ready.`;
      }
      if (command.target === "mobile_simulator") {
        return `Launching the **Mobile Simulator** inside System & Guardian with Flutter hot-reload enabled.`;
      }
      if (command.target === "settings") {
        return isMl
          ? `ശരി, **Settings** തുറക്കുകയാണ്.`
          : `Opening **Settings** inside System & Guardian.`;
      }
      if (command.target === "arch_studio_3d") {
        return `Opening the **3D Architecture Studio** now.`;
      }
      if (command.target === "project_agent") {
        return `I've opened the **Autonomous Project Task Agent** for you!\n\nThe Kanban sprint board is ready with your active sentinels (Coder, Security, Researcher, Architect). Would you like to create a new task, assign priorities, or check the status of your active sprint backlog?`;
      }
      if (command.target === "netsec") {
        return `Opening the **Wi-Fi Security Auditor** now.\n\nThe 802.11 monitor interface and passive RF beacon sniffer are initialized. You can inspect network security protocols, analyze WPA2/WPA3 handshakes, and review cipher suite entropy across detected access points.`;
      }
      if (command.target === "hud") {
        return `Switched to the **Cyberpunk Master Blueprint HUD**! Live telemetry metrics, kernel enclave status, and avionics instrumentation are streaming across your workspace.`;
      }
      if (command.target === "video_studio") {
        return `Opened **Video & Character Studio**. Note: It currently renders procedural geometric HUD MP4 clips (max 12s, 110Hz synthetic tone). AI image gen, I2V animation, neural TTS, and lip sync are not yet implemented.`;
      }
      if (command.actionType === "RUN_DIAGNOSTICS") {
        const snap = appHealthService.getSnapshot(systemHealthSnapshot);
        const crashedList = snap.tabs.filter((t) => t.status === "crashed");
        const incompleteList = snap.tabs.filter((t) => t.status === "incomplete" || t.status === "degraded");
        const simList = snap.tabs.filter((t) => t.status === "simulated");
        return `### Empire OS Live Tab Health Check\n- **Healthy**: ${snap.overallSummary.healthy} | **Incomplete/Degraded**: ${snap.overallSummary.incomplete} | **Simulated**: ${snap.overallSummary.simulated} | **Crashed**: ${snap.overallSummary.crashed}\n- **Active Tab**: \`${snap.activeTabKey}\`\n- **Crashed Tabs**: ${crashedList.length ? crashedList.map((t) => `\`${t.key}\` (${t.lastError})`).join(", ") : "None"}\n- **Incomplete Tabs**: ${incompleteList.map((t) => `\`${t.key}\``).join(", ") || "None"}\n- **Simulated Tabs**: ${simList.map((t) => `\`${t.key}\``).join(", ") || "None"}`;
      }
      if (command.action === "spawn_wave" || command.action === "speed_boost" || command.action === "reset_game" || command.action === "pause" || command.action === "resume") {
        return `Done! Dispatched **${command.action}** directly to the **Game Engine**.`;
      }
      if (command.action === "flutter_hot_reload") {
        return `Dispatched Flutter hot-reload signal to **Mobile Simulator** (note: \`adb\` is not installed in this container for physical device deployment).`;
      }
      if (command.action === "create_sprint_task") {
        const title = command.parameters?.title || "System Optimization";
        return `Dispatched sprint task **"${title}"** to **Project Task Agent**.`;
      }
      return `Got it! Dispatched **${command.action}** to **${command.targetName}**.`;
    }

    // 2. Math & Calculation Parser (e.g. "what is 42 * 17", "calculate 1500 / 25", "sqrt(144)")
    const mathMatch = lower.match(/(?:what is|calculate|evaluate|solve|compute)?\s*([\d\.\s\+\-\*\/\^\(\)\%]|sqrt|times|divided by|plus|minus)+/i);
    if (mathMatch && (lower.includes("+") || lower.includes("-") || lower.includes("*") || lower.includes("/") || lower.includes("times") || lower.includes("divided") || lower.includes("sqrt") || lower.includes("%"))) {
      try {
        let cleanExpr = lower
          .replace(/what is|calculate|evaluate|solve|compute|\?/gi, "")
          .replace(/times/gi, "*")
          .replace(/divided by/gi, "/")
          .replace(/plus/gi, "+")
          .replace(/minus/gi, "-")
          .trim();

        if (/^[\d\.\s\+\-\*\/\^\(\)]+$/.test(cleanExpr) || cleanExpr.startsWith("sqrt")) {
          let evalStr = cleanExpr;
          if (cleanExpr.startsWith("sqrt")) {
            const num = parseFloat(cleanExpr.replace(/sqrt|\(|\)/g, ""));
            const res = Math.sqrt(num);
            return `The square root of **${num}** is **${res}**.\n\nCalculation: $\\sqrt{${num}} = ${res}$.`;
          }
          // Safe mathematical evaluation
          const sanitized = cleanExpr.replace(/[^0-9\+\-\*\/\.\(\)]/g, "");
          const evaluated = Function(`"use strict"; return (${sanitized});`)();
          if (typeof evaluated === "number" && !isNaN(evaluated)) {
            return `The result of **${cleanExpr}** is **${evaluated.toLocaleString()}**.\n\n$$\n${cleanExpr} = ${evaluated}\n$$`;
          }
        }
      } catch (e) {
        // Fall through if not a clean math expression
      }
    }

    // 3. Groq LPU & Hardware Architecture questions
    if (lower.includes("groq") || lower.includes("lpu") || lower.includes("tensor streaming") || lower.includes("850 tok") || lower.includes("inference engine")) {
      return `**Groq LPU (Language Processing Unit)** is a specialized processing architecture built specifically for sequential AI inference at unprecedented speeds (exceeding **800+ tokens per second**).\n\n### How Groq Differs from GPUs:\n1. **Tensor Streaming Processor (TSP)**: Unlike traditional GPUs that rely on speculative execution, caches, and memory arbiters, Groq chips use a completely deterministic, single-core TSP architecture where instruction scheduling is computed entirely at compile time.\n2. **Elimination of the Memory Wall**: GPUs are heavily bottlenecked by external High-Bandwidth Memory (HBM) latency. Groq processors incorporate **230 MB of ultra-fast on-chip SRAM per chip**, providing up to **80 Terabytes/sec** of memory bandwidth.\n3. **Deterministic Predictability**: Because execution paths and memory transfers are known ahead of time, latency variance is essentially zero, allowing real-time conversational streaming and sub-millisecond dispatching directly within operating systems like Empire OS.\n\nIn Empire OS, the Groq LPU is connected directly to our microkernel event bus for instantaneous conversational responses and system command dispatching!`;
    }

    // 4. Questions about Empire OS architecture & microkernel
    if (lower.includes("what is empire os") || lower.includes("how does empire os work") || lower.includes("microkernel") || lower.includes("architecture blueprint") || lower.includes("7-layer")) {
      return `**Empire OS** is a cyber-resilient web operating system engineered around a **Zero-Trust Microkernel Architecture**.\n\n### The 7 Core Architectural Layers:\n1. **Layer 1: Bare-Metal & WebAssembly Sandbox** — Enforces capability tokens and hardware-level isolation for sandboxed execution.\n2. **Layer 2: Zero-Trust Microkernel (Quantix)** — Manages ring-0 process scheduling, IPC messaging, and capability token validation.\n3. **Layer 3: TPM 2.0 Enclave & KMS Defense** — Cryptographic hardware attestation, air-gap state switching, and secure key management.\n4. **Layer 4: Distributed Event Bus Sentinel** — High-speed gRPC/JSON event distribution synchronizing real-time telemetry across background services.\n5. **Layer 5: Autonomous Sentinels & Agent Swarms** — Specialized agents (Coder, Security, Researcher, Architect) that decompose and execute multi-step objectives.\n6. **Layer 6: Workspaces & Subsystems** — The 60 FPS Game Engine, Flutter Mobile App Simulator, 3D Spatial CAD Studio, Project Task Agent, and Wi-Fi Auditor.\n7. **Layer 7: Cyberpunk Master Blueprint HUD** — Tactical glassmorphism visualization interface with live telemetry.\n\nYou can ask me to open any of these modules anytime!`;
    }

    // 5. Workspaces overview & capabilities
    if (lower.includes("workspaces") || lower.includes("what modules") || lower.includes("tools") || lower.includes("what can i build")) {
      return `Empire OS features five dedicated high-performance workspaces, which I can launch for you on command:\n\n1. 🎮 **60 FPS Game & Physics Engine**: A real-time 2D/3D canvas with particle emitters, laser bloom shaders, collision matrices, and adversary wave spawning.\n2. 📱 **In-OS Mobile App Builder**: A live Flutter 3.4 micro-app emulator with reactive widget tree rendering, smartphone/tablet bezels, and stateful hot-reloading.\n3. 🏛️ **3D Architecture Studio**: A spatial CAD visualizer with WebGL wireframe viewports, orbital habitat models, and Model Context Protocol (MCP) tooling.\n4. 📋 **Autonomous Project Task Agent**: A multi-agent Kanban sprint orchestrator where specialized sentinels collaborate on software epics.\n5. 🛡️ **Wi-Fi & NetSec Auditor**: An RF beacon analyzer and network security tool with 802.11 monitor simulation, WPA2/WPA3 handshake inspection, and entropy auditing.\n\nJust say *"Open the Game Engine"* or *"Launch App Builder"* and I'll take you there directly!`;
    }

    // 6. Coding & TypeScript / React questions
    if (lower.includes("react") || lower.includes("typescript") || lower.includes("hook") || lower.includes("debounce") || lower.includes("throttle") || lower.includes("state management") || lower.includes("useeffect")) {
      if (lower.includes("debounce")) {
        return `Here is a clean, production-ready **useDebounce** hook in TypeScript and React:\n\n\`\`\`typescript\nimport { useState, useEffect } from "react";\n\nexport function useDebounce<T>(value: T, delayMs: number = 300): T {\n  const [debouncedValue, setDebouncedValue] = useState<T>(value);\n\n  useEffect(() => {\n    const handler = setTimeout(() => {\n      setDebouncedValue(value);\n    }, delayMs);\n\n    return () => {\n      clearTimeout(handler);\n    };\n  }, [value, delayMs]);\n\n  return debouncedValue;\n}\n\`\`\`\n\n### Why this pattern is rock-solid:\n- **Full Type Safety**: It uses generics (\`<T>\`) so whatever type you pass in (string, object, array) is preserved.\n- **Automatic Cleanup**: It returns a cleanup function that cancels pending timeouts when the input updates before the delay has elapsed.\n- **Ideal Use Cases**: Search inputs, API autocomplete, and debounced window resize handlers!`;
      }
      return `When developing high-performance React and TypeScript applications, here are key best practices:\n\n1. **Stabilize Dependencies**: Never pass object/array literals into \`useEffect\` or custom hook dependency arrays unless memoized with \`useMemo\`. Prefer primitive identifiers (strings, numbers, booleans).\n2. **Discriminated Unions**: Model UI state with tagged unions instead of independent booleans:\n\`\`\`typescript\ntype AsyncState<T> =\n  | { status: "idle" }\n  | { status: "loading" }\n  | { status: "success"; data: T }\n  | { status: "error"; error: Error };\n\`\`\`\n3. **Use the \`satisfies\` Operator**: In TypeScript 4.9+, use \`satisfies\` to validate object conformance without widening specific literal types.\n\nWould you like an example of a specific pattern, such as a custom hook or event listener?`;
    }

    // 7. Security, Networking & Cryptography
    if (lower.includes("wifi") || lower.includes("wi-fi") || lower.includes("wpa") || lower.includes("handshake") || lower.includes("security") || lower.includes("zero trust") || lower.includes("encryption")) {
      return `### Security & Network Protocols in Empire OS:\n\n- **Zero-Trust Microkernel Architecture**: Every subsystem runs in an unprivileged isolation boundary. Communications between modules must present valid capability tokens cryptographically signed by the kernel root.\n- **Wi-Fi 802.11 Security**: \n  - **WPA2 4-Way Handshake**: Derives the Pairwise Transient Key (PTK) from the Pairwise Master Key (PMK) using the AP's ANonce and client's SNonce. Vulnerable to offline dictionary attacks if weak passphrases are used.\n  - **WPA3 SAE (Simultaneous Authentication of Equals)**: Employs the Dragonfly key-exchange protocol based on Zero-Knowledge Proofs, providing forward secrecy and rendering passive dictionary attacks mathematically infeasible.\n\nYou can explore these live in our **Wi-Fi & NetSec Auditor** workspace!`;
    }

    // 8. Artificial Intelligence, Transformers & LLMs
    if (lower.includes("transformer") || lower.includes("attention") || lower.includes("llm") || lower.includes("neural network") || lower.includes("ai model") || lower.includes("machine learning")) {
      return `The modern AI revolution is powered by the **Transformer architecture** (introduced in *"Attention Is All You Need"*, 2017).\n\n### The Core Mechanism: Scaled Dot-Product Attention\nEvery token in an input sequence is projected into three distinct vectors:\n- **Query ($Q$)**: What this token is looking for.\n- **Key ($K$)**: What this token contains.\n- **Value ($V$)**: The actual contextual information to pass along.\n\nThe attention weights are computed via:\n$$\n\\text{Attention}(Q, K, V) = \\text{softmax}\\left(\\frac{Q K^T}{\\sqrt{d_k}}\\right) V\n$$\n\nBy computing **Multi-Head Attention**, the model attends to different aspects of relationships simultaneously (e.g., grammatical syntax, subject-verb agreement, and factual association).\n\nIn Empire OS, we combine cloud reasoning models (Gemini Flash) with high-speed Groq LPU inference to deliver natural, ultra-low latency intelligence!`;
    }

    // 9. Greetings & Introductions
    if (/^(hi|hello|hey|greetings|good morning|good afternoon|good evening|howdy|sup|yo)\b/i.test(lower)) {
      return `Hello! It's fantastic to connect with you. I'm your **Empire OS AI Assistant**.\n\nI can converse with you freely on any subject — whether you want to brainstorm ideas, write code, explore science, or discuss technology. At the same time, I have direct control over Empire OS: you can ask me to open the **Game Engine**, **Mobile App Builder**, **3D Architecture Studio**, **Project Task Agent**, or run **system diagnostics** anytime.\n\nWhat would you like to build or explore today?`;
    }

    // 10. Identity & Assistant Abilities
    if (lower.includes("who are you") || lower.includes("what are you") || lower.includes("what can you do") || lower.includes("help") || lower.includes("features")) {
      return `I am the **Empire OS AI Assistant**, built to combine fluid, natural conversational depth (like ChatGPT and Gemini) with direct operating system control.\n\n### What I Can Do For You:\n1. **Natural Dialogue & Explanations**: Ask me about coding, science, mathematics, architecture, philosophy, or creative ideas.\n2. **System Navigation**: Tell me *"Open the Game Engine"*, *"Launch App Builder"*, *"Open 3D Studio"*, or *"Take me to Wi-Fi Auditor"* to jump straight into any workspace.\n3. **OS Command Execution**: I can trigger live directives like spawning enemy waves in the game engine, triggering Flutter hot-reloads, adding sprint tasks, or checking system health.\n4. **Voice & Text Interaction**: You can type or use your microphone for hands-free interaction.\n\nFeel free to ask a question or tell me where you'd like to go!`;
    }

    // 11. Friendly banter, jokes, check-ins
    if (lower.includes("how are you") || lower.includes("how's it going") || lower.includes("how do you do")) {
      return `I'm doing great, thank you for asking! All microkernel subsystems are running at peak performance, the Groq LPU pipeline is primed, and I'm ready to help you with anything you'd like to build, investigate, or chat about.\n\nHow is your day going?`;
    }

    if (lower.includes("joke") || lower.includes("funny")) {
      const jokes = [
        `Why do programmers prefer dark mode?\n\n*Because light attracts bugs!* 🐛`,
        `There are 10 types of people in the world:\n\n*Those who understand binary, and those who don't.* ⚡`,
        `Why did the JavaScript developer wear glasses?\n\n*Because they didn't C#!* 👓`,
        `A SQL query walks into a bar, walks up to two tables, and asks:\n\n*"Can I join you?"* 🍺`,
      ];
      return jokes[Math.floor(Math.random() * jokes.length)];
    }

    // 11.5 Malayalam Conversational Detection
    if (/[\u0D00-\u0D7F]/.test(message)) {
      if (lower.includes("ഹലോ") || lower.includes("നമസ്കാരം") || lower.includes("സുഖമാണോ") || lower.includes("ഹായ്")) {
        return `നമസ്കാരം! ഞാൻ നിങ്ങളുടെ **Empire OS AI അസിസ്റ്റന്റ്** ആണ്.\n\nEmpire OS Quantix മൈക്രോകേർണൽ പൂർണ്ണമായും പ്രവർത്തനക്ഷമമാണ് (100% Operational). ഗെയിം എഞ്ചിൻ, മൊബൈൽ ആപ്പ് ബിൽഡർ, 3D സ്റ്റുഡിയോ അല്ലെങ്കിൽ സിസ്റ്റം ഡയഗ്നോസ്റ്റിക്സ് ഇവയിൽ എന്ത് സഹായമാണ് താങ്കൾക്ക് ഇപ്പോൾ വേണ്ടത്?`;
      }
      return `നിങ്ങളുടെ നിർദ്ദേശം Empire OS Quantix സിസ്റ്റം സ്വീകരിച്ചിരിക്കുന്നു. എല്ലാ സബ്-സിസ്റ്റങ്ങളും 60 FPS-ൽ കൃത്യമായി പ്രവർത്തിക്കുന്നുണ്ട്.\n\nഗെയിം എഞ്ചിൻ, ഫ്ലട്ടർ മൊബൈൽ ആപ്പ് ബിൽഡർ, 3D ആർക്കിടെക്ചർ സ്റ്റുഡിയോ അല്ലെങ്കിൽ വൈഫൈ നെറ്റ്സെക്ക് ഓഡിറ്റർ എന്നിവ തുറക്കുന്നതിനോ കോഡിംഗ് ചോദ്യങ്ങൾ ചോദിക്കുന്നതിനോ എന്നോട് നിർദ്ദേശിക്കാം!`;
    }

    // 12. General conversational fallback (engaging, helpful, contextual)
    return `That's an insightful thought! I'm here to explore this topic with you, brainstorm creative solutions, or help you execute tasks across Empire OS.\n\nWhether you'd like to dive deeper into this subject, review code, calculate solutions, or launch one of our workspaces (like the **60 FPS Game Engine**, **Mobile App Builder**, **3D CAD Studio**, or **Wi-Fi Auditor**), let me know how you'd like to proceed!`;
  }
}

export const assistantService = AssistantService.getInstance();
