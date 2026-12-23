import React, { useState, useRef } from "react";
import { 
  BrainCircuit, 
  Send, 
  Sparkles, 
  Play, 
  CheckCircle2, 
  Clock, 
  ShieldAlert, 
  Cpu, 
  Layers, 
  ArrowRight, 
  RefreshCw, 
  Terminal,
  KeyRound,
  AlertTriangle,
  Flame,
  Radio,
  Zap,
  Copy,
  Check,
  Mic,
  MicOff
} from "lucide-react";
import { MasterPlan, PlanStep, UserConsentRequest } from "../types/empire";

interface MasterBrainConsoleProps {
  onPlanGenerated: (plan: MasterPlan) => void;
  onStepExecute: (step: PlanStep) => Promise<any>;
  onRequestConsent: (consent: UserConsentRequest, appName: string, onApprove: () => void) => void;
  isProcessing: boolean;
  currentPlan: MasterPlan | null;
}

export const MasterBrainConsole: React.FC<MasterBrainConsoleProps> = ({
  onPlanGenerated,
  onStepExecute,
  onRequestConsent,
  isProcessing,
  currentPlan,
}) => {
  const [consoleMode, setConsoleMode] = useState<"planner" | "streaming">("streaming");
  const [userInput, setUserInput] = useState("");
  const [engineMode, setEngineMode] = useState<"cloud_copilot" | "local_llm" | "claude_fable">("claude_fable");
  const [privacyHigh, setPrivacyHigh] = useState(false);
  const [executingStepIndex, setExecutingStepIndex] = useState<number | null>(null);
  const [stepStatuses, setStepStatuses] = useState<Record<string, "pending" | "executing" | "completed" | "failed">>({});

  // Real-time AI Streaming State (Gemini 3.5 Flash)
  const [streamingText, setStreamingText] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [streamModel, setStreamModel] = useState("gemini-3.5-flash");
  const [streamTools, setStreamTools] = useState<string[]>([]);
  const [isCopied, setIsCopied] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [voiceNotice, setVoiceNotice] = useState("");
  const recognitionRef = useRef<any>(null);

  const samplePrompts = [
    { label: "🎮 Open Game Engine", text: "Open Game Engine" },
    { label: "⚡ System Diagnostics", text: "Run system diagnostics" },
    { label: "🔍 Search Knowledge", text: "Search knowledge for architecture" },
    { label: "🛡️ Show Active Services", text: "Show active services" },
    { label: "KMS Security Audit", text: "Run KMS key security audit and verify sandbox IPC isolation" },
    { label: "VPN Tunneling", text: "Connect to empire vpn and route traffic securely" },
    { label: "Avionics Telemetry", text: "What's my altitude, Mach speed, and battery health?" },
  ];

  const toggleVoiceRecognition = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setVoiceNotice("Web Speech API not supported in browser. Use Chrome/Edge or text commands.");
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
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = "en-US";

      let vadTimer: any = null;
      let lastSpokenText = "";
      let hasCommitted = false;

      const commitVoiceUtterance = (textToCommit: string) => {
        const clean = textToCommit.trim();
        if (!clean || hasCommitted) return;
        hasCommitted = true;
        if (vadTimer) clearTimeout(vadTimer);
        try { recognition.stop(); } catch (_) {}
        setIsListening(false);
        setUserInput(clean);
        setVoiceNotice(`⚡ Fast-VAD: "${clean}"`);
        if (consoleMode === "streaming") {
          handleStreamAI(clean);
        } else {
          handleGeneratePlan(clean);
        }
      };

      recognition.onstart = () => {
        setIsListening(true);
        hasCommitted = false;
        setVoiceNotice("Listening (VAD: 400ms silence threshold)...");
      };

      recognition.onresult = (event: any) => {
        let finalStr = "";
        let interimStr = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          if (event.results[i].isFinal) {
            finalStr += event.results[i][0].transcript;
          } else {
            interimStr += event.results[i][0].transcript;
          }
        }

        const active = (finalStr || interimStr).trim();
        if (active) lastSpokenText = active;

        if (finalStr) {
          commitVoiceUtterance(finalStr);
        } else if (interimStr) {
          if (vadTimer) clearTimeout(vadTimer);
          vadTimer = setTimeout(() => {
            if (lastSpokenText && !hasCommitted) {
              commitVoiceUtterance(lastSpokenText);
            }
          }, 400);
        }
      };

      recognition.onerror = (event: any) => {
        if (vadTimer) clearTimeout(vadTimer);
        setIsListening(false);
        setVoiceNotice(`Speech error: ${event.error}`);
        setTimeout(() => setVoiceNotice(""), 4000);
      };

      recognition.onend = () => {
        if (vadTimer) clearTimeout(vadTimer);
        if (lastSpokenText && !hasCommitted) {
          commitVoiceUtterance(lastSpokenText);
        }
        setIsListening(false);
      };

      recognition.start();
    } catch (e: any) {
      setIsListening(false);
      setVoiceNotice(e.message || "Failed to start speech recognition.");
    }
  };

  // Token-by-token streaming handler
  const handleStreamAI = async (promptToUse?: string) => {
    const text = promptToUse || userInput;
    if (!text.trim()) return;

    setIsStreaming(true);
    setStreamingText("");
    setStreamTools([]);
    setIsCopied(false);

    try {
      const response = await fetch("/api/brain/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: text, context: "master_brain_hud" }),
      });

      if (!response.body) {
        throw new Error("No response body from stream");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed || !trimmed.startsWith("data:")) continue;
          const dataStr = trimmed.replace(/^data:\s*/, "");
          if (dataStr === "[DONE]") break;

          try {
            const parsed = JSON.parse(dataStr);
            if (parsed.token) {
              setStreamingText((prev) => prev + parsed.token);
              if (parsed.model) setStreamModel(parsed.model);
            }
            if (parsed.tool_call) {
              setStreamTools((prev) => [...prev, parsed.tool_call.name]);
            }
          } catch (e) {
            // ignore partial json
          }
        }
      }
    } catch (err: any) {
      setStreamingText((prev) => prev + `\n[STREAM ERROR: ${err.message}]`);
    } finally {
      setIsStreaming(false);
    }
  };

  const handleGeneratePlan = async (promptToUse?: string) => {
    const text = promptToUse || userInput;
    if (!text.trim()) return;

    try {
      const response = await fetch("/api/brain/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          user_intent: text,
          engine_preference: engineMode === "claude_fable" ? "claude_fable" : undefined,
          constraints: {
            offline: engineMode === "local_llm",
            engine: engineMode,
            privacy: privacyHigh ? "high" : "normal",
          },
          state_snapshot: {
            active_hud: "flight_window_v1",
            battery: 98,
            vpn: false,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }

      const plan: MasterPlan = await response.json();
      onPlanGenerated(plan);
      setStepStatuses({});
    } catch (err: any) {
      console.error("Failed to generate plan:", err);
    }
  };

  const handleCopyStream = () => {
    if (!streamingText) return;
    navigator.clipboard.writeText(streamingText);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const executeSingleStep = async (step: PlanStep, index: number) => {
    setExecutingStepIndex(index);
    setStepStatuses((prev) => ({ ...prev, [step.stepid]: "executing" }));

    // Check if step requires consent
    const isSensitive = step.requiredcapabilities.some((c) =>
      ["network.connect", "location.precise", "firewall.isolate", "countermeasures.deploy"].includes(c)
    );

    if (isSensitive && currentPlan?.user_consent) {
      onRequestConsent(
        currentPlan.user_consent,
        step.app_id,
        async () => {
          // Consent Approved
          try {
            await onStepExecute(step);
            setStepStatuses((prev) => ({ ...prev, [step.stepid]: "completed" }));
          } catch (err) {
            setStepStatuses((prev) => ({ ...prev, [step.stepid]: "failed" }));
          } finally {
            setExecutingStepIndex(null);
          }
        }
      );
    } else {
      // Direct execute
      try {
        await onStepExecute(step);
        setStepStatuses((prev) => ({ ...prev, [step.stepid]: "completed" }));
      } catch (err) {
        setStepStatuses((prev) => ({ ...prev, [step.stepid]: "failed" }));
      } finally {
        setExecutingStepIndex(null);
      }
    }
  };

  const executeAllSteps = async () => {
    if (!currentPlan?.plan) return;
    for (let i = 0; i < currentPlan.plan.length; i++) {
      const step = currentPlan.plan[i];
      if (stepStatuses[step.stepid] === "completed") continue;
      await executeSingleStep(step, i);
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Top Mode Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-1.5 rounded-2xl bg-slate-900/90 border border-cyan-500/30">
        <div className="flex items-center gap-1.5 w-full sm:w-auto">
          <button
            onClick={() => setConsoleMode("streaming")}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-hud font-bold transition-all flex items-center justify-center gap-2 ${
              consoleMode === "streaming"
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.4)]"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Radio className="w-3.5 h-3.5 animate-pulse" />
            <span>AI STREAM (GEMINI 3.8 FLASH)</span>
          </button>

          <button
            onClick={() => setConsoleMode("planner")}
            className={`flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-hud font-bold transition-all flex items-center justify-center gap-2 ${
              consoleMode === "planner"
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_15px_rgba(0,229,255,0.4)]"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>TACTICAL PLAN ORCHESTRATOR</span>
          </button>
        </div>

        {/* Model Badge */}
        <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-lg bg-cyan-950/60 border border-cyan-500/30 text-[11px] font-mono text-cyan-300">
          <Sparkles className="w-3 h-3 text-cyan-400" />
          <span>MODEL: GEMINI 3.8 FLASH (SSE STREAM)</span>
        </div>
      </div>

      {/* Input Console Box */}
      <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 space-y-4">
        
        {/* Header with Engine Selector */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/20 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-950/80 border border-cyan-400 text-cyan-300">
              <BrainCircuit className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-slate-100 font-hud tracking-wide">
                {consoleMode === "streaming" ? "REAL-TIME AI STREAMING & TOOL DISPATCH" : "MASTER BRAIN INTENT ORCHESTRATOR"}
              </h2>
              <p className="text-[11px] sm:text-xs text-slate-400 font-mono">
                {consoleMode === "streaming"
                  ? "Token-by-token streaming with Gemini 3.8 Flash and automated gRPC tool triggers"
                  : "Multi-step cross-app workflow planner with Sandbox verification"}
              </p>
            </div>
          </div>

          {/* Engine Routing Switch */}
          <div className="flex items-center gap-1.5 bg-slate-900/90 p-1 rounded-xl border border-slate-800 text-[11px] sm:text-xs font-mono">
            <button
              onClick={() => setEngineMode("claude_fable")}
              className={`px-2.5 sm:px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 ${
                engineMode === "claude_fable"
                  ? "bg-purple-600 text-slate-100 font-bold shadow-[0_0_12px_rgba(168,85,247,0.5)]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Zap className="w-3 h-3 text-amber-300" />
              <span>Claude Fable Engine</span>
            </button>
            <button
              onClick={() => setEngineMode("cloud_copilot")}
              className={`px-2.5 sm:px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 ${
                engineMode === "cloud_copilot"
                  ? "bg-cyan-500 text-slate-950 font-bold shadow-[0_0_12px_rgba(0,229,255,0.4)]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Sparkles className="w-3 h-3" />
              <span>Gemini 3.8 Flash</span>
            </button>
            <button
              onClick={() => setEngineMode("local_llm")}
              className={`px-2.5 sm:px-3 py-1 rounded-lg transition-all flex items-center gap-1.5 ${
                engineMode === "local_llm"
                  ? "bg-emerald-500 text-slate-950 font-bold shadow-[0_0_12px_rgba(124,255,178,0.4)]"
                  : "text-slate-400 hover:text-slate-200"
              }`}
            >
              <Cpu className="w-3 h-3" />
              <span>Local Llama-3</span>
            </button>
          </div>
        </div>

        {/* Quick Sample Queries */}
        <div className="space-y-1.5">
          <span className="text-[10px] sm:text-[11px] font-mono text-slate-400 flex items-center gap-1">
            <Terminal className="w-3 h-3 text-cyan-400" />
            TRIGGER VECTORS (TAP TO RUN):
          </span>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar touch-pan-x">
            {samplePrompts.map((p, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setUserInput(p.text);
                  if (consoleMode === "streaming") {
                    handleStreamAI(p.text);
                  } else {
                    handleGeneratePlan(p.text);
                  }
                }}
                className="shrink-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-slate-300 hover:text-cyan-300 text-[11px] font-mono transition-all min-h-[36px] flex items-center"
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Voice Notice Banner */}
        {voiceNotice && (
          <div className="px-3 py-1.5 rounded-lg bg-cyan-950/80 border border-cyan-500/40 flex items-center justify-between text-[11px] font-mono text-cyan-300 animate-in fade-in">
            <span className="flex items-center gap-1.5">
              <Mic className={`w-3.5 h-3.5 ${isListening ? "animate-pulse text-rose-400" : "text-cyan-400"}`} />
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

        {/* Textarea & Execute Button */}
        <div className="relative">
          <textarea
            value={userInput}
            onChange={(e) => setUserInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (consoleMode === "streaming") {
                  handleStreamAI();
                } else {
                  handleGeneratePlan();
                }
              }
            }}
            placeholder={
              consoleMode === "streaming"
                ? "Ask Quantix Brain with Gemini 3.8 Flash (e.g., 'Run KMS key security audit', 'Analyze telemetry and route to waypoint Delta')..."
                : "Command the Master Brain (e.g., 'Connect to empire vpn and engage cyber shields')..."
            }
            rows={2}
            className="w-full px-4 py-3 pb-12 sm:pb-3 sm:pr-56 rounded-xl bg-slate-950/90 border border-cyan-500/30 text-slate-100 placeholder-slate-500 text-xs sm:text-sm font-sans focus:outline-none focus:border-cyan-400 focus:ring-1 focus:ring-cyan-400/50 resize-none"
          />

          <div className="absolute right-3 bottom-3 flex items-center gap-2">
            {/* Microphone Voice Command Trigger */}
            <button
              type="button"
              onClick={toggleVoiceRecognition}
              className={`p-2 rounded-lg transition-all flex items-center justify-center min-w-[36px] min-h-[36px] ${
                isListening
                  ? "bg-rose-600 text-white shadow-[0_0_15px_rgba(244,63,94,0.7)] animate-pulse"
                  : "bg-slate-900 border border-cyan-500/40 text-cyan-400 hover:bg-cyan-950 hover:text-cyan-200"
              }`}
              title={isListening ? "Listening... click to stop" : "Click to speak voice directive"}
            >
              {isListening ? <Mic className="w-4 h-4 animate-bounce" /> : <Mic className="w-4 h-4" />}
            </button>

            <button
              onClick={() => {
                if (consoleMode === "streaming") {
                  handleStreamAI();
                } else {
                  handleGeneratePlan();
                }
              }}
              disabled={(consoleMode === "streaming" ? isStreaming : isProcessing) || !userInput.trim()}
              className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 text-xs font-bold font-hud uppercase tracking-wider transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(0,229,255,0.3)] cursor-pointer min-h-[36px]"
            >
              {(consoleMode === "streaming" ? isStreaming : isProcessing) ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>{consoleMode === "streaming" ? "STREAMING..." : "SYNTHESIZING..."}</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>{consoleMode === "streaming" ? "STREAM AI" : "SYNTHESIZE"}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* STREAMING OUTPUT VIEW */}
      {consoleMode === "streaming" && (streamingText || isStreaming) && (
        <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/40 bg-slate-950/95 space-y-3 animate-in fade-in duration-200">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cyan-500/20 pb-2.5">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
              <span className="font-hud text-xs sm:text-sm font-bold text-cyan-400 tracking-wider">
                LIVE TOKEN STREAM // {streamModel.toUpperCase()}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {streamTools.map((tool, i) => (
                <span key={i} className="px-2 py-0.5 rounded bg-emerald-950 border border-emerald-400/50 text-[10px] font-mono text-emerald-300 flex items-center gap-1">
                  <Zap className="w-3 h-3 text-emerald-400" />
                  TOOL: {tool}
                </span>
              ))}

              <button
                onClick={handleCopyStream}
                className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-slate-300 hover:text-cyan-300 flex items-center gap-1 transition-all"
              >
                {isCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{isCopied ? "COPIED" : "COPY"}</span>
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 font-mono text-xs sm:text-sm text-slate-200 leading-relaxed whitespace-pre-wrap scanlines select-text min-h-[140px]">
            {streamingText}
            {isStreaming && (
              <span className="inline-block w-2 h-4 ml-1 bg-cyan-400 animate-pulse align-middle shadow-[0_0_8px_#00E5FF]" />
            )}
          </div>
        </div>
      )}

      {/* Generated Master Plan Output */}
      {currentPlan && (
        <div className="cyber-card p-5 rounded-2xl border border-cyan-500/40 space-y-5 animate-in fade-in duration-300">
          
          {/* Plan Header Info */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-cyan-950/80 text-cyan-300 border border-cyan-500/40 uppercase">
                  INTENT: {currentPlan.intent}
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-500/40">
                  CONFIDENCE: {(currentPlan.confidence * 100).toFixed(0)}%
                </span>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono text-slate-400 bg-slate-900 border border-slate-800">
                  ENGINE: {currentPlan.engine_used}
                </span>
              </div>
              <p className="text-sm font-sans text-slate-300 mt-1.5">
                {currentPlan.summary}
              </p>
              {currentPlan.fallback_note && (
                <div className="mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-cyan-950/40 border border-cyan-500/30 text-[11px] font-mono text-cyan-300">
                  <Sparkles className="w-3 h-3 text-cyan-400" />
                  <span>{currentPlan.fallback_note}</span>
                </div>
              )}
            </div>

            <button
              onClick={executeAllSteps}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs font-hud uppercase tracking-wider transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(124,255,178,0.35)]"
            >
              <Play className="w-4 h-4 fill-slate-950" />
              <span>RUN ALL ({currentPlan.plan.length} STEPS)</span>
            </button>
          </div>

          {/* Consent Banner if Required */}
          {currentPlan.user_consent && (
            <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 flex items-start gap-3 text-amber-200 text-xs font-sans">
              <KeyRound className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <span className="font-bold font-mono uppercase tracking-wider text-amber-300">
                  Sensitive Capability Scope Required ({currentPlan.user_consent.risk_level} Risk Tier)
                </span>
                <p className="text-slate-300">{currentPlan.user_consent.text}</p>
                <div className="flex items-center gap-1.5 pt-1">
                  <span className="text-[10px] font-mono text-slate-400">SCOPES:</span>
                  {currentPlan.user_consent.scopes.map((s, idx) => (
                    <span key={idx} className="px-1.5 py-0.5 bg-black/40 rounded text-[10px] font-mono text-amber-300">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Step Stepper List */}
          <div className="space-y-3">
            <span className="text-xs font-mono text-slate-400 tracking-wider flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-cyan-400" />
              ORCHESTRATION PIPELINE:
            </span>

            {currentPlan.plan.map((step, idx) => {
              const status = stepStatuses[step.stepid] || "pending";
              const isExecuting = executingStepIndex === idx;

              return (
                <div
                  key={step.stepid}
                  className={`p-4 rounded-xl border transition-all flex flex-col md:flex-row md:items-center justify-between gap-4 ${
                    status === "completed"
                      ? "bg-emerald-950/30 border-emerald-500/40 text-slate-200"
                      : isExecuting
                      ? "bg-cyan-950/40 border-cyan-400 shadow-[0_0_15px_rgba(0,229,255,0.2)]"
                      : "bg-slate-900/60 border-slate-800 text-slate-300"
                  }`}
                >
                  {/* Step Left: Id & Description */}
                  <div className="flex items-start gap-3">
                    <div className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono font-bold shrink-0 ${
                      status === "completed"
                        ? "bg-emerald-500 text-slate-950"
                        : isExecuting
                        ? "bg-cyan-500 text-slate-950 animate-bounce"
                        : "bg-slate-800 text-slate-400 border border-slate-700"
                    }`}>
                      {status === "completed" ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                    </div>

                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-bold font-mono text-cyan-300">{step.stepid.toUpperCase()}</span>
                        <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-slate-950 border border-slate-800 text-slate-400">
                          {step.app_id} • {step.action}
                        </span>
                      </div>
                      <p className="text-sm font-sans text-slate-200">{step.description}</p>
                      
                      {/* Sandbox Check Note */}
                      <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400 pt-1">
                        <span className="text-emerald-400">✓ Sandbox Safe:</span>
                        <span>{step.sandboxcheck?.notes || "Verified clean"}</span>
                      </div>
                    </div>
                  </div>

                  {/* Step Right: Capabilities & Action button */}
                  <div className="flex items-center gap-3 shrink-0 self-end md:self-center">
                    <div className="flex flex-col items-end gap-1">
                      {step.requiredcapabilities.map((cap, cidx) => (
                        <span
                          key={cidx}
                          className="px-2 py-0.5 text-[10px] font-mono bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 rounded"
                        >
                          {cap}
                        </span>
                      ))}
                    </div>

                    <button
                      onClick={() => executeSingleStep(step, idx)}
                      disabled={isExecuting || status === "completed"}
                      className={`px-3.5 py-1.5 rounded-lg text-xs font-bold font-hud uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                        status === "completed"
                          ? "bg-emerald-950 text-emerald-400 border border-emerald-500/40 cursor-default"
                          : isExecuting
                          ? "bg-cyan-500 text-slate-950 animate-pulse"
                          : "bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-[0_0_10px_rgba(0,229,255,0.2)]"
                      }`}
                    >
                      {status === "completed" ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>DONE</span>
                        </>
                      ) : isExecuting ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>RUNNING</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-3 h-3 fill-slate-950" />
                          <span>EXECUTE</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

    </div>
  );
};
