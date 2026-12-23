import React, { useState, useEffect, useRef } from "react";
import { 
  Hexagon, 
  BrainCircuit, 
  Sparkles, 
  Cpu, 
  Layers, 
  Activity, 
  Sliders, 
  ZoomIn, 
  ZoomOut, 
  RotateCcw, 
  Search, 
  CheckCircle,
  Database,
  Shield,
  Radio,
  Share2
} from "lucide-react";

export interface SynapseNode {
  id: string;
  label: string;
  cluster: "Core AI" | "Avionics" | "Industry NetSec" | "Spatial CAD" | "Persistence";
  description: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  connections: string[];
  pulseOffset: number;
}

const INITIAL_NODES: SynapseNode[] = [
  { id: "brain_core", label: "QUANTIX BRAIN V3", cluster: "Core AI", description: "Multi-model reasoning coordinator with hierarchical plan generator.", x: 0, y: 0, vx: 0.1, vy: 0.1, connections: ["ollama_engine", "groq_pipeline", "jarvis_bus"], pulseOffset: 0 },
  { id: "ollama_engine", label: "OLLAMA ENGINE", cluster: "Core AI", description: "Local offline LLM microkernel running on localhost:11434 with zero-data leak.", x: -140, y: -70, vx: -0.15, vy: 0.1, connections: ["brain_core", "hybrid_cache"], pulseOffset: 1.2 },
  { id: "groq_pipeline", label: "GROQ LPU PIPELINE", cluster: "Core AI", description: "Ultra-high speed 850 token/s inference router with sub-10ms latency.", x: 140, y: -80, vx: 0.2, vy: -0.1, connections: ["brain_core", "jarvis_bus"], pulseOffset: 2.1 },
  { id: "jarvis_bus", label: "JARVIS EVENT BUS", cluster: "Core AI", description: "Inter-module event broker synchronizing state across Game, Sim, and NetSec.", x: 0, y: 120, vx: -0.08, vy: 0.12, connections: ["brain_core", "netsec_audit", "telemetry_avionics"], pulseOffset: 3.4 },
  { id: "netsec_audit", label: "WI-FI NETSEC AUDITOR", cluster: "Industry NetSec", description: "Passive RF beacon sniffer, wlan0 packet capture and dual-engine vulnerability analyzer.", x: -180, y: 90, vx: 0.1, vy: -0.05, connections: ["jarvis_bus"], pulseOffset: 4.0 },
  { id: "telemetry_avionics", label: "AVIONICS FLIGHT HUD", cluster: "Avionics", description: "Supersonic Mach 1.42 telemetry reticle, altitude sensors and attitude gimbal.", x: 180, y: 80, vx: -0.12, vy: -0.15, connections: ["jarvis_bus", "spatial_cad"], pulseOffset: 5.1 },
  { id: "spatial_cad", label: "MCP 3D ARCH STUDIO", cluster: "Spatial CAD", description: "Holographic wireframe CAD editor bound to Model Context Protocol tooling.", x: 120, y: 200, vx: 0.14, vy: 0.08, connections: ["telemetry_avionics"], pulseOffset: 2.7 },
  { id: "hybrid_cache", label: "SYNAPTIC VECTOR DB", cluster: "Persistence", description: "Indexed memory vectors for instant retrieval and episodic session replay.", x: -200, y: -160, vx: -0.08, vy: 0.18, connections: ["ollama_engine"], pulseOffset: 1.8 },
];

