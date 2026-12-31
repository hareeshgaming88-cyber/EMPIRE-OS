// File: src/components/CyberpunkDesktopOs.tsx
import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AppWindow,
  Box,
  Boxes,
  BrainCircuit,
  CheckCircle2,
  CheckSquare,
  Clapperboard,
  Clock,
  Code2,
  Cpu,
  FileCheck,
  Film,
  FolderTree,
  Gamepad2,
  Gauge,
  Hexagon,
  Layers,
  LayoutGrid,
  Maximize2,
  MessageSquare,
  Minimize2,
  Palette,
  Radio,
  Scissors,
  Server,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  ShoppingBag,
  Sparkles,
  TrendingUp,
  Wifi,
  Wrench,
  X,
} from "lucide-react";
import { NormalAppChat } from "./NormalAppChat";
import { AppBuilderTab } from "./studio/AppBuilderTab";
import { DesignHelperTab } from "./studio/DesignHelperTab";
import { TradingAssistantTab } from "./studio/TradingAssistantTab";
import { VideoToolsTab } from "./studio/VideoToolsTab";
import { VideoCharacterStudio } from "./VideoCharacterStudio";
import { MeeshoGrowthStudio } from "./studio/MeeshoGrowthStudio";
import { GameCanvasEngine } from "./GameCanvasEngine";
import { SecondBrainDashboard } from "../interface/SecondBrainDashboard";
import { ProjectTaskAgentView } from "./ProjectTaskAgentView";
import { MobileSimulatorView } from "./MobileSimulatorView";
import { JarvisAutoRepairHud } from "./JarvisAutoRepairHud";
import { SystemDiagnosticsView } from "./SystemDiagnosticsView";
import { WiFiAuditorView } from "../interface/WiFiAuditorView";
import { HUDView } from "./HUDView";
import { HybridBackendConsole } from "./HybridBackendConsole";
import { EmpireDashboardV3 } from "./EmpireDashboardV3";
import { SecuritySandboxView } from "./SecuritySandboxView";
import { RealtimeEventBusPanel } from "./RealtimeEventBusPanel";
import { ArchitectureMapView } from "./ArchitectureMapView";
import { CapabilityRegistryView } from "./CapabilityRegistryView";
import { PromptRegressionView } from "./PromptRegressionView";
import { HandoffBundleBrowser } from "./HandoffBundleBrowser";
import { LearningBenchmarkDashboard } from "./LearningBenchmarkDashboard";
import {
  DEFAULT_USER_SETTINGS,
  loadCachedSettings,
  NormalAppSettings,
  saveCachedSettings,
  UserSettings,
} from "./NormalAppSettings";
import { ErrorBoundary } from "./ErrorBoundary";
import { ConsentModal } from "./ConsentModal";
import { HolographicArcReactorCore } from "./MainAiParticleFace";
import { useAppHealth } from "../context/AppHealthContext";
import { subscribeTabActions } from "../state/appActionBus";
import { systemPowerMonitor, PowerState } from "../power/system_power_monitor";
import { HealingIncident, selfHealingService } from "../services/selfHealingService";
import { TelemetryData, UserConsentRequest } from "../types/empire";

const ArchitecturalStudio3D = lazy(() =>
  import("./ArchitecturalStudio3D").then((m) => ({ default: m.ArchitecturalStudio3D }))
);
const CgiAssemblyStudio = lazy(() =>
  import("./CgiAssemblyStudio").then((m) => ({ default: m.CgiAssemblyStudio }))
);
const GoogleFlowStudio = lazy(() =>
  import("./GoogleFlowStudio").then((m) => ({ default: m.GoogleFlowStudio }))
);

export type WindowCategory = "creative" | "engineering" | "system";

export interface DesktopWindow {
  id: string;
  healthKey: string;
  title: string;
  shortLabel: string;
  hudTag: string;
  category: WindowCategory;
  glow: string;
  icon: React.ComponentType<{ className?: string; style?: React.CSSProperties }>;
  isOpen: boolean;
  isMinimized: boolean;
  isMaximized: boolean;
  zIndex: number;
  position: { x: number; y: number };
  size: { width: number; height: number };
}

interface CircularRingProps {
  value: number;
  label: string;
  sublabel: string;
  strokeColor: string;
}

const HudRadialGauge: React.FC<CircularRingProps> = ({
  value,
  label,
  sublabel,
  strokeColor,
}) => {
  const clamped = Math.max(0, Math.min(100, value));
  const r = 23;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return (
    <div className="flex flex-col items-center text-center gap-1">
      <div className="relative w-16 h-16 flex items-center justify-center">
        <svg className="w-16 h-16 -rotate-90 drop-shadow-[0_0_8px_rgba(0,240,255,0.3)]" viewBox="0 0 60 60">
          <circle
            cx="30"
            cy="30"
            r={r + 4}
            fill="none"
            stroke="rgba(0, 240, 255, 0.22)"
            strokeWidth="1"
            strokeDasharray="2 4"
          />
          <circle cx="30" cy="30" r={r} fill="none" stroke="rgba(6, 24, 48, 0.9)" strokeWidth="4.5" />
          <circle
            cx="30"
            cy="30"
            r={r}
            fill="none"
            stroke={strokeColor}
            strokeWidth="4.5"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={offset}
            className="transition-all duration-500"
          />
        </svg>
        <span className="absolute text-[11px] font-mono-tech font-bold text-cyan-50 tabular-nums">
          {clamped}%
        </span>
      </div>
      <span className="text-[10px] font-semibold text-cyan-100 leading-tight">{label}</span>
      <span className="text-[9px] font-mono-tech text-cyan-400/80">{sublabel}</span>
    </div>
  );
};

interface TelemetryBarProps {
  label: string;
  value: number;
  barColor: string;
}

const HudTelemetryBar: React.FC<TelemetryBarProps> = ({ label, value, barColor }) => {
  const clamped = Math.max(4, Math.min(100, value));
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-[10px] font-mono-tech">
        <span className="text-cyan-200/85">{label}</span>
        <span className="text-[#00F0FF] tabular-nums font-semibold">{Math.round(clamped)}%</span>
      </div>
      <div className="h-2 w-full bg-[#020617]/90 border border-cyan-500/30 p-[1px] jarvis-hud-chamfer-sm overflow-hidden">
        <div
          className="h-full transition-all duration-700 ease-out"
          style={{
            width: `${clamped}%`,
            background: `linear-gradient(90deg, #3B82F6 0%, ${barColor} 100%)`,
            boxShadow: `0 0 10px ${barColor}`,
          }}
        />
      </div>
    </div>
  );
};

const CORE_DOCK_IDS = [
  "jarvis",
  "app_builder",
  "design_helper",
  "trading_assistant",
  "video_studio",
  "meesho_studio",
  "video_tools",
  "arch_studio_3d",
  "cgi_assembly_studio",
  "google_flow",
  "game_engine",
  "second_brain",
];

