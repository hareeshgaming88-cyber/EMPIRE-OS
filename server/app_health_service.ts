// File: server/app_health_service.ts
// Centralized backend health & capability truth monitor feeding real-time tab status to Main AI (Jarvis).

import { execSync } from "child_process";
import { empireKernel } from "../core/empire_kernel";
import { videoRenderingEngine } from "../core/vision/video_rendering_engine";

export type ServerTabStatus =
  | "active"
  | "healthy"
  | "incomplete"
  | "missing_api"
  | "simulated"
  | "degraded"
  | "crashed";

export interface ServerTabEntry {
  key: string;
  label: string;
  group: "workspace" | "system_hub";
  status: ServerTabStatus;
  active?: boolean;
  summary: string;
  missingFeatures: string[];
  supportedActions: string[];
  lastError?: string;
  lastErrorAt?: string;
  lastAction?: string;
}

export interface ClientHealthSnapshotInput {
  activeWorkspace?: string;
  activeTabKey?: string;
  gameBrainTab?: string;
  hubOpen?: boolean;
  hubSection?: string;
  hubAdvancedModule?: string | null;
  crashedTabs?: Record<string, { message: string; at: string }>;
  recentErrors?: Array<{ tabKey: string; message: string; at: string }>;
  tabActions?: Record<string, string>;
  tabs?: Array<{
    key: string;
    status?: string;
    lastError?: string;
    lastAction?: string;
    active?: boolean;
  }>;
}

interface BinaryProbeCache {
  checkedAt: number;
  ffmpegAvailable: boolean;
  ffprobeAvailable: boolean;
  adbAvailable: boolean;
  fastApiAvailable: boolean;
}

function isKeySet(name: string): boolean {
  const val = (process.env[name] || "").trim();
  if (!val) return false;
  if (val.startsWith("MY_") || val === "your_key_here") return false;
  return val.length > 8;
}

function commandExists(cmd: string): boolean {
  try {
    execSync(`which ${cmd}`, { stdio: "ignore", timeout: 2000 });
    return true;
  } catch {
    return false;
  }
}

