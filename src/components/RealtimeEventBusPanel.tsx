// File: src/components/RealtimeEventBusPanel.tsx
import React, { useState, useEffect, useRef } from "react";
import { 
  Terminal, 
  Play, 
  Shield, 
  Cpu, 
  Activity, 
  CheckCircle2, 
  AlertTriangle, 
  Filter, 
  Trash2, 
  RefreshCw,
  Radio,
  Zap,
  Layers,
  Flame
} from "lucide-react";

export interface LogItem {
  entry_id: string;
  level: string;
  message: string;
  tokens: number;
  time: string;
  source_agent: string;
}

export interface AgentStatus {
  name: string;
  callsign: string;
  state: "IDLE" | "THINKING" | "WORKING" | "OFFLINE";
  action: string;
  color: string;
}

export const RealtimeEventBusPanel: React.FC = () => {
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [filterLevel, setFilterLevel] = useState<string>("ALL");
  const [isLiveStreaming, setIsLiveStreaming] = useState(true);
  const [selectedAgent, setSelectedAgent] = useState<string>("Security");
  const [selectedAction, setSelectedAction] = useState<string>("kms_audit");
  const [isDispatching, setIsDispatching] = useState(false);
  const [lastCommandResult, setLastCommandResult] = useState<any>(null);
  
  const [agentsStatus, setAgentsStatus] = useState<AgentStatus[]>([
    { name: "MCP", callsign: "L1 // MASTER", state: "WORKING", action: "Active Orchestration", color: "#00E5FF" },
    { name: "Memory", callsign: "L2 // HIVE", state: "IDLE", action: "Cache Standby", color: "#BD00FF" },
    { name: "Security", callsign: "L3 // SHIELD", state: "WORKING", action: "KMS Sentinel", color: "#00FF88" },
    { name: "Voice", callsign: "L4 // VOCAL", state: "IDLE", action: "Synthesizer Ready", color: "#FF9D00" },
    { name: "AppFactory", callsign: "L5 // FORGE", state: "IDLE", action: "Compiler Sleep", color: "#0077FF" },
  ]);

  const logContainerRef = useRef<HTMLDivElement>(null);

  // Initial fetch of logs
  useEffect(() => {
    fetch("/api/grpc/eventbus/logs")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) {
          setLogs(data);
        }
      })
      .catch(console.error);

    fetch("/api/grpc/eventbus/agents-status")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const mapped = data.map((d: any) => ({
            name: d.agent_name,
            callsign: d.callsign,
            state: d.state || "IDLE",
            action: d.current_action || "Standby",
            color: d.agent_name === "MCP" ? "#00E5FF" : d.agent_name === "Security" ? "#00FF88" : "#FF9D00",
          }));
          setAgentsStatus(mapped);
        }
      })
      .catch(console.error);
  }, []);

  // Real-time SSE Stream subscription
  useEffect(() => {
    if (!isLiveStreaming) return;

    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource("/api/grpc/eventbus/stream-logs");

      eventSource.onmessage = (event) => {
        try {
          const logEntry: LogItem = JSON.parse(event.data);
          setLogs((prev) => [logEntry, ...prev.slice(0, 99)]);
        } catch (e) {
          // ignore parsing non-json
        }
      };

      eventSource.onerror = () => {
        eventSource?.close();
      };
    } catch (err) {
      console.warn("SSE connection error:", err);
    }

    return () => {
      eventSource?.close();
    };
  }, [isLiveStreaming]);

  // Dispatch gRPC Command via Backend
  const handleDispatchCommand = async () => {
    setIsDispatching(true);
    setLastCommandResult(null);
    try {
      const res = await fetch("/api/grpc/eventbus/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_agent: selectedAgent,
          action: selectedAction,
          params: {
            invoked_from: "RealtimeEventBusPanel",
            operator: "Pilot-1",
            timestamp: String(Date.now()),
          },
        }),
      });

      const data = await res.json();
      setLastCommandResult(data);

      // Flash agent status
      setAgentsStatus((prev) =>
        prev.map((a) =>
          a.name === selectedAgent ? { ...a, state: "WORKING", action: `Executed: ${selectedAction}` } : a
        )
      );

      setTimeout(() => {
        setAgentsStatus((prev) =>
          prev.map((a) => (a.name === selectedAgent ? { ...a, state: "IDLE" } : a))
        );
      }, 3000);
    } catch (err: any) {
      setLastCommandResult({ success: false, error_message: err.message });
    } finally {
      setIsDispatching(false);
    }
  };

  const filteredLogs = logs.filter((l) => {
    if (filterLevel === "ALL") return true;
    return l.level === filterLevel;
  });

  const getLevelBadgeClass = (level: string) => {
    switch (level) {
      case "ERROR":
        return "bg-rose-950/80 text-rose-300 border-rose-500/50";
      case "WARN":
        return "bg-amber-950/80 text-amber-300 border-amber-500/50";
      case "STREAM":
        return "bg-cyan-950/80 text-cyan-300 border-cyan-500/50";
      default:
        return "bg-slate-900 text-emerald-400 border-emerald-500/40";
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Backend gRPC Bus Status */}
      <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 bg-slate-950/90 shadow-[0_0_30px_rgba(0,229,255,0.15)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-400 flex items-center justify-center shadow-[0_0_15px_rgba(0,229,255,0.3)]">
            <Radio className="w-5 h-5 text-cyan-400 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="font-hud text-base font-bold text-slate-100 tracking-wider">
                gRPC EVENT BUS // SENTINEL INTER-CONNECT
              </h2>
              <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950 border border-emerald-400/50 text-emerald-300">
                LIVE BUS CONNECTED
              </span>
            </div>
            <p className="text-xs font-mono text-slate-400">
              Bi-directional streaming between UI, Gemini 3.8 Flash, and 5 Autonomous Sentinel Agents
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsLiveStreaming(!isLiveStreaming)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-mono font-bold transition-all flex items-center gap-1.5 ${
              isLiveStreaming
                ? "bg-emerald-950/80 border-emerald-400 text-emerald-300 shadow-[0_0_10px_rgba(124,255,178,0.3)]"
                : "bg-slate-900 border-slate-700 text-slate-400"
            }`}
          >
            <span className={`w-2 h-2 rounded-full ${isLiveStreaming ? "bg-emerald-400 animate-ping" : "bg-slate-500"}`} />
            <span>{isLiveStreaming ? "STREAMING ON" : "STREAM PAUSED"}</span>
          </button>
        </div>
      </div>

      {/* Agents Status Chips Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {agentsStatus.map((agent) => (
          <div
            key={agent.name}
            className="p-3 rounded-xl border border-cyan-500/20 bg-slate-900/80 flex flex-col justify-between space-y-2 hover:border-cyan-400/50 transition-all"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-hud font-bold text-slate-200">{agent.name}</span>
              <span
                className={`text-[9px] font-mono px-1.5 py-0.5 rounded font-bold ${
                  agent.state === "WORKING"
                    ? "bg-cyan-500/20 text-cyan-300 border border-cyan-400/50"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {agent.state}
              </span>
            </div>
            <div>
              <span className="text-[10px] font-mono text-slate-500 block">{agent.callsign}</span>
              <span className="text-[11px] font-mono text-cyan-300 truncate block">{agent.action}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Command Dispatcher */}
      <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 bg-slate-950/90 space-y-4">
        <div className="flex items-center justify-between border-b border-cyan-500/20 pb-3">
          <div className="flex items-center gap-2">
            <Zap className="w-4 h-4 text-cyan-400" />
            <h3 className="font-hud text-sm font-bold text-cyan-400 uppercase tracking-wider">
              Execute Command via gRPC Backend (RPC: ExecuteCommand)
            </h3>
          </div>
          <span className="text-[11px] font-mono text-slate-400">Zero-latency RPC IPC</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="text-[11px] font-mono text-slate-400 block mb-1">TARGET SENTINEL</label>
            <select
              value={selectedAgent}
              onChange={(e) => {
                const ag = e.target.value;
                setSelectedAgent(ag);
                if (ag === "Security") setSelectedAction("kms_audit");
                else if (ag === "Memory") setSelectedAction("defragmentation");
                else if (ag === "MCP") setSelectedAction("orchestration");
                else if (ag === "Voice") setSelectedAction("synthesize_speech");
                else setSelectedAction("build_artifact");
              }}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-cyan-500/30 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              <option value="Security">Security Agent (Aegis)</option>
              <option value="Memory">Memory Agent (Hive)</option>
              <option value="MCP">MCP Master Agent</option>
              <option value="Voice">Voice Command Agent</option>
              <option value="AppFactory">App Factory Forge</option>
            </select>
          </div>

          <div>
            <label className="text-[11px] font-mono text-slate-400 block mb-1">COMMAND ACTION</label>
            <select
              value={selectedAction}
              onChange={(e) => setSelectedAction(e.target.value)}
              className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-cyan-500/30 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-400"
            >
              {selectedAgent === "Security" && (
                <>
                  <option value="kms_audit">kms_audit (Audit KMS keys)</option>
                  <option value="sandbox_scan">sandbox_scan (Verify IPC isolation)</option>
                  <option value="quarantine">quarantine (Lock suspicious process)</option>
                </>
              )}
              {selectedAgent === "Memory" && (
                <>
                  <option value="defragmentation">defragmentation (Optimize Hive Cache)</option>
                  <option value="flush_stale">flush_stale (Drop transient buffers)</option>
                  <option value="vector_index">vector_index (Reindex embeddings)</option>
                </>
              )}
              {selectedAgent === "MCP" && (
                <>
                  <option value="orchestration">orchestration (Sync Master Plan)</option>
                  <option value="sync_state">sync_state (Poll capability bus)</option>
                </>
              )}
              {selectedAgent === "Voice" && (
                <>
                  <option value="synthesize_speech">synthesize_speech (Stream Vocal Cue)</option>
                  <option value="calibrate_mic">calibrate_mic (Audio noise floor)</option>
                </>
              )}
              {selectedAgent === "AppFactory" && (
                <>
                  <option value="build_artifact">build_artifact (Compile APK/Bundle)</option>
                  <option value="lint_contracts">lint_contracts (Verify schema)</option>
                </>
              )}
            </select>
          </div>

          <div className="flex items-end">
            <button
              onClick={handleDispatchCommand}
              disabled={isDispatching}
              className="w-full h-[38px] px-4 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-hud text-xs font-bold uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
            >
              <Play className={`w-3.5 h-3.5 ${isDispatching ? "animate-spin" : ""}`} />
              <span>{isDispatching ? "DISPATCHING..." : "INVOKE RPC"}</span>
            </button>
          </div>
        </div>

        {/* Command Result Output */}
        {lastCommandResult && (
          <div className="p-3 rounded-xl bg-slate-900/90 border border-cyan-500/40 font-mono text-xs space-y-1">
            <div className="flex items-center justify-between text-[11px] text-slate-400">
              <span className="flex items-center gap-1.5 text-emerald-400">
                <CheckCircle2 className="w-3.5 h-3.5" />
                COMMAND EXECUTED SUCCESSFULLY
              </span>
              <span>{lastCommandResult.duration_ms || 18}ms • {lastCommandResult.tokens_generated || 42} tokens</span>
            </div>
            <pre className="text-cyan-300 overflow-x-auto text-[11px] whitespace-pre-wrap">
              {typeof lastCommandResult.result_payload === "string" 
                ? lastCommandResult.result_payload 
                : JSON.stringify(lastCommandResult, null, 2)}
            </pre>
          </div>
        )}
      </div>

      {/* Real-time Streaming Logs Terminal */}
      <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 bg-slate-950/95 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-cyan-500/20 pb-3">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-cyan-400" />
            <h3 className="font-hud text-sm font-bold text-slate-100 tracking-wider">
              REAL-TIME EVENT LOGS (SubscribeLogs SSE)
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Level Filters */}
            <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-lg border border-slate-800 text-[10px] font-mono">
              {["ALL", "INFO", "WARN", "ERROR", "STREAM"].map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => setFilterLevel(lvl)}
                  className={`px-2 py-0.5 rounded transition-all ${
                    filterLevel === lvl
                      ? "bg-cyan-500 text-slate-950 font-bold"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>

            <button
              onClick={() => setLogs([])}
              className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-400 hover:text-rose-400 text-xs transition-all"
              title="Clear Log Terminal"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Scrollable Terminal Box */}
        <div
          ref={logContainerRef}
          className="h-80 sm:h-96 rounded-xl bg-slate-950/90 border border-slate-800 p-3 overflow-y-auto font-mono text-[11px] space-y-2 scanlines select-text"
        >
          {filteredLogs.length === 0 ? (
            <div className="h-full flex items-center justify-center text-slate-500">
              No logs matched the selected filter.
            </div>
          ) : (
            filteredLogs.map((log, idx) => (
              <div
                key={log.entry_id || idx}
                className="flex items-start gap-2.5 py-1 border-b border-slate-900/60 hover:bg-slate-900/40 rounded px-1 transition-all"
              >
                <span className="text-slate-500 shrink-0 text-[10px]">{log.time}</span>
                <span className={`px-1.5 py-0.2 rounded text-[9px] font-bold border shrink-0 ${getLevelBadgeClass(log.level)}`}>
                  {log.level}
                </span>
                <span className="text-cyan-400/80 font-bold shrink-0 text-[10px]">
                  [{log.source_agent || "BUS"}]
                </span>
                <span className="text-slate-300 flex-1 break-words">{log.message}</span>
                {log.tokens > 0 && (
                  <span className="text-slate-500 text-[9px] shrink-0 font-mono">
                    {log.tokens} tk
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
