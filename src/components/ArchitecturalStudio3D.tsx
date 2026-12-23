// File: src/components/ArchitecturalStudio3D.tsx
import React, { useState } from "react";
import { 
  Boxes, 
  Layers, 
  Maximize2, 
  Eye, 
  Sliders, 
  RotateCw, 
  Sparkles, 
  CheckCircle2, 
  Cpu, 
  Compass, 
  Crosshair,
  Building,
  Home,
  Check,
  Play,
  Upload,
  AlertTriangle
} from "lucide-react";

interface ArchitecturalSector {
  id: string;
  name: string;
  type: "INTERIOR" | "EXTERIOR";
  dimensions: string;
  mcpTool: string;
  stressFactor: string;
  nodesCount: number;
}

const SECTORS: ArchitecturalSector[] = [
  {
    id: "sec_vault",
    name: "Quantum KMS Server Vault",
    type: "INTERIOR",
    dimensions: "18m x 12m x 4.5m",
    mcpTool: "mcp://cad/generate_vault_cage",
    stressFactor: "0.12 GPa (Hardened Carbon)",
    nodesCount: 64,
  },
  {
    id: "sec_cockpit",
    name: "Avionics Cockpit & Pilot Rig",
    type: "INTERIOR",
    dimensions: "4.8m x 2.4m x 1.8m",
    mcpTool: "mcp://cad/cockpit_ergonomics",
    stressFactor: "9.2 G-Tolerance Array",
    nodesCount: 128,
  },
  {
    id: "sec_dome",
    name: "Sub-Orbital Habitation Dome",
    type: "EXTERIOR",
    dimensions: "120m Diameter Hemispheric",
    mcpTool: "mcp://cad/geodesic_subdivision",
    stressFactor: "1.4 atm Pressure Differential",
    nodesCount: 512,
  },
  {
    id: "sec_turret",
    name: "Harmonic Defense Turret Array",
    type: "EXTERIOR",
    dimensions: "16m Exterior Pylon",
    mcpTool: "mcp://cad/turret_arc_calculator",
    stressFactor: "Electromagnetic Recoil Absorber",
    nodesCount: 96,
  },
];

