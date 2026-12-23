// File: src/components/HybridBackendConsole.tsx
import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  Server,
  Zap,
  Terminal,
  Play,
  RotateCw,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from "lucide-react";

interface ProviderDetail {
  state: "ONLINE" | "STANDBY" | "OFFLINE";
  reason: string;
  model: string;
}

interface BackendStatusResponse {
  status: string;
  active_provider: string;
  primary_model: string;
  kms_configured: boolean;
  kms_mode: "ephemeral" | "env_secret";
  provider_details?: {
    groq: ProviderDetail;
    gemini: ProviderDetail;
    ollama: ProviderDetail;
    openai?: ProviderDetail;
  };
  kernel?: {
    lifecycleState: string;
    uptime_seconds: number;
    heap_used_mb: number;
    capabilities_registered: number;
    tools_registered: number;
  };
}

interface TranscriptEntry {
  id: string;
  role: "user" | "assistant" | "system";
  badge: "GROQ" | "GEMINI" | "OLLAMA" | "OPENAI" | "SYSTEM" | "DEGRADED" | "USER";
  model?: string;
  latencyMs?: number;
  text: string;
  timestamp: string;
}

interface HybridBackendConsoleProps {
  onNavigateModule?: (target: string) => void;
  preferredProvider?: string;
}

const BADGE_CLASSES: Record<string, string> = {
  GROQ: "bg-cyan-950 text-cyan-300 border-cyan-500/40",
  GEMINI: "bg-emerald-950 text-emerald-300 border-emerald-500/40",
  OLLAMA: "bg-amber-950 text-amber-300 border-amber-500/40",
  OPENAI: "bg-purple-950 text-purple-300 border-purple-500/40",
  DEGRADED: "bg-rose-950 text-rose-300 border-rose-500/40",
  SYSTEM: "bg-slate-800 text-slate-300 border-slate-600/50",
  USER: "bg-violet-950 text-violet-300 border-violet-500/40",
};

const STATE_STYLES: Record<"ONLINE" | "STANDBY" | "OFFLINE", { badge: string; border: string; accent: string }> = {
  ONLINE: {
    badge: "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40",
    border: "border-emerald-500/50 bg-emerald-950/20",
    accent: "#34D399",
  },
  STANDBY: {
    badge: "bg-amber-500/20 text-amber-300 border border-amber-500/40",
    border: "border-amber-500/40 bg-amber-950/10",
    accent: "#FBBF24",
  },
  OFFLINE: {
    badge: "bg-rose-500/15 text-rose-300 border border-rose-500/30",
    border: "border-slate-800 bg-slate-900/60",
    accent: "#FB7185",
  },
};

