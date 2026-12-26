// File: src/jarvis/JarvisCommandCenter.tsx
import React, { useState, useEffect } from "react";
import { AIModelSwitcher } from "../components/AIModelSwitcher";
import { 
  Bot, 
  Send, 
  Sparkles, 
  Cpu, 
  Layers, 
  Gamepad2, 
  Palette, 
  Smartphone, 
  ShieldCheck, 
  Activity, 
  Radio, 
  Terminal, 
  Zap, 
  RefreshCw, 
  CheckCircle2, 
  ArrowRight,
  Database,
  Sliders,
  Play,
  ShieldAlert,
  XCircle
} from "lucide-react";

interface ConnectedModule {
  id: string;
  name: string;
  category: "game_engine" | "figma_bridge" | "app_builder" | "security" | "telemetry";
  status: "ONLINE" | "BUSY" | "STANDBY";
  lastPingMs: number;
  eventSubscriptions: string[];
}

interface JarvisCommandExecutionResult {
  executionId: string;
  timestamp: string;
  command: string;
  status?: "EXECUTED" | "CONFIRMATION_REQUIRED" | "BLOCKED";
  confirmationDetails?: {
    requiredScope: string;
    riskLevel: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    category: string;
    warningMessage: string;
  };
  intent: {
    rawCommand: string;
    targetModule: string;
    action: string;
    parameters: Record<string, any>;
    aiRouting: string;
  };
  aiResponse: {
    success: boolean;
    model: string;
    source: string;
    output: string;
    tokensGenerated: number;
    durationMs: number;
    workload: {
      queueLength: number;
      cpuLoadPercent: number;
      memoryAllocatedMb: number;
    };
  };
  eventBusAck: {
    eventId: string;
    success: boolean;
    routedTo: string[];
  };
  durationMs: number;
}

interface JarvisCommandCenterProps {
  onNavigateToModule?: (tab: string) => void;
}

