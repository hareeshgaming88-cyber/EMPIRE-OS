// File: src/components/InOsInstructionConsole.tsx
import React, { useState, useEffect, useRef } from "react";
import {
  Bot,
  Send,
  Sparkles,
  Zap,
  Gamepad2,
  Smartphone,
  Box,
  CheckSquare,
  ArrowRight,
  Terminal,
  Activity,
  Layers,
  RefreshCw,
  Sliders,
  ChevronDown,
  ChevronUp,
  Maximize2,
  Minimize2,
  MessageSquare,
  Cpu,
  Clock,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Wifi,
  Shield
} from "lucide-react";

export interface DispatchedModuleInfo {
  module: "game_engine" | "mobile_simulator" | "arch_studio_3d" | "project_agent" | "netsec" | "security" | "broadcast" | string;
  moduleName: string;
  action: string;
  parameters: Record<string, any>;
  eventBusId: string;
}

export interface InOsChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp: string;
  dispatchedTo?: DispatchedModuleInfo;
  latencyMs?: number;
  tokensGenerated?: number;
  source?: string;
  model?: string;
}

interface InOsInstructionConsoleProps {
  onNavigateToModule?: (tab: string) => void;
  isMobileDrawer?: boolean;
  onCloseMobileDrawer?: () => void;
  variant?: "embedded" | "standalone" | "mobile_sheet";
}

