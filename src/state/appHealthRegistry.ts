// File: src/state/appHealthRegistry.ts
// Shared metadata and types for every Empire OS workspace tab and System & Guardian module.

export type TabHealthStatus =
  | "active"
  | "healthy"
  | "incomplete"
  | "missing_api"
  | "simulated"
  | "degraded"
  | "crashed";

export type TabGroup = "workspace" | "system_hub";

export interface TabHealthEntry {
  key: string;
  label: string;
  group: TabGroup;
  status: TabHealthStatus;
  active?: boolean;
  summary: string;
  missingFeatures: string[];
  supportedActions: string[];
  lastError?: string;
  lastErrorAt?: string;
  lastVisitedAt?: string;
  lastAction?: string;
}

export interface ClientHealthReport {
  activeWorkspace: string;
  activeTabKey: string;
  gameBrainTab: "game" | "brain";
  hubOpen: boolean;
  hubSection: string;
  hubAdvancedModule: string | null;
  crashedTabs: Record<string, { message: string; at: string }>;
  recentErrors: Array<{ tabKey: string; message: string; at: string }>;
  tabActions: Record<string, string>;
  visitedAt: Record<string, string>;
}

export interface AppHealthSnapshot {
  timestamp: string;
  activeTabKey: string;
  overallSummary: {
    total: number;
    healthy: number;
    incomplete: number;
    missingApi: number;
    simulated: number;
    crashed: number;
  };
  environment?: {
    geminiConfigured: boolean;
    groqConfigured: boolean;
    openaiConfigured: boolean;
    ffmpegAvailable: boolean;
    ffprobeAvailable: boolean;
    adbAvailable: boolean;
    fastApiAvailable: boolean;
    uptimeSeconds: number;
  };
  tabs: TabHealthEntry[];
}

