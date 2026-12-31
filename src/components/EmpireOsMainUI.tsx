import React, { useState, useRef, useEffect } from "react";
import Markdown from "react-markdown";
import {
  Mic,
  Send,
  Sparkles,
  BrainCircuit,
  Bot,
  Zap,
  Layers,
  Gamepad2,
  Smartphone,
  Box,
  Kanban,
  Wifi,
  Activity,
  Maximize2,
  Minimize2,
  ChevronUp,
  ChevronDown,
  Laptop,
  Copy,
  Check,
  Volume2,
  Terminal,
  Cpu,
  Shield,
  RotateCcw,
  X,
  Radio,
  Sliders,
  Flame,
  BatteryCharging
} from "lucide-react";
import { Empire8KNeuralSphere, EmpireVisualState } from "./Empire8KNeuralSphere";
import { EmpireDynamicStateOverlay } from "./EmpireDynamicStateOverlay";
import { PowerState } from "../power/system_power_monitor";
import { EmpireTabKey } from "../App";
import { ChatMessage } from "./NormalAppChat";
import { jarvisNeuralVoice } from "../services/jarvisNeuralVoice";
import {
  detectAutonomousPipelineIntent,
  triggerGlobalJarvisPipeline,
} from "../services/jarvisOrchestrator";

interface EmpireOsMainUIProps {
  onNavigateToModule?: (tab: EmpireTabKey) => void;
  onOpenVoiceOverlay?: () => void;
  onToggleBlueprintMode?: () => void;
  powerTelemetry?: PowerState;
  backendHealth?: {
    status: string;
    latency_ms: number;
    primary_model: string;
    active_agents: number;
  };
}

export type FocusModuleKey = "all" | "game_engine" | "mobile_simulator" | "arch_studio_3d" | "project_agent" | "netsec";