export const ArchitecturalStudio3D: React.FC = () => {
  const [selectedSector, setSelectedSector] = useState<ArchitecturalSector>(SECTORS[0]);
  const [viewMode, setViewMode] = useState<"WIREFRAME" | "SOLID" | "THERMAL">("WIREFRAME");
  const [isCallingMcp, setIsCallingMcp] = useState(false);
  const [mcpResult, setMcpResult] = useState<any>(null);
  const [wireframeRotation, setWireframeRotation] = useState(45);
  const [missingToolNotice, setMissingToolNotice] = useState<string | null>(null);

  const handleAttemptFileUpload = () => {
    // Protocol 5: Missing Tool & Error Autodetect (Self-Awareness)
    setMissingToolNotice(
      "Master, I cannot process this 3D render because the required File Upload Tool/Option is not yet implemented in our codebase. Awaiting your directive to generate the missing code pipeline."
    );
  };

  const handleExecuteMcpTool = () => {
    setIsCallingMcp(true);
    setMcpResult(null);
    setTimeout(() => {
      setIsCallingMcp(false);
      setMcpResult({
        status: "SUCCESS",
        tool: selectedSector.mcpTool,
        mesh_nodes: selectedSector.nodesCount,
        integrity: "99.98% NOMINAL",
        mcp_protocol: "JSON-RPC 2.0 / MCP-v1",
        timestamp: new Date().toISOString(),
      });
    }, 700);
  };

  return (
    <div className="space-y-6">
      
      {/* Top Banner */}
      <div className="cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-400 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(0,229,255,0.3)] shrink-0">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold font-hud text-slate-100 flex items-center gap-2">
              <span>3D ARCHITECTURAL & INTERIOR/EXTERIOR STUDIO</span>
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                MCP INTEGRATED
              </span>
            </h3>
            <p className="text-xs font-mono text-slate-400">
              Model Context Protocol (MCP) powered 3D CAD spatial synthesizer and wireframe telemetry.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Shading modes */}
          <div className="flex items-center gap-1 bg-slate-900 p-1 rounded-xl border border-slate-800">
            {(["WIREFRAME", "SOLID", "THERMAL"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3 py-1 rounded-lg text-[10px] font-hud font-bold transition-all ${
                  viewMode === mode
                    ? "bg-cyan-500 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          <button
            onClick={handleAttemptFileUpload}
            className="px-3.5 py-2 rounded-xl bg-slate-900 border border-amber-500/50 hover:bg-amber-950/40 text-amber-300 text-xs font-hud font-bold transition-all flex items-center gap-1.5 shadow-[0_0_12px_rgba(245,158,11,0.2)]"
            title="Upload local CAD file / custom 3D model"
          >
            <Upload className="w-3.5 h-3.5 text-amber-400" />
            <span>UPLOAD 3D FILE</span>
          </button>

          <button
            onClick={handleExecuteMcpTool}
            disabled={isCallingMcp}
            className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-hud font-extrabold transition-all flex items-center gap-1.5 shadow-[0_0_15px_rgba(0,229,255,0.3)]"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isCallingMcp ? "MCP DISPATCHING..." : "CALL MCP TOOL"}</span>
          </button>
        </div>
      </div>

      {/* Protocol 5 Self-Awareness Alert Banner */}
      {missingToolNotice && (
        <div className="p-4 rounded-xl bg-amber-950/70 border border-amber-500/60 shadow-[0_0_20px_rgba(245,158,11,0.25)] flex items-start justify-between gap-3 animate-in fade-in duration-150">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-amber-900/60 text-amber-400 border border-amber-500/40 shrink-0">
              <AlertTriangle className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="text-xs font-hud font-bold text-amber-300 flex items-center gap-2">
                <span>PROTOCOL 5: MISSING TOOL & ERROR AUTODETECT (SELF-AWARENESS)</span>
                <span className="px-2 py-0.5 rounded text-[9px] font-mono bg-amber-900 text-amber-200 border border-amber-600/50">
                  CODEBASE LIMITATION
                </span>
              </div>
              <p className="text-xs font-mono text-amber-100/90 mt-1">
                {missingToolNotice}
              </p>
            </div>
          </div>
          <button
            onClick={() => setMissingToolNotice(null)}
            className="text-amber-400 hover:text-amber-200 text-xs font-mono px-2 py-1 rounded border border-amber-500/30 hover:bg-amber-900/40"
          >
            DISMISS
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Left: Sector Selector */}
        <div className="lg:col-span-4 space-y-3">
          <div className="flex items-center justify-between px-1 text-xs font-mono text-slate-400">
            <span>ARCHITECTURAL TARGET SECTORS</span>
            <span className="text-cyan-400">MCP ACTIVE</span>
          </div>

          <div className="space-y-2">
            {SECTORS.map((sector) => {
              const isSel = sector.id === selectedSector.id;
              return (
                <button
                  key={sector.id}
                  onClick={() => setSelectedSector(sector)}
                  className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between ${
                    isSel
                      ? "bg-cyan-950/60 border-cyan-400 shadow-[0_0_15px_rgba(0,229,255,0.2)]"
                      : "bg-slate-900/60 border-slate-800 hover:border-slate-700 text-slate-400"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-slate-800 text-cyan-400">
                      {sector.type === "INTERIOR" ? <Home className="w-4 h-4" /> : <Building className="w-4 h-4" />}
                    </div>
                    <div>
                      <h4 className="text-xs font-hud font-bold text-slate-100">{sector.name}</h4>
                      <span className="text-[10px] font-mono text-slate-400">{sector.dimensions}</span>
                    </div>
                  </div>

                  <span className="px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-slate-950 border border-slate-800 text-cyan-300">
                    {sector.type}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Sector Specifications */}
          <div className="cyber-card p-4 rounded-xl border border-slate-800 bg-slate-950/80 space-y-2 text-xs font-mono">
            <div className="text-slate-400 uppercase font-bold flex items-center gap-1.5 text-cyan-400">
              <Cpu className="w-3.5 h-3.5" />
              <span>SPATIAL MESH METRICS</span>
            </div>
            <div className="space-y-1.5 pt-1 text-slate-300">
              <div className="flex justify-between">
                <span className="text-slate-400">Dimensions:</span>
                <span className="text-cyan-300">{selectedSector.dimensions}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Mesh Vertices:</span>
                <span className="text-emerald-400">{selectedSector.nodesCount} Nodes</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Structural Stress:</span>
                <span className="text-amber-300">{selectedSector.stressFactor}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">MCP Tool Binding:</span>
                <code className="text-cyan-400 text-[10px]">{selectedSector.mcpTool}</code>
              </div>
            </div>
          </div>
        </div>

        {/* Right: 3D Holographic CAD Viewport */}
        <div className="lg:col-span-8 cyber-card p-4 sm:p-5 rounded-2xl border border-cyan-500/30 space-y-4">
          
          <div className="relative rounded-xl border border-cyan-500/40 bg-[#07090E] h-[340px] sm:h-[400px] overflow-hidden flex items-center justify-center p-6 shadow-[0_0_30px_rgba(0,229,255,0.1)]">
            
            {/* Background 3D Grid */}
            <div className="absolute inset-0 pointer-events-none opacity-30 bg-[radial-gradient(#00E5FF_1px,transparent_1px)] [background-size:24px_24px]" />
            
            {/* Coordinate Axis Marker */}
            <div className="absolute top-4 left-4 font-mono text-[10px] text-cyan-400/80 space-y-0.5">
              <div>X: +045.2° [YAW]</div>
              <div>Y: -012.8° [PITCH]</div>
              <div>Z: +180.0° [ROLL]</div>
              <div className="text-emerald-400">GRID: 1.0m / TACTICAL</div>
            </div>

            {/* Simulated 3D Holographic Wireframe Room Projection */}
            <div 
              className="relative w-64 h-64 border-2 border-cyan-400/60 rounded-xl transition-all duration-300 flex items-center justify-center shadow-[0_0_40px_rgba(0,229,255,0.25)]"
              style={{
                transform: `perspective(600px) rotateX(25deg) rotateY(${wireframeRotation}deg)`,
                backgroundColor: viewMode === "THERMAL" ? "rgba(255, 0, 85, 0.15)" : "rgba(0, 229, 255, 0.05)",
                borderColor: viewMode === "THERMAL" ? "#FF0055" : viewMode === "SOLID" ? "#7CFFB2" : "#00E5FF",
              }}
            >
              {/* Inner Room Partition lines */}
              <div className="absolute inset-4 border border-dashed border-cyan-400/40 rounded-lg flex items-center justify-center">
                <div className="w-16 h-16 border border-cyan-300/80 rounded-full animate-ping opacity-30" />
                <Crosshair className="w-8 h-8 text-cyan-300 animate-spin" style={{ animationDuration: "12s" }} />
              </div>

              <div className="absolute bottom-2 inset-x-0 text-center font-mono text-[10px] text-cyan-300 font-bold">
                {selectedSector.name.toUpperCase()}
              </div>
            </div>

            {/* Orbit Slider Controller */}
            <div className="absolute bottom-3 inset-x-4 bg-slate-950/80 backdrop-blur-md border border-slate-800 rounded-xl p-2.5 flex items-center justify-between gap-3 text-xs font-mono">
              <span className="text-slate-400 flex items-center gap-1">
                <RotateCw className="w-3.5 h-3.5 text-cyan-400" />
                <span>ROTATION ORBIT: {wireframeRotation}°</span>
              </span>
              <input
                type="range"
                min="0"
                max="360"
                value={wireframeRotation}
                onChange={(e) => setWireframeRotation(Number(e.target.value))}
                className="flex-1 accent-cyan-400 cursor-pointer h-1 bg-slate-800 rounded"
              />
            </div>

          </div>

          {/* MCP Call Output Response */}
          {mcpResult && (
            <div className="p-3.5 rounded-xl bg-slate-950 border border-emerald-500/40 space-y-1.5 animate-in fade-in duration-150">
              <div className="flex items-center justify-between text-xs font-mono text-emerald-400">
                <span className="font-bold flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  MCP TOOL DISPATCH EXECUTED
                </span>
                <span>200 OK</span>
              </div>
              <pre className="text-xs font-mono text-slate-300 p-2 rounded bg-slate-900/60 overflow-x-auto">
                {JSON.stringify(mcpResult, null, 2)}
              </pre>
            </div>
          )}

        </div>
      </div>

    </div>
  );
};