const INITIAL_WINDOWS: Record<string, DesktopWindow> = {
  jarvis: {
    id: "jarvis",
    healthKey: "ai_assistant",
    title: "JARVIS Master Brain",
    shortLabel: "Jarvis Core",
    hudTag: "CORE-01",
    category: "creative",
    glow: "#00F0FF",
    icon: MessageSquare,
    isOpen: true,
    isMinimized: false,
    isMaximized: false,
    zIndex: 105,
    position: { x: 26, y: 18 },
    size: { width: 760, height: 615 },
  },
  app_builder: {
    id: "app_builder",
    healthKey: "app_builder",
    title: "Multi-File App Builder",
    shortLabel: "App Builder",
    hudTag: "BUILD-02",
    category: "creative",
    glow: "#10B981",
    icon: Code2,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 68, y: 28 },
    size: { width: 880, height: 625 },
  },
  design_helper: {
    id: "design_helper",
    healthKey: "design_helper",
    title: "Design Helper (SVG & Brand Kit)",
    shortLabel: "Design",
    hudTag: "DSGN-03",
    category: "creative",
    glow: "#818CF8",
    icon: Palette,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 88, y: 34 },
    size: { width: 860, height: 620 },
  },
  trading_assistant: {
    id: "trading_assistant",
    healthKey: "trading_assistant",
    title: "AI Market Research & Paper-Trading Studio",
    shortLabel: "Trading",
    hudTag: "TRDE-04",
    category: "creative",
    glow: "#34D399",
    icon: TrendingUp,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 104, y: 40 },
    size: { width: 880, height: 625 },
  },
  video_studio: {
    id: "video_studio",
    healthKey: "video_studio",
    title: "Instagram Viral Storytelling & 4K Reels Studio",
    shortLabel: "Video Studio",
    hudTag: "REEL-05",
    category: "creative",
    glow: "#38BDF8",
    icon: Clapperboard,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 84, y: 24 },
    size: { width: 880, height: 635 },
  },
  meesho_studio: {
    id: "meesho_studio",
    healthKey: "meesho_studio",
    title: "Meesho Affiliate & Dropshipping Growth Studio",
    shortLabel: "Meesho Growth",
    hudTag: "SHOP-10",
    category: "creative",
    glow: "#F97316",
    icon: ShoppingBag,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 96, y: 30 },
    size: { width: 940, height: 640 },
  },
  video_tools: {
    id: "video_tools",
    healthKey: "video_tools",
    title: "Video Tools (Trimmer, SRT & Scripts)",
    shortLabel: "Video Tools",
    hudTag: "CLIP-06",
    category: "creative",
    glow: "#0EA5E9",
    icon: Scissors,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 118, y: 44 },
    size: { width: 860, height: 620 },
  },
  arch_studio_3d: {
    id: "arch_studio_3d",
    healthKey: "arch_studio_3d",
    title: "2D-to-3D Architectural & Exterior Studio",
    shortLabel: "3D Studio",
    hudTag: "CAD-07",
    category: "creative",
    glow: "#3B82F6",
    icon: Boxes,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 74, y: 26 },
    size: { width: 920, height: 640 },
  },
  cgi_assembly_studio: {
    id: "cgi_assembly_studio",
    healthKey: "cgi_assembly_studio",
    title: "3D CGI Assembly Studio",
    shortLabel: "CGI Studio",
    hudTag: "CGI-11",
    category: "creative",
    glow: "#00F0FF",
    icon: Box,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 64, y: 22 },
    size: { width: 980, height: 660 },
  },
  google_flow: {
    id: "google_flow",
    healthKey: "google_flow",
    title: "Google Flow Studio (Veo & Imagen)",
    shortLabel: "Google Flow",
    hudTag: "FLOW-12",
    category: "creative",
    glow: "#38BDF8",
    icon: Film,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 82, y: 28 },
    size: { width: 1020, height: 680 },
  },
  game_engine: {
    id: "game_engine",
    healthKey: "game_engine",
    title: "60 FPS Game & Physics Engine",
    shortLabel: "Game Engine",
    hudTag: "GAME-08",
    category: "engineering",
    glow: "#F59E0B",
    icon: Gamepad2,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 120, y: 38 },
    size: { width: 820, height: 615 },
  },
  second_brain: {
    id: "second_brain",
    healthKey: "second_brain",
    title: "Second Brain Knowledge Graph",
    shortLabel: "Second Brain",
    hudTag: "MIND-09",
    category: "engineering",
    glow: "#A855F7",
    icon: Hexagon,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 132, y: 46 },
    size: { width: 880, height: 620 },
  },
  project_agent: {
    id: "project_agent",
    healthKey: "project_agent",
    title: "Autonomous Project Task Agent",
    shortLabel: "Task Agent",
    hudTag: "TASK-13",
    category: "engineering",
    glow: "#10B981",
    icon: CheckSquare,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 146, y: 36 },
    size: { width: 900, height: 625 },
  },
  mobile_simulator: {
    id: "mobile_simulator",
    healthKey: "mobile_simulator",
    title: "Mobile Simulator (Flutter)",
    shortLabel: "Mobile Sim",
    hudTag: "MOBL-14",
    category: "engineering",
    glow: "#38BDF8",
    icon: Smartphone,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 156, y: 40 },
    size: { width: 900, height: 635 },
  },
  diagnostics: {
    id: "diagnostics",
    healthKey: "diagnostics",
    title: "System Diagnostics & Self-Healing",
    shortLabel: "Diagnostics",
    hudTag: "DIAG-15",
    category: "system",
    glow: "#00F0FF",
    icon: Activity,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 112, y: 32 },
    size: { width: 880, height: 625 },
  },
  hud: {
    id: "hud",
    healthKey: "hud",
    title: "Avionics Tactical HUD",
    shortLabel: "Avionics HUD",
    hudTag: "AVIO-13",
    category: "system",
    glow: "#00F0FF",
    icon: Gauge,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 130, y: 42 },
    size: { width: 860, height: 615 },
  },
  netsec: {
    id: "netsec",
    healthKey: "netsec",
    title: "Wi-Fi NetSec Auditor",
    shortLabel: "NetSec",
    hudTag: "NSEC-14",
    category: "system",
    glow: "#F43F5E",
    icon: Wifi,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 140, y: 48 },
    size: { width: 880, height: 620 },
  },
  api_status: {
    id: "api_status",
    healthKey: "api_status",
    title: "Hybrid API & Model Manager",
    shortLabel: "API Status",
    hudTag: "MODL-15",
    category: "system",
    glow: "#34D399",
    icon: Server,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 150, y: 50 },
    size: { width: 860, height: 615 },
  },
  pillars: {
    id: "pillars",
    healthKey: "pillars",
    title: "4 Pillars Executive Dashboard",
    shortLabel: "4 Pillars",
    hudTag: "PILR-16",
    category: "system",
    glow: "#6366F1",
    icon: BrainCircuit,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 96, y: 30 },
    size: { width: 920, height: 635 },
  },
  security: {
    id: "security",
    healthKey: "security",
    title: "Security Sandbox & KMS Enclave",
    shortLabel: "Security",
    hudTag: "SECR-17",
    category: "system",
    glow: "#F43F5E",
    icon: ShieldAlert,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 164, y: 54 },
    size: { width: 860, height: 610 },
  },
  eventbus: {
    id: "eventbus",
    healthKey: "eventbus",
    title: "Realtime EventBus Logs",
    shortLabel: "EventBus",
    hudTag: "EBUS-18",
    category: "system",
    glow: "#00F0FF",
    icon: Radio,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 170, y: 58 },
    size: { width: 840, height: 600 },
  },
  archmap: {
    id: "archmap",
    healthKey: "archmap",
    title: "System Architecture Map",
    shortLabel: "Arch Map",
    hudTag: "AMAP-19",
    category: "system",
    glow: "#38BDF8",
    icon: Layers,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 112, y: 36 },
    size: { width: 900, height: 625 },
  },
  capabilities: {
    id: "capabilities",
    healthKey: "capabilities",
    title: "Capability Registry & RPC Console",
    shortLabel: "Capabilities",
    hudTag: "CAPS-20",
    category: "system",
    glow: "#818CF8",
    icon: AppWindow,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 126, y: 44 },
    size: { width: 880, height: 615 },
  },
  tests: {
    id: "tests",
    healthKey: "tests",
    title: "Prompt Regression Suite",
    shortLabel: "Prompt Tests",
    hudTag: "TEST-21",
    category: "system",
    glow: "#10B981",
    icon: FileCheck,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 140, y: 48 },
    size: { width: 840, height: 600 },
  },
  bundle: {
    id: "bundle",
    healthKey: "bundle",
    title: "Handoff Bundle Browser",
    shortLabel: "Bundle",
    hudTag: "BNDL-22",
    category: "system",
    glow: "#FBBF24",
    icon: FolderTree,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 152, y: 52 },
    size: { width: 860, height: 610 },
  },
  benchmarks: {
    id: "benchmarks",
    healthKey: "benchmarks",
    title: "Self-Learning Benchmark Dashboard",
    shortLabel: "Benchmarks",
    hudTag: "BNCH-23",
    category: "system",
    glow: "#38BDF8",
    icon: Cpu,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 162, y: 46 },
    size: { width: 880, height: 615 },
  },
  settings: {
    id: "settings",
    healthKey: "settings",
    title: "Empire OS Settings & Power Profile",
    shortLabel: "Settings",
    hudTag: "CONF-24",
    category: "system",
    glow: "#94A3B8",
    icon: Settings,
    isOpen: false,
    isMinimized: false,
    isMaximized: false,
    zIndex: 101,
    position: { x: 176, y: 54 },
    size: { width: 800, height: 600 },
  },
};

