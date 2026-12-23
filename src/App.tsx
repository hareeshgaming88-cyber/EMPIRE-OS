import React, { useState, useEffect, Suspense, lazy } from "react";
import { 
  Eye, 
  BrainCircuit, 
  AppWindow, 
  ShieldAlert, 
  FileCheck, 
  FolderTree, 
  Sparkles, 
  Cpu, 
  Wifi, 
  Activity, 
  Flame,
  KeyRound,
  Download,
  Layers,
  Maximize2,
  X,
  Orbit,
  Gamepad2,
  Film,
  Smartphone,
  CheckSquare,
  Boxes,
  Server,
  Bot,
  Home,
  Mic,
  BatteryCharging,
  Hexagon,
  Radio,
  ChevronDown
} from "lucide-react";
import { HUDView } from "./components/HUDView";
import { ArchitectureMapView } from "./components/ArchitectureMapView";
import { MasterBrainConsole } from "./components/MasterBrainConsole";
import { CapabilityRegistryView } from "./components/CapabilityRegistryView";
import { SecuritySandboxView } from "./components/SecuritySandboxView";
import { PromptRegressionView } from "./components/PromptRegressionView";
import { HandoffBundleBrowser } from "./components/HandoffBundleBrowser";
import { ConsentModal } from "./components/ConsentModal";
import { RealtimeEventBusPanel } from "./components/RealtimeEventBusPanel";
import { BlueprintSuiteLauncher } from "./components/BlueprintSuiteLauncher";
import { GameCanvasEngine } from "./components/GameCanvasEngine";
import { VideoCharacterStudio } from "./components/VideoCharacterStudio";
import { MobileSimulatorView } from "./components/MobileSimulatorView";
import { ProjectTaskAgentView } from "./components/ProjectTaskAgentView";
import { HybridBackendConsole } from "./components/HybridBackendConsole";
import { JarvisCommandCenter } from "./jarvis/JarvisCommandCenter";
import { InOsInstructionConsole } from "./components/InOsInstructionConsole";
import { WiFiAuditorView } from "./interface/WiFiAuditorView";
import { VoiceCommandOverlay } from "./components/VoiceCommandOverlay";
import { SecondBrainDashboard } from "./interface/SecondBrainDashboard";
import { systemPowerMonitor, PowerState } from "./power/system_power_monitor";
import { MasterPlan, PlanStep, UserConsentRequest, TelemetryData } from "./types/empire";
import { NormalAppHeader } from "./components/NormalAppHeader";
import { NormalAppBottomNav, NormalTabKey } from "./components/NormalAppBottomNav";
import { NormalAppHome } from "./components/NormalAppHome";
import { NormalAppTools, ALL_TOOLS } from "./components/NormalAppTools";
import {
  NormalAppSettings,
  UserSettings,
  DEFAULT_USER_SETTINGS,
  loadCachedSettings,
  saveCachedSettings,
} from "./components/NormalAppSettings";
import { NormalAppChat } from "./components/NormalAppChat";
import { MacOSDockDemo } from "@/components/ui/demo";
import { Hero } from "@/components/ui/hero-demo";
import { MainAiParticleFace, AiFaceState } from "./components/MainAiParticleFace";
import { EmpireOsMainUI } from "./components/EmpireOsMainUI";
import { EmpireDashboardV3 } from "./components/EmpireDashboardV3";
import { SystemDiagnosticsView } from "./components/SystemDiagnosticsView";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { AllInOneDashboard } from "./components/AllInOneDashboard";
import { GuardianProvider } from "./guardian/GuardianContext";
import { GuardianStatusBadge } from "./components/guardian/GuardianStatusBadge";
import { GuardianApprovalBanner } from "./components/guardian/GuardianApprovalBanner";
import { GuardianPanel } from "./components/guardian/GuardianPanel";

// Lazy-loaded heavy 3D components for instantaneous hydration and mobile viewport stability
const NeuralMatrix3D = lazy(() => import("./components/NeuralMatrix3D").then((m) => ({ default: m.NeuralMatrix3D })));
const ArchitecturalStudio3D = lazy(() => import("./components/ArchitecturalStudio3D").then((m) => ({ default: m.ArchitecturalStudio3D })));

// Cyber-styled Suspense Loading Fallback
const CyberLoadingFallback: React.FC<{ title: string }> = ({ title }) => (
  <div className="w-full min-h-[320px] rounded-2xl border border-cyan-500/30 bg-slate-950 flex flex-col items-center justify-center space-y-3 p-6 select-none shadow-[0_0_30px_rgba(0,229,255,0.08)]">
    <div className="relative flex items-center justify-center w-12 h-12">
      <div className="absolute inset-0 rounded-full border-2 border-cyan-500/20" />
      <div className="absolute inset-0 rounded-full border-2 border-cyan-400 border-t-transparent animate-spin" />
      <Orbit className="w-5 h-5 text-cyan-400 animate-pulse" />
    </div>
    <div className="text-center space-y-1">
      <p className="text-xs font-hud font-bold tracking-widest text-cyan-300 uppercase">
        LOADING {title}
      </p>
      <p className="text-[10px] font-mono text-slate-400">
        INITIALIZING SPATIAL GEOMETRY & SHADER BUFFERS...
      </p>
    </div>
  </div>
);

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

