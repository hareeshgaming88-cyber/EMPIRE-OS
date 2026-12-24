import React, { useRef, useEffect, useState, useCallback } from "react";
import { 
  Sparkles, 
  Mic, 
  BrainCircuit, 
  Search, 
  Maximize2, 
  Minimize2, 
  RotateCcw, 
  Volume2, 
  VolumeX, 
  Sliders, 
  Activity,
  Layers,
  Radio,
  Eye
} from "lucide-react";
import { jarvisNeuralVoice } from "../services/jarvisNeuralVoice";

export type AiFaceState = "idle" | "listening" | "thinking" | "speaking" | "searching" | "face";

export interface MainAiParticleFaceProps {
  initialState?: AiFaceState;
  workMode?: AiFaceState; // External app work mode (if synced)
  autoSyncWorkMode?: boolean;
  onStateChange?: (state: AiFaceState) => void;
  height?: number | string;
  isCompact?: boolean;
  showControls?: boolean;
  variant?: "full" | "jarvis";
  statusLabel?: string;
  onCoreClick?: () => void;
  onOpenVoice?: () => void;
  onQuickPrompt?: (prompt: string) => void;
}

export interface HolographicArcReactorProps {
  mode?: AiFaceState;
  audioLevel?: number;
  size?: number;
  ambient?: boolean;
  onClick?: () => void;
}

const ARC_DEGREE_LABELS = [
  { deg: 0, label: "000°" },
  { deg: 45, label: "045°" },
  { deg: 90, label: "090°" },
  { deg: 135, label: "135°" },
  { deg: 180, label: "180°" },
  { deg: 225, label: "225°" },
  { deg: 270, label: "270°" },
  { deg: 315, label: "315°" },
];