export const HybridBackendConsole: React.FC<HybridBackendConsoleProps> = ({
  onNavigateModule,
  preferredProvider = "auto",
}) => {
  const [statusData, setStatusData] = useState<BackendStatusResponse | null>(null);
  const [isLoadingStatus, setIsLoadingStatus] = useState(false);
  const [command, setCommand] = useState("");
  const [isRunning, setIsRunning] = useState(false);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([
    {
      id: "boot-msg",
      role: "system",
      badge: "SYSTEM",
      text: "Hybrid Console wired to live backend. Try: status, run diagnostics, audit kms, open <module>, help — or enter any free-text prompt to stream via the AI fallback chain.",
      timestamp: new Date().toLocaleTimeString(),
    },
  ]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const fetchStatus = useCallback(async (): Promise<BackendStatusResponse | null> => {
    setIsLoadingStatus(true);
    try {
      const res = await fetch("/api/backend/status");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: BackendStatusResponse = await res.json();
      setStatusData(data);
      return data;
    } catch {
      return null;
    } finally {
      setIsLoadingStatus(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [transcript]);

  const appendEntry = (entry: Omit<TranscriptEntry, "id" | "timestamp">) => {
    setTranscript((prev) => [
      ...prev,
      {
        ...entry,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toLocaleTimeString(),
      },
    ]);
  };

  const handleDispatch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const raw = command.trim();
    if (!raw || isRunning) return;

    setCommand("");
    appendEntry({ role: "user", badge: "USER", text: raw });

    const normalized = raw.toLowerCase().replace(/^\//, "");

    if (normalized === "clear") {
      setTranscript([
        {
          id: `clear-${Date.now()}`,
          role: "system",
          badge: "SYSTEM",
          text: "Console transcript cleared.",
          timestamp: new Date().toLocaleTimeString(),
        },
      ]);
      return;
    }

    if (normalized === "help") {
      appendEntry({
        role: "system",
        badge: "SYSTEM",
        text: [
          "Commands:",
          "• status — inspect live AI providers, active model, and KMS state",
          "• run diagnostics — fetch kernel, event bus, and runtime summary",
          "• audit kms — inspect KMS mode and verify audit hash chain integrity",
          "• open <module> — navigate (hud, brain, diagnostics, jarvis, game, mobile, 3d, video, project, netsec, security, bundle, settings, home)",
          "• clear — clear transcript",
          "• <any other text> — stream response from Groq → Gemini → Ollama",
        ].join("\n"),
      });
      return;
    }

    if (normalized === "status") {
      setIsRunning(true);
      try {
        const data = await fetchStatus();
        if (!data) {
          appendEntry({
            role: "system",
            badge: "DEGRADED",
            text: "Failed to reach GET /api/backend/status.",
          });
        } else {
          const pd = data.provider_details;
          const lines = [
            `Backend: ${data.status} | Active provider: ${data.active_provider} | Primary model: ${data.primary_model}`,
            `KMS: configured=${String(data.kms_configured)} (${data.kms_mode})`,
          ];
          if (pd) {
            lines.push(`• Groq: ${pd.groq.state} (${pd.groq.model}) — ${pd.groq.reason}`);
            lines.push(`• Gemini: ${pd.gemini.state} (${pd.gemini.model}) — ${pd.gemini.reason}`);
            lines.push(`• Ollama: ${pd.ollama.state} (${pd.ollama.model}) — ${pd.ollama.reason}`);
          }
          appendEntry({ role: "system", badge: "SYSTEM", text: lines.join("\n") });
        }
      } finally {
        setIsRunning(false);
      }
      return;
    }

    if (normalized === "run diagnostics" || normalized === "diagnostics") {
      setIsRunning(true);
      try {
        const res = await fetch("/api/diagnostics/summary");
        const data = await res.json();
        if (!res.ok || !data?.success) {
          throw new Error(data?.error || `HTTP ${res.status}`);
        }
        const lines = [
          `Diagnostics Summary (status: ${data.eventbus?.status || "UNKNOWN"})`,
          `• Uptime: ${data.eventbus?.uptimeSeconds ?? "?"}s | Active agents: ${data.eventbus?.activeAgentsCount ?? "?"}`,
          `• Queue latency: ${data.eventbus?.queueLatencyMs ?? "?"}ms | Events cached: ${data.eventbus?.eventsHistoryCount ?? 0}`,
          `• Ollama reachable: ${data.ollama?.reachable ? "YES" : "NO"} (${data.ollama?.endpoint || "http://localhost:11434"})`,
          `• Kernel state: ${data.kernel?.lifecycleState || "RUNNING"}`,
        ];
        appendEntry({ role: "system", badge: "SYSTEM", text: lines.join("\n") });
      } catch (err: any) {
        appendEntry({
          role: "system",
          badge: "DEGRADED",
          text: `Diagnostics failed: ${err?.message || "Unknown error"}`,
        });
      } finally {
        setIsRunning(false);
      }
      return;
    }

    if (normalized === "audit kms" || normalized === "kms") {
      setIsRunning(true);
      try {
        const [statusRes, verifyRes] = await Promise.all([
          fetch("/api/defense/kms/status"),
          fetch("/api/defense/audit/verify", { method: "POST" }),
        ]);
        const kms = await statusRes.json();
        const verify = await verifyRes.json();
        const lines = [
          `KMS Audit Report:`,
          `• Configured from env: ${String(kms.kms_configured)} | Mode: ${kms.kms_mode || "ephemeral"}`,
          `• Audit entries: ${verify.totalEntries ?? kms.auditEntriesCount ?? 0}`,
          `• Integrity chain valid: ${String(verify.valid)}`,
          `• Merkle root: ${kms.merkleRoot || verify.merkleRoot || "n/a"}`,
        ];
        appendEntry({ role: "system", badge: "SYSTEM", text: lines.join("\n") });
      } catch (err: any) {
        appendEntry({
          role: "system",
          badge: "DEGRADED",
          text: `KMS audit failed: ${err?.message || "Unknown error"}`,
        });
      } finally {
        setIsRunning(false);
      }
      return;
    }

    if (normalized.startsWith("open ")) {
      const target = normalized.slice(5).trim();
      if (!target) {
        appendEntry({ role: "system", badge: "SYSTEM", text: "Usage: open <module>" });
        return;
      }
      if (onNavigateModule) {
        onNavigateModule(target);
        appendEntry({
          role: "system",
          badge: "SYSTEM",
          text: `Navigation dispatched for module "${target}".`,
        });
      } else {
        appendEntry({
          role: "system",
          badge: "SYSTEM",
          text: `Navigation handler unavailable in this view for "${target}".`,
        });
      }
      return;
    }

    // Free-text prompt -> stream via POST /api/console/stream
    const entryId = `stream-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setTranscript((prev) => [
      ...prev,
      {
        id: entryId,
        role: "assistant",
        badge: "SYSTEM",
        text: "",
        timestamp: new Date().toLocaleTimeString(),
      },
    ]);
    setIsRunning(true);

    try {
      const res = await fetch("/api/console/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: raw, preferredProvider }),
      });

      if (!res.ok || !res.body) {
        throw new Error(`HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const evt of events) {
          const line = evt.trim();
          if (!line.startsWith("data:")) continue;
          const payloadStr = line.slice(5).trim();
          if (payloadStr === "[DONE]") continue;
          try {
            const payload = JSON.parse(payloadStr);
            if (payload.type === "meta") {
              const badge = (
                ["GROQ", "GEMINI", "OLLAMA", "OPENAI", "DEGRADED"].includes(payload.badge)
                  ? payload.badge
                  : "DEGRADED"
              ) as TranscriptEntry["badge"];
              setTranscript((prev) =>
                prev.map((item) =>
                  item.id === entryId
                    ? {
                        ...item,
                        badge,
                        model: payload.model,
                        latencyMs: payload.latencyMs,
                      }
                    : item
                )
              );
            } else if (payload.type === "token" && typeof payload.token === "string") {
              setTranscript((prev) =>
                prev.map((item) =>
                  item.id === entryId
                    ? { ...item, text: item.text + payload.token }
                    : item
                )
              );
            }
          } catch {
            // Skip malformed SSE chunk
          }
        }
      }
    } catch (err: any) {
      setTranscript((prev) =>
        prev.map((item) =>
          item.id === entryId
            ? {
                ...item,
                badge: "DEGRADED",
                text: `Stream request failed: ${err?.message || "Backend unreachable"}`,
              }
            : item
        )
      );
    } finally {
      setIsRunning(false);
    }
  };

  const providerCards = [
    {
      id: "groq",
      priority: "TIER 1",
      name: "Groq LPU",
      description: "Primary ultra-low latency cloud inference.",
      detail: statusData?.provider_details?.groq || {
        state: "OFFLINE" as const,
        reason: isLoadingStatus ? "Checking status..." : "Not yet polled",
        model: "llama-3.3-70b-versatile",
      },
    },
    {
      id: "gemini",
      priority: "TIER 2",
      name: "Google Gemini",
      description: "Secondary cloud fallback when Groq is unavailable.",
      detail: statusData?.provider_details?.gemini || {
        state: "OFFLINE" as const,
        reason: isLoadingStatus ? "Checking status..." : "Not yet polled",
        model: "gemini-helium",
      },
    },
    {
      id: "ollama",
      priority: "TIER 3",
      name: "Local Ollama",
      description: "Local offline fallback at http://localhost:11434.",
      detail: statusData?.provider_details?.ollama || {
        state: "OFFLINE" as const,
        reason: isLoadingStatus ? "Checking status..." : "Not yet polled",
        model: "qwen3.5:2b",
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-400 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(0,229,255,0.3)] shrink-0">
            <Server className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold font-hud text-slate-100 flex flex-wrap items-center gap-2">
              <span>HYBRID BACKEND CONSOLE</span>
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                ACTIVE: {(statusData?.active_provider || "checking").toUpperCase()}
              </span>
              <span
                className={`px-2 py-0.5 text-[10px] font-mono rounded border flex items-center gap-1 ${
                  statusData?.kms_configured
                    ? "bg-emerald-950 text-emerald-300 border-emerald-500/40"
                    : "bg-amber-950 text-amber-300 border-amber-500/40"
                }`}
              >
                <ShieldCheck className="w-3 h-3" />
                <span>
                  KMS: {statusData ? (statusData.kms_configured ? "ENV KEY" : "EPHEMERAL") : "..."}
                </span>
              </span>
            </h3>
            <p className="text-xs font-mono text-slate-400">
              Live status & streaming SSE console with automatic Groq → Gemini → Ollama failover.
            </p>
          </div>
        </div>

        <button
          onClick={() => void fetchStatus()}
          disabled={isLoadingStatus}
          className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-xs font-mono font-bold transition-all flex items-center gap-1.5 self-start md:self-auto"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoadingStatus ? "animate-spin" : ""}`} />
          <span>Refresh Status</span>
        </button>
      </div>

      {/* Live Provider Status Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {providerCards.map((card) => {
          const style = STATE_STYLES[card.detail.state] || STATE_STYLES.OFFLINE;
          return (
            <div
              key={card.id}
              className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between space-y-3 ${style.border}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center border"
                      style={{
                        backgroundColor: `${style.accent}18`,
                        borderColor: style.accent,
                        color: style.accent,
                      }}
                    >
                      <Zap className="w-3.5 h-3.5" />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">{card.priority}</span>
                  </div>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold ${style.badge}`}>
                    {card.detail.state}
                  </span>
                </div>

                <h4 className="text-sm font-hud font-bold text-slate-100 mt-3">{card.name}</h4>
                <p className="text-[11px] font-mono text-cyan-300 mt-0.5">{card.detail.model}</p>
                <p className="text-xs font-mono text-slate-400 mt-1">{card.description}</p>
              </div>

              <div className="pt-2.5 border-t border-slate-800/80 text-[11px] font-mono text-slate-300">
                <span className="text-slate-500 block text-[10px]">REASON:</span>
                <span>{card.detail.reason}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Real Command & SSE Transcript Console */}
      <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <div className="text-slate-200 flex items-center gap-1.5 font-bold">
            <Terminal className="w-4 h-4 text-cyan-400" />
            <span>LIVE COMMAND & SSE STREAM CONSOLE</span>
          </div>
          <div className="flex items-center gap-2">
            {["status", "run diagnostics", "audit kms", "help"].map((quickCmd) => (
              <button
                key={quickCmd}
                type="button"
                onClick={() => setCommand(quickCmd)}
                className="px-2 py-0.5 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[10px] text-slate-300 hover:text-cyan-300 transition-colors"
              >
                {quickCmd}
              </button>
            ))}
            <button
              type="button"
              onClick={() =>
                setTranscript([
                  {
                    id: `clear-${Date.now()}`,
                    role: "system",
                    badge: "SYSTEM",
                    text: "Transcript cleared.",
                    timestamp: new Date().toLocaleTimeString(),
                  },
                ])
              }
              className="p-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-400 hover:text-rose-300"
              title="Clear transcript"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Transcript */}
        <div
          ref={scrollRef}
          className="h-80 overflow-y-auto rounded-xl bg-slate-950 border border-slate-800 p-3.5 space-y-3 font-mono text-xs"
        >
          {transcript.map((entry) => (
            <div key={entry.id} className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-[10px]">
                <span
                  className={`px-1.5 py-0.5 rounded border font-bold ${
                    BADGE_CLASSES[entry.badge] || BADGE_CLASSES.SYSTEM
                  }`}
                >
                  {entry.badge}
                </span>
                {entry.model && entry.model !== "none" && (
                  <span className="text-slate-400">{entry.model}</span>
                )}
                {typeof entry.latencyMs === "number" && (
                  <span className="text-slate-500">{entry.latencyMs}ms</span>
                )}
                <span className="text-slate-600 ml-auto">{entry.timestamp}</span>
              </div>
              <pre
                className={`whitespace-pre-wrap leading-relaxed pl-2 border-l-2 ${
                  entry.role === "user"
                    ? "text-violet-200 border-violet-500/40"
                    : entry.badge === "DEGRADED"
                    ? "text-rose-200 border-rose-500/40"
                    : entry.role === "assistant"
                    ? "text-slate-200 border-cyan-500/40"
                    : "text-slate-300 border-slate-700"
                }`}
              >
                {entry.text || (isRunning ? "Streaming..." : "")}
              </pre>
            </div>
          ))}
        </div>

        {/* Input Bar */}
        <form onSubmit={handleDispatch} className="flex flex-col sm:flex-row gap-3">
          <input
            type="text"
            value={command}
            onChange={(e) => setCommand(e.target.value)}
            placeholder='Enter command (status, run diagnostics, audit kms, open hud) or ask AI...'
            className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-200 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isRunning || !command.trim()}
            className="px-5 py-2.5 rounded-xl bg-cyan-500/20 hover:bg-cyan-500 hover:text-slate-950 disabled:opacity-50 border border-cyan-500/40 text-cyan-300 text-xs font-hud font-bold transition-all shrink-0 flex items-center justify-center gap-1.5"
          >
            {isRunning ? (
              <>
                <RotateCw className="w-3.5 h-3.5 animate-spin" />
                <span>STREAMING...</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>EXECUTE</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
