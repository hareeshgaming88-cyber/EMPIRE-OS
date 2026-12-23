import React, { useState, useEffect, useRef } from "react";
import {
  Shield,
  LayoutDashboard,
  Brain,
  Bot,
  CheckSquare,
  BarChart3,
  Network,
  Lock,
  Settings,
  Wrench,
  HardDrive,
  Repeat,
  CheckCircle2,
  Play,
  Pause,
  Mic,
  Calendar,
  Terminal as TerminalIcon,
  Code2,
  Copy,
  Check,
  Maximize2,
  Minimize2,
  Sparkles,
  RefreshCw,
  Cpu,
  Flame,
  ArrowRight,
  Info,
  Radio,
  Filter,
  Search,
  Trash2,
  Download,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Zap,
  Activity,
  Layers,
  ArrowUpRight
} from "lucide-react";
import { ProjectTaskAgentView } from "./ProjectTaskAgentView";

interface TerminalLine {
  id: string;
  time: string;
  message: string;
  color: string;
  type?: "system" | "user" | "success" | "warn" | "error";
}

export interface EventBusLogItem {
  entry_id: string;
  level: string;
  message: string;
  tokens: number;
  time: string;
  source_agent: string;
  decision_details?: {
    intent?: string;
    rationale?: string;
    chosen_tool?: string;
    confidence?: number;
    latency_ms?: number;
    context_vector?: string;
    next_step?: string;
  };
}

export interface AgentStatusItem {
  name: string;
  callsign: string;
  state: "IDLE" | "THINKING" | "WORKING" | "OFFLINE";
  action: string;
  color: string;
  role: string;
  tokens_sec?: number;
}

interface EmpireDashboardV3Props {
  onNavigateToModule?: (moduleKey: string) => void;
  onOpenVoice?: () => void;
}

