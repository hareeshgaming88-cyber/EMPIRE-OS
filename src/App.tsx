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
import { GameCanvasEngine } from "./components/GameCanvasEngine";
import { SecondBrainDashboard } from "./interface/SecondBrainDashboard";
import { InOsInstructionConsole } from "./components/InOsInstructionConsole";
import { VoiceCommandOverlay } from "./components/VoiceCommandOverlay";
import { ConsentModal } from "./components/ConsentModal";
import { ErrorBoundary } from "./components/ErrorBoundary";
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
      "video_studio",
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
    <div className="min-h-screen bg-[#0F172A] text-slate-100 flex font-sans overflow-x-hidden w-full selection:bg-[#6366F1]/30 selection:text-indigo-100">
      {/* Collapsible Left Sidebar (Desktop) & Slide-Out Drawer (Mobile) */}
      <WorkspaceSidebar
        activeWorkspace={activeWorkspace}
        onSelectWorkspace={setActiveWorkspace}
        onOpenSystemHub={() => openSystemHub("guardian")}
        isCollapsed={isSidebarCollapsed}
        onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        isMobileOpen={isMobileNavOpen}
        onCloseMobile={() => setIsMobileNavOpen(false)}
      />

      {/* Right Column: Slim Top Bar + Wide, Uncluttered Workspace */}
      <div className="flex-1 min-w-0 flex flex-col min-h-screen">
        <NormalAppHeader
          workspaceTitle={activeWorkspaceMeta.label}
          workspaceSubtitle={activeWorkspaceMeta.subtitle}
          onOpenMobileNav={() => setIsMobileNavOpen(true)}
          onOpenConsole={() => setIsConsoleModalOpen(true)}
          onOpenVoice={() => setIsVoiceOverlayOpen(true)}
        />

        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 xl:p-10">
          <div className="max-w-6xl mx-auto">
            {activeWorkspace === "ai_assistant" && (
              <ErrorBoundary fallbackTitle="AI Assistant">
                <NormalAppChat
                  onNavigateToModule={navigateTarget}
                  onOpenVoice={() => setIsVoiceOverlayOpen(true)}
                  currentPlan={currentPlan}
                  isAiProcessing={isAiProcessing}
                  onPlanGenerated={handlePlanGenerated}
                  onStepExecute={handleStepExecute}
                  onRequestConsent={(consent, appName, onApprove) => {
                    setPendingConsent({ consent, appName, onApprove });
                  }}
                  initialPrompt={pendingChatPrompt}
                  onClearInitialPrompt={() => setPendingChatPrompt("")}
                />
              </ErrorBoundary>
            )}

            {activeWorkspace === "app_builder" && (
              <div className="rounded-xl bg-[#1E293B] border border-[#334155] p-5 sm:p-6 lg:p-8">
                <ErrorBoundary tabKey="app_builder" fallbackTitle="App Builder">
                  <AppBuilderTab key={`app_builder-${moduleReloadKeys.app_builder || 0}`} />
                </ErrorBoundary>
              </div>
            )}

            {activeWorkspace === "design_helper" && (
              <div className="rounded-xl bg-[#1E293B] border border-[#334155] p-5 sm:p-6 lg:p-8">
                <ErrorBoundary tabKey="design_helper" fallbackTitle="Design Helper">
                  <DesignHelperTab key={`design_helper-${moduleReloadKeys.design_helper || 0}`} />
                </ErrorBoundary>
              </div>
            )}

            {activeWorkspace === "trading_assistant" && (
              <div className="rounded-xl bg-[#1E293B] border border-[#334155] p-5 sm:p-6 lg:p-8">
                <ErrorBoundary tabKey="trading_assistant" fallbackTitle="Trading Assistant">
                  <TradingAssistantTab
                    key={`trading_assistant-${moduleReloadKeys.trading_assistant || 0}`}
                  />
                </ErrorBoundary>
              </div>
            )}

            {activeWorkspace === "video_tools" && (
              <div className="rounded-xl bg-[#1E293B] border border-[#334155] p-5 sm:p-6 lg:p-8">
                <ErrorBoundary tabKey="video_tools" fallbackTitle="Video Tools">
                  <VideoToolsTab key={`video_tools-${moduleReloadKeys.video_tools || 0}`} />
                </ErrorBoundary>
              </div>
            )}

            {activeWorkspace === "game_brain" && (
              <div className="space-y-5">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#1E293B] border border-[#334155]">
                  <button
                    type="button"
                    onClick={() => setGameBrainTab("game")}
                    className={`px-3.5 py-2 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                      gameBrainTab === "game"
                        ? "bg-[#6366F1] text-white"
                        : "text-slate-400 hover:text-slate-100"
                    }`}
                  >
                    <Gamepad2 className="w-3.5 h-3.5" />
                    <span>Game Engine</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setGameBrainTab("brain")}
                    className={`px-3.5 py-2 rounded-md text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                      gameBrainTab === "brain"
                        ? "bg-[#6366F1] text-white"
                        : "text-slate-400 hover:text-slate-100"
                    }`}
                  >
                    <Hexagon className="w-3.5 h-3.5" />
                    <span>Second Brain</span>
                  </button>
                </div>

                <ErrorBoundary
                  tabKey={gameBrainTab === "game" ? "game_engine" : "second_brain"}
                  fallbackTitle={gameBrainTab === "game" ? "Game Engine" : "Second Brain"}
                >
                  {gameBrainTab === "game" ? <GameCanvasEngine /> : <SecondBrainDashboard />}
                </ErrorBoundary>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Unified System & Guardian Hub Slide-Over Drawer */}
      <SystemGuardianHub
        activeSection={hubSection}
        onSelectSection={setHubSection}
        activeAdvancedModule={hubAdvancedModule}
        onSelectAdvancedModule={setHubAdvancedModule}
        onNavigateWorkspace={navigateTarget}
        onOpenVoice={() => setIsVoiceOverlayOpen(true)}
        userSettings={userSettings}
        onSettingsUpdated={(next) => {
          setUserSettings(next);
          applyTheme(next);
        }}
        powerTelemetry={powerTelemetry}
        onRefreshPower={() => setPowerTelemetry(systemPowerMonitor.getPowerTelemetry())}
        currentPlan={currentPlan}
        isAiProcessing={isAiProcessing}
        onPlanGenerated={handlePlanGenerated}
        onStepExecute={handleStepExecute}
        onRequestConsent={(consent, appName, onApprove) => {
          setPendingConsent({ consent, appName, onApprove });
        }}
        onExecuteRpc={handleExecuteRpc}
        hudTitle={hudTitle}
        hudStatus={hudStatus}
        activeAlert={activeAlert}
        telemetry={telemetry}
        onQuickAction={handleQuickAction}
      />

      {/* AI Instruction Console Modal (opened from header — no overlapping bottom bar) */}
      {isConsoleModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsConsoleModalOpen(false)}
        >
          <div
            className="w-full max-w-3xl max-h-[88vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <InOsInstructionConsole
              onNavigateToModule={(tab) => {
                navigateTarget(tab);
                setIsConsoleModalOpen(false);
              }}
              variant="mobile_sheet"
              isMobileDrawer={true}
              onCloseMobileDrawer={() => setIsConsoleModalOpen(false)}
            />
          </div>
        </div>
      )}

      {/* Voice Command Overlay */}
      <VoiceCommandOverlay
        isOpen={isVoiceOverlayOpen}
        onClose={() => setIsVoiceOverlayOpen(false)}
        activeWorkspace={activeWorkspace}
        onNavigateToWorkspace={navigateTarget}
        onRequestConsent={(consent, appName, onApprove) => {
          setPendingConsent({ consent, appName, onApprove });
        }}
      />

      {/* Operator Consent Modal */}
      {pendingConsent && (
        <ConsentModal
          consent={pendingConsent.consent}
          appName={pendingConsent.appName}
          onApprove={() => {
            const cb = pendingConsent.onApprove;
            setPendingConsent(null);
            cb();
          }}
          onDeny={() => setPendingConsent(null)}
        />
      )}

      {/* Strict Human-in-the-Loop Guardian Approval Banner */}
      <GuardianApprovalBanner />
    </div>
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
