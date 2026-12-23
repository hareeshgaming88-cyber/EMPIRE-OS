import React, { useState, Suspense, lazy } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Activity,
  BrainCircuit,
  Bot,
  Sparkles,
  Wifi,
  Server,
  Settings,
  Layers,
  X,
  RefreshCw,
  FlaskConical,
  Check,
  Copy,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Loader2,
  Trash2,
  Radio,
  AppWindow,
  ShieldAlert as SecurityIcon,
  FileCheck,
  FolderTree,
  CheckSquare,
  Smartphone,
  Film,
  Boxes,
  ArrowLeft,
  Gauge,
} from "lucide-react";
import { useGuardian, GuardianIssue } from "../guardian/GuardianContext";
import { useAppHealth } from "../context/AppHealthContext";
import { SystemDiagnosticsView } from "./SystemDiagnosticsView";
import { EmpireDashboardV3 } from "./EmpireDashboardV3";
import { JarvisCommandCenter } from "../jarvis/JarvisCommandCenter";
import { MasterBrainConsole } from "./MasterBrainConsole";
import { WiFiAuditorView } from "../interface/WiFiAuditorView";
import { HybridBackendConsole } from "./HybridBackendConsole";
import { NormalAppSettings, UserSettings } from "./NormalAppSettings";
import { RealtimeEventBusPanel } from "./RealtimeEventBusPanel";
import { ArchitectureMapView } from "./ArchitectureMapView";
import { CapabilityRegistryView } from "./CapabilityRegistryView";
import { SecuritySandboxView } from "./SecuritySandboxView";
import { PromptRegressionView } from "./PromptRegressionView";
import { HandoffBundleBrowser } from "./HandoffBundleBrowser";
import { ProjectTaskAgentView } from "./ProjectTaskAgentView";
import { MobileSimulatorView } from "./MobileSimulatorView";
import { VideoCharacterStudio } from "./VideoCharacterStudio";
import { HUDView } from "./HUDView";
import { MainAiParticleFace } from "./MainAiParticleFace";
import { ErrorBoundary } from "./ErrorBoundary";
import { PowerState } from "../power/system_power_monitor";
import { MasterPlan, PlanStep, UserConsentRequest, TelemetryData } from "../types/empire";

const ArchitecturalStudio3D = lazy(() =>
  import("./ArchitecturalStudio3D").then((m) => ({ default: m.ArchitecturalStudio3D }))
);

export type HubSectionKey =
  | "guardian"
  | "diagnostics"
  | "pillars"
  | "jarvis"
  | "agent"
  | "netsec"
  | "api_status"
  | "settings"
  | "more";

export type AdvancedModuleKey =
  | "hud"
  | "eventbus"
  | "archmap"
  | "capabilities"
  | "security"
  | "tests"
  | "bundle"
  | "project_agent"
  | "mobile_simulator"
  | "video_studio"
  | "arch_studio_3d"
  | "ai_face";

interface SystemGuardianHubProps {
  activeSection: HubSectionKey;
  onSelectSection: (section: HubSectionKey) => void;
  activeAdvancedModule?: AdvancedModuleKey | null;
  onSelectAdvancedModule?: (mod: AdvancedModuleKey | null) => void;
  onNavigateWorkspace: (target: string) => void;
  onOpenVoice: () => void;
  userSettings: UserSettings;
  onSettingsUpdated: (next: UserSettings) => void;
  powerTelemetry: PowerState;
  onRefreshPower: () => void;
  currentPlan: MasterPlan | null;
  isAiProcessing: boolean;
  onPlanGenerated: (plan: MasterPlan) => void;
  onStepExecute: (step: PlanStep) => Promise<any>;
  onRequestConsent: (consent: UserConsentRequest, appName: string, onApprove: () => void) => void;
  onExecuteRpc: (appId: string, action: string, params: any) => Promise<any>;
  hudTitle: string;
  hudStatus: string;
  activeAlert?: string;
  telemetry: TelemetryData;
  onQuickAction: (actionId: string, label: string) => Promise<void>;
}

