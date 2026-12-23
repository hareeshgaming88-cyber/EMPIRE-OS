import React, { useState, useEffect, useRef } from "react";
import { 
  Shield, 
  ShieldAlert, 
  Wifi, 
  Activity, 
  Compass, 
  Navigation, 
  BatteryCharging, 
  Camera, 
  VideoOff, 
  Volume2, 
  Cpu, 
  Radio, 
  Zap, 
  Crosshair,
  Sliders,
  CheckCircle,
  Maximize2,
  Flame,
  Sparkles
} from "lucide-react";
import { TelemetryData } from "../types/empire";
import { systemPowerMonitor } from "../power/system_power_monitor";
import { MainAiParticleFace, AiFaceState } from "./MainAiParticleFace";

interface HUDViewProps {
  hudTitle?: string;
  hudStatus?: string;
  activeAlert?: string;
  telemetry: TelemetryData;
  onQuickAction: (actionId: string, label: string) => void;
  isAiProcessing?: boolean;
}

export const HUDView: React.FC<HUDViewProps> = ({
  hudTitle = "EMPIRE OS",
  hudStatus = "SYSTEM READY",
  activeAlert,
  telemetry,
  onQuickAction,
  isAiProcessing = false,
}) => {
  const [cameraEnabled, setCameraEnabled] = useState(false);
  const [glowIntensity, setGlowIntensity] = useState(0.7);
  const [opacityBase, setOpacityBase] = useState(0.28);
  const [mapZoom, setMapZoom] = useState(1);
  const [activeWaypoint, setActiveWaypoint] = useState("WP-ALPHA");
  const [audioWaves, setAudioWaves] = useState<number[]>([15, 30, 60, 45, 80, 50, 30, 20]);
  const [showParticleFaceCenter, setShowParticleFaceCenter] = useState(true);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Audio wave fluctuation animation
  useEffect(() => {
    const interval = setInterval(() => {
      if (isAiProcessing) {
        setAudioWaves(Array.from({ length: 12 }, () => Math.floor(Math.random() * 80) + 15));
      } else {
        setAudioWaves(Array.from({ length: 12 }, () => Math.floor(Math.random() * 25) + 5));
      }
    }, 150);
    return () => clearInterval(interval);
  }, [isAiProcessing]);

  // Camera feed handler
  useEffect(() => {
    let stream: MediaStream | null = null;
    if (cameraEnabled) {
      navigator.mediaDevices?.getUserMedia({ video: { facingMode: "environment" } })
        .then((s) => {
          stream = s;
          if (videoRef.current) {
            videoRef.current.srcObject = s;
          }
        })
        .catch(() => {
          setCameraEnabled(false);
        });
    } else {
      if (videoRef.current && videoRef.current.srcObject) {
        const s = videoRef.current.srcObject as MediaStream;
        s.getTracks().forEach((track) => track.stop());
        videoRef.current.srcObject = null;
      }
    }
    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [cameraEnabled]);

  const quickActionChips = [
    { id: "action_vpn", label: "VPN: CONNECT", icon: Wifi, active: telemetry.vpn_connected },
    { id: "action_shields", label: "SHIELDS: 100%", icon: Shield, active: telemetry.shield_percent >= 90 },
    { id: "action_telemetry", label: "SCAN AVIONICS", icon: Activity, active: false },
    { id: "action_route", label: "VECTOR DELTA", icon: Navigation, active: false },
    { id: "action_radar", label: "RADAR PULSE", icon: Radio, active: false },
  ];

  return (
    <div className="relative w-full min-h-[580px] lg:h-[720px] rounded-3xl overflow-hidden vision-floating-glass select-none shadow-[0_30px_70px_rgba(0,0,0,0.85),0_0_50px_rgba(168,85,247,0.2)] flex flex-col justify-between p-3 sm:p-4 lg:p-6 scanlines border-t border-white/40">
      
      {/* Background Visual Layer: Real Camera feed or Cyber Matrix */}
      {cameraEnabled ? (
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover opacity-60 z-0"
        />
      ) : (
        <div className="absolute inset-0 cyber-grid z-0 opacity-40">
          <div className="absolute inset-0 bg-radial from-violet-950/25 via-slate-950/80 to-slate-950" />
        </div>
      )}

      {/* Cyberpunk Vignette & Corner HUD Brackets */}
      <div className="absolute inset-0 pointer-events-none z-10">
        <div className="absolute top-3 left-3 w-7 h-7 sm:w-9 sm:h-9 border-t-2 border-l-2 border-cyan-400 opacity-90 shadow-[0_0_10px_#00F5FF]" />
        <div className="absolute top-3 right-3 w-7 h-7 sm:w-9 sm:h-9 border-t-2 border-r-2 border-cyan-400 opacity-90 shadow-[0_0_10px_#00F5FF]" />
        <div className="absolute bottom-3 left-3 w-7 h-7 sm:w-9 sm:h-9 border-b-2 border-l-2 border-violet-400 opacity-90 shadow-[0_0_10px_#A855F7]" />
        <div className="absolute bottom-3 right-3 w-7 h-7 sm:w-9 sm:h-9 border-b-2 border-r-2 border-violet-400 opacity-90 shadow-[0_0_10px_#A855F7]" />
        
        {/* Top Heading Tape */}
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-2 sm:gap-6 px-3.5 sm:px-5 py-1 rounded-full bg-black/60 backdrop-blur-xl border border-white/20 text-[10px] sm:text-[11px] font-mono-tech text-cyan-300 shadow-[0_0_20px_rgba(0,0,0,0.8)]">
          <span className="hidden sm:inline text-slate-500">270°</span>
          <span className="text-slate-400">300°</span>
          <span className="text-cyan-300 font-extrabold px-2 py-0.5 bg-cyan-950/80 border border-cyan-400/80 rounded-full shadow-[0_0_10px_rgba(0,245,255,0.4)]">
            HDG {telemetry.heading_deg}° NNE
          </span>
          <span className="text-slate-400">030°</span>
          <span className="hidden sm:inline text-slate-500">060°</span>
        </div>
      </div>

      {/* ================= TOP ROW ================= */}
      <div className="relative z-20 flex flex-col sm:flex-row items-start justify-between gap-3 sm:gap-4 mt-8 sm:mt-0">
        
        {/* Top Left: Hologram Title & System Health */}
        <div className="space-y-2 w-full sm:w-auto">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="relative flex items-center justify-center w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-gradient-to-br from-violet-600/40 via-purple-600/30 to-cyan-500/30 border border-white/30 shrink-0 shadow-[0_0_20px_rgba(168,85,247,0.4)]">
              <Zap className="w-5 h-5 text-cyan-300 drop-shadow-[0_0_8px_#00F5FF] animate-pulse" />
            </div>
            <div>
              <h1 
                className="text-lg sm:text-2xl lg:text-3xl font-extrabold tracking-widest font-hud text-transparent bg-clip-text bg-gradient-to-r from-white via-purple-200 to-cyan-300 uppercase truncate"
                style={{ filter: `drop-shadow(0 0 ${glowIntensity * 12}px #00F5FF)` }}
              >
                {hudTitle}
              </h1>
              <div className="flex items-center gap-2 text-[10px] sm:text-xs font-mono-tech tracking-wider text-purple-300/80">
                <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34D399] animate-ping" />
                <span className="text-emerald-300 font-bold">ONLINE</span>
                <span>•</span>
                <span className="text-cyan-300 font-bold">GEMINI 3.8 FLASH</span>
                <span className="hidden sm:inline">•</span>
                <span className="hidden sm:inline text-amber-300">FPS: 60</span>
              </div>
            </div>
          </div>

          {/* Alert Banner if Active */}
          {activeAlert && (
            <div className="flex items-center gap-2 px-2.5 py-1 rounded bg-rose-950/80 border border-rose-500/60 text-rose-300 text-[11px] sm:text-xs font-mono tracking-wide animate-pulse">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span className="truncate">{activeAlert}</span>
            </div>
          )}

          {/* AI Voice/Audio Activity Visualizer */}
          <div className="flex items-center gap-2 sm:gap-3 px-2.5 py-1 rounded-lg bg-slate-950/70 border border-cyan-500/20 backdrop-blur w-fit">
            <Volume2 className={`w-3.5 h-3.5 ${isAiProcessing ? "text-cyan-400 animate-bounce" : "text-slate-500"}`} />
            <div className="flex items-end gap-0.5 sm:gap-1 h-4 sm:h-5 w-20 sm:w-28">
              {audioWaves.map((h, i) => (
                <div
                  key={i}
                  className={`w-1 sm:w-1.5 rounded-t transition-all duration-100 ${
                    isAiProcessing ? "bg-cyan-400 shadow-[0_0_6px_#00E5FF]" : "bg-cyan-900/60"
                  }`}
                  style={{ height: `${h}%` }}
                />
              ))}
            </div>
            <span className="text-[9px] sm:text-[10px] font-mono text-cyan-400/80 uppercase">
              {isAiProcessing ? "STREAMING" : "AUDIO ON"}
            </span>
          </div>
        </div>

        {/* Top Right: Telemetry Panel */}
        <div 
          className="cyber-card p-2.5 sm:p-3.5 rounded-xl border border-cyan-500/30 w-full sm:w-auto sm:min-w-[240px] space-y-2"
          style={{ backgroundColor: `rgba(6, 17, 34, ${opacityBase + 0.4})` }}
        >
          <div className="flex items-center justify-between border-b border-cyan-500/20 pb-1 text-[11px] font-mono text-cyan-400">
            <span className="flex items-center gap-1.5 font-hud">
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              TELEMETRY BLOCK
            </span>
            <span className="text-emerald-400 text-[9px] sm:text-[10px] font-bold">SYNCHRONIZED</span>
          </div>

          <div className="grid grid-cols-4 sm:grid-cols-2 gap-1.5 sm:gap-2 text-[11px] font-mono">
            <div className="p-1 sm:p-1.5 rounded bg-slate-900/80 border border-slate-800 text-center sm:text-left">
              <span className="text-[8.5px] sm:text-[10px] text-slate-400 block">MACH</span>
              <span className="text-cyan-300 font-bold text-xs sm:text-sm">M {telemetry.mach.toFixed(2)}</span>
            </div>
            <div className="p-1 sm:p-1.5 rounded bg-slate-900/80 border border-slate-800 text-center sm:text-left">
              <span className="text-[8.5px] sm:text-[10px] text-slate-400 block">ALT</span>
              <span className="text-cyan-300 font-bold text-xs sm:text-sm">{Math.round(telemetry.altitude_ft / 1000)}k FT</span>
            </div>
            <div className="p-1 sm:p-1.5 rounded bg-slate-900/80 border border-slate-800 text-center sm:text-left">
              <span className="text-[8.5px] sm:text-[10px] text-slate-400 block">SPD</span>
              <span className="text-cyan-300 font-bold text-xs sm:text-sm">{telemetry.airspeed_kts} KTS</span>
            </div>
            <div className="p-1 sm:p-1.5 rounded bg-slate-900/80 border border-slate-800 text-center sm:text-left">
              <span className="text-[8.5px] sm:text-[10px] text-slate-400 block">DEF</span>
              <span className={`font-bold text-xs sm:text-sm ${telemetry.shield_percent > 50 ? "text-emerald-300" : "text-rose-400"}`}>
                {telemetry.shield_percent}%
              </span>
            </div>
          </div>

          {/* Battery & VPN Sub-bars */}
          <div className="space-y-1 pt-0.5 text-[10px] sm:text-[11px] font-mono">
            <div className="flex items-center justify-between text-slate-300">
              <span className="flex items-center gap-1 text-[10px]">
                <BatteryCharging className="w-3 h-3 text-emerald-400" />
                POWER
              </span>
              <div className="flex items-center gap-2">
                <span className="text-emerald-400 font-bold">{telemetry.battery_percent}%</span>
                <span className="text-slate-600">|</span>
                <span className="text-rose-400 font-bold flex items-center gap-0.5 text-[10px]" title="Thermal Junction Temperature">
                  <Flame className="w-3 h-3 text-rose-400" />
                  {systemPowerMonitor.getPowerTelemetry().thermalStateCelsius}°C
                </span>
              </div>
            </div>
            <div className="w-full h-1 sm:h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-cyan-500 to-emerald-400 rounded-full"
                style={{ width: `${telemetry.battery_percent}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-slate-300 pt-0.5">
              <span className="flex items-center gap-1 text-[10px]">
                <Wifi className={`w-3 h-3 ${telemetry.vpn_connected ? "text-cyan-400" : "text-slate-500"}`} />
                VPN
              </span>
              <span className={`px-1.5 py-0.2 rounded text-[9px] ${
                telemetry.vpn_connected ? "bg-cyan-500/20 text-cyan-300 font-bold" : "bg-slate-800 text-slate-400"
              }`}>
                {telemetry.vpn_connected ? "ENCRYPTED" : "OFFLINE"}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* ================= CENTER: 12K PARTICLE AI FACE OR ARTIFICIAL HORIZON ================= */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center my-2 pointer-events-auto">
        
        {/* Toggle switch between 12K AI Face and Reticle */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-950/80 border border-cyan-500/30 text-[10px] font-mono mb-2 shadow-lg z-20">
          <button
            onClick={() => setShowParticleFaceCenter(true)}
            className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 ${
              showParticleFaceCenter
                ? "bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,229,255,0.4)]"
                : "text-slate-400 hover:text-cyan-300"
            }`}
          >
            <Sparkles className="w-3 h-3 text-cyan-400" />
            <span>12K AI FACE (4 STATES)</span>
          </button>
          <button
            onClick={() => setShowParticleFaceCenter(false)}
            className={`px-2.5 py-1 rounded-lg transition-all flex items-center gap-1.5 ${
              !showParticleFaceCenter
                ? "bg-cyan-500 text-slate-950 font-bold shadow-[0_0_10px_rgba(0,229,255,0.4)]"
                : "text-slate-400 hover:text-cyan-300"
            }`}
          >
            <Crosshair className="w-3 h-3 text-cyan-400" />
            <span>AVIONICS RETICLE</span>
          </button>
        </div>

        {showParticleFaceCenter ? (
          <div className="w-full max-w-xl h-64 sm:h-72 lg:h-80 relative rounded-2xl overflow-hidden border border-cyan-500/30 shadow-[0_0_30px_rgba(0,229,255,0.15)]">
            <MainAiParticleFace
              height="100%"
              workMode={isAiProcessing ? "thinking" : "face"}
              autoSyncWorkMode={true}
            />
          </div>
        ) : (
          <div className="relative w-48 h-48 sm:w-64 sm:h-64 lg:w-72 lg:h-72 flex items-center justify-center pointer-events-none">
            {/* Outer rotating ring */}
            <div className="absolute inset-0 rounded-full border border-cyan-500/20 border-dashed animate-[spin_60s_linear_infinite]" />
            
            {/* Compass degree markings */}
            <div className="absolute inset-4 rounded-full border border-cyan-500/30 flex items-center justify-center">
              <div className="absolute top-1 text-[10px] font-mono text-cyan-400">N</div>
              <div className="absolute bottom-1 text-[10px] font-mono text-cyan-400">S</div>
              <div className="absolute left-1 text-[10px] font-mono text-cyan-400">W</div>
              <div className="absolute right-1 text-[10px] font-mono text-cyan-400">E</div>
            </div>

            {/* Central Targeting Reticle & Pitch lines */}
            <div className="relative w-32 h-32 flex items-center justify-center">
              <Crosshair className="w-10 h-10 text-cyan-400/80 animate-pulse" />
              
              {/* Horizon Level Bars */}
              <div 
                className="absolute w-44 flex items-center justify-between text-cyan-400/60 font-mono text-[10px] transition-transform duration-300"
                style={{ transform: `rotate(${telemetry.roll_deg}deg)` }}
              >
                <div className="w-14 h-[2px] bg-cyan-400/80 relative">
                  <div className="absolute right-0 bottom-0 w-[2px] h-2 bg-cyan-400" />
                </div>
                <span className="text-[10px] font-bold text-cyan-300">PITCH {telemetry.pitch_deg > 0 ? `+${telemetry.pitch_deg}` : telemetry.pitch_deg}°</span>
                <div className="w-14 h-[2px] bg-cyan-400/80 relative">
                  <div className="absolute left-0 bottom-0 w-[2px] h-2 bg-cyan-400" />
                </div>
              </div>
            </div>

            {/* Target Track Label */}
            <div className="absolute bottom-6 px-2.5 py-0.5 rounded bg-cyan-950/80 border border-cyan-500/40 text-[10px] font-mono text-cyan-300 tracking-wider">
              LOCKED: {telemetry.active_target} (G: {telemetry.g_force.toFixed(1)})
            </div>
          </div>
        )}
      </div>

      {/* ================= BOTTOM ROW: MAP STRIP, STATUS & QUICK ACTIONS ================= */}
      <div className="relative z-20 flex flex-col md:flex-row items-end justify-between gap-4">
        
        {/* Bottom Left / Center: Interactive Map Strip Layer */}
        <div 
          className="cyber-card p-3 rounded-xl border border-cyan-500/30 w-full md:w-80 lg:w-96 space-y-2"
          style={{ backgroundColor: `rgba(6, 17, 34, ${opacityBase + 0.45})` }}
        >
          <div className="flex items-center justify-between text-xs font-mono text-cyan-400 border-b border-cyan-500/20 pb-1">
            <span className="flex items-center gap-1.5 font-hud">
              <Navigation className="w-3.5 h-3.5 text-cyan-400" />
              SPATIAL MAP STRIP
            </span>
            <div className="flex items-center gap-1">
              <button 
                onClick={() => setMapZoom((z) => Math.max(0.8, z - 0.2))}
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300 hover:text-cyan-400 pointer-events-auto"
              >
                -
              </button>
              <span className="text-[10px] text-slate-400 font-mono">{mapZoom.toFixed(1)}x</span>
              <button 
                onClick={() => setMapZoom((z) => Math.min(2.0, z + 0.2))}
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300 hover:text-cyan-400 pointer-events-auto"
              >
                +
              </button>
            </div>
          </div>

          {/* Map Visual Strip */}
          <div className="relative h-20 w-full rounded-lg bg-slate-950/90 border border-cyan-500/20 overflow-hidden flex items-center justify-center">
            {/* Grid Coordinates Background */}
            <div className="absolute inset-0 opacity-20 cyber-grid" />
            
            {/* Tactical Vector Line */}
            <svg className="absolute inset-0 w-full h-full pointer-events-none">
              <path
                d="M 20,50 Q 120,20 220,40 T 360,30"
                fill="none"
                stroke="#00E5FF"
                strokeWidth="2"
                strokeDasharray="4 2"
              />
              <circle cx="120" cy="27" r="4" fill="#7CFFB2" className="animate-ping" />
              <circle cx="120" cy="27" r="4" fill="#7CFFB2" />
            </svg>

            {/* Waypoints */}
            <div className="absolute inset-0 flex items-center justify-around px-4 pointer-events-auto">
              {["WP-ALPHA", "WP-BRAVO", "WP-DELTA", "NODE-ZURICH"].map((wp) => (
                <button
                  key={wp}
                  onClick={() => setActiveWaypoint(wp)}
                  className={`px-2 py-1 rounded text-[10px] font-mono transition-all ${
                    activeWaypoint === wp
                      ? "bg-cyan-500/30 text-cyan-300 border border-cyan-400 font-bold shadow-[0_0_8px_#00E5FF]"
                      : "bg-slate-900/60 text-slate-400 border border-slate-800 hover:text-slate-200"
                  }`}
                >
                  {wp}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Center Bottom: Main Hologram Status Bar - Vision Pro Glass */}
        <div className="flex-1 text-center py-2.5 px-5 rounded-2xl vision-glass border-t border-white/30 backdrop-blur-2xl shadow-[0_15px_35px_rgba(0,0,0,0.6)]">
          <span className="text-[10px] font-mono-tech uppercase tracking-widest text-purple-300/80 block font-bold">
            MASTER BRAIN COGNITIVE STATE
          </span>
          <div 
            className="text-lg lg:text-xl font-extrabold font-hud tracking-wider text-emerald-300 uppercase"
            style={{ filter: `drop-shadow(0 0 ${glowIntensity * 12}px #34D399)` }}
          >
            {hudStatus}
          </div>
        </div>

        {/* Bottom Right: Quick Actions Chip Row with Liquid Buttons */}
        <div className="flex flex-col items-end gap-2.5 w-full md:w-auto">
          <div className="flex items-center gap-2">
            {/* Camera feed toggle */}
            <button
              onClick={() => setCameraEnabled((prev) => !prev)}
              className={`p-2.5 rounded-xl text-xs font-mono-tech transition-all flex items-center gap-1.5 cursor-pointer active:scale-95 ${
                cameraEnabled
                  ? "liquid-btn-cyan"
                  : "liquid-btn-glass text-slate-300"
              }`}
              title="Toggle Live Camera Feed / Drone Matrix"
            >
              {cameraEnabled ? <Camera className="w-3.5 h-3.5" /> : <VideoOff className="w-3.5 h-3.5" />}
              <span>{cameraEnabled ? "CAM LIVE" : "SYNTH MATRIX"}</span>
            </button>

            {/* Visual Token Customizer */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/15 text-[10px] font-mono-tech text-purple-300">
              <Sliders className="w-3.5 h-3.5 text-cyan-300" />
              <span className="font-tech-label font-bold">GLOW:</span>
              <button 
                onClick={() => setGlowIntensity((g) => (g >= 1.0 ? 0.3 : Number((g + 0.3).toFixed(1))))}
                className="text-cyan-300 font-bold hover:underline cursor-pointer"
              >
                {glowIntensity}x
              </button>
            </div>
          </div>

          {/* Action Chips */}
          <div className="flex items-center md:justify-end gap-2 overflow-x-auto max-w-full pb-1 no-scrollbar touch-pan-x flex-nowrap md:flex-wrap">
            {quickActionChips.map((chip) => {
              const Icon = chip.icon;
              return (
                <button
                  key={chip.id}
                  onClick={() => onQuickAction(chip.id, chip.label)}
                  className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-hud tracking-wider transition-all duration-200 flex items-center gap-1.5 min-h-[38px] cursor-pointer active:scale-95 ${
                    chip.active
                      ? "liquid-btn-cyan"
                      : "liquid-btn-glass text-cyan-300 hover:text-white"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{chip.label}</span>
                </button>
              );
            })}
          </div>
        </div>

      </div>
    </div>
  );
};