function resolveWindowId(rawTarget: string): string | null {
  const k = (rawTarget || "").toLowerCase().trim();
  const map: Record<string, string> = {
    ai_assistant: "jarvis",
    jarvis: "jarvis",
    assistant: "jarvis",
    chat: "jarvis",
    home: "jarvis",
    app_builder: "app_builder",
    studio: "app_builder",
    ai_studio: "app_builder",
    design_helper: "design_helper",
    design: "design_helper",
    trading_assistant: "trading_assistant",
    trading: "trading_assistant",
    video_studio: "video_studio",
    ai_video_studio: "video_studio",
    character_studio: "video_studio",
    meesho_studio: "meesho_studio",
    meesho: "meesho_studio",
    meesho_growth: "meesho_studio",
    meesho_growth_studio: "meesho_studio",
    affiliate_studio: "meesho_studio",
    dropshipping: "meesho_studio",
    dropshipping_studio: "meesho_studio",
    growth_studio: "meesho_studio",
    video_tools: "video_tools",
    video: "video_tools",
    arch_studio_3d: "arch_studio_3d",
    "3d_studio": "arch_studio_3d",
    cgi_assembly_studio: "cgi_assembly_studio",
    cgi_studio: "cgi_assembly_studio",
    assembly_studio: "cgi_assembly_studio",
    cgi_assembly: "cgi_assembly_studio",
    bus_assembly: "cgi_assembly_studio",
    "3d_cgi": "cgi_assembly_studio",
    google_flow: "google_flow",
    flow: "google_flow",
    flow_studio: "google_flow",
    flow_engine: "google_flow",
    veo: "google_flow",
    imagen: "google_flow",
    game_engine: "game_engine",
    game: "game_engine",
    second_brain: "second_brain",
    project_agent: "project_agent",
    mobile_simulator: "mobile_simulator",
    diagnostics: "diagnostics",
    guardian: "diagnostics",
    hud: "hud",
    blueprint: "hud",
    netsec: "netsec",
    wifi: "netsec",
    api_status: "api_status",
    hybrid_backend: "api_status",
    hybrid: "api_status",
    pillars: "pillars",
    empire_v3: "pillars",
    security: "security",
    eventbus: "eventbus",
    archmap: "archmap",
    capabilities: "capabilities",
    tests: "tests",
    bundle: "bundle",
    benchmarks: "benchmarks",
    settings: "settings",
    agent: "project_agent",
    brain: "second_brain",
  };
  return map[k] || (INITIAL_WINDOWS[k] ? k : null);
}

type SystemSettingsTabId =
  | "diagnostics"
  | "security"
  | "eventbus"
  | "benchmarks"
  | "telemetry"
  | "developer"
  | "preferences";

type DeveloperSubTabId =
  | "api_status"
  | "pillars"
  | "archmap"
  | "capabilities"
  | "tests"
  | "bundle";

function resolveSystemSettingsTarget(rawTarget: string): {
  tab: SystemSettingsTabId;
  devSubTab?: DeveloperSubTabId;
  securitySubTab?: "sandbox" | "netsec";
} | null {
  const k = (rawTarget || "").toLowerCase().trim();
  if (k === "diagnostics" || k === "guardian" || k === "system_diagnostics") {
    return { tab: "diagnostics" };
  }
  if (k === "security" || k === "security_sandbox") {
    return { tab: "security", securitySubTab: "sandbox" };
  }
  if (k === "netsec" || k === "wifi") {
    return { tab: "security", securitySubTab: "netsec" };
  }
  if (k === "eventbus" || k === "event_bus") {
    return { tab: "eventbus" };
  }
  if (k === "benchmarks" || k === "benchmark") {
    return { tab: "benchmarks" };
  }
  if (k === "telemetry" || k === "hud" || k === "blueprint") {
    return { tab: "telemetry" };
  }
  if (k === "settings" || k === "preferences") {
    return { tab: "preferences" };
  }
  if (k === "api_status" || k === "hybrid_backend" || k === "hybrid") {
    return { tab: "developer", devSubTab: "api_status" };
  }
  if (k === "pillars" || k === "empire_v3") {
    return { tab: "developer", devSubTab: "pillars" };
  }
  if (k === "archmap") {
    return { tab: "developer", devSubTab: "archmap" };
  }
  if (k === "capabilities") {
    return { tab: "developer", devSubTab: "capabilities" };
  }
  if (k === "tests") {
    return { tab: "developer", devSubTab: "tests" };
  }
  if (k === "bundle") {
    return { tab: "developer", devSubTab: "bundle" };
  }
  return null;
}