const HUB_TABS: {
  key: HubSectionKey;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "guardian", label: "Guardian", icon: ShieldCheck },
  { key: "diagnostics", label: "Diagnostics", icon: Activity },
  { key: "pillars", label: "4 Pillars", icon: BrainCircuit },
  { key: "jarvis", label: "Jarvis Core", icon: Bot },
  { key: "agent", label: "AI Agent", icon: Sparkles },
  { key: "netsec", label: "Wi-Fi NetSec", icon: Wifi },
  { key: "api_status", label: "API & Model", icon: Server },
  { key: "settings", label: "Settings", icon: Settings },
  { key: "more", label: "More", icon: Layers },
];

const ADVANCED_MODULES: {
  key: AdvancedModuleKey;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { key: "hud", label: "Avionics HUD", description: "Interactive tactical flight HUD & vectors.", icon: Gauge },
  { key: "project_agent", label: "Project Task Agent", description: "Sprint planning & task automation.", icon: CheckSquare },
  { key: "mobile_simulator", label: "Mobile Simulator", description: "Flutter preview & hot-reload sandbox.", icon: Smartphone },
  { key: "video_studio", label: "Character Studio", description: "AI character personas & scenes.", icon: Film },
  { key: "arch_studio_3d", label: "3D CAD Studio", description: "Interactive 3D architectural workspace.", icon: Boxes },
  { key: "ai_face", label: "AI Particle Face", description: "12K particle voice interaction core.", icon: Sparkles },
  { key: "eventbus", label: "EventBus Logs", description: "Real-time inter-module event stream.", icon: Radio },
  { key: "archmap", label: "Architecture Map", description: "System layers & subsystem graph.", icon: Layers },
  { key: "capabilities", label: "Capability Registry", description: "Registered RPC actions & permissions.", icon: AppWindow },
  { key: "security", label: "Security Sandbox", description: "Zero-trust audit trail & policies.", icon: SecurityIcon },
  { key: "tests", label: "Prompt Regression", description: "Automated prompt test suite.", icon: FileCheck },
  { key: "bundle", label: "Handoff Bundle", description: "Browse & export project bundle.", icon: FolderTree },
];