function pythonModuleExists(mod: string): boolean {
  try {
    execSync(`python3 -c "import ${mod}"`, { stdio: "ignore", timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

class AppHealthService {
  private static instance: AppHealthService;
  private probeCache: BinaryProbeCache | null = null;
  private clientCrashes = new Map<string, { message: string; at: string }>();
  private clientErrors = new Map<string, { message: string; at: string }>();
  private lastKnownActiveTab = "ai_assistant";

  public static getInstance(): AppHealthService {
    if (!AppHealthService.instance) {
      AppHealthService.instance = new AppHealthService();
    }
    return AppHealthService.instance;
  }

  public probeBinaries(force = false): BinaryProbeCache {
    const now = Date.now();
    if (!force && this.probeCache && now - this.probeCache.checkedAt < 60_000) {
      return this.probeCache;
    }
    this.probeCache = {
      checkedAt: now,
      ffmpegAvailable: commandExists("ffmpeg"),
      ffprobeAvailable: commandExists("ffprobe"),
      adbAvailable: commandExists("adb"),
      fastApiAvailable: pythonModuleExists("fastapi"),
    };
    return this.probeCache;
  }

  public recordClientReport(report: {
    tabKey: string;
    status: "crashed" | "recovered" | "error";
    message?: string;
    activeTabKey?: string;
  }) {
    const key = String(report.tabKey || "").toLowerCase().trim();
    if (report.activeTabKey) {
      this.lastKnownActiveTab = String(report.activeTabKey).toLowerCase().trim();
    }
    if (!key) return;
    const now = new Date().toISOString();
    if (report.status === "crashed") {
      this.clientCrashes.set(key, { message: String(report.message || "Unhandled crash").slice(0, 400), at: now });
      this.clientErrors.set(key, { message: String(report.message || "Unhandled crash").slice(0, 400), at: now });
    } else if (report.status === "recovered") {
      this.clientCrashes.delete(key);
    } else if (report.status === "error") {
      this.clientErrors.set(key, { message: String(report.message || "Runtime error").slice(0, 400), at: now });
    }
  }

  public getSnapshot(clientSnapshot?: ClientHealthSnapshotInput | null) {
    const bins = this.probeBinaries(false);
    const geminiConfigured = isKeySet("GEMINI_API_KEY");
    const groqConfigured = isKeySet("GROQ_API_KEY");
    const openaiConfigured = isKeySet("OPENAI_API_KEY");
    const kernelHealth = empireKernel.getHealthState();

    let videoStatus: { ffmpegAvailable?: boolean; engineReady?: boolean } = {};
    try {
      videoStatus = videoRenderingEngine.getPipelineStatus() as any;
    } catch {
      videoStatus = {};
    }

    const activeTabKey = (
      clientSnapshot?.activeTabKey ||
      clientSnapshot?.activeWorkspace ||
      this.lastKnownActiveTab ||
      "ai_assistant"
    )
      .toLowerCase()
      .trim();

    // Merge server-cached client crashes with inline clientSnapshot crashes
    const mergedCrashes = new Map<string, { message: string; at: string }>(this.clientCrashes);
    if (clientSnapshot?.crashedTabs && typeof clientSnapshot.crashedTabs === "object") {
      for (const [k, v] of Object.entries(clientSnapshot.crashedTabs)) {
        if (v && v.message) {
          mergedCrashes.set(k.toLowerCase().trim(), {
            message: String(v.message).slice(0, 400),
            at: String(v.at || new Date().toISOString()),
          });
        }
      }
    }
    if (Array.isArray(clientSnapshot?.tabs)) {
      for (const t of clientSnapshot.tabs) {
        if (t?.key && t.status === "crashed") {
          mergedCrashes.set(t.key.toLowerCase().trim(), {
            message: String(t.lastError || "Reported crashed by client").slice(0, 400),
            at: new Date().toISOString(),
          });
        }
      }
    }

    const baseTabs: ServerTabEntry[] = [
      {
        key: "ai_assistant",
        label: "Jarvis AI Assistant",
        group: "workspace",
        status: geminiConfigured ? "healthy" : "missing_api",
        summary: geminiConfigured
          ? "Unified Jarvis voice orb, direct audio comprehension (EN/ML/Manglish), TTS, and live OS control."
          : "Missing GEMINI_API_KEY — falls back to limited local offline replies.",
        missingFeatures: geminiConfigured ? [] : ["GEMINI_API_KEY not configured"],
        supportedActions: ["chat", "voice_audio", "navigate", "execute_action", "check_health"],
      },
      {
        key: "app_builder",
        label: "App Builder",
        group: "workspace",
        status: geminiConfigured ? "healthy" : "missing_api",
        summary: geminiConfigured
          ? "Multi-file web project builder (index.html, style.css, app.js, components) with file tree explorer, live sandbox preview, and JSZip .zip export via Gemini Flash."
          : "Multi-file editor & ZIP export work offline; AI generation requires GEMINI_API_KEY.",
        missingFeatures: geminiConfigured ? [] : ["GEMINI_API_KEY not configured"],
        supportedActions: ["open", "set_prompt", "generate_app", "reset"],
      },
      {
        key: "design_helper",
        label: "Design Helper",
        group: "workspace",
        status: geminiConfigured ? "healthy" : "missing_api",
        summary: geminiConfigured
          ? "Sanitized SVG logos, icons, social banners, font pairings, and color palettes via Gemini Flash."
          : "Requires GEMINI_API_KEY to generate design kits.",
        missingFeatures: [
          "Vector SVG/HTML output only (no photorealistic raster image generation).",
          ...(geminiConfigured ? [] : ["GEMINI_API_KEY not configured"]),
        ],
        supportedActions: ["open", "set_prompt", "generate_design"],
      },
      {
        key: "trading_assistant",
        label: "Trading Assistant",
        group: "workspace",
        status: geminiConfigured ? "healthy" : "missing_api",
        summary: geminiConfigured
          ? "Chart screenshot vision analysis, position-size risk calculator, and market news summaries."
          : "Risk calculator works offline; chart vision & news require GEMINI_API_KEY.",
        missingFeatures: [
          "Free-tier web grounding may fall back to general educational drivers; no brokerage execution.",
          ...(geminiConfigured ? [] : ["GEMINI_API_KEY not configured"]),
        ],
        supportedActions: ["open", "set_news_query", "fetch_news"],
      },
      {
        key: "video_tools",
        label: "Video Tools",
        group: "workspace",
        status: geminiConfigured ? "healthy" : "degraded",
        summary: "Browser-local video trimmer (WebM export), AI SRT subtitles, and AI script/hooks writer.",
        missingFeatures: [
          "Local trimmer exports WebM (not MP4); no AI video rendering or neural TTS in this tab.",
          ...(geminiConfigured ? [] : ["AI script/SRT endpoints require GEMINI_API_KEY"]),
        ],
        supportedActions: ["open", "set_script_topic", "generate_script", "set_subtitle_lang"],
      },
      {
        key: "game_engine",
        label: "Game Engine",
        group: "workspace",
        status: "healthy",
        summary: "60 FPS 2D Canvas shooter with keyboard/touch controls, laser bloom, enemy waves, shield, and particle explosions.",
        missingFeatures: ["No sound effects or high-score persistence yet."],
        supportedActions: ["open", "spawn_wave", "speed_boost", "reset_game", "pause", "resume"],
      },
      {
        key: "second_brain",
        label: "Second Brain",
        group: "workspace",
        status: "simulated",
        summary: "Interactive knowledge graph canvas with pan/zoom/node dragging and search.",
        missingFeatures: ["Uses hardcoded static nodes (not connected to live SQLite or vector DB memory)."],
        supportedActions: ["open"],
      },
      {
        key: "guardian",
        label: "System Guardian",
        group: "system_hub",
        status: "healthy",
        summary: "Manual health scan and human-in-the-loop AI repair approval queue (polling OFF by default).",
        missingFeatures: [],
        supportedActions: ["open", "run_diagnostics"],
      },
      {
        key: "diagnostics",
        label: "System Diagnostics",
        group: "system_hub",
        status: "healthy",
        summary: `Kernel lifecycle: ${kernelHealth.lifecycleState}, uptime ${kernelHealth.uptimeSeconds}s. Includes Gemini ping & EventBus pulse.`,
        missingFeatures: [],
        supportedActions: ["open", "run_diagnostics"],
      },
      {
        key: "pillars",
        label: "4 Pillars Dashboard",
        group: "system_hub",
        status: "healthy",
        summary: "Overview dashboard aggregating EventBus logs, agent status, and quick task runs.",
        missingFeatures: [],
        supportedActions: ["open"],
      },
      {
        key: "jarvis",
        label: "Jarvis Core",
        group: "system_hub",
        status: "healthy",
        summary: "Command center interface routing requests across Empire OS modules.",
        missingFeatures: [],
        supportedActions: ["open"],
      },
      {
        key: "agent",
        label: "AI Agent (Step Planner)",
        group: "system_hub",
        status: geminiConfigured ? "healthy" : "degraded",
        summary: "Multi-step MasterBrain planner with operator consent dialog.",
        missingFeatures: ["Hardware avionics step executions use simulated responses."],
        supportedActions: ["open"],
      },
      {
        key: "netsec",
        label: "Wi-Fi NetSec Auditor",
        group: "system_hub",
        status: "simulated",
        summary: "802.11 monitor UI, WPA2/WPA3 handshake viewer, and entropy auditor.",
        missingFeatures: ["Simulated scan/handshake data (no raw Wi-Fi monitor hardware or nmap/aircrack in container)."],
        supportedActions: ["open"],
      },
      {
        key: "api_status",
        label: "API & Model Manager",
        group: "system_hub",
        status: "incomplete",
        summary: `Active cloud provider: ${geminiConfigured ? "Gemini Flash (free tier)" : "NONE"}. Groq configured: ${groqConfigured ? "YES" : "NO (redirects to Gemini)"}. OpenAI configured: ${openaiConfigured ? "YES" : "NO (null shim)"}.`,
        missingFeatures: [
          ...(!groqConfigured ? ["GROQ_API_KEY missing (groq_service redirects to Gemini Flash)"] : []),
          ...(!openaiConfigured ? ["OPENAI_API_KEY missing (openai_service is a null shim)"] : []),
          ...(!bins.fastApiAvailable ? ["Python FastAPI backend dependencies not installed in container"] : []),
        ],
        supportedActions: ["open"],
      },
      {
        key: "settings",
        label: "Settings",
        group: "system_hub",
        status: "healthy",
        summary: "Theme, power profile, and workspace preferences persisted to /data & localStorage.",
        missingFeatures: [],
        supportedActions: ["open"],
      },
      {
        key: "video_studio",
        label: "AI Video Studio (Malayalam Cinema)",
        group: "workspace",
        status: "healthy",
        summary:
          "100% ACTIVE: Malayalam Photorealistic Cinema Studio with strict Narration/VisualPrompt separation, free Pollinations.ai 1080p/4K visuals, Ken Burns motion + crossfades, glitch-free buffered Gemini Neural Malayalam (ml-IN) WAV voiceover, mood BGM, and 1080p/4K MediaRecorder export.",
        missingFeatures: [],
        supportedActions: ["open", "clear_project", "set_prompt", "plan_story", "generate_story", "play_reel", "export_video"],
      },
      {
        key: "meesho_studio",
        label: "Meesho Affiliate & Dropshipping Growth Studio",
        group: "workspace",
        status: "healthy",
        summary:
          "Winning product research via aiProviderManager, exact Profit Margin & RTO calculator, 4-beat Malayalam product Reel scripts with Send to Video Studio, and Instagram Graph API publishing/scheduling with manual download.",
        missingFeatures: [
          "Instagram publishing requires INSTAGRAM_ACCESS_TOKEN and INSTAGRAM_ACCOUNT_ID in .env plus a public HTTPS PUBLIC_BASE_URL.",
        ],
        supportedActions: ["open", "research_products", "calculate_profit", "generate_reel_script", "open_publish"],
      },
      {
        key: "mobile_simulator",
        label: "Mobile Simulator (Flutter)",
        group: "system_hub",
        status: "incomplete",
        summary: "Flutter phone/tablet preview UI and factory build controls.",
        missingFeatures: bins.adbAvailable
          ? ["Flutter device build pipeline partially configured"]
          : ["adb is NOT installed in this container — real Android device deployment cannot execute."],
        supportedActions: ["open", "flutter_hot_reload"],
      },
      {
        key: "arch_studio_3d",
        label: "2D-to-3D Architectural Studio",
        group: "system_hub",
        status: "healthy",
        summary: "WebGL Three.js 2D Floor Plan to 3D Cutaway & Exterior Elevation Studio with Gemini Vision spatial parsing, real .obj/.gltf/.glb/.stl CAD mesh import, and Pollinations Flux exterior rendering.",
        missingFeatures: [],
        supportedActions: ["open", "set_mode", "parse_floorplan", "generate_exterior"],
      },
      {
        key: "cgi_assembly_studio",
        label: "3D CGI Assembly Studio",
        group: "workspace",
        status: "healthy",
        summary: "Procedural PBR Three.js 12-second vehicle assembly studio with highway reflections, golden welding sparks, zero-MP3 Web Audio synthesizer, AI Scene Director (/api/cgi/scene-director), 60fps MediaRecorder export, and Malayalam Video Studio bridge.",
        missingFeatures: [],
        supportedActions: ["open", "play", "pause", "replay", "set_preset", "set_camera", "set_aspect", "direct_scene", "export_video", "send_to_video_studio"],
      },
      {
        key: "google_flow",
        label: "Google Flow Studio",
        group: "workspace",
        status: "healthy",
        summary: "FLOW_ENGINE: ONLINE — Hybrid execution engine supporting local Python google-flow bridge (http://127.0.0.1:8787) and cloud fallback (Gemini Helium enhancer + Pollinations Flux), with JSON bridge to Malayalam Video Studio.",
        missingFeatures: [
          "Cloud Veo/Nano Banana require a paid Gemini API key or running the local Python bridge.",
        ],
        supportedActions: ["open", "set_prompt", "set_mode", "set_aspect", "set_camera", "enhance_prompt", "generate_video", "generate_frame", "import_cgi_prompt", "send_to_malayalam_studio"],
      },
      {
        key: "project_agent",
        label: "Project Task Agent",
        group: "system_hub",
        status: "healthy",
        summary: "Kanban sprint tasks, evolution goals, and autonomy work-loop backed by SQLite.",
        missingFeatures: [],
        supportedActions: ["open", "create_sprint_task"],
      },
      {
        key: "hud",
        label: "Avionics HUD",
        group: "system_hub",
        status: "simulated",
        summary: "Tactical flight HUD reticle and demo telemetry readout.",
        missingFeatures: ["Mach, altitude, heading, and shield telemetry are simulated demo numbers."],
        supportedActions: ["open"],
      },
      {
        key: "eventbus",
        label: "EventBus Logs",
        group: "system_hub",
        status: "healthy",
        summary: "Inter-module event logs and agent status viewer.",
        missingFeatures: [],
        supportedActions: ["open"],
      },
      {
        key: "archmap",
        label: "Architecture Map",
        group: "system_hub",
        status: "healthy",
        summary: "Interactive architecture diagram of Empire OS layers.",
        missingFeatures: [],
        supportedActions: ["open"],
      },
      {
        key: "capabilities",
        label: "Capability Registry",
        group: "system_hub",
        status: "healthy",
        summary: "Lists registered RPC actions and runs /api/app/build.",
        missingFeatures: [],
        supportedActions: ["open"],
      },
      {
        key: "security",
        label: "Security Sandbox",
        group: "system_hub",
        status: "simulated",
        summary: "Audit logs, KMS rotation, air-gap state, and sandbox simulator.",
        missingFeatures: ["TPM/KMS attestation and sandbox execution are software simulations."],
        supportedActions: ["open"],
      },
      {
        key: "tests",
        label: "Prompt Regression",
        group: "system_hub",
        status: "healthy",
        summary: "Runs prompt regression tests via /api/tests/run-prompt-tests.",
        missingFeatures: [],
        supportedActions: ["open"],
      },
      {
        key: "bundle",
        label: "Handoff Bundle",
        group: "system_hub",
        status: "healthy",
        summary: "Browse and export project handoff bundle files.",
        missingFeatures: [],
        supportedActions: ["open"],
      },
    ];

    const tabs: ServerTabEntry[] = baseTabs.map((tab) => {
      const crash = mergedCrashes.get(tab.key);
      const err = this.clientErrors.get(tab.key);
      const action = clientSnapshot?.tabActions?.[tab.key];
      return {
        ...tab,
        active: tab.key === activeTabKey,
        status: crash ? "crashed" : tab.status,
        lastError: crash?.message || err?.message,
        lastErrorAt: crash?.at || err?.at,
        lastAction: action,
      };
    });

    const overallSummary = {
      total: tabs.length,
      healthy: tabs.filter((t) => t.status === "healthy" || t.status === "active").length,
      incomplete: tabs.filter((t) => t.status === "incomplete" || t.status === "degraded").length,
      missingApi: tabs.filter((t) => t.status === "missing_api").length,
      simulated: tabs.filter((t) => t.status === "simulated").length,
      crashed: tabs.filter((t) => t.status === "crashed").length,
    };

    return {
      timestamp: new Date().toISOString(),
      activeTabKey,
      overallSummary,
      environment: {
        geminiConfigured,
        groqConfigured,
        openaiConfigured,
        ffmpegAvailable: bins.ffmpegAvailable,
        ffprobeAvailable: bins.ffprobeAvailable,
        adbAvailable: bins.adbAvailable,
        fastApiAvailable: bins.fastApiAvailable,
        uptimeSeconds: kernelHealth.uptimeSeconds,
      },
      tabs,
    };
  }

  /**
   * Produces a compact, authoritative live status block for Jarvis's system_instruction.
   * Ensures the AI NEVER claims an incomplete, simulated, missing-API, or crashed tab is fully ready.
   */
  public formatHealthContextForAI(clientSnapshot?: ClientHealthSnapshotInput | null): string {
    const snap = this.getSnapshot(clientSnapshot);
    const crashed = snap.tabs.filter((t) => t.status === "crashed");
    const incomplete = snap.tabs.filter((t) => t.status === "incomplete" || t.status === "degraded");
    const missingApi = snap.tabs.filter((t) => t.status === "missing_api");
    const simulated = snap.tabs.filter((t) => t.status === "simulated");
    const healthy = snap.tabs.filter((t) => t.status === "healthy");

    const lines: string[] = [
      `LIVE EMPIRE OS TAB HEALTH SNAPSHOT (${snap.timestamp}):`,
      `- Active Tab Right Now: ${snap.activeTabKey}`,
      `- Environment: GEMINI_API_KEY=${snap.environment.geminiConfigured ? "SET" : "MISSING"}, GROQ_API_KEY=${snap.environment.groqConfigured ? "SET" : "MISSING"}, OPENAI_API_KEY=${snap.environment.openaiConfigured ? "SET" : "MISSING"}, ffmpeg=${snap.environment.ffmpegAvailable ? "YES" : "NO"}, adb=${snap.environment.adbAvailable ? "YES" : "NO"}, fastapi=${snap.environment.fastApiAvailable ? "YES" : "NO"}`,
      `- Summary: ${snap.overallSummary.healthy} healthy, ${snap.overallSummary.incomplete} incomplete/degraded, ${snap.overallSummary.missingApi} missing_api, ${snap.overallSummary.simulated} simulated, ${snap.overallSummary.crashed} crashed (of ${snap.overallSummary.total} total tabs/modules).`,
    ];

    if (crashed.length > 0) {
      lines.push(`- CRASHED TABS (report immediately & honestly!):`);
      for (const t of crashed) {
        lines.push(`  * ${t.key} (${t.label}): CRASHED — "${t.lastError || "Unknown error"}"`);
      }
    } else {
      lines.push(`- CRASHED TABS: None.`);
    }

    if (missingApi.length > 0) {
      lines.push(`- MISSING API TABS: ${missingApi.map((t) => `${t.key} (${t.missingFeatures.join("; ")})`).join(" | ")}`);
    }

    if (incomplete.length > 0) {
      lines.push(`- INCOMPLETE / PARTIAL TABS (be completely honest about limitations!):`);
      for (const t of incomplete) {
        lines.push(`  * ${t.key} (${t.label}): ${t.summary}${t.missingFeatures.length ? ` Missing: ${t.missingFeatures.join("; ")}` : ""}`);
      }
    }

    if (simulated.length > 0) {
      lines.push(`- SIMULATED / DEMO-DATA TABS: ${simulated.map((t) => `${t.key} (${t.label}: ${t.missingFeatures[0] || "simulated"})`).join(" | ")}`);
    }

    lines.push(`- HEALTHY TABS: ${healthy.map((t) => t.key).join(", ")}`);
    lines.push(
      `ACTIONABLE IN-TAB CONTROLS (emit ACTION JSON when user asks to navigate or act):\n` +
      `  * app_builder: open, set_prompt, generate_app, reset\n` +
      `  * design_helper: open, set_prompt, generate_design\n` +
      `  * trading_assistant: open, set_news_query, fetch_news\n` +
      `  * video_tools: open, set_script_topic, generate_script, set_subtitle_lang\n` +
      `  * video_studio: open, set_prompt, plan_story, generate_story, play_reel, export_video\n` +
      `  * google_flow: open, set_prompt, set_mode, set_aspect, set_camera, enhance_prompt, generate_video, generate_frame, import_cgi_prompt, send_to_malayalam_studio\n` +
      `  * meesho_studio: open, research_products, calculate_profit, generate_reel_script, open_publish\n` +
      `  * game_engine: open, spawn_wave, speed_boost, reset_game, pause, resume\n` +
      `  * project_agent: open, create_sprint_task\n` +
      `  * mobile_simulator: open, flutter_hot_reload\n` +
      `  * Any other tab key (second_brain, guardian, diagnostics, pillars, jarvis, agent, netsec, api_status, settings, arch_studio_3d, hud, eventbus, archmap, capabilities, security, tests, bundle): open`
    );

    return lines.join("\n");
  }
}

export const appHealthService = AppHealthService.getInstance();