export const CyberpunkDesktopOs: React.FC<{
  initialWorkspace?: string;
  onNavigateTarget?: (target: string) => void;
}> = ({ initialWorkspace, onNavigateTarget }) => {
  const { tabs, snapshot, clearTabCrash, refreshBackendHealth, setNavigationState } = useAppHealth();
  const [timeStr, setTimeStr] = useState<string>("");
  const [healthScore, setHealthScore] = useState<number>(100);
  const [incidents, setIncidents] = useState<HealingIncident[]>([]);
  const highestZRef = useRef<number>(110);
  const [isMobile, setIsMobile] = useState<boolean>(
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );
  const [showTelemetryHud, setShowTelemetryHud] = useState<boolean>(false);
  const [showAllToolsDrawer, setShowAllToolsDrawer] = useState<boolean>(false);
  const initialSystemTarget = initialWorkspace ? resolveSystemSettingsTarget(initialWorkspace) : null;
  const [showSystemSettingsModal, setShowSystemSettingsModal] = useState<boolean>(
    Boolean(initialSystemTarget)
  );
  const [systemSettingsTab, setSystemSettingsTab] = useState<SystemSettingsTabId>(
    initialSystemTarget?.tab || "telemetry"
  );
  const [securitySubTab, setSecuritySubTab] = useState<"sandbox" | "netsec">(
    initialSystemTarget?.securitySubTab || "sandbox"
  );
  const [devSubTab, setDevSubTab] = useState<DeveloperSubTabId>(
    initialSystemTarget?.devSubTab || "api_status"
  );
  const [cpuLoad, setCpuLoad] = useState<number>(28);
  const [neuralLoad, setNeuralLoad] = useState<number>(42);
  const [userSettings, setUserSettings] = useState<UserSettings>(() => loadCachedSettings());
  const [powerTelemetry, setPowerTelemetry] = useState<PowerState>(() =>
    systemPowerMonitor.getPowerTelemetry()
  );
  const [hudStatus, setHudStatus] = useState<string>("SYSTEM READY");
  const [hudAlert, setHudAlert] = useState<string | undefined>(undefined);
  const [telemetry, setTelemetry] = useState<TelemetryData>({
    mach: 1.42,
    altitude_ft: 34500,
    airspeed_kts: 820,
    pitch_deg: 4,
    roll_deg: -2,
    heading_deg: 340,
    battery_percent: systemPowerMonitor.getPowerTelemetry().batteryLevelPercent,
    signal_dbm: -42,
    vpn_connected: false,
    shield_percent: 100,
    g_force: 1.1,
    active_target: "WAYPOINT DELTA",
  });

  const [pendingConsent, setPendingConsent] = useState<{
    consent: UserConsentRequest;
    appName: string;
    onApprove: () => void;
  } | null>(null);
  const [windowReloadEpochs, setWindowReloadEpochs] = useState<Record<string, number>>({});

  const navigateFromJarvisRef = useRef<(target: string) => void>(() => {});
  const requestConsentRef = useRef<
    (consent: UserConsentRequest, appName: string, onApprove: () => void) => void
  >((consent, appName, onApprove) => {
    setPendingConsent({ consent, appName, onApprove });
  });

  const [windows, setWindows] = useState<Record<string, DesktopWindow>>(() => {
    const sysTarget = initialWorkspace ? resolveSystemSettingsTarget(initialWorkspace) : null;
    if (sysTarget) return INITIAL_WINDOWS;
    const mapped = initialWorkspace ? resolveWindowId(initialWorkspace) : null;
    if (!mapped || mapped === "jarvis" || !INITIAL_WINDOWS[mapped] || INITIAL_WINDOWS[mapped].category === "system") {
      return INITIAL_WINDOWS;
    }
    return {
      ...INITIAL_WINDOWS,
      [mapped]: { ...INITIAL_WINDOWS[mapped], isOpen: true, zIndex: 108 },
    };
  });

  // Track viewport size for desktop floating windows vs mobile stacked cards
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Hydrate persisted user settings once
  useEffect(() => {
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data?.settings) {
          const merged: UserSettings = { ...DEFAULT_USER_SETTINGS, ...data.settings };
          setUserSettings(merged);
          saveCachedSettings(merged);
          systemPowerMonitor.setPowerProfile(merged.powerProfile);
          setPowerTelemetry(systemPowerMonitor.getPowerTelemetry());
        }
      })
      .catch(() => {});
  }, []);

  const openWindowCount = Object.values(windows).filter((w) => w.isOpen && !w.isMinimized).length;

  // Dynamic live CPU & Neural Load animation driven by active windows
  useEffect(() => {
    const tick = setInterval(() => {
      const baseCpu = 14 + openWindowCount * 7;
      const baseNeural = 24 + openWindowCount * 9;
      setCpuLoad(Math.min(92, Math.max(12, baseCpu + Math.round((Math.random() - 0.45) * 10))));
      setNeuralLoad(Math.min(96, Math.max(18, baseNeural + Math.round((Math.random() - 0.4) * 12))));
    }, 1400);
    return () => clearInterval(tick);
  }, [openWindowCount]);

  // Sync top focused window to centralized AppHealthContext
  useEffect(() => {
    const activeWin = Object.values(windows)
      .filter((w) => w.isOpen && !w.isMinimized)
      .sort((a, b) => b.zIndex - a.zIndex)[0];
    if (activeWin) {
      setNavigationState({
        activeWorkspace: activeWin.healthKey,
        gameBrainTab: activeWin.healthKey === "second_brain" ? "brain" : "game",
        hubOpen: false,
        hubSection: "guardian",
        hubAdvancedModule: null,
      });
    }
  }, [windows, setNavigationState]);

  // Dragging state
  const draggingWinId = useRef<string | null>(null);
  const dragOffset = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  useEffect(() => {
    const updateClock = () => {
      setTimeStr(
        new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    return selfHealingService.subscribe((list) => {
      setIncidents(list);
      setHealthScore(selfHealingService.getSystemHealthScore());
    });
  }, []);

  const openSystemSettingsAt = useCallback(
    (tab: SystemSettingsTabId, opts?: { devSubTab?: DeveloperSubTabId; securitySubTab?: "sandbox" | "netsec" }) => {
      setShowAllToolsDrawer(false);
      setSystemSettingsTab(tab);
      if (opts?.devSubTab) setDevSubTab(opts.devSubTab);
      if (opts?.securitySubTab) setSecuritySubTab(opts.securitySubTab);
      setShowSystemSettingsModal(true);
    },
    []
  );

  const focusWindow = useCallback((id: string) => {
    const sysTarget = resolveSystemSettingsTarget(id);
    if (sysTarget || INITIAL_WINDOWS[id]?.category === "system") {
      openSystemSettingsAt(sysTarget?.tab || "diagnostics", {
        devSubTab: sysTarget?.devSubTab,
        securitySubTab: sysTarget?.securitySubTab,
      });
      return;
    }
    setShowAllToolsDrawer(false);
    setShowSystemSettingsModal(false);
    const nextZ = ++highestZRef.current;
    setWindows((wMap) => {
      if (!wMap[id]) return wMap;
      return {
        ...wMap,
        [id]: {
          ...wMap[id],
          isOpen: true,
          isMinimized: false,
          zIndex: nextZ,
        },
      };
    });
    if (isMobile) {
      window.setTimeout(() => {
        const card = document.querySelector(`[data-window-card="${id}"]`);
        card?.scrollIntoView({ block: "start", behavior: "auto" });
      }, 60);
    }
  }, [openSystemSettingsAt, isMobile]);

  const reloadModuleWindow = useCallback((rawTarget: string) => {
    const mappedId = resolveWindowId(rawTarget);
    if (!mappedId) return;
    focusWindow(mappedId);
    setHudStatus(`CODE PATCH VERIFIED • RELOADING ${mappedId.toUpperCase()}`);
    setWindowReloadEpochs((epochs) => ({
      ...epochs,
      [mappedId]: (epochs[mappedId] || 0) + 1,
    }));
  }, [focusWindow]);

  // Global auto-focus listener: whenever ANY screen triggers Jarvis Autonomous Orchestrator,
  // bring Jarvis Core (`jarvis`) straight to the foreground.
  useEffect(() => {
    return subscribeTabActions("jarvis", (payload) => {
      const act = (payload.action || "").toLowerCase().trim();
      if (act === "focus" || act === "focus_and_run" || act === "run_pipeline") {
        focusWindow("jarvis");
      }
    });
  }, [focusWindow]);

  navigateFromJarvisRef.current = (rawTarget: string) => {
    const sysTarget = resolveSystemSettingsTarget(rawTarget);
    if (sysTarget) {
      openSystemSettingsAt(sysTarget.tab, {
        devSubTab: sysTarget.devSubTab,
        securitySubTab: sysTarget.securitySubTab,
      });
      return;
    }
    const mappedId = resolveWindowId(rawTarget);
    if (mappedId) {
      focusWindow(mappedId);
    } else {
      onNavigateTarget?.(rawTarget);
    }
  };

  const toggleMinimize = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setWindows((wMap) => ({
      ...wMap,
      [id]: { ...wMap[id], isMinimized: !wMap[id].isMinimized },
    }));
  };

  const toggleMaximize = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setWindows((wMap) => ({
      ...wMap,
      [id]: { ...wMap[id], isMaximized: !wMap[id].isMaximized },
    }));
  };

  const closeWindow = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setWindows((wMap) => ({
      ...wMap,
      [id]: { ...wMap[id], isOpen: false },
    }));
  };

  const handleMouseDown = (id: string, e: React.MouseEvent) => {
    if (isMobile) return;
    focusWindow(id);
    draggingWinId.current = id;
    const win = windows[id];
    dragOffset.current = {
      x: e.clientX - win.position.x,
      y: e.clientY - win.position.y,
    };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!draggingWinId.current) return;
      const id = draggingWinId.current;
      const nx = Math.max(0, Math.min(window.innerWidth - 160, e.clientX - dragOffset.current.x));
      const ny = Math.max(8, Math.min(window.innerHeight - 160, e.clientY - dragOffset.current.y));

      setWindows((wMap) => ({
        ...wMap,
        [id]: {
          ...wMap[id],
          position: { x: nx, y: ny },
        },
      }));
    };

    const handleMouseUp = () => {
      draggingWinId.current = null;
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  const handleQuickAvionicsAction = useCallback(async (actionId: string) => {
    if (actionId === "action_vpn") {
      setTelemetry((t) => ({ ...t, vpn_connected: !t.vpn_connected }));
      setHudStatus("VPN TUNNEL TOGGLED");
    } else if (actionId === "action_shields") {
      setTelemetry((t) => ({ ...t, shield_percent: 100 }));
      setHudStatus("SHIELDS HARMONIZED 100%");
    } else if (actionId === "action_telemetry") {
      setHudStatus("AVIONICS RE-CALIBRATED");
    } else if (actionId === "action_route") {
      setTelemetry((t) => ({ ...t, active_target: "VECTOR DELTA (LOCKED)" }));
      setHudStatus("NEW FLIGHT VECTOR LOCKED");
    } else if (actionId === "action_radar") {
      setHudStatus("RADAR PULSE: 0 THREATS");
    }
  }, []);

  const handleExecuteRpc = useCallback(async (appId: string, action: string, params?: any) => {
    const res = await fetch("/api/app/execute", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        app_id: appId,
        action,
        params,
        consent_token: "DIRECT_OPERATOR_INVOKE",
      }),
    });
    return res.json();
  }, []);

  const renderWindowContent = (winId: string) => {
    switch (winId) {
      case "jarvis":
        return (
          <NormalAppChat
            onNavigateToModule={(tab) => navigateFromJarvisRef.current(tab)}
            onReloadModule={reloadModuleWindow}
            onRequestConsent={(consent, appName, onApprove) =>
              requestConsentRef.current(consent, appName, onApprove)
            }
          />
        );
      case "app_builder":
        return <AppBuilderTab />;
      case "design_helper":
        return <DesignHelperTab />;
      case "trading_assistant":
        return <TradingAssistantTab />;
      case "video_studio":
        return <VideoCharacterStudio />;
      case "meesho_studio":
        return (
          <MeeshoGrowthStudio
            onOpenVideoStudio={() => {
              navigateFromJarvisRef.current("video_studio");
            }}
          />
        );
      case "video_tools":
        return <VideoToolsTab />;
      case "arch_studio_3d":
        return (
          <Suspense
            fallback={
              <div className="p-10 text-center text-xs text-cyan-200">
                Initializing 2D-to-3D Architectural Studio...
              </div>
            }
          >
            <ArchitecturalStudio3D />
          </Suspense>
        );
      case "cgi_assembly_studio":
        return (
          <Suspense
            fallback={
              <div className="p-10 text-center text-xs text-cyan-200">
                Initializing 3D CGI Assembly Studio...
              </div>
            }
          >
            <CgiAssemblyStudio
              onOpenVideoStudio={() => {
                navigateFromJarvisRef.current("video_studio");
              }}
              onOpenGoogleFlow={() => {
                navigateFromJarvisRef.current("google_flow");
              }}
            />
          </Suspense>
        );
      case "google_flow":
        return (
          <Suspense
            fallback={
              <div className="p-10 text-center text-xs text-cyan-200">
                Initializing Google Flow Studio...
              </div>
            }
          >
            <GoogleFlowStudio
              onOpenVideoStudio={() => {
                navigateFromJarvisRef.current("video_studio");
              }}
            />
          </Suspense>
        );
      case "game_engine":
        return <GameCanvasEngine />;
      case "second_brain":
        return <SecondBrainDashboard />;
      case "project_agent":
        return <ProjectTaskAgentView />;
      case "mobile_simulator":
        return <MobileSimulatorView />;
      case "diagnostics":
        return (
          <div className="space-y-5">
            <JarvisAutoRepairHud />
            <SystemDiagnosticsView
              onNavigateToModule={(mod) => navigateFromJarvisRef.current(mod)}
            />
          </div>
        );
      case "hud":
        return (
          <HUDView
            hudTitle="EMPIRE OS AVIONICS HUD"
            hudStatus={hudStatus}
            activeAlert={hudAlert}
            telemetry={telemetry}
            onQuickAction={handleQuickAvionicsAction}
            isAiProcessing={false}
          />
        );
      case "netsec":
        return (
          <WiFiAuditorView
            onNavigateToModule={(mod) => navigateFromJarvisRef.current(mod)}
          />
        );
      case "api_status":
        return (
          <HybridBackendConsole
            onNavigateModule={(mod) => navigateFromJarvisRef.current(mod)}
            preferredProvider={userSettings.provider}
          />
        );
      case "pillars":
        return (
          <EmpireDashboardV3
            onNavigateToModule={(mod) => navigateFromJarvisRef.current(mod)}
            onOpenVoice={() => focusWindow("jarvis")}
          />
        );
      case "security":
        return <SecuritySandboxView />;
      case "eventbus":
        return <RealtimeEventBusPanel />;
      case "archmap":
        return <ArchitectureMapView onReturnToHud={() => focusWindow("jarvis")} />;
      case "capabilities":
        return <CapabilityRegistryView onExecuteRpc={handleExecuteRpc} />;
      case "tests":
        return <PromptRegressionView />;
      case "bundle":
        return <HandoffBundleBrowser />;
      case "benchmarks":
        return <LearningBenchmarkDashboard />;
      case "settings":
        return (
          <NormalAppSettings
            onToggleBlueprintMode={() => focusWindow("hud")}
            currentHudLayout={userSettings.hudLayout}
            onSettingsUpdated={(next) => {
              setUserSettings(next);
              saveCachedSettings(next);
            }}
            powerTelemetry={powerTelemetry}
            onRefreshPower={() => setPowerTelemetry(systemPowerMonitor.getPowerTelemetry())}
          />
        );
      default:
        return null;
    }
  };

  const getWindowHealthBadge = (healthKey: string) => {
    const entry = tabs.find((t) => t.key === healthKey);
    const status = entry?.status || "healthy";
    if (status === "crashed") {
      return {
        dotClass: "bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.9)]",
        title: `Crashed: ${entry?.lastError || "Error detected"}`,
      };
    }
    if (status === "incomplete" || status === "degraded") {
      return {
        dotClass: "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]",
        title: `${entry?.label || healthKey}: Partial`,
      };
    }
    return {
      dotClass: "bg-[#00F0FF] shadow-[0_0_8px_rgba(0,240,255,0.95)]",
      title: `${entry?.label || healthKey}: Healthy`,
    };
  };

  const dockItems = useMemo(() => {
    const core = CORE_DOCK_IDS.map((id) => windows[id]).filter(
      (w): w is DesktopWindow => Boolean(w) && w.category !== "system"
    );
    const dynamicUserOpen = Object.values(windows).filter(
      (w) => !CORE_DOCK_IDS.includes(w.id) && w.category !== "system" && w.isOpen
    );
    return [...core, ...dynamicUserOpen];
  }, [windows]);

  const allWindowsList = useMemo(() => Object.values(windows), [windows]);
  const creativeModules = useMemo(() => allWindowsList.filter((w) => w.category === "creative"), [allWindowsList]);
  const engineeringModules = useMemo(() => allWindowsList.filter((w) => w.category === "engineering"), [allWindowsList]);
  const userFacingModules = useMemo(
    () => [...creativeModules, ...engineeringModules],
    [creativeModules, engineeringModules]
  );

  const healthyPct = Math.round(
    (snapshot.overallSummary.healthy / Math.max(1, snapshot.overallSummary.total)) * 100
  );
  const aiModelReadiness = snapshot.environment?.geminiConfigured === false ? 55 : 100;

  const handleQuickDiagnostics = () => {
    openSystemSettingsAt("diagnostics");
    void selfHealingService.runAutoRepairAll();
    void refreshBackendHealth();
  };

  const openWindowsList = Object.values(windows).filter((w) => w.isOpen && !w.isMinimized);
  const topWindowId = [...openWindowsList].sort((a, b) => b.zIndex - a.zIndex)[0]?.id || "";

  return (
    <div className="fixed inset-0 overflow-hidden bg-[#020617] font-sans text-cyan-50 select-none">
      {/* HOLOGRAPHIC BACKGROUND: Deep Space Navy + Cyan Hexagonal Grid + Perspective Floor + Circuit Traces */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_38%,rgba(0,240,255,0.12)_0%,rgba(59,130,246,0.06)_35%,#020617_78%)] pointer-events-none" />

      <svg
        className="absolute inset-0 w-full h-full opacity-[0.13] pointer-events-none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <pattern id="jarvisHexGrid" width="56" height="96" patternUnits="userSpaceOnUse">
            <path
              d="M28 0 L56 16 L56 48 L28 64 L0 48 L0 16 Z M28 64 L56 80 M28 64 L0 80 M0 80 L28 96 L56 80"
              fill="none"
              stroke="#00F0FF"
              strokeWidth="0.7"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#jarvisHexGrid)" />
      </svg>

      <div className="absolute inset-x-0 bottom-0 h-[42vh] overflow-hidden opacity-35 pointer-events-none [mask-image:linear-gradient(to_top,black_15%,transparent_100%)]">
        <div className="w-full h-full jarvis-perspective-grid" />
      </div>

      <svg
        className="absolute inset-0 w-full h-full opacity-25 pointer-events-none"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
      >
        <g stroke="#00F0FF" strokeWidth="1" fill="none">
          <path d="M0 160 H180 L220 200 H420" strokeOpacity="0.45" />
          <circle cx="420" cy="200" r="3" fill="#00F0FF" />
          <path d="M1440 240 H1210 L1165 285 H980" strokeOpacity="0.4" />
          <circle cx="980" cy="285" r="3" fill="#3B82F6" />
          <path d="M0 680 H210 L255 635 H460" strokeOpacity="0.35" />
          <circle cx="460" cy="635" r="3" fill="#00F0FF" />
          <path d="M1440 720 H1180 L1130 670 H920" strokeOpacity="0.4" />
          <circle cx="920" cy="670" r="3" fill="#00F0FF" />
        </g>
      </svg>

      <div className="absolute inset-0 flex items-center justify-center opacity-20 pointer-events-none">
        <HolographicArcReactorCore mode="idle" size={440} ambient={true} />
      </div>

      {/* Viewport Corner Sci-Fi Bracket Frames */}
      <div className="pointer-events-none fixed top-14 left-3 w-7 h-7 border-t-2 border-l-2 border-[#00F0FF]/65 z-40" />
      <div className="pointer-events-none fixed top-14 right-3 w-7 h-7 border-t-2 border-r-2 border-[#00F0FF]/65 z-40" />
      <div className="pointer-events-none fixed bottom-20 left-3 w-7 h-7 border-b-2 border-l-2 border-[#00F0FF]/65 z-40" />
      <div className="pointer-events-none fixed bottom-20 right-3 w-7 h-7 border-b-2 border-r-2 border-[#00F0FF]/65 z-40" />

      {/* TOP HOLOGRAPHIC STATUS HUD BAR */}
      <header className="absolute top-0 inset-x-0 h-12 bg-[#020617]/90 backdrop-blur-xl border-b border-cyan-400/40 flex items-center justify-between px-2.5 sm:px-6 gap-2 z-50 shadow-[0_4px_24px_rgba(0,240,255,0.14)]">
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <div className="w-7 h-7 jarvis-hud-chamfer-sm bg-cyan-500/15 border border-[#00F0FF] flex items-center justify-center text-[#00F0FF] shadow-[0_0_12px_rgba(0,240,255,0.45)] shrink-0">
            <Cpu className="w-4 h-4" />
          </div>
          <span className="font-hud font-bold tracking-wider sm:tracking-widest text-[11px] sm:text-sm text-[#00F0FF] neon-glow-cyan whitespace-nowrap shrink-0">
            EMPIRE OS<span className="hidden sm:inline"> // JARVIS</span>
          </span>
          <span className="hidden md:inline-flex items-center gap-2 text-[11px] font-mono-tech text-cyan-200/80 whitespace-nowrap shrink-0">
            <span>ARC CORE ONLINE · HEALTH {healthScore}% · {userFacingModules.length} APPS</span>
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 text-xs font-mono-tech text-cyan-100 shrink-0">
          <button
            type="button"
            onClick={() => setShowAllToolsDrawer((prev) => !prev)}
            className={`min-h-[34px] sm:min-h-0 flex items-center gap-1.5 px-2.5 sm:px-3 py-1 jarvis-hud-chamfer-sm border transition-all cursor-pointer whitespace-nowrap touch-manipulation ${
              showAllToolsDrawer
                ? "bg-cyan-500/25 border-[#00F0FF] text-white"
                : "bg-blue-500/15 hover:bg-blue-500/25 border-blue-400/45 text-cyan-200"
            }`}
            aria-label="All Tools"
          >
            <LayoutGrid className="w-3.5 h-3.5 text-[#00F0FF]" />
            <span className="hidden sm:inline">All Tools</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSystemSettingsModal(true)}
            aria-label="System Settings"
            title="System Settings (Diagnostics, Security, EventBus, Benchmarks & Telemetry)"
            className={`min-h-[34px] sm:min-h-0 flex items-center gap-1.5 px-2.5 py-1 jarvis-hud-chamfer-sm border transition-all cursor-pointer whitespace-nowrap touch-manipulation ${
              showSystemSettingsModal
                ? "bg-cyan-500/25 border-[#00F0FF] text-white shadow-[0_0_12px_rgba(0,240,255,0.28)]"
                : "bg-blue-500/15 hover:bg-blue-500/25 border-blue-400/45 text-cyan-200"
            }`}
          >
            <Settings className="w-3.5 h-3.5 text-[#00F0FF]" />
            <span className="hidden sm:inline">Settings</span>
          </button>

          <div className="flex items-center gap-1.5 px-2 sm:px-2.5 py-1 jarvis-hud-chamfer-sm bg-[#061224]/90 border border-cyan-500/35 tabular-nums whitespace-nowrap text-[10px] sm:text-xs">
            <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#00F0FF]" />
            <span>{timeStr}</span>
          </div>
        </div>
      </header>

      {/* FLOATING LIVE TELEMETRY & MINI HUD WIDGET (Desktop Right Flank) */}
      {showTelemetryHud && !isMobile && (
        <aside className="absolute top-16 right-5 w-76 jarvis-hud-outer z-10">
          <div className="jarvis-hud-inner p-4 space-y-3.5 jarvis-scanlines">
            <div className="flex items-center justify-between border-b border-cyan-500/30 pb-2.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#00F0FF]" />
                <span className="text-[11px] font-hud font-bold tracking-wider text-cyan-50">
                  STARK TELEMETRY HUD
                </span>
              </div>
              <span className="text-[10px] font-mono-tech px-2 py-0.5 jarvis-hud-chamfer-sm bg-cyan-500/15 text-[#00F0FF] border border-[#00F0FF]/50 shadow-[0_0_8px_rgba(0,240,255,0.25)]">
                LIVE
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <HudRadialGauge
                value={healthScore}
                label="Sys Health"
                sublabel="Self-Heal"
                strokeColor="#00F0FF"
              />
              <HudRadialGauge
                value={aiModelReadiness}
                label="AI Core"
                sublabel="Neural Net"
                strokeColor="#3B82F6"
              />
              <HudRadialGauge
                value={healthyPct}
                label="Modules"
                sublabel={`${snapshot.overallSummary.healthy}/${snapshot.overallSummary.total}`}
                strokeColor="#10B981"
              />
            </div>

            <div className="space-y-2.5 pt-2 border-t border-cyan-500/25">
              <HudTelemetryBar label="CPU CLUSTER LOAD" value={cpuLoad} barColor="#00F0FF" />
              <HudTelemetryBar label="NEURAL ENGINE LOAD" value={neuralLoad} barColor="#38BDF8" />
            </div>

            <div className="space-y-1.5 pt-2 border-t border-cyan-500/25">
              <div className="flex items-center justify-between text-[10px] font-mono-tech text-cyan-300/80">
                <span>AUTO-REPAIR STREAM</span>
                <button
                  type="button"
                  onClick={() => focusWindow("diagnostics")}
                  className="text-[#00F0FF] hover:underline cursor-pointer"
                >
                  Open Matrix
                </button>
              </div>
              {incidents.length === 0 ? (
                <div className="flex items-center gap-1.5 text-[11px] text-emerald-300 bg-emerald-500/10 border border-emerald-400/35 jarvis-hud-chamfer-sm px-2.5 py-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>All HUD subsystems nominal</span>
                </div>
              ) : (
                <div className="space-y-1 max-h-24 overflow-auto">
                  {incidents.slice(0, 3).map((inc) => (
                    <div
                      key={inc.id}
                      className="flex items-center justify-between gap-2 text-[10px] bg-[#020617]/80 border border-cyan-500/25 px-2 py-1"
                    >
                      <span className="truncate text-cyan-100">
                        {inc.moduleLabel}: {inc.message}
                      </span>
                      <span
                        className={`shrink-0 font-mono-tech ${
                          inc.status === "RESOLVED" ? "text-emerald-400" : "text-amber-400"
                        }`}
                      >
                        {inc.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      )}

      {/* USER-FACING APPS & STUDIOS DRAWER (No System/Developer Clutter) */}
      {showAllToolsDrawer && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center p-3 sm:p-6 pb-24 sm:pb-6"
          onClick={() => setShowAllToolsDrawer(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-4xl max-h-[78vh] jarvis-hud-outer overflow-hidden flex flex-col"
          >
            <div className="jarvis-hud-inner p-4 sm:p-6 flex flex-col max-h-[78vh] overflow-y-auto space-y-5 jarvis-scanlines">
              <div className="flex items-center justify-between border-b border-cyan-500/30 pb-3">
                <div>
                  <h2 className="font-hud text-sm sm:text-base font-bold text-[#00F0FF] tracking-wider">
                    EMPIRE OS // APPS &amp; CREATIVE STUDIOS ({userFacingModules.length})
                  </h2>
                  <p className="text-xs text-cyan-200/75 mt-0.5">
                    Launch any creative studio, app builder, trading helper, or simulator workspace. System diagnostics &amp; developer tools live under the top-right Settings gear.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllToolsDrawer(false)}
                  className="p-2 jarvis-hud-chamfer-sm bg-[#041022] border border-cyan-500/35 text-cyan-300 hover:text-white cursor-pointer"
                  aria-label="Close app launcher"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {[
                { label: "Creative & AI Studios", items: creativeModules },
                { label: "Apps, Simulation & Knowledge Graph", items: engineeringModules },
              ].map((group) => (
                <div key={group.label} className="space-y-2.5">
                  <h3 className="text-xs font-hud font-semibold text-cyan-300 tracking-wide">
                    {group.label}
                  </h3>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                    {group.items.map((win) => {
                      const Icon = win.icon;
                      const isActive = win.isOpen && !win.isMinimized;
                      return (
                        <button
                          key={win.id}
                          type="button"
                          onClick={() => focusWindow(win.id)}
                          className={`flex items-center gap-2.5 px-3 py-2.5 jarvis-hud-chamfer-sm border text-left transition-colors cursor-pointer ${
                            isActive
                              ? "bg-cyan-500/20 border-[#00F0FF] text-white"
                              : "bg-[#041022]/90 hover:bg-cyan-500/15 border-cyan-500/30 text-cyan-100"
                          }`}
                        >
                          <Icon
                            className="w-4 h-4 shrink-0"
                            style={{ color: isActive ? "#00F0FF" : win.glow }}
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-semibold truncate">{win.shortLabel}</div>
                            <div className="text-[10px] font-mono-tech text-cyan-400/75 truncate">
                              {win.hudTag}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SYSTEM SETTINGS MODAL (Diagnostics, Security Sandbox, EventBus, Benchmarks, Telemetry & Dev Tools) */}
      {showSystemSettingsModal && (
        <div
          className="fixed inset-0 z-[60] bg-black/70 flex items-center justify-center p-2.5 sm:p-6"
          onClick={() => setShowSystemSettingsModal(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-6xl h-[86vh] jarvis-hud-outer overflow-hidden flex flex-col"
          >
            <div className="jarvis-hud-inner flex flex-col h-full jarvis-scanlines">
              <div className="px-4 sm:px-6 py-3.5 bg-[#041022]/95 border-b border-cyan-400/40 flex items-center justify-between gap-3 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 jarvis-hud-chamfer-sm bg-cyan-500/15 border border-[#00F0FF]/70 flex items-center justify-center text-[#00F0FF] shrink-0">
                    <Settings className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-hud text-sm sm:text-base font-bold text-[#00F0FF] tracking-wider truncate">
                      SYSTEM SETTINGS // DIAGNOSTICS, SECURITY &amp; TELEMETRY
                    </h2>
                    <p className="text-[11px] text-cyan-200/75 truncate">
                      Engineering &amp; system control center kept separate from creative workspace dock
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleQuickDiagnostics}
                    className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 jarvis-hud-chamfer-sm bg-cyan-500/15 hover:bg-cyan-500/25 border border-[#00F0FF]/55 text-[#00F0FF] text-xs font-mono-tech cursor-pointer"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Run Auto-Repair</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowSystemSettingsModal(false)}
                    className="p-2 jarvis-hud-chamfer-sm bg-[#041022] border border-cyan-500/35 text-cyan-300 hover:text-white cursor-pointer"
                    aria-label="Close System Settings"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
                <nav className="md:w-56 shrink-0 bg-[#030c1a]/95 border-b md:border-b-0 md:border-r border-cyan-500/30 p-2.5 flex md:flex-col gap-1.5 overflow-x-auto md:overflow-y-auto">
                  {(
                    [
                      { id: "diagnostics" as const, label: "System Diagnostics", icon: Activity },
                      { id: "security" as const, label: "Security Sandbox", icon: ShieldAlert },
                      { id: "eventbus" as const, label: "EventBus", icon: Radio },
                      { id: "benchmarks" as const, label: "Benchmarks", icon: Cpu },
                      { id: "telemetry" as const, label: "Telemetry", icon: Gauge },
                      { id: "developer" as const, label: "Developer & APIs", icon: Server },
                      { id: "preferences" as const, label: "OS Preferences", icon: Settings },
                    ]
                  ).map((item) => {
                    const TabIcon = item.icon;
                    const active = systemSettingsTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSystemSettingsTab(item.id)}
                        className={`flex items-center gap-2.5 px-3 py-2 jarvis-hud-chamfer-sm border text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                          active
                            ? "bg-cyan-500/20 border-[#00F0FF] text-white"
                            : "bg-[#041022]/75 hover:bg-cyan-500/12 border-cyan-500/20 text-cyan-200"
                        }`}
                      >
                        <TabIcon className={`w-4 h-4 shrink-0 ${active ? "text-[#00F0FF]" : "text-cyan-400"}`} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </nav>

                <div className="flex-1 overflow-y-auto p-4 sm:p-5 custom-scrollbar">
                  {systemSettingsTab === "diagnostics" && (
                    <div className="space-y-5">
                      <JarvisAutoRepairHud />
                      <SystemDiagnosticsView
                        onNavigateToModule={(mod) => navigateFromJarvisRef.current(mod)}
                      />
                    </div>
                  )}

                  {systemSettingsTab === "security" && (
                    <div className="space-y-4">
                      <div className="flex items-center gap-2 border-b border-cyan-500/25 pb-3">
                        <button
                          type="button"
                          onClick={() => setSecuritySubTab("sandbox")}
                          className={`px-3 py-1.5 jarvis-hud-chamfer-sm text-xs font-semibold border cursor-pointer ${
                            securitySubTab === "sandbox"
                              ? "bg-cyan-500/20 border-[#00F0FF] text-white"
                              : "bg-[#041022] border-cyan-500/25 text-cyan-200"
                          }`}
                        >
                          Security Sandbox &amp; KMS Enclave
                        </button>
                        <button
                          type="button"
                          onClick={() => setSecuritySubTab("netsec")}
                          className={`px-3 py-1.5 jarvis-hud-chamfer-sm text-xs font-semibold border cursor-pointer ${
                            securitySubTab === "netsec"
                              ? "bg-cyan-500/20 border-[#00F0FF] text-white"
                              : "bg-[#041022] border-cyan-500/25 text-cyan-200"
                          }`}
                        >
                          Wi-Fi NetSec Auditor
                        </button>
                      </div>
                      {securitySubTab === "sandbox" ? (
                        <SecuritySandboxView />
                      ) : (
                        <WiFiAuditorView
                          onNavigateToModule={(mod) => navigateFromJarvisRef.current(mod)}
                        />
                      )}
                    </div>
                  )}

                  {systemSettingsTab === "eventbus" && <RealtimeEventBusPanel />}

                  {systemSettingsTab === "benchmarks" && <LearningBenchmarkDashboard />}

                  {systemSettingsTab === "telemetry" && (
                    <div className="space-y-5">
                      <div className="rounded-xl bg-[#041022]/90 border border-cyan-500/35 p-4 space-y-4">
                        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/25 pb-3">
                          <div>
                            <h3 className="text-xs font-hud font-bold tracking-wider text-cyan-100">
                              STARK TELEMETRY &amp; NEURAL CORE HEALTH
                            </h3>
                            <p className="text-[11px] text-cyan-300/75 mt-0.5">
                              Live subsystem health gauges, CPU/Neural cluster load &amp; desktop HUD overlay switch
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setShowTelemetryHud((prev) => !prev)}
                            className={`px-3 py-1.5 jarvis-hud-chamfer-sm border text-xs font-mono-tech cursor-pointer ${
                              showTelemetryHud
                                ? "bg-cyan-500/25 border-[#00F0FF] text-white"
                                : "bg-blue-500/15 border-blue-400/40 text-cyan-200"
                            }`}
                          >
                            {showTelemetryHud ? "Unpin Desktop HUD Overlay" : "Pin Telemetry Overlay to Desktop"}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                          <HudRadialGauge
                            value={healthScore}
                            label="System Health"
                            sublabel="Auto-Repair"
                            strokeColor="#00F0FF"
                          />
                          <HudRadialGauge
                            value={aiModelReadiness}
                            label="AI Core"
                            sublabel="Neural Net"
                            strokeColor="#3B82F6"
                          />
                          <HudRadialGauge
                            value={healthyPct}
                            label="Modules Online"
                            sublabel={`${snapshot.overallSummary.healthy}/${snapshot.overallSummary.total}`}
                            strokeColor="#10B981"
                          />
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-cyan-500/20">
                          <HudTelemetryBar label="CPU CLUSTER LOAD" value={cpuLoad} barColor="#00F0FF" />
                          <HudTelemetryBar label="NEURAL ENGINE LOAD" value={neuralLoad} barColor="#38BDF8" />
                        </div>
                      </div>

                      <HUDView
                        hudTitle="EMPIRE OS AVIONICS HUD"
                        hudStatus={hudStatus}
                        activeAlert={hudAlert}
                        telemetry={telemetry}
                        onQuickAction={handleQuickAvionicsAction}
                        isAiProcessing={false}
                      />
                    </div>
                  )}

                  {systemSettingsTab === "developer" && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center gap-1.5 border-b border-cyan-500/25 pb-3">
                        {(
                          [
                            { id: "api_status" as const, label: "API & Models" },
                            { id: "pillars" as const, label: "4 Pillars" },
                            { id: "archmap" as const, label: "Arch Map" },
                            { id: "capabilities" as const, label: "Capabilities" },
                            { id: "tests" as const, label: "Prompt Tests" },
                            { id: "bundle" as const, label: "Handoff Bundle" },
                          ]
                        ).map((sub) => (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => setDevSubTab(sub.id)}
                            className={`px-3 py-1.5 jarvis-hud-chamfer-sm text-xs font-semibold border cursor-pointer ${
                              devSubTab === sub.id
                                ? "bg-cyan-500/20 border-[#00F0FF] text-white"
                                : "bg-[#041022] border-cyan-500/25 text-cyan-200"
                            }`}
                          >
                            {sub.label}
                          </button>
                        ))}
                      </div>
                      {devSubTab === "api_status" && (
                        <HybridBackendConsole
                          onNavigateModule={(mod) => navigateFromJarvisRef.current(mod)}
                          preferredProvider={userSettings.provider}
                        />
                      )}
                      {devSubTab === "pillars" && (
                        <EmpireDashboardV3
                          onNavigateToModule={(mod) => navigateFromJarvisRef.current(mod)}
                          onOpenVoice={() => focusWindow("jarvis")}
                        />
                      )}
                      {devSubTab === "archmap" && (
                        <ArchitectureMapView onReturnToHud={() => setShowSystemSettingsModal(false)} />
                      )}
                      {devSubTab === "capabilities" && (
                        <CapabilityRegistryView onExecuteRpc={handleExecuteRpc} />
                      )}
                      {devSubTab === "tests" && <PromptRegressionView />}
                      {devSubTab === "bundle" && <HandoffBundleBrowser />}
                    </div>
                  )}

                  {systemSettingsTab === "preferences" && (
                    <NormalAppSettings
                      onToggleBlueprintMode={() => setSystemSettingsTab("telemetry")}
                      currentHudLayout={userSettings.hudLayout}
                      onSettingsUpdated={(next) => {
                        setUserSettings(next);
                        saveCachedSettings(next);
                      }}
                      powerTelemetry={powerTelemetry}
                      onRefreshPower={() => setPowerTelemetry(systemPowerMonitor.getPowerTelemetry())}
                    />
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FLOATING HUD WINDOWS WORKSPACE */}
      <div
        className={`absolute inset-x-0 top-12 bottom-24 sm:bottom-20 ${
          isMobile
            ? "overflow-y-auto px-2.5 py-2.5 space-y-3 pointer-events-auto [-webkit-overflow-scrolling:touch]"
            : "overflow-hidden pointer-events-none"
        }`}
      >
        {isMobile ? (
          openWindowsList.length === 0 ? (
            <div className="jarvis-hud-outer mt-4">
              <div className="jarvis-hud-inner p-6 text-center space-y-2 jarvis-scanlines">
                <Sparkles className="w-6 h-6 text-[#00F0FF] mx-auto" />
                <div className="text-sm font-hud font-semibold text-white">No Active Window</div>
                <p className="text-xs text-cyan-200/70">Select any module from the bottom HUD dock.</p>
              </div>
            </div>
          ) : (
            [...openWindowsList]
              .sort((a, b) => b.zIndex - a.zIndex)
              .map((win) => {
                const Icon = win.icon;
                const badge = getWindowHealthBadge(win.healthKey);
                return (
                  <div
                    key={win.id}
                    data-window-card={win.id}
                    onClick={() => {
                      if (win.id !== topWindowId) focusWindow(win.id);
                    }}
                    className="jarvis-hud-outer"
                  >
                    <div className="jarvis-hud-inner flex flex-col jarvis-scanlines">
                      <div className="h-10 bg-[#041022]/95 border-b border-cyan-400/40 px-3.5 flex items-center justify-between shrink-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-2 h-2 rounded-full ${badge.dotClass}`} title={badge.title} />
                          <Icon className="w-4 h-4 text-[#00F0FF] shrink-0" />
                          <span className="text-xs font-bold font-hud tracking-wide text-cyan-50 truncate">
                            {win.title}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => closeWindow(win.id, e)}
                          className="p-1.5 hover:bg-rose-950/60 text-cyan-300 hover:text-rose-300 cursor-pointer"
                          title="Close"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-3.5 max-h-[70vh] overflow-auto">
                        <ErrorBoundary
                          fallbackTitle={win.title}
                          tabKey={win.healthKey}
                          onReset={() => clearTabCrash(win.healthKey)}
                        >
                          <React.Fragment key={`${win.id}-${windowReloadEpochs[win.id] || 0}`}>
                            {renderWindowContent(win.id)}
                          </React.Fragment>
                        </ErrorBoundary>
                      </div>
                    </div>
                  </div>
                );
              })
          )
        ) : (
          Object.values(windows).map((win) => {
            if (!win.isOpen) return null;
            const Icon = win.icon;
            const badge = getWindowHealthBadge(win.healthKey);
            return (
              <div
                key={win.id}
                onClick={() => focusWindow(win.id)}
                style={{
                  zIndex: win.zIndex,
                  transform: win.isMinimized ? "scale(0.95) translateY(40px)" : "none",
                  opacity: win.isMinimized ? 0 : 1,
                  pointerEvents: win.isMinimized ? "none" : "auto",
                  ...(win.isMaximized
                    ? { top: "12px", left: "14px", right: "14px", bottom: "12px", width: "auto", height: "auto" }
                    : {
                        top: `${win.position.y}px`,
                        left: `${win.position.x}px`,
                        width: `${win.size.width}px`,
                        height: `${win.size.height}px`,
                        maxWidth: "calc(100vw - 28px)",
                        maxHeight: "calc(100vh - 144px)",
                      }),
                }}
                className="absolute jarvis-hud-outer transition-all duration-150"
              >
                <div className="jarvis-hud-inner flex flex-col jarvis-scanlines">
                  <div
                    onMouseDown={(e) => handleMouseDown(win.id, e)}
                    className="h-11 bg-[#041022]/95 border-b border-cyan-400/40 px-4 flex items-center justify-between cursor-move shrink-0 shadow-[inset_0_-1px_12px_rgba(0,240,255,0.12)]"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-2 h-2 rounded-full shrink-0 ${badge.dotClass}`} title={badge.title} />
                      <Icon className="w-4 h-4 text-[#00F0FF] shrink-0 drop-shadow-[0_0_6px_rgba(0,240,255,0.8)]" />
                      <span className="text-xs font-bold font-hud tracking-wide text-cyan-50 truncate">
                        {win.title}
                      </span>
                      <span className="hidden sm:inline-block px-2 py-0.5 text-[9px] font-mono-tech jarvis-hud-chamfer-sm bg-cyan-500/15 border border-[#00F0FF]/50 text-[#00F0FF] shadow-[0_0_10px_rgba(0,240,255,0.22)]">
                        {win.hudTag}
                      </span>
                    </div>

                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={(e) => toggleMinimize(win.id, e)}
                        className="p-1.5 hover:bg-cyan-500/20 text-cyan-300 hover:text-white transition-all cursor-pointer"
                        title="Minimize"
                      >
                        <Minimize2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => toggleMaximize(win.id, e)}
                        className="p-1.5 hover:bg-cyan-500/20 text-cyan-300 hover:text-white transition-all cursor-pointer"
                        title="Maximize"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => closeWindow(win.id, e)}
                        className="p-1.5 hover:bg-rose-950/70 text-cyan-300 hover:text-rose-300 transition-all cursor-pointer"
                        title="Close"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 overflow-auto p-4 sm:p-5 custom-scrollbar">
                    <ErrorBoundary
                      fallbackTitle={win.title}
                      tabKey={win.healthKey}
                      onReset={() => clearTabCrash(win.healthKey)}
                    >
                      <React.Fragment key={`${win.id}-${windowReloadEpochs[win.id] || 0}`}>
                        {renderWindowContent(win.id)}
                      </React.Fragment>
                    </ErrorBoundary>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* SLEEK GLOWING BOTTOM COMMAND DOCK WITH ALL TOOLS & NEON UNDERGLOWS */}
      <div className="absolute bottom-2.5 sm:bottom-3.5 inset-x-0 flex justify-center z-50 pointer-events-none px-2 sm:px-3">
        <div className="pointer-events-auto jarvis-hud-outer max-w-full">
          <div className="jarvis-hud-inner px-2 sm:px-4 py-1.5 sm:py-2 flex items-center gap-1.5 sm:gap-2 overflow-x-auto overscroll-x-contain no-scrollbar [-webkit-overflow-scrolling:touch]">
            {dockItems.map((item) => {
              const Icon = item.icon;
              const isOpen = item.isOpen && !item.isMinimized;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => focusWindow(item.id)}
                  className={`group relative min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 px-2.5 py-1.5 jarvis-hud-chamfer-sm transition-all duration-200 cursor-pointer flex flex-col items-center justify-center shrink-0 touch-manipulation active:scale-95 ${
                    isOpen
                      ? "bg-cyan-500/20 border border-[#00F0FF]/70 shadow-[0_6px_18px_rgba(0,240,255,0.35)]"
                      : "bg-[#041022]/85 hover:bg-cyan-500/15 border border-cyan-500/25 hover:border-cyan-400/60"
                  }`}
                  title={item.title}
                  aria-label={item.shortLabel}
                >
                  <Icon
                    className="w-[18px] h-[18px] sm:w-5 sm:h-5 group-hover:scale-110 transition-transform"
                    style={{
                      color: isOpen ? "#00F0FF" : "#BAE6FD",
                      filter: isOpen ? `drop-shadow(0 0 8px ${item.glow})` : undefined,
                    }}
                  />
                  <span
                    className={`mt-1 h-[2px] rounded-full transition-all ${
                      isOpen
                        ? "w-5 bg-[#00F0FF] shadow-[0_0_10px_#00F0FF]"
                        : "w-2 bg-cyan-500/30 group-hover:w-4 group-hover:bg-cyan-400/70"
                    }`}
                  />
                </button>
              );
            })}

            <div className="w-px h-7 bg-cyan-500/30 mx-0.5 shrink-0" aria-hidden="true" />

            <button
              type="button"
              onClick={() => setShowAllToolsDrawer((prev) => !prev)}
              className={`group relative min-w-[40px] min-h-[40px] sm:min-w-0 sm:min-h-0 px-2.5 py-1.5 jarvis-hud-chamfer-sm transition-all duration-200 cursor-pointer flex flex-col items-center justify-center shrink-0 touch-manipulation active:scale-95 ${
                showAllToolsDrawer
                  ? "bg-cyan-500/25 border border-[#00F0FF] shadow-[0_6px_18px_rgba(0,240,255,0.35)]"
                  : "bg-[#041022]/85 hover:bg-cyan-500/15 border border-cyan-500/35 hover:border-cyan-400/60"
              }`}
              title={`Apps & Studios (${userFacingModules.length})`}
              aria-label="Apps & Studios"
            >
              <LayoutGrid
                className="w-[18px] h-[18px] sm:w-5 sm:h-5 group-hover:scale-110 transition-transform"
                style={{ color: showAllToolsDrawer ? "#00F0FF" : "#BAE6FD" }}
              />
              <span
                className={`mt-1 h-[2px] rounded-full transition-all ${
                  showAllToolsDrawer
                    ? "w-5 bg-[#00F0FF] shadow-[0_0_10px_#00F0FF]"
                    : "w-2 bg-cyan-500/30 group-hover:w-4 group-hover:bg-cyan-400/70"
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* KERNEL ACTION GATE CONSENT MODAL */}
      {pendingConsent && (
        <ConsentModal
          consent={pendingConsent.consent}
          appName={pendingConsent.appName}
          onApprove={() => {
            const approveFn = pendingConsent.onApprove;
            setPendingConsent(null);
            approveFn();
          }}
          onDeny={() => setPendingConsent(null)}
        />
      )}
    </div>
  );
};