export const SystemGuardianHub: React.FC<SystemGuardianHubProps> = ({
  activeSection,
  onSelectSection,
  activeAdvancedModule,
  onSelectAdvancedModule,
  onNavigateWorkspace,
  onOpenVoice,
  userSettings,
  onSettingsUpdated,
  powerTelemetry,
  onRefreshPower,
  currentPlan,
  isAiProcessing,
  onPlanGenerated,
  onStepExecute,
  onRequestConsent,
  onExecuteRpc,
  hudTitle,
  hudStatus,
  activeAlert,
  telemetry,
  onQuickAction,
}) => {
  const {
    healthChecks,
    overallStatus,
    isScanning,
    lastScanAt,
    issues,
    pendingApprovals,
    isPanelOpen,
    telemetryPollingEnabled,
    closePanel,
    setTelemetryPollingEnabled,
    runFullDiagnostic,
    approveProposal,
    rejectProposal,
    simulateTestIssue,
    clearResolvedIssues,
  } = useGuardian();
  const {
    tabs: trackedTabs,
    snapshot: tabHealthSnapshot,
    isRefreshing: isRefreshingTabHealth,
    refreshBackendHealth,
  } = useAppHealth();

  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [internalAdvancedModule, setInternalAdvancedModule] = useState<AdvancedModuleKey | null>(null);
  const advancedModule = activeAdvancedModule !== undefined ? activeAdvancedModule : internalAdvancedModule;
  const setAdvancedModule = (mod: AdvancedModuleKey | null) => {
    setInternalAdvancedModule(mod);
    onSelectAdvancedModule?.(mod);
  };

  if (!isPanelOpen) return null;

  const copyPatch = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Ignore clipboard denial
    }
  };

  const handleModuleRoute = (tab: string) => {
    const map: Record<string, HubSectionKey> = {
      diagnostics: "diagnostics",
      empire_v3: "pillars",
      jarvis: "jarvis",
      brain: "agent",
      netsec: "netsec",
      hybrid_backend: "api_status",
      settings: "settings",
    };
    if (map[tab]) {
      setAdvancedModule(null);
      onSelectSection(map[tab]);
      return;
    }
    if (ADVANCED_MODULES.some((m) => m.key === tab)) {
      setAdvancedModule(tab as AdvancedModuleKey);
      onSelectSection("more");
      return;
    }
    closePanel();
    onNavigateWorkspace(tab);
  };

  const renderIssueCard = (issue: GuardianIssue) => {
    const diag = issue.diagnosis;
    const isPending = issue.status === "awaiting_approval" && diag;

    return (
      <div
        key={issue.id}
        className={`rounded-xl border p-5 space-y-3 ${
          isPending
            ? "bg-amber-950/15 border-amber-500/40"
            : issue.status === "approved"
            ? "bg-emerald-950/10 border-emerald-500/25"
            : "bg-[#1E293B] border-[#334155]"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-slate-200">{issue.source}</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-400 capitalize">{issue.type.replace(/_/g, " ")}</span>
            {issue.statusCode && (
              <>
                <span className="text-slate-600">·</span>
                <span className="font-mono tabular-nums text-amber-300">HTTP {issue.statusCode}</span>
              </>
            )}
          </div>
          <span className="text-[11px] font-mono tabular-nums text-slate-500">{issue.timestamp}</span>
        </div>

        <p className="text-xs font-mono text-slate-300 bg-[#0F172A] rounded-lg px-3 py-2 border border-[#334155] break-words">
          {issue.message}
        </p>

        {issue.status === "diagnosing" && (
          <div className="flex items-center gap-2 text-xs text-[#818CF8]">
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            <span>Analyzing with free Gemini Flash...</span>
          </div>
        )}

        {issue.status === "diagnosis_failed" && (
          <p className="text-xs text-rose-300">
            Diagnosis unavailable: {issue.diagnosisError || "Please retry manually."}
          </p>
        )}

        {diag && (
          <div className="space-y-3 pt-1 text-xs">
            <div className="space-y-1.5 leading-relaxed">
              <div>
                <span className="font-semibold text-slate-200">What went wrong: </span>
                <span className="text-slate-300">{diag.whatWentWrong}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-200">Why it happened: </span>
                <span className="text-slate-300">{diag.whyItHappened}</span>
              </div>
              <div>
                <span className="font-semibold text-slate-200">Recommended fix: </span>
                <span className="text-slate-300">{diag.recommendedFix}</span>
              </div>
            </div>

            {diag.patchCode && (
              <div className="rounded-lg bg-[#0F172A] border border-[#334155] overflow-hidden">
                <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#334155] text-[11px] text-slate-400">
                  <span className="font-mono truncate">{diag.filePath}</span>
                  <button
                    type="button"
                    onClick={() => void copyPatch(issue.id, diag.patchCode)}
                    className="flex items-center gap-1 text-[#818CF8] hover:text-indigo-300 cursor-pointer shrink-0 ml-2"
                  >
                    {copiedId === issue.id ? (
                      <>
                        <Check className="w-3 h-3 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3" />
                        <span>Copy Patch</span>
                      </>
                    )}
                  </button>
                </div>
                <pre className="p-3 overflow-x-auto font-mono text-[11px] leading-relaxed text-slate-200">
                  {diag.patchCode}
                </pre>
              </div>
            )}

            <p className="text-[11px] text-slate-400">
              Safe action on approval: <span className="text-slate-200">{diag.safeActionLabel}</span>
            </p>

            {isPending ? (
              <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-[#334155]">
                <button
                  type="button"
                  onClick={() => rejectProposal(issue.id)}
                  className="px-4 py-2 rounded-lg bg-[#0F172A] hover:bg-rose-950/60 border border-[#334155] hover:border-rose-500/40 text-xs font-medium text-slate-200 hover:text-rose-200 cursor-pointer"
                >
                  Reject
                </button>
                <button
                  type="button"
                  onClick={() => void approveProposal(issue.id)}
                  className="px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#5558E6] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Approve & Apply Fix</span>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] pt-1">
                {issue.status === "approved" ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                )}
                <span className={issue.status === "approved" ? "text-emerald-300" : "text-slate-400"}>
                  {issue.resolutionNote}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderAdvancedModule = (modKey: AdvancedModuleKey) => {
    switch (modKey) {
      case "hud":
        return (
          <HUDView
            hudTitle={hudTitle}
            hudStatus={hudStatus}
            activeAlert={activeAlert}
            telemetry={telemetry}
            onQuickAction={onQuickAction}
            isAiProcessing={isAiProcessing}
          />
        );
      case "eventbus":
        return <RealtimeEventBusPanel />;
      case "archmap":
        return <ArchitectureMapView onReturnToHud={() => setAdvancedModule(null)} />;
      case "capabilities":
        return <CapabilityRegistryView onExecuteRpc={onExecuteRpc} />;
      case "security":
        return <SecuritySandboxView />;
      case "tests":
        return <PromptRegressionView />;
      case "bundle":
        return <HandoffBundleBrowser />;
      case "project_agent":
        return <ProjectTaskAgentView />;
      case "mobile_simulator":
        return <MobileSimulatorView />;
      case "video_studio":
        return <VideoCharacterStudio />;
      case "arch_studio_3d":
        return (
          <Suspense
            fallback={
              <div className="p-10 text-center text-xs text-slate-400">
                Loading 3D Architectural Studio...
              </div>
            }
          >
            <ArchitecturalStudio3D />
          </Suspense>
        );
      case "ai_face":
        return (
          <MainAiParticleFace
            height={520}
            workMode={isAiProcessing ? "thinking" : "face"}
            onOpenVoice={onOpenVoice}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex justify-end"
      onClick={closePanel}
    >
      <aside
        role="dialog"
        aria-modal="true"
        aria-label="System & Guardian Hub"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-5xl h-full bg-[#0F172A] border-l border-[#334155] flex flex-col shadow-2xl"
      >
        {/* Hub Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-[#334155] bg-[#0F172A]">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 ${
                pendingApprovals.length > 0 || overallStatus === "error"
                  ? "bg-amber-500/15 border-amber-500/35 text-amber-300"
                  : "bg-emerald-500/15 border-emerald-500/35 text-emerald-300"
              }`}
            >
              {pendingApprovals.length > 0 || overallStatus === "error" ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <ShieldCheck className="w-5 h-5" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-white truncate">
                System & Guardian Hub
              </h2>
              <p className="text-xs text-slate-400 truncate">
                Admin modules, diagnostics, API status & human-in-the-loop self-repair
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Telemetry Polling Toggle — OFF by default */}
            <button
              type="button"
              onClick={() => setTelemetryPollingEnabled(!telemetryPollingEnabled)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors cursor-pointer ${
                telemetryPollingEnabled
                  ? "bg-[#6366F1]/15 border-[#6366F1]/40 text-indigo-200"
                  : "bg-[#1E293B] border-[#334155] text-slate-300 hover:bg-slate-700/70"
              }`}
              title="Toggle automatic background health polling (off by default to prevent rate limits)"
            >
              <span>Polling: {telemetryPollingEnabled ? "On" : "Off"}</span>
              <span
                className={`w-7 h-4 rounded-full p-0.5 transition-colors flex items-center ${
                  telemetryPollingEnabled ? "bg-[#6366F1] justify-end" : "bg-slate-700 justify-start"
                }`}
              >
                <span className="w-3 h-3 rounded-full bg-white" />
              </span>
            </button>

            <button
              type="button"
              onClick={closePanel}
              aria-label="Close System & Guardian Hub"
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-[#1E293B] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Consolidated Sub-Navigation Tabs */}
        <div className="px-5 py-2.5 border-b border-[#334155] bg-[#0F172A] overflow-x-auto">
          <nav aria-label="System modules" className="flex items-center gap-1 min-w-max">
            {HUB_TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeSection === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    onSelectSection(tab.key);
                    if (tab.key !== "more") setAdvancedModule(null);
                  }}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    isActive
                      ? "bg-[#6366F1]/15 text-white border border-[#6366F1]/35"
                      : "text-slate-400 hover:text-slate-100 hover:bg-[#1E293B] border border-transparent"
                  }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isActive ? "text-[#818CF8]" : "text-slate-500"}`} />
                  <span>{tab.label}</span>
                  {tab.key === "guardian" && pendingApprovals.length > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-amber-500 text-slate-950 text-[10px] font-bold">
                      {pendingApprovals.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Hub Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          <ErrorBoundary
            tabKey={activeSection === "more" && advancedModule ? advancedModule : activeSection}
            fallbackTitle={`System Hub: ${activeSection === "more" && advancedModule ? advancedModule : activeSection}`}
          >
            {activeSection === "guardian" && (
              <div className="space-y-6">
                {/* Manual Diagnostic Toolbar */}
                <div className="rounded-xl bg-[#1E293B] border border-[#334155] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-sm font-semibold text-white">
                      Manual Health Scan & Approval Gate
                    </div>
                    <p className="text-xs text-slate-400">
                      {lastScanAt ? `Last scanned at ${lastScanAt}. ` : "Telemetry polling is off by default to avoid rate limits. "}
                      Passive error detection remains active and always asks before applying fixes.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={simulateTestIssue}
                      className="px-3.5 py-2 rounded-lg bg-[#0F172A] hover:bg-slate-800 border border-[#334155] text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <FlaskConical className="w-3.5 h-3.5 text-slate-400" />
                      <span>Test Approval Flow</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void runFullDiagnostic()}
                      disabled={isScanning}
                      className="px-4 py-2 rounded-lg bg-[#6366F1] hover:bg-[#5558E6] disabled:opacity-50 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? "animate-spin" : ""}`} />
                      <span>{isScanning ? "Scanning..." : "Run Full System Diagnostic"}</span>
                    </button>
                  </div>
                </div>

                {/* Health Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {healthChecks.map((check) => {
                    const isOk = check.status === "healthy";
                    const isWarn = check.status === "warning";
                    const isErr = check.status === "error";
                    return (
                      <div
                        key={check.id}
                        className="rounded-xl bg-[#1E293B] border border-[#334155] p-4 space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-100">{check.name}</span>
                          <span
                            className={`flex items-center gap-1 text-[11px] font-medium ${
                              isOk
                                ? "text-emerald-400"
                                : isWarn
                                ? "text-amber-300"
                                : isErr
                                ? "text-rose-400"
                                : "text-slate-400"
                            }`}
                          >
                            {isOk && <CheckCircle2 className="w-3.5 h-3.5" />}
                            {isWarn && <AlertTriangle className="w-3.5 h-3.5" />}
                            {isErr && <XCircle className="w-3.5 h-3.5" />}
                            {check.status === "checking" && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                            <span className="capitalize">{check.status}</span>
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{check.message}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Centralized Live Tab Health Registry (Fed to Main AI) */}
                <div className="rounded-xl bg-[#1E293B] border border-[#334155] p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h3 className="text-sm font-semibold text-white">
                        Live Tab & Module Health Monitor ({tabHealthSnapshot.overallSummary.total})
                      </h3>
                      <p className="text-xs text-slate-400">
                        {tabHealthSnapshot.overallSummary.healthy} healthy · {tabHealthSnapshot.overallSummary.incomplete} incomplete · {tabHealthSnapshot.overallSummary.simulated} simulated · {tabHealthSnapshot.overallSummary.crashed} crashed
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void refreshBackendHealth()}
                      disabled={isRefreshingTabHealth}
                      className="px-3 py-1.5 rounded-lg bg-[#0F172A] hover:bg-slate-800 border border-[#334155] text-xs text-slate-200 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingTabHealth ? "animate-spin" : ""}`} />
                      <span>Refresh Status</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-80 overflow-y-auto pr-1">
                    {trackedTabs.map((tab) => {
                      const statusClass =
                        tab.status === "crashed"
                          ? "text-rose-400"
                          : tab.status === "incomplete" || tab.status === "degraded" || tab.status === "missing_api"
                          ? "text-amber-300"
                          : tab.status === "simulated"
                          ? "text-sky-300"
                          : "text-emerald-400";
                      return (
                        <button
                          key={tab.key}
                          type="button"
                          onClick={() => handleModuleRoute(tab.key)}
                          className="text-left rounded-lg bg-[#0F172A] hover:bg-slate-800/80 border border-[#334155] p-3 space-y-1 transition-colors cursor-pointer"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-slate-100 truncate">
                              {tab.label}
                            </span>
                            <span className={`text-[11px] font-mono shrink-0 ${statusClass}`}>
                              {tab.status}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-400 line-clamp-2">
                            {tab.lastError ? `Error: ${tab.lastError}` : tab.summary}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Diagnostics & Approval Queue */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-200">
                      Diagnostics & Approval Queue ({issues.length})
                    </h3>
                    {issues.some((i) => i.status === "approved" || i.status === "rejected" || i.status === "diagnosis_failed") && (
                      <button
                        type="button"
                        onClick={clearResolvedIssues}
                        className="text-xs text-slate-400 hover:text-slate-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>Clear resolved</span>
                      </button>
                    )}
                  </div>

                  {issues.length === 0 ? (
                    <div className="rounded-xl bg-[#1E293B] border border-[#334155] p-8 text-center space-y-2">
                      <ShieldCheck className="w-6 h-6 text-emerald-400 mx-auto" />
                      <p className="text-sm font-medium text-slate-100">No issues queued</p>
                      <p className="text-xs text-slate-400 max-w-md mx-auto">
                        Errors caught from your workspace will appear here with a plain-language Gemini Flash diagnosis waiting for your approval.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-3">{issues.map(renderIssueCard)}</div>
                  )}
                </div>
              </div>
            )}

            {activeSection === "diagnostics" && (
              <SystemDiagnosticsView onNavigateToModule={handleModuleRoute} />
            )}

            {activeSection === "pillars" && (
              <EmpireDashboardV3
                onNavigateToModule={handleModuleRoute}
                onOpenVoice={onOpenVoice}
              />
            )}

            {activeSection === "jarvis" && (
              <JarvisCommandCenter onNavigateToModule={handleModuleRoute} />
            )}

            {activeSection === "agent" && (
              <MasterBrainConsole
                currentPlan={currentPlan}
                isProcessing={isAiProcessing}
                onPlanGenerated={onPlanGenerated}
                onStepExecute={onStepExecute}
                onRequestConsent={onRequestConsent}
              />
            )}

            {activeSection === "netsec" && (
              <WiFiAuditorView onNavigateToModule={handleModuleRoute} />
            )}

            {activeSection === "api_status" && (
              <HybridBackendConsole
                onNavigateModule={handleModuleRoute}
                preferredProvider={userSettings.provider}
              />
            )}

            {activeSection === "settings" && (
              <NormalAppSettings
                onToggleBlueprintMode={() => onSelectSection("more")}
                currentHudLayout={userSettings.hudLayout}
                onSettingsUpdated={onSettingsUpdated}
                powerTelemetry={powerTelemetry}
                onRefreshPower={onRefreshPower}
              />
            )}

            {activeSection === "more" && (
              <div className="space-y-4">
                {advancedModule ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setAdvancedModule(null)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-slate-700/70 border border-[#334155] text-xs text-slate-200 cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Back to Advanced Modules</span>
                    </button>
                    {renderAdvancedModule(advancedModule)}
                  </>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {ADVANCED_MODULES.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setAdvancedModule(item.key)}
                          className="rounded-xl bg-[#1E293B] hover:bg-slate-700/50 border border-[#334155] hover:border-[#6366F1]/50 p-5 text-left transition-colors space-y-2 cursor-pointer"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-[#0F172A] border border-[#334155] flex items-center justify-center text-[#818CF8] shrink-0">
                              <Icon className="w-4 h-4" />
                            </div>
                            <span className="text-sm font-medium text-white truncate">
                              {item.label}
                            </span>
                          </div>
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {item.description}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </ErrorBoundary>
        </div>
      </aside>
    </div>
  );
};
