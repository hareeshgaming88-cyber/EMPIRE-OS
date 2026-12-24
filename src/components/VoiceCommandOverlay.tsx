// File: src/components/VoiceCommandOverlay.tsx
import React, { useState, useEffect, useRef } from "react";
import { 
  Mic, 
  MicOff, 
  Radio, 
  Volume2, 
  VolumeX, 
  X, 
  Sparkles, 
  BrainCircuit, 
  CheckCircle2, 
  AlertTriangle, 
  ArrowRight,
  RefreshCw,
  Zap,
  Terminal
} from "lucide-react";
import { QICInteractionResponse } from "../../core/qic";
import { MainAiParticleFace, AiFaceState } from "./MainAiParticleFace";
import { jarvisNeuralVoice } from "../services/jarvisNeuralVoice";

interface VoiceCommandOverlayProps {
  isOpen: boolean;
  onClose: () => void;
  activeWorkspace: string;
  onNavigateToWorkspace?: (workspace: string) => void;
  onRequestConsent?: (consent: any, appName: string, onApprove: () => void) => void;
  onCommandComplete?: (response: QICInteractionResponse) => void;
}

export type VoiceState = 
  | "IDLE"
  | "LISTENING"
  | "PROCESSING"
  | "SPEAKING"
  | "SUCCESS"
  | "UNSUPPORTED"
  | "PERMISSION_DENIED"
  | "ERROR";