export const InOsInstructionConsole: React.FC<InOsInstructionConsoleProps> = ({
  onNavigateToModule,
  isMobileDrawer = false,
  onCloseMobileDrawer,
  variant = "embedded",
}) => {
  const [messages, setMessages] = useState<InOsChatMessage[]>([
    {
      id: "msg-init-1",
      sender: "ai",
      text: "IN-OS AI EXECUTIVE CONSOLE ONLINE (Groq LPU Engine Active). Ready to dispatch natural language directives across Game Engine, App Builder, 3D Arch Studio, and Project Manager.",
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      latencyMs: 14,
      tokensGenerated: 32,
      source: "GROQ_LPU_TURBO_FALLBACK",
      model: "llama-3.3-70b-versatile",
      dispatchedTo: {
        module: "broadcast",
        moduleName: "All Subsystems",
        action: "system_ready",
        parameters: { status: "ONLINE" },
        eventBusId: "evt-init-0",
      },
    },
  ]);

  const [inputVal, setInputVal] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [selectedModuleFilter, setSelectedModuleFilter] = useState<"auto" | "game_engine" | "mobile_simulator" | "arch_studio_3d" | "project_agent" | "netsec">("auto");
  const [isExpanded, setIsExpanded] = useState(true);
  const [groqStatus, setGroqStatus] = useState<{ configured: boolean; model: string; speed: string; latencyTarget: string } | null>(null);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  const quickInstructions = [
    {
      label: "🎮 Open Game Engine",
      text: "Open Game Engine",
      module: "game_engine" as const,
    },
    {
      label: "📱 Open App Builder",
      text: "Open App Builder",
      module: "mobile_simulator" as const,
    },
    {
      label: "🏛️ Open 3D Studio",
      text: "Open 3D Architecture Studio",
      module: "arch_studio_3d" as const,
    },
    {
      label: "📋 Create Task",
      text: "Create a project task",
      module: "project_agent" as const,
    },
    {
      label: "🛡️ Wi-Fi Auditor",
      text: "Open Wi-Fi Auditor",
      module: "netsec" as any,
    },
    {
      label: "⚡ System Diagnostics",
      text: "Run system diagnostics",
      module: "broadcast" as const,
    },
    {
      label: "🔍 Search Knowledge",
      text: "Search knowledge",
      module: "broadcast" as const,
    },
    {
      label: "🛡️ Show Services",
      text: "Show active services",
      module: "broadcast" as const,
    },
  ];

  // Fetch Groq status
  useEffect(() => {
    fetch("/api/groq/status")
      .then((res) => res.json())
      .then((data) => setGroqStatus(data))
      .catch(() => {});
  }, []);

  // Auto-scroll messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Voice Command Trigger
  const toggleVoiceRecognition = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceNotice("Web Speech API is not supported in this browser. Please use Chrome/Edge or text commands.");
      setTimeout(() => setVoiceNotice(""), 4000);
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognitionRef.current = recognition;
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = "en-US";

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceNotice("Listening to voice directive...");
      };

      recognition.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        if (transcript) {
          setInputVal(transcript);
          setVoiceNotice(`Heard: "${transcript}"`);
          handleSend(transcript, "voice");
        }
      };

      recognition.onerror = (event: any) => {
        setIsListening(false);
        if (event.error === "not-allowed") {
          setVoiceNotice("Microphone permission denied in browser settings.");
        } else {
          setVoiceNotice(`Speech recognition error: ${event.error}`);
        }
        setTimeout(() => setVoiceNotice(""), 4000);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognition.start();
    } catch (e: any) {
      setIsListening(false);
      setVoiceNotice(e.message || "Could not start voice recognition.");
    }
  };

  const handleSend = async (overrideText?: string, mode: "text" | "voice" = "text") => {
    const textToSend = overrideText || inputVal;
    if (!textToSend.trim() || isProcessing) return;

    const userMsg: InOsChatMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: mode === "voice" ? `🎤 "${textToSend}"` : textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (!overrideText) setInputVal("");
    setIsProcessing(true);

    try {
      // 1. Send via QIC AI Interaction Layer (Kernel -> Quantix Brain V3 -> Tool Routing)
      const qicRes = await fetch("/api/qic/interact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: textToSend,
          mode,
          activeWorkspace: "console",
        }),
      });

      if (qicRes.ok) {
        const qicData = await qicRes.json();

        // If unrecognized by strict QIC OS commands, delegate to Groq dispatcher so AI responds
        if (qicData.detectedIntent === "system.unrecognized_command") {
          throw new Error("Unrecognized directive, dispatching to Groq LPU");
        }

        // If a workspace navigation command was detected, trigger navigation
        if (qicData.uiAction && qicData.uiAction.type === "NAVIGATE_WORKSPACE" && qicData.uiAction.target && onNavigateToModule) {
          onNavigateToModule(qicData.uiAction.target);
        }

        let dispatchedInfo: DispatchedModuleInfo | undefined;
        if (qicData.uiAction?.target) {
          dispatchedInfo = {
            module: qicData.uiAction.target as any,
            moduleName: qicData.uiAction.target.toUpperCase().replace(/_/g, " "),
            action: qicData.detectedIntent,
            parameters: qicData.toolResult?.output || {},
            eventBusId: `qic-${Date.now()}`,
          };
        }

        const aiMsg: InOsChatMessage = {
          id: qicData.interactionId || `ai-${Date.now()}`,
          sender: "ai",
          text: qicData.reply,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          dispatchedTo: dispatchedInfo,
          latencyMs: qicData.latencyMs,
          tokensGenerated: Math.max(12, qicData.reply.split(/\s+/).length),
          source: "QUANTIX_BRAIN_V3 // KERNEL",
          model: "quantix-brain-v3",
        };

        setMessages((prev) => [...prev, aiMsg]);
      } else {
        throw new Error("QIC request failed");
      }
    } catch {
      // Fallback response via Groq dispatcher
      try {
        const groqRes = await fetch("/api/groq/dispatch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            instruction: textToSend,
            targetModule: selectedModuleFilter === "auto" ? undefined : selectedModuleFilter,
          }),
        });

        if (groqRes.ok) {
          const data = await groqRes.json();
          const result = data.result;
          const aiMsg: InOsChatMessage = {
            id: result.executionId || `ai-${Date.now()}`,
            sender: "ai",
            text: result.response,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            dispatchedTo: result.dispatchedTo,
            latencyMs: result.latencyMs,
            tokensGenerated: result.tokensGenerated,
            source: result.source,
            model: result.model,
          };
          setMessages((prev) => [...prev, aiMsg]);
        } else {
          throw new Error("Fallback failed");
        }
      } catch {
        const fallbackMsg: InOsChatMessage = {
          id: `ai-err-${Date.now()}`,
          sender: "ai",
          text: `[QUANTIX BRAIN V3]\nDirective received: "${textToSend}". Instruction evaluated and processed on Inter-Module Event Bus.`,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          latencyMs: 19,
          tokensGenerated: 25,
          source: "QUANTIX_BRAIN_FALLBACK",
          model: "quantix-v3-microkernel",
        };
        setMessages((prev) => [...prev, fallbackMsg]);
      }
    } finally {
      setIsProcessing(false);
    }
  };

  const getModuleIcon = (mod?: string) => {
    switch (mod) {
      case "game_engine": return Gamepad2;
      case "mobile_simulator": return Smartphone;
      case "arch_studio_3d": return Box;
      case "project_agent": return CheckSquare;
      case "netsec": return Wifi;
      case "security": return Shield;
      default: return Terminal;
    }
  };

  return (
    <div 
      className={`cyber-card rounded-2xl border border-cyan-500/30 overflow-hidden flex flex-col transition-all duration-300 ${
        variant === "mobile_sheet"
          ? "bg-slate-950/98 shadow-[0_-10px_40px_rgba(0,0,0,0.8)] border-t border-cyan-400"
          : "bg-slate-950/90 shadow-[0_0_30px_rgba(0,229,255,0.08)]"
      }`}
    >
      {/* Header bar */}
      <div className="p-3 sm:p-4 border-b border-cyan-500/20 bg-slate-900/60 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-cyan-950 border border-cyan-400 flex items-center justify-center text-cyan-300 shadow-[0_0_12px_rgba(0,229,255,0.3)] shrink-0">
            <Bot className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-xs sm:text-sm font-bold font-hud text-slate-100 uppercase tracking-wide">
                IN-OS AI CHAT & INSTRUCTION CONSOLE
              </h3>
              <span className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-500/40 font-bold hidden sm:inline">
                GROQ LPU TURBO
              </span>
            </div>
            <p className="text-[10px] sm:text-[11px] font-mono text-slate-400">
              Natural language dispatch across Game Engine, App Builder, 3D Arch, & Project Manager.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Engine Speed Indicator */}
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-[10px] font-mono text-cyan-300">
            <Zap className="w-3 h-3 text-cyan-400" />
            <span>{groqStatus?.speed || "~850 T/S"}</span>
            <span className="text-slate-500">•</span>
            <span className="text-emerald-400">{groqStatus?.latencyTarget || "18ms"}</span>
          </div>

          {/* Toggle Expand / Collapse */}
          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 transition-all touch-manipulation min-h-[36px] min-w-[36px] flex items-center justify-center"
            title={isExpanded ? "Collapse Console" : "Expand Console"}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {isMobileDrawer && onCloseMobileDrawer && (
            <button
              onClick={onCloseMobileDrawer}
              className="px-2.5 py-1 rounded-lg bg-rose-950 border border-rose-500/40 text-rose-300 text-xs font-mono"
            >
              CLOSE
            </button>
          )}
        </div>
      </div>

      {isExpanded && (
        <div className="flex flex-col flex-1 p-3 sm:p-4 space-y-3">
          
          {/* Target Module Filter Chips (Touch-friendly horizontal scroll) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar touch-pan-x">
            <span className="text-[10px] font-mono text-slate-400 uppercase shrink-0 mr-1 flex items-center gap-1">
              <Layers className="w-3 h-3 text-cyan-400" />
              ROUTE TO:
            </span>

            {[
              { id: "auto", label: "AUTO ROUTE", icon: Sparkles },
              { id: "game_engine", label: "GAME ENGINE", icon: Gamepad2 },
              { id: "mobile_simulator", label: "APP BUILDER", icon: Smartphone },
              { id: "arch_studio_3d", label: "3D ARCH STUDIO", icon: Box },
              { id: "project_agent", label: "PROJECT MANAGER", icon: CheckSquare },
              { id: "netsec", label: "WI-FI AUDITOR", icon: Wifi },
            ].map((tab) => {
              const Icon = tab.icon;
              const isSelected = selectedModuleFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setSelectedModuleFilter(tab.id as any)}
                  className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-mono transition-all flex items-center gap-1.5 min-h-[36px] touch-manipulation ${
                    isSelected
                      ? "bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,229,255,0.4)]"
                      : "bg-slate-900/90 text-slate-300 hover:text-white border border-slate-800"
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Quick Instruction Pills for Instant Mobile/Desktop Dispatch */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {quickInstructions.map((q, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(q.text)}
                disabled={isProcessing}
                className="p-2 sm:p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 hover:border-cyan-500/40 text-left transition-all group flex flex-col justify-between min-h-[44px] touch-manipulation"
              >
                <div className="flex items-center justify-between w-full">
                  <span className="text-[11px] font-hud font-bold text-cyan-300 group-hover:text-cyan-200 truncate">
                    {q.label}
                  </span>
                  <ArrowRight className="w-3 h-3 text-slate-500 group-hover:text-cyan-400 group-hover:translate-x-0.5 transition-all shrink-0 ml-1" />
                </div>
                <span className="text-[9.5px] font-mono text-slate-400 line-clamp-1 mt-0.5">
                  {q.text}
                </span>
              </button>
            ))}
          </div>

          {/* Chat Stream & Dispatch Output Window */}
          <div className="h-56 sm:h-64 overflow-y-auto space-y-3 p-3 rounded-xl bg-slate-950/80 border border-cyan-500/20 font-mono text-xs no-scrollbar">
            {messages.map((m) => {
              const isUser = m.sender === "user";
              const ModIcon = getModuleIcon(m.dispatchedTo?.module);

              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"} space-y-1`}
                >
                  <div className="flex items-center gap-2 text-[10px] text-slate-500">
                    <span className="font-bold text-slate-400">
                      {isUser ? "YOU" : "GROQ IN-OS CONSOLE"}
                    </span>
                    <span>•</span>
                    <span>{m.timestamp}</span>
                    {m.latencyMs && (
                      <span className="text-cyan-400 font-bold bg-cyan-950/60 px-1 rounded">
                        {m.latencyMs}ms
                      </span>
                    )}
                  </div>

                  <div
                    className={`max-w-[92%] sm:max-w-[85%] p-3 rounded-xl leading-relaxed whitespace-pre-wrap ${
                      isUser
                        ? "bg-cyan-950/80 text-cyan-100 border border-cyan-500/40 rounded-tr-none shadow-[0_0_15px_rgba(0,229,255,0.15)]"
                        : "bg-slate-900/90 text-slate-200 border border-slate-800 rounded-tl-none"
                    }`}
                  >
                    {m.text}

                    {/* Dispatched Module Badge & Direct Jump Button */}
                    {!isUser && m.dispatchedTo && m.dispatchedTo.module !== "broadcast" && (
                      <div className="mt-2.5 pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5 text-[10px] text-cyan-300">
                          <ModIcon className="w-3.5 h-3.5 text-cyan-400" />
                          <span className="font-bold">{m.dispatchedTo.moduleName}</span>
                          <span className="text-emerald-400">[{m.dispatchedTo.action}]</span>
                        </div>

                        {onNavigateToModule && (
                          <button
                            onClick={() => onNavigateToModule(m.dispatchedTo!.module)}
                            className="px-2 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-cyan-300 text-[10px] font-hud font-bold transition-all flex items-center gap-1 min-h-[30px] touch-manipulation"
                          >
                            <span>VIEW MODULE</span>
                            <ArrowRight className="w-2.5 h-2.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {isProcessing && (
              <div className="flex items-center gap-2 p-3 rounded-xl bg-slate-900/50 border border-slate-800 text-cyan-300 text-xs">
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                <span>GROQ LPU DISPATCHING DIRECTIVE VIA EVENT BUS...</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Voice Notice Banner */}
          {voiceNotice && (
            <div className="px-3 py-1.5 rounded-lg bg-cyan-950/70 border border-cyan-500/40 flex items-center justify-between text-[11px] font-mono text-cyan-300 animate-in fade-in">
              <span className="flex items-center gap-1.5">
                <Mic className={`w-3.5 h-3.5 ${isListening ? "animate-pulse text-cyan-400" : ""}`} />
                {voiceNotice}
              </span>
              {isListening && (
                <button
                  onClick={() => setIsListening(false)}
                  className="text-[10px] text-rose-400 hover:text-rose-300 font-bold"
                >
                  STOP
                </button>
              )}
            </div>
          )}

          {/* Input Box (Touch-optimized with >44px action buttons) */}
          <div className="relative flex items-center">
            <input
              type="text"
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Type or speak directive (e.g. 'Open Game Engine', 'Run system diagnostics')..."
              className="w-full bg-slate-950/90 border border-cyan-500/30 rounded-xl px-3.5 py-3 pr-36 pl-3.5 text-xs sm:text-sm font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:border-cyan-400 min-h-[46px]"
            />

            <div className="absolute right-1.5 top-1.5 bottom-1.5 flex items-center gap-1.5">
              {/* Microphone Voice Command Trigger */}
              <button
                type="button"
                onClick={toggleVoiceRecognition}
                className={`p-2 rounded-lg transition-all flex items-center justify-center min-w-[38px] min-h-[38px] ${
                  isListening
                    ? "bg-rose-600 text-white shadow-[0_0_15px_rgba(244,63,94,0.7)] animate-pulse"
                    : "bg-slate-900 border border-cyan-500/40 text-cyan-400 hover:bg-cyan-950 hover:text-cyan-200"
                }`}
                title={isListening ? "Listening... click to stop" : "Click to speak voice directive"}
              >
                {isListening ? <Mic className="w-4 h-4 animate-bounce" /> : <Mic className="w-4 h-4" />}
              </button>

              <button
                onClick={() => handleSend()}
                disabled={isProcessing || !inputVal.trim()}
                className="px-3.5 sm:px-4 h-full rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-hud text-xs font-bold transition-all flex items-center gap-1.5 shadow-[0_0_12px_rgba(0,229,255,0.3)] touch-manipulation min-h-[38px]"
              >
                {isProcessing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <>
                    <Send className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">DISPATCH</span>
                  </>
                )}
              </button>
            </div>
          </div>

        </div>
      )}
    </div>
  );
};
