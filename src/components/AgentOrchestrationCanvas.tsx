// File: src/components/AgentOrchestrationCanvas.tsx
import React, { useState, useRef, useEffect } from "react";
import { 
  Bot, 
  Cpu, 
  Play, 
  Pause, 
  RotateCw, 
  Plus, 
  Trash2, 
  Settings, 
  Activity, 
  Terminal, 
  Zap, 
  CheckCircle2, 
  AlertCircle, 
  Workflow, 
  Sliders, 
  Layers, 
  Radio,
  FileCode,
  BarChart3,
  MessageSquare,
  ArrowRight,
  ShieldAlert,
  Sparkles
} from "lucide-react";

export interface AgentNode {
  id: string;
  name: string;
  type: "FRONT_DESK" | "CODE_GENERATOR" | "DATA_ANALYZER" | "TASK_AUTOMATION" | "SECURITY_SENTINEL";
  x: number;
  y: number;
  status: "IDLE" | "RUNNING" | "SYNCING" | "ERROR" | "COMPLETED";
  loadPercent: number;
  tokensProcessed: number;
  model: string;
  description: string;
  connectedTo: string[]; // target node IDs
}

const INITIAL_NODES: AgentNode[] = [
  {
    id: "node_front_desk",
    name: "Front Desk Router",
    type: "FRONT_DESK",
    x: 80,
    y: 160,
    status: "COMPLETED",
    loadPercent: 24,
    tokensProcessed: 1420,
    model: "gemini-3.8-flash",
    description: "Ingests raw natural language prompts, classifies intent, and dispatches execution tokens.",
    connectedTo: ["node_code_gen", "node_data_analyzer"],
  },
  {
    id: "node_code_gen",
    name: "Code Generator Sentinel",
    type: "CODE_GENERATOR",
    x: 380,
    y: 80,
    status: "RUNNING",
    loadPercent: 88,
    tokensProcessed: 12450,
    model: "groq-llama-3.3-70b",
    description: "Synthesizes TypeScript, React components, and microkernel server routes at ~850 tok/sec.",
    connectedTo: ["node_task_auto"],
  },
  {
    id: "node_data_analyzer",
    name: "Data Analyzer Core",
    type: "DATA_ANALYZER",
    x: 380,
    y: 280,
    status: "SYNCING",
    loadPercent: 52,
    tokensProcessed: 6890,
    model: "gemini-3.8-flash",
    description: "Evaluates telemetry matrices, query optimizations, and semantic embeddings.",
    connectedTo: ["node_task_auto"],
  },
  {
    id: "node_task_auto",
    name: "Task Automation Engine",
    type: "TASK_AUTOMATION",
    x: 680,
    y: 180,
    status: "IDLE",
    loadPercent: 12,
    tokensProcessed: 3100,
    model: "empire-neural-v3",
    description: "Coordinates sprint backlogs, automated gRPC event triggers, and deployment handoffs.",
    connectedTo: [],
  },
];