export const INITIAL_TAB_REGISTRY: TabHealthEntry[] = [
  // Primary User Workspaces
  {
    key: "ai_assistant",
    label: "Jarvis AI Assistant",
    group: "workspace",
    status: "healthy",
    summary: "Unified Jarvis voice orb, direct audio comprehension (English/Malayalam/Manglish), TTS, and OS command routing.",
    missingFeatures: [],
    supportedActions: ["chat", "voice_audio", "navigate", "execute_action", "check_health"],
  },
  {
    key: "app_builder",
    label: "App Builder",
    group: "workspace",
    status: "healthy",
    summary: "Multi-file project builder supporting index.html, style.css, app.js, and components, file tree explorer, live sandbox preview, and downloadable .zip project export via JSZip.",
    missingFeatures: [],
    supportedActions: ["open", "set_prompt", "generate_app", "reset"],
  },
  {
    key: "design_helper",
    label: "Design Helper",
    group: "workspace",
    status: "healthy",
    summary: "Generates sanitized SVG logos, icons, social banners, font pairings, and color palettes via Gemini Flash.",
    missingFeatures: ["Vector SVG/HTML output only (no raster photorealistic image generation)."],
    supportedActions: ["open", "set_prompt", "generate_design"],
  },
  {
    key: "trading_assistant",
    label: "Trading Assistant",
    group: "workspace",
    status: "healthy",
    summary: "Chart screenshot vision analysis, position-size risk calculator, and market news summaries.",
    missingFeatures: ["Live web search grounding may fall back to general educational drivers on free tier; no brokerage order execution."],
    supportedActions: ["open", "set_news_query", "fetch_news"],
  },
  {
    key: "video_tools",
    label: "Video Tools",
    group: "workspace",
    status: "healthy",
    summary: "Client-side video trimmer (WebM export), AI SRT subtitle generator, and script/hooks writer.",
    missingFeatures: ["Browser trimmer exports WebM (not MP4); no AI video rendering or TTS voice-over inside this tab."],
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
    missingFeatures: ["Graph nodes are hardcoded static data (not persisted to SQLite/vector DB); mentions Ollama/Groq nodes conceptually."],
    supportedActions: ["open"],
  },

  // System & Guardian Hub Modules
  {
    key: "guardian",
    label: "System Guardian",
    group: "system_hub",
    status: "healthy",
    summary: "Manual system health scan and human-in-the-loop AI repair approval queue (polling off by default).",
    missingFeatures: [],
    supportedActions: ["open", "run_diagnostics"],
  },
  {
    key: "diagnostics",
    label: "System Diagnostics",
    group: "system_hub",
    status: "healthy",
    summary: "Backend runtime checks, Gemini ping, EventBus pulse, and full diagnostic sweep.",
    missingFeatures: [],
    supportedActions: ["open", "run_diagnostics"],
  },
  {
    key: "pillars",
    label: "4 Pillars Dashboard",
    group: "system_hub",
    status: "healthy",
    summary: "Legacy dashboard overview tying EventBus logs, agent status, and quick task triggers.",
    missingFeatures: [],
    supportedActions: ["open"],
  },
  {
    key: "jarvis",
    label: "Jarvis Core",
    group: "system_hub",
    status: "healthy",
    summary: "Legacy Jarvis command center routing console.",
    missingFeatures: [],
    supportedActions: ["open"],
  },
  {
    key: "agent",
    label: "AI Agent (Step Planner)",
    group: "system_hub",
    status: "healthy",
    summary: "Hierarchical multi-step MasterBrain plan generator with consent gating.",
    missingFeatures: ["Step execution uses mock/simulated capability responses for hardware avionics actions."],
    supportedActions: ["open"],
  },
  {
    key: "netsec",
    label: "Wi-Fi NetSec Auditor",
    group: "system_hub",
    status: "simulated",
    summary: "802.11 network monitor interface, WPA2/WPA3 handshake viewer, and entropy audit UI.",
    missingFeatures: ["Uses simulated scan/handshake data because container has no raw Wi-Fi monitor hardware or nmap/aircrack."],
    supportedActions: ["open"],
  },
  {
    key: "api_status",
    label: "API & Model Manager",
    group: "system_hub",
    status: "incomplete",
    summary: "Shows backend provider status and console streaming.",
    missingFeatures: ["GROQ_API_KEY and OPENAI_API_KEY are not configured; Groq redirects to Gemini Flash and OpenAI is a null shim."],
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
          label: "Instagram Viral Reels Studio",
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
      "Winning product research via aiProviderManager, exact Profit Margin & RTO calculator, 4-beat Malayalam product Reel scripts with one-click Send to Video Studio, and Instagram Graph API publishing/scheduling with manual download.",
    missingFeatures: [
      "Instagram publishing needs INSTAGRAM_ACCESS_TOKEN and INSTAGRAM_ACCOUNT_ID in .env plus a public HTTPS PUBLIC_BASE_URL.",
    ],
    supportedActions: ["open", "research_products", "calculate_profit", "generate_reel_script", "open_publish"],
  },
  {
    key: "mobile_simulator",
    label: "Mobile Simulator (Flutter)",
    group: "system_hub",
    status: "incomplete",
    summary: "Simulated Flutter phone/tablet preview and build factory UI.",
    missingFeatures: ["adb is not installed in container; real Android device install/run cannot execute here."],
    supportedActions: ["open", "flutter_hot_reload"],
  },
  {
    key: "arch_studio_3d",
    label: "2D-to-3D Architectural Studio",
    group: "workspace",
    status: "healthy",
    summary: "2D Floor Plan to 3D Cutaway & Photorealistic Exterior Studio with Gemini Vision, Three.js WebGL, real .obj/.gltf/.glb/.stl CAD model loading, and Pollinations Flux.",
    missingFeatures: [],
    supportedActions: ["open", "set_mode", "parse_floorplan", "generate_exterior"],
  },
  {
    key: "cgi_assembly_studio",
    label: "3D CGI Assembly Studio",
    group: "workspace",
    status: "healthy",
    summary: "Procedural PBR Three.js 12-second vehicle assembly studio with highway motion streaks, welding sparks, Web Audio synthesizer, AI Scene Director, 60fps video export, and Malayalam Video Studio bridge.",
    missingFeatures: [],
    supportedActions: ["open", "play", "pause", "replay", "set_preset", "set_camera", "set_aspect", "direct_scene", "export_video", "send_to_video_studio"],
  },
  {
    key: "google_flow",
    label: "Google Flow Studio",
    group: "workspace",
    status: "healthy",
    summary: "FLOW_ENGINE: ONLINE — Hybrid Veo Video & Imagen/Flux Frame Studio with Local Python Flow Bridge (127.0.0.1:8787), Gemini Helium prompt enhancer, free Canvas motion clips, 3D Assembly import, and Malayalam Video Studio JSON bridge.",
    missingFeatures: [
      "Cloud Veo/Nano Banana models require a paid Gemini API key or the local Python google-flow bridge at http://127.0.0.1:8787.",
    ],
    supportedActions: ["open", "set_prompt", "set_mode", "set_aspect", "set_camera", "enhance_prompt", "generate_video", "generate_frame", "import_cgi_prompt", "send_to_malayalam_studio"],
  },
  {
    key: "project_agent",
    label: "Project Task Agent",
    group: "system_hub",
    status: "healthy",
    summary: "Kanban tasks, evolution goals, and autonomy work-loop backed by SQLite.",
    missingFeatures: [],
    supportedActions: ["open", "create_sprint_task"],
  },
  {
    key: "hud",
    label: "Avionics HUD",
    group: "system_hub",
    status: "simulated",
    summary: "Tactical flight HUD reticle & simulated Mach/altitude/shield telemetry.",
    missingFeatures: ["Telemetry values (Mach, altitude, heading) are simulated demo metrics."],
    supportedActions: ["open"],
  },
  {
    key: "eventbus",
    label: "EventBus Logs",
    group: "system_hub",
    status: "healthy",
    summary: "Displays backend event stream logs and agent status.",
    missingFeatures: [],
    supportedActions: ["open"],
  },
  {
    key: "archmap",
    label: "Architecture Map",
    group: "system_hub",
    status: "healthy",
    summary: "Static visual map of Empire OS subsystems and layers.",
    missingFeatures: [],
    supportedActions: ["open"],
  },
  {
    key: "capabilities",
    label: "Capability Registry",
    group: "system_hub",
    status: "healthy",
    summary: "Lists registered RPC actions and executes /api/app/build.",
    missingFeatures: [],
    supportedActions: ["open"],
  },
  {
    key: "security",
    label: "Security Sandbox",
    group: "system_hub",
    status: "simulated",
    summary: "Audit logs, KMS rotation, air-gap state, and sandbox simulation endpoints.",
    missingFeatures: ["Sandbox execution and TPM/KMS hardware attestation are software simulations."],
    supportedActions: ["open"],
  },
  {
    key: "tests",
    label: "Prompt Regression",
    group: "system_hub",
    status: "healthy",
    summary: "Runs prompt regression test suite via /api/tests/run-prompt-tests.",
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
  {
    key: "benchmarks",
    label: "Learning Benchmarks",
    group: "system_hub",
    status: "healthy",
    summary: "Autonomic intelligence KPIs, inference benchmarks, self-healing rate, and neural learning progression.",
    missingFeatures: [],
    supportedActions: ["open"],
  },
];

export function computeOverallSummary(tabs: TabHealthEntry[]) {
  return {
    total: tabs.length,
    healthy: tabs.filter((t) => t.status === "healthy" || t.status === "active").length,
    incomplete: tabs.filter((t) => t.status === "incomplete" || t.status === "degraded").length,
    missingApi: tabs.filter((t) => t.status === "missing_api").length,
    simulated: tabs.filter((t) => t.status === "simulated").length,
    crashed: tabs.filter((t) => t.status === "crashed").length,
  };
}
