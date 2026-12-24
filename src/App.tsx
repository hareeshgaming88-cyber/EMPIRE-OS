import React, { useState, useEffect } from "react";
import { Gamepad2, Hexagon } from "lucide-react";
import { NormalAppHeader } from "./components/NormalAppHeader";
import { WorkspaceSidebar, WorkspaceKey, WORKSPACE_ITEMS } from "./components/WorkspaceSidebar";
import { SystemGuardianHub, HubSectionKey, AdvancedModuleKey } from "./components/SystemGuardianHub";
import { NormalAppChat } from "./components/NormalAppChat";
import {
  UserSettings,
  DEFAULT_USER_SETTINGS,
  loadCachedSettings,
  saveCachedSettings,
} from "./components/NormalAppSettings";
import { AppBuilderTab } from "./components/studio/AppBuilderTab";
import { DesignHelperTab } from "./components/studio/DesignHelperTab";
import { TradingAssistantTab } from "./components/studio/TradingAssistantTab";
import { VideoToolsTab } from "./components/studio/VideoToolsTab";
import { VideoCharacterStudio } from "./components/VideoCharacterStudio";
import { GameCanvasEngine } from "./components/GameCanvasEngine";
import { SecondBrainDashboard } from "./interface/SecondBrainDashboard";
import { InOsInstructionConsole } from "./components/InOsInstructionConsole";
import { VoiceCommandOverlay } from "./components/VoiceCommandOverlay";
import { ConsentModal } from "./components/ConsentModal";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { CyberpunkDesktopOs } from "./components/CyberpunkDesktopOs";
import { GuardianProvider, useGuardian } from "./guardian/GuardianContext";
import { AppHealthProvider, useAppHealth } from "./context/AppHealthContext";
import { GuardianApprovalBanner } from "./components/guardian/GuardianApprovalBanner";
import { systemPowerMonitor, PowerState } from "./power/system_power_monitor";
import { MasterPlan, PlanStep, UserConsentRequest, TelemetryData } from "./types/empire";

export type EmpireTabKey =
  | "empire_v3"
  | "hud"
  | "second_brain"
  | "archmap"
  | "brain"
  | "diagnostics"
  | "jarvis"
  | "eventbus"
  | "capabilities"
  | "security"
  | "tests"
  | "bundle"
  | "game_engine"
  | "video_studio"
  | "mobile_simulator"
  | "project_agent"
  | "arch_studio_3d"
  | "hybrid_backend"
  | "netsec"
  | "dock_demo"
  | "hero_designali"
  | "ai_face"
  | "ai_studio";