export const AgentOrchestrationCanvas: React.FC = () => {
  const [nodes, setNodes] = useState<AgentNode[]>(INITIAL_NODES);
  const [selectedNodeId, setSelectedNodeId] = useState<string>("node_code_gen");
  const [isExecutingWorkflow, setIsExecutingWorkflow] = useState<boolean>(false);
  const [workflowLogs, setWorkflowLogs] = useState<string[]>([
    "SYS_INIT: Multi-agent orchestration mesh active.",
    "ROUTER: Front Desk ingestion pipeline ready on port 3000.",
    "LPU_BRIDGE: Groq hardware acceleration online (~850 tok/sec)."
  ]);
  const [draggingNodeId, setDraggingNodeId] = useState<string | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [connectingSourceId, setConnectingSourceId] = useState<string | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);

  const selectedNode = nodes.find(n => n.id === selectedNodeId) || nodes[0];

  // Dragging logic for nodes
  const handleMouseDownNode = (e: React.MouseEvent, nodeId: string) => {
    e.stopPropagation();
    const node = nodes.find(n => n.id === nodeId);
    if (!node || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    setDraggingNodeId(nodeId);
    setDragOffset({
      x: (e.clientX - rect.left) - node.x,
      y: (e.clientY - rect.top) - node.y,
    });
    setSelectedNodeId(nodeId);
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!draggingNodeId || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const newX = Math.max(20, Math.min(rect.width - 200, (e.clientX - rect.left) - dragOffset.x));
    const newY = Math.max(20, Math.min(rect.height - 140, (e.clientY - rect.top) - dragOffset.y));

    setNodes(prev => prev.map(n => n.id === draggingNodeId ? { ...n, x: newX, y: newY } : n));
  };

  const handleMouseUp = () => {
    setDraggingNodeId(null);
  };

  // Add new agent node
  const handleAddAgent = (type: AgentNode["type"]) => {
    const names: Record<AgentNode["type"], string> = {
      FRONT_DESK: "Ingress Router",
      CODE_GENERATOR: "Code Synthesizer",
      DATA_ANALYZER: "Telemetry Analyzer",
      TASK_AUTOMATION: "Workflow Automator",
      SECURITY_SENTINEL: "Zero-Trust Sentinel",
    };
    const newId = `node_${Date.now()}`;
    const newNode: AgentNode = {
      id: newId,
      name: names[type] || "Custom Agent",
      type,
      x: 250 + Math.random() * 200,
      y: 120 + Math.random() * 150,
      status: "IDLE",
      loadPercent: Math.floor(Math.random() * 30),
      tokensProcessed: 0,
      model: "gemini-3.8-flash",
      description: "Dynamically provisioned agent node in the orchestration cluster.",
      connectedTo: [],
    };
    setNodes(prev => [...prev, newNode]);
    setSelectedNodeId(newId);
    setWorkflowLogs(prev => [`NODE_PROVISION: Added ${newNode.name} (${type}) to mesh.`, ...prev.slice(0, 30)]);
  };

  // Delete node
  const handleDeleteNode = (nodeId: string) => {
    setNodes(prev => prev.filter(n => n.id !== nodeId).map(n => ({
      ...n,
      connectedTo: n.connectedTo.filter(id => id !== nodeId)
    })));
    if (selectedNodeId === nodeId) {
      const remaining = nodes.filter(n => n.id !== nodeId);
      if (remaining.length > 0) setSelectedNodeId(remaining[0].id);
    }
    setWorkflowLogs(prev => [`NODE_DELETE: Removed agent node ${nodeId} from topology.`, ...prev.slice(0, 30)]);
  };

  // Run execution pipeline simulation
  const handleRunPipeline = () => {
    if (isExecutingWorkflow) return;
    setIsExecutingWorkflow(true);
    setWorkflowLogs(prev => ["PIPELINE_START: Executing end-to-end agent workflow...", ...prev]);

    // Animate statuses
    setNodes(prev => prev.map(n => ({ ...n, status: "RUNNING", loadPercent: Math.min(95, n.loadPercent + 30) })));

    setTimeout(() => {
      setNodes(prev => prev.map(n => ({ 
        ...n, 
        status: "COMPLETED", 
        tokensProcessed: n.tokensProcessed + Math.floor(Math.random() * 2000 + 500),
        loadPercent: Math.floor(Math.random() * 25 + 10)
      })));
      setIsExecutingWorkflow(false);
      setWorkflowLogs(prev => [
        `PIPELINE_SUCCESS: All ${nodes.length} agent nodes synchronized with zero violations.`,
        ...prev.slice(0, 30)
      ]);
    }, 2500);
  };

  // Connect two nodes
  const handleStartConnect = (nodeId: string) => {
    if (!connectingSourceId) {
      setConnectingSourceId(nodeId);
      setWorkflowLogs(prev => [`CONNECT: Click target node to link from ${nodes.find(n => n.id === nodeId)?.name}...`, ...prev]);
    } else {
      if (connectingSourceId !== nodeId) {
        setNodes(prev => prev.map(n => {
          if (n.id === connectingSourceId && !n.connectedTo.includes(nodeId)) {
            return { ...n, connectedTo: [...n.connectedTo, nodeId] };
          }
          return n;
        }));
        setWorkflowLogs(prev => [`LINK_ESTABLISHED: Connected ${connectingSourceId} -> ${nodeId}`, ...prev]);
      }
      setConnectingSourceId(null);
    }
  };

  const getNodeIcon = (type: AgentNode["type"]) => {
    switch (type) {
      case "FRONT_DESK": return <MessageSquare className="w-4 h-4 text-cyan-400" />;
      case "CODE_GENERATOR": return <FileCode className="w-4 h-4 text-emerald-400" />;
      case "DATA_ANALYZER": return <BarChart3 className="w-4 h-4 text-amber-400" />;
      case "TASK_AUTOMATION": return <Workflow className="w-4 h-4 text-purple-400" />;
      case "SECURITY_SENTINEL": return <ShieldAlert className="w-4 h-4 text-rose-400" />;
      default: return <Bot className="w-4 h-4 text-cyan-400" />;
    }
  };

  const getStatusBadge = (status: AgentNode["status"]) => {
    switch (status) {
      case "RUNNING": return <span className="text-amber-400 flex items-center gap-1"><RotateCw className="w-3 h-3 animate-spin" /> RUNNING</span>;
      case "SYNCING": return <span className="text-cyan-400 flex items-center gap-1"><RotateCw className="w-3 h-3 animate-spin" /> SYNCING</span>;
      case "COMPLETED": return <span className="text-emerald-400 flex items-center gap-1"><CheckCircle2 className="w-3 h-3" /> READY</span>;
      case "ERROR": return <span className="text-rose-400 flex items-center gap-1"><AlertCircle className="w-3 h-3" /> FAULT</span>;
      default: return <span className="text-slate-400">IDLE</span>;
    }
  };

  return (
    <div className="space-y-6">
      
      {/* Header Banner */}
      <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-400 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(0,229,255,0.3)] shrink-0">
            <Workflow className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold font-hud text-slate-100 flex items-center gap-2">
              <span>AGENT ORCHESTRATION & WORKFLOW CANVAS</span>
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                QUANTIX MESH v3.2
              </span>
            </h3>
            <p className="text-xs font-mono text-slate-400">
              Interactive node-based multi-agent pipeline with dynamic bezier curves, live telemetry, and zero-trust execution.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => handleAddAgent("CODE_GENERATOR")}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 text-xs font-mono flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>Add Coder</span>
            </button>
            <button
              onClick={() => handleAddAgent("DATA_ANALYZER")}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-amber-300 text-xs font-mono flex items-center gap-1"
            >
              <Plus className="w-3 h-3" />
              <span>Add Analyzer</span>
            </button>
          </div>

          <button
            onClick={handleRunPipeline}
            disabled={isExecutingWorkflow}
            className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-hud text-xs font-extrabold transition-all flex items-center gap-2 shadow-[0_0_20px_rgba(0,229,255,0.4)] disabled:opacity-50"
          >
            <Play className={`w-4 h-4 ${isExecutingWorkflow ? "animate-pulse" : ""}`} />
            <span>{isExecutingWorkflow ? "RUNNING PIPELINE..." : "EXECUTE WORKFLOW"}</span>
          </button>
        </div>
      </div>

      {/* Main Grid: Interactive Canvas (Left/Center) + HUD Telemetry Panel (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Workflow Visual Canvas */}
        <div 
          ref={canvasRef}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          className="lg:col-span-8 cyber-card rounded-2xl border border-cyan-500/30 bg-slate-950 relative h-[520px] overflow-hidden select-none shadow-[0_0_30px_rgba(0,229,255,0.08)] flex flex-col"
        >
          {/* Cyberpunk Grid Background */}
          <div className="absolute inset-0 pointer-events-none opacity-25 bg-[radial-gradient(#00E5FF_1px,transparent_1px)] [background-size:32px_32px]" />

          {/* Canvas Toolbar / Status bar */}
          <div className="absolute top-3 inset-x-3 z-20 flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/80 backdrop-blur-md border border-slate-800 text-xs font-mono">
            <div className="flex items-center gap-2 text-cyan-400">
              <Activity className="w-3.5 h-3.5 animate-pulse" />
              <span>TOPOLOGY MESH: {nodes.length} Active Nodes • {nodes.reduce((acc, n) => acc + n.connectedTo.length, 0)} Links</span>
            </div>
            <div className="text-[10px] text-slate-400 hidden sm:block">
              {connectingSourceId ? "⚠️ CLICK TARGET NODE TO CONNECT" : "DRAG NODES TO ARRANGE • CLICK TO INSPECT"}
            </div>
          </div>

          {/* SVG Connection Curves Layer */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
            <defs>
              <linearGradient id="cyberGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.8" />
                <stop offset="100%" stopColor="#7CFFB2" stopOpacity="0.8" />
              </linearGradient>
            </defs>
            {nodes.map(sourceNode => {
              return sourceNode.connectedTo.map(targetId => {
                const targetNode = nodes.find(n => n.id === targetId);
                if (!targetNode) return null;

                // Compute control points for smooth bezier curve
                const startX = sourceNode.x + 140; // node width approx 180, center offset
                const startY = sourceNode.y + 40;
                const endX = targetNode.x;
                const endY = targetNode.y + 40;
                const dx = Math.abs(endX - startX) * 0.5;

                const pathData = `M ${startX} ${startY} C ${startX + dx} ${startY}, ${endX - dx} ${endY}, ${endX} ${endY}`;

                return (
                  <g key={`${sourceNode.id}-${targetId}`}>
                    <path
                      d={pathData}
                      fill="none"
                      stroke="url(#cyberGradient)"
                      strokeWidth="2.5"
                      strokeDasharray={isExecutingWorkflow ? "6 4" : "none"}
                      className={isExecutingWorkflow ? "animate-pulse" : ""}
                    />
                    <circle cx={(startX + endX) / 2} cy={(startY + endY) / 2} r="3" fill="#00E5FF" />
                  </g>
                );
              });
            })}
          </svg>

          {/* Draggable Agent Nodes */}
          <div className="absolute inset-0 z-20">
            {nodes.map(node => {
              const isSelected = node.id === selectedNodeId;
              const isConnecting = connectingSourceId === node.id;
              return (
                <div
                  key={node.id}
                  onMouseDown={(e) => handleMouseDownNode(e, node.id)}
                  onClick={() => setSelectedNodeId(node.id)}
                  style={{ transform: `translate(${node.x}px, ${node.y}px)` }}
                  className={`absolute w-[200px] rounded-xl border p-3.5 cursor-move transition-shadow backdrop-blur-md ${
                    isSelected
                      ? "bg-slate-900/95 border-cyan-400 shadow-[0_0_25px_rgba(0,229,255,0.35)] ring-1 ring-cyan-400"
                      : isConnecting
                      ? "bg-purple-950/90 border-purple-400 shadow-[0_0_20px_rgba(168,85,247,0.4)] animate-pulse"
                      : "bg-slate-950/90 border-slate-800 hover:border-slate-700 shadow-lg"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div className="p-1.5 rounded-lg bg-slate-900 border border-slate-800">
                        {getNodeIcon(node.type)}
                      </div>
                      <span className="text-xs font-hud font-bold text-slate-100 truncate max-w-[110px]" title={node.name}>
                        {node.name}
                      </span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartConnect(node.id);
                      }}
                      className={`p-1 rounded text-[10px] font-mono border transition-all ${
                        isConnecting 
                          ? "bg-purple-600 text-white border-purple-400" 
                          : "bg-slate-900 text-cyan-400 border-slate-700 hover:border-cyan-500"
                      }`}
                      title="Connect node to another"
                    >
                      🔗
                    </button>
                  </div>

                  <div className="space-y-1.5 font-mono text-[10px]">
                    <div className="flex justify-between text-slate-400">
                      <span>Status:</span>
                      <span className="font-bold">{getStatusBadge(node.status)}</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Load:</span>
                      <span className="text-cyan-300">{node.loadPercent}%</span>
                    </div>
                    {/* Load progress bar */}
                    <div className="w-full bg-slate-900 rounded-full h-1 overflow-hidden">
                      <div 
                        className="bg-cyan-400 h-full transition-all duration-300" 
                        style={{ width: `${node.loadPercent}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Canvas Bottom Instructions */}
          <div className="absolute bottom-3 inset-x-3 z-20 flex items-center justify-between px-3 py-2 rounded-xl bg-slate-900/80 backdrop-blur-md border border-slate-800 text-[10px] font-mono text-slate-400">
            <span>TIP: Click link icon (🔗) on node A then node B to create data pipeline.</span>
            <span className="text-cyan-400">QUANTIX MESH SECURE</span>
          </div>

        </div>

        {/* Cyberpunk HUD Telemetry & Node Inspector Panel */}
        <div className="lg:col-span-4 cyber-card p-5 rounded-2xl border border-cyan-500/30 bg-slate-950 space-y-5">
          
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-cyan-400" />
              <h4 className="text-xs font-hud font-bold text-slate-100 uppercase tracking-wider">
                NODE INSPECTOR & TELEMETRY
              </h4>
            </div>
            <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-500/30">
              {selectedNode.id}
            </span>
          </div>

          {/* Selected Node Details */}
          <div className="space-y-3 font-mono text-xs">
            <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-400 font-bold">AGENT NAME:</span>
                <span className="text-cyan-300 font-bold">{selectedNode.name}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Model Engine:</span>
                <span className="text-emerald-400">{selectedNode.model}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Tokens Processed:</span>
                <span className="text-amber-300">{selectedNode.tokensProcessed.toLocaleString()} tok</span>
              </div>
              <p className="text-[11px] text-slate-300 pt-2 border-t border-slate-800/80 leading-relaxed">
                {selectedNode.description}
              </p>
            </div>

            {/* Quick Action Controls for Selected Node */}
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setNodes(prev => prev.map(n => n.id === selectedNode.id ? { ...n, status: "RUNNING", loadPercent: 90 } : n));
                  setTimeout(() => {
                    setNodes(prev => prev.map(n => n.id === selectedNode.id ? { ...n, status: "COMPLETED", loadPercent: 15 } : n));
                  }, 1200);
                }}
                className="px-3 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 font-hud text-xs font-bold transition-all border border-cyan-500/40 flex items-center justify-center gap-1.5"
              >
                <Zap className="w-3.5 h-3.5" />
                <span>TEST NODE</span>
              </button>

              <button
                onClick={() => handleDeleteNode(selectedNode.id)}
                className="px-3 py-2 rounded-xl bg-rose-950/40 hover:bg-rose-900 text-rose-300 font-hud text-xs font-bold transition-all border border-rose-500/40 flex items-center justify-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>REMOVE</span>
              </button>
            </div>
          </div>

          {/* Live Execution Console Logs */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
              <span className="flex items-center gap-1.5 text-cyan-400">
                <Terminal className="w-3.5 h-3.5" />
                <span>MESH EXECUTION STREAM</span>
              </span>
              <span className="text-emerald-400">LIVE</span>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 h-[160px] overflow-y-auto space-y-1.5 font-mono text-[10px] text-slate-300 no-scrollbar">
              {workflowLogs.map((log, i) => (
                <div key={i} className="leading-relaxed border-b border-slate-800/50 pb-1">
                  <span className="text-cyan-400 font-bold">[{new Date().toLocaleTimeString()}]</span> {log}
                </div>
              ))}
            </div>
          </div>

          {/* Quantix Analytics Summary */}
          <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2 text-xs font-mono">
            <div className="flex items-center justify-between text-slate-400">
              <span>Cluster Throughput:</span>
              <span className="text-emerald-400 font-bold">~850 tok/sec</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Active Sentinel Threads:</span>
              <span className="text-cyan-300 font-bold">{nodes.length} Nodes</span>
            </div>
            <div className="flex items-center justify-between text-slate-400">
              <span>Zero-Trust Enclave:</span>
              <span className="text-emerald-400 font-bold">VERIFIED</span>
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
