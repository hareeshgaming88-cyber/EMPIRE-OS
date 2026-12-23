// File: src/components/NeuralMatrix3D.tsx
import React, { useRef, useEffect, useState } from "react";
import { Maximize2, Minimize2, RotateCcw, Zap, Activity, Shield, Cpu, Layers } from "lucide-react";

interface Node3D {
  key: string;
  label: string;
  callsign: string;
  color: string;
  orbitRadius: number;
  orbitSpeed: number;
  initialAngle: number;
  elevation: number;
  screenX: number;
  screenY: number;
  depth: number;
  scale: number;
  alpha: number;
  state: "idle" | "thinking" | "working";
}

interface BurstShockwave {
  nodeKey: string;
  startTime: number;
  duration: number;
  x: number;
  y: number;
  color: string;
}

interface BurstSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  alpha: number;
  life: number;
  maxLife: number;
  size: number;
}

interface NeuralMatrix3DProps {
  height?: number | string;
  isFullScreen?: boolean;
  telemetryPulse?: number;
  onNodeClick?: (nodeKey: string) => void;
  onToggleFullScreen?: () => void;
}

export const NeuralMatrix3D: React.FC<NeuralMatrix3DProps> = ({
  height = 360,
  isFullScreen = false,
  telemetryPulse = 0,
  onNodeClick,
  onToggleFullScreen,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [yaw, setYaw] = useState(0.35);
  const [pitch, setPitch] = useState(0.28);
  const [userDragYaw, setUserDragYaw] = useState(0);
  const [userDragPitch, setUserDragPitch] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedNodeKey, setSelectedNodeKey] = useState<string | null>(null);

  // Click-to-burst shockwave & spark particle tracking refs
  const burstShockwavesRef = useRef<Map<string, BurstShockwave>>(new Map());
  const burstSparksRef = useRef<BurstSpark[]>([]);
  const lastFrameTimeRef = useRef<number>(performance.now());

  // Tactile micro-haptic click synthesizer
  const playHapticAudio = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(560, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(140, ctx.currentTime + 0.05);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.06);
      setTimeout(() => { ctx.close().catch(() => {}); }, 120);
    } catch {}
  };

  // Trigger click-to-burst effect on a specific node
  const triggerNodeBurst = (nodeKey: string, x?: number, y?: number, color?: string) => {
    // 1. Mobile tactile haptic vibration
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      try { navigator.vibrate?.([15, 30, 15]); } catch {}
    }

    // 2. Play subtle cyber haptic chirp
    playHapticAudio();

    // 3. Find node coordinates
    const targetNode = nodesRef.current.find((n) => n.key === nodeKey);
    const originX = x ?? targetNode?.screenX ?? 0;
    const originY = y ?? targetNode?.screenY ?? 0;
    const nodeColor = color ?? targetNode?.color ?? "#00E5FF";

    // 4. Register active burst shockwave
    burstShockwavesRef.current.set(nodeKey, {
      nodeKey,
      startTime: performance.now(),
      duration: 520, // 520ms elastic expansion & shockwave
      x: originX,
      y: originY,
      color: nodeColor,
    });

    // 5. Emit radial burst sparks
    for (let i = 0; i < 18; i++) {
      const angle = (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const speed = 2.4 + Math.random() * 4.6;
      burstSparksRef.current.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: i % 3 === 0 ? "#FFFFFF" : nodeColor,
        alpha: 1.0,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.22,
        size: Math.random() < 0.25 ? 2.5 : 1.4,
      });
    }
  };

  // Trigger burst if selected externally
  useEffect(() => {
    if (selectedNodeKey) {
      const node = nodesRef.current.find((n) => n.key === selectedNodeKey);
      if (node && node.screenX && node.screenY) {
        triggerNodeBurst(selectedNodeKey, node.screenX, node.screenY, node.color);
      }
    }
  }, [selectedNodeKey]);

  // Drag interaction state refs
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number; yaw: number; pitch: number }>({ x: 0, y: 0, yaw: 0, pitch: 0 });
  const animFrameRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(Date.now());

  // 3D Nodes Definition
  const nodesRef = useRef<Node3D[]>([
    {
      key: "MCP",
      label: "MCP MASTER",
      callsign: "L1 // MASTER",
      color: "#00E5FF", // Cyber Cyan
      orbitRadius: 135,
      orbitSpeed: 0.8,
      initialAngle: 0,
      elevation: 20,
      screenX: 0,
      screenY: 0,
      depth: 0,
      scale: 1,
      alpha: 1,
      state: "working",
    },
    {
      key: "Memory",
      label: "HIVE MEMORY",
      callsign: "L2 // HIVE",
      color: "#BD00FF", // Neon Purple
      orbitRadius: 140,
      orbitSpeed: 0.65,
      initialAngle: (2 * Math.PI / 5) * 1,
      elevation: -30,
      screenX: 0,
      screenY: 0,
      depth: 0,
      scale: 1,
      alpha: 1,
      state: "idle",
    },
    {
      key: "Security",
      label: "AEGIS SECURITY",
      callsign: "L3 // SHIELD",
      color: "#00FF88", // Quantum Green
      orbitRadius: 130,
      orbitSpeed: 0.95,
      initialAngle: (2 * Math.PI / 5) * 2,
      elevation: 35,
      screenX: 0,
      screenY: 0,
      depth: 0,
      scale: 1,
      alpha: 1,
      state: "working",
    },
    {
      key: "Voice",
      label: "SONIC ACOUSTIC",
      callsign: "L4 // SONIC",
      color: "#FF0055", // Cyber Pink
      orbitRadius: 145,
      orbitSpeed: 0.75,
      initialAngle: (2 * Math.PI / 5) * 3,
      elevation: -22,
      screenX: 0,
      screenY: 0,
      depth: 0,
      scale: 1,
      alpha: 1,
      state: "thinking",
    },
    {
      key: "App Factory",
      label: "FORGE ENGINE",
      callsign: "L5 // FORGE",
      color: "#FF9D00", // Amber Gold
      orbitRadius: 135,
      orbitSpeed: 0.85,
      initialAngle: (2 * Math.PI / 5) * 4,
      elevation: 15,
      screenX: 0,
      screenY: 0,
      depth: 0,
      scale: 1,
      alpha: 1,
      state: "idle",
    },
  ]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let running = true;

    const render = () => {
      if (!running) return;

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
      const cx = width / 2;
      const cy = height / 2;

      // Time variables
      const elapsed = (Date.now() - startTimeRef.current) / 1000;
      const orbitProgress = (elapsed % 24) / 24;
      const pulseProgress = (Math.sin(elapsed * 3) + 1) / 2;
      const packetProgress = (elapsed % 1.6) / 1.6;

      // Current Angles
      const currentYaw = yaw + (isDraggingRef.current ? 0 : orbitProgress * Math.PI * 0.8) + userDragYaw;
      const currentPitch = pitch + userDragPitch;

      // 1. Clear & Cyberpunk Radial Gradient Background
      ctx.clearRect(0, 0, width, height);

      const bgGradient = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(width, height) * 0.7);
      bgGradient.addColorStop(0, "rgba(8, 25, 48, 0.85)");
      bgGradient.addColorStop(0.6, "rgba(3, 9, 18, 0.95)");
      bgGradient.addColorStop(1, "rgba(2, 6, 12, 1)");
      ctx.fillStyle = bgGradient;
      ctx.fillRect(0, 0, width, height);

      // 2. Cyber Lattice Floor Rings
      ctx.save();
      ctx.strokeStyle = "rgba(0, 229, 255, 0.05)";
      ctx.lineWidth = 1;
      for (let r = 70; r <= 170; r += 45) {
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 3. 3D Perspective Math Helper
      const fov = width * 1.05;
      const cameraDistance = 370;

      const project3D = (x: number, y: number, z: number) => {
        // Yaw (around Y)
        const cosY = Math.cos(currentYaw);
        const sinY = Math.sin(currentYaw);
        const x1 = x * cosY + z * sinY;
        const z1 = -x * sinY + z * cosY;

        // Pitch (around X)
        const cosP = Math.cos(currentPitch);
        const sinP = Math.sin(currentPitch);
        const y2 = y * cosP - z1 * sinP;
        const z2 = y * sinP + z1 * cosP;

        const depth = z2 + cameraDistance;
        const effectiveDepth = depth < 10 ? 10 : depth;
        const scale = Math.min(Math.max(fov / effectiveDepth, 0.45), 2.2);

        const screenX = cx + x1 * scale;
        const screenY = cy + y2 * scale;
        const alpha = Math.min(Math.max((z2 + 180) / 360, 0.28), 1);

        return { x: screenX, y: screenY, z: z2, scale, alpha };
      };

      // Project Central Core
      const coreProj = project3D(0, 0, 0);

      // Project Agent Nodes
      const nodes = nodesRef.current;
      for (const node of nodes) {
        const angle = node.initialAngle + orbitProgress * Math.PI * 2 * node.orbitSpeed;
        const rawX = Math.cos(angle) * node.orbitRadius;
        const rawZ = Math.sin(angle) * node.orbitRadius;
        const rawY = node.elevation + Math.sin(angle * 2 + pulseProgress * Math.PI) * 12;

        const proj = project3D(rawX, rawY, rawZ);
        node.screenX = proj.x;
        node.screenY = proj.y;
        node.depth = proj.z;
        node.scale = proj.scale;
        node.alpha = proj.alpha;
      }

      // 4. Z-Buffer Depth Sorting
      type RenderItem = {
        depth: number;
        type: "core" | "node" | "synapse" | "mesh";
        x: number;
        y: number;
        targetX?: number;
        targetY?: number;
        scale: number;
        alpha: number;
        node?: Node3D;
      };

      const renderList: RenderItem[] = [];

      // Add Core
      renderList.push({
        depth: coreProj.z,
        type: "core",
        x: coreProj.x,
        y: coreProj.y,
        scale: coreProj.scale,
        alpha: 1,
      });

      // Add Synapse Lines (Core -> Node)
      for (const node of nodes) {
        renderList.push({
          depth: (coreProj.z + node.depth) / 2,
          type: "synapse",
          x: coreProj.x,
          y: coreProj.y,
          targetX: node.screenX,
          targetY: node.screenY,
          scale: node.scale,
          alpha: (coreProj.alpha + node.alpha) / 2,
          node,
        });
      }

      // Add Inter-Agent Mesh lines
      for (let i = 0; i < nodes.length; i++) {
        const nodeA = nodes[i];
        const nodeB = nodes[(i + 1) % nodes.length];
        renderList.push({
          depth: (nodeA.depth + nodeB.depth) / 2 - 5,
          type: "mesh",
          x: nodeA.screenX,
          y: nodeA.screenY,
          targetX: nodeB.screenX,
          targetY: nodeB.screenY,
          scale: (nodeA.scale + nodeB.scale) / 2,
          alpha: (nodeA.alpha + nodeB.alpha) / 3,
        });
      }

      // Add Nodes
      for (const node of nodes) {
        renderList.push({
          depth: node.depth,
          type: "node",
          x: node.screenX,
          y: node.screenY,
          scale: node.scale,
          alpha: node.alpha,
          node,
        });
      }

      // Sort by depth (back to front)
      renderList.sort((a, b) => a.depth - b.depth);

      // 5. Draw elements in depth order
      for (const item of renderList) {
        if (item.type === "mesh") {
          ctx.save();
          ctx.strokeStyle = `rgba(0, 229, 255, ${0.08 * item.alpha})`;
          ctx.lineWidth = 0.8 * item.scale;
          ctx.beginPath();
          ctx.moveTo(item.x, item.y);
          ctx.lineTo(item.targetX!, item.targetY!);
          ctx.stroke();
          ctx.restore();
        } else if (item.type === "synapse") {
          const node = item.node!;
          const isWorking = node.state === "working";
          const isThinking = node.state === "thinking";
          const activeColor = isWorking ? "#00E5FF" : (isThinking ? "#FF9D00" : node.color);

          ctx.save();
          // Base Synapse Cable
          ctx.strokeStyle = activeColor;
          ctx.globalAlpha = (isWorking ? 0.65 : 0.2) * item.alpha;
          ctx.lineWidth = (isWorking ? 2.2 : 1.0) * item.scale;
          ctx.beginPath();
          ctx.moveTo(item.x, item.y);
          ctx.lineTo(item.targetX!, item.targetY!);
          ctx.stroke();

          // Photonic Data Packets
          const packetCount = isWorking ? 4 : (isThinking ? 2 : 1);
          const speedMul = isWorking ? 2.0 : 1.0;

          for (let p = 0; p < packetCount; p++) {
            const offset = (packetProgress * speedMul + (p / packetCount)) % 1;
            const t = (isWorking && p % 2 === 1) ? (1 - offset) : offset;

            const px = item.x + (item.targetX! - item.x) * t;
            const py = item.y + (item.targetY! - item.y) * t;

            ctx.fillStyle = isWorking ? "#FFFFFF" : activeColor;
            ctx.globalAlpha = 0.85 * item.alpha;
            ctx.beginPath();
            ctx.arc(px, py, (isWorking ? 3.5 : 2.2) * item.scale, 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        } else if (item.type === "core") {
          // Draw Glowing Quantix Core
          const radius = Math.min(Math.max(26 * item.scale, 16), 46);
          const pulseScale = 1.0 + 0.12 * Math.sin(pulseProgress * Math.PI * 2);

          ctx.save();
          // Outer Glow
          const halo = ctx.createRadialGradient(item.x, item.y, 0, item.x, item.y, radius * 2.5 * pulseScale);
          halo.addColorStop(0, "rgba(0, 229, 255, 0.4)");
          halo.addColorStop(0.5, "rgba(189, 0, 255, 0.15)");
          halo.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = halo;
          ctx.beginPath();
          ctx.arc(item.x, item.y, radius * 2.5 * pulseScale, 0, Math.PI * 2);
          ctx.fill();

          // Concentric Dashed Ring
          ctx.strokeStyle = "rgba(0, 229, 255, 0.6)";
          ctx.lineWidth = 1.4 * item.scale;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(item.x, item.y, radius * 1.5 * pulseScale, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);

          // Inner Sphere
          const sphereGrad = ctx.createRadialGradient(
            item.x - radius * 0.3,
            item.y - radius * 0.3,
            radius * 0.1,
            item.x,
            item.y,
            radius
          );
          sphereGrad.addColorStop(0, "#FFFFFF");
          sphereGrad.addColorStop(0.3, "#00E5FF");
          sphereGrad.addColorStop(0.75, "#BD00FF");
          sphereGrad.addColorStop(1, "#050A0F");
          ctx.fillStyle = sphereGrad;
          ctx.beginPath();
          ctx.arc(item.x, item.y, radius, 0, Math.PI * 2);
          ctx.fill();

          // Core Label
          ctx.fillStyle = "#FFFFFF";
          ctx.font = `bold ${Math.round(Math.min(Math.max(8 * item.scale, 7), 11))}px monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText("QUANTIX", item.x, item.y);
          ctx.restore();
        } else if (item.type === "node") {
          const node = item.node!;
          const isWorking = node.state === "working";
          const isThinking = node.state === "thinking";
          const isSelected = selectedNodeKey === node.key;

          const activeColor = isWorking ? "#00E5FF" : (isThinking ? "#FF9D00" : node.color);

          // Click-to-burst elastic expansion & haptic visual pop calculation
          const burst = burstShockwavesRef.current.get(node.key);
          const now = performance.now();
          let burstScale = 1.0;
          let burstElapsed = 1.0;

          if (burst) {
            burstElapsed = (now - burst.startTime) / burst.duration;
            if (burstElapsed < 1.0) {
              // Rapid initial punch in first 90ms followed by organic elastic damping curve
              const bounceProgress = Math.sin(burstElapsed * Math.PI);
              burstScale = 1.0 + bounceProgress * 0.72 * Math.pow(1 - burstElapsed, 0.65);
            } else {
              burstShockwavesRef.current.delete(node.key);
            }
          }

          const baseRadius = Math.min(Math.max(16 * item.scale, 10), 32);
          const radius = baseRadius * burstScale;

          ctx.save();

          // Active Pulse Wave synchronized with telemetry pulse
          const effectivePulse = Math.max(pulseProgress, telemetryPulse);
          if (isWorking || isThinking || isSelected || telemetryPulse > 0.15) {
            ctx.strokeStyle = activeColor;
            ctx.globalAlpha = Math.min(1.0, ((1 - pulseProgress) * 0.7 + telemetryPulse * 0.5) * item.alpha);
            ctx.lineWidth = (isWorking ? 2.5 : 1.5) * item.scale * (1 + telemetryPulse * 0.5);
            ctx.beginPath();
            ctx.arc(item.x, item.y, radius * (1.3 + 0.4 * effectivePulse), 0, Math.PI * 2);
            ctx.stroke();
          }

          // Click-to-Burst Concentric Shockwave Rings
          if (burstElapsed < 1.0) {
            ctx.save();
            // Wave 1: Pure White Inner High-Energy Shockwave
            const wave1Radius = radius * (1.15 + burstElapsed * 2.8);
            const wave1Alpha = (1 - burstElapsed) * 0.95 * item.alpha;
            ctx.strokeStyle = "#FFFFFF";
            ctx.lineWidth = Math.max(1, 3.2 * (1 - burstElapsed) * item.scale);
            ctx.beginPath();
            ctx.arc(item.x, item.y, wave1Radius, 0, Math.PI * 2);
            ctx.stroke();

            // Wave 2: Signature Neon Colored Outer Aura Shockwave
            const wave2Radius = radius * (1.35 + burstElapsed * 3.8);
            const wave2Alpha = (1 - burstElapsed) * 0.75 * item.alpha;
            ctx.strokeStyle = activeColor;
            ctx.lineWidth = Math.max(0.8, 2.2 * (1 - burstElapsed) * item.scale);
            ctx.beginPath();
            ctx.arc(item.x, item.y, wave2Radius, 0, Math.PI * 2);
            ctx.stroke();

            // Wave 3: Outer Micro-Dash Ripple
            const wave3Radius = radius * (1.55 + burstElapsed * 4.6);
            const wave3Alpha = (1 - burstElapsed) * 0.5 * item.alpha;
            ctx.setLineDash([3, 4]);
            ctx.strokeStyle = activeColor;
            ctx.lineWidth = Math.max(0.6, 1.4 * (1 - burstElapsed) * item.scale);
            ctx.beginPath();
            ctx.arc(item.x, item.y, wave3Radius, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();
          }

          // Glow Halo (expanded and flared during click burst)
          const burstHaloFactor = burstElapsed < 1.0 ? 1.0 + (1 - burstElapsed) * 1.4 : 1.0;
          const glowRadius = radius * (2.2 + telemetryPulse * 0.8) * burstHaloFactor;
          const nodeGlow = ctx.createRadialGradient(item.x, item.y, 0, item.x, item.y, glowRadius);
          nodeGlow.addColorStop(0, burstElapsed < 1.0 ? "#FFFFFF" : activeColor);
          nodeGlow.addColorStop(0.45, activeColor);
          nodeGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
          ctx.fillStyle = nodeGlow;
          ctx.globalAlpha = Math.min(
            1.0, 
            ((isWorking ? 0.6 : 0.3) + telemetryPulse * 0.4 + (burstElapsed < 1.0 ? (1 - burstElapsed) * 0.55 : 0)) * item.alpha
          );
          ctx.beginPath();
          ctx.arc(item.x, item.y, glowRadius, 0, Math.PI * 2);
          ctx.fill();

          // Body (with bright white plasma core flash during burst)
          const bodyGrad = ctx.createRadialGradient(
            item.x - radius * 0.25,
            item.y - radius * 0.25,
            radius * 0.1,
            item.x,
            item.y,
            radius
          );
          const whiteFlash = burstElapsed < 1.0 ? Math.max(0, 1 - burstElapsed * 3.5) : 0;
          bodyGrad.addColorStop(0, "#FFFFFF");
          bodyGrad.addColorStop(0.35, whiteFlash > 0.15 ? "#FFFFFF" : activeColor);
          bodyGrad.addColorStop(0.7, activeColor);
          bodyGrad.addColorStop(1, "#050A0F");
          ctx.fillStyle = bodyGrad;
          ctx.globalAlpha = item.alpha;
          ctx.beginPath();
          ctx.arc(item.x, item.y, radius, 0, Math.PI * 2);
          ctx.fill();

          // Rim (thickened on selection & burst)
          ctx.strokeStyle = (isSelected || burstElapsed < 1.0) ? "#FFFFFF" : activeColor;
          ctx.lineWidth = ((isSelected || burstElapsed < 1.0) ? 2.5 : 1.4) * item.scale;
          ctx.beginPath();
          ctx.arc(item.x, item.y, radius, 0, Math.PI * 2);
          ctx.stroke();

          // Node Initial Glyph
          ctx.fillStyle = "#FFFFFF";
          ctx.font = `bold ${Math.round(Math.min(Math.max(10 * item.scale * (burstElapsed < 1.0 ? 1.2 : 1.0), 8), 16))}px monospace`;
          ctx.textAlign = "center";
          ctx.textBaseline = "middle";
          ctx.fillText(node.key[0], item.x, item.y);

          // Callsign Tag
          ctx.fillStyle = activeColor;
          ctx.font = `bold ${Math.round(Math.min(Math.max(7.5 * item.scale, 6.5), 10))}px monospace`;
          ctx.fillText(node.callsign, item.x, item.y + radius + 10 * item.scale);

          ctx.fillStyle = isWorking ? "#00E5FF" : (isThinking ? "#FF9D00" : "rgba(255,255,255,0.4)");
          ctx.font = `${Math.round(Math.min(Math.max(6.5 * item.scale, 5.5), 8.5))}px monospace`;
          ctx.fillText(node.state.toUpperCase(), item.x, item.y + radius + 20 * item.scale);

          ctx.restore();
        }
      }

      // Render and update Click-to-Burst Quantum Sparks
      if (burstSparksRef.current.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const dt = Math.min((performance.now() - lastFrameTimeRef.current) / 1000, 0.05);
        lastFrameTimeRef.current = performance.now();

        const remainingSparks: BurstSpark[] = [];
        for (const spark of burstSparksRef.current) {
          spark.x += spark.vx * 60 * dt;
          spark.y += spark.vy * 60 * dt;
          spark.vx *= 0.92;
          spark.vy *= 0.92;
          spark.life += dt;

          if (spark.life < spark.maxLife) {
            const sparkAlpha = Math.max(0, (1 - spark.life / spark.maxLife) * 0.9);
            ctx.fillStyle = spark.color;
            ctx.globalAlpha = sparkAlpha;
            ctx.fillRect(spark.x - spark.size / 2, spark.y - spark.size / 2, spark.size, spark.size);
            remainingSparks.push(spark);
          }
        }
        burstSparksRef.current = remainingSparks;
        ctx.restore();
      } else {
        lastFrameTimeRef.current = performance.now();
      }

      ctx.restore();
      animFrameRef.current = requestAnimationFrame(render);
    };

    animFrameRef.current = requestAnimationFrame(render);

    // ResizeObserver on container to prevent canvas distortion and context loss on resize/orientation changes
    let resizeObserver: ResizeObserver | null = null;
    let resizeRaf: number | null = null;
    if (containerRef.current && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
          if (!running) return;
          for (const entry of entries) {
            if (entry.contentRect && canvas) {
              const dpr = Math.min(window.devicePixelRatio || 1, 2);
              const newW = Math.floor(entry.contentRect.width * dpr);
              const newH = Math.floor(entry.contentRect.height * dpr);
              if (canvas.width !== newW || canvas.height !== newH) {
                canvas.width = newW;
                canvas.height = newH;
              }
            }
          }
        });
      });
      resizeObserver.observe(containerRef.current);
    }

    return () => {
      running = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [yaw, pitch, userDragYaw, userDragPitch, selectedNodeKey]);

  // Touch & Mouse Drag Handlers
  const handlePointerDown = (e: React.PointerEvent) => {
    isDraggingRef.current = true;
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      yaw: userDragYaw,
      pitch: userDragPitch,
    };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;

    setUserDragYaw(dragStartRef.current.yaw + dx * 0.012);
    setUserDragPitch(Math.min(Math.max(dragStartRef.current.pitch - dy * 0.012, -1.1), 1.1));
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    isDraggingRef.current = false;
    setIsDragging(false);

    // Hit test if not dragged much
    const dx = Math.abs(e.clientX - dragStartRef.current.x);
    const dy = Math.abs(e.clientY - dragStartRef.current.y);

    if (dx < 6 && dy < 6 && canvasRef.current) {
      const rect = canvasRef.current.getBoundingClientRect();
      const clickX = e.clientX - rect.left;
      const clickY = e.clientY - rect.top;

      for (const node of nodesRef.current) {
        const distSq = (clickX - node.screenX) ** 2 + (clickY - node.screenY) ** 2;
        const hitRadius = 26 * node.scale;
        if (distSq <= hitRadius * hitRadius) {
          triggerNodeBurst(node.key, node.screenX, node.screenY, node.color);
          setSelectedNodeKey(node.key);
          if (onNodeClick) onNodeClick(node.key);
          return;
        }
      }
    }
  };

  const handleResetCam = () => {
    setUserDragYaw(0);
    setUserDragPitch(0);
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full rounded-2xl overflow-hidden border border-cyan-500/30 bg-slate-950 shadow-[0_0_40px_rgba(0,229,255,0.12)] select-none`}
      style={{ height: typeof height === "number" ? `${height}px` : height }}
    >
      {/* 3D Render Canvas */}
      <canvas
        ref={canvasRef}
        className="w-full h-full cursor-grab active:cursor-grabbing touch-none block"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
      />

      {/* Top Left Cyber HUD Badge with Click-to-Burst Indicator */}
      <div className="absolute top-3 left-3 pointer-events-none flex items-center gap-2">
        <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-cyan-950/80 border border-cyan-500/40 text-[10px] font-mono text-cyan-300 backdrop-blur">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          <span className="font-bold tracking-wider">3D NEURAL MESH // CLICK-TO-BURST</span>
        </div>
        <span className="text-[9.5px] font-mono text-slate-400 hidden sm:inline">
          {selectedNodeKey ? `ACTIVE BURST: ${selectedNodeKey.toUpperCase()}` : "TAP ANY NODE TO BURST"}
        </span>
      </div>

      {/* Top Right Controls */}
      <div className="absolute top-3 right-3 flex items-center gap-1.5 z-20">
        {(userDragYaw !== 0 || userDragPitch !== 0) && (
          <button
            onClick={handleResetCam}
            className="px-2 py-1 rounded bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-cyan-300 border border-slate-700 text-[10px] font-mono font-bold flex items-center gap-1 transition-all"
            title="Reset 3D Camera"
          >
            <RotateCcw className="w-3 h-3" />
            <span>RESET CAM</span>
          </button>
        )}

        {onToggleFullScreen && (
          <button
            onClick={onToggleFullScreen}
            className="p-1.5 rounded bg-cyan-950/80 hover:bg-cyan-900/80 text-cyan-400 border border-cyan-500/40 transition-all"
            title={isFullScreen ? "Exit Fullscreen" : "Fullscreen 3D Matrix"}
          >
            {isFullScreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>
        )}
      </div>

      {/* Bottom Tactical Helper */}
      <div className="absolute bottom-2.5 left-4 right-4 pointer-events-none flex items-center justify-between text-[9px] font-mono text-slate-400">
        <span>DRAG TO ROTATE 3D MESH // CLICK NODE TO INSPECT</span>
        <div className="flex items-center gap-2.5">
          <span className="flex items-center gap-1 text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" /> IDLE
          </span>
          <span className="flex items-center gap-1 text-amber-400">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400" /> THINKING
          </span>
          <span className="flex items-center gap-1 text-cyan-400">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" /> WORKING
          </span>
        </div>
      </div>
    </div>
  );
};