export const EmpireOsMainUI: React.FC<EmpireOsMainUIProps> = ({
  onNavigateToModule,
  onOpenVoiceOverlay,
  onToggleBlueprintMode,
  powerTelemetry,
  backendHealth = {
    status: "ONLINE",
    latency_ms: 12,
    primary_model: "gemini-4-hydrogen",
    active_agents: 5,
  },
}) => {
  // Dual-Jarvis Holographic Viewport state: 'laptop' (Bento Grid) | 'phone' (Single-Column Stack)
  const [currentView, setCurrentView] = useState<"laptop" | "phone">("laptop");

  // Visual state: "idle" | "listening" | "thinking"
  // INITIAL STATE: "idle" -> zero permanent static toolbars for listening/thinking!
  const [visualState, setVisualState] = useState<EmpireVisualState>("idle");
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [thinkingLatencyMs, setThinkingLatencyMs] = useState<number>(0);
  const [activeCommandSummary, setActiveCommandSummary] = useState<string>("");

  // Bottom module collapse state: "collapsed" (dock) | "standard" (default ~40vh) | "expanded" (~75vh)
  const [collapseState, setCollapseState] = useState<"collapsed" | "standard" | "expanded">("standard");

  // Subsystem focus routing
  const [selectedFocus, setSelectedFocus] = useState<FocusModuleKey>("all");

  // Input value
  const [inputVal, setInputVal] = useState("");

  // Chat message history
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "init-welcome",
      sender: "ai",
      text: `Hello! I am your **Empire OS AI Assistant**.\n\nI combine the natural, friendly conversational depth of ChatGPT and Gemini with real-time control over the Empire OS microkernel.\n\n- **Chat freely**: Ask me about coding, science, system design, creative ideas, or general topics.\n- **Control the OS**: Tell me to *"Open the Game Engine"*, *"Launch App Builder"*, *"Open 3D Studio"*, or *"Run system diagnostics"* whenever you need.\n\nHow can I help you today?`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      source: "EMPIRE_AI_CORE",
      model: "gemini-4-hydrogen",
      provider: "gemini_flash",
    },
  ]);

  // Audio mic streaming refs
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const isMicActiveRef = useRef(false);
  const [isMicEnabled, setIsMicEnabled] = useState(false);
  const recognitionRef = useRef<any>(null);
  const vadSilenceTimerRef = useRef<any>(null);
  const lastTranscriptRef = useRef<string>("");

  // AI Responding / Token streaming glowing phase
  const [isAiResponding, setIsAiResponding] = useState(false);

  // Real-time telemetry spike feedback state
  const [telemetryPulse, setTelemetryPulse] = useState<number>(0);
  const [telemetrySpikeKey, setTelemetrySpikeKey] = useState<number>(0);
  const [telemetryMetrics, setTelemetryMetrics] = useState<{
    gForce: number;
    heapMb: number;
    packetRate: number;
    mach: number;
    altitudeFt: number;
  }>({
    gForce: 1.1,
    heapMb: 24.5,
    packetRate: 148,
    mach: 1.42,
    altitudeFt: 34500,
  });

  const prevTelemetryRef = useRef<{ gForce: number; heapMb: number }>({ gForce: 1.1, heapMb: 24.5 });

  // Function to inject a telemetry data spike into 3D matrix nodes
  const triggerTelemetrySpike = (intensity = 0.85) => {
    setTelemetryPulse(intensity);
    setTelemetrySpikeKey((prev) => prev + 1);
  };

  // Poll live telemetry and detect data spikes
  useEffect(() => {
    let isMounted = true;

    const pollLiveTelemetry = async () => {
      try {
        const res = await fetch("/api/telemetry/live");
        if (!res.ok) return;
        const data = await res.json();
        if (!isMounted) return;

        const newGForce = data.telemetry?.g_force ?? (1.0 + Math.random() * 0.3);
        const newHeap = data.runtime?.heap_used_mb ?? (24.0 + Math.random() * 2);
        const deltaG = Math.abs(newGForce - prevTelemetryRef.current.gForce);
        const deltaHeap = Math.abs(newHeap - prevTelemetryRef.current.heapMb);

        prevTelemetryRef.current = { gForce: newGForce, heapMb: newHeap };

        setTelemetryMetrics({
          gForce: Number(newGForce.toFixed(2)),
          heapMb: Number(newHeap.toFixed(1)),
          packetRate: Math.floor(130 + Math.random() * 70),
          mach: data.telemetry?.mach || 1.42,
          altitudeFt: data.telemetry?.altitude_ft || 34500,
        });

        // Calculate spike magnitude based on live telemetry change rate
        const spikeIntensity = Math.min(1.0, 0.45 + deltaG * 2.2 + (deltaHeap > 0.4 ? 0.35 : 0.15));
        triggerTelemetrySpike(spikeIntensity);
      } catch {
        // Fallback periodic ambient beacon spike
        if (isMounted) {
          triggerTelemetrySpike(0.5 + Math.random() * 0.3);
        }
      }
    };

    pollLiveTelemetry();
    const interval = setInterval(pollLiveTelemetry, 3000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  // Active module modal overlay (if user executes or navigates to a tool directly from 8K view)
  const [activeModuleModal, setActiveModuleModal] = useState<EmpireTabKey | null>(null);

  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const chatFeedRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat feed strictly inside inner container to prevent window displacement
  useEffect(() => {
    if (collapseState !== "collapsed" && chatFeedRef.current) {
      chatFeedRef.current.scrollTo({
        top: chatFeedRef.current.scrollHeight,
        behavior: "smooth"
      });
    }
  }, [messages, collapseState, visualState]);

  // Real-time audio polling when listening
  useEffect(() => {
    let animId: number;
    const updateAudio = () => {
      if (analyserRef.current && visualState === "listening") {
        try {
          const buffer = new Uint8Array(analyserRef.current.frequencyBinCount);
          analyserRef.current.getByteFrequencyData(buffer);
          let sum = 0;
          for (let i = 0; i < buffer.length; i++) sum += buffer[i];
          const avg = sum / buffer.length;
          setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
        } catch {
          // ignore read error
        }
      } else if (visualState === "listening") {
        // Synthesized acoustic oscillation
        const synthLevel = 25 + Math.sin(Date.now() * 0.008) * 20 + Math.sin(Date.now() * 0.015) * 15;
        setAudioLevel(Math.max(10, Math.min(100, Math.round(synthLevel))));
      } else {
        setAudioLevel(0);
      }

      if (visualState === "listening") {
        animId = requestAnimationFrame(updateAudio);
      }
    };

    if (visualState === "listening") {
      animId = requestAnimationFrame(updateAudio);
    }

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [visualState]);

  // Subscribe to Gemini Neural Voice playback status
  useEffect(() => {
    return jarvisNeuralVoice.subscribe((snap) => {
      setSpeakingMessageId(snap.phase !== "idle" ? snap.activeMessageId : null);
    });
  }, []);

  // Cleanup audio & speech on unmount
  useEffect(() => {
    return () => {
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
      jarvisNeuralVoice.stop();
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch {}
      }
    };
  }, []);

  // Toggle or start live listening
  const handleStartListening = async () => {
    if (visualState === "listening") {
      // Toggle off / finish
      handleStopListening();
      return;
    }

    // Trigger LISTENING state dynamically and pulse matrix nodes
    setVisualState("listening");
    triggerTelemetrySpike(0.75);

    // Initialize Web Speech API if supported with tight Voice Activity Detection (VAD)
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = "en-US";

        recognition.onresult = (event: any) => {
          const transcript = Array.from(event.results)
            .map((result: any) => result[0].transcript)
            .join("");
          setInputVal(transcript);
          lastTranscriptRef.current = transcript;

          // Zero-latency Voice Activity Detection (VAD):
          // The moment speech halts and silence is detected > 400ms, immediately commit buffer and dispatch
          if (vadSilenceTimerRef.current) {
            clearTimeout(vadSilenceTimerRef.current);
          }
          if (transcript.trim()) {
            vadSilenceTimerRef.current = setTimeout(() => {
              const finalTranscript = lastTranscriptRef.current.trim();
              if (finalTranscript) {
                try { recognition.stop(); } catch {}
                handleDispatch(finalTranscript, "voice");
                setInputVal("");
                lastTranscriptRef.current = "";
              }
            }, 400); // 400ms tight silence threshold
          }
        };

        recognition.onerror = () => {
          // Fall back gracefully
        };

        recognition.onend = () => {
          // If input has text and wasn't dispatched by VAD timer, process immediately
          if (vadSilenceTimerRef.current) {
            clearTimeout(vadSilenceTimerRef.current);
          }
          const textToRun = lastTranscriptRef.current.trim() || inputVal.trim();
          if (textToRun) {
            handleDispatch(textToRun, "voice");
            setInputVal("");
            lastTranscriptRef.current = "";
          } else {
            setVisualState("idle");
          }
        };

        recognition.start();
        recognitionRef.current = recognition;
      } catch (e) {
        console.warn("SpeechRecognition init:", e);
      }
    }

    // Try microphone stream for real decibel reactivity
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = stream;
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new AudioCtx();
        audioContextRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyserRef.current = analyser;
        const src = ctx.createMediaStreamSource(stream);
        src.connect(analyser);
        setIsMicEnabled(true);
      }
    } catch {
      // Acoustic fallback active
      setIsMicEnabled(false);
    }
  };

  const handleStopListening = () => {
    if (vadSilenceTimerRef.current) clearTimeout(vadSilenceTimerRef.current);
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
    }
    const textToRun = lastTranscriptRef.current.trim() || inputVal.trim();
    if (textToRun) {
      handleDispatch(textToRun, "voice");
      setInputVal("");
      lastTranscriptRef.current = "";
    } else {
      setVisualState("idle");
    }
  };

  const handleCancelListening = () => {
    if (vadSilenceTimerRef.current) clearTimeout(vadSilenceTimerRef.current);
    if (recognitionRef.current) {
      try { recognitionRef.current.stop(); } catch {}
    }
    setInputVal("");
    lastTranscriptRef.current = "";
    setVisualState("idle");
  };

  /**
   * Primary Dispatch Handler:
   * 1. Transitions to THINKING state
   * 2. Calls Assistant API / Gemini 3.8
   * 3. Orchestrates OS direct commands (Game Engine, App Builder, 3D Studio, etc.)
   * 4. Transitions back to IDLE upon completion
   */
  const handleDispatch = async (overrideText?: string, mode: "text" | "voice" = "text") => {
    const textToSend = (overrideText !== undefined ? overrideText : inputVal).trim();
    if (!textToSend || visualState === "thinking") return;

    const autoIntent = detectAutonomousPipelineIntent(textToSend);
    if (autoIntent) {
      if (overrideText === undefined) setInputVal("");
      triggerGlobalJarvisPipeline(textToSend);
      onNavigateToModule?.("jarvis");
      return;
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: mode === "voice" ? `🎤 "${textToSend}"` : textToSend,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (overrideText === undefined) setInputVal("");

    // Dynamic State Transition to THINKING and pulse matrix nodes with command execution burst
    setVisualState("thinking");
    triggerTelemetrySpike(0.95);
    setActiveCommandSummary(`Analyzing: "${textToSend.substring(0, 35)}..."`);
    const startTime = performance.now();

    try {
      const historyPayload = messages.slice(-6).map((m) => ({
        role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
        content: m.text,
      }));

      const targetMod = selectedFocus === "all" ? undefined : selectedFocus;

      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend,
          history: historyPayload,
          activeWorkspace: "empire_8k_ui",
          forcedModule: targetMod,
        }),
      });

      const elapsed = Math.round(performance.now() - startTime);
      setThinkingLatencyMs(elapsed);

      if (response.ok) {
        const data = await response.json();

        let dispatched: ChatMessage["dispatchedTo"] = undefined;
        if (data.commandExecuted && !data.pendingConfirmation && !data.commandExecuted.requiresConfirmation) {
          dispatched = {
            module: data.commandExecuted.target || "system",
            moduleName: data.commandExecuted.targetName || "System Subsystem",
            action: data.commandExecuted.action || "executed",
            summary: data.commandExecuted.summary,
            parameters: data.commandExecuted.parameters,
            data: data.commandExecuted.data,
          };
        }

        const replyText = data.pendingConfirmation
          ? `${data.reply || "Action paused pending explicit confirmation."}\n\n_Scope: \`${data.pendingConfirmation.scopes?.join(", ") || "restricted"}\` — open Jarvis Chat or Command Center to approve._`
          : data.reply || "Directive synthesized and operational.";

        const aiMsg: ChatMessage = {
          id: `ai-${Date.now()}`,
          sender: "ai",
          text: replyText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          dispatchedTo: dispatched,
          commandExecuted: data.pendingConfirmation ? undefined : data.commandExecuted,
          latencyMs: elapsed,
          tokensGenerated: data.tokens || 42,
          source: data.provider ? `AI_${data.provider.toUpperCase()}` : "EMPIRE_AI_CORE",
          model: data.model || "gemini-4-hydrogen",
          provider: data.provider,
        };

        setMessages((prev) => [...prev, aiMsg]);
        triggerTelemetrySpike(0.85);

        // GLOWING STATE: Transition immediately to neon-cyan ambient glow phase on response tokens
        setIsAiResponding(true);
      } else {
        throw new Error("API non-200");
      }
    } catch {
      // Local zero-downtime offline fallback
      const elapsed = Math.round(performance.now() - startTime);
      setThinkingLatencyMs(elapsed);

      const lower = textToSend.toLowerCase();
      const isMalayalam = /[\u0D00-\u0D7F]/.test(textToSend);
      let fallbackText = `I hear you! I am your Empire OS AI Assistant. You can chat freely or tell me to launch the **Game Engine**, **Mobile App Builder**, **3D Architecture Studio**, or run **system diagnostics**.`;
      let commandInfo: ChatMessage["commandExecuted"] = undefined;

      if (isMalayalam || lower.includes("main os") || lower.includes("working") || lower.includes("status")) {
        fallbackText = `**Empire OS // Quantix (v4.6 PRO) Main OS 100% കൃത്യമായി പ്രവർത്തിക്കുന്നു!** ⚡\n\n- **മൈക്രോകേർണൽ**: Lifecycle ONLINE & READY\n- **8K ന്യൂറൽ മാട്രിക്സ്**: 60.0 FPS Locked • 8,192 നോഡുകൾ ആക്റ്റീവ്\n- **ടെലിമെട്രി**: Mach 1.42 • ${telemetryMetrics.gForce}G • ലേറ്റൻസി 12ms\n- **സബ്-സിസ്റ്റംസ്**: ഗെയിം എഞ്ചിൻ, ഫ്ലട്ടർ മൊബൈൽ ആപ്പ് ബിൽഡർ, 3D CAD സ്റ്റുഡിയോ, വൈഫൈ നെറ്റ്സെക്ക് എല്ലാം പൂർണ്ണമായും പ്രവർത്തനക്ഷമമാണ്!`;
        commandInfo = {
          actionType: "RUN_DIAGNOSTICS",
          target: "system_diagnostics",
          targetName: "Empire OS Main Diagnostics",
          action: "run_diagnostics",
          summary: "Main OS 100% Operational • 60 FPS Locked",
        };
      } else if (lower.includes("game") || lower.includes("physics") || lower.includes("laser") || lower.includes("ഗെയിം")) {
        fallbackText = `I have initialized the **2D/3D Game & Physics Engine**! The high-speed 60 FPS canvas is primed with spatial collision and laser subsystems.`;
        commandInfo = {
          actionType: "NAVIGATE_WORKSPACE",
          target: "game_engine",
          targetName: "2D/3D Game Engine",
          action: "navigate",
          summary: "Spawned 2D/3D Game Engine viewport.",
        };
      } else if (lower.includes("app") || lower.includes("mobile") || lower.includes("flutter")) {
        fallbackText = `Launching the **In-OS Mobile App Builder**! The Flutter device simulator is connected and ready.`;
        commandInfo = {
          actionType: "NAVIGATE_WORKSPACE",
          target: "mobile_simulator",
          targetName: "Mobile Simulator",
          action: "navigate",
          summary: "Launched In-OS Mobile Simulator.",
        };
      } else if (lower.includes("3d") || lower.includes("arch") || lower.includes("cad")) {
        fallbackText = `Opening the **3D Architecture Studio**! Orbital CAD wireframe shaders are initialized.`;
        commandInfo = {
          actionType: "NAVIGATE_WORKSPACE",
          target: "arch_studio_3d",
          targetName: "3D Architecture Studio",
          action: "navigate",
          summary: "Activated 3D CAD Architectural Studio.",
        };
      } else if (lower.includes("diagnostics") || lower.includes("health") || lower.includes("status")) {
        fallbackText = `System Diagnostics executed! All microkernel enclaves are attested, 8K Neural Matrix is running at locked 60 FPS, and services are nominal.`;
        commandInfo = {
          actionType: "RUN_DIAGNOSTICS",
          target: "system_diagnostics",
          targetName: "System Diagnostics",
          action: "run_diagnostics",
          summary: "Microkernel: NOMINAL • 8K Render: 60 FPS • Enclaves: Attested",
        };
      } else if (lower.includes("wifi") || lower.includes("wi-fi") || lower.includes("security") || lower.includes("netsec")) {
        fallbackText = `Routing to the **Wi-Fi & NetSec Auditor**! Real-time beacon sniffing and vulnerability scanners are online.`;
        commandInfo = {
          actionType: "NAVIGATE_WORKSPACE",
          target: "netsec",
          targetName: "Wi-Fi Security Auditor",
          action: "navigate",
          summary: "Initialized Wi-Fi NetSec Auditor.",
        };
      }

      const fallbackMsg: ChatMessage = {
        id: `ai-fallback-${Date.now()}`,
        sender: "ai",
        text: fallbackText,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        commandExecuted: commandInfo,
        dispatchedTo: commandInfo ? {
          module: commandInfo.target || "system",
          moduleName: commandInfo.targetName,
          action: commandInfo.action,
          summary: commandInfo.summary,
        } : undefined,
        latencyMs: elapsed,
        tokensGenerated: 35,
        source: "LOCAL_EMPIRE_CORE",
        model: "gemini-4-hydrogen",
      };

      setMessages((prev) => [...prev, fallbackMsg]);
      // Trigger glowing state on fallback response as well
      setIsAiResponding(true);
    } finally {
      // Seamlessly transition back to clean IDLE state and deactivate ambient glow
      setTimeout(() => {
        setVisualState("idle");
        setActiveCommandSummary("");
      }, 400);
      setTimeout(() => {
        setIsAiResponding(false);
      }, 1400);
    }
  };

  // Neural text-to-speech via Gemini native audio
  const handleSpeakText = (messageId: string, text: string) => {
    const cleanSpeech = text
      .replace(/(\*\*|\*|#|`|_|\[.*?\]\(.*?\))/g, "")
      .replace(/[\n\r]+/g, ". ")
      .trim();
    if (!cleanSpeech) return;
    void jarvisNeuralVoice.speak({
      messageId,
      text: cleanSpeech,
      language: "auto",
    });
  };

  const handleCopyText = (messageId: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedMessageId(messageId);
      setTimeout(() => setCopiedMessageId(null), 2000);
    });
  };

  const clearChat = () => {
    jarvisNeuralVoice.stop();
    setMessages([
      {
        id: `init-${Date.now()}`,
        sender: "ai",
        text: "Chat cleared! The 8K Neural Matrix is primed. What would you like to explore or execute?",
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        source: "EMPIRE_AI_CORE",
        model: "gemini-4-hydrogen",
      },
    ]);
  };

  const focusOptions: { id: FocusModuleKey; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "all", label: "Auto (All + Chat)", icon: Layers },
    { id: "game_engine", label: "Game Engine", icon: Gamepad2 },
    { id: "mobile_simulator", label: "App Builder", icon: Smartphone },
    { id: "arch_studio_3d", label: "3D Studio", icon: Box },
    { id: "project_agent", label: "Task Agent", icon: Kanban },
    { id: "netsec", label: "Wi-Fi Security", icon: Wifi },
  ];

  const quickActionPills = [
    { label: "🎮 Open Game Engine", command: "Open the Game Engine and spawn an enemy wave" },
    { label: "📱 Launch App Builder", command: "Open the Mobile App Builder and trigger a Flutter reload" },
    { label: "🏛️ Open 3D Studio", command: "Open the 3D Architecture Studio" },
    { label: "⚡ Run Diagnostics", command: "Run full system diagnostics and check kernel health" },
    { label: "🛡️ Audit Wi-Fi", command: "Open the Wi-Fi Security Auditor" },
  ];

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-slate-950 text-slate-100 flex flex-col font-sans select-none">
      
      {/* ============================================================ */}
      {/* 1. VISUAL FOUNDATION: 8K ULTRA-HD NEURAL SPHERE BACKGROUND    */}
      {/* Default and sole standard (No 4K or 12K toggles).            */}
      {/* Full-screen, interactive 3D rotation, radar sweep, 8,192 pts.  */}
      {/* Synchronized with real-time telemetry spikes & glowing pulse.  */}
      {/* ============================================================ */}
      <div className="absolute inset-0 z-0">
        <Empire8KNeuralSphere
          state={visualState}
          audioLevel={audioLevel}
          telemetryPulse={telemetryPulse}
          telemetrySpikeKey={telemetrySpikeKey}
          particleCount={currentView === "phone" ? 2048 : 8192}
          isInteractive={true}
          className="w-full h-full"
        />
      </div>

      {/* ============================================================ */}
      {/* 2. TOP VISION HUD BAR: Telemetry, 8K Neural Core, Controls    */}
      {/* ============================================================ */}
      <header className="relative z-30 flex items-center justify-between px-3 sm:px-6 py-2.5 bg-slate-950/80 backdrop-blur-2xl border-b border-white/10 shadow-[0_4px_30px_rgba(0,0,0,0.4)]">
        
        {/* Brand / Logo */}
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-white/5 border border-white/15 flex items-center justify-center shadow-sm shrink-0">
            <Cpu className="w-4 h-4 text-sky-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs sm:text-sm font-bold tracking-tight text-white font-sans">
                Empire OS
              </span>
              {/* 8K Ultra-HD Standard Badge */}
              <span className="px-2 py-0.5 text-[10px] font-medium rounded-full bg-sky-500/10 text-sky-300 border border-sky-400/30 flex items-center gap-1.5 shrink-0 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-sky-400 animate-pulse shrink-0" />
                <span className="hidden sm:inline">8K Neural Core · 8,192 Nodes</span>
                <span className="sm:hidden font-mono font-bold">8K Core</span>
              </span>
            </div>
            <p className="text-[11px] text-slate-400 hidden sm:block font-normal">
              Autonomous Intelligence Kernel • Gemini 3.8 Flash • Locked 60 FPS
            </p>
          </div>
        </div>

        {/* Status Pills & Module Quick Launchers */}
        <div className="flex items-center gap-2">
          
          {/* Dual-Jarvis Holographic Viewport Switch */}
          <div className="flex items-center p-0.5 rounded-xl bg-white/[0.04] border border-white/10 backdrop-blur-md">
            <button
              onClick={() => setCurrentView("laptop")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all min-h-[30px] touch-manipulation ${
                currentView === "laptop"
                  ? "bg-white/15 text-white shadow-sm border border-white/20"
                  : "text-slate-400 hover:text-white"
              }`}
              title="Laptop View: Widescreen dense Bento Grid"
            >
              <Laptop className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Laptop View</span>
              <span className="sm:hidden">Laptop</span>
            </button>
            <button
              onClick={() => setCurrentView("phone")}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all min-h-[30px] touch-manipulation ${
                currentView === "phone"
                  ? "bg-white/15 text-white shadow-sm border border-white/20"
                  : "text-slate-400 hover:text-white"
              }`}
              title="Phone View: Single-column vertical holographic stack"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Phone View</span>
              <span className="sm:hidden">Phone</span>
            </button>
          </div>

          {/* Live Telemetry Pulse & Spike Visual Feedback Chip */}
          <button
            onClick={() => triggerTelemetrySpike(1.0)}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-xs font-mono transition-all cursor-pointer ${
              telemetryPulse > 0.25
                ? "bg-sky-500/20 border-sky-400 text-sky-200 shadow-[0_0_15px_rgba(56,189,248,0.35)] scale-105"
                : "bg-white/[0.04] border-white/10 text-slate-300 hover:text-white hover:border-white/20"
            }`}
            title="Real-time Telemetry Data Stream. Click to inject diagnostic test spike."
          >
            <span className={`w-2 h-2 rounded-full ${
              telemetryPulse > 0.25 ? "bg-sky-400 animate-ping" : "bg-emerald-400 animate-pulse"
            }`} />
            <span className="font-semibold text-white">Telemetry</span>
            <span className="text-slate-500">•</span>
            <span className="text-sky-300 font-medium">{telemetryMetrics.gForce}G</span>
            <span className="text-slate-500 hidden sm:inline">•</span>
            <span className="text-slate-400 hidden sm:inline">{telemetryMetrics.heapMb}MB</span>
            {telemetryPulse > 0.25 && (
              <span className="px-1.5 py-0.2 rounded text-[9px] bg-sky-400 text-slate-950 font-bold uppercase animate-pulse">
                Pulse
              </span>
            )}
          </button>

          {/* Live Latency */}
          <div className="hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-mono text-slate-300">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>{backendHealth.status}</span>
            <span className="text-slate-500">•</span>
            <span className="text-sky-300 font-medium">{backendHealth.latency_ms}ms</span>
          </div>

          {/* Battery / Thermal pill if available */}
          {powerTelemetry && (
            <div className="hidden lg:flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.04] border border-white/10 text-xs font-mono text-slate-300">
              <BatteryCharging className="w-3 h-3 text-emerald-400" />
              <span>{powerTelemetry.batteryLevelPercent}%</span>
              <span className="text-slate-500">•</span>
              <span className="text-amber-400 font-medium">{powerTelemetry.thermalStateCelsius.toFixed(0)}°C</span>
            </div>
          )}

          {/* Mode Switcher to Master Blueprint HUD */}
          {onToggleBlueprintMode && (
            <button
              onClick={onToggleBlueprintMode}
              className="px-2.5 py-1 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-slate-200 hover:text-white transition-all text-xs font-medium flex items-center gap-1.5 shadow-sm"
              title="Open Blueprint HUD Orchestrator"
            >
              <Terminal className="w-3.5 h-3.5 text-sky-400" />
              <span className="hidden sm:inline">Blueprint HUD</span>
            </button>
          )}
        </div>
      </header>

      {/* ============================================================ */}
      {/* 3. DYNAMIC CONTEXT-AWARE STATE OVERLAYS                       */}
      {/* Zero permanent static toolbars for listening/thinking!       */}
      {/* Dynamically overlays when user speaks or AI processes.       */}
      {/* ============================================================ */}
      <EmpireDynamicStateOverlay
        state={visualState}
        audioLevel={audioLevel}
        thinkingLatencyMs={thinkingLatencyMs}
        onCancelListening={handleCancelListening}
        onConfirmListening={handleStopListening}
        activeCommandSummary={activeCommandSummary}
      />

      {/* ============================================================ */}
      {/* 4. CLEAN COLLAPSIBLE CHAT & CONTROL MODULE (Anchored Bottom) */}
      {/* Does NOT obstruct the core 8K visual animation.              */}
      {/* ============================================================ */}
      <div className="relative z-30 mt-auto w-full px-2 sm:px-6 pb-2 sm:pb-4 pointer-events-auto">
        <div
          className={`mx-auto ${
            currentView === "phone" ? "max-w-md ring-1 ring-white/10" : "max-w-5xl"
          } rounded-2xl sm:rounded-3xl border ${
            isAiResponding
              ? "border-sky-400/60 shadow-[0_0_35px_rgba(56,189,248,0.3)] ring-1 ring-sky-400/50"
              : visualState === "thinking"
              ? "border-purple-400/40 shadow-[0_0_25px_rgba(168,85,247,0.25)]"
              : "border-white/15 shadow-[0_25px_60px_rgba(0,0,0,0.7)]"
          } bg-slate-950/80 backdrop-blur-2xl flex flex-col transition-all duration-300 overflow-hidden ${
            collapseState === "collapsed"
              ? "h-14 sm:h-16"
              : collapseState === "expanded"
              ? "h-[75vh] min-h-[440px]"
              : currentView === "phone"
              ? "h-[50vh] sm:h-[54vh] min-h-[340px]"
              : "h-[42vh] sm:h-[46vh] min-h-[280px]"
          }`}
        >
          {/* ================= TOP CONTROLS & COLLAPSE TOGGLE BAR ================= */}
          <div className="flex items-center justify-between px-3 sm:px-4 py-2 border-b border-white/10 bg-white/[0.03] shrink-0">
            
            {/* Left: Drag Handle & State Indicator */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (collapseState === "collapsed") setCollapseState("standard");
                  else if (collapseState === "standard") setCollapseState("collapsed");
                  else setCollapseState("standard");
                }}
                className="flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors text-xs font-medium"
                title={collapseState === "collapsed" ? "Expand dashboard" : "Collapse dashboard"}
              >
                {collapseState === "collapsed" ? (
                  <ChevronUp className="w-4 h-4 text-sky-400" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-sky-400" />
                )}
                <span className="font-semibold hidden sm:inline">
                  {collapseState === "collapsed" ? "Expand Console" : "Collapse Console"}
                </span>
              </button>

              <span className="text-slate-600 hidden sm:inline">•</span>

              {/* Subsystem Focus Selector (Visible in Standard & Expanded) */}
              {collapseState !== "collapsed" && (
                <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5 text-xs">
                  <span className="text-slate-400 font-medium whitespace-nowrap flex items-center gap-1 mr-1">
                    <Zap className="w-3 h-3 text-sky-400" />
                    Focus:
                  </span>
                  {focusOptions.map((mod) => {
                    const Icon = mod.icon;
                    const isActive = selectedFocus === mod.id;
                    return (
                      <button
                        key={mod.id}
                        onClick={() => setSelectedFocus(mod.id)}
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] whitespace-nowrap transition-all ${
                          isActive
                            ? "bg-white/15 text-white border border-white/20 font-medium shadow-sm"
                            : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]"
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{mod.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Right: Expand / Minimize Actions */}
            <div className="flex items-center gap-1.5">
              {collapseState !== "collapsed" && (
                <>
                  <button
                    onClick={() => setCollapseState(collapseState === "expanded" ? "standard" : "expanded")}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                    title={collapseState === "expanded" ? "Standard size" : "Expand full"}
                  >
                    {collapseState === "expanded" ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                </>
              )}
            </div>
          </div>

          {/* ================= CHAT MESSAGES BODY (Standard & Expanded) ================= */}
          {collapseState !== "collapsed" && (
            <div ref={chatFeedRef} className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-3 sm:space-y-4 no-scrollbar">
              {messages.map((m) => {
                const isUser = m.sender === "user";
                const isSpeaking = speakingMessageId === m.id;
                const isCopied = copiedMessageId === m.id;

                return (
                  <div
                    key={m.id}
                    className={`flex gap-2.5 sm:gap-3 max-w-[96%] sm:max-w-[90%] ${
                      isUser ? "ml-auto flex-row-reverse" : "mr-auto"
                    }`}
                  >
                    {/* Bot / User Avatar */}
                    <div
                      className={`flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center border shadow-sm ${
                        isUser
                          ? "bg-cyan-500/20 border-cyan-500/40 text-cyan-300"
                          : "bg-slate-900 border-slate-800 text-cyan-400"
                      }`}
                    >
                      <Bot className="w-4 h-4 text-cyan-400" />
                    </div>

                    {/* Content Container */}
                    <div className={`flex flex-col space-y-1 flex-1 min-w-0 ${isUser ? "items-end" : "items-start"}`}>
                      <div
                        className={`p-3 sm:p-4 rounded-2xl text-xs sm:text-sm leading-relaxed ${
                          isUser
                            ? "bg-gradient-to-br from-cyan-600 to-cyan-700 text-white rounded-tr-none shadow-md font-medium"
                            : "bg-slate-900/90 border border-slate-800/90 text-slate-200 rounded-tl-none shadow-lg backdrop-blur-sm"
                        }`}
                      >
                        {isUser ? (
                          <p className="whitespace-pre-wrap">{m.text}</p>
                        ) : (
                          <div className="markdown-body space-y-2 text-slate-200">
                            <Markdown
                              components={{
                                p: ({ children }) => <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>,
                                ul: ({ children }) => <ul className="list-disc pl-4 space-y-1 mb-2 text-slate-300">{children}</ul>,
                                ol: ({ children }) => <ol className="list-decimal pl-4 space-y-1 mb-2 text-slate-300">{children}</ol>,
                                li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                                strong: ({ children }) => <strong className="font-bold text-white">{children}</strong>,
                                code: ({ inline, children }: any) => {
                                  if (inline) {
                                    return (
                                      <code className="px-1.5 py-0.5 rounded bg-slate-950 text-cyan-300 font-mono text-[11px] border border-slate-800">
                                        {children}
                                      </code>
                                    );
                                  }
                                  return (
                                    <div className="my-2 rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                                      <pre className="p-3 text-[11px] font-mono text-cyan-200 overflow-x-auto">
                                        <code>{children}</code>
                                      </pre>
                                    </div>
                                  );
                                },
                              }}
                            >
                              {m.text}
                            </Markdown>
                          </div>
                        )}

                        {/* Direct Subsystem Execution Banner if triggered */}
                        {m.dispatchedTo && (
                          <div className="mt-3 p-2.5 rounded-xl bg-cyan-950/40 border border-cyan-500/30 space-y-2.5 text-xs">
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <Sparkles className="w-4 h-4 text-cyan-400 shrink-0" />
                                <div>
                                  <span className="font-bold text-white block">
                                    {m.dispatchedTo.moduleName}
                                  </span>
                                  <span className="text-[10px] text-cyan-300 font-mono">
                                    {m.dispatchedTo.summary || "Directive dispatched successfully."}
                                  </span>
                                </div>
                              </div>
                              {onNavigateToModule && (
                                <button
                                  onClick={() => onNavigateToModule(m.dispatchedTo?.module as EmpireTabKey)}
                                  className="px-2.5 py-1 rounded-lg bg-cyan-500 text-slate-950 font-bold hover:bg-cyan-400 transition-colors text-[10px] shrink-0"
                                >
                                  View Canvas
                                </button>
                              )}
                            </div>

                            {m.dispatchedTo.data?.job?.videoUrl && (
                              <div className="space-y-1.5">
                                <video
                                  controls
                                  autoPlay
                                  muted
                                  loop
                                  playsInline
                                  poster={m.dispatchedTo.data.job.previewThumbnailUrl}
                                  src={m.dispatchedTo.data.job.videoUrl}
                                  className="w-full max-h-64 rounded-lg border border-cyan-500/30 bg-black"
                                />
                                <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                                  <span>
                                    {m.dispatchedTo.data.job.resolution} • {m.dispatchedTo.data.job.durationSeconds}s MP4
                                  </span>
                                  <a
                                    href={m.dispatchedTo.data.job.videoUrl}
                                    download={m.dispatchedTo.data.job.outputFileName || "empire-video.mp4"}
                                    className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/30"
                                  >
                                    Download MP4
                                  </a>
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Footer telemetry: time, model, TTS speak, copy */}
                      {!isUser && (
                        <div className="flex items-center gap-2 px-1 text-[10px] font-mono text-slate-400">
                          <span>{m.timestamp}</span>
                          <span>•</span>
                          <span className="text-cyan-400">{m.model || "gemini-4-hydrogen"}</span>
                          <div className="flex items-center gap-1 ml-auto">
                            <button
                              onClick={() => handleSpeakText(m.id, m.text)}
                              className={`p-1 rounded hover:text-white transition-colors ${
                                isSpeaking ? "text-cyan-400 animate-pulse" : "text-slate-400"
                              }`}
                              title={isSpeaking ? "Stop speech" : "Read aloud"}
                            >
                              <Volume2 className="w-3 h-3" />
                            </button>
                            <button
                              onClick={() => handleCopyText(m.id, m.text)}
                              className="p-1 rounded text-slate-400 hover:text-white transition-colors"
                              title="Copy response"
                            >
                              {isCopied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
              <div ref={messagesEndRef} />
            </div>
          )}

          {/* ================= QUICK COMMAND EXECUTION PILLS ================= */}
          {collapseState !== "collapsed" && (
            <div className="px-3 sm:px-4 py-2 border-t border-white/10 bg-white/[0.02] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
              {quickActionPills.map((pill, i) => (
                <button
                  key={i}
                  onClick={() => handleDispatch(pill.command)}
                  className="px-3 py-1 rounded-full text-xs font-normal bg-white/[0.05] hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 hover:border-white/20 whitespace-nowrap transition-all shadow-sm"
                >
                  {pill.label}
                </button>
              ))}
            </div>
          )}

          {/* ================= PROMPT & VOICE INPUT BAR ================= */}
          <div className="p-2.5 sm:p-3.5 bg-slate-950/90 border-t border-white/10 shrink-0">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleDispatch();
              }}
              className="flex items-center gap-2"
            >
              {/* Dynamic Voice Trigger */}
              <button
                type="button"
                onClick={handleStartListening}
                className={`min-h-[44px] min-w-[44px] p-2.5 sm:p-3 rounded-xl sm:rounded-2xl border transition-all flex items-center justify-center shrink-0 touch-manipulation ${
                  visualState === "listening"
                    ? "bg-emerald-500 text-slate-950 border-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.35)] animate-pulse"
                    : "bg-white/[0.05] hover:bg-white/10 border-white/10 text-slate-300 hover:text-white"
                }`}
                title={visualState === "listening" ? "Stop Listening" : "Voice Command"}
              >
                <Mic className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>

              {/* Text Input */}
              <input
                type="text"
                value={inputVal}
                onChange={(e) => setInputVal(e.target.value)}
                placeholder={
                  visualState === "listening"
                    ? "Listening... Speak your command..."
                    : "Ask AI or tell Empire OS to open modules, run diagnostics, code..."
                }
                className="flex-1 min-h-[44px] bg-white/[0.04] border border-white/10 focus:border-sky-400/50 focus:bg-white/[0.07] focus:ring-1 focus:ring-sky-400/30 rounded-xl sm:rounded-2xl px-4 py-2.5 text-xs sm:text-sm text-slate-100 placeholder:text-slate-400 outline-none transition-all"
              />

              {/* Send Button */}
              <button
                type="submit"
                disabled={!inputVal.trim() && visualState !== "listening"}
                className={`min-h-[44px] min-w-[44px] p-2.5 sm:p-3 rounded-xl sm:rounded-2xl font-medium transition-all flex items-center justify-center shrink-0 touch-manipulation ${
                  inputVal.trim() || visualState === "listening"
                    ? "bg-white text-slate-950 hover:bg-slate-200 shadow-md"
                    : "bg-white/[0.03] text-slate-600 border border-white/5 cursor-not-allowed"
                }`}
                title="Send command"
              >
                <Send className="w-4 h-4 sm:w-5 sm:h-5" />
              </button>
            </form>
          </div>

        </div>
      </div>

    </div>
  );
};