export const JarvisCommandCenter: React.FC<JarvisCommandCenterProps> = ({ onNavigateToModule }) => {
  const [commandInput, setCommandInput] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [routingMode, setRoutingMode] = useState<"OLLAMA_LOCAL" | "HYBRID" | "GEMINI_CLOUD">("OLLAMA_LOCAL");
  const [selectedModel, setSelectedModel] = useState("llama3:8b");
  const [modules, setModules] = useState<ConnectedModule[]>([]);
  const [history, setHistory] = useState<JarvisCommandExecutionResult[]>([]);
  const [ollamaStatus, setOllamaStatus] = useState<{ reachable: boolean; endpoint: string; defaultModel: string } | null>(null);
  const [availableModels, setAvailableModels] = useState<string[]>(["llama3:8b", "mistral:7b", "phi3:mini"]);
  const [lastExecuted, setLastExecuted] = useState<JarvisCommandExecutionResult | null>(null);
  const [pendingApproval, setPendingApproval] = useState<JarvisCommandExecutionResult | null>(null);

  const quickDirectives = [
    {
      label: "Game: Spawn Wave",
      text: "Jarvis, instruct Game Engine to spawn a swarm of 15 hostile targets and calibrate photon laser velocity",
      target: "game_engine",
    },
    {
      label: "Figma: Sync Tokens",
      text: "Jarvis, pull Figma design tokens and apply Cyber Cyan #00E5FF & Radiant Pink #FF0055 to OS HUD",
      target: "figma_bridge",
    },
    {
      label: "App Builder: Hot Reload",
      text: "Jarvis, trigger 24ms hot reload on the Mobile Simulator for the Empire VPN Flutter micro-app",
      target: "app_builder",
    },
    {
      label: "Security: Rotate KMS",
      text: "Jarvis, run security sandbox isolation and rotate KMS zero-trust root tokens",
      target: "security",
    },
  ];

  // Fetch Jarvis status and module topology
  const fetchStatus = async () => {
    try {
      const res = await fetch("/api/jarvis/status");
      if (res.ok) {
        const data = await res.json();
        setModules(data.modules || []);
        setOllamaStatus(data.ollama || null);
        if (data.history && data.history.length > 0 && !lastExecuted) {
          setHistory(data.history);
          setLastExecuted(data.history[0]);
        }
      }

      const modelsRes = await fetch("/api/jarvis/ollama/models");
      if (modelsRes.ok) {
        const mData = await modelsRes.json();
        if (mData.models && mData.models.length > 0) {
          setAvailableModels(mData.models);
        }
      }
    } catch (err) {
      console.error("Failed to load Jarvis status:", err);
    }
  };

  useEffect(() => {
    fetchStatus();
    const interval = setInterval(fetchStatus, 6000);
    return () => clearInterval(interval);
  }, []);

  const handleSendCommand = async (textToUse?: string, consentToken?: string) => {
    const text = textToUse || commandInput;
    if (!text.trim()) return;

    setIsProcessing(true);
    try {
      const res = await fetch("/api/jarvis/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          command: text,
          routing: routingMode,
          ...(consentToken ? { consent_token: consentToken } : {}),
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.result) {
          setLastExecuted(data.result);
          setHistory((prev) => [data.result, ...prev.slice(0, 19)]);
          if (data.result.status === "CONFIRMATION_REQUIRED") {
            setPendingApproval(data.result);
          } else {
            setPendingApproval(null);
            if (!textToUse) setCommandInput("");
          }
        }
      }
    } catch (err) {
      console.error("Jarvis command failed:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApprovePending = async () => {
    if (!pendingApproval?.confirmationDetails) return;
    const scope = pendingApproval.confirmationDetails.requiredScope;
    const cmd = pendingApproval.command;
    setIsProcessing(true);
    try {
      const consentRes = await fetch("/api/audit/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_id: pendingApproval.intent.targetModule,
          capability: scope,
          decision: "approved",
          user: "jarvis-ui-operator",
        }),
      });
      if (consentRes.ok) {
        const consentData = await consentRes.json();
        if (consentData.capabilityToken) {
          setPendingApproval(null);
          await handleSendCommand(cmd, consentData.capabilityToken);
          return;
        }
      }
    } catch (err) {
      console.error("Failed to approve action:", err);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleDenyPending = async () => {
    if (!pendingApproval?.confirmationDetails) {
      setPendingApproval(null);
      return;
    }
    try {
      await fetch("/api/audit/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_id: pendingApproval.intent.targetModule,
          capability: pendingApproval.confirmationDetails.requiredScope,
          decision: "denied",
          user: "jarvis-ui-operator",
        }),
      });
    } catch {
      // ignore audit error on client deny
    }
    setPendingApproval(null);
  };

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className="vision-card p-6 rounded-2xl relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/15 flex items-center justify-center text-sky-400 shadow-sm">
              <Bot className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight font-sans">
                  Jarvis Core Command Center
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-sky-500/10 text-sky-300 border border-sky-400/30">
                  v4.1 Active
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5 font-normal">
                Centralized orchestration module routing directives across Event Bus to Game Engine, 3D Studio, and App Builder.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* AI Model Switcher: Gemini (Primary), Groq, OpenRouter */}
            <div className="bg-white/[0.04] p-2 rounded-xl border border-white/10">
              <AIModelSwitcher compact onChanged={() => setRoutingMode("GEMINI_CLOUD")} />
            </div>

            {/* Local AI (Ollama) Health Indicator */}
            <div className="flex items-center gap-3 bg-white/[0.04] p-2.5 rounded-xl border border-white/10">
            <div className="flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${ollamaStatus?.reachable ? "bg-emerald-400" : "bg-sky-400"} animate-pulse`} />
              <div>
                <span className="text-[10px] text-slate-400 block leading-none font-medium">Local Inference</span>
                <span className="text-xs font-mono font-medium text-slate-200">
                  {ollamaStatus?.reachable ? "Ollama Active (:11434)" : "Local Microkernel"}
                </span>
              </div>
            </div>

            <div className="h-6 w-[1px] bg-white/10" />

            <button
              onClick={fetchStatus}
              className="p-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white transition-all"
              title="Refresh connection status"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Grid: Command Box & Inter-Module Bus Topology */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left 7 Columns: Command Dispatch & AI Routing */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Directive Input Console */}
          <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 space-y-4">
            
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/20 pb-3">
              <span className="text-xs font-hud font-bold text-cyan-300 flex items-center gap-2">
                <Terminal className="w-4 h-4 text-cyan-400" />
                <span>COMMAND DIRECTIVE DISPATCH</span>
              </span>

              {/* Workload Balancer Selector */}
              <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800 text-[11px] font-mono">
                <button
                  onClick={() => setRoutingMode("OLLAMA_LOCAL")}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    routingMode === "OLLAMA_LOCAL"
                      ? "bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,229,255,0.3)]"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Ollama (Local)
                </button>
                <button
                  onClick={() => setRoutingMode("HYBRID")}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    routingMode === "HYBRID"
                      ? "bg-purple-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(168,85,247,0.3)]"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Hybrid Router
                </button>
                <button
                  onClick={() => setRoutingMode("GEMINI_CLOUD")}
                  className={`px-2.5 py-1 rounded-lg transition-all ${
                    routingMode === "GEMINI_CLOUD"
                      ? "bg-emerald-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(124,255,178,0.3)]"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  Gemini 3.8
                </button>
              </div>
            </div>

            {/* Quick Suggestions */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-mono text-slate-400 flex items-center gap-1">
                <Zap className="w-3 h-3 text-cyan-400" />
                <span>QUICK INTER-MODULE ACTIONS:</span>
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {quickDirectives.map((d, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setCommandInput(d.text);
                      handleSendCommand(d.text);
                    }}
                    className="p-2 rounded-xl bg-slate-900/90 border border-slate-800 hover:border-cyan-500/40 text-left transition-all group"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-hud font-bold text-cyan-300 group-hover:text-cyan-200">
                        {d.label}
                      </span>
                      <ArrowRight className="w-3 h-3 text-slate-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all" />
                    </div>
                    <p className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                      {d.text}
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Input Box */}
            <div className="relative">
              <textarea
                value={commandInput}
                onChange={(e) => setCommandInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSendCommand();
                  }
                }}
                placeholder="Give Jarvis a directive (e.g. 'Jarvis, speed up Game Engine by 2x and hot reload the Flutter simulator')..."
                className="w-full bg-slate-950/90 border border-slate-800 rounded-xl p-3.5 pr-28 text-xs font-mono text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-400/80 resize-none h-24"
              />
              <div className="absolute right-3 bottom-3 flex items-center gap-2">
                <button
                  onClick={() => handleSendCommand()}
                  disabled={isProcessing || !commandInput.trim()}
                  className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-hud text-xs font-bold transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(0,229,255,0.4)]"
                >
                  {isProcessing ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>ROUTING...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-3.5 h-3.5" />
                      <span>EXECUTE</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>

          {/* Latest Execution Card */}
          {lastExecuted && (
            <div className="cyber-card p-5 rounded-2xl border border-cyan-500/40 bg-slate-950/70 space-y-3">
              <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-xs font-hud font-bold text-slate-100">
                    INTER-MODULE DISPATCH EXECUTED
                  </span>
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-500/30">
                    {lastExecuted.durationMs}ms
                  </span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">
                  EVENT ID: {lastExecuted.eventBusAck.eventId}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center text-xs font-mono">
                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">TARGET MODULE</span>
                  <span className="font-bold text-cyan-300 uppercase">{lastExecuted.intent.targetModule}</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">ACTION BUS</span>
                  <span className="font-bold text-emerald-300">{lastExecuted.intent.action}</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">AI ENGINE</span>
                  <span className="font-bold text-purple-300">{lastExecuted.aiResponse.source}</span>
                </div>
                <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                  <span className="text-[10px] text-slate-400 block">WORKLOAD CPU</span>
                  <span className="font-bold text-amber-300">{lastExecuted.aiResponse.workload.cpuLoadPercent}%</span>
                </div>
              </div>

              {/* Kernel Action Gate Explicit Approval Card */}
              {pendingApproval && pendingApproval.confirmationDetails && (
                <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/50 space-y-3">
                  <div className="flex items-start gap-2.5">
                    <ShieldAlert className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <div className="text-xs font-hud font-bold text-amber-300 tracking-wide">
                        ACTION GATE APPROVAL REQUIRED ({pendingApproval.confirmationDetails.riskLevel})
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">
                        {pendingApproval.confirmationDetails.warningMessage}
                      </p>
                      <div className="text-[10px] font-mono text-amber-200/80">
                        Scope: {pendingApproval.confirmationDetails.requiredScope} • Category: {pendingApproval.confirmationDetails.category}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <button
                      onClick={handleDenyPending}
                      disabled={isProcessing}
                      className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-mono flex items-center gap-1.5 transition-all"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      Deny
                    </button>
                    <button
                      onClick={handleApprovePending}
                      disabled={isProcessing}
                      className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-hud font-bold flex items-center gap-1.5 transition-all"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Approve &amp; Execute
                    </button>
                  </div>
                </div>
              )}

              {/* Output terminal */}
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-300 whitespace-pre-wrap leading-relaxed">
                {lastExecuted.aiResponse.output}
              </div>

              {/* Quick Jump to Target Module */}
              {onNavigateToModule && (
                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    onClick={() => {
                      if (lastExecuted.intent.targetModule === "game_engine") onNavigateToModule("game_engine");
                      else if (lastExecuted.intent.targetModule === "app_builder") onNavigateToModule("mobile_simulator");
                      else if (lastExecuted.intent.targetModule === "security") onNavigateToModule("security");
                      else onNavigateToModule("hud");
                    }}
                    className="px-3 py-1.5 rounded-lg bg-cyan-950 hover:bg-cyan-900 border border-cyan-400 text-cyan-300 text-xs font-hud font-bold transition-all flex items-center gap-1.5"
                  >
                    <span>OPEN {lastExecuted.intent.targetModule.toUpperCase()}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}

        </div>

        {/* Right 5 Columns: Inter-Module Topology & Subsystem Bridges */}
        <div className="lg:col-span-5 space-y-6">
          
          {/* Subsystem Bus Bridges */}
          <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 space-y-4">
            <div className="flex items-center justify-between border-b border-cyan-500/20 pb-3">
              <span className="text-xs font-hud font-bold text-slate-100 flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>INTER-MODULE EVENT BUS BRIDGES</span>
              </span>
              <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-500/30">
                {modules.length} BRIDGES ACTIVE
              </span>
            </div>

            <div className="space-y-3">
              {modules.map((m) => {
                const getIcon = () => {
                  switch (m.category) {
                    case "game_engine": return Gamepad2;
                    case "figma_bridge": return Palette;
                    case "app_builder": return Smartphone;
                    default: return ShieldCheck;
                  }
                };
                const IconComponent = getIcon();

                return (
                  <div
                    key={m.id}
                    className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-cyan-500/40 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
                        <IconComponent className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-hud font-bold text-slate-200">{m.name}</h4>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[10px] font-mono text-slate-400">Ping: {m.lastPingMs}ms</span>
                          <span className="text-[10px] font-mono text-cyan-400">• {m.eventSubscriptions.length} channels</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="px-2 py-0.5 rounded text-[9px] font-mono bg-emerald-950 text-emerald-300 border border-emerald-500/30 font-bold">
                        {m.status}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Event Bus Protocol Info */}
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] font-mono text-slate-400 space-y-1">
              <span className="text-cyan-400 font-bold block">INTER-MODULE EVENT BUS PROTOCOL:</span>
              <p>• IPC Channel: Direct EventEmitter + gRPC Event Bus (Port 50051)</p>
              <p>• Payload Encoding: JSON-Schema serialized with zero-copy buffer</p>
              <p>• Security Layer: Sandboxed IPC with capability-based token checks</p>
            </div>
          </div>

          {/* Local AI (Ollama) Workload Engine Card */}
          <div className="cyber-card p-5 rounded-2xl border border-cyan-500/30 space-y-3">
            <div className="flex items-center justify-between border-b border-cyan-500/20 pb-2.5">
              <span className="text-xs font-hud font-bold text-purple-300 flex items-center gap-2">
                <Cpu className="w-4 h-4 text-purple-400" />
                <span>LOCAL AI (OLLAMA) ROUTER</span>
              </span>
              <span className="text-[10px] font-mono text-purple-300">
                DYNAMIC QUEUE BALANCER
              </span>
            </div>

            <div className="space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-400">Endpoint:</span>
                <span className="text-cyan-300 font-bold">{ollamaStatus?.endpoint || "http://127.0.0.1:11434"}</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-400">Active Model:</span>
                <span className="text-emerald-300 font-bold">{selectedModel}</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-slate-900 border border-slate-800">
                <span className="text-slate-400">Failover Engine:</span>
                <span className="text-amber-300 font-bold">Local Microkernel Heuristics</span>
              </div>
            </div>

            <div className="pt-1">
              <span className="text-[10px] font-mono text-slate-400 block mb-1">AVAILABLE LOCAL MODELS:</span>
              <div className="flex flex-wrap gap-1.5">
                {availableModels.map((m) => (
                  <button
                    key={m}
                    onClick={() => setSelectedModel(m)}
                    className={`px-2 py-1 rounded text-[10px] font-mono transition-all ${
                      selectedModel === m
                        ? "bg-purple-500 text-slate-950 font-bold shadow-[0_0_8px_rgba(168,85,247,0.4)]"
                        : "bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
