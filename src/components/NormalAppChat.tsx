import React, { useState, useRef, useEffect, useCallback } from "react";
import Markdown from "react-markdown";
import {
  Mic,
  Square,
  X,
  Sparkles,
  Send,
  ArrowRight,
  Gamepad2,
  Smartphone,
  Box,
  Kanban,
  Wifi,
  Cpu,
  CheckCircle2,
  Terminal,
  Loader2,
  Copy,
  Check,
  Volume2,
  VolumeX,
  Activity,
  RotateCcw,
  Film,
  Download,
  Code2,
  Palette,
  TrendingUp,
  Hexagon,
  Globe,
} from "lucide-react";
import { MasterBrainConsole } from "./MasterBrainConsole";
import { JarvisAutoRepairHud } from "./JarvisAutoRepairHud";
import { MasterPlan, PlanStep, UserConsentRequest } from "../types/empire";
import { MainAiParticleFace, AiFaceState } from "./MainAiParticleFace";
import { useAppHealth } from "../context/AppHealthContext";
import { dispatchTabAction, subscribeTabActions } from "../state/appActionBus";
import {
  jarvisNeuralVoice,
  JARVIS_VOICE_OPTIONS,
  JarvisVoiceId,
  JarvisVoiceSnapshot,
} from "../services/jarvisNeuralVoice";
import {
  AUTONOMOUS_QUICK_CHIPS,
  detectAutonomousPipelineIntent,
  runAutonomousPipeline,
  type DetectedPipelineIntent,
  type OrchestratorRunState,
} from "../services/jarvisOrchestrator";
import { AutonomousWorkflowCard } from "./jarvis/AutonomousWorkflowCard";
import { JarvisDynamicPlanCard } from "./jarvis/JarvisDynamicPlanCard";
import {
  getAgentSessionMemory,
  retryDynamicAgentStep,
  runDynamicAgentWorkflow,
  shouldUseDynamicAgentBrain,
  type DynamicAgentRun,
} from "../services/jarvisAgentBrain";

export type VoiceLangMode = "auto" | "ml-IN" | "en-IN";

export interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp: string;
  isVoiceTranscript?: boolean;
  detectedLanguage?: "english" | "malayalam" | "manglish";
  dispatchedTo?: {
    module: string;
    moduleName: string;
    action: string;
    summary?: string;
    parameters?: Record<string, any>;
    eventBusId?: string;
    data?: any;
  };
  commandExecuted?: {
    actionType: "NAVIGATE_WORKSPACE" | "RUN_DIAGNOSTICS" | "EXECUTE_TOOL" | "MODULE_DIRECTIVE";
    target?: string;
    targetName: string;
    action: string;
    summary: string;
    parameters?: Record<string, any>;
    data?: any;
    requiresConfirmation?: boolean;
    riskLevel?: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
    requiredScope?: string;
    confirmationReason?: string;
  };
  latencyMs?: number;
  tokensGenerated?: number;
  source?: string;
  model?: string;
  provider?: string;
  isError?: boolean;
  orchestratorRunId?: string;
  agentRunId?: string;
}

interface NormalAppChatProps {
  onNavigateToModule?: (tab: string) => void;
  onReloadModule?: (tab: string) => void;
  onOpenVoice?: () => void;
  currentPlan?: MasterPlan | null;
  isAiProcessing?: boolean;
  onPlanGenerated?: (plan: MasterPlan) => void;
  onStepExecute?: (step: PlanStep) => Promise<any>;
  onRequestConsent?: (
    consent: UserConsentRequest,
    appName: string,
    onApprove: () => void
  ) => void;
  initialPrompt?: string;
  onClearInitialPrompt?: () => void;
}

const STORAGE_LANG_KEY = "empire_jarvis_voice_lang";
const MAX_RECORD_SECONDS = 30;
const WAVE_BAR_COUNT = 22;

function hasMalayalamScript(text: string): boolean {
  return /[\u0D00-\u0D7F]/.test(text);
}

/**
 * Strip markdown symbols, code blocks, links, bullet markers, and emojis
 * so TTS output sounds smooth and natural without reading punctuation aloud.
 */
function cleanTextForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, " Code snippet ready on screen. ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s+/gm, "")
    .replace(/^\s*[-*+•]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/[*_~`|]+/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s*[•·—–]\s*/g, ", ")
    .replace(/[\n\r]+/g, ". ")
    .replace(/\.{2,}/g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function getSupportedAudioMimeType(): string {
  if (typeof window === "undefined" || typeof MediaRecorder === "undefined") return "";
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/mp4",
    "audio/ogg;codecs=opus",
    "audio/ogg",
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {}
  }
  return "";
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(new Error("Failed to read audio recording"));
    reader.readAsDataURL(blob);
  });
}

function formatDuration(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export const NormalAppChat: React.FC<NormalAppChatProps> = ({
  onNavigateToModule,
  onReloadModule,
  onOpenVoice,
  currentPlan,
  isAiProcessing,
  onPlanGenerated,
  onStepExecute,
  onRequestConsent,
  initialPrompt,
  onClearInitialPrompt,
}) => {
  const { activeTabKey, getSnapshot, recordTabAction } = useAppHealth();
  const [chatMode, setChatMode] = useState<"quick_assistant" | "master_orchestrator">("quick_assistant");
  const [inputVal, setInputVal] = useState("");
  const [isProcessingLocal, setIsProcessingLocal] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isAnalyzingAudio, setIsAnalyzingAudio] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [waveBars, setWaveBars] = useState<number[]>(() => new Array(WAVE_BAR_COUNT).fill(14));
  const [isCommandSwitching, setIsCommandSwitching] = useState(false);
  const [copiedMessageId, setCopiedMessageId] = useState<string | null>(null);
  const [codePatchStatuses, setCodePatchStatuses] = useState<Record<string, string>>({});
  const [orchestratorRuns, setOrchestratorRuns] = useState<Record<string, OrchestratorRunState>>({});
  const [agentRuns, setAgentRuns] = useState<Record<string, DynamicAgentRun>>({});
  const [voiceState, setVoiceState] = useState<JarvisVoiceSnapshot>(() =>
    jarvisNeuralVoice.getSnapshot()
  );
  const [voiceStatusNote, setVoiceStatusNote] = useState<string | null>(null);

  const [voiceLang, setVoiceLang] = useState<VoiceLangMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_LANG_KEY);
      if (saved === "auto" || saved === "ml-IN" || saved === "en-IN") return saved;
    } catch {}
    return "auto";
  });

  const voiceReplyEnabled = !voiceState.muted;
  const speakingMessageId =
    voiceState.phase !== "idle" ? voiceState.activeMessageId : null;

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const cancelRecordingRef = useRef<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const waveAnimRef = useRef<number | null>(null);
  const recordTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const recognitionRef = useRef<any>(null);
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "init-welcome",
      sender: "ai",
      text: `Hello! I'm **Jarvis**, your Empire OS companion.\n\nTap the orb or mic to speak directly in **English**, **മലയാളം**, or **Manglish** — Gemini Flash listens to your voice directly so it understands accents, mixed words, and intent clearly.`,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      source: "EMPIRE_JARVIS_CORE",
      model: "gemini-helium",
      provider: "gemini_flash",
    },
  ]);

  // Persist language preference
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_LANG_KEY, voiceLang);
    } catch {}
  }, [voiceLang]);

  // Subscribe to shared Gemini Neural Voice engine
  useEffect(() => {
    const unsubscribe = jarvisNeuralVoice.subscribe((snap) => {
      setVoiceState(snap);
      if (snap.error) {
        setVoiceStatusNote(`Neural voice: ${snap.error}`);
      }
    });
    return () => {
      unsubscribe();
      jarvisNeuralVoice.stop();
    };
  }, []);

  const stopMediaResources = useCallback(() => {
    if (waveAnimRef.current) {
      cancelAnimationFrame(waveAnimRef.current);
      waveAnimRef.current = null;
    }
    if (recordTimerRef.current) {
      clearInterval(recordTimerRef.current);
      recordTimerRef.current = null;
    }
    if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    analyserRef.current = null;
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    setWaveBars(new Array(WAVE_BAR_COUNT).fill(14));
  }, []);

  // Cleanup everything on unmount
  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      cancelRecordingRef.current = true;
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
        try {
          mediaRecorderRef.current.stop();
        } catch {}
      }
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
      }
      stopMediaResources();
    };
  }, [stopMediaResources]);

  // Reactive Jarvis avatar state
  const jarvisState: AiFaceState = isListening
    ? "listening"
    : voiceState.phase === "speaking"
    ? "speaking"
    : isCommandSwitching
    ? "searching"
    : isProcessingLocal || isAnalyzingAudio || isAiProcessing || voiceState.phase === "synthesizing"
    ? "thinking"
    : "idle";

  const jarvisStatusLabel =
    jarvisState === "listening"
      ? `Recording · ${formatDuration(recordSeconds)} · Tap to send`
      : voiceState.phase === "synthesizing"
      ? `Synthesizing neural voice · ${voiceState.voice}...`
      : voiceState.phase === "speaking"
      ? `Speaking · ${voiceState.voice}`
      : isAnalyzingAudio
      ? "Listening to your audio with Gemini Flash..."
      : jarvisState === "thinking"
      ? "Thinking with Gemini Flash..."
      : jarvisState === "searching"
      ? "Opening workspace..."
      : `Jarvis Ready · ${voiceState.voice} · ${
          voiceLang === "auto" ? "Auto" : voiceLang === "ml-IN" ? "മലയാളം" : "English"
        }`;

  // Speak response with Gemini Neural Voice (Charon / Puck / Kore / Aoede)
  const speakText = useCallback(
    (messageId: string, text: string, force = false) => {
      const cleaned = cleanTextForSpeech(text);
      if (!cleaned) return;
      const targetLang: "auto" | "ml-IN" | "en-IN" =
        voiceLang !== "auto" ? voiceLang : hasMalayalamScript(cleaned) ? "ml-IN" : "en-IN";
      void jarvisNeuralVoice.speak({
        messageId,
        text: cleaned,
        voice: voiceState.voice,
        language: targetLang,
        force,
      });
    },
    [voiceLang, voiceState.voice]
  );

  const handleToggleVoiceReply = () => {
    jarvisNeuralVoice.toggleMute();
  };

  const handleSelectVoice = (nextVoice: JarvisVoiceId) => {
    jarvisNeuralVoice.setVoice(nextVoice);
  };

  // Auto-scroll smoothly when messages arrive
  useEffect(() => {
    if (messages.length > 1 || isProcessingLocal || isAnalyzingAudio) {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
    }
  }, [messages, isProcessingLocal, isAnalyzingAudio]);

  // Handle incoming initialPrompt
  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      void handleDispatch(initialPrompt);
      onClearInitialPrompt?.();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialPrompt]);

  const buildHistoryPayload = () => {
    let tokenBudget = 3400;
    const selected: ChatMessage[] = [];
    for (let i = messages.length - 1; i >= 0; i--) {
      const m = messages[i];
      if (!m || !m.text) continue;
      const est = Math.ceil(m.text.length / 4);
      if (tokenBudget - est < 0) break;
      tokenBudget -= est;
      selected.unshift(m);
    }
    return selected.map((m) => ({
      role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
      content: m.text,
    }));
  };

  const applyAssistantResponse = (data: any, mode: "text" | "voice") => {
    let dispatched: ChatMessage["dispatchedTo"] = undefined;
    if (data.commandExecuted) {
      dispatched = {
        module: data.commandExecuted.target || "system",
        moduleName: data.commandExecuted.targetName || "Workspace",
        action: data.commandExecuted.action || "executed",
        summary: data.commandExecuted.summary,
        parameters: data.commandExecuted.parameters,
        data: data.commandExecuted.data,
      };
    }

    const aiMsg: ChatMessage = {
      id: `ai-${Date.now()}`,
      sender: "ai",
      text: data.reply || "Ready whenever you are.",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      detectedLanguage: data.detectedLanguage,
      dispatchedTo: dispatched,
      commandExecuted: data.commandExecuted,
      latencyMs: data.latencyMs,
      tokensGenerated: data.tokens,
      source: data.provider ? `AI_${data.provider.toUpperCase()}` : "EMPIRE_JARVIS_CORE",
      model: data.model || "gemini-helium",
      provider: data.provider,
    };

    setMessages((prev) => [...prev, aiMsg]);

    if (voiceReplyEnabled && aiMsg.text) {
      speakText(aiMsg.id, aiMsg.text, true);
    }

    if (data.commandExecuted?.target) {
      const cmd = data.commandExecuted;
      const navTarget = String(cmd.target);
      const isActionDirective =
        cmd.actionType === "MODULE_DIRECTIVE" ||
        (cmd.action && cmd.action !== "open" && cmd.action !== "navigate" && cmd.action !== "run_diagnostics" && cmd.action !== "generate_video");

      const runApprovedCommand = () => {
        if (cmd.action === "apply_patch" && cmd.data?.codeRepairProposal) return;
        if (isActionDirective) {
          dispatchTabAction({
            target: navTarget,
            action: cmd.action,
            parameters: cmd.parameters,
          });
          recordTabAction(navTarget, cmd.summary || cmd.action);
        }

        if (
          navTarget !== "video_studio" &&
          (cmd.actionType === "NAVIGATE_WORKSPACE" ||
            cmd.actionType === "RUN_DIAGNOSTICS" ||
            cmd.actionType === "MODULE_DIRECTIVE")
        ) {
          setIsCommandSwitching(true);
          if (navTimerRef.current) clearTimeout(navTimerRef.current);
          navTimerRef.current = setTimeout(() => {
            setIsCommandSwitching(false);
            onNavigateToModule?.(navTarget);
          }, mode === "voice" ? 400 : 180);
        }
      };

      // STRICT RUNTIME SAFETY GATE: Never execute destructive, file-modifying, or sensitive actions without explicit UI approval
      const isCodeRepairProposal = Boolean(cmd.data?.codeRepairProposal);
      const pendingConsent: UserConsentRequest | null = isCodeRepairProposal
        ? null
        : data.pendingConfirmation
        ? {
            text: data.pendingConfirmation.text,
            scopes: data.pendingConfirmation.scopes || [cmd.requiredScope || `${navTarget}.${cmd.action}`],
            risk_level: data.pendingConfirmation.risk_level || "high",
          }
        : cmd.requiresConfirmation
        ? {
            text:
              cmd.confirmationReason ||
              `Jarvis requests explicit approval to execute '${cmd.action}' on '${cmd.targetName || navTarget}'.`,
            scopes: [cmd.requiredScope || `${navTarget}.${cmd.action}`],
            risk_level: cmd.riskLevel === "CRITICAL" || cmd.riskLevel === "HIGH" ? "high" : "medium",
          }
        : null;

      if (pendingConsent && onRequestConsent) {
        onRequestConsent(pendingConsent, cmd.targetName || navTarget, () => {
          void fetch("/api/audit/consent", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              app_id: navTarget,
              capability: pendingConsent.scopes[0],
              decision: "approved",
              user: "ui-operator",
            }),
          }).catch(() => {});
          runApprovedCommand();
        });
        return;
      }

      runApprovedCommand();
    }
  };

  const launchAutonomousPipeline = useCallback(
    async (
      intent: DetectedPipelineIntent,
      originalText: string,
      mode: "text" | "voice" = "text",
      skipUserBubble = false
    ) => {
      // Immediately bring Jarvis Core to the foreground & switch out of Step Planner
      setChatMode("quick_assistant");
      onNavigateToModule?.("jarvis");

      if (!skipUserBubble) {
        setMessages((prev) => [
          ...prev,
          {
            id: `user-${Date.now()}`,
            sender: "user",
            text: originalText,
            isVoiceTranscript: mode === "voice",
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      }

      const aiMsgId = `ai-orch-${Date.now()}`;
      let boundRunId = "";

      setIsProcessingLocal(true);
      try {
        await runAutonomousPipeline({
          intent,
          onUpdate: (runState) => {
            if (!boundRunId) {
              boundRunId = runState.runId;
              setMessages((prev) => [
                ...prev,
                {
                  id: aiMsgId,
                  sender: "ai",
                  text: `Launching **${runState.headline}** — executing all 4 HD frames & 4-layer synced audio automatically inside Jarvis Core.`,
                  timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                  source: "JARVIS_AUTONOMOUS_ORCHESTRATOR",
                  orchestratorRunId: runState.runId,
                },
              ]);
            }
            setOrchestratorRuns((prev) => ({
              ...prev,
              [runState.runId]: runState,
            }));
          },
        });
      } finally {
        setIsProcessingLocal(false);
      }
    },
    [onNavigateToModule]
  );

  // Listen for global autonomous triggers fired from ANY active screen (e.g., EmpireOsMainUI)
  useEffect(() => {
    return subscribeTabActions("jarvis", (payload) => {
      const act = (payload.action || "").toLowerCase().trim();
      if (act === "focus_and_run" || act === "run_pipeline") {
        const command = String(payload.parameters?.command || "").trim();
        if (!command) return;
        const intent = detectAutonomousPipelineIntent(command);
        if (intent) {
          void launchAutonomousPipeline(intent, command, "text");
        }
      }
    });
  }, [launchAutonomousPipeline]);

  const launchDynamicAgent = useCallback(
    async (
      promptText: string,
      mode: "text" | "voice" = "text",
      skipUserBubble = false
    ) => {
      setChatMode("quick_assistant");
      onNavigateToModule?.("jarvis");

      if (!skipUserBubble) {
        setMessages((prev) => [
          ...prev,
          {
            id: `user-${Date.now()}`,
            sender: "user",
            text: promptText,
            isVoiceTranscript: mode === "voice",
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      }

      const aiMsgId = `ai-agent-${Date.now()}`;
      let boundRunId = "";

      setIsProcessingLocal(true);
      try {
        const snapshot = getSnapshot();
        await runDynamicAgentWorkflow({
          prompt: promptText,
          history: buildHistoryPayload(),
          osContext: {
            activeTab: activeTabKey || "jarvis",
            healthStatus: snapshot ? "monitored" : "ok",
            recentAssets: getAgentSessionMemory(),
          },
          onUpdate: (runState) => {
            if (!boundRunId) {
              boundRunId = runState.runId;
              setMessages((prev) => [
                ...prev,
                {
                  id: aiMsgId,
                  sender: "ai",
                  text: `Engaging **Jarvis Dynamic Agentic Brain** — planning tools live from your request and OS state.`,
                  timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
                  source: "JARVIS_DYNAMIC_BRAIN",
                  agentRunId: runState.runId,
                },
              ]);
            }
            setAgentRuns((prev) => ({
              ...prev,
              [runState.runId]: runState,
            }));
          },
        });
      } finally {
        setIsProcessingLocal(false);
      }
    },
    [activeTabKey, onNavigateToModule]
  );

  const handleRetryAgentStep = useCallback(
    (runId: string, stepIdx: number) => {
      const target = agentRuns[runId];
      if (!target) return;
      void retryDynamicAgentStep(target, stepIdx, (updated) => {
        setAgentRuns((prev) => ({
          ...prev,
          [runId]: updated,
        }));
      });
    },
    [agentRuns]
  );

  // Text message dispatch
  const handleDispatch = async (overrideText?: string, mode: "text" | "voice" = "text") => {
    const textToSend = (overrideText !== undefined ? overrideText : inputVal).trim();
    if (!textToSend || isProcessingLocal || isAnalyzingAudio) return;

    const isMultiDomain =
      /\b(and|then|after that|that product|that bus|same|previous)\b/i.test(textToSend) ||
      (/meesho|product|gadget/i.test(textToSend) && /video|reel/i.test(textToSend)) ||
      /home|villa|house|floor\s*plan|market|stock|share|nifty|btc|tatamotors|reliance|app|website|game|health|diagnostic|audit|repair/i.test(textToSend);

    const autoIntent = !isMultiDomain ? detectAutonomousPipelineIntent(textToSend) : null;
    if (autoIntent) {
      if (overrideText === undefined) setInputVal("");
      setVoiceStatusNote(null);
      await launchAutonomousPipeline(autoIntent, textToSend, mode);
      return;
    }

    if (shouldUseDynamicAgentBrain(textToSend)) {
      if (overrideText === undefined) setInputVal("");
      setVoiceStatusNote(null);
      await launchDynamicAgent(textToSend, mode);
      return;
    }

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      sender: "user",
      text: textToSend,
      isVoiceTranscript: mode === "voice",
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    };

    setMessages((prev) => [...prev, userMsg]);
    if (overrideText === undefined) setInputVal("");
    setVoiceStatusNote(null);
    setIsProcessingLocal(true);

    try {
      const liveSnapshot = getSnapshot();
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: textToSend,
          history: buildHistoryPayload(),
          activeWorkspace: activeTabKey,
          systemHealthSnapshot: liveSnapshot,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      applyAssistantResponse(data, mode);
    } catch {
      const isMl = hasMalayalamScript(textToSend);
      setMessages((prev) => [
        ...prev,
        {
          id: `ai-err-${Date.now()}`,
          sender: "ai",
          text: isMl
            ? "ക്ഷമിക്കണം, ഇപ്പോൾ കണക്ഷൻ ലഭിച്ചില്ല. ദയവായി വീണ്ടും ശ്രമിക്കൂ."
            : "I had trouble reaching Gemini Flash right now. Please try again in a moment.",
          timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          isError: true,
          model: "gemini-helium",
        },
      ]);
    } finally {
      setIsProcessingLocal(false);
    }
  };

  // Send recorded raw audio blob straight to Gemini Flash for accurate Malayalam/English/Manglish understanding
  const sendAudioBlobToGemini = async (blob: Blob, mimeType: string) => {
    if (blob.size < 400) {
      setVoiceStatusNote("Recording was too short — hold or speak a little longer.");
      return;
    }

    setVoiceStatusNote(null);
    setIsAnalyzingAudio(true);

    try {
      const audioBase64 = await blobToBase64(blob);
      const liveSnapshot = getSnapshot();
      const response = await fetch("/api/assistant/audio", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          audioBase64,
          mimeType: mimeType || blob.type || "audio/webm",
          history: buildHistoryPayload(),
          preferredLanguage: voiceLang,
          activeWorkspace: activeTabKey,
          systemHealthSnapshot: liveSnapshot,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();
      const heardText = (data.transcript || "").trim();

      // Always display what Gemini understood ("You said: ...") before answering
      if (heardText) {
        setMessages((prev) => [
          ...prev,
          {
            id: `user-voice-${Date.now()}`,
            sender: "user",
            text: heardText,
            isVoiceTranscript: true,
            detectedLanguage: data.detectedLanguage,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `user-voice-empty-${Date.now()}`,
            sender: "user",
            text: "(Voice message — unclear audio)",
            isVoiceTranscript: true,
            timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          },
        ]);
      }

      const voiceIsMultiDomain =
        Boolean(heardText) &&
        (/\b(and|then|that product|same|previous)\b/i.test(heardText) ||
          /home|villa|market|stock|share|app|game|health|audit|diagnostic/i.test(heardText));
      const voiceAutoIntent =
        heardText && !voiceIsMultiDomain ? detectAutonomousPipelineIntent(heardText) : null;
      if (voiceAutoIntent) {
        await launchAutonomousPipeline(voiceAutoIntent, heardText, "voice", true);
        return;
      }
      if (heardText && shouldUseDynamicAgentBrain(heardText)) {
        await launchDynamicAgent(heardText, "voice", true);
        return;
      }

      applyAssistantResponse(data, "voice");
    } catch {
      setVoiceStatusNote("Could not analyze audio — please try again or type your message.");
    } finally {
      setIsAnalyzingAudio(false);
    }
  };

  // Fallback browser STT only if MediaRecorder is unavailable
  const startBrowserSpeechFallback = () => {
    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      onOpenVoice();
      return;
    }
    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = voiceLang === "ml-IN" ? "ml-IN" : "en-IN";
      recognition.onstart = () => setIsListening(true);
      recognition.onresult = (event: any) => {
        const text = event.results?.[0]?.[0]?.transcript?.trim();
        if (text) void handleDispatch(text, "voice");
      };
      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => setIsListening(false);
      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      setIsListening(false);
      onOpenVoice();
    }
  };

  const stopRecording = (cancel = false) => {
    cancelRecordingRef.current = cancel;
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
    } else if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {}
      setIsListening(false);
    }
    stopMediaResources();
    setIsListening(false);
  };

  // Start direct microphone recording with live waveform visualization
  const startRecording = async () => {
    if (typeof window === "undefined") return;
    if (isProcessingLocal || isAnalyzingAudio) return;

    // Stop neural TTS so mic doesn't record Jarvis speaking
    jarvisNeuralVoice.stop();

    if (
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === "undefined"
    ) {
      startBrowserSpeechFallback();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      // Setup live waveform analyser
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        analyser.smoothingTimeConstant = 0.72;
        analyserRef.current = analyser;
        const src = ctx.createMediaStreamSource(stream);
        src.connect(analyser);

        const freqData = new Uint8Array(analyser.frequencyBinCount);
        const animateWave = () => {
          if (!analyserRef.current) return;
          analyserRef.current.getByteFrequencyData(freqData);
          const nextBars: number[] = [];
          for (let i = 0; i < WAVE_BAR_COUNT; i++) {
            const binIdx = Math.min(
              freqData.length - 1,
              Math.floor((i / WAVE_BAR_COUNT) * Math.min(freqData.length, 24))
            );
            const val = freqData[binIdx] || 0;
            const pct = Math.max(14, Math.min(100, Math.round((val / 190) * 100)));
            nextBars.push(pct);
          }
          setWaveBars(nextBars);
          waveAnimRef.current = requestAnimationFrame(animateWave);
        };
        animateWave();
      }

      const mimeType = getSupportedAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);

      audioChunksRef.current = [];
      cancelRecordingRef.current = false;

      recorder.ondataavailable = (event: BlobEvent) => {
        if (event.data && event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      recorder.onstop = () => {
        const wasCancelled = cancelRecordingRef.current;
        const resolvedMime = recorder.mimeType || mimeType || "audio/webm";
        const recordedBlob = new Blob(audioChunksRef.current, { type: resolvedMime });
        audioChunksRef.current = [];
        stopMediaResources();
        setIsListening(false);

        if (!wasCancelled) {
          void sendAudioBlobToGemini(recordedBlob, resolvedMime);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start(150);
      setIsListening(true);
      setRecordSeconds(0);
      setVoiceStatusNote(null);

      recordTimerRef.current = setInterval(() => {
        setRecordSeconds((prev) => {
          const next = prev + 1;
          if (next >= MAX_RECORD_SECONDS) {
            stopRecording(false);
          }
          return next;
        });
      }, 1000);
    } catch (err: any) {
      stopMediaResources();
      setIsListening(false);
      if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
        setVoiceStatusNote("Microphone access denied. Please allow mic permissions and try again.");
      } else {
        setVoiceStatusNote("Could not start microphone — switching to browser speech fallback.");
        startBrowserSpeechFallback();
      }
    }
  };

  const toggleSpeech = () => {
    if (isListening) {
      stopRecording(false);
    } else {
      void startRecording();
    }
  };

  const handleCopyText = (messageId: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedMessageId(messageId);
      setTimeout(() => setCopiedMessageId(null), 1800);
    });
  };

  const approveCodePatch = async (
    messageId: string,
    proposal: { proposalId: string; moduleKey: string }
  ) => {
    if (
      codePatchStatuses[messageId] === "Applying and verifying..." ||
      codePatchStatuses[messageId]?.startsWith("Verified successfully.")
    ) return;
    setCodePatchStatuses((statuses) => ({ ...statuses, [messageId]: "Applying and verifying..." }));
    try {
      const consentResponse = await fetch("/api/audit/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          app_id: proposal.moduleKey,
          capability: "system.file_modify",
          decision: "approved",
          user: "ui-operator",
        }),
      });
      const consent = await consentResponse.json();
      if (!consentResponse.ok || typeof consent.capabilityToken !== "string") {
        throw new Error(consent.error || "Could not obtain an approval token.");
      }

      const patchResponse = await fetch("/api/system/apply-patch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          proposalId: proposal.proposalId,
          consentToken: consent.capabilityToken,
        }),
      });
      const result = await patchResponse.json();
      if (!patchResponse.ok || !result.success) {
        const status = result.status === "REVERTED" ? "Patch failed verification and was reverted." : "";
        const verificationOutput =
          typeof result.verification?.output === "string" ? result.verification.output.trim().slice(-2500) : "";
        throw new Error([status || result.error || "Patch application failed.", verificationOutput].filter(Boolean).join("\n"));
      }

      setCodePatchStatuses((statuses) => ({
        ...statuses,
        [messageId]: `Verified successfully. Backup: ${result.backupPath}`,
      }));
      onReloadModule?.(proposal.moduleKey);
    } catch (error: any) {
      setCodePatchStatuses((statuses) => ({
        ...statuses,
        [messageId]: error?.message || "Patch application failed.",
      }));
    }
  };

  const clearChat = () => {
    jarvisNeuralVoice.stop();
    setVoiceStatusNote(null);
    setMessages([
      {
        id: `init-${Date.now()}`,
        sender: "ai",
        text: `Conversation cleared. Tap the orb or type in English, മലയാളം, or Manglish whenever you're ready.`,
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        source: "EMPIRE_JARVIS_CORE",
        model: "gemini-helium",
      },
    ]);
  };

  const getModuleIcon = (mod?: string) => {
    switch (mod) {
      case "app_builder":
        return <Code2 className="w-4 h-4 text-[#818CF8]" />;
      case "design_helper":
        return <Palette className="w-4 h-4 text-[#818CF8]" />;
      case "trading_assistant":
        return <TrendingUp className="w-4 h-4 text-emerald-400" />;
      case "video_tools":
      case "video_studio":
        return <Film className="w-4 h-4 text-sky-400" />;
      case "game_engine":
        return <Gamepad2 className="w-4 h-4 text-amber-400" />;
      case "second_brain":
        return <Hexagon className="w-4 h-4 text-purple-400" />;
      case "mobile_simulator":
        return <Smartphone className="w-4 h-4 text-sky-400" />;
      case "arch_studio_3d":
        return <Box className="w-4 h-4 text-purple-400" />;
      case "project_agent":
        return <Kanban className="w-4 h-4 text-emerald-400" />;
      case "netsec":
        return <Wifi className="w-4 h-4 text-rose-400" />;
      case "diagnostics":
      case "system_diagnostics":
        return <Activity className="w-4 h-4 text-emerald-400" />;
      default:
        return <Cpu className="w-4 h-4 text-[#818CF8]" />;
    }
  };

  const quickPrompts = [
    { label: "App Builder", text: "Open App Builder" },
    { label: "3D Arch Studio", text: "Open 3D Arch Studio" },
    { label: "Malayalam Video Studio", text: "Open AI Video Studio" },
    { label: "System Diagnostics", text: "Run system diagnostics" },
  ];

  const langOptions: { id: VoiceLangMode; label: string; title: string }[] = [
    { id: "auto", label: "Auto", title: "Auto-detect English, Malayalam, or Manglish" },
    { id: "ml-IN", label: "ml-IN", title: "Prioritize Malayalam & Manglish understanding & TTS" },
    { id: "en-IN", label: "en-IN", title: "Prioritize Indian English & Manglish understanding & TTS" },
  ];

  const [showAutoRepairHud, setShowAutoRepairHud] = useState(false);

  return (
    <div className="flex flex-col min-h-[calc(100vh-8.5rem)] max-w-4xl mx-auto w-full space-y-3">
      {/* Sticky Top Autonomous Quick Chips — immediately visible on mobile without scrolling */}
      <div className="sticky top-0 z-20 -mx-1 px-1 pt-1 pb-2 bg-gradient-to-b from-[#040c1c] via-[#040c1c]/95 to-transparent">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar flex-nowrap [-webkit-overflow-scrolling:touch]">
          {AUTONOMOUS_QUICK_CHIPS.map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => void handleDispatch(chip.command)}
              disabled={isProcessingLocal || isAnalyzingAudio}
              className="shrink-0 min-h-[40px] px-3.5 py-2 jarvis-hud-chamfer-sm bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-blue-600/25 hover:from-cyan-500/35 hover:to-blue-600/35 border border-[#00F0FF]/70 text-[11.5px] font-bold text-white shadow-[0_0_16px_rgba(0,240,255,0.2)] transition-all whitespace-nowrap disabled:opacity-50 cursor-pointer touch-manipulation active:scale-[0.97]"
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {/* Compact Single Control Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center p-0.5 jarvis-hud-chamfer-sm bg-[#041022]/90 border border-cyan-500/35">
            <button
              type="button"
              onClick={() => setChatMode("quick_assistant")}
              className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                chatMode === "quick_assistant"
                  ? "bg-cyan-500/25 text-[#00F0FF] border border-cyan-400/50"
                  : "text-cyan-200/70 hover:text-cyan-50"
              }`}
            >
              Jarvis
            </button>
            <button
              type="button"
              onClick={() => setChatMode("master_orchestrator")}
              className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                chatMode === "master_orchestrator"
                  ? "bg-cyan-500/25 text-[#00F0FF] border border-cyan-400/50"
                  : "text-cyan-200/70 hover:text-cyan-50"
              }`}
            >
              Step Planner
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowAutoRepairHud((prev) => !prev)}
            className={`px-3 py-1.5 jarvis-hud-chamfer-sm border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              showAutoRepairHud
                ? "bg-cyan-500/25 border-[#00F0FF]/60 text-[#00F0FF]"
                : "bg-[#041022]/90 border-cyan-500/35 text-cyan-200 hover:text-white"
            }`}
          >
            <Activity className="w-3.5 h-3.5 text-[#00F0FF]" />
            <span>Diagnostics &amp; Auto-Repair</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {/* Language Hint Switcher: Auto / ml-IN / en-IN */}
          <div
            className="inline-flex items-center p-0.5 jarvis-hud-chamfer-sm bg-[#041022]/90 border border-cyan-500/35"
            role="group"
            aria-label="Voice language preference"
          >
            <Globe className="w-3.5 h-3.5 text-cyan-400 ml-2 mr-1 shrink-0" />
            {langOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                title={opt.title}
                onClick={() => setVoiceLang(opt.id)}
                className={`px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                  voiceLang === opt.id
                    ? "bg-cyan-500/25 text-[#00F0FF]"
                    : "text-cyan-200/70 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Neural Voice Selector */}
          <label className="sr-only" htmlFor="jarvis-neural-voice-select">
            Jarvis Neural Voice
          </label>
          <select
            id="jarvis-neural-voice-select"
            value={voiceState.voice}
            onChange={(e) => handleSelectVoice(e.target.value as JarvisVoiceId)}
            title="Select Jarvis neural voice (Gemini Native Audio)"
            className="h-8 px-2.5 jarvis-hud-chamfer-sm bg-[#041022]/90 border border-cyan-500/35 hover:border-[#00F0FF]/60 text-[11px] font-medium text-cyan-100 outline-none cursor-pointer transition-colors"
          >
            {JARVIS_VOICE_OPTIONS.map((opt) => (
              <option key={opt.id} value={opt.id} className="bg-[#041022] text-cyan-100">
                {opt.label}
              </option>
            ))}
          </select>

          {/* Voice Output Mute / Unmute */}
          <button
            type="button"
            onClick={handleToggleVoiceReply}
            className={`h-8 px-2.5 jarvis-hud-chamfer-sm border text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
              voiceReplyEnabled
                ? "bg-[#041022]/90 border-[#00F0FF]/45 text-cyan-100 hover:bg-cyan-500/15"
                : "bg-[#041022]/90 border-cyan-500/25 text-slate-400 hover:text-white"
            }`}
            title={voiceReplyEnabled ? "Mute automatic neural voice reply" : "Unmute automatic neural voice reply"}
          >
            {voiceReplyEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-[#00F0FF]" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-500" />
            )}
            <span className="hidden sm:inline">{voiceReplyEnabled ? "Voice On" : "Muted"}</span>
          </button>

          {/* Clear Chat */}
          <button
            type="button"
            onClick={clearChat}
            className="h-8 w-8 jarvis-hud-chamfer-sm bg-[#041022]/90 hover:bg-cyan-500/15 border border-cyan-500/35 text-cyan-300 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title="Clear conversation"
            aria-label="Clear conversation"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showAutoRepairHud && <JarvisAutoRepairHud />}

      {/* Unified Reactive Arc Reactor Core */}
      <div className="w-full shrink-0">
        <MainAiParticleFace
          variant="jarvis"
          workMode={jarvisState}
          autoSyncWorkMode={true}
          height={216}
          statusLabel={jarvisStatusLabel}
          onCoreClick={toggleSpeech}
        />
      </div>

      {chatMode === "master_orchestrator" ? (
        <div className="mt-4 jarvis-hud-chamfer-sm border border-cyan-500/35 bg-[#041022]/85 p-4 sm:p-5">
          <MasterBrainConsole
            currentPlan={currentPlan}
            isProcessing={isAiProcessing}
            onPlanGenerated={onPlanGenerated}
            onStepExecute={onStepExecute}
            onRequestConsent={onRequestConsent}
          />
        </div>
      ) : (
        /* Seamless Conversation Stream & Composer flowing right below the Arc Reactor core */
        <div className="flex-1 flex flex-col min-h-0 pt-3">
          {/* Messages */}
          <div className="flex-1 space-y-4 pb-5 px-1 sm:px-2">
            {messages.map((m) => {
              const isUser = m.sender === "user";
              const isSpeaking = speakingMessageId === m.id;
              const isCopied = copiedMessageId === m.id;
              const codeRepairProposal = m.dispatchedTo?.data?.codeRepairProposal;

              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`max-w-[92%] sm:max-w-[82%] jarvis-hud-chamfer-sm px-4 py-3 text-sm leading-relaxed ${
                      isUser
                        ? "bg-gradient-to-r from-blue-600/45 to-cyan-500/35 border border-[#00F0FF]/55 text-cyan-50 shadow-[0_0_16px_rgba(0,240,255,0.16)]"
                        : "bg-[#041022]/88 border border-cyan-500/35 text-cyan-50 shadow-[inset_0_0_16px_rgba(0,240,255,0.05)]"
                    }`}
                  >
                    {isUser ? (
                      <div className="space-y-0.5">
                        {m.isVoiceTranscript && (
                          <div className="flex items-center gap-1.5 text-[11px] font-medium text-indigo-100/90">
                            <Mic className="w-3 h-3 shrink-0" />
                            <span>You said:</span>
                          </div>
                        )}
                        <p className="whitespace-pre-wrap">{m.text}</p>
                      </div>
                    ) : (
                      <div className="space-y-2 text-slate-200">
                        <Markdown
                          components={{
                            p: ({ children }) => (
                              <p className="mb-2 last:mb-0 leading-relaxed">{children}</p>
                            ),
                            h1: ({ children }) => (
                              <h1 className="text-base font-semibold text-white mt-3 mb-1">
                                {children}
                              </h1>
                            ),
                            h2: ({ children }) => (
                              <h2 className="text-sm font-semibold text-white mt-2.5 mb-1">
                                {children}
                              </h2>
                            ),
                            h3: ({ children }) => (
                              <h3 className="text-xs font-semibold text-indigo-300 mt-2 mb-1">
                                {children}
                              </h3>
                            ),
                            ul: ({ children }) => (
                              <ul className="list-disc pl-4 space-y-1 mb-2 text-slate-300">
                                {children}
                              </ul>
                            ),
                            ol: ({ children }) => (
                              <ol className="list-decimal pl-4 space-y-1 mb-2 text-slate-300">
                                {children}
                              </ol>
                            ),
                            li: ({ children }) => <li className="leading-relaxed">{children}</li>,
                            strong: ({ children }) => (
                              <strong className="font-semibold text-white">{children}</strong>
                            ),
                            blockquote: ({ children }) => (
                              <blockquote className="border-l-2 border-[#6366F1] pl-3 my-2 text-slate-400 italic">
                                {children}
                              </blockquote>
                            ),
                            code: ({ inline, children }: any) => {
                              if (inline) {
                                return (
                                  <code className="px-1.5 py-0.5 rounded bg-[#0F172A] text-indigo-300 font-mono text-xs border border-[#334155]">
                                    {children}
                                  </code>
                                );
                              }
                              return (
                                <div className="my-2.5 rounded-lg overflow-hidden border border-[#334155] bg-[#0F172A]">
                                  <div className="flex items-center justify-between px-3 py-1.5 border-b border-[#334155] text-[11px] font-mono text-slate-400">
                                    <span className="flex items-center gap-1.5">
                                      <Terminal className="w-3 h-3 text-[#818CF8]" />
                                      Code
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => navigator.clipboard.writeText(String(children))}
                                      className="hover:text-white transition-colors cursor-pointer"
                                    >
                                      Copy
                                    </button>
                                  </div>
                                  <pre className="p-3 text-xs font-mono text-slate-200 overflow-x-auto leading-relaxed">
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

                    {/* Live Autonomous Multi-Studio Progress & Playable Output Card */}
                    {!isUser && m.orchestratorRunId && orchestratorRuns[m.orchestratorRunId] && (
                      <AutonomousWorkflowCard
                        run={orchestratorRuns[m.orchestratorRunId]}
                        onOpenStudio={(target) => onNavigateToModule?.(target)}
                      />
                    )}

                    {/* Collapsible Jarvis Dynamic Agentic Plan & Chained Execution Card */}
                    {!isUser && m.agentRunId && agentRuns[m.agentRunId] && (
                      <JarvisDynamicPlanCard
                        run={agentRuns[m.agentRunId]}
                        onRetryStep={handleRetryAgentStep}
                        onOpenStudio={(target) => onNavigateToModule?.(target)}
                      />
                    )}

                    {/* Clean Action Card when Jarvis triggers an Empire OS command */}
                    {!isUser && m.dispatchedTo && (
                      <div className="mt-3 p-3 rounded-xl bg-[#0F172A] border border-[#334155] text-xs space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            {getModuleIcon(m.dispatchedTo.module)}
                            <span className="font-medium text-white truncate">
                              {m.dispatchedTo.moduleName}
                            </span>
                          </div>
                          {codeRepairProposal ? (
                            <span className="text-[11px] text-amber-300 shrink-0">Approval required</span>
                          ) : (
                            <span className="text-[11px] text-emerald-400 flex items-center gap-1 shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              {m.dispatchedTo.action && m.dispatchedTo.action !== "open" && m.dispatchedTo.action !== "navigate"
                                ? `Action: ${m.dispatchedTo.action}`
                                : "Opened"}
                            </span>
                          )}
                        </div>

                        {m.dispatchedTo.summary && (
                          <p className="text-xs text-slate-400 leading-relaxed">
                            {m.dispatchedTo.summary}
                          </p>
                        )}

                        {codeRepairProposal && (
                          <div className="space-y-2 rounded-lg border border-amber-400/40 bg-amber-950/20 p-3">
                            <p className="text-xs font-semibold text-amber-200">
                              Proposed file: <code className="font-mono">{codeRepairProposal.path}</code>
                            </p>
                            <p className="text-xs text-slate-300">
                              {codeRepairProposal.summary} The original file will be backed up; a failed TypeScript check restores it.
                            </p>
                            <details className="text-xs text-slate-300">
                              <summary className="cursor-pointer text-cyan-200">Review proposed code change</summary>
                              {Array.isArray(codeRepairProposal.patches) && codeRepairProposal.patches.map(
                                (patch: { find: string; replace: string }, index: number) => (
                                  <div key={`${m.id}-patch-${index}`} className="mt-2 grid gap-2">
                                    <pre className="max-h-40 overflow-auto rounded bg-black/40 p-2 text-rose-200">
                                      {patch.find}
                                    </pre>
                                    <pre className="max-h-40 overflow-auto rounded bg-black/40 p-2 text-emerald-200">
                                      {patch.replace}
                                    </pre>
                                  </div>
                                )
                              )}
                            </details>
                            <button
                              type="button"
                              disabled={
                                codePatchStatuses[m.id] === "Applying and verifying..." ||
                                codePatchStatuses[m.id]?.startsWith("Verified successfully.")
                              }
                              onClick={() => void approveCodePatch(m.id, codeRepairProposal)}
                              className="rounded-lg border border-amber-300/60 bg-amber-500/20 px-3 py-2 font-semibold text-amber-100 hover:bg-amber-500/35 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              {codePatchStatuses[m.id] === "Applying and verifying..."
                                ? "Applying and verifying..."
                                : "Approve Code Patch"}
                            </button>
                            {codePatchStatuses[m.id] && (
                              <p role="status" className="text-xs text-cyan-100">
                                {codePatchStatuses[m.id]}
                              </p>
                            )}
                          </div>
                        )}

                        {m.dispatchedTo.data?.job?.videoUrl && (
                          <div className="space-y-2 pt-1">
                            <video
                              controls
                              autoPlay
                              muted
                              loop
                              playsInline
                              poster={m.dispatchedTo.data.job.previewThumbnailUrl}
                              src={m.dispatchedTo.data.job.videoUrl}
                              className="w-full max-h-72 rounded-lg border border-[#334155] bg-black"
                            />
                            <a
                              href={m.dispatchedTo.data.job.videoUrl}
                              download={m.dispatchedTo.data.job.outputFileName || "empire-video.mp4"}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#6366F1] hover:bg-[#5558E6] text-white text-xs font-medium"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Download MP4</span>
                            </a>
                          </div>
                        )}

                        {m.dispatchedTo.module && !codeRepairProposal && (
                          <button
                            type="button"
                            onClick={() => onNavigateToModule?.(m.dispatchedTo!.module)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#1E293B] hover:bg-slate-700/80 border border-[#334155] text-xs font-medium text-slate-200 transition-colors cursor-pointer"
                          >
                            <span>Go to {m.dispatchedTo.moduleName}</span>
                            <ArrowRight className="w-3.5 h-3.5 text-[#818CF8]" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Subtle Per-Message Footer */}
                  <div className="flex items-center gap-2 px-1.5 pt-1 text-[11px] text-slate-500">
                    <span>{m.timestamp}</span>
                    {!isUser && (
                      <>
                        <button
                          type="button"
                          onClick={() => speakText(m.id, m.text)}
                          className={`p-1 rounded hover:bg-[#1E293B] transition-colors cursor-pointer ${
                            isSpeaking ? "text-sky-400" : "text-slate-500 hover:text-slate-200"
                          }`}
                          title={isSpeaking ? "Stop speaking" : "Read aloud"}
                          aria-label={isSpeaking ? "Stop speaking" : "Read aloud"}
                        >
                          {isSpeaking ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopyText(m.id, m.text)}
                          className="p-1 rounded hover:bg-[#1E293B] text-slate-500 hover:text-slate-200 transition-colors cursor-pointer"
                          title="Copy reply"
                          aria-label="Copy reply"
                        >
                          {isCopied ? (
                            <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}

            {(isProcessingLocal || isAnalyzingAudio) && (
              <div className="flex items-center gap-2.5 px-4 py-2.5 rounded-2xl rounded-bl-sm bg-[#1E293B] border border-[#334155] text-sm text-slate-300 w-fit">
                <Loader2 className="w-4 h-4 animate-spin text-[#818CF8]" />
                <span>
                  {isAnalyzingAudio
                    ? "Listening & understanding your voice..."
                    : "Thinking..."}
                </span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Sticky Composer at bottom of Jarvis workspace */}
          <div className="sticky bottom-0 pt-3 pb-1 bg-gradient-to-t from-[#061224] via-[#061224]/95 to-transparent space-y-2.5">
            {/* Navigation Quick Prompts */}
            {!isListening && (
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 flex-nowrap [-webkit-overflow-scrolling:touch]">
                <Sparkles className="w-3.5 h-3.5 text-[#00F0FF] shrink-0" />
                {quickPrompts.map((qp) => (
                  <button
                    key={qp.label}
                    type="button"
                    onClick={() => void handleDispatch(qp.text)}
                    disabled={isProcessingLocal || isAnalyzingAudio}
                    className="shrink-0 px-3 py-1 jarvis-hud-chamfer-sm bg-[#041022]/90 hover:bg-cyan-500/20 border border-cyan-500/35 text-xs font-medium text-cyan-100 hover:text-white transition-colors whitespace-nowrap disabled:opacity-50 cursor-pointer touch-manipulation"
                  >
                    {qp.label}
                  </button>
                ))}
              </div>
            )}

            {/* Status / Mic Error Note */}
            {voiceStatusNote && !isListening && (
              <div className="px-3 py-1.5 jarvis-hud-chamfer-sm bg-[#041022]/90 border border-amber-400/45 text-xs text-amber-200 flex items-center justify-between gap-2">
                <span>{voiceStatusNote}</span>
                <button
                  type="button"
                  onClick={() => setVoiceStatusNote(null)}
                  className="text-slate-400 hover:text-white cursor-pointer"
                  aria-label="Dismiss note"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Live Recording Waveform Bar OR Standard Input Form */}
            {isListening ? (
              <div className="flex items-center gap-3 p-2.5 jarvis-hud-chamfer-sm bg-[#041022]/95 border border-[#00F0FF]/60 shadow-[0_0_14px_rgba(0,240,255,0.2)]">
                <div className="flex items-center gap-2 shrink-0">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
                  <span className="text-xs font-mono-tech font-medium text-[#00F0FF] tabular-nums">
                    {formatDuration(recordSeconds)}
                  </span>
                </div>

                {/* Real-time Microphone Waveform Visualizer */}
                <div
                  className="flex-1 flex items-center justify-center gap-[3px] h-8 overflow-hidden"
                  aria-label="Live microphone waveform"
                >
                  {waveBars.map((pct, idx) => (
                    <span
                      key={idx}
                      className="w-[3px] rounded-full bg-[#00F0FF] transition-[height] duration-75"
                      style={{ height: `${Math.max(4, Math.round((pct / 100) * 28))}px` }}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => stopRecording(true)}
                    className="h-9 px-2.5 jarvis-hud-chamfer-sm bg-[#020617] hover:bg-slate-900 border border-cyan-500/35 text-xs font-medium text-cyan-200 hover:text-white flex items-center gap-1 cursor-pointer"
                    title="Cancel recording"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Cancel</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => stopRecording(false)}
                    className="h-9 px-3 jarvis-hud-chamfer-sm bg-cyan-500/25 hover:bg-cyan-500/40 border border-[#00F0FF] text-cyan-50 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    title="Stop recording and send to Gemini Flash"
                  >
                    <Square className="w-3 h-3 fill-current" />
                    <span>Send Voice</span>
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleDispatch();
                }}
                className="flex items-center gap-2 p-2 jarvis-hud-chamfer-sm bg-[#041022]/90 border border-cyan-500/40 focus-within:border-[#00F0FF] focus-within:shadow-[0_0_14px_rgba(0,240,255,0.22)] transition-all"
              >
                <input
                  type="text"
                  value={inputVal}
                  onChange={(e) => setInputVal(e.target.value)}
                  placeholder="Ask JARVIS in English, മലയാളം, or Manglish — or tap reactor..."
                  disabled={isProcessingLocal || isAnalyzingAudio}
                  className="flex-1 min-w-0 bg-transparent px-2.5 py-1.5 text-sm text-cyan-50 placeholder-cyan-300/45 outline-none disabled:opacity-50"
                />

                <button
                  type="button"
                  onClick={toggleSpeech}
                  disabled={isProcessingLocal || isAnalyzingAudio}
                  className="h-9 w-9 jarvis-hud-chamfer-sm bg-[#020617] hover:bg-cyan-500/20 text-cyan-300 hover:text-[#00F0FF] border border-cyan-500/40 flex items-center justify-center transition-colors disabled:opacity-40 cursor-pointer shrink-0"
                  title="Record voice directly for Gemini Flash (Malayalam, English & Manglish)"
                  aria-label="Start voice recording"
                >
                  <Mic className="w-4 h-4" />
                </button>

                <button
                  type="submit"
                  disabled={!inputVal.trim() || isProcessingLocal || isAnalyzingAudio}
                  className="h-9 px-3.5 jarvis-hud-chamfer-sm bg-cyan-500/25 hover:bg-cyan-500/40 border border-[#00F0FF]/70 disabled:opacity-40 text-cyan-50 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  title="Send message"
                  aria-label="Send message"
                >
                  {isProcessingLocal || isAnalyzingAudio ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4 text-[#00F0FF]" />
                  )}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