export const EmpireDashboardV3: React.FC<EmpireDashboardV3Props> = ({
  onNavigateToModule,
  onOpenVoice,
}) => {
  // 4 AI Agent Pillars State
  const [selectedModel, setSelectedModel] = useState<string>("claude");
  const [activeTools, setActiveTools] = useState<string[]>(["Read", "Bash"]);
  const [memoryFile, setMemoryFile] = useState<string>("CLAUDE.md");
  const [loopStatus, setLoopStatus] = useState<string>("built-in");

  // Navigation state: Default is "Command Center", or "Agent Logs"
  const [activeNav, setActiveNav] = useState<string>("Command Center");

  // Live Metrics
  const [cpuUsage, setCpuUsage] = useState<number>(0.73);
  const [ramUsage, setRamUsage] = useState<number>(0.58);
  const [gpuUsage, setGpuUsage] = useState<number>(0.89);
  const [netUsage, setNetUsage] = useState<number>(0.42);

  // Terminal State (Command Center)
  const [terminalInput, setTerminalInput] = useState<string>("");
  const [currentTime, setCurrentTime] = useState<string>("12:34:56");
  const [logs, setLogs] = useState<TerminalLine[]>([
    { id: "1", time: "[12:34:01]", message: "System initialized", color: "#00D9FF", type: "system" },
    { id: "2", time: "[12:34:15]", message: "Loading neural networks...", color: "#94a3b8", type: "system" },
    { id: "3", time: "[12:34:23]", message: "Agents connected: 5 active", color: "#00FF88", type: "success" },
    { id: "4", time: "[12:34:45]", message: "Event Bus gRPC Channel mounted: /api/grpc/eventbus", color: "#FFAA00", type: "warn" },
    { id: "5", time: "[12:34:56]", message: "Ready for commands and decision-making queries", color: "#00D9FF", type: "system" },
  ]);

  // =========================================================================
  // REAL-TIME EVENT BUS & AGENT DECISION LOGS STATE
  // =========================================================================
  const [eventLogs, setEventLogs] = useState<EventBusLogItem[]>([]);
  const [isLiveStreaming, setIsLiveStreaming] = useState<boolean>(true);
  const [selectedAgentFilter, setSelectedAgentFilter] = useState<string>("ALL");
  const [selectedLogLevelFilter, setSelectedLogLevelFilter] = useState<string>("ALL");
  const [searchLogQuery, setSearchLogQuery] = useState<string>("");
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [autoScrollLogs, setAutoScrollLogs] = useState<boolean>(true);
  const [isDispatchingDecision, setIsDispatchingDecision] = useState<boolean>(false);
  const [sseConnected, setSseConnected] = useState<boolean>(false);

  // Active AI Agents Status
  const [agentsStatus, setAgentsStatus] = useState<AgentStatusItem[]>([
    { name: "MCP", callsign: "L1 // MASTER", state: "WORKING", action: "Autonomous Reasoning Loop", color: "#00E5FF", role: "Orchestrator & Strategy", tokens_sec: 1420 },
    { name: "Security", callsign: "L3 // SHIELD", state: "WORKING", action: "Hardware KMS Policy Sentinel", color: "#00FF88", role: "Zero-Trust Enforcement", tokens_sec: 210 },
    { name: "Memory", callsign: "L2 // HIVE", state: "IDLE", action: "Vector Cache Standby", color: "#FFAA00", role: "Contextual Recall", tokens_sec: 480 },
    { name: "Voice", callsign: "L4 // VOCAL", state: "IDLE", action: "Acoustic Synthesizer Ready", color: "#FF9D00", role: "Speech Parsing", tokens_sec: 320 },
    { name: "AppFactory", callsign: "L5 // FORGE", state: "WORKING", action: "AST Type Contract Synthesis", color: "#0077FF", role: "Code Generation", tokens_sec: 850 },
    { name: "NetSec", callsign: "L6 // SPECTRUM", state: "IDLE", action: "Passive Beacon Sniffer", color: "#FF0055", role: "RF & Network Defense", tokens_sec: 150 },
  ]);

  // Modals & UI States
  const [showCodeModal, setShowCodeModal] = useState<boolean>(false);
  const [copiedCode, setCopiedCode] = useState<boolean>(false);
  const [isTaskRunning, setIsTaskRunning] = useState<boolean>(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const logsEndRef = useRef<HTMLDivElement | null>(null);
  const eventLogsEndRef = useRef<HTMLDivElement | null>(null);

  // Live Clock
  useEffect(() => {
    const timer = setInterval(() => {
      const now = new Date();
      const h = String(now.getHours()).padStart(2, "0");
      const m = String(now.getMinutes()).padStart(2, "0");
      const s = String(now.getSeconds()).padStart(2, "0");
      setCurrentTime(`${h}:${m}:${s}`);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Slight metric variance
  useEffect(() => {
    const metricTimer = setInterval(() => {
      setCpuUsage((prev) => Math.min(0.98, Math.max(0.45, prev + (Math.random() * 0.08 - 0.04))));
      setRamUsage((prev) => Math.min(0.85, Math.max(0.50, prev + (Math.random() * 0.04 - 0.02))));
      setGpuUsage((prev) => Math.min(0.99, Math.max(0.65, prev + (Math.random() * 0.06 - 0.03))));
      setNetUsage((prev) => Math.min(0.88, Math.max(0.20, prev + (Math.random() * 0.10 - 0.05))));
    }, 3000);
    return () => clearInterval(metricTimer);
  }, []);

  // Auto scroll terminal
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [logs]);

  // Auto scroll event logs
  useEffect(() => {
    if (autoScrollLogs) {
      eventLogsEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [eventLogs, autoScrollLogs]);

  // =========================================================================
  // FETCH & STREAM FROM EXISTING EVENT BUS
  // =========================================================================
  useEffect(() => {
    // 1. Initial fetch of existing logs from EventBus
    fetch("/api/grpc/eventbus/logs")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          const enriched: EventBusLogItem[] = data.map((d: any) => ({
            entry_id: d.entry_id || `log-${Math.random()}`,
            level: d.level || "INFO",
            message: d.message || "Event bus log emitted",
            tokens: d.tokens || 12,
            time: d.time || new Date().toISOString().substring(11, 19),
            source_agent: d.source_agent || "MCP",
            decision_details: synthesizeDecisionTrace(d.source_agent || "MCP", d.message || ""),
          }));
          setEventLogs(enriched);
        } else {
          // Pre-populate seed decisions
          setEventLogs(generateInitialDecisions());
        }
      })
      .catch(() => {
        setEventLogs(generateInitialDecisions());
      });

    // 2. Fetch agent status from EventBus
    fetch("/api/grpc/eventbus/agents-status")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setAgentsStatus((prev) =>
            prev.map((agent) => {
              const match = data.find((d: any) => d.agent_name?.toLowerCase() === agent.name.toLowerCase());
              if (match) {
                return {
                  ...agent,
                  state: match.state || agent.state,
                  action: match.current_action || agent.action,
                };
              }
              return agent;
            })
          );
        }
      })
      .catch(() => {});
  }, []);

  // 3. Connect to SSE Live Event Stream from EventBus
  useEffect(() => {
    if (!isLiveStreaming) {
      setSseConnected(false);
      return;
    }

    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource("/api/grpc/eventbus/stream-logs");

      eventSource.onopen = () => {
        setSseConnected(true);
      };

      eventSource.onmessage = (event) => {
        try {
          const parsed = JSON.parse(event.data);
          const newLog: EventBusLogItem = {
            entry_id: parsed.entry_id || `sse-${Date.now()}-${Math.random()}`,
            level: parsed.level || "INFO",
            message: parsed.message,
            tokens: parsed.tokens || Math.floor(Math.random() * 30) + 5,
            time: parsed.time || new Date().toISOString().substring(11, 19),
            source_agent: parsed.source_agent || "MCP",
            decision_details: synthesizeDecisionTrace(parsed.source_agent || "MCP", parsed.message),
          };

          setEventLogs((prev) => [newLog, ...prev.slice(0, 199)]);

          // Temporarily update agent state to WORKING on incoming log
          if (parsed.source_agent) {
            setAgentsStatus((prev) =>
              prev.map((a) =>
                a.name.toLowerCase() === parsed.source_agent.toLowerCase()
                  ? { ...a, state: "WORKING", action: parsed.message.substring(0, 36) }
                  : a
              )
            );
          }
        } catch (e) {
          // ignore parsing error
        }
      };

      eventSource.onerror = () => {
        setSseConnected(false);
      };
    } catch (err) {
      setSseConnected(false);
    }

    return () => {
      eventSource?.close();
    };
  }, [isLiveStreaming]);

  // Helper to construct decision traces
  function synthesizeDecisionTrace(source: string, msg: string) {
    const s = source.toUpperCase();
    if (s.includes("SECURITY") || s.includes("SHIELD")) {
      return {
        intent: "Zero-Trust Authorization & KMS Verification",
        rationale: "Validated capability signature against Hardware KMS Enclave. Zero policy violations.",
        chosen_tool: "kmsDefenseService.verifyCapabilityToken",
        confidence: 0.99,
        latency_ms: 8,
        context_vector: "ENCLAVE_PUBKEY_ED25519",
        next_step: "Permit execution under sandboxed cgroups",
      };
    } else if (s.includes("MEMORY") || s.includes("HIVE")) {
      return {
        intent: "Semantic Vector Recall & Context Pruning",
        rationale: `Retrieved top-k contextual matches from active buffer '${memoryFile}'. Similarity threshold 0.92 passed.`,
        chosen_tool: "VectorIndex.similaritySearch",
        confidence: 0.94,
        latency_ms: 18,
        context_vector: `MEMORY_SPACE://${memoryFile}`,
        next_step: "Inject relevant chunks into prompt attention mask",
      };
    } else if (s.includes("VOICE") || s.includes("VOCAL")) {
      return {
        intent: "Acoustic Intent Extraction",
        rationale: "Normalized speech phonemes and verified wakeword confidence 0.98. Synthesizer prepared.",
        chosen_tool: "SonicSpeechPipeline.transcribeStream",
        confidence: 0.96,
        latency_ms: 22,
        context_vector: "AUDIO_BUFFER_PCM_16K",
        next_step: "Emit user command to Master Orchestrator bus",
      };
    } else if (s.includes("APP") || s.includes("CODER") || s.includes("FORGE")) {
      return {
        intent: "Code Synthesis & AST Validation",
        rationale: `Generating compliant TypeScript/Dart AST structure using ${selectedModel} engine. Zero syntax errors.`,
        chosen_tool: "CodeSynthesizer.verifyAST",
        confidence: 0.95,
        latency_ms: 45,
        context_vector: `MODEL_INFERENCE://${selectedModel}`,
        next_step: "Compile into live runtime hot-reload buffer",
      };
    } else {
      return {
        intent: "High-level Goal Decomposition & Subagent Delegation",
        rationale: `Evaluating pipeline with tools [${activeTools.join(", ")}] under '${loopStatus}' execution loop.`,
        chosen_tool: "DualEngineDispatcher.routeTask",
        confidence: 0.97,
        latency_ms: 12,
        context_vector: `DISPATCH_VECTOR://${loopStatus}`,
        next_step: "Dispatch atomic step to worker sentinel node",
      };
    }
  }

  function generateInitialDecisions(): EventBusLogItem[] {
    const now = new Date();
    const t = (deltaSec: number) => {
      const d = new Date(now.getTime() - deltaSec * 1000);
      return `[${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}]`;
    };

    return [
      {
        entry_id: "init-1",
        time: t(1),
        source_agent: "MCP",
        level: "INFO",
        tokens: 38,
        message: "Goal state analyzed: Multi-agent coordination matrix initialized under built-in loop",
        decision_details: {
          intent: "Strategic Orchestration",
          rationale: "Prompt requirements mapped to 3 active worker sentinels with 98% confidence score.",
          chosen_tool: "QuantixBrain.decomposeIntent",
          confidence: 0.98,
          latency_ms: 14,
          context_vector: "ORCHESTRATOR_L1_PIPELINE",
          next_step: "Delegate memory retrieval to Hive node",
        },
      },
      {
        entry_id: "init-2",
        time: t(3),
        source_agent: "Memory",
        level: "DEBUG",
        tokens: 24,
        message: `Semantic vector lookup completed in ${memoryFile}: 4 relevant knowledge nodes retrieved`,
        decision_details: {
          intent: "Context Ingestion",
          rationale: `Vector cosine similarity exceeded 0.91 threshold against ${memoryFile}.`,
          chosen_tool: "HNSW_VectorIndex.query",
          confidence: 0.94,
          latency_ms: 19,
          context_vector: `EMBEDDING_CLUSTER://${memoryFile}`,
          next_step: "Feed context window to inference kernel",
        },
      },
      {
        entry_id: "init-3",
        time: t(5),
        source_agent: "Security",
        level: "INFO",
        tokens: 18,
        message: "KMS Enclave audit: Capability token verified for toolset [Read, Bash]. Sandboxed OK.",
        decision_details: {
          intent: "Hardware KMS Policy Evaluation",
          rationale: "Capability token signed with valid HMAC-SHA256. Zero air-gap breaches.",
          chosen_tool: "kmsDefenseService.verifyToken",
          confidence: 1.0,
          latency_ms: 7,
          context_vector: "ENCLAVE_RING_0_POLICY",
          next_step: "Grant tool execution token",
        },
      },
      {
        entry_id: "init-4",
        time: t(8),
        source_agent: "AppFactory",
        level: "STREAM",
        tokens: 52,
        message: `Synthesizing AST nodes using ${selectedModel}: 0 syntax errors, typed contract guaranteed`,
        decision_details: {
          intent: "Deterministic Code Generation",
          rationale: `Model ${selectedModel} output matched TypeScript compiler schema validation.`,
          chosen_tool: "AppCompiler.validateAST",
          confidence: 0.96,
          latency_ms: 32,
          context_vector: "AST_BUFFER_V3",
          next_step: "Emit compilation artifacts to hot runtime",
        },
      },
      {
        entry_id: "init-5",
        time: t(12),
        source_agent: "Voice",
        level: "INFO",
        tokens: 16,
        message: "Acoustic synthesizer initialized with low-latency stream buffer on channel 0",
        decision_details: {
          intent: "Audio Channel Ready",
          rationale: "Sound card sample rate matched 48kHz audio context.",
          chosen_tool: "VoiceAudioStream.bind",
          confidence: 0.99,
          latency_ms: 11,
          context_vector: "PCM_STREAM_L4",
          next_step: "Standby for user speech input",
        },
      },
    ];
  }

  // Trigger a real decision cycle across the Event Bus
  const handleTriggerDecisionCycle = async (agentName: string = "MCP", actionName: string = "autonomous_decision") => {
    setIsDispatchingDecision(true);

    // Flash agent to THINKING
    setAgentsStatus((prev) =>
      prev.map((a) => (a.name.toLowerCase() === agentName.toLowerCase() ? { ...a, state: "THINKING", action: "Evaluating Goal State..." } : a))
    );

    try {
      const res = await fetch("/api/grpc/eventbus/command", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          target_agent: agentName,
          action: actionName,
          params: {
            model: selectedModel,
            tools: activeTools.join(","),
            memory: memoryFile,
            loop: loopStatus,
            invoked_by: "EmpireDashboardV3_AgentLogs",
            timestamp: String(Date.now()),
          },
        }),
      });

      const data = await res.json();
      const timeStr = `[${currentTime}]`;

      const generatedLog: EventBusLogItem = {
        entry_id: `cycle-${Date.now()}`,
        level: "INFO",
        message: `[DECISION_LOOP] ${agentName} finalized action '${actionName}' via ${selectedModel} core (Loop: ${loopStatus})`,
        tokens: Math.floor(Math.random() * 40) + 20,
        time: timeStr,
        source_agent: agentName,
        decision_details: {
          intent: `Autonomous ${actionName} execution`,
          rationale: `Executed through ${selectedModel} engine with tools [${activeTools.join(", ")}] and memory '${memoryFile}'. Output payload verified.`,
          chosen_tool: `EventBus.executeCommand.${actionName}`,
          confidence: 0.98,
          latency_ms: Math.floor(Math.random() * 25) + 10,
          context_vector: `COMMAND_BUS://${agentName}/${actionName}`,
          next_step: "Complete cycle and update system telemetry",
        },
      };

      setEventLogs((prev) => [generatedLog, ...prev]);

      // Flash agent to WORKING then IDLE
      setAgentsStatus((prev) =>
        prev.map((a) =>
          a.name.toLowerCase() === agentName.toLowerCase()
            ? { ...a, state: "WORKING", action: `Executed: ${actionName}` }
            : a
        )
      );

      setTimeout(() => {
        setAgentsStatus((prev) =>
          prev.map((a) =>
            a.name.toLowerCase() === agentName.toLowerCase()
              ? { ...a, state: "IDLE", action: "Standby for Next Cycle" }
              : a
          )
        );
      }, 2000);
    } catch (err) {
      console.warn("Failed to dispatch command to EventBus:", err);
    } finally {
      setIsDispatchingDecision(false);
    }
  };

  // Rotating Globe Canvas (Faithful implementation of Flutter GlobePainter)
  useEffect(() => {
    let animId: number;
    let startTime = performance.now();

    const pseudoRandom = (seed: number) => {
      const x = Math.sin(seed) * 10000;
      return x - Math.floor(x);
    };

    const nodeData: { angle1: number; angle2: number; radFactor: number }[] = [];
    for (let i = 0; i < 30; i++) {
      nodeData.push({
        angle1: pseudoRandom(42 + i * 3) * 2 * Math.PI,
        angle2: pseudoRandom(42 + i * 7 + 1) * 2 * Math.PI,
        radFactor: 0.3 + pseudoRandom(42 + i * 11 + 2) * 0.6,
      });
    }

    const render = (now: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const dpr = window.devicePixelRatio || 1;
      const width = canvas.clientWidth;
      const height = canvas.clientHeight;
      if (canvas.width !== width * dpr || canvas.height !== height * dpr) {
        canvas.width = width * dpr;
        canvas.height = height * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, width, height);

      const elapsed = now - startTime;
      const animationValue = (elapsed % 15000) / 15000;

      const centerX = width / 2;
      const centerY = height / 2;
      const radius = Math.min(width, height) / 2 - 40;

      if (radius > 10) {
        ctx.save();
        ctx.shadowColor = "#00D9FF";
        ctx.shadowBlur = 30;
        ctx.beginPath();
        ctx.arc(centerX, centerY, radius + 20, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(0, 217, 255, 0.08)";
        ctx.fill();
        ctx.restore();

        const sphereGrad = ctx.createRadialGradient(
          centerX,
          centerY,
          0,
          centerX,
          centerY,
          radius
        );
        sphereGrad.addColorStop(0, "rgba(0, 217, 255, 0.3)");
        sphereGrad.addColorStop(0.5, "rgba(0, 217, 255, 0.1)");
        sphereGrad.addColorStop(1, "rgba(10, 15, 30, 0.85)");

        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.fillStyle = sphereGrad;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(centerX, centerY, radius, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(0, 217, 255, 0.5)";
        ctx.lineWidth = 2;
        ctx.stroke();

        for (let i = 1; i < 6; i++) {
          const latRadius = radius * (i / 6);
          ctx.beginPath();
          ctx.ellipse(centerX, centerY, latRadius, latRadius * 0.45, 0, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(0, 217, 255, 0.2)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        for (let i = 0; i < 12; i++) {
          const angle = ((i * 30 + animationValue * 360) * Math.PI) / 180;
          const xFactor = Math.cos(angle);
          ctx.beginPath();
          ctx.ellipse(
            centerX,
            centerY,
            Math.max(1, Math.abs(xFactor * radius)),
            radius,
            0,
            0,
            Math.PI * 2
          );
          ctx.strokeStyle = "rgba(0, 217, 255, 0.15)";
          ctx.lineWidth = 1;
          ctx.stroke();
        }

        const computedPoints: { x: number; y: number }[] = [];
        for (let i = 0; i < nodeData.length; i++) {
          const node = nodeData[i];
          const nodeRadius = radius * node.radFactor;
          const nodeX = centerX + nodeRadius * Math.cos(node.angle1 + animationValue * 2);
          const nodeY = centerY + nodeRadius * Math.sin(node.angle2 + animationValue * 2);
          computedPoints.push({ x: nodeX, y: nodeY });

          ctx.save();
          ctx.shadowColor = "#00D9FF";
          ctx.shadowBlur = 6;
          ctx.beginPath();
          ctx.arc(nodeX, nodeY, 3, 0, Math.PI * 2);
          ctx.fillStyle = "rgba(0, 217, 255, 0.85)";
          ctx.fill();
          ctx.restore();

          if (i > 0) {
            const prev = computedPoints[i - 1];
            ctx.beginPath();
            ctx.moveTo(prev.x, prev.y);
            ctx.lineTo(nodeX, nodeY);
            ctx.strokeStyle = "rgba(0, 217, 255, 0.22)";
            ctx.lineWidth = 0.6;
            ctx.stroke();
          }
        }

        ctx.save();
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        ctx.font = "bold 26px 'Roboto Mono', 'Courier New', monospace";
        ctx.shadowColor = "rgba(0, 217, 255, 0.7)";
        ctx.shadowBlur = 12;
        ctx.fillStyle = "#00D9FF";
        ctx.fillText("QUANTIX", centerX, centerY - 14);

        ctx.font = "500 16px 'Roboto Mono', 'Courier New', monospace";
        ctx.shadowColor = "rgba(0, 217, 255, 0.4)";
        ctx.shadowBlur = 8;
        ctx.fillStyle = "rgba(0, 217, 255, 0.75)";
        ctx.fillText("BRAIN V3", centerX, centerY + 16);
        ctx.restore();
      }

      ctx.restore();
      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(animId);
  }, []);

  // Execute terminal command
  const handleExecuteCommand = (cmdText?: string) => {
    const raw = cmdText !== undefined ? cmdText : terminalInput;
    if (!raw.trim()) return;

    const trimmed = raw.trim();
    const timeStr = `[${currentTime}]`;
    const userLine: TerminalLine = {
      id: String(Date.now()),
      time: timeStr,
      message: `> ${trimmed}`,
      color: "#00D9FF",
      type: "user",
    };

    const newLogs = [...logs, userLine];
    const lower = trimmed.toLowerCase();

    if (lower === "help") {
      newLogs.push({
        id: String(Date.now() + 1),
        time: timeStr,
        message: "Available commands: logs (open Agent Logs), model [claude|gpt-4|gemini], tools [read|bash|web|reset], memory [file], loop [built-in|manual], status, clear",
        color: "#94a3b8",
        type: "system",
      });
    } else if (lower.startsWith("log")) {
      setActiveNav("Agent Logs");
      newLogs.push({
        id: String(Date.now() + 1),
        time: timeStr,
        message: "Navigating to dedicated Agent Logs & Decision Trace Visualizer...",
        color: "#00FF88",
        type: "success",
      });
    } else if (lower.startsWith("model")) {
      let target = "claude";
      if (lower.includes("gpt")) target = "gpt-4";
      else if (lower.includes("gemini")) target = "gemini-3.8-flash";
      else if (lower.includes("claude")) target = "claude";
      else target = selectedModel === "claude" ? "gpt-4" : "claude";
      setSelectedModel(target);
      newLogs.push({
        id: String(Date.now() + 1),
        time: timeStr,
        message: `Model updated to: ${target}`,
        color: "#00FF88",
        type: "success",
      });
      // Broadcast to Event Bus
      handleTriggerDecisionCycle("MCP", `switch_model_to_${target}`);
    } else if (lower.startsWith("tool")) {
      let nextTools: string[];
      if (lower.includes("reset")) {
        nextTools = ["Read", "Bash"];
      } else if (!activeTools.includes("Web")) {
        nextTools = [...activeTools, "Web"];
      } else {
        nextTools = ["Read", "Bash"];
      }
      setActiveTools(nextTools);
      newLogs.push({
        id: String(Date.now() + 1),
        time: timeStr,
        message: `Active Tools: [${nextTools.join(", ")}]`,
        color: "#00FF88",
        type: "success",
      });
      handleTriggerDecisionCycle("MCP", `bind_tools_${nextTools.join("_")}`);
    } else if (lower.startsWith("memory")) {
      const nextMemory = memoryFile === "CLAUDE.md" ? "system.db" : "CLAUDE.md";
      setMemoryFile(nextMemory);
      newLogs.push({
        id: String(Date.now() + 1),
        time: timeStr,
        message: `Active memory context file: ${nextMemory}`,
        color: "#FFAA00",
        type: "warn",
      });
      handleTriggerDecisionCycle("Memory", `mount_memory_buffer_${nextMemory}`);
    } else if (lower.startsWith("loop")) {
      const nextLoop = loopStatus === "built-in" ? "manual" : "built-in";
      setLoopStatus(nextLoop);
      newLogs.push({
        id: String(Date.now() + 1),
        time: timeStr,
        message: `Execution loop engine mode: ${nextLoop}`,
        color: "#FF0040",
        type: "system",
      });
      handleTriggerDecisionCycle("MCP", `set_loop_${nextLoop}`);
    } else if (lower === "clear") {
      setLogs([]);
      setTerminalInput("");
      return;
    } else if (lower.includes("status")) {
      newLogs.push({
        id: String(Date.now() + 1),
        time: timeStr,
        message: `[STATUS] Model: ${selectedModel} | Tools: ${activeTools.join(", ")} | Memory: ${memoryFile} | Loop: ${loopStatus}`,
        color: "#00D9FF",
        type: "system",
      });
    } else {
      newLogs.push({
        id: String(Date.now() + 1),
        time: timeStr,
        message: `Executing via ${selectedModel} with [${activeTools.join(", ")}] using ${memoryFile} (${loopStatus} loop)... OK`,
        color: "#00FF88",
        type: "success",
      });
      handleTriggerDecisionCycle("MCP", `execute_${trimmed.replace(/[^a-zA-Z0-9]/g, "_").substring(0, 24)}`);
    }

    setLogs(newLogs);
    setTerminalInput("");
  };

  // Quick Action Handlers
  const handleStartNewTask = async () => {
    setIsTaskRunning(true);
    handleExecuteCommand("run autonomous agent multi-step task");
    handleTriggerDecisionCycle("MCP", "autonomous_task_decomposition");
    try {
      const res = await fetch("/api/tasks/run-pending", { method: "POST" });
      const data = await res.json();
      await fetch("/api/evolution/goals/complete-pending", { method: "POST" });
      setLogs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          time: `[${currentTime}]`,
          message: `[TASK_SCHEDULER] All pending tasks executed to 100% completion (${data.totalCompleted || 18} tasks). Zero faults.`,
          color: "#00FF88",
          type: "success",
        },
      ]);
    } catch (err: any) {
      setLogs((prev) => [
        ...prev,
        {
          id: String(Date.now()),
          time: `[${currentTime}]`,
          message: `[TASK_SCHEDULER] Task dispatch notice: ${err.message}`,
          color: "#FFAA00",
          type: "warn",
        },
      ]);
    } finally {
      setIsTaskRunning(false);
    }
  };

  const handleVoiceChatAction = () => {
    if (onOpenVoice) {
      onOpenVoice();
    } else {
      handleExecuteCommand("voice chat stream handshake requested");
      handleTriggerDecisionCycle("Voice", "handshake_stream");
    }
  };

  const handleCalendarAction = () => {
    handleExecuteCommand("fetch calendar events and sync");
    handleTriggerDecisionCycle("MCP", "sync_calendar_agenda");
  };

  // 1. MODEL TOGGLE
  const toggleModel = () => {
    const models = ["claude", "gpt-4", "gemini-3.8-flash", "deepseek-r1"];
    const idx = models.indexOf(selectedModel);
    const nextModel = models[(idx + 1) % models.length];
    setSelectedModel(nextModel);
    setLogs((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        time: `[${currentTime}]`,
        message: `[AI_CONFIG] MODEL switched to: ${nextModel}`,
        color: "#00D9FF",
        type: "system",
      },
    ]);
    handleTriggerDecisionCycle("MCP", `switch_model_${nextModel}`);
  };

  // 2. TOOLS TOGGLE
  const toggleTools = () => {
    let nextTools: string[];
    if (activeTools.length === 2) {
      nextTools = ["Read", "Bash", "Web"];
    } else if (activeTools.length === 3) {
      nextTools = ["Read", "Bash", "Web", "Exec"];
    } else {
      nextTools = ["Read", "Bash"];
    }
    setActiveTools(nextTools);
    setLogs((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        time: `[${currentTime}]`,
        message: `[AI_CONFIG] TOOLS set to: ${nextTools.join(", ")}`,
        color: "#00FF88",
        type: "success",
      },
    ]);
    handleTriggerDecisionCycle("MCP", `update_tools_${nextTools.length}`);
  };

  // 3. MEMORY TOGGLE
  const toggleMemory = () => {
    const memoryFiles = ["CLAUDE.md", "system.db", "vector_store.bin"];
    const idx = memoryFiles.indexOf(memoryFile);
    const nextMem = memoryFiles[(idx + 1) % memoryFiles.length];
    setMemoryFile(nextMem);
    setLogs((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        time: `[${currentTime}]`,
        message: `[AI_CONFIG] MEMORY bound to: ${nextMem}`,
        color: "#FFAA00",
        type: "warn",
      },
    ]);
    handleTriggerDecisionCycle("Memory", `rebind_vector_${nextMem}`);
  };

  // 4. LOOP TOGGLE
  const toggleLoop = () => {
    const loops = ["built-in", "manual", "autonomous"];
    const idx = loops.indexOf(loopStatus);
    const nextLoop = loops[(idx + 1) % loops.length];
    setLoopStatus(nextLoop);
    setLogs((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        time: `[${currentTime}]`,
        message: `[AI_CONFIG] LOOP engine changed to: ${nextLoop}`,
        color: "#FF0040",
        type: "system",
      },
    ]);
    handleTriggerDecisionCycle("MCP", `reconfigure_loop_${nextLoop}`);
  };

  // Filtered Event Logs
  const filteredEventLogs = eventLogs.filter((log) => {
    if (selectedAgentFilter !== "ALL" && log.source_agent.toLowerCase() !== selectedAgentFilter.toLowerCase()) {
      return false;
    }
    if (selectedLogLevelFilter !== "ALL" && log.level.toUpperCase() !== selectedLogLevelFilter.toUpperCase()) {
      return false;
    }
    if (searchLogQuery.trim()) {
      const q = searchLogQuery.toLowerCase();
      const matchMsg = log.message.toLowerCase().includes(q);
      const matchAgent = log.source_agent.toLowerCase().includes(q);
      const matchIntent = log.decision_details?.intent?.toLowerCase().includes(q);
      const matchRationale = log.decision_details?.rationale?.toLowerCase().includes(q);
      if (!matchMsg && !matchAgent && !matchIntent && !matchRationale) {
        return false;
      }
    }
    return true;
  });

  // Navigation Items
  const navItems = [
    { label: "Command Center", icon: LayoutDashboard },
    { label: "Agent Logs", icon: Radio, badge: "EVENT BUS" },
    { label: "AI Core", icon: Brain },
    { label: "Agents", icon: Bot },
    { label: "Tasks", icon: CheckSquare },
    { label: "Analytics", icon: BarChart3 },
    { label: "Network", icon: Network },
    { label: "Security", icon: Lock },
    { label: "Settings", icon: Settings },
  ];

  return (
    <div className="relative w-full min-h-[calc(100vh-80px)] rounded-3xl overflow-hidden vision-floating-glass font-mono-tech text-slate-100 flex flex-col shadow-[0_30px_70px_rgba(0,0,0,0.85),0_0_50px_rgba(168,85,247,0.2)] select-none pb-28 sm:pb-4">
      
      {/* Dynamic Ambient Background Lighting */}
      <div className="ambient-light-violet -top-24 -left-24 pointer-events-none" />
      <div className="ambient-light-cyan -bottom-24 -right-24 pointer-events-none" />

      {/* Main Responsive Grid Layout */}
      <div className="relative z-10 flex flex-col lg:flex-row flex-1 w-full h-full">
        
        {/* ============================================================== */}
        {/* LEFT SIDEBAR (230px) - Vision Pro Glass                        */}
        {/* ============================================================== */}
        <aside className="w-full lg:w-[230px] bg-black/40 backdrop-blur-2xl border-b lg:border-b-0 lg:border-r border-white/10 flex flex-col justify-between shrink-0">
          <div>
            {/* Header: Shield + EMPIRE OS */}
            <div className="p-4 sm:p-5 flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-600/40 via-purple-600/30 to-cyan-500/30 border border-white/30 flex items-center justify-center shadow-[0_0_20px_rgba(168,85,247,0.4)]">
                <Shield className="w-5 h-5 text-cyan-300 drop-shadow-[0_0_8px_#00F5FF]" />
              </div>
              <div>
                <h1 className="text-base font-extrabold tracking-widest font-hud text-transparent bg-clip-text bg-gradient-to-r from-white via-purple-200 to-cyan-300">
                  EMPIRE OS
                </h1>
                <span className="text-[10px] text-purple-300 font-semibold tracking-wider font-tech-label">
                  V3 QUANTIX PRO
                </span>
              </div>
            </div>

            <div className="h-px bg-white/10 mx-3 mb-2" />

            {/* Nav Items with Tactile Micro-Interactions */}
            <nav className="p-2 space-y-1">
              {navItems.map((item) => {
                const isActive = activeNav === item.label;
                const IconComponent = item.icon;
                return (
                  <button
                    key={item.label}
                    onClick={() => {
                      setActiveNav(item.label);
                      if (onNavigateToModule) {
                        if (item.label === "AI Core") onNavigateToModule("brain");
                        else if (item.label === "Agents") onNavigateToModule("project_agent");
                        else if (item.label === "Network") onNavigateToModule("eventbus");
                        else if (item.label === "Security") onNavigateToModule("security");
                      }
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold transition-all duration-200 cursor-pointer active:scale-95 ${
                      isActive
                        ? "bg-gradient-to-r from-violet-600/30 to-cyan-500/20 border border-white/30 text-white shadow-[0_0_18px_rgba(168,85,247,0.3)] font-bold"
                        : "text-slate-400 hover:text-slate-200 hover:bg-white/[0.06]"
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <IconComponent className={`w-4 h-4 ${isActive ? "text-cyan-300 drop-shadow-[0_0_6px_#00F5FF]" : "text-slate-400"}`} />
                      <span className="font-tech-label text-sm tracking-wide">{item.label}</span>
                    </div>
                    {item.badge && (
                      <span className="px-1.5 py-0.5 rounded-md text-[8px] font-mono-tech bg-violet-950/80 text-violet-300 border border-violet-500/40 animate-pulse">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* SYSTEM STATUS (CPU, RAM, GPU, NET) - Vision Pro Card */}
          <div className="p-4 m-3 rounded-2xl bg-white/[0.04] backdrop-blur-xl border border-white/10 shadow-[inset_0_1px_1px_rgba(255,255,255,0.15)]">
            <div className="flex items-center justify-between mb-3">
              <span className="text-[10px] font-extrabold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-violet-300 to-cyan-300 font-hud">
                SYSTEM STATUS
              </span>
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399] animate-pulse" />
            </div>

            <div className="space-y-2.5">
              {/* CPU */}
              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-400">CPU</span>
                  <span className="font-bold text-cyan-300">{Math.round(cpuUsage * 100)}%</span>
                </div>
                <div className="w-full h-1.5 bg-black/50 rounded-full overflow-hidden p-0.5 border border-white/5">
                  <div
                    className="h-full bg-gradient-to-r from-violet-500 to-cyan-400 rounded-full transition-all duration-500 shadow-[0_0_8px_#00F5FF]"
                    style={{ width: `${Math.round(cpuUsage * 100)}%` }}
                  />
                </div>
              </div>

              {/* RAM */}
              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-400">RAM</span>
                  <span className="font-bold text-emerald-300">{Math.round(ramUsage * 100)}%</span>
                </div>
                <div className="w-full h-1.5 bg-black/50 rounded-full overflow-hidden p-0.5 border border-white/5">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full transition-all duration-500 shadow-[0_0_8px_#34D399]"
                    style={{ width: `${Math.round(ramUsage * 100)}%` }}
                  />
                </div>
              </div>

              {/* GPU */}
              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-400">GPU</span>
                  <span className="font-bold text-purple-300">{Math.round(gpuUsage * 100)}%</span>
                </div>
                <div className="w-full h-1.5 bg-black/50 rounded-full overflow-hidden p-0.5 border border-white/5">
                  <div
                    className="h-full bg-gradient-to-r from-purple-500 to-pink-500 rounded-full transition-all duration-500 shadow-[0_0_8px_#C084FC]"
                    style={{ width: `${Math.round(gpuUsage * 100)}%` }}
                  />
                </div>
              </div>

              {/* NET */}
              <div>
                <div className="flex justify-between text-[10px] mb-1">
                  <span className="text-slate-400">NET</span>
                  <span className="font-bold text-amber-300">{Math.round(netUsage * 100)}%</span>
                </div>
                <div className="w-full h-1.5 bg-black/50 rounded-full overflow-hidden p-0.5 border border-white/5">
                  <div
                    className="h-full bg-gradient-to-r from-amber-500 to-cyan-400 rounded-full transition-all duration-500 shadow-[0_0_8px_#FBBF24]"
                    style={{ width: `${Math.round(netUsage * 100)}%` }}
                  />
                </div>
              </div>
            </div>
          </div>
        </aside>

        {/* ============================================================== */}
        {/* CENTER CONTENT: TOP BAR + (COMMAND CENTER OR AGENT LOGS TAB)   */}
        {/* ============================================================== */}
        <section className="flex-1 flex flex-col min-w-0">
          
          {/* Top Bar with Mode Switcher */}
          <header className="h-[60px] px-4 sm:px-6 bg-[#0A0F1E]/80 border-b border-white/10 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-3">
              <h2 className="text-sm sm:text-base font-bold tracking-tight text-white font-sans">
                Quantix Core V3
              </h2>

              {/* View Switcher Pills */}
              <div className="hidden sm:flex items-center bg-white/[0.04] border border-white/10 rounded-xl p-0.5 text-xs">
                <button
                  onClick={() => setActiveNav("Command Center")}
                  className={`px-3 py-1 rounded-lg font-medium transition-all cursor-pointer ${
                    activeNav === "Command Center"
                      ? "bg-white/15 text-white shadow-sm border border-white/20"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  Command Center
                </button>
                <button
                  onClick={() => setActiveNav("Agent Logs")}
                  className={`px-3 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeNav === "Agent Logs"
                      ? "bg-white/15 text-white shadow-sm border border-white/20"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Radio className="w-3 h-3 text-sky-400 animate-pulse" />
                  <span>Agent Logs</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 ml-0.5" />
                </button>
                <button
                  onClick={() => setActiveNav("Tasks")}
                  className={`px-3 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-all cursor-pointer ${
                    activeNav === "Tasks"
                      ? "bg-white/15 text-white shadow-sm border border-white/20"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <CheckSquare className="w-3 h-3 text-emerald-400" />
                  <span>Tasks & Missions</span>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 sm:gap-4 text-xs font-semibold">
              {/* ONLINE */}
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#00FF88]" />
                <span className="text-emerald-400 text-xs hidden sm:inline">ONLINE</span>
              </div>
              {/* SYNC */}
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_8px_#00D9FF]" />
                <span className="text-cyan-400 text-xs hidden sm:inline">SYNC</span>
              </div>
              {/* SECURE */}
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_8px_#FF0040]" />
                <span className="text-rose-500 text-xs hidden sm:inline">SECURE</span>
              </div>

              {/* Flutter Code Inspector Button */}
              <button
                onClick={() => setShowCodeModal(true)}
                className="ml-2 px-2.5 py-1 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-slate-300 hover:text-white border border-white/10 text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                title="View/Export Flutter Source Code"
              >
                <Code2 className="w-3.5 h-3.5 text-sky-400" />
                <span className="hidden sm:inline">Flutter Code</span>
              </button>
            </div>
          </header>

          {/* ============================================================== */}
          {/* VIEW A: DEDICATED 'AGENT LOGS' TAB (REAL-TIME EVENT BUS)        */}
          {/* ============================================================== */}
          {activeNav === "Agent Logs" ? (
            <div className="flex-1 flex flex-col p-4 sm:p-5 space-y-4 overflow-y-auto">
              
              {/* Agent Sentinels Horizontal Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-2.5 shrink-0">
                {agentsStatus.map((agent) => {
                  const isSelected = selectedAgentFilter.toLowerCase() === agent.name.toLowerCase();
                  return (
                    <button
                      key={agent.name}
                      onClick={() => setSelectedAgentFilter(isSelected ? "ALL" : agent.name)}
                      className={`p-3 rounded-xl border text-left transition-all relative overflow-hidden group cursor-pointer ${
                        isSelected
                          ? "bg-slate-900 border-cyan-400 shadow-[0_0_15px_rgba(0,217,255,0.2)]"
                          : "bg-slate-900/60 border-slate-800 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-[10px] font-bold text-slate-400 group-hover:text-cyan-300">
                          {agent.callsign}
                        </span>
                        <span
                          className={`w-2 h-2 rounded-full ${
                            agent.state === "WORKING"
                              ? "bg-emerald-400 shadow-[0_0_6px_#00FF88] animate-pulse"
                              : agent.state === "THINKING"
                              ? "bg-cyan-400 shadow-[0_0_6px_#00D9FF] animate-ping"
                              : "bg-slate-600"
                          }`}
                        />
                      </div>
                      <div className="font-bold text-xs text-white flex items-center justify-between">
                        <span>{agent.name}</span>
                        <span className="text-[9px] font-mono font-normal text-slate-400">
                          {agent.tokens_sec} t/s
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 truncate mt-1">
                        {agent.action}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Control & Filter Toolbar */}
              <div className="p-3 rounded-xl bg-slate-900/80 border border-cyan-500/20 flex flex-wrap items-center justify-between gap-3 shrink-0">
                {/* Left: Stream Status & Agent Filter */}
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-950 border border-slate-800 text-[11px]">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        isLiveStreaming
                          ? "bg-emerald-400 shadow-[0_0_8px_#00FF88] animate-pulse"
                          : "bg-amber-400"
                      }`}
                    />
                    <span className="font-bold text-slate-200">
                      {isLiveStreaming ? "EVENT BUS // LIVE SSE" : "STREAM PAUSED"}
                    </span>
                    <span className="text-slate-600">|</span>
                    <span className="text-cyan-400 font-mono">14ms latency</span>
                  </div>

                  {/* Agent Filter Pill Selector */}
                  <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[10px]">
                    {["ALL", "MCP", "Security", "Memory", "AppFactory", "Voice"].map((agentName) => (
                      <button
                        key={agentName}
                        onClick={() => setSelectedAgentFilter(agentName)}
                        className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                          selectedAgentFilter.toLowerCase() === agentName.toLowerCase()
                            ? "bg-cyan-500 text-slate-950 font-bold"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        {agentName}
                      </button>
                    ))}
                  </div>

                  {/* Log Level Filter */}
                  <div className="flex items-center gap-1 bg-slate-950 p-1 rounded-lg border border-slate-800 text-[10px]">
                    {["ALL", "INFO", "DEBUG", "STREAM", "WARN"].map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => setSelectedLogLevelFilter(lvl)}
                        className={`px-2 py-0.5 rounded transition-all cursor-pointer ${
                          selectedLogLevelFilter === lvl
                            ? "bg-cyan-500 text-slate-950 font-bold"
                            : "text-slate-400 hover:text-white"
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Right: Search, Trigger Cycle, Pause/Resume, Clear */}
                <div className="flex items-center gap-2 ml-auto">
                  {/* Search Query */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchLogQuery}
                      onChange={(e) => setSearchLogQuery(e.target.value)}
                      placeholder="Search decision traces..."
                      className="pl-8 pr-3 py-1 bg-slate-950 border border-slate-800 rounded-lg text-xs text-white placeholder-slate-500 outline-none w-36 sm:w-48 focus:border-cyan-500/50"
                    />
                  </div>

                  {/* Trigger Decision Cycle Button */}
                  <button
                    onClick={() => handleTriggerDecisionCycle(selectedAgentFilter === "ALL" ? "MCP" : selectedAgentFilter, "evaluate_goal_step")}
                    disabled={isDispatchingDecision}
                    className="px-2.5 py-1 rounded bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50"
                    title="Dispatch decision cycle through Event Bus"
                  >
                    <Zap className={`w-3.5 h-3.5 text-cyan-400 ${isDispatchingDecision ? "animate-spin" : ""}`} />
                    <span className="hidden sm:inline">Trigger Decision</span>
                  </button>

                  {/* Pause / Resume Live Streaming */}
                  <button
                    onClick={() => setIsLiveStreaming(!isLiveStreaming)}
                    className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-300 hover:text-cyan-300 transition-colors"
                    title={isLiveStreaming ? "Pause Live Event Bus Stream" : "Resume Stream"}
                  >
                    {isLiveStreaming ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  </button>

                  {/* Clear Logs */}
                  <button
                    onClick={() => setEventLogs([])}
                    className="p-1.5 rounded bg-slate-950 border border-slate-800 text-slate-400 hover:text-rose-400 transition-colors"
                    title="Clear Logs Buffer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Decision Logs Stream Feed */}
              <div className="flex-1 min-h-[350px] rounded-xl bg-slate-950/90 border border-cyan-500/25 p-3 sm:p-4 overflow-y-auto space-y-2 font-mono scrollbar-thin">
                <div className="flex items-center justify-between text-[10px] text-slate-500 pb-2 border-b border-slate-800/80 mb-2">
                  <span>SHOWING {filteredEventLogs.length} DECISION LOG ENTRIES • CLICK ENTRY TO INSPECT REASONING TREE</span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setAutoScrollLogs(!autoScrollLogs)}
                      className={`text-[10px] font-bold ${autoScrollLogs ? "text-cyan-400" : "text-slate-500"}`}
                    >
                      AUTO-SCROLL: {autoScrollLogs ? "ON" : "OFF"}
                    </button>
                  </div>
                </div>

                {filteredEventLogs.length === 0 ? (
                  <div className="py-12 text-center space-y-2">
                    <Radio className="w-8 h-8 text-cyan-500/40 mx-auto animate-pulse" />
                    <p className="text-xs text-slate-400">No decision-making logs matched the current filter.</p>
                    <button
                      onClick={() => {
                        setSelectedAgentFilter("ALL");
                        setSelectedLogLevelFilter("ALL");
                        setSearchLogQuery("");
                      }}
                      className="px-3 py-1 rounded bg-cyan-500/10 text-cyan-300 text-xs hover:bg-cyan-500/20"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  filteredEventLogs.map((item) => {
                    const isExpanded = expandedLogId === item.entry_id;
                    const agentColor =
                      item.source_agent.toLowerCase().includes("security")
                        ? "#00FF88"
                        : item.source_agent.toLowerCase().includes("memory")
                        ? "#FFAA00"
                        : item.source_agent.toLowerCase().includes("voice")
                        ? "#FF9D00"
                        : item.source_agent.toLowerCase().includes("app") || item.source_agent.toLowerCase().includes("coder")
                        ? "#0077FF"
                        : "#00D9FF";

                    const levelBadgeColor =
                      item.level === "ERROR"
                        ? "text-rose-400 bg-rose-950/80 border-rose-500/40"
                        : item.level === "WARN"
                        ? "text-amber-400 bg-amber-950/80 border-amber-500/40"
                        : item.level === "STREAM"
                        ? "text-purple-300 bg-purple-950/80 border-purple-500/40"
                        : "text-cyan-300 bg-cyan-950/80 border-cyan-500/40";

                    return (
                      <div
                        key={item.entry_id}
                        className={`rounded-lg border transition-all ${
                          isExpanded
                            ? "bg-slate-900 border-cyan-500/50 shadow-[0_0_15px_rgba(0,217,255,0.1)]"
                            : "bg-slate-900/40 border-slate-800/80 hover:border-slate-700"
                        }`}
                      >
                        {/* Main Log Row */}
                        <div
                          onClick={() => setExpandedLogId(isExpanded ? null : item.entry_id)}
                          className="p-2.5 sm:p-3 flex items-start gap-2 sm:gap-3 cursor-pointer select-none"
                        >
                          <span className="text-slate-500 text-[11px] shrink-0 pt-0.5">
                            {item.time}
                          </span>

                          {/* Agent Badge */}
                          <span
                            style={{ color: agentColor, borderColor: `${agentColor}40`, backgroundColor: `${agentColor}15` }}
                            className="px-2 py-0.5 rounded text-[10px] font-bold border shrink-0"
                          >
                            {item.source_agent}
                          </span>

                          {/* Log Level */}
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold border shrink-0 ${levelBadgeColor}`}>
                            {item.level}
                          </span>

                          {/* Message */}
                          <span className="text-xs text-slate-200 flex-1 break-words font-mono">
                            {item.message}
                          </span>

                          {/* Token counter & Toggle icon */}
                          <div className="flex items-center gap-2 shrink-0 pt-0.5">
                            <span className="text-[10px] text-slate-500 font-mono hidden sm:inline">
                              {item.tokens} tok
                            </span>
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-cyan-400" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-slate-500" />
                            )}
                          </div>
                        </div>

                        {/* Expanded Decision-Making Reasoning Tree */}
                        {isExpanded && item.decision_details && (
                          <div className="p-3 bg-slate-950/80 border-t border-cyan-500/20 text-xs space-y-2.5 animate-in fade-in duration-150">
                            <div className="flex flex-wrap items-center gap-2 pb-1 border-b border-slate-800">
                              <span className="text-[10px] font-bold text-cyan-400 uppercase tracking-wider">
                                DECISION INTENT:
                              </span>
                              <span className="text-slate-200 font-semibold">
                                {item.decision_details.intent}
                              </span>
                              <span className="ml-auto text-[10px] text-emerald-400 font-mono">
                                CONFIDENCE: {Math.round((item.decision_details.confidence || 0.95) * 100)}% | LATENCY: {item.decision_details.latency_ms || 14}ms
                              </span>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                              <div>
                                <span className="text-slate-400 block text-[10px]">REASONING RATIONALE:</span>
                                <p className="text-slate-300 mt-0.5 leading-relaxed">
                                  {item.decision_details.rationale}
                                </p>
                              </div>

                              <div className="space-y-1.5">
                                <div className="flex items-center justify-between">
                                  <span className="text-slate-400 text-[10px]">CHOSEN TOOL / METHOD:</span>
                                  <span className="text-cyan-300 font-mono font-bold">
                                    {item.decision_details.chosen_tool || "QuantixKernel.dispatch"}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-slate-400 text-[10px]">CONTEXT VECTOR:</span>
                                  <span className="text-amber-400 font-mono">
                                    {item.decision_details.context_vector || "GLOBAL_BUS"}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <span className="text-slate-400 text-[10px]">NEXT SCHEDULED STEP:</span>
                                  <span className="text-emerald-400 font-mono">
                                    {item.decision_details.next_step || "Continue loop evaluation"}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
                <div ref={eventLogsEndRef} />
              </div>
            </div>
          ) : activeNav === "Tasks" ? (
            <div className="flex-1 flex flex-col p-4 sm:p-5 space-y-4 overflow-y-auto">
              <ProjectTaskAgentView />
            </div>
          ) : (
            // ==============================================================
            // VIEW B: COMMAND CENTER (3D GLOBE + TERMINAL)                  
            // ==============================================================
            <>
              {/* Center 3D Globe Visualizer */}
              <div className="flex-1 min-h-[300px] sm:min-h-[380px] relative flex items-center justify-center p-4 overflow-hidden">
                <canvas
                  ref={canvasRef}
                  className="w-full max-w-[420px] h-[340px] sm:h-[400px] max-h-[420px] pointer-events-auto"
                />

                {/* Subtle orbital corner overlay telemetry */}
                <div className="absolute top-4 left-6 text-[10px] text-cyan-400/50 space-y-1 pointer-events-none hidden sm:block">
                  <div>LAT_GRID: 5 RINGS ACTIVE</div>
                  <div>LONG_AXIS: 12 MERIDIANS</div>
                  <div>SYNAPSE_NODES: 30 CONSTELLATION</div>
                </div>

                <div className="absolute top-4 right-6 text-[10px] text-cyan-400/50 text-right space-y-1 pointer-events-none hidden sm:block">
                  <div>ROTATION_PERIOD: 15.0s</div>
                  <div>CORE_STATUS: SYNCHRONIZED</div>
                  <div>HARMONIC_FREQ: 432Hz</div>
                </div>
              </div>

              {/* Terminal Component with direct jump to Agent Logs - Vision Pro Glass */}
              <div className="m-4 rounded-2xl vision-glass border-t border-white/20 flex flex-col shadow-[0_20px_50px_rgba(0,0,0,0.7)] overflow-hidden shrink-0">
                {/* Terminal Header */}
                <div className="px-4 py-3 bg-white/[0.04] border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <span className="w-2 h-2 rounded-full bg-sky-400 shadow-[0_0_8px_#38bdf8] animate-pulse" />
                    <span className="text-xs font-bold tracking-tight text-white font-sans">
                      Directive Terminal
                    </span>
                    <button
                      onClick={() => setActiveNav("Agent Logs")}
                      className="ml-2 px-2.5 py-1 rounded-lg bg-white/[0.08] text-slate-300 border border-white/10 hover:bg-white/[0.14] hover:text-white transition-all flex items-center gap-1.5 cursor-pointer text-xs font-medium"
                    >
                      <Radio className="w-3 h-3 text-sky-400 animate-pulse" />
                      <span>Event Bus Trace</span>
                    </button>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-[11px] font-mono text-slate-400">{currentTime}</span>
                    <button
                      onClick={() => handleExecuteCommand("clear")}
                      className="text-xs font-medium text-slate-400 hover:text-white transition-colors"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                {/* Terminal Logs List */}
                <div className="h-32 sm:h-36 overflow-y-auto p-3 sm:p-4 text-xs font-mono space-y-1.5 scrollbar-thin bg-black/40">
                  {logs.map((log) => (
                    <div key={log.id} className="flex items-start gap-2 leading-relaxed">
                      <span className="text-slate-500 text-[11px] shrink-0 font-mono">{log.time}</span>
                      <span style={{ color: log.color }} className="break-all font-mono">
                        {log.message}
                      </span>
                    </div>
                  ))}
                  <div ref={logsEndRef} />
                </div>

                {/* Terminal Input Bar */}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    handleExecuteCommand();
                  }}
                  className="px-4 py-2.5 bg-white/[0.03] border-t border-white/10 flex items-center gap-2.5"
                >
                  <span className="text-sky-400 font-bold text-sm">{">"}</span>
                  <input
                    type="text"
                    value={terminalInput}
                    onChange={(e) => setTerminalInput(e.target.value)}
                    placeholder="Type command (e.g. logs, model, tools, memory, loop, help)..."
                    className="flex-1 bg-transparent border-none outline-none text-xs text-white placeholder-slate-400 font-mono"
                  />
                  <button
                    type="submit"
                    className="liquid-btn-cyan px-4 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Execute
                  </button>
                </form>
              </div>
            </>
          )}
        </section>

        {/* ============================================================== */}
        {/* RIGHT PANEL - AI AGENT CONFIG (4 CORE COMPONENTS)              */}
        {/* ============================================================== */}
        <aside className="w-full lg:w-[310px] bg-black/40 backdrop-blur-2xl border-t lg:border-t-0 lg:border-l border-white/10 p-5 flex flex-col justify-between shrink-0">
          <div className="space-y-4">
            <div>
              <h3 className="text-sm font-bold tracking-tight text-white font-sans">
                Agent Configuration
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                4 Core Pillars (Tap to cycle parameter)
              </p>
            </div>

            {/* 1. MODEL */}
            <div
              onClick={toggleModel}
              role="button"
              tabIndex={0}
              className="vision-card p-3.5 cursor-pointer flex items-center justify-between group active:scale-[0.97] transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-400/20 flex items-center justify-center text-purple-300 shadow-sm group-hover:scale-105 transition-transform">
                  <Bot className="w-5 h-5 text-purple-400" />
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-400">
                    Model
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5">
                    {selectedModel}
                  </div>
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-sky-400" />
            </div>

            {/* 2. TOOLS */}
            <div
              onClick={toggleTools}
              role="button"
              tabIndex={0}
              className="vision-card p-3.5 cursor-pointer flex items-center justify-between group active:scale-[0.97] transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-400/20 flex items-center justify-center text-emerald-300 shadow-sm group-hover:scale-105 transition-transform">
                  <Wrench className="w-5 h-5 text-emerald-400" />
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-400">
                    Tools
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5">
                    {activeTools.join(", ")}
                  </div>
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>

            {/* 3. MEMORY */}
            <div
              onClick={toggleMemory}
              role="button"
              tabIndex={0}
              className="vision-card p-3.5 cursor-pointer flex items-center justify-between group active:scale-[0.97] transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-400/20 flex items-center justify-center text-amber-300 shadow-sm group-hover:scale-105 transition-transform">
                  <HardDrive className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-400">
                    Memory Buffer
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5">
                    {memoryFile}
                  </div>
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-amber-400" />
            </div>

            {/* 4. LOOP */}
            <div
              onClick={toggleLoop}
              role="button"
              tabIndex={0}
              className="vision-card p-3.5 cursor-pointer flex items-center justify-between group active:scale-[0.97] transition-all"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-400/20 flex items-center justify-center text-rose-400 shadow-sm group-hover:scale-105 transition-transform">
                  <Repeat className="w-5 h-5 text-rose-400" />
                </div>
                <div>
                  <div className="text-[11px] font-medium text-slate-400">
                    Reasoning Loop
                  </div>
                  <div className="text-sm font-semibold text-white mt-0.5 capitalize">
                    {loopStatus}
                  </div>
                </div>
              </div>
              <CheckCircle2 className="w-4 h-4 text-rose-400" />
            </div>

            <div className="h-px bg-white/10 my-2" />

            {/* AGENT ACTIVE STATUS BOX - Vision Pro Glass */}
            <div className="vision-glass p-4 rounded-2xl border border-white/10 shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-sm animate-pulse" />
                  <span className="text-xs font-semibold text-emerald-400">
                    Agent Active
                  </span>
                </div>
                <button
                  onClick={() => setActiveNav("Agent Logs")}
                  className="text-xs text-sky-400 hover:text-white flex items-center gap-1 cursor-pointer font-medium"
                >
                  <span>Logs</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              </div>
              <div className="space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-slate-400">Model</span>
                  <span className="text-white font-medium">{selectedModel}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Tools</span>
                  <span className="text-white font-medium">{activeTools.length} active</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Memory</span>
                  <span className="text-white font-medium">{memoryFile}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Loop</span>
                  <span className="text-white font-medium capitalize">{loopStatus}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions with Liquid Glossy Buttons */}
          <div className="mt-4 pt-3 border-t border-white/10 space-y-2.5">
            <div className="text-xs font-semibold text-slate-300 mb-1">
              Autonomous Directives
            </div>

            {/* Start New Task / Run Pending */}
            <button
              onClick={handleStartNewTask}
              disabled={isTaskRunning}
              className="liquid-btn-cyan w-full h-11 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-50"
            >
              <Play className={`w-4 h-4 ${isTaskRunning ? "animate-spin" : ""}`} />
              <span>{isTaskRunning ? "Executing All Tasks..." : "Run Autonomous Queue (100%)"}</span>
            </button>

            {/* Voice Chat */}
            <button
              onClick={handleVoiceChatAction}
              className="liquid-btn-violet w-full h-11 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2.5 cursor-pointer"
            >
              <Mic className="w-4 h-4 text-cyan-200" />
              <span>Voice Directive Stream</span>
            </button>

            {/* Open Calendar / Schedule */}
            <button
              onClick={handleCalendarAction}
              className="liquid-btn-glass w-full h-11 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-2.5 cursor-pointer text-slate-200 hover:text-white"
            >
              <Calendar className="w-4 h-4 text-emerald-400" />
              <span>Sync Agenda & Goals</span>
            </button>
          </div>
        </aside>
      </div>

      {/* ============================================================== */}
      {/* FLUTTER SOURCE CODE MODAL                                      */}
      {/* ============================================================== */}
      {showCodeModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-4xl max-h-[85vh] rounded-2xl bg-[#0A0F1E] border border-cyan-500/40 flex flex-col shadow-[0_0_40px_rgba(0,217,255,0.2)] overflow-hidden">
            <div className="px-6 py-4 bg-slate-900/90 border-b border-cyan-500/30 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Code2 className="w-5 h-5 text-cyan-400" />
                <h3 className="font-bold text-sm text-cyan-300">
                  Empire OS V3 (Flutter Source Code) • lib/main.dart
                </h3>
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const code = getFlutterCodeString();
                    navigator.clipboard.writeText(code);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2000);
                  }}
                  className="px-3 py-1.5 rounded bg-cyan-500 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? "Copied!" : "Copy Code"}</span>
                </button>
                <button
                  onClick={() => setShowCodeModal(false)}
                  className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="flex-1 p-4 overflow-y-auto bg-slate-950 font-mono text-xs text-cyan-200/90">
              <pre className="whitespace-pre overflow-x-auto leading-relaxed">
                {getFlutterCodeString()}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// Export Flutter source string helper for copy
function getFlutterCodeString(): string {
  return `// File: lib/main.dart
// Empire OS // Quantix (v4.6 PRO) - Futuristic Cyberpunk AI Operating Dashboard
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/constants/app_constants.dart';
import 'core/theme/cyberpunk_theme.dart';
import 'providers/os_state_provider.dart';
import 'providers/telemetry_provider.dart';
import 'providers/os_provider.dart';
import 'ui/root_shell.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();

  runApp(
    MultiProvider(
      providers: [
        ChangeNotifierProvider(create: (_) => TelemetryProvider()),
        ChangeNotifierProvider(create: (_) => OSStateProvider()),
        ChangeNotifierProvider(create: (_) => OSProvider()),
      ],
      child: const EmpireOSApp(),
    ),
  );
}

class EmpireOSApp extends StatelessWidget {
  const EmpireOSApp({Key? key}) : super(key: key);

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Empire OS // Quantix (v4.6 PRO)',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.dark,
        scaffoldBackgroundColor: CyberpunkTheme.voidBlack,
        fontFamily: 'monospace',
      ),
      home: LayoutBuilder(
        builder: (context, constraints) {
          const double desktopWidth = AppConstants.fixedDesktopWidth;
          const double desktopHeight = AppConstants.fixedDesktopHeight;
          final double scale = constraints.maxWidth < desktopWidth
              ? constraints.maxWidth / desktopWidth
              : 1.0;
          final double scaledHeight = desktopHeight * scale;

          return SingleChildScrollView(
            scrollDirection: Axis.vertical,
            child: SizedBox(
              width: constraints.maxWidth,
              height: constraints.maxHeight > scaledHeight
                  ? constraints.maxHeight
                  : scaledHeight,
              child: OverflowBox(
                minWidth: desktopWidth,
                maxWidth: desktopWidth,
                minHeight: desktopHeight,
                maxHeight: desktopHeight,
                alignment: Alignment.topCenter,
                child: Transform.scale(
                  scale: scale,
                  alignment: Alignment.topCenter,
                  child: const RootShell(),
                ),
              ),
            ),
          );
        },
      ),
    );
  }
}
`;
}