export const HolographicArcReactorCore: React.FC<HolographicArcReactorProps> = ({
  mode = "idle",
  audioLevel = 0,
  size = 188,
  ambient = false,
  onClick,
}) => {
  const [waveTick, setWaveTick] = useState(0);
  const [liveSpectrum, setLiveSpectrum] = useState<number[]>(() => new Array(40).fill(0));
  const [liveSpeechLevel, setLiveSpeechLevel] = useState(0);

  useEffect(() => {
    if (ambient) return;
    let rafId: number;
    let last = 0;
    const step = (now: number) => {
      const interval = mode === "speaking" ? 28 : 55;
      if (now - last >= interval) {
        last = now;
        if (mode === "speaking") {
          const { bars, level } = jarvisNeuralVoice.sampleSpectrum(40);
          setLiveSpectrum(bars);
          setLiveSpeechLevel(level);
        } else {
          setLiveSpeechLevel((prev) => (prev === 0 ? prev : 0));
        }
        setWaveTick((prev) => prev + 0.34);
      }
      rafId = requestAnimationFrame(step);
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [ambient, mode]);

  const primaryCyan = "#00F0FF";
  const electricBlue = "#3B82F6";
  const stateAccent =
    mode === "listening"
      ? "#10B981"
      : mode === "thinking"
      ? "#3B82F6"
      : mode === "speaking"
      ? "#00F0FF"
      : mode === "searching"
      ? "#38BDF8"
      : "#00F0FF";

  const isReactive =
    mode === "speaking" || mode === "listening" || mode === "thinking" || mode === "searching";
  const hasRealAudio = mode === "speaking" && liveSpeechLevel > 0.015;
  const haloScale =
    mode === "speaking"
      ? 1 + (hasRealAudio ? liveSpeechLevel * 0.22 : Math.abs(Math.sin(waveTick)) * 0.05)
      : isReactive
      ? 1 + Math.abs(Math.sin(waveTick)) * 0.08
      : 1;

  return (
    <div
      onClick={onClick}
      style={{ width: size, height: size }}
      className={`relative flex items-center justify-center select-none ${
        onClick ? "cursor-pointer" : ""
      } ${ambient ? "pointer-events-none" : ""}`}
      title={onClick ? "Tap JARVIS Arc Reactor to speak" : undefined}
    >
      {/* Core ambient plasma halo */}
      <div
        className="absolute inset-4 rounded-full pointer-events-none transition-transform duration-75"
        style={{
          background: `radial-gradient(circle, ${stateAccent}${hasRealAudio ? "4D" : "33"} 0%, rgba(59,130,246,0.14) 45%, transparent 72%)`,
          transform: `scale(${haloScale})`,
        }}
      />

      <svg
        viewBox="0 0 240 240"
        className="w-full h-full overflow-visible drop-shadow-[0_0_14px_rgba(0,240,255,0.45)]"
      >
        <defs>
          <radialGradient id="jarvisCoreGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ECFEFF" stopOpacity="0.95" />
            <stop offset="35%" stopColor="#00F0FF" stopOpacity="0.72" />
            <stop offset="75%" stopColor="#3B82F6" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#020617" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Ring 4 (Outermost slow CCW ring with segmented telemetry dashes + degree ticks) */}
        <g className="arc-spin-4">
          <circle
            cx="120"
            cy="120"
            r="112"
            fill="none"
            stroke={primaryCyan}
            strokeOpacity="0.28"
            strokeWidth="1"
            strokeDasharray="10 6 2 6"
          />
          {Array.from({ length: 60 }).map((_, idx) => {
            const angle = (idx * 6 * Math.PI) / 180;
            const isMajor = idx % 5 === 0;
            const r1 = isMajor ? 102 : 106;
            const r2 = 111;
            const x1 = 120 + Math.cos(angle) * r1;
            const y1 = 120 + Math.sin(angle) * r1;
            const x2 = 120 + Math.cos(angle) * r2;
            const y2 = 120 + Math.sin(angle) * r2;
            return (
              <line
                key={idx}
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={isMajor ? primaryCyan : electricBlue}
                strokeOpacity={isMajor ? 0.85 : 0.42}
                strokeWidth={isMajor ? 1.5 : 0.9}
              />
            );
          })}
        </g>

        {/* Calibrated Static Degree Numbers around perimeter */}
        {!ambient &&
          ARC_DEGREE_LABELS.map((item) => {
            const rad = ((item.deg - 90) * Math.PI) / 180;
            const x = 120 + Math.cos(rad) * 119;
            const y = 120 + Math.sin(rad) * 119;
            return (
              <text
                key={item.label}
                x={x}
                y={y}
                textAnchor="middle"
                dominantBaseline="middle"
                fill="#7DD3FC"
                fontSize="6.5"
                fontFamily="JetBrains Mono, monospace"
                opacity="0.88"
              >
                {item.label}
              </text>
            );
          })}

        {/* Ring 3 (Medium CW segmented Arc Reactor cobalt/cyan collar) */}
        <g className="arc-spin-1">
          <circle
            cx="120"
            cy="120"
            r="93"
            fill="none"
            stroke={electricBlue}
            strokeOpacity="0.6"
            strokeWidth="2.4"
            strokeDasharray="36 14 14 14"
          />
          <circle
            cx="120"
            cy="120"
            r="88"
            fill="none"
            stroke={primaryCyan}
            strokeOpacity="0.45"
            strokeWidth="1"
            strokeDasharray="4 8"
          />
        </g>

        {/* Reactive Radial Audio Wave Ring (40 dynamic wave bars pulsing with speech/thought/mic) */}
        <g>
          {Array.from({ length: 40 }).map((_, i) => {
            const angle = (i * 9 * Math.PI) / 180;
            const specVal = liveSpectrum[i] || 0;
            const baseAmp =
              mode === "speaking"
                ? 3.5 + (hasRealAudio ? specVal * 22 : Math.abs(Math.sin(waveTick * 1.4 + i * 0.45)) * 4)
                : mode === "listening"
                ? 4 +
                  Math.abs(Math.sin(waveTick * 1.9 + i * 0.5)) *
                    (8 + Math.min(8, audioLevel / 12))
                : mode === "thinking"
                ? 4 + Math.abs(Math.cos(waveTick * 2.1 + i * 0.4)) * 9
                : 2 + Math.abs(Math.sin(waveTick * 0.6 + i * 0.35)) * 2.5;
            const innerR = 67;
            const outerR = innerR + baseAmp;
            return (
              <line
                key={i}
                x1={120 + Math.cos(angle) * innerR}
                y1={120 + Math.sin(angle) * innerR}
                x2={120 + Math.cos(angle) * outerR}
                y2={120 + Math.sin(angle) * outerR}
                stroke={stateAccent}
                strokeOpacity={isReactive ? 0.92 : 0.48}
                strokeWidth="2"
                strokeLinecap="round"
              />
            );
          })}
        </g>

        {/* Ring 2 (Fast CCW glowing electric blue inner ring) */}
        <g className="arc-spin-2">
          <circle
            cx="120"
            cy="120"
            r="61"
            fill="none"
            stroke={primaryCyan}
            strokeOpacity="0.88"
            strokeWidth="2"
            strokeDasharray="24 10 8 10"
          />
          <circle
            cx="120"
            cy="120"
            r="56"
            fill="none"
            stroke={electricBlue}
            strokeOpacity="0.65"
            strokeWidth="1.2"
            strokeDasharray="12 6"
          />
        </g>

        {/* Ring 1 (Innermost ultra-fast CW turbine ring) */}
        <g className="arc-spin-3">
          <circle
            cx="120"
            cy="120"
            r="43"
            fill="none"
            stroke="#BAE6FD"
            strokeOpacity="0.9"
            strokeWidth="1.8"
            strokeDasharray="14 6 4 6"
          />
          {[0, 120, 240].map((deg) => {
            const rad = (deg * Math.PI) / 180;
            return (
              <line
                key={deg}
                x1={120 + Math.cos(rad) * 28}
                y1={120 + Math.sin(rad) * 28}
                x2={120 + Math.cos(rad) * 43}
                y2={120 + Math.sin(rad) * 43}
                stroke={primaryCyan}
                strokeWidth="2"
              />
            );
          })}
        </g>

        {/* Central glowing Arc Reactor plasma lens */}
        <circle cx="120" cy="120" r="32" fill="url(#jarvisCoreGlow)" />
        <polygon
          points="120,101 136,129 104,129"
          fill="none"
          stroke="#ECFEFF"
          strokeWidth="1.8"
          strokeOpacity="0.92"
        />
        <circle cx="120" cy="120" r="10" fill="#ECFEFF" fillOpacity="0.9" />
      </svg>
    </div>
  );
};

export const MainAiParticleFace: React.FC<MainAiParticleFaceProps> = ({
  initialState = "listening",
  workMode,
  autoSyncWorkMode = true,
  onStateChange,
  height = 420,
  isCompact = false,
  showControls = true,
  variant = "full",
  statusLabel,
  onCoreClick,
  onOpenVoice,
  onQuickPrompt,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Active state: default to listening (Face option removed)
  const initialResolved: AiFaceState = initialState === "face" ? "listening" : initialState;
  const [activeState, setActiveState] = useState<AiFaceState>(initialResolved);
  const [isManualOverride, setIsManualOverride] = useState<boolean>(false);
  const [isFullScreen, setIsFullScreen] = useState(false);
  const [particleTargetCount, setParticleTargetCount] = useState<number>(8192);
  const [isMicEnabled, setIsMicEnabled] = useState(false);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [currentFps, setCurrentFps] = useState<number>(60);
  const [showSettings, setShowSettings] = useState(false);
  const [interactiveTracking, setInteractiveTracking] = useState(true);

  // Audio stream refs
  const micStreamRef = useRef<MediaStream | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const audioLevelRef = useRef<number>(0);

  // Mouse & interaction refs
  const mouseRef = useRef<{ x: number; y: number; isHovering: boolean }>({ x: 0, y: 0, isHovering: false });
  const rotationRef = useRef<{ yaw: number; pitch: number; targetYaw: number; targetPitch: number }>({
    yaw: 0,
    pitch: 0,
    targetYaw: 0,
    targetPitch: 0,
  });

  // Sync with external workMode prop if not in manual override
  useEffect(() => {
    if (workMode && autoSyncWorkMode && !isManualOverride) {
      const targetState = workMode === "face" ? "listening" : workMode;
      setActiveState(targetState);
    }
  }, [workMode, autoSyncWorkMode, isManualOverride]);

  const handleSelectState = (state: AiFaceState, manual: boolean = true) => {
    const safeState = state === "face" ? "listening" : state;
    if (manual) {
      setIsManualOverride(true);
    }
    setActiveState(safeState);
    onStateChange?.(safeState);
  };

  const handleResetToAuto = () => {
    setIsManualOverride(false);
    if (workMode) {
      const targetState = workMode === "face" ? "listening" : workMode;
      setActiveState(targetState);
      onStateChange?.(targetState);
    }
  };

  // Toggle Microphone for real acoustic reactivity
  const toggleMicrophone = async () => {
    if (isMicEnabled) {
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
        micStreamRef.current = null;
      }
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
      setIsMicEnabled(false);
      audioLevelRef.current = 0;
      setAudioLevel(0);
      return;
    }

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
        // If not already in listening state, smoothly transition to listening!
        if (activeState !== "listening") {
          handleSelectState("listening", true);
        }
      }
    } catch (err) {
      console.warn("Could not acquire microphone stream:", err);
      setIsMicEnabled(false);
    }
  };

  // Cleanup mic on unmount
  useEffect(() => {
    return () => {
      if (micStreamRef.current) {
        micStreamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, []);

  // Main 12,000 Particle Physics Engine
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let isRunning = true;
    let animId: number;

    const count = variant === "jarvis" ? 2600 : particleTargetCount;

    // Particle memory buffers
    const posX = new Float32Array(count);
    const posY = new Float32Array(count);
    const posZ = new Float32Array(count);

    const targetX = new Float32Array(count);
    const targetY = new Float32Array(count);
    const targetZ = new Float32Array(count);

    const velX = new Float32Array(count);
    const velY = new Float32Array(count);
    const velZ = new Float32Array(count);

    // Particle color palettes: R, G, B
    const colR = new Uint8Array(count);
    const colG = new Uint8Array(count);
    const colB = new Uint8Array(count);
    const size = new Float32Array(count);

    // State anchors pre-calculation
    const faceCoords = new Float32Array(count * 3);
    const listenCoords = new Float32Array(count * 3);
    const thinkCoords = new Float32Array(count * 3);
    const searchCoords = new Float32Array(count * 3);

    // 1. Generate 3D Face Geometry (Facial contour, jaw, cheekbones, nose bridge, eyes, lips, cranial aura)
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      const ratio = i / count;

      if (ratio < 0.22) {
        // Head / Cranial Ellipsoid dome & forehead
        const theta = Math.random() * Math.PI * 2;
        const phi = Math.acos(2 * Math.random() - 1);
        const radX = 85 + (Math.random() - 0.5) * 8;
        const radY = 105 + (Math.random() - 0.5) * 10;
        const radZ = 80 + (Math.random() - 0.5) * 10;
        faceCoords[idx] = Math.sin(phi) * Math.cos(theta) * radX;
        faceCoords[idx + 1] = Math.cos(phi) * radY - 15;
        faceCoords[idx + 2] = Math.sin(phi) * Math.sin(theta) * radZ * 0.85;
      } else if (ratio < 0.38) {
        // Eyes & Eyebrow Arches
        const isLeft = i % 2 === 0;
        const eyeOffsetX = isLeft ? -34 : 34;
        const eyeOffsetY = -22;
        const angle = Math.random() * Math.PI * 2;
        const eyeRadius = 6 + Math.random() * 14;
        const elongation = 1.6;
        faceCoords[idx] = eyeOffsetX + Math.cos(angle) * eyeRadius * elongation;
        faceCoords[idx + 1] = eyeOffsetY + Math.sin(angle) * (eyeRadius * 0.65) - (isLeft ? 2 : 2);
        faceCoords[idx + 2] = 42 + (Math.random() - 0.5) * 6;
      } else if (ratio < 0.50) {
        // Nose Bridge & Tip (Cyber taper)
        const t = Math.random();
        const noseY = -18 + t * 42; // down to tip
        const width = 2 + t * 9;
        const spread = (Math.random() - 0.5) * width;
        faceCoords[idx] = spread;
        faceCoords[idx + 1] = noseY;
        faceCoords[idx + 2] = 40 + t * 24 - Math.abs(spread) * 1.5;
      } else if (ratio < 0.64) {
        // Lips & Mouth Contour
        const lipT = (Math.random() - 0.5) * 2; // -1 to 1
        const lipCurve = (1 - lipT * lipT);
        const lipY = 44 + lipCurve * (i % 2 === 0 ? -4 : 4) + (Math.random() - 0.5) * 2;
        faceCoords[idx] = lipT * 26;
        faceCoords[idx + 1] = lipY;
        faceCoords[idx + 2] = 46 + lipCurve * 8;
      } else if (ratio < 0.84) {
        // Jawline & Chin Contour (Tapering V-shape)
        const jawAngle = (Math.random() - 0.5) * Math.PI * 0.9;
        const jawR = 78 + Math.cos(jawAngle * 2) * 15;
        faceCoords[idx] = Math.sin(jawAngle) * jawR * 0.95;
        faceCoords[idx + 1] = 10 + Math.cos(jawAngle) * 78;
        faceCoords[idx + 2] = 20 + Math.cos(jawAngle) * 35;
      } else {
        // Outer Synaptic Floating Aura / Neural Halo
        const angle = Math.random() * Math.PI * 2;
        const haloR = 105 + Math.random() * 35;
        const haloY = (Math.random() - 0.5) * 200;
        faceCoords[idx] = Math.cos(angle) * haloR;
        faceCoords[idx + 1] = haloY;
        faceCoords[idx + 2] = Math.sin(angle) * (haloR * 0.7);
      }
    }

    // 2. Generate Listening State: Acoustic Ripples, Concentric Rings & Audio Ribbons
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      const ringGroup = i % 8;
      const angle = (i / count) * Math.PI * 2 * 12 + Math.random() * 0.2;
      const baseRadius = 25 + ringGroup * 18 + (Math.random() - 0.5) * 6;
      const verticalElevation = (ringGroup - 3.5) * 14 + (Math.random() - 0.5) * 8;

      listenCoords[idx] = Math.cos(angle) * baseRadius;
      listenCoords[idx + 1] = verticalElevation + Math.sin(angle * 4) * 8;
      listenCoords[idx + 2] = Math.sin(angle) * (baseRadius * 0.8);
    }

    // 3. Generate Thinking State: Synaptic Double-Helix Galaxy Vortex
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      const arm = i % 3;
      const progress = i / count;
      const spiralRadius = 15 + Math.sqrt(progress) * 135;
      const armAngle = arm * ((Math.PI * 2) / 3) + progress * Math.PI * 7;
      const helixZ = Math.sin(progress * Math.PI * 6) * 45;

      thinkCoords[idx] = Math.cos(armAngle) * spiralRadius;
      thinkCoords[idx + 1] = Math.sin(armAngle) * (spiralRadius * 0.5) + (Math.random() - 0.5) * 12;
      thinkCoords[idx + 2] = helixZ + (Math.random() - 0.5) * 16;
    }

    // 4. Generate Searching State: 3D Spherical Radar Coordinate Grid & Lidar Sweep
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);
      const rad = 115 + (Math.random() - 0.5) * 8;

      // Latitudes / Longitudes radar dome
      searchCoords[idx] = rad * Math.sin(phi) * Math.cos(theta);
      searchCoords[idx + 1] = rad * Math.cos(phi) * 0.9;
      searchCoords[idx + 2] = rad * Math.sin(phi) * Math.sin(theta);
    }

    // Initial particle placement: Snap directly to canonical face coordinates without entrance animation
    for (let i = 0; i < count; i++) {
      const idx = i * 3;
      posX[i] = faceCoords[idx];
      posY[i] = faceCoords[idx + 1];
      posZ[i] = faceCoords[idx + 2];
      targetX[i] = faceCoords[idx];
      targetY[i] = faceCoords[idx + 1];
      targetZ[i] = faceCoords[idx + 2];
      velX[i] = 0;
      velY[i] = 0;
      velZ[i] = 0;
      size[i] = Math.random() < 0.15 ? 2.0 : 1.2;

      // Default Indigo/Cyan palette
      if (variant === "jarvis") {
        colR[i] = 99;
        colG[i] = 102;
        colB[i] = 241;
      } else {
        colR[i] = 0;
        colG[i] = 229;
        colB[i] = 255;
      }
    }

    let lastFrameTime = performance.now();
    let frameCount = 0;
    let fpsTimer = performance.now();
    let radarSweepAngle = 0;
    let thinkingRotation = 0;
    let listeningWaveTime = 0;

    // Resize handling with DPR and hard safety clamp
    const updateSize = () => {
      if (!canvas) return;
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetW = Math.max(10, Math.floor(rect.width * dpr));
      const targetH = Math.max(10, Math.floor(rect.height * dpr));

      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
    };
    updateSize();

    // The Animation Loop
    const render = (time: number) => {
      if (!isRunning) return;

      try {
        const dt = Math.min((time - lastFrameTime) / 1000, 0.1);
        lastFrameTime = time;

        // FPS tracking
        frameCount++;
        if (time - fpsTimer > 500) {
          setCurrentFps(Math.round((frameCount * 1000) / (time - fpsTimer)));
          frameCount = 0;
          fpsTimer = time;
        }

        // Audio analysis if mic is active
        let currentDecibel = 0;
        if (analyserRef.current) {
          try {
            const audioBuffer = new Uint8Array(analyserRef.current.frequencyBinCount);
            analyserRef.current.getByteFrequencyData(audioBuffer);
            let sum = 0;
            for (let b = 0; b < audioBuffer.length; b++) sum += audioBuffer[b];
            currentDecibel = sum / audioBuffer.length;
            audioLevelRef.current = currentDecibel;
            setAudioLevel(Math.min(100, Math.round((currentDecibel / 128) * 100)));
          } catch {
            // Ignore audio buffer read hiccups
          }
        } else if (activeState === "listening") {
          // Organic simulated audio fluctuation when in listening state
          currentDecibel = 25 + Math.sin(time * 0.005) * 20 + Math.sin(time * 0.012) * 15;
          audioLevelRef.current = currentDecibel;
        }

        const active = activeState;

        // Update time variables for dynamic animated states ONLY
        if (active !== "face") {
          listeningWaveTime += dt * (2.8 + (currentDecibel / 40));
          thinkingRotation += dt * 3.6;
          radarSweepAngle = (radarSweepAngle + dt * 2.2) % (Math.PI * 2);
        }

        // Smooth camera yaw and pitch: Steady and centered when in face mode, interactive for others
        const rot = rotationRef.current;
        if (active === "face") {
          rot.targetYaw = 0;
          rot.targetPitch = 0;
          rot.yaw = 0;
          rot.pitch = 0;
        } else {
          rot.yaw += (rot.targetYaw - rot.yaw) * 0.08;
          rot.pitch += (rot.targetPitch - rot.pitch) * 0.08;
        }

        const cosYaw = Math.cos(rot.yaw);
        const sinYaw = Math.sin(rot.yaw);
        const cosPitch = Math.cos(rot.pitch);
        const sinPitch = Math.sin(rot.pitch);

        // Color target per state (Iron Man JARVIS #00F0FF cyan + electric blue palette)
        let baseR = 0, baseG = 240, baseB = 255; // Idle: Holographic Cyan (#00F0FF)
        if (active === "face") {
          baseR = 0; baseG = 240; baseB = 255;
        } else if (active === "listening") {
          baseR = 16; baseG = 235; baseB = 185; // Listening: Electric Cyan-Mint
        } else if (active === "thinking") {
          baseR = 59; baseG = 130; baseB = 246; // Thinking: Electric Blue (#3B82F6)
        } else if (active === "speaking") {
          baseR = 0; baseG = 240; baseB = 255; // Speaking: Bright Arc Cyan (#00F0FF)
        } else if (active === "searching") {
          baseR = 56; baseG = 189; baseB = 248; // Searching: Sky Radar Blue
        }

        // Select active target coordinates buffer & apply state-specific dynamic physics
        let coordsBuffer: Float32Array;
        if (active === "face") coordsBuffer = faceCoords;
        else if (active === "idle") coordsBuffer = searchCoords;
        else if (active === "listening" || active === "speaking") coordsBuffer = listenCoords;
        else if (active === "thinking") coordsBuffer = thinkCoords;
        else coordsBuffer = searchCoords;

        // Update particle targets and physics
        const spring = active === "thinking" || active === "speaking" ? 0.095 : 0.065;
        const damping = 0.87;

        const speakingEnergy =
          active === "speaking" ? jarvisNeuralVoice.sampleSpectrum(12).level : 0;

        for (let i = 0; i < count; i++) {
          const idx = i * 3;

          if (active === "face") {
            posX[i] = faceCoords[idx];
            posY[i] = faceCoords[idx + 1];
            posZ[i] = faceCoords[idx + 2];
            velX[i] = 0;
            velY[i] = 0;
            velZ[i] = 0;
          } else {
            let tx = coordsBuffer[idx];
            let ty = coordsBuffer[idx + 1];
            let tz = coordsBuffer[idx + 2];

            if (active === "idle") {
              // Calm, gentle breathing orb rotation
              const breathe = 0.92 + Math.sin(time * 0.0018) * 0.05;
              const spin = time * 0.00028;
              const rx = tx * Math.cos(spin) - tz * Math.sin(spin);
              const rz = tx * Math.sin(spin) + tz * Math.cos(spin);
              tx = rx * breathe;
              ty = ty * breathe;
              tz = rz * breathe;
            } else if (active === "listening") {
              // Acoustic frequency waves radiating outward
              const dist = Math.sqrt(tx * tx + tz * tz);
              const ripple = Math.sin(dist * 0.12 - listeningWaveTime) * (4 + (currentDecibel / 12));
              ty += ripple;
              const radialPush = 1 + (ripple * 0.016);
              tx *= radialPush;
              tz *= radialPush;
            } else if (active === "speaking") {
              // Real-time AnalyserNode vocal waveform pulse synced directly to neural audio output
              const liveAmp = speakingEnergy > 0.01
                ? 4 + speakingEnergy * 28
                : 3 + Math.abs(Math.sin(time * 0.006)) * 4;
              const dist = Math.sqrt(tx * tx + tz * tz);
              const wave = Math.sin(dist * 0.1 - time * 0.012) * liveAmp;
              ty += wave;
              const expand = 1.0 + (speakingEnergy > 0.01 ? speakingEnergy * 0.16 : Math.abs(Math.sin(time * 0.005)) * 0.03);
              tx *= expand;
              tz *= expand;
            } else if (active === "thinking") {
              // Continuous swirling spiral rotation around center Y
              const cosSpin = Math.cos(thinkingRotation * (0.4 + (i % 3) * 0.2));
              const sinSpin = Math.sin(thinkingRotation * (0.4 + (i % 3) * 0.2));
              const rx = tx * cosSpin - tz * sinSpin;
              const rz = tx * sinSpin + tz * cosSpin;
              tx = rx;
              tz = rz;
              ty += Math.sin(thinkingRotation * 2 + i * 0.1) * 4;
            } else if (active === "searching") {
              // Dynamic radar beam sweep: particles illuminate as scanner sweeps past them
              const angle = Math.atan2(tz, tx);
              const diff = Math.abs(((angle - radarSweepAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
              if (diff < 0.25) {
                tx *= 1.05;
                ty *= 1.05;
                tz *= 1.05;
              }
            }

            targetX[i] = tx;
            targetY[i] = ty;
            targetZ[i] = tz;

            velX[i] = (velX[i] + (targetX[i] - posX[i]) * spring) * damping;
            velY[i] = (velY[i] + (targetY[i] - posY[i]) * spring) * damping;
            velZ[i] = (velZ[i] + (targetZ[i] - posZ[i]) * spring) * damping;

            posX[i] += velX[i];
            posY[i] += velY[i];
            posZ[i] += velZ[i];
          }

          if (variant === "jarvis") {
            colR[i] = colR[i] + (baseR - colR[i]) * 0.12;
            colG[i] = colG[i] + (baseG - colG[i]) * 0.12;
            colB[i] = colB[i] + (baseB - colB[i]) * 0.12;
          } else if (i % 4 === 0) {
            colR[i] = baseR;
            colG[i] = baseG;
            colB[i] = baseB;
          }
        }

        // Render onto canvas with crash guards
        const width = canvas.width;
        const height = canvas.height;
        if (width < 10 || height < 10 || !isFinite(width) || !isFinite(height)) {
          animId = requestAnimationFrame(render);
          return;
        }
        const cx = width / 2;
        const cy = height / 2;
        const fov = Math.min(width, height) * 1.35;
        const cameraDistance = 320;

      // Clear canvas (match deep Stark #020617 holographic surface)
      ctx.fillStyle = "#020617";
      ctx.fillRect(0, 0, width, height);

      // Safe ambient background glow radial gradient matching current state
      const glowRadius = Math.max(15, Math.min(width, height) * (variant === "jarvis" ? 0.52 : 0.45));
      const glowGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowRadius);
      glowGrad.addColorStop(0, `rgba(${baseR}, ${baseG}, ${baseB}, ${variant === "jarvis" ? 0.24 : 0.14})`);
      glowGrad.addColorStop(0.55, `rgba(${baseR}, ${baseG}, ${baseB}, ${variant === "jarvis" ? 0.08 : 0.03})`);
      glowGrad.addColorStop(1, "rgba(2, 6, 23, 0)");
      ctx.fillStyle = glowGrad;
      ctx.fillRect(0, 0, width, height);

      // Additive particle blending for high-tech neon brilliance
      ctx.globalCompositeOperation = "lighter";

      // Draw all 12,000 particles with depth perspective
      for (let i = 0; i < count; i++) {
        // 3D Rotation Transform
        const px = posX[i];
        const py = posY[i];
        const pz = posZ[i];

        // Yaw (around Y axis)
        const x1 = px * cosYaw + pz * sinYaw;
        const z1 = -px * sinYaw + pz * cosYaw;

        // Pitch (around X axis)
        const y2 = py * cosPitch - z1 * sinPitch;
        const z2 = py * sinPitch + z1 * cosPitch;

        // Perspective Projection
        const depth = z2 + cameraDistance;
        if (depth <= 20) continue; // behind camera clipping

        const scale = fov / depth;
        const sx = cx + x1 * scale;
        const sy = cy + y2 * scale;

        // Screen clipping check & NaN guard
        if (!isFinite(sx) || !isFinite(sy) || sx < -10 || sx > width + 10 || sy < -10 || sy > height + 10) continue;

        // Depth alpha and particle size
        const depthAlpha = Math.min(Math.max((z2 + 140) / 280, 0.15), 1.0);
        const pSize = Math.max(0.8, size[i] * scale * 0.85);

        // State highlight boosts
        let r = colR[i];
        let g = colG[i];
        let b = colB[i];

        if (active === "searching") {
          const angle = Math.atan2(pz, px);
          const diff = Math.abs(((angle - radarSweepAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          if (diff < 0.2) {
            // Bright scanner line highlight
            r = 255; g = 255; b = 255;
          }
        }

        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${depthAlpha * 0.85})`;
        ctx.fillRect(sx - pSize / 2, sy - pSize / 2, pSize, pSize);
      }

      // Reset composite operation
      ctx.globalCompositeOperation = "source-over";

      // Render radar sweep line in Searching mode
      if (active === "searching") {
        ctx.save();
        ctx.strokeStyle = `rgba(245, 158, 11, 0.4)`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(width, height) * 0.32, 0, Math.PI * 2);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(cx, cy, Math.min(width, height) * 0.2, 0, Math.PI * 2);
        ctx.stroke();

        const sweepX = cx + Math.cos(radarSweepAngle) * (Math.min(width, height) * 0.35);
        const sweepY = cy + Math.sin(radarSweepAngle) * (Math.min(width, height) * 0.35);
        ctx.strokeStyle = `rgba(255, 255, 255, 0.7)`;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(sweepX, sweepY);
        ctx.stroke();
        ctx.restore();
      }
    } catch (renderErr) {
      // Graceful recovery: prevent unhandled exception from crashing React or canvas
      console.warn("[MainAiParticleFace] Safe render recovery:", renderErr);
    }

    animId = requestAnimationFrame(render);
  };

  animId = requestAnimationFrame(render);

    // Mouse tracking on container
    const handleMouseMove = (e: MouseEvent) => {
      if (!interactiveTracking || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;

      rotationRef.current.targetYaw = normX * 0.55;
      rotationRef.current.targetPitch = -normY * 0.35;
    };

    const handleMouseLeave = () => {
      rotationRef.current.targetYaw = 0;
      rotationRef.current.targetPitch = 0;
    };

    const containerEl = containerRef.current;
    if (containerEl) {
      containerEl.addEventListener("mousemove", handleMouseMove);
      containerEl.addEventListener("mouseleave", handleMouseLeave);
    }

    const handleResize = () => {
      updateSize();
    };
    window.addEventListener("resize", handleResize);

    return () => {
      isRunning = false;
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      if (containerEl) {
        containerEl.removeEventListener("mousemove", handleMouseMove);
        containerEl.removeEventListener("mouseleave", handleMouseLeave);
      }
    };
  }, [activeState, particleTargetCount, interactiveTracking, variant]);

  // Pill tab configuration: 3 states (Listening, Thinking, Searching)
  const statePills: { id: AiFaceState; label: string; icon: React.ComponentType<{ className?: string }>; color: string }[] = [
    { id: "listening", label: "Listening", icon: Mic, color: "text-emerald-400 border-emerald-500/40 bg-emerald-950/40 active:bg-emerald-500 active:text-slate-950" },
    { id: "thinking", label: "Thinking", icon: BrainCircuit, color: "text-purple-400 border-purple-500/40 bg-purple-950/40 active:bg-purple-500 active:text-slate-950" },
    { id: "searching", label: "Searching", icon: Search, color: "text-amber-400 border-amber-500/40 bg-amber-950/40 active:bg-amber-500 active:text-slate-950" },
  ];

  const currentActive = activeState === "face" ? "listening" : activeState;

  if (variant === "jarvis") {
    const stateDot =
      currentActive === "listening"
        ? "bg-emerald-400"
        : currentActive === "thinking"
        ? "bg-[#3B82F6]"
        : currentActive === "speaking"
        ? "bg-[#00F0FF]"
        : currentActive === "searching"
        ? "bg-sky-400"
        : "bg-[#00F0FF]";

    const stateTextColor =
      currentActive === "listening"
        ? "text-emerald-300"
        : currentActive === "thinking"
        ? "text-blue-300"
        : currentActive === "speaking"
        ? "text-[#00F0FF]"
        : currentActive === "searching"
        ? "text-sky-300"
        : "text-cyan-200";

    const resolvedLabel =
      statusLabel ||
      (currentActive === "listening"
        ? "Acoustic Array Active · English, മലയാളം, or Manglish"
        : currentActive === "thinking"
        ? "Neural Core Processing..."
        : currentActive === "speaking"
        ? "Synthesizing Voice Output..."
        : currentActive === "searching"
        ? "Dispatching OS Command..."
        : "Arc Core Ready · Tap reactor or mic to speak");

    return (
      <div
        ref={containerRef}
        className="relative w-full flex flex-col items-center justify-center select-none overflow-hidden jarvis-hud-chamfer-sm border border-cyan-500/35 bg-[#020617]/90 shadow-[inset_0_0_24px_rgba(0,240,255,0.08)]"
        style={{ height: Math.max(216, typeof height === "number" ? height : 216) }}
      >
        <canvas
          ref={canvasRef}
          onClick={onCoreClick}
          className={`absolute inset-0 w-full h-full object-cover opacity-55 ${
            onCoreClick ? "cursor-pointer" : "cursor-default"
          }`}
          title={onCoreClick ? "Click to toggle voice input" : undefined}
        />

        {/* Subtle Horizontal HUD Targeting Hairlines */}
        <div className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 h-[1px] bg-gradient-to-r from-cyan-500/30 via-transparent to-cyan-500/30" />
        <div className="pointer-events-none absolute top-2.5 left-3 w-3.5 h-3.5 border-t border-l border-[#00F0FF]/70" />
        <div className="pointer-events-none absolute top-2.5 right-3 w-3.5 h-3.5 border-t border-r border-[#00F0FF]/70" />
        <div className="pointer-events-none absolute bottom-2.5 left-3 w-3.5 h-3.5 border-b border-l border-[#00F0FF]/70" />
        <div className="pointer-events-none absolute bottom-2.5 right-3 w-3.5 h-3.5 border-b border-r border-[#00F0FF]/70" />

        {/* Left & Right Minimal Telemetry Readouts */}
        <div className="hidden sm:flex flex-col gap-1 pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 font-mono-tech text-[10px] text-cyan-300/80">
          <span>ARC REACTOR</span>
          <span className="text-[#00F0FF]">
            {currentActive === "idle" ? "STANDBY" : currentActive.toUpperCase()}
          </span>
        </div>
        <div className="hidden sm:flex flex-col items-end gap-1 pointer-events-none absolute right-5 top-1/2 -translate-y-1/2 font-mono-tech text-[10px] text-cyan-300/80">
          <span>MATRIX FPS</span>
          <span className="text-[#00F0FF] tabular-nums">{currentFps} Hz</span>
        </div>

        {/* 4-Ring Holographic Arc Reactor Centerpiece */}
        <div className="relative z-10 -mt-3">
          <HolographicArcReactorCore
            mode={currentActive}
            audioLevel={audioLevel}
            size={168}
            onClick={onCoreClick}
          />
        </div>

        {/* Clean Unboxed Status Caption */}
        <div className="pointer-events-none absolute inset-x-0 bottom-2 flex items-center justify-center gap-2 z-10 px-4 text-[11px] font-medium">
          <span
            className={`w-1.5 h-1.5 rounded-full shrink-0 ${stateDot} ${
              currentActive === "idle" ? "" : "animate-pulse"
            }`}
          />
          <span className={`${stateTextColor} tracking-wide truncate`}>{resolvedLabel}</span>
        </div>
      </div>
    );
  }

  return (
    <div 
      ref={containerRef}
      className={`relative w-full rounded-2xl sm:rounded-3xl border border-slate-800 bg-slate-950 overflow-hidden shadow-2xl transition-all select-none ${
        isFullScreen ? "fixed inset-0 z-50 rounded-none border-none h-screen" : ""
      }`}
      style={{ minHeight: isFullScreen ? "100vh" : height }}
    >
      {/* 3D Canvas Background Layer */}
      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full object-cover z-0 cursor-grab active:cursor-grabbing"
      />

      {/* Cyberpunk HUD Grid Accents */}
      <div className="absolute inset-0 pointer-events-none z-10 scanlines opacity-30" />
      <div className="absolute top-3 left-3 w-4 h-4 border-t-2 border-l-2 border-cyan-400/80 pointer-events-none z-10" />
      <div className="absolute top-3 right-3 w-4 h-4 border-t-2 border-r-2 border-cyan-400/80 pointer-events-none z-10" />
      <div className="absolute bottom-3 left-3 w-4 h-4 border-b-2 border-l-2 border-cyan-400/80 pointer-events-none z-10" />
      <div className="absolute bottom-3 right-3 w-4 h-4 border-b-2 border-r-2 border-cyan-400/80 pointer-events-none z-10" />

      {/* ================= TOP BAR: Headline & Telemetry Badges ================= */}
      <div className="relative z-20 flex flex-wrap items-center justify-between gap-3 p-4 sm:p-6 pb-0">
        
        {/* Headline: "Three states. 12,000 particles." */}
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full animate-ping ${
              currentActive === "listening" ? "bg-emerald-400" :
              currentActive === "thinking" ? "bg-purple-400" : "bg-amber-400"
            }`} />
            <span className="text-[11px] font-mono uppercase tracking-widest text-slate-400 font-bold">
              NEURAL MATRIX CORE // v3.4
            </span>
            {isManualOverride ? (
              <span className="px-2 py-0.5 rounded text-[9px] font-mono bg-purple-950/80 text-purple-300 border border-purple-500/40">
                MANUAL LOCK
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded text-[9px] font-mono bg-cyan-950/80 text-cyan-300 border border-cyan-500/40">
                AUTO WORK-MODE SYNC
              </span>
            )}
          </div>
          
          <h2 className="text-xl sm:text-2xl lg:text-3xl font-bold tracking-tight text-white flex items-baseline gap-2">
            <span>Three states.</span>
            <span className={`${
              currentActive === "listening" ? "text-emerald-400" :
              currentActive === "thinking" ? "text-purple-400" : "text-amber-400"
            }`}>
              {particleTargetCount.toLocaleString()} particles.
            </span>
          </h2>
        </div>

        {/* Live FPS, Audio & Action Buttons */}
        <div className="flex items-center gap-2 text-xs font-mono">
          {/* Audio Reactivity toggle button */}
          <button
            onClick={toggleMicrophone}
            className={`px-2.5 py-1.5 rounded-xl border flex items-center gap-1.5 transition-all ${
              isMicEnabled 
                ? "bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.3)] animate-pulse" 
                : "bg-slate-900/80 border-slate-700 text-slate-400 hover:text-slate-200"
            }`}
            title={isMicEnabled ? "Microphone Active (Audio Reactive)" : "Enable Microphone for live voice reaction"}
          >
            {isMicEnabled ? <Mic className="w-3.5 h-3.5 text-emerald-400" /> : <Volume2 className="w-3.5 h-3.5" />}
            <span className="text-[11px]">{isMicEnabled ? `MIC ON ${audioLevel}%` : "MIC AUDIO"}</span>
          </button>

          {/* Quick manual / auto reset */}
          {isManualOverride && (
            <button
              onClick={handleResetToAuto}
              className="px-2.5 py-1.5 rounded-xl bg-slate-900 border border-slate-700 text-cyan-400 hover:border-cyan-400 transition-all flex items-center gap-1 text-[11px]"
              title="Resume automatic work mode synchronization"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sync Mode</span>
            </button>
          )}

          {/* Settings / Particle Count dropdown trigger */}
          <button
            onClick={() => setShowSettings(!showSettings)}
            className={`p-2 rounded-xl bg-slate-900 border transition-all ${
              showSettings ? "border-cyan-400 text-cyan-300" : "border-slate-800 text-slate-400 hover:text-white"
            }`}
            title="Configure particle density"
          >
            <Sliders className="w-4 h-4" />
          </button>

          {/* Fullscreen Button */}
          <button
            onClick={() => setIsFullScreen(!isFullScreen)}
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-white transition-all"
            title={isFullScreen ? "Exit Fullscreen" : "Fullscreen Matrix"}
          >
            {isFullScreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {/* Settings popover for Particle Density - 8K Standard Pinned */}
      {showSettings && (
        <div className="absolute top-20 right-6 z-30 p-4 rounded-2xl bg-slate-900/95 border border-slate-700 shadow-2xl backdrop-blur-xl w-64 space-y-3 animate-in fade-in duration-150">
          <div className="flex items-center justify-between text-xs font-mono text-slate-300 border-b border-slate-800 pb-2">
            <span>RENDERING STANDARD</span>
            <span className="text-cyan-400 font-bold">8K ULTRA-HD</span>
          </div>

          <div className="p-2.5 rounded-xl bg-slate-950 border border-cyan-500/30 text-center">
            <span className="text-xs font-mono font-bold text-cyan-300 block">
              8,192 ACTIVE NODES
            </span>
            <span className="text-[10px] font-mono text-slate-400">
              Pinned 8K Standard // Locked 60 FPS
            </span>
          </div>

          <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 pt-1">
            <span>Mouse Look Tracking</span>
            <input
              type="checkbox"
              checked={interactiveTracking}
              onChange={(e) => setInteractiveTracking(e.target.checked)}
              className="rounded accent-cyan-400"
            />
          </div>

          <div className="text-[10px] font-mono text-slate-500">
            FPS: {currentFps} • WebGL/Canvas2D 8K Buffer
          </div>
        </div>
      )}

      {/* ================= DYNAMIC CONTEXT-AWARE STATE OVERLAY ================= */}
      {/* Zero permanent static toolbars - displays only when actively triggered */}
      {(currentActive === "listening" || currentActive === "thinking") && (
        <div className="absolute bottom-4 sm:bottom-6 left-0 right-0 z-20 px-4 sm:px-6 pointer-events-none">
          <div className="max-w-md mx-auto flex items-center justify-between gap-3 bg-slate-950/90 backdrop-blur-xl p-3 rounded-2xl border border-cyan-500/30 shadow-2xl pointer-events-auto animate-in fade-in duration-150">
            <div className="flex items-center gap-2">
              <span className={`w-2.5 h-2.5 rounded-full ${
                currentActive === "listening" ? "bg-emerald-400 animate-ping" : "bg-purple-400 animate-pulse"
              }`} />
              <span className="text-xs font-hud font-bold tracking-wider text-white uppercase">
                {currentActive === "listening" ? "LISTENING // ACOUSTIC MODE" : "THINKING // SYNAPTIC CORE"}
              </span>
            </div>

            <div className="flex items-center gap-1.5 text-[10px] font-mono text-slate-400">
              <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-cyan-300">
                8K MATRIX ACTIVE
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