export function App() {
  const [userSettings, setUserSettings] = useState<UserSettings>(() => loadCachedSettings());
  const [uiMode, setUiMode] = useState<"normal" | "blueprint">(() => loadCachedSettings().hudLayout);
  const [normalTab, setNormalTab] = useState<NormalTabKey>("studio");
  const [activeToolKey, setActiveToolKey] = useState<EmpireTabKey | null>(null);
  const [pendingChatPrompt, setPendingChatPrompt] = useState<string>("");

  const [activeTab, setActiveTab] = useState<EmpireTabKey>("hud");
  const [hudTitle, setHudTitle] = useState("EMPIRE OS");
  const [hudStatus, setHudStatus] = useState("SYSTEM READY");
  const [activeAlert, setActiveAlert] = useState<string | undefined>(undefined);
  const [isAiProcessing, setIsAiProcessing] = useState(false);
  const [currentPlan, setCurrentPlan] = useState<MasterPlan | null>(null);
  const [isFullScreenMatrix, setIsFullScreenMatrix] = useState(false);
  const [activeMatrixNode, setActiveMatrixNode] = useState<string | null>(null);

  // Live Backend and Model Status
  const [backendHealth, setBackendHealth] = useState<{
    status: string;
    latency_ms: number;
    primary_model: string;
    active_agents: number;
  }>({
    status: "ONLINE",
    latency_ms: 12,
    primary_model: "gemini-helium",
    active_agents: 5,
  });
  const [isMobileConsoleOpen, setIsMobileConsoleOpen] = useState(false);
  const [isVoiceOverlayOpen, setIsVoiceOverlayOpen] = useState(false);
  const [isMoreModulesOpen, setIsMoreModulesOpen] = useState(false);

  const applySettingsToDocument = (next: UserSettings) => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.theme = next.theme || "cyberpunk";
    }
  };

  const setAndPersistUiMode = (mode: "normal" | "blueprint") => {
    setUiMode(mode);
    setUserSettings((prev) => {
      const next: UserSettings = { ...prev, hudLayout: mode };
      saveCachedSettings(next);
      return next;
    });
    fetch("/api/settings", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ hudLayout: mode }),
    }).catch(() => {});
  };

  // Hydrate settings from backend on boot (localStorage already seeded initial state)
  useEffect(() => {
    applySettingsToDocument(userSettings);
    fetch("/api/settings")
      .then((res) => res.json())
      .then((data) => {
        if (data?.settings) {
          const merged: UserSettings = { ...DEFAULT_USER_SETTINGS, ...data.settings };
          setUserSettings(merged);
          saveCachedSettings(merged);
          applySettingsToDocument(merged);
          setUiMode(merged.hudLayout);
          systemPowerMonitor.setPowerProfile(merged.powerProfile);
          setPowerTelemetry(systemPowerMonitor.getPowerTelemetry());
        }
      })
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleConsoleNavigateModule = (rawTarget: string) => {
    const key = rawTarget.toLowerCase().trim();
    const map: Record<string, { mode?: "normal" | "blueprint"; normal?: NormalTabKey; tool?: EmpireTabKey | null }> = {
      home: { mode: "normal", normal: "home", tool: null },
      chat: { mode: "normal", normal: "chat", tool: null },
      settings: { mode: "normal", normal: "settings", tool: null },
      hud: { mode: "blueprint", tool: "hud" },
      blueprint: { mode: "blueprint", tool: "hud" },
      brain: { tool: "brain" },
      agents: { tool: "brain" },
      second_brain: { tool: "second_brain" },
      diagnostics: { tool: "diagnostics" },
      jarvis: { tool: "jarvis" },
      game: { tool: "game_engine" },
      game_engine: { tool: "game_engine" },
      mobile: { tool: "mobile_simulator" },
      mobile_simulator: { tool: "mobile_simulator" },
      "3d": { tool: "arch_studio_3d" },
      arch: { tool: "arch_studio_3d" },
      arch_studio_3d: { tool: "arch_studio_3d" },
      video: { tool: "video_studio" },
      video_studio: { tool: "video_studio" },
      project: { tool: "project_agent" },
      project_agent: { tool: "project_agent" },
      netsec: { tool: "netsec" },
      wifi: { tool: "netsec" },
      security: { tool: "security" },
      eventbus: { tool: "eventbus" },
      bundle: { tool: "bundle" },
      tests: { tool: "tests" },
      hybrid: { tool: "hybrid_backend" },
      hybrid_backend: { tool: "hybrid_backend" },
      studio: { mode: "normal", normal: "studio", tool: null },
      ai_studio: { mode: "normal", normal: "studio", tool: null },
      app_builder: { mode: "normal", normal: "studio", tool: null },
      design: { mode: "normal", normal: "studio", tool: null },
      trading: { mode: "normal", normal: "studio", tool: null },
      video_tools: { mode: "normal", normal: "studio", tool: null },
    };
    const dest = map[key];
    if (!dest) return;
    if (dest.mode === "blueprint") {
      setAndPersistUiMode("blueprint");
      if (dest.tool) setActiveTab(dest.tool);
      return;
    }
    if (dest.mode === "normal" && dest.normal) {
      setAndPersistUiMode("normal");
      setNormalTab(dest.normal);
      setActiveToolKey(dest.tool ?? null);
      return;
    }
    if (dest.tool) {
      if (uiMode === "blueprint") {
        setActiveTab(dest.tool);
      } else {
        setNormalTab("tools");
        setActiveToolKey(dest.tool);
      }
    }
  };

  useEffect(() => {
    const checkStatus = () => {
      fetch("/api/backend/status")
        .then((res) => res.json())
        .then((data) => {
          if (data && data.status) {
            setBackendHealth({
              status: data.status,
              latency_ms: data.latency_ms || 14,
              primary_model: data.primary_model || "gemini-helium",
              active_agents: data.active_agents || 5,
            });
          }
        })
        .catch(() => {});
    };

    checkStatus();
    const interval = setInterval(checkStatus, 12000);
    return () => clearInterval(interval);
  }, []);
  
  // Consent Modal state
  const [pendingConsent, setPendingConsent] = useState<{
    consent: UserConsentRequest;
    appName: string;
    onApprove: () => void;
  } | null>(null);

  // System Power & Thermal Telemetry State (Master Quantix Power Subsystem)
  const [powerTelemetry, setPowerTelemetry] = useState<PowerState>(() => systemPowerMonitor.getPowerTelemetry());

  // Periodically refresh power telemetry from systemPowerMonitor
  useEffect(() => {
    const syncPower = () => {
      const state = systemPowerMonitor.getPowerTelemetry();
      setPowerTelemetry({ ...state });
      setTelemetry((prev) => ({
        ...prev,
        battery_percent: state.batteryLevelPercent,
      }));
    };
    syncPower();
    const pTimer = setInterval(syncPower, 3000);
    return () => clearInterval(pTimer);
  }, []);

  // Live Telemetry Simulation State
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

  // Dynamic telemetry live fetch & attitude jitter
  useEffect(() => {
    const fetchTelemetry = () => {
      fetch("/api/telemetry/live")
        .then((res) => res.json())
        .then((data) => {
          if (data && data.telemetry) {
            setTelemetry((prev) => ({
              ...prev,
              ...data.telemetry,
              pitch_deg: Math.max(-15, Math.min(15, prev.pitch_deg + (Math.random() * 2 - 1))),
              roll_deg: Math.max(-20, Math.min(20, prev.roll_deg + (Math.random() * 2 - 1))),
              g_force: Number((1.0 + Math.random() * 0.3).toFixed(1)),
            }));
          }
        })
        .catch(() => {});
    };

    fetchTelemetry();
    const interval = setInterval(fetchTelemetry, 3000);
    return () => clearInterval(interval);
  }, []);

  // Handle plan generation from Master Brain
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

  // Step execution handler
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
      
      // Update HUD with step updates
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

  // Quick Action click from HUD
  const handleQuickAction = async (actionId: string, label: string) => {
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

  // Direct RPC execution from Capability Registry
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

  // Render specific tool inside Normal App Mode's Tool Studio
  const renderToolContent = (toolKey: EmpireTabKey) => {
    const getContent = () => {
      switch (toolKey) {
        case "ai_studio":
          return <AllInOneDashboard />;
        case "empire_v3":
          return (
            <EmpireDashboardV3
              onNavigateToModule={(tab) => setActiveToolKey(tab as EmpireTabKey)}
              onOpenVoice={() => setIsVoiceOverlayOpen(true)}
            />
          );
        case "arch_studio_3d":
          return (
            <Suspense fallback={<CyberLoadingFallback title="3D ARCHITECTURAL STUDIO" />}>
              <ArchitecturalStudio3D />
            </Suspense>
          );
        case "game_engine":
          return <GameCanvasEngine />;
        case "video_studio":
          return <VideoCharacterStudio />;
        case "mobile_simulator":
          return <MobileSimulatorView />;
        case "project_agent":
          return <ProjectTaskAgentView />;
        case "hybrid_backend":
          return (
            <HybridBackendConsole
              onNavigateModule={handleConsoleNavigateModule}
              preferredProvider={userSettings.provider}
            />
          );
        case "netsec":
          return <WiFiAuditorView onNavigateToModule={(tab) => setActiveToolKey(tab as EmpireTabKey)} />;
        case "security":
          return <SecuritySandboxView />;
        case "eventbus":
          return <RealtimeEventBusPanel />;
        case "archmap":
          return <ArchitectureMapView onReturnToHud={() => setActiveToolKey(null)} />;
        case "tests":
          return <PromptRegressionView />;
        case "bundle":
          return <HandoffBundleBrowser />;
        case "brain":
          return (
            <MasterBrainConsole
              currentPlan={currentPlan}
              isProcessing={isAiProcessing}
              onPlanGenerated={handlePlanGenerated}
              onStepExecute={handleStepExecute}
              onRequestConsent={(consent, appName, onApprove) => {
                setPendingConsent({ consent, appName, onApprove });
              }}
            />
          );
        case "jarvis":
          return <JarvisCommandCenter onNavigateToModule={(tab) => setActiveToolKey(tab as EmpireTabKey)} />;
        case "diagnostics":
          return (
            <SystemDiagnosticsView
              onNavigateToModule={(tab) => setActiveToolKey(tab as EmpireTabKey)}
            />
          );
        case "second_brain":
          return <SecondBrainDashboard />;
        case "dock_demo":
          return <MacOSDockDemo />;
        case "hero_designali":
          return <Hero />;
        case "ai_face":
          return (
            <div className="space-y-4">
              <MainAiParticleFace
                height={580}
                workMode={isAiProcessing ? "thinking" : isVoiceOverlayOpen ? "listening" : "listening"}
                onOpenVoice={() => setIsVoiceOverlayOpen(true)}
                onQuickPrompt={(prompt) => {
                  setPendingChatPrompt(prompt);
                  setNormalTab("chat");
                }}
              />
            </div>
          );
        default:
          return null;
      }
    };

    return (
      <ErrorBoundary fallbackTitle={`Module Crash Trapped: ${toolKey}`}>
        {getContent()}
      </ErrorBoundary>
    );
  };

  return (
    <GuardianProvider>
    <div className="min-h-screen bg-[#030712] text-slate-100 flex flex-col font-sans overflow-x-hidden w-full max-w-full relative selection:bg-purple-500/30 selection:text-cyan-200">
      
      {/* Dynamic Ambient Background Lighting */}
      <div className="ambient-light-violet -top-32 -left-32 fixed pointer-events-none" />
      <div className="ambient-light-cyan top-1/2 -right-32 fixed pointer-events-none" />
      
      {/* ============================================================ */}
      {/* NORMAL APP MODE: Clean Minimalist Mobile-Friendly Experience */}
      {/* ============================================================ */}
      {uiMode === "normal" ? (
        <>
          {/* If on Home and no active tool, render the full-screen 8K Visual Foundation & Empire OS UI */}
          {normalTab === "home" && !activeToolKey ? (
            <EmpireOsMainUI
              onNavigateToModule={(tab) => {
                if (tab === "hud" || tab === "blueprint" as any) {
                  setUiMode("blueprint");
                } else if (tab === "second_brain" || tab === "brain") {
                  setNormalTab("brain");
                } else {
                  setNormalTab("tools");
                  setActiveToolKey(tab);
                }
              }}
              onOpenVoiceOverlay={() => setIsVoiceOverlayOpen(true)}
              onToggleBlueprintMode={() => setAndPersistUiMode("blueprint")}
              powerTelemetry={powerTelemetry}
              backendHealth={backendHealth}
            />
          ) : (
            <>
              <NormalAppHeader
                activeTab={normalTab}
                onSelectTab={(tab) => {
                  setNormalTab(tab);
                  if (tab !== "tools") setActiveToolKey(null);
                }}
                onToggleBlueprintMode={() => setAndPersistUiMode("blueprint")}
                onOpenVoice={() => setIsVoiceOverlayOpen(true)}
                powerTelemetry={powerTelemetry}
                backendStatus={backendHealth.status}
                latencyMs={backendHealth.latency_ms}
              />

              <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 lg:p-8 space-y-6 pb-24 sm:pb-8 overflow-x-hidden relative z-10">
                {activeToolKey && (
                  <div className="vision-glass p-3 rounded-2xl flex items-center justify-between pb-2 mb-2 border-t border-white/30">
                    <button
                      onClick={() => {
                        setActiveToolKey(null);
                        setNormalTab("home");
                      }}
                      className="liquid-btn-glass px-3.5 py-1.5 rounded-xl text-cyan-300 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <span>← Return to 8K Neural Core</span>
                    </button>
                    <span className="text-xs font-mono-tech text-purple-300 uppercase tracking-wider font-bold">
                      ACTIVE MODULE: {activeToolKey}
                    </span>
                  </div>
                )}

                {normalTab === "studio" && (
                  <div className="animate-in fade-in duration-200">
                    <ErrorBoundary fallbackTitle="AI Studio Dashboard">
                      <AllInOneDashboard />
                    </ErrorBoundary>
                  </div>
                )}

                {normalTab === "chat" && (
                  <NormalAppChat
                    onNavigateToModule={(tab) => {
                      if (tab === "hud") {
                        setUiMode("blueprint");
                        setActiveTab("hud");
                      } else if (tab === "brain" || tab === "second_brain") {
                        setNormalTab("brain");
                      } else if (tab === "settings") {
                        setNormalTab("settings");
                      } else if (tab === "home") {
                        setNormalTab("home");
                      } else {
                        setNormalTab("tools");
                        setActiveToolKey(tab as EmpireTabKey);
                      }
                    }}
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
                )}

                {normalTab === "brain" && (
                  <div className="animate-in fade-in duration-200">
                    <SecondBrainDashboard />
                  </div>
                )}

                {normalTab === "tools" && (
                  <NormalAppTools
                    activeToolKey={activeToolKey}
                    onSelectTool={(key) => setActiveToolKey(key)}
                    renderedToolContent={activeToolKey ? renderToolContent(activeToolKey) : null}
                  />
                )}

                {normalTab === "settings" && (
                  <NormalAppSettings
                    onToggleBlueprintMode={() => setAndPersistUiMode("blueprint")}
                    currentHudLayout={uiMode}
                    onSettingsUpdated={(next) => {
                      setUserSettings(next);
                      applySettingsToDocument(next);
                      if (next.hudLayout !== uiMode) {
                        setUiMode(next.hudLayout);
                      }
                    }}
                    powerTelemetry={powerTelemetry}
                    onRefreshPower={() => setPowerTelemetry(systemPowerMonitor.getPowerTelemetry())}
                  />
                )}
              </main>

              <NormalAppBottomNav
                activeTab={normalTab}
                onSelectTab={(tab) => {
                  setNormalTab(tab);
                  if (tab !== "tools") setActiveToolKey(null);
                }}
                activeToolName={activeToolKey ? ALL_TOOLS.find((t) => t.id === activeToolKey)?.name : null}
              />
            </>
          )}
        </>
      ) : (
        /* ============================================================ */
        /* MASTER BLUEPRINT HUD MODE                                    */
        /* ============================================================ */
        <>
          {/* Top Main Navigation Header - Vision Pro Floating Glass */}
          <header className="sticky top-0 z-40 vision-floating-glass border-b border-white/20 px-3 sm:px-6 lg:px-8 py-2.5 sm:py-3 overflow-x-hidden shadow-[0_15px_40px_rgba(0,0,0,0.8),0_0_30px_rgba(168,85,247,0.15)]">
        <div className="max-w-7xl mx-auto space-y-2.5">
          
          {/* Top Row: Logo, Active Engine Badges, Live Status, Latency & Power Telemetry Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            
            {/* Logo & Platform Title with Dual Violet-Cyan Glow */}
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-br from-violet-600/40 via-purple-600/30 to-cyan-500/30 border border-white/30 flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.4)] shrink-0">
                <Cpu className="w-5 h-5 text-cyan-300 drop-shadow-[0_0_8px_#00F5FF]" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 sm:gap-2">
                  <span className="text-sm sm:text-base font-extrabold font-hud tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-white via-purple-200 to-cyan-300">
                    EMPIRE OS // QUANTIX
                  </span>
                  <span className="px-2 py-0.5 text-[9px] sm:text-[10px] font-mono-tech font-bold rounded-lg bg-violet-950/80 text-violet-300 border border-violet-500/40 shadow-[0_0_10px_rgba(168,85,247,0.3)]">
                    v4.8 PRO
                  </span>
                </div>
                <p className="text-[10px] sm:text-[11px] font-mono-tech text-purple-300/80 hidden sm:block">
                  Autonomous Multi-Agent Orchestration • 3D Holographic Avionics • Vision Pro HUD
                </p>
              </div>
            </div>

            {/* Active Engine Badges */}
            <div className="hidden md:flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-xl text-[10px] font-mono-tech font-bold bg-white/[0.06] text-cyan-300 border border-white/20 shadow-[0_0_12px_rgba(0,245,255,0.2)]">
                {backendHealth.primary_model.toUpperCase()}
              </span>
              <span className="px-2.5 py-1 rounded-xl text-[10px] font-mono-tech font-bold bg-white/[0.06] text-violet-300 border border-white/20 shadow-[0_0_12px_rgba(168,85,247,0.2)]">
                GROQ LPU 850 t/s
              </span>
              <span className="px-2.5 py-1 rounded-xl text-[10px] font-mono-tech font-bold bg-white/[0.06] text-emerald-300 border border-white/20 shadow-[0_0_12px_rgba(52,211,153,0.2)]">
                OLLAMA LOCAL
              </span>
            </div>

            {/* Live Status Indicators, Guardian Badge, Latency, Battery & Thermal */}
            <div className="flex items-center gap-2">
              <GuardianStatusBadge />
              <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/15 text-[10px] sm:text-[11px] font-mono-tech shadow-inner">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399] animate-pulse" />
                <span className="text-emerald-300 font-bold">{backendHealth.status}</span>
                <span className="text-purple-400/50">|</span>
                <span className="text-cyan-300 font-bold">{backendHealth.latency_ms}ms</span>
                <span className="text-purple-400/50 hidden sm:inline">|</span>
                <span className="text-amber-300 font-bold hidden sm:inline">60.0 FPS</span>
                <span className="text-purple-400/50">|</span>
                {/* Live Battery Telemetry */}
                <span 
                  className="flex items-center gap-1 text-emerald-300 font-bold" 
                  title={`Battery: ${powerTelemetry.batteryLevelPercent}% (${powerTelemetry.isCharging ? "Charging" : "Discharging"}) | Profile: ${powerTelemetry.powerProfile}`}
                >
                  <BatteryCharging className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{powerTelemetry.batteryLevelPercent}%</span>
                </span>
                <span className="text-purple-400/50">|</span>
                {/* Live Thermal Sensor */}
                <span 
                  className="flex items-center gap-1 text-rose-300 font-bold" 
                  title={`Thermal Junction Sensor: ${powerTelemetry.thermalStateCelsius}°C`}
                >
                  <Flame className="w-3.5 h-3.5 text-rose-400" />
                  <span>{powerTelemetry.thermalStateCelsius}°C</span>
                </span>
              </div>

              {/* Mode Switcher: Jump into Normal App Mode */}
              <button
                onClick={() => setAndPersistUiMode("normal")}
                className="liquid-btn-cyan px-3.5 py-1.5 rounded-xl font-bold text-xs flex items-center gap-1.5 shrink-0 cursor-pointer"
                title="Switch to clean, minimalist Normal App Mode"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Normal App Mode</span>
                <span className="sm:hidden">Normal</span>
              </button>
            </div>
          </div>

          {/* Navigation Tabs - Clean, unified visionOS pill navigation */}
          <div className="relative">
            <nav className="flex items-center gap-1.5 bg-black/40 backdrop-blur-2xl p-1.5 rounded-2xl border border-white/10 text-xs overflow-x-auto max-w-full no-scrollbar touch-pan-x flex-nowrap scroll-smooth">
              
              {/* Primary 1: Dashboard Launcher */}
              <button
                onClick={() => setActiveTab("hud")}
                className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-2 min-h-[36px] touch-manipulation cursor-pointer ${
                  activeTab === "hud"
                    ? "bg-white/15 text-white border border-white/25 shadow-sm font-semibold"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06] font-medium"
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>Dashboard</span>
              </button>

              {/* Primary 1b: All-in-One AI Studio */}
              <button
                onClick={() => setActiveTab("ai_studio")}
                className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-2 min-h-[36px] touch-manipulation cursor-pointer ${
                  activeTab === "ai_studio"
                    ? "bg-white/15 text-white border border-white/25 shadow-sm font-semibold"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06] font-medium"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                <span>AI Studio</span>
              </button>

              {/* Primary 2: 4 Pillars */}
              <button
                onClick={() => setActiveTab("empire_v3")}
                className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-2 min-h-[36px] touch-manipulation cursor-pointer ${
                  activeTab === "empire_v3"
                    ? "bg-white/15 text-white border border-white/25 shadow-sm font-semibold"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06] font-medium"
                }`}
              >
                <BrainCircuit className="w-3.5 h-3.5 text-sky-400" />
                <span>4 Pillars</span>
              </button>

              {/* Primary 3: Diagnostics */}
              <button
                onClick={() => setActiveTab("diagnostics")}
                className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-2 min-h-[36px] touch-manipulation cursor-pointer ${
                  activeTab === "diagnostics"
                    ? "bg-white/15 text-white border border-white/25 shadow-sm font-semibold"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06] font-medium"
                }`}
              >
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                <span>Diagnostics</span>
              </button>

              {/* Primary 4: Jarvis Core */}
              <button
                onClick={() => setActiveTab("jarvis")}
                className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-2 min-h-[36px] touch-manipulation cursor-pointer ${
                  activeTab === "jarvis"
                    ? "bg-white/15 text-white border border-white/25 shadow-sm font-semibold"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06] font-medium"
                }`}
              >
                <Bot className="w-3.5 h-3.5 text-purple-400" />
                <span>Jarvis Core</span>
              </button>

              {/* Primary 5: Second Brain */}
              <button
                onClick={() => setActiveTab("second_brain")}
                className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-2 min-h-[36px] touch-manipulation cursor-pointer ${
                  activeTab === "second_brain"
                    ? "bg-white/15 text-white border border-white/25 shadow-sm font-semibold"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06] font-medium"
                }`}
              >
                <Hexagon className="w-3.5 h-3.5 text-sky-400" />
                <span>Second Brain</span>
              </button>

              {/* Primary 6: AI Agent */}
              <button
                onClick={() => setActiveTab("brain")}
                className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-2 min-h-[36px] touch-manipulation cursor-pointer ${
                  activeTab === "brain"
                    ? "bg-white/15 text-white border border-white/25 shadow-sm font-semibold"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06] font-medium"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                <span>AI Agent</span>
              </button>

              {/* Primary 7: Game Engine */}
              <button
                onClick={() => setActiveTab("game_engine")}
                className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-2 min-h-[36px] touch-manipulation cursor-pointer ${
                  activeTab === "game_engine"
                    ? "bg-white/15 text-white border border-white/25 shadow-sm font-semibold"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06] font-medium"
                }`}
              >
                <Gamepad2 className="w-3.5 h-3.5 text-rose-400" />
                <span>Game Engine</span>
              </button>

              {/* Primary 8: Wi-Fi NetSec */}
              <button
                onClick={() => setActiveTab("netsec")}
                className={`shrink-0 whitespace-nowrap px-3.5 py-2 rounded-xl transition-all duration-200 flex items-center gap-2 min-h-[36px] touch-manipulation cursor-pointer ${
                  activeTab === "netsec"
                    ? "bg-white/15 text-white border border-white/25 shadow-sm font-semibold"
                    : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06] font-medium"
                }`}
              >
                <Wifi className="w-3.5 h-3.5 text-sky-400" />
                <span>Wi-Fi NetSec</span>
              </button>

              {/* Divider */}
              <div className="w-[1px] h-5 bg-white/10 mx-1 shrink-0" />

              {/* More Modules VisionOS Popover Dropdown */}
              <div className="relative shrink-0">
                <button
                  onClick={() => setIsMoreModulesOpen((prev) => !prev)}
                  className={`px-3 py-2 rounded-xl transition-all duration-200 flex items-center gap-1.5 min-h-[36px] touch-manipulation cursor-pointer ${
                    [
                      "arch_studio_3d",
                      "mobile_simulator",
                      "video_studio",
                      "project_agent",
                      "hybrid_backend",
                      "eventbus",
                      "archmap",
                      "capabilities",
                      "security",
                      "tests",
                      "bundle",
                      "ai_face",
                    ].includes(activeTab)
                      ? "bg-sky-500/20 text-sky-300 border border-sky-400/30 font-semibold"
                      : "text-slate-400 hover:text-white hover:bg-white/[0.06] font-medium"
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>
                    {[
                      "arch_studio_3d",
                      "mobile_simulator",
                      "video_studio",
                      "project_agent",
                      "hybrid_backend",
                      "eventbus",
                      "archmap",
                      "capabilities",
                      "security",
                      "tests",
                      "bundle",
                      "ai_face",
                    ].includes(activeTab)
                      ? `More: ${activeTab.replace(/_/g, " ")}`
                      : "More Modules"}
                  </span>
                  <ChevronDown className={`w-3 h-3 transition-transform ${isMoreModulesOpen ? "rotate-180" : ""}`} />
                </button>

                {isMoreModulesOpen && (
                  <>
                    <div 
                      className="fixed inset-0 z-40" 
                      onClick={() => setIsMoreModulesOpen(false)} 
                    />
                    <div className="absolute right-0 top-full mt-2 z-50 w-72 rounded-2xl bg-slate-950/90 backdrop-blur-2xl border border-white/15 p-2 shadow-[0_20px_50px_rgba(0,0,0,0.8)] grid grid-cols-1 gap-1 max-h-80 overflow-y-auto no-scrollbar">
                      {[
                        { id: "arch_studio_3d", label: "3D CAD MCP Studio", icon: Boxes },
                        { id: "mobile_simulator", label: "Mobile Simulator", icon: Smartphone },
                        { id: "video_studio", label: "Video Studio", icon: Film },
                        { id: "project_agent", label: "Task Agent Orchestration", icon: CheckSquare },
                        { id: "hybrid_backend", label: "Hybrid Groq / Backend", icon: Server },
                        { id: "eventbus", label: "gRPC EventBus", icon: Radio },
                        { id: "archmap", label: "Blueprint Architecture Map", icon: Layers },
                        { id: "capabilities", label: "Capability Matrix", icon: AppWindow },
                        { id: "security", label: "Security Sandbox", icon: ShieldAlert },
                        { id: "tests", label: "Prompt CI / CD", icon: FileCheck },
                        { id: "bundle", label: "Handoff Bundle", icon: FolderTree },
                        { id: "ai_face", label: "12K AI Particle Face", icon: Sparkles },
                      ].map((item) => {
                        const Icon = item.icon;
                        const isCurrent = activeTab === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => {
                              setActiveTab(item.id as EmpireTabKey);
                              setIsMoreModulesOpen(false);
                            }}
                            className={`flex items-center gap-2.5 px-3 py-2 rounded-xl text-left text-xs transition-all ${
                              isCurrent
                                ? "bg-white/15 text-white font-medium border border-white/20"
                                : "text-slate-300 hover:text-white hover:bg-white/[0.07]"
                            }`}
                          >
                            <Icon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </>
                )}
              </div>
            </nav>
          </div>

        </div>
      </header>

      {/* Main Content Area with safe bottom clearance for the floating dock */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-4 lg:p-8 space-y-6 pb-28 sm:pb-36 overflow-x-hidden">
        
        {/* TAB 0: EMPIRE OS V3 // 4 AI AGENT PILLARS DASHBOARD */}
        {activeTab === "empire_v3" && (
          <div className="space-y-6 animate-in fade-in duration-200">
            <EmpireDashboardV3
              onNavigateToModule={(mod) => setActiveTab(mod as EmpireTabKey)}
              onOpenVoice={() => setIsVoiceOverlayOpen(true)}
            />
          </div>
        )}

        {/* TAB 0b: ALL-IN-ONE AI STUDIO DASHBOARD */}
        {activeTab === "ai_studio" && (
          <div className="animate-in fade-in duration-200">
            <ErrorBoundary fallbackTitle="AI Studio Dashboard">
              <AllInOneDashboard />
            </ErrorBoundary>
          </div>
        )}

        {/* TAB 1: CYBER HUD FLIGHT WINDOW & 3D NEURAL MATRIX */}
        {activeTab === "hud" && (
          <div className="space-y-8 animate-in fade-in duration-200">
            {/* MASTER BLUEPRINT BENTO GRID - ALL 9 CORE MODULES */}
            <BlueprintSuiteLauncher
              onSelectModule={(key) => setActiveTab(key as EmpireTabKey)}
              activeModuleKey={activeTab}
            />

            {/* EMBEDDED SUB-SYSTEMS: 3D HOLOGRAPHIC NEURAL MATRIX & TELEMETRY FEEDS */}
            <div className="pt-6 border-t border-cyan-500/20 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-900/80 border border-cyan-500/30 shadow-[0_0_20px_rgba(0,229,255,0.05)]">
                <div className="flex items-center gap-2.5">
                  <div className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-ping" />
                  <div>
                    <h3 className="font-hud text-xs sm:text-sm font-extrabold tracking-wider text-cyan-300 uppercase">
                      EMBEDDED SUB-SYSTEMS // 3D HOLOGRAPHIC NEURAL MATRIX & TELEMETRY FEEDS
                    </h3>
                    <p className="text-[10px] font-mono text-slate-400">
                      Real-time interactive synaptic core with live avionics flight vectors
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-[10px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                    AVIONICS: STREAMING
                  </span>
                  <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-300 border border-emerald-500/40">
                    3D KERNEL: ONLINE
                  </span>
                </div>
              </div>

              {/* Sub-System 1: 3D Holographic Neural Matrix Visualizer Section */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-cyan-400" />
                    <span className="font-hud text-xs font-bold tracking-wider text-slate-200 uppercase">
                      3D HOLOGRAPHIC NEURAL MATRIX // SYNAPTIC CORE
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-slate-400">
                      5 AGENT SENTINELS ACTIVE // DRAG TO ROTATE 3D
                    </span>
                    <button
                      onClick={() => setIsFullScreenMatrix(true)}
                      className="px-2.5 py-1 rounded bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-[11px] font-mono font-bold text-cyan-300 flex items-center gap-1.5 transition-all"
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                      <span>FULLSCREEN MATRIX</span>
                    </button>
                  </div>
                </div>

                <Suspense fallback={<CyberLoadingFallback title="3D SYNAPTIC MATRIX" />}>
                  <NeuralMatrix3D
                    height={340}
                    onNodeClick={(key) => setActiveMatrixNode(key)}
                    onToggleFullScreen={() => setIsFullScreenMatrix(true)}
                  />
                </Suspense>
              </div>

              {/* Sub-System 2: Main Cyber HUD Flight Window & Telemetry Feeds */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="font-hud text-xs font-bold text-slate-300 tracking-wider flex items-center gap-1.5">
                    <Activity className="w-3.5 h-3.5 text-cyan-400" />
                    AVIONICS TELEMETRY FEEDS & FLIGHT VECTORS
                  </span>
                  <span className="text-[10px] font-mono text-cyan-400">
                    REALTIME REFRESH 200MS
                  </span>
                </div>

                <HUDView
                  hudTitle={hudTitle}
                  hudStatus={hudStatus}
                  activeAlert={activeAlert}
                  telemetry={telemetry}
                  onQuickAction={handleQuickAction}
                  isAiProcessing={isAiProcessing}
                />
              </div>

              {/* Sub-System 3: In-OS Live AI Chat & Instruction Console (Groq API Backend) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <span className="font-hud text-xs font-bold text-cyan-400 tracking-wider flex items-center gap-1.5">
                    <Bot className="w-4 h-4 text-cyan-400" />
                    ORBITAL NODE AI DIRECTIVE CONSOLE // GROQ LPU BACKEND
                  </span>
                  <span className="text-[10px] font-mono text-emerald-400 font-bold">
                    ACTIVE INTERFACE ROUTE (interface/)
                  </span>
                </div>
                <InOsInstructionConsole
                  onNavigateToModule={(tab) => setActiveTab(tab as EmpireTabKey)}
                  variant="embedded"
                />
              </div>
            </div>

            {/* Sub-strip: Quick AI Orchestration Bar */}
            <div className="vision-glass p-4 rounded-2xl flex flex-wrap items-center justify-between gap-4 border-t border-white/30">
              <div className="flex items-center gap-3.5">
                <div className="p-2.5 rounded-xl bg-gradient-to-br from-violet-500/20 to-cyan-500/20 border border-white/20 text-cyan-300 shadow-[0_0_15px_rgba(0,245,255,0.25)]">
                  <BrainCircuit className="w-5 h-5 text-cyan-300" />
                </div>
                <div>
                  <h4 className="text-xs font-bold font-hud text-white tracking-wide">
                    MASTER BRAIN WORKFLOW READY
                  </h4>
                  <p className="text-[11px] font-mono-tech text-purple-300/80">
                    Switch to the Master Brain console to synthesize and execute multi-app tactical plans.
                  </p>
                </div>
              </div>

              <button
                onClick={() => setActiveTab("brain")}
                className="liquid-btn-cyan px-4 py-2 rounded-xl text-xs font-bold font-hud uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <span>OPEN AI ORCHESTRATOR</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB 1: 12,000 PARTICLE MAIN AI INTERFACE FACE (FOUR STATES) */}
        {activeTab === "ai_face" && (
          <div className="animate-in fade-in duration-200 space-y-4">
            <MainAiParticleFace
              height={620}
              workMode={isAiProcessing ? "thinking" : isVoiceOverlayOpen ? "listening" : "face"}
              onOpenVoice={() => setIsVoiceOverlayOpen(true)}
              onQuickPrompt={(prompt) => {
                setPendingChatPrompt(prompt);
                setActiveTab("brain");
              }}
            />
          </div>
        )}

        {/* TAB 1.5: 7-LAYER ARCHITECTURE BLUEPRINT */}
        {activeTab === "archmap" && (
          <div className="animate-in fade-in duration-200">
            <ArchitectureMapView onReturnToHud={() => setActiveTab("hud")} />
          </div>
        )}

        {/* TAB 2: MASTER BRAIN CONSOLE */}
        {activeTab === "brain" && (
          <div className="animate-in fade-in duration-200">
            <MasterBrainConsole
              currentPlan={currentPlan}
              isProcessing={isAiProcessing}
              onPlanGenerated={handlePlanGenerated}
              onStepExecute={handleStepExecute}
              onRequestConsent={(consent, appName, onApprove) => {
                setPendingConsent({ consent, appName, onApprove });
              }}
            />
          </div>
        )}

        {/* TAB 2.1: SYSTEM DIAGNOSTICS & TELEMETRY OBSERVABILITY */}
        {activeTab === "diagnostics" && (
          <div className="animate-in fade-in duration-200">
            <SystemDiagnosticsView
              onNavigateToModule={(tab) => {
                setActiveTab(tab as EmpireTabKey);
              }}
            />
          </div>
        )}

        {/* TAB 2.5: gRPC EVENT BUS & SENTINEL REAL-TIME LOGS */}
        {activeTab === "eventbus" && (
          <div className="animate-in fade-in duration-200">
            <RealtimeEventBusPanel />
          </div>
        )}

        {/* TAB 3: CAPABILITY REGISTRY */}
        {activeTab === "capabilities" && (
          <div className="animate-in fade-in duration-200">
            <CapabilityRegistryView onExecuteRpc={handleExecuteRpc} />
          </div>
        )}

        {/* TAB 4: SECURITY SANDBOX & AUDIT */}
        {activeTab === "security" && (
          <div className="animate-in fade-in duration-200">
            <SecuritySandboxView />
          </div>
        )}

        {/* TAB 5: PROMPT REGRESSION TESTS */}
        {activeTab === "tests" && (
          <div className="animate-in fade-in duration-200">
            <PromptRegressionView />
          </div>
        )}

        {/* TAB 6: HANDOFF BUNDLE BROWSER & EXPORTER */}
        {activeTab === "bundle" && (
          <div className="animate-in fade-in duration-200">
            <HandoffBundleBrowser />
          </div>
        )}

        {/* BLUEPRINT SUITE TAB 1: ANIMATED GAME & CANVAS ENGINE */}
        {activeTab === "game_engine" && (
          <div className="animate-in fade-in duration-200">
            <GameCanvasEngine />
          </div>
        )}

        {/* BLUEPRINT SUITE TAB 2: AI VIDEO & CHARACTER STUDIO */}
        {activeTab === "video_studio" && (
          <div className="animate-in fade-in duration-200">
            <VideoCharacterStudio />
          </div>
        )}

        {/* BLUEPRINT SUITE TAB 3: IN-OS APP BUILDER & MOBILE SIMULATOR */}
        {activeTab === "mobile_simulator" && (
          <div className="animate-in fade-in duration-200">
            <MobileSimulatorView />
          </div>
        )}

        {/* BLUEPRINT SUITE TAB 4: HYBRID BACKEND (GROQ + LOCAL FALLBACK) */}
        {activeTab === "hybrid_backend" && (
          <div className="animate-in fade-in duration-200">
            <HybridBackendConsole
              onNavigateModule={handleConsoleNavigateModule}
              preferredProvider={userSettings.provider}
            />
          </div>
        )}

        {/* BLUEPRINT SUITE TAB 5: PROJECT AI & TASK MANAGEMENT AGENT */}
        {activeTab === "project_agent" && (
          <div className="animate-in fade-in duration-200">
            <ProjectTaskAgentView />
          </div>
        )}

        {/* BLUEPRINT SUITE TAB 6: 3D ARCHITECTURAL & INTERIOR/EXTERIOR STUDIO */}
        {activeTab === "arch_studio_3d" && (
          <div className="animate-in fade-in duration-200">
            <Suspense fallback={<CyberLoadingFallback title="3D ARCHITECTURAL STUDIO" />}>
              <ArchitecturalStudio3D />
            </Suspense>
          </div>
        )}

        {/* SECOND BRAIN // QUANTIX GRAPH CANVAS & SYNAPSE CLUSTER */}
        {activeTab === "second_brain" && (
          <div className="animate-in fade-in duration-200">
            <SecondBrainDashboard />
          </div>
        )}

        {/* JARVIS CORE COMMAND CENTER & INTER-MODULE EVENT BUS (jarvis/) */}
        {activeTab === "jarvis" && (
          <div className="animate-in fade-in duration-200">
            <JarvisCommandCenter onNavigateToModule={(tab) => setActiveTab(tab as EmpireTabKey)} />
          </div>
        )}

        {/* BLUEPRINT SUITE TAB 7: NETWORK SECURITY & WI-FI AUDITING MODULE (industry/netsec) */}
        {activeTab === "netsec" && (
          <div className="animate-in fade-in duration-200">
            <WiFiAuditorView onNavigateToModule={(tab) => setActiveTab(tab as EmpireTabKey)} />
          </div>
        )}

      </main>
      </>
      )}

      {/* Fullscreen 3D Neural Matrix Modal */}
      {isFullScreenMatrix && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-xl flex flex-col p-4 lg:p-8 animate-in fade-in duration-200">
          <div className="flex items-center justify-between pb-3 border-b border-cyan-500/30">
            <div className="flex items-center gap-3">
              <Orbit className="w-5 h-5 text-cyan-400 animate-spin" />
              <div>
                <h3 className="font-hud text-base font-bold text-cyan-400 tracking-wider">
                  HOLOGRAPHIC 3D NEURAL MATRIX // FULL IMMERSION
                </h3>
                <p className="text-[11px] font-mono text-slate-400">
                  REAL-TIME AGENT SYNAPSE MESH • DRAG TO ROTATE 3D • CLICK NODE TO INSPECT
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsFullScreenMatrix(false)}
              className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-rose-400 border border-slate-700 transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="flex-1 w-full pt-4">
            <Suspense fallback={<CyberLoadingFallback title="FULLSCREEN 3D NEURAL MATRIX" />}>
              <NeuralMatrix3D
                height="100%"
                isFullScreen={true}
                onNodeClick={(key) => setActiveMatrixNode(key)}
                onToggleFullScreen={() => setIsFullScreenMatrix(false)}
              />
            </Suspense>
          </div>
        </div>
      )}

      {/* Node Inspection Card / Directive Modal */}
      {activeMatrixNode && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150">
          <div className="cyber-card w-full max-w-md p-6 rounded-2xl border border-cyan-400/50 bg-slate-950/95 shadow-[0_0_50px_rgba(0,229,255,0.25)] space-y-4">
            <div className="flex items-center justify-between border-b border-cyan-500/20 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-cyan-950 border border-cyan-400 flex items-center justify-center">
                  <Cpu className="w-4 h-4 text-cyan-400" />
                </div>
                <div>
                  <h4 className="font-hud font-bold text-slate-100 text-sm">
                    {activeMatrixNode.toUpperCase()} SENTINEL
                  </h4>
                  <span className="text-[10px] font-mono text-cyan-400 font-semibold">
                    AUTONOMOUS PROTOCOL READY
                  </span>
                </div>
              </div>
              <button
                onClick={() => setActiveMatrixNode(null)}
                className="p-1 rounded text-slate-400 hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs font-mono text-slate-300 leading-relaxed">
              Neural synaptic link confirmed with node <strong>{activeMatrixNode}</strong>. You can command this agent directly via the Master Brain orchestrator or monitor its telemetry in real time.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setActiveMatrixNode(null)}
                className="px-3 py-1.5 rounded bg-slate-800 text-xs font-mono text-slate-300 hover:text-white"
              >
                DISMISS
              </button>
              <button
                onClick={() => {
                  setActiveMatrixNode(null);
                  setActiveTab("brain");
                }}
                className="px-4 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-hud text-xs font-bold transition-all shadow-[0_0_15px_rgba(0,229,255,0.3)]"
              >
                OPEN IN MASTER BRAIN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Operator Consent Modal */}
      {pendingConsent && (
        <ConsentModal
          consent={pendingConsent.consent}
          appName={pendingConsent.appName}
          onApprove={() => {
            const cb = pendingConsent.onApprove;
            setPendingConsent(null);
            cb();
          }}
          onDeny={() => {
            setPendingConsent(null);
          }}
        />
      )}

      {/* Footer */}
      <footer className="border-t border-white/5 bg-slate-950/60 py-4 px-4 text-center text-xs text-slate-500 pb-24 sm:pb-6 font-sans">
        Empire OS · Microkernel Autonomous Operating System · Gemini AI Studio
      </footer>

      {/* Unified Floating AI Dock: Active in Blueprint HUD Mode */}
      {uiMode === "blueprint" && (
        <div className="fixed bottom-4 sm:bottom-6 left-1/2 -translate-x-1/2 z-40 vision-floating-glass px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-2xl flex items-center gap-1.5 sm:gap-2 shadow-[0_20px_50px_rgba(0,0,0,0.65)] max-w-[94vw] border border-white/15">
          <button
            onClick={() => setIsMobileConsoleOpen(true)}
            className="px-3 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-slate-200 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-all active:scale-95 touch-manipulation min-h-[40px] border border-white/10"
            title="Open In-OS AI Instruction Console"
          >
            <Bot className="w-3.5 h-3.5 text-purple-400" />
            <span className="hidden sm:inline">AI Console</span>
            <span className="sm:hidden">Console</span>
          </button>

          <button
            onClick={() => setIsVoiceOverlayOpen(true)}
            className="px-3.5 py-2 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95 touch-manipulation min-h-[40px] shadow-sm"
            title="Speak Voice Command"
          >
            <Mic className="w-3.5 h-3.5 text-slate-950 animate-pulse" />
            <span>Voice</span>
          </button>

          {activeTab !== "brain" && (
            <button
              onClick={() => setActiveTab("brain")}
              className="px-3 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] text-slate-200 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-all active:scale-95 touch-manipulation min-h-[40px] border border-white/10"
              title="Open AI Agent"
            >
              <BrainCircuit className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">AI Agent</span>
              <span className="sm:hidden">Agent</span>
            </button>
          )}
        </div>
      )}

      {/* Voice Command Interaction Overlay (Speech-to-Text -> QIC -> Quantix Brain V3 -> Kernel) */}
      <VoiceCommandOverlay
        isOpen={isVoiceOverlayOpen}
        onClose={() => setIsVoiceOverlayOpen(false)}
        activeWorkspace={uiMode === "normal" ? normalTab : activeTab}
        onNavigateToWorkspace={(tab) => {
          if (tab === "hud" || tab === "blueprint") {
            setUiMode("blueprint");
            setActiveTab("hud");
          } else if (tab === "home") {
            setUiMode("normal");
            setNormalTab("home");
          } else if (tab === "chat" || tab === "brain") {
            setUiMode("normal");
            setNormalTab(tab as NormalTabKey);
          } else if (tab === "settings") {
            setUiMode("normal");
            setNormalTab("settings");
          } else {
            setUiMode("normal");
            setNormalTab("tools");
            setActiveToolKey(tab as EmpireTabKey);
          }
        }}
        onRequestConsent={(consent, appName, onApprove) => {
          setPendingConsent({ consent, appName, onApprove });
        }}
      />

      {/* Mobile Drawer Bottom Sheet for In-OS AI Console */}
      {isMobileConsoleOpen && (
        <div 
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200"
          onClick={() => setIsMobileConsoleOpen(false)}
        >
          <div 
            className="w-full max-w-3xl max-h-[90vh] sm:max-h-[85vh] flex flex-col animate-in slide-in-from-bottom-6 duration-200"
            onClick={(e) => e.stopPropagation()}
          >
            <InOsInstructionConsole
              onNavigateToModule={(tab) => {
                setActiveTab(tab as EmpireTabKey);
                setIsMobileConsoleOpen(false);
              }}
              variant="mobile_sheet"
              isMobileDrawer={true}
              onCloseMobileDrawer={() => setIsMobileConsoleOpen(false)}
            />
          </div>
        </div>
      )}

      <GuardianApprovalBanner />
      <GuardianPanel />
    </div>
    </GuardianProvider>
  );
}

export default App;