export const SecondBrainDashboard: React.FC = () => {
  const [nodeSpacing, setNodeSpacing] = useState<number>(65);
  const [themeMode, setThemeMode] = useState<"CYBER_CYAN" | "RADIENT_PINK">("CYBER_CYAN");
  const [selectedNode, setSelectedNode] = useState<SynapseNode | null>(INITIAL_NODES[0]);
  const [searchQuery, setSearchQuery] = useState("");
  const [zoomLevel, setZoomLevel] = useState<number>(1);
  const [isPhysicsActive, setIsPhysicsActive] = useState<boolean>(true);

  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const nodesRef = useRef<SynapseNode[]>(JSON.parse(JSON.stringify(INITIAL_NODES)));
  const animFrameRef = useRef<number | null>(null);
  const isDraggingRef = useRef(false);
  const draggedNodeRef = useRef<SynapseNode | null>(null);
  const panOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const lastMousePosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const themeColors = {
    CYBER_CYAN: {
      primary: "#00E5FF",
      glow: "rgba(0, 229, 255, 0.4)",
      bgGrid: "#00E5FF",
      line: "rgba(0, 229, 255, 0.25)",
      accent: "#7CFFB2",
    },
    RADIENT_PINK: {
      primary: "#FF0055",
      glow: "rgba(255, 0, 85, 0.45)",
      bgGrid: "#FF0055",
      line: "rgba(255, 0, 85, 0.3)",
      accent: "#A855F7",
    },
  }[themeMode];

  // Canvas render and ResizeObserver loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let isRunning = true;
    let startTime = Date.now();

    const drawHexagon = (context: CanvasRenderingContext2D, x: number, y: number, radius: number) => {
      context.beginPath();
      for (let i = 0; i < 6; i++) {
        const angle = (Math.PI / 3) * i + Math.PI / 6;
        const hx = x + radius * Math.cos(angle);
        const hy = y + radius * Math.sin(angle);
        if (i === 0) context.moveTo(hx, hy);
        else context.lineTo(hx, hy);
      }
      context.closePath();
    };

    const render = () => {
      if (!isRunning) return;
      const elapsed = (Date.now() - startTime) / 1000;

      const rect = canvas.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      const targetW = Math.floor(rect.width * dpr);
      const targetH = Math.floor(rect.height * dpr);

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      const width = rect.width;
      const height = rect.height;
      const cx = width / 2 + panOffsetRef.current.x;
      const cy = height / 2 + panOffsetRef.current.y;

      // Clear & Background
      ctx.clearRect(0, 0, width, height);
      ctx.fillStyle = "#07090E";
      ctx.fillRect(0, 0, width, height);

      // Cyberpunk subtle hex grid pattern
      ctx.save();
      ctx.strokeStyle = "rgba(15, 23, 42, 0.7)";
      ctx.lineWidth = 1;
      const gridSize = 40 * zoomLevel;
      const offsetX = (panOffsetRef.current.x * zoomLevel) % gridSize;
      const offsetY = (panOffsetRef.current.y * zoomLevel) % gridSize;
      for (let x = offsetX; x < width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = offsetY; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }
      ctx.restore();

      const nodes = nodesRef.current;
      const scaleMultiplier = (nodeSpacing / 50) * zoomLevel;

      // Update physics if active and not dragging
      if (isPhysicsActive && !isDraggingRef.current) {
        for (const n of nodes) {
          n.x += n.vx * 0.4;
          n.y += n.vy * 0.4;
          if (Math.abs(n.x) > 280) n.vx *= -1;
          if (Math.abs(n.y) > 200) n.vy *= -1;
        }
      }

      // Draw Synaptic Connection Lines
      ctx.save();
      for (const node of nodes) {
        const sx = cx + node.x * scaleMultiplier;
        const sy = cy + node.y * scaleMultiplier;

        for (const targetId of node.connections) {
          const target = nodes.find((n) => n.id === targetId);
          if (target) {
            const tx = cx + target.x * scaleMultiplier;
            const ty = cy + target.y * scaleMultiplier;

            // Connection line
            ctx.beginPath();
            ctx.moveTo(sx, sy);
            ctx.lineTo(tx, ty);
            ctx.strokeStyle = themeColors.line;
            ctx.lineWidth = 1.5 * zoomLevel;
            ctx.stroke();

            // Animated Energy packet
            const packetPos = (elapsed * 0.8 + node.pulseOffset) % 1;
            const px = sx + (tx - sx) * packetPos;
            const py = sy + (ty - sy) * packetPos;

            ctx.beginPath();
            ctx.arc(px, py, 2.5 * zoomLevel, 0, Math.PI * 2);
            ctx.fillStyle = themeColors.primary;
            ctx.shadowColor = themeColors.primary;
            ctx.shadowBlur = 8;
            ctx.fill();
            ctx.shadowBlur = 0;
          }
        }
      }
      ctx.restore();

      // Draw Hexagonal Nodes
      for (const node of nodes) {
        const nx = cx + node.x * scaleMultiplier;
        const ny = cy + node.y * scaleMultiplier;
        const isSelected = selectedNode?.id === node.id;
        const isMatch = searchQuery ? node.label.toLowerCase().includes(searchQuery.toLowerCase()) : true;
        const hexRadius = (isSelected ? 26 : 22) * zoomLevel;

        ctx.save();

        // Pulsing glow ring on selection
        if (isSelected) {
          const pulse = (Math.sin(elapsed * 4) + 1) / 2;
          ctx.beginPath();
          drawHexagon(ctx, nx, ny, hexRadius + 8 + pulse * 4);
          ctx.strokeStyle = themeColors.glow;
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        // Hex body
        drawHexagon(ctx, nx, ny, hexRadius);
        ctx.fillStyle = isSelected ? "rgba(10, 30, 50, 0.95)" : "rgba(8, 18, 30, 0.9)";
        ctx.fill();

        // Hex border
        ctx.strokeStyle = isMatch ? (isSelected ? themeColors.primary : "rgba(0, 229, 255, 0.6)") : "rgba(71, 85, 105, 0.4)";
        ctx.lineWidth = isSelected ? 2.5 : 1.5;
        ctx.stroke();

        // Inner core point
        ctx.beginPath();
        ctx.arc(nx, ny, 3.5 * zoomLevel, 0, Math.PI * 2);
        ctx.fillStyle = isSelected ? themeColors.primary : "#38BDF8";
        ctx.shadowColor = themeColors.primary;
        ctx.shadowBlur = isSelected ? 12 : 4;
        ctx.fill();
        ctx.shadowBlur = 0;

        // Label
        ctx.fillStyle = isMatch ? (isSelected ? "#FFFFFF" : "rgba(226, 232, 240, 0.85)") : "rgba(100, 116, 139, 0.6)";
        ctx.font = `bold ${Math.max(9, Math.floor(10 * zoomLevel))}px "JetBrains Mono", monospace`;
        ctx.textAlign = "center";
        ctx.fillText(node.label, nx, ny + hexRadius + 14 * zoomLevel);

        // Cluster tag
        ctx.fillStyle = themeColors.primary;
        ctx.font = `bold ${Math.max(7, Math.floor(8 * zoomLevel))}px "JetBrains Mono", monospace`;
        ctx.fillText(node.cluster.toUpperCase(), nx, ny - hexRadius - 6 * zoomLevel);

        ctx.restore();
      }

      ctx.restore();
      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    // Hardened ResizeObserver to adapt canvas resolution without context loss
    let resizeObserver: ResizeObserver | null = null;
    if (containerRef.current && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        for (const entry of entries) {
          if (entry.contentRect && canvas) {
            const dpr = window.devicePixelRatio || 1;
            const newW = Math.floor(entry.contentRect.width * dpr);
            const newH = Math.floor(entry.contentRect.height * dpr);
            if (canvas.width !== newW || canvas.height !== newH) {
              canvas.width = newW;
              canvas.height = newH;
            }
          }
        }
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      isRunning = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [nodeSpacing, themeMode, selectedNode, searchQuery, zoomLevel, isPhysicsActive]);

  // Pointer Interaction (Selection, Dragging & Panning)
  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const cx = rect.width / 2 + panOffsetRef.current.x;
    const cy = rect.height / 2 + panOffsetRef.current.y;
    const scaleMultiplier = (nodeSpacing / 50) * zoomLevel;

    // Check if a node was clicked
    let hitNode: SynapseNode | null = null;
    for (const node of nodesRef.current) {
      const nx = cx + node.x * scaleMultiplier;
      const ny = cy + node.y * scaleMultiplier;
      const dist = Math.hypot(clickX - nx, clickY - ny);
      if (dist <= 30 * zoomLevel) {
        hitNode = node;
        break;
      }
    }

    if (hitNode) {
      setSelectedNode(hitNode);
      draggedNodeRef.current = hitNode;
    } else {
      isDraggingRef.current = true;
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };
    }
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (draggedNodeRef.current) {
      const rect = canvas.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;
      const cx = rect.width / 2 + panOffsetRef.current.x;
      const cy = rect.height / 2 + panOffsetRef.current.y;
      const scaleMultiplier = (nodeSpacing / 50) * zoomLevel;

      draggedNodeRef.current.x = (clickX - cx) / scaleMultiplier;
      draggedNodeRef.current.y = (clickY - cy) / scaleMultiplier;
    } else if (isDraggingRef.current) {
      const dx = e.clientX - lastMousePosRef.current.x;
      const dy = e.clientY - lastMousePosRef.current.y;
      panOffsetRef.current.x += dx;
      panOffsetRef.current.y += dy;
      lastMousePosRef.current = { x: e.clientX, y: e.clientY };
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    draggedNodeRef.current = null;
    isDraggingRef.current = false;
  };

  const handleResetCanvas = () => {
    panOffsetRef.current = { x: 0, y: 0 };
    setZoomLevel(1);
    setNodeSpacing(65);
    nodesRef.current = JSON.parse(JSON.stringify(INITIAL_NODES));
    setSelectedNode(INITIAL_NODES[0]);
  };

  return (
    <div className="space-y-4 w-full overflow-x-hidden">
      {/* Top Header Bar */}
      <div className="cyber-card p-4 rounded-2xl border border-cyan-500/30 flex flex-wrap items-center justify-between gap-3 bg-slate-950">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-400 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(0,229,255,0.3)]">
            <Hexagon className="w-5 h-5 animate-pulse" />
          </div>
          <div>
            <h3 className="text-base font-bold font-hud text-slate-100 flex items-center gap-2">
              <span>EMPIRE OS // SECOND BRAIN</span>
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                QUANTIX GRAPH CANVAS
              </span>
            </h3>
            <p className="text-xs font-mono text-slate-400">
              Hexagonal node-based knowledge graph with real-time parameter controls and synaptic routing.
            </p>
          </div>
        </div>

        {/* Global Cluster Stats */}
        <div className="flex items-center gap-2 sm:gap-3 text-xs font-mono">
          <div className="px-3 py-1 rounded bg-slate-900 border border-slate-800 flex items-center gap-1.5">
            <span className="text-slate-400">NODES:</span>
            <span className="text-cyan-300 font-bold">{INITIAL_NODES.length} Active</span>
          </div>
          <div className="px-3 py-1 rounded bg-slate-900 border border-slate-800 flex items-center gap-1.5">
            <span className="text-slate-400">THEME:</span>
            <span className="text-emerald-400 font-bold">{themeMode}</span>
          </div>
          <button
            onClick={() => setThemeMode((prev) => (prev === "CYBER_CYAN" ? "RADIENT_PINK" : "CYBER_CYAN"))}
            className="px-3 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-300 hover:text-white font-mono text-xs font-bold transition-all"
          >
            TOGGLE THEME
          </button>
        </div>
      </div>

      {/* Main Grid: Control Panel + Hexagonal Canvas + Node Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Parameter Controls & Node Directory */}
        <div className="lg:col-span-4 space-y-4">
          {/* Parameter Controls Card */}
          <div className="cyber-card p-4 rounded-xl border border-slate-800 bg-slate-950 space-y-3 text-xs font-mono">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="font-hud font-bold text-slate-200 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                CANVAS PARAMETERS
              </span>
              <span className="text-cyan-400 font-bold">{nodeSpacing}px</span>
            </div>

            <div>
              <div className="flex justify-between text-slate-400 mb-1">
                <span>Node Spacing:</span>
                <span className="text-cyan-300 font-bold">{nodeSpacing}px</span>
              </div>
              <input
                type="range"
                min="35"
                max="120"
                value={nodeSpacing}
                onChange={(e) => setNodeSpacing(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-slate-400">Synaptic Physics:</span>
              <button
                onClick={() => setIsPhysicsActive(!isPhysicsActive)}
                className={`px-2.5 py-1 rounded text-[11px] font-mono font-bold transition-all ${
                  isPhysicsActive ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40" : "bg-slate-800 text-slate-400"
                }`}
              >
                {isPhysicsActive ? "PULSE ON" : "STATIC"}
              </button>
            </div>

            <div className="flex items-center gap-2 pt-2 border-t border-slate-800">
              <button
                onClick={() => setZoomLevel((z) => Math.min(1.8, z + 0.15))}
                className="flex-1 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 flex items-center justify-center gap-1"
                title="Zoom In"
              >
                <ZoomIn className="w-3.5 h-3.5 text-cyan-400" />
                <span>ZOOM +</span>
              </button>
              <button
                onClick={() => setZoomLevel((z) => Math.max(0.6, z - 0.15))}
                className="flex-1 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 flex items-center justify-center gap-1"
                title="Zoom Out"
              >
                <ZoomOut className="w-3.5 h-3.5 text-cyan-400" />
                <span>ZOOM -</span>
              </button>
              <button
                onClick={handleResetCanvas}
                className="px-2.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700"
                title="Reset Canvas View"
              >
                <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              </button>
            </div>
          </div>

          {/* Search and Node Directory */}
          <div className="cyber-card p-4 rounded-xl border border-slate-800 bg-slate-950 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter synapse nodes..."
                className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs font-mono text-slate-200 placeholder-slate-500 focus:outline-none focus:border-cyan-500/50"
              />
            </div>

            <div className="space-y-1.5 max-h-[220px] overflow-y-auto pr-1">
              {INITIAL_NODES.filter((n) =>
                n.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
                n.cluster.toLowerCase().includes(searchQuery.toLowerCase())
              ).map((node) => {
                const isSel = selectedNode?.id === node.id;
                return (
                  <button
                    key={node.id}
                    onClick={() => setSelectedNode(node)}
                    className={`w-full text-left p-2 rounded-lg border transition-all flex items-center justify-between ${
                      isSel
                        ? "bg-cyan-950/60 border-cyan-400 text-cyan-300 font-bold"
                        : "bg-slate-900/40 border-slate-800 text-slate-300 hover:border-slate-700"
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <Hexagon className={`w-3.5 h-3.5 ${isSel ? "text-cyan-400" : "text-slate-500"}`} />
                      <span className="text-xs font-mono">{node.label}</span>
                    </div>
                    <span className="text-[9px] font-mono px-1.5 py-0.5 rounded bg-slate-950 text-slate-400 border border-slate-800">
                      {node.cluster}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Selected Node Details Card */}
          {selectedNode && (
            <div className="cyber-card p-4 rounded-xl border border-cyan-500/40 bg-slate-950 space-y-2.5">
              <div className="flex items-center justify-between border-b border-cyan-500/20 pb-1.5">
                <span className="font-hud text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                  <BrainCircuit className="w-4 h-4" />
                  SYNAPSE INSPECTOR
                </span>
                <span className="px-2 py-0.5 rounded text-[9px] font-mono bg-cyan-950 text-cyan-300 border border-cyan-500/30">
                  {selectedNode.cluster}
                </span>
              </div>
              <h4 className="text-sm font-bold font-hud text-slate-100">{selectedNode.label}</h4>
              <p className="text-xs font-mono text-slate-300 leading-relaxed">
                {selectedNode.description}
              </p>
              <div className="pt-2 border-t border-slate-800/80 text-[10px] font-mono text-slate-400 flex items-center justify-between">
                <span>Direct Links: {selectedNode.connections.length}</span>
                <span className="text-emerald-400 font-bold">STATE: SYNCHRONIZED</span>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Interactive Hexagonal Graph Canvas Viewport */}
        <div className="lg:col-span-8 cyber-card p-3 sm:p-4 rounded-2xl border border-cyan-500/40 bg-slate-950 relative overflow-hidden flex flex-col items-center">
          <div 
            ref={containerRef}
            className="relative w-full h-[480px] sm:h-[560px] rounded-xl overflow-hidden border border-cyan-500/30 bg-[#07090E] shadow-[0_0_40px_rgba(0,229,255,0.1)]"
          >
            {/* Live Canvas */}
            <canvas
              ref={canvasRef}
              className="w-full h-full cursor-grab active:cursor-grabbing touch-none block"
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
            />

            {/* Top-Left Viewport Overlay Badge */}
            <div className="absolute top-3 left-3 pointer-events-none flex items-center gap-2">
              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-950/80 border border-cyan-500/40 text-[10px] font-mono text-cyan-300 backdrop-blur">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                <span className="font-bold">HEXAGONAL SYNAPSE CORE</span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 hidden sm:inline">
                DRAG NODES OR PAN CANVAS • 60 FPS
              </span>
            </div>

            {/* Bottom-Right Zoom Pill */}
            <div className="absolute bottom-3 right-3 px-2 py-1 rounded bg-slate-950/80 border border-slate-800 text-[10px] font-mono text-slate-400 backdrop-blur pointer-events-none">
              ZOOM: {Math.round(zoomLevel * 100)}%
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SecondBrainDashboard;