export const VoiceCommandOverlay: React.FC<VoiceCommandOverlayProps> = ({
  isOpen,
  onClose,
  activeWorkspace,
  onNavigateToWorkspace,
  onRequestConsent,
  onCommandComplete,
}) => {
  const [voiceState, setVoiceState] = useState<VoiceState>("IDLE");
  const [transcript, setTranscript] = useState("");
  const [interimTranscript, setInterimTranscript] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [lastResponse, setLastResponse] = useState<QICInteractionResponse | null>(null);
  const [speechMuted, setSpeechMuted] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);

  const recognitionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const vadSilenceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const latestSpeechBufferRef = useRef<string>("");
  const hasDispatchedCurrentUtteranceRef = useRef<boolean>(false);

  // Check Web Speech Recognition support
  const isSpeechSupported = typeof window !== "undefined" && ("SpeechRecognition" in window || "webkitSpeechRecognition" in window);

  // Audio level visualizer loop
  const startAudioMeter = (stream: MediaStream) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioContextRef.current = audioCtx;
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 64;
      analyserRef.current = analyser;
      const source = audioCtx.createMediaStreamSource(stream);
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      const updateMeter = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(dataArray);
        let sum = 0;
        for (let i = 0; i < dataArray.length; i++) {
          sum += dataArray[i];
        }
        const avg = sum / dataArray.length;
        setAudioLevel(Math.min(100, Math.round((avg / 128) * 100)));
        animFrameRef.current = requestAnimationFrame(updateMeter);
      };
      updateMeter();
    } catch (e) {
      // Ignore visualizer error
    }
  };

  const stopAudioMeter = () => {
    if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      audioContextRef.current.close().catch(() => {});
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    setAudioLevel(0);
  };

  // Start Speech Recognition
  const startListening = async () => {
    if (!isSpeechSupported) {
      setVoiceState("UNSUPPORTED");
      setErrorMessage("Web Speech API is not supported in this browser. Please use Chrome, Edge, or Safari, or use text console commands.");
      return;
    }

    setTranscript("");
    setInterimTranscript("");
    setErrorMessage("");
    setLastResponse(null);

    // Request real microphone stream for audio visualizer
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        micStreamRef.current = stream;
        startAudioMeter(stream);
      }
    } catch (micErr: any) {
      console.warn("[VoiceCommand] Mic stream permission error:", micErr);
      if (micErr.name === "NotAllowedError" || micErr.name === "PermissionDeniedError") {
        setVoiceState("PERMISSION_DENIED");
        setErrorMessage("Microphone access was denied. Please grant microphone permissions in browser settings.");
        return;
      }
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;

    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-IN";
    latestSpeechBufferRef.current = "";
    hasDispatchedCurrentUtteranceRef.current = false;

    // Fast-path immediate utterance commit when silence exceeds 400ms
    const triggerVadCommit = (candidateText: string) => {
      const clean = candidateText.trim();
      if (!clean || hasDispatchedCurrentUtteranceRef.current) return;
      hasDispatchedCurrentUtteranceRef.current = true;
      if (vadSilenceTimeoutRef.current) {
        clearTimeout(vadSilenceTimeoutRef.current);
        vadSilenceTimeoutRef.current = null;
      }
      if (recognitionRef.current) {
        try { recognitionRef.current.stop(); } catch (_) {}
      }
      setTranscript(clean);
      setInterimTranscript("");
      processVoiceTranscript(clean);
    };

    recognition.onstart = () => {
      setVoiceState("LISTENING");
      hasDispatchedCurrentUtteranceRef.current = false;
    };

    recognition.onresult = (event: any) => {
      let finalStr = "";
      let interimStr = "";

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const item = event.results[i];
        if (item.isFinal) {
          finalStr += item[0].transcript;
        } else {
          interimStr += item[0].transcript;
        }
      }

      const activeText = (finalStr || interimStr).trim();
      if (activeText) {
        latestSpeechBufferRef.current = activeText;
      }

      if (interimStr) setInterimTranscript(interimStr);

      if (finalStr) {
        // Immediate final result commit
        triggerVadCommit(finalStr);
      } else if (interimStr) {
        // Voice Activity Detection (VAD): If speech pauses for > 400ms, commit buffer immediately
        if (vadSilenceTimeoutRef.current) {
          clearTimeout(vadSilenceTimeoutRef.current);
        }
        vadSilenceTimeoutRef.current = setTimeout(() => {
          if (latestSpeechBufferRef.current && !hasDispatchedCurrentUtteranceRef.current) {
            triggerVadCommit(latestSpeechBufferRef.current);
          }
        }, 400);
      }
    };

    recognition.onerror = (event: any) => {
      if (vadSilenceTimeoutRef.current) clearTimeout(vadSilenceTimeoutRef.current);
      console.error("[VoiceCommand Error]", event.error);
      stopAudioMeter();
      if (event.error === "not-allowed") {
        setVoiceState("PERMISSION_DENIED");
        setErrorMessage("Microphone permission was denied by operator or browser sandbox.");
      } else if (event.error === "no-speech") {
        setVoiceState("IDLE");
      } else {
        setVoiceState("ERROR");
        setErrorMessage(`Voice recognition error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      if (vadSilenceTimeoutRef.current) clearTimeout(vadSilenceTimeoutRef.current);
      // If voice stopped with uncommitted speech buffer, flush it instantly
      if (latestSpeechBufferRef.current && !hasDispatchedCurrentUtteranceRef.current) {
        triggerVadCommit(latestSpeechBufferRef.current);
      }
      stopAudioMeter();
      if (voiceState === "LISTENING" && !hasDispatchedCurrentUtteranceRef.current) {
        setVoiceState("IDLE");
      }
    };

    try {
      recognition.start();
    } catch (e: any) {
      stopAudioMeter();
      setVoiceState("ERROR");
      setErrorMessage(e.message || "Failed to initiate speech recognition.");
    }
  };

  const stopListening = () => {
    if (vadSilenceTimeoutRef.current) {
      clearTimeout(vadSilenceTimeoutRef.current);
      vadSilenceTimeoutRef.current = null;
    }
    if (recognitionRef.current) {
      recognitionRef.current.stop();
    }
    stopAudioMeter();
    if (voiceState === "LISTENING") {
      setVoiceState("IDLE");
    }
  };

  // Dispatch transcript through QIC Interaction Layer
  const processVoiceTranscript = async (text: string) => {
    if (!text.trim()) return;
    setVoiceState("PROCESSING");
    stopAudioMeter();

    try {
      const response = await fetch("/api/qic/voice-command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: text,
          activeWorkspace,
          operatorSessionId: `session-${Date.now().toString(36)}`,
        }),
      });

      if (!response.ok) {
        throw new Error(`Server returned HTTP ${response.status}`);
      }

      const qicResult: QICInteractionResponse = await response.json();
      setLastResponse(qicResult);
      setVoiceState("SUCCESS");

      // Notify parent
      onCommandComplete?.(qicResult);

      // Handle UI Action (e.g. "Open Game Engine")
      if (qicResult.uiAction && qicResult.uiAction.type === "NAVIGATE_WORKSPACE" && qicResult.uiAction.target) {
        onNavigateToWorkspace?.(qicResult.uiAction.target);
      }

      // Handle Confirmation requirement if tool requires consent
      if (qicResult.confirmationRequired && onRequestConsent) {
        onRequestConsent(
          {
            text: qicResult.confirmationRequired.warningMessage,
            scopes: [qicResult.confirmationRequired.requiredScope],
            risk_level: qicResult.confirmationRequired.riskLevel.toLowerCase() as any,
          },
          qicResult.toolTriggered || "System Tool",
          () => {
            // Re-run with consent
            fetch("/api/qic/voice-command", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                transcript: text,
                activeWorkspace,
                consentToken: "OPERATOR_AUTHORIZED",
              }),
            })
              .then((r) => r.json())
              .then((res) => {
                setLastResponse(res);
                onCommandComplete?.(res);
              })
              .catch(console.error);
          }
        );
      }

      // Vocalize response via Gemini Neural Voice if not muted
      if (!speechMuted && qicResult.spokenReplyText) {
        const msgId = `qic-${Date.now()}`;
        setVoiceState("SPEAKING");
        let started = false;
        let unsubscribe: () => void = () => {};
        unsubscribe = jarvisNeuralVoice.subscribe((snap) => {
          if (snap.activeMessageId === msgId && snap.phase !== "idle") {
            started = true;
          } else if (started && snap.phase === "idle") {
            unsubscribe();
            setVoiceState((curr) => (curr === "SPEAKING" ? "SUCCESS" : curr));
          } else if (started && snap.activeMessageId !== msgId) {
            unsubscribe();
          }
        });
        void jarvisNeuralVoice.speak({
          messageId: msgId,
          text: qicResult.spokenReplyText,
          language: "auto",
          force: true,
        });
      }
    } catch (err: any) {
      setVoiceState("ERROR");
      setErrorMessage(err.message || "Failed to process voice command through Quantix Brain V3.");
    }
  };

  // Start listening automatically on open
  useEffect(() => {
    if (isOpen) {
      startListening();
    } else {
      stopListening();
      jarvisNeuralVoice.stop();
    }
    return () => {
      stopAudioMeter();
      jarvisNeuralVoice.stop();
    };
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg cyber-card p-6 rounded-3xl border-2 border-cyan-500/50 shadow-[0_0_50px_rgba(0,229,255,0.25)] space-y-6">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2.5 rounded-2xl ${
              voiceState === "LISTENING" 
                ? "bg-cyan-500 text-slate-950 shadow-[0_0_20px_rgba(0,229,255,0.7)] animate-pulse"
                : voiceState === "PROCESSING"
                ? "bg-purple-600 text-slate-100 shadow-[0_0_20px_rgba(168,85,247,0.7)]"
                : "bg-slate-900 border border-cyan-500/40 text-cyan-400"
            }`}>
              <Mic className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm sm:text-base font-bold text-slate-100 font-hud tracking-wide">
                  VOICE COMMAND INTERACTION
                </h3>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 border border-cyan-500/40 text-cyan-300">
                  QIC // QUANTIX BRAIN V3
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono">
                Real speech-to-text pipeline mediated by Kernel & Quantix Brain V3
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const nextMuted = !speechMuted;
                setSpeechMuted(nextMuted);
                if (nextMuted) jarvisNeuralVoice.stop();
              }}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-slate-400 hover:text-cyan-300 transition-all min-h-[38px] min-w-[38px] flex items-center justify-center"
              title={speechMuted ? "Unmute Voice Synthesis" : "Mute Voice Synthesis"}
            >
              {speechMuted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-emerald-400" />}
            </button>
            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-slate-400 hover:text-slate-100 transition-all min-h-[38px] min-w-[38px] flex items-center justify-center"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Central 12,000 Particle AI Face & Acoustic Display */}
        <div className="relative rounded-2xl overflow-hidden border border-cyan-500/30 shadow-inner">
          <MainAiParticleFace
            workMode={
              voiceState === "LISTENING" ? "listening" :
              voiceState === "PROCESSING" ? "thinking" :
              voiceState === "SPEAKING" ? "speaking" :
              "idle"
            }
            height={240}
            showControls={false}
          />
        </div>

        {/* Central Acoustic / Waveform Display */}
        <div className="flex flex-col items-center justify-center py-6 space-y-4">
          <div className="relative flex items-center justify-center">
            {/* Outer pulsating rings */}
            {voiceState === "LISTENING" && (
              <>
                <div 
                  className="absolute w-36 h-36 rounded-full border border-cyan-400/40 animate-ping duration-1000"
                  style={{ transform: `scale(${1 + audioLevel / 100})` }}
                />
                <div 
                  className="absolute w-28 h-28 rounded-full border border-cyan-500/60 transition-transform duration-75"
                  style={{ transform: `scale(${1 + audioLevel / 80})` }}
                />
              </>
            )}

            {/* Central Mic Orb */}
            <button
              onClick={() => {
                if (voiceState === "LISTENING") {
                  stopListening();
                } else {
                  startListening();
                }
              }}
              className={`relative z-10 w-20 h-20 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-lg ${
                voiceState === "LISTENING"
                  ? "bg-cyan-500 text-slate-950 shadow-[0_0_35px_rgba(0,229,255,0.8)] scale-105"
                  : voiceState === "PROCESSING"
                  ? "bg-purple-600 text-slate-100 shadow-[0_0_30px_rgba(168,85,247,0.7)] animate-pulse"
                  : voiceState === "SPEAKING"
                  ? "bg-emerald-500 text-slate-950 shadow-[0_0_30px_rgba(16,185,129,0.7)]"
                  : "bg-slate-900 border-2 border-cyan-500/50 text-cyan-400 hover:border-cyan-400"
              }`}
            >
              {voiceState === "PROCESSING" ? (
                <RefreshCw className="w-8 h-8 animate-spin" />
              ) : voiceState === "SPEAKING" ? (
                <Volume2 className="w-8 h-8 animate-bounce" />
              ) : voiceState === "LISTENING" ? (
                <Mic className="w-8 h-8 animate-pulse" />
              ) : (
                <MicOff className="w-8 h-8" />
              )}
            </button>
          </div>

          {/* Status Label */}
          <div className="text-center space-y-1">
            <span className="text-xs font-mono font-bold tracking-widest uppercase text-cyan-300">
              {voiceState === "LISTENING" && "LISTENING TO DIRECTIVE..."}
              {voiceState === "PROCESSING" && "ORCHESTRATING VIA QUANTIX BRAIN..."}
              {voiceState === "SPEAKING" && "SYNTHESIZING VOCAL RESPONSE..."}
              {voiceState === "SUCCESS" && "COMMAND DISPATCHED SUCCESSFULLY"}
              {voiceState === "IDLE" && "TAP MIC TO SPEAK DIRECTIVE"}
              {voiceState === "PERMISSION_DENIED" && "MICROPHONE PERMISSION REQUIRED"}
              {voiceState === "UNSUPPORTED" && "SPEECH API NOT SUPPORTED"}
              {voiceState === "ERROR" && "INTERACTION EXCEPTION"}
            </span>
            <p className="text-[11px] font-mono text-slate-400">
              {voiceState === "LISTENING" && "Speak clearly: e.g., 'Open Game Engine', 'Run system diagnostics'"}
              {voiceState === "IDLE" && "Click the microphone button to start voice recognition"}
              {voiceState === "PROCESSING" && "Evaluating intent and checking security boundaries"}
            </p>
          </div>
        </div>

        {/* Live Transcript Display */}
        <div className="p-4 rounded-2xl bg-slate-900/90 border border-slate-800 space-y-2">
          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
            <span className="flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-cyan-400" />
              VOICE TRANSCRIPT:
            </span>
            {voiceState === "LISTENING" && (
              <span className="text-cyan-400 animate-pulse font-bold">● REC ACTIVE</span>
            )}
          </div>

          <div className="min-h-[44px] flex items-center font-mono text-sm text-slate-200">
            {transcript || interimTranscript ? (
              <p>
                <span>{transcript}</span>
                <span className="text-cyan-400 italic font-semibold">{interimTranscript}</span>
              </p>
            ) : (
              <span className="text-slate-500 text-xs italic">
                {voiceState === "LISTENING" ? "Listening for speech..." : "No voice command captured yet."}
              </span>
            )}
          </div>
        </div>

        {/* Response Outcome Box */}
        {lastResponse && (
          <div className="p-4 rounded-2xl bg-cyan-950/40 border border-cyan-500/30 space-y-3 animate-in fade-in">
            <div className="flex items-center justify-between text-xs font-mono">
              <span className="text-cyan-300 font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                INTENT: {lastResponse.detectedIntent}
              </span>
              <span className="text-slate-400 text-[10px]">
                {lastResponse.latencyMs}ms • {lastResponse.toolTriggered || "COGNITIVE"}
              </span>
            </div>

            <p className="text-xs font-mono text-slate-200 leading-relaxed">
              {lastResponse.reply}
            </p>

            {lastResponse.uiAction && lastResponse.uiAction.type !== "NONE" && (
              <div className="flex items-center gap-2 pt-1">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
                  ACTION: {lastResponse.uiAction.type} ({lastResponse.uiAction.target})
                </span>
                {lastResponse.uiAction.target && (
                  <button
                    onClick={() => {
                      onNavigateToWorkspace?.(lastResponse.uiAction!.target!);
                      onClose();
                    }}
                    className="px-3 py-1 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-[11px] font-hud font-bold transition-all flex items-center gap-1 shadow-[0_0_10px_rgba(0,229,255,0.3)]"
                  >
                    <span>GO TO {lastResponse.uiAction.target.toUpperCase()}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Error / Explicit Sandbox Handling */}
        {errorMessage && (
          <div className="p-3.5 rounded-2xl bg-rose-950/50 border border-rose-500/40 flex items-start gap-2.5 text-xs font-mono text-rose-200">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <span className="font-bold">STATUS NOTICE:</span>
              <p>{errorMessage}</p>
            </div>
          </div>
        )}

        {/* Sample Voice Prompts */}
        <div className="space-y-2 border-t border-slate-900 pt-3">
          <span className="text-[10px] font-mono text-slate-400">
            NATURAL LANGUAGE EXAMPLES (CLICK TO SIMULATE VOICE INPUT):
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              "Open Game Engine",
              "Open App Builder",
              "Open 3D Architecture Studio",
              "Create a project task",
              "Check runtime health",
              "Search knowledge for security",
              "Show active services",
            ].map((example, i) => (
              <button
                key={i}
                onClick={() => {
                  setTranscript(example);
                  processVoiceTranscript(example);
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-[11px] font-mono text-slate-300 hover:text-cyan-300 transition-all min-h-[30px]"
              >
                "{example}"
              </button>
            ))}
          </div>
        </div>

        {/* Footer actions */}
        <div className="flex items-center justify-between pt-2">
          <button
            onClick={startListening}
            disabled={voiceState === "LISTENING" || voiceState === "PROCESSING"}
            className="px-4 py-2 rounded-xl bg-slate-900 border border-cyan-500/40 hover:bg-cyan-950 text-cyan-300 text-xs font-hud font-bold transition-all disabled:opacity-50 flex items-center gap-1.5 min-h-[40px]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${voiceState === "LISTENING" ? "animate-spin" : ""}`} />
            <span>RESTART LISTENING</span>
          </button>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono transition-all min-h-[40px]"
          >
            CLOSE
          </button>
        </div>

      </div>
    </div>
  );
};