const AppShell: React.FC = () => {
  const { moduleReloadKeys, openPanel, isPanelOpen, telemetryPollingEnabled } = useGuardian();
  const { setNavigationState } = useAppHealth();

  const [activeWorkspace, setActiveWorkspace] = useState<WorkspaceKey>("ai_assistant");
  const [gameBrainTab, setGameBrainTab] = useState<"game" | "brain">("game");
  const [hubSection, setHubSection] = useState<HubSectionKey>("guardian");
  const [hubAdvancedModule, setHubAdvancedModule] = useState<AdvancedModuleKey | null>(null);

  const [userSettings, setUserSettings] = useState<UserSettings>(() => loadCachedSettings());
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string>("");

  const [hudTitle, setHudTitle] = useState("EMPIRE OS");
  const [hudStatus, setHudStatus] = useState("SYSTEM READY");
  const [activeAlert, setActiveAlert] = useState<string | undefined>(undefined);
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<MasterPlan | null>(null);

  const [isConsoleModalOpen, setIsConsoleModalOpen] = useState(false);
  const [isVoiceOverlayOpen, setIsVoiceOverlayOpen] = useState(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);

  const activeWorkspaceMeta =
    WORKSPACE_ITEMS.find((item) => item.key === activeWorkspace) || WORKSPACE_ITEMS[0];

  const [pendingConsent, setPendingConsent] = useState<{
    consent: UserConsentRequest;
    appName: string;
    onApprove: () => void;
  } | null>(null);

  const [powerTelemetry, setPowerTelemetry] = useState<PowerState>(() =>
    systemPowerMonitor.getPowerTelemetry()
  );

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

  const applyTheme = (next: UserSettings) => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = next.theme || "cyberpunk";
    }
  };

  // One-time settings hydration on mount (no recurring polling)
  useEffect(() => {
    applyTheme(userSettings);
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data?.settings) {
          const merged: UserSettings = { ...DEFAULT_USER_SETTINGS, ...data.settings };
          setUserSettings(merged);
          saveCachedSettings(merged);
          applyTheme(merged);
          systemPowerMonitor.setPowerProfile(merged.powerProfile);
          setPowerTelemetry(systemPowerMonitor.getPowerTelemetry());
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Optional telemetry polling — ONLY runs when user explicitly enables Polling in System & Guardian
  useEffect(() => {
    if (!telemetryPollingEnabled) return;
    const poll = () => {
      const pState = systemPowerMonitor.getPowerTelemetry();
      setPowerTelemetry({ ...pState });
      fetch("/api/telemetry/live")
        .then((res) => res.json())
        .then((data) => {
          if (data?.telemetry) {
            setTelemetry((prev) => ({
              ...prev,
              ...data.telemetry,
              battery_percent: pState.batteryLevelPercent,
            }));
          }
        })
        .catch(() => {});
    };
    poll();
    const timer = setInterval(poll, 10000);
    return () => clearInterval(timer);
  }, [telemetryPollingEnabled]);

  // Sync live active tab state into centralized AppHealthContext so Main AI always knows where the user is
  useEffect(() => {
    setNavigationState({
      activeWorkspace,
      gameBrainTab,
      hubOpen: isPanelOpen,
      hubSection,
      hubAdvancedModule,
    });
  }, [activeWorkspace, gameBrainTab, isPanelOpen, hubSection, hubAdvancedModule, setNavigationState]);

  const openSystemHub = (section: HubSectionKey = "guardian", advMod: AdvancedModuleKey | null = null) => {
    setHubSection(section);
    setHubAdvancedModule(advMod);
    openPanel();
  };

  const navigateTarget = (rawTarget: string) => {
    const key = rawTarget.toLowerCase().trim();
    if (key === "chat" || key === "ai_assistant" || key === "assistant" || key === "home") {
      setActiveWorkspace("ai_assistant");
      return;
    }
    if (key === "app_builder" || key === "studio" || key === "ai_studio") {
      setActiveWorkspace("app_builder");
      return;
    }
    if (key === "design" || key === "design_helper") {
      setActiveWorkspace("design_helper");
      return;
    }
    if (key === "trading" || key === "trading_assistant") {
      setActiveWorkspace("trading_assistant");
      return;
    }
    if (key === "video_studio" || key === "ai_video_studio" || key === "character_studio") {
      setActiveWorkspace("video_studio");
      return;
    }
    if (key === "video_tools" || key === "video") {
      setActiveWorkspace("video_tools");
      return;
    }
    if (key === "game" || key === "game_engine") {
      setGameBrainTab("game");
      setActiveWorkspace("game_brain");
      return;
    }
    if (key === "second_brain") {
      setGameBrainTab("brain");
      setActiveWorkspace("game_brain");
      return;
    }

    // Technical & admin routes open cleanly inside the unified System & Guardian Hub
    const advancedSet = new Set<AdvancedModuleKey>([
      "hud",
      "eventbus",
      "archmap",
      "capabilities",
      "security",
      "tests",
      "bundle",
      "project_agent",
      "mobile_simulator",
      "arch_studio_3d",
      "ai_face",
    ]);
    if (key === "blueprint") {
      openSystemHub("more", "hud");
      return;
    }
    if (advancedSet.has(key as AdvancedModuleKey)) {
      openSystemHub("more", key as AdvancedModuleKey);
      return;
    }

    const hubMap: Record<string, HubSectionKey> = {
      guardian: "guardian",
      diagnostics: "diagnostics",
      empire_v3: "pillars",
      pillars: "pillars",
      jarvis: "jarvis",
      brain: "agent",
      agents: "agent",
      agent: "agent",
      netsec: "netsec",
      wifi: "netsec",
      hybrid_backend: "api_status",
      hybrid: "api_status",
      api_status: "api_status",
      settings: "settings",
    };
    if (hubMap[key]) {
      openSystemHub(hubMap[key], null);
    }
  };

  const handlePlanGenerated = (plan: MasterPlan) => {
    setCurrentPlan(plan);
    setHudTitle(plan.intent.toUpperCase());
    setHudStatus(`SYNTHESIZED: ${plan.summary.substring(0, 40)}...`);
    if (plan.user_consent) {
      setActiveAlert(`AUTHORIZATION REQ: ${plan.user_consent.scopes.join(", ")}`);
    } else {
      setActiveAlert(undefined);
    }
  };

  const handleStepExecute = async (step: PlanStep) => {
    setIsAiProcessing(true);
    try {
      const res = await fetch("/api/app/execute", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_id: step.app_id,
          action: step.action,
          consent_token: "VALID_TOKEN_OPERATOR",
        }),
      });
      const data = await res.json();
      if (step.uiupdates) {
        if (step.uiupdates.title) setHudTitle(step.uiupdates.title);
        if (step.uiupdates.status) setHudStatus(step.uiupdates.status);
        if (step.uiupdates.alert) setActiveAlert(step.uiupdates.alert);
        if (step.uiupdates.vpn_active !== undefined) {
          setTelemetry((t) => ({ ...t, vpn_connected: !!step.uiupdates?.vpn_active }));
        }
      }
      if (step.action === "shield.modulate") {
        setTelemetry((t) => ({ ...t, shield_percent: 100 }));
      }
      return data;
    } finally {
      setIsAiProcessing(false);
    }
  };

  const handleQuickAction = async (actionId: string) => {
    if (actionId === "action_vpn") {
      setTelemetry((t) => ({ ...t, vpn_connected: !t.vpn_connected }));
      setHudStatus(telemetry.vpn_connected ? "VPN DISCONNECTED" : "SECURE TUNNEL ACTIVE");
    } else if (actionId === "action_shields") {
      setTelemetry((t) => ({ ...t, shield_percent: 100 }));
      setHudStatus("SHIELDS HARMONIZED 100%");
    } else if (actionId === "action_telemetry") {
      setHudStatus("AVIONICS RE-CALIBRATED");
    } else if (actionId === "action_route") {
      setTelemetry((t) => ({ ...t, active_target: "VECTOR DELTA (LOCKED)" }));
      setHudStatus("NEW FLIGHT VECTOR LOCKED");
    } else if (actionId === "action_radar") {
      setHudStatus("RADAR PULSE: 0 THREATS IN SECTOR");
    }
  };

  const handleExecuteRpc = async (appId: string, action: string, params: any) => {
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
  };

  return (
    <CyberpunkDesktopOs
      initialWorkspace={activeWorkspace}
      onNavigateTarget={navigateTarget}
    />
  );
};

export function App() {
  return (
    <GuardianProvider>
      <AppHealthProvider>
        <AppShell />
      </AppHealthProvider>
    </GuardianProvider>
  );
}

export default App;
