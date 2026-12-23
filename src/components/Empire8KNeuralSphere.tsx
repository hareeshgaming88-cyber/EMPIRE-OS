import React, { useRef, useEffect, useState, useCallback } from "react";
import { Maximize2, Minimize2, RotateCcw, Volume2, Mic, Activity } from "lucide-react";

export type EmpireVisualState = "idle" | "listening" | "thinking";

export interface Empire8KNeuralSphereProps {
  state?: EmpireVisualState;
  audioLevel?: number; // 0 - 100
  telemetryPulse?: number; // 0.0 to 1.0 (real-time telemetry spike intensity)
  telemetrySpikeKey?: number | string; // increments or changes on each discrete spike event
  isInteractive?: boolean;
  className?: string;
  onSphereClick?: () => void;
  particleCount?: number;
}

/**
 * Empire8KNeuralSphere
 * 8K Ultra-High-Definition interactive neural network & particle sphere engine.
 * 8,192 active quantum particles (throttled to 2,048 in phone mode for locked 60 FPS),
 * 3 concentric orbital rings, rotating lidar radar sweep,
 * depth-perspective projection, and context-aware acoustic / synaptic physics.
 * Features subtle glowing pulse animation on matrix nodes synchronized with real-time telemetry spikes.
 * 8K standard is pinned and optimized for locked 60 FPS performance.
 */
export const Empire8KNeuralSphere: React.FC<Empire8KNeuralSphereProps> = ({
  state = "idle",
  audioLevel = 0,
  telemetryPulse = 0,
  telemetrySpikeKey,
  isInteractive = true,
  className = "",
  onSphereClick,
  particleCount = 8192,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  // Adaptive particle count: 8,192 dense points (throttled to 2,048 in mobile phone mode)
  const PARTICLE_COUNT = particleCount;

  // Interaction tracking state
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const rotationRef = useRef<{ yaw: number; pitch: number; targetYaw: number; targetPitch: number; velYaw: number; velPitch: number }>({
    yaw: 0,
    pitch: 0,
    targetYaw: 0,
    targetPitch: 0,
    velYaw: 0,
    velPitch: 0,
  });

  const mouseHoverRef = useRef<{ x: number; y: number; isHovering: boolean }>({
    x: 0,
    y: 0,
    isHovering: false,
  });

  const currentFpsRef = useRef(60);

  // Audio level ref for smooth interpolation in canvas animation loop
  const smoothedAudioRef = useRef(0);
  useEffect(() => {
    smoothedAudioRef.current = audioLevel;
  }, [audioLevel]);

  // Telemetry pulse animation tracking refs
  const currentPulseRef = useRef(0);
  const pulseWavefrontRef = useRef<{ startTime: number; active: boolean }>({ startTime: 0, active: false });

  // Update telemetry pulse ref and trigger radial shockwave wave upon spike
  useEffect(() => {
    if (telemetryPulse > 0.1) {
      currentPulseRef.current = Math.max(currentPulseRef.current, telemetryPulse);
      pulseWavefrontRef.current = {
        startTime: performance.now(),
        active: true,
      };
    }
  }, [telemetryPulse, telemetrySpikeKey]);

  // Main 8K Simulation Loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let isRunning = true;
    let animId: number;

    const count = PARTICLE_COUNT;

    // Pre-allocated typed memory buffers for 8K performance
    const posX = new Float32Array(count);
    const posY = new Float32Array(count);
    const posZ = new Float32Array(count);

    // Baseline spherical coordinates
    const baseRadius = new Float32Array(count);
    const baseTheta = new Float32Array(count);
    const basePhi = new Float32Array(count);
    const orbitSpeed = new Float32Array(count);

    // Colors: Cyan, Solar Amber/Orange, Quantum White
    const colR = new Uint8Array(count);
    const colG = new Uint8Array(count);
    const colB = new Uint8Array(count);
    const size = new Float32Array(count);
    const trailAlpha = new Float32Array(count);

    // Generate 8K Neural Sphere Geometry
    const SPHERE_BASE_RADIUS = 135;

    for (let i = 0; i < count; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * 2.0 * Math.PI;
      const phi = Math.acos(2.0 * v - 1.0);

      // Slight shell depth variation
      const shellVariation = (Math.random() - 0.5) * 16;
      const r = SPHERE_BASE_RADIUS + shellVariation;

      baseRadius[i] = r;
      baseTheta[i] = theta;
      basePhi[i] = phi;
      orbitSpeed[i] = (Math.random() - 0.5) * 0.35;
      trailAlpha[i] = 0;

      // Cartesian coordinates
      posX[i] = r * Math.sin(phi) * Math.cos(theta);
      posY[i] = r * Math.cos(phi) * 0.95;
      posZ[i] = r * Math.sin(phi) * Math.sin(theta);

      // Color Palette Selection: Cyber Cyan, Solar Orange, Quantum White
      const colorRoll = Math.random();
      if (colorRoll < 0.62) {
        // Neon Cyan / Turquoise
        colR[i] = 0;
        colG[i] = 220 + Math.floor(Math.random() * 35);
        colB[i] = 255;
        size[i] = Math.random() < 0.18 ? 1.8 : 1.1;
      } else if (colorRoll < 0.88) {
        // Solar Cyber Orange / Amber
        colR[i] = 255;
        colG[i] = 130 + Math.floor(Math.random() * 50);
        colB[i] = 0;
        size[i] = Math.random() < 0.22 ? 2.0 : 1.2;
      } else {
        // Quantum White / Hot Plasma
        colR[i] = 255;
        colG[i] = 255;
        colB[i] = 255;
        size[i] = 2.2;
      }
    }

    let lastTime = performance.now();
    let radarSweepAngle = 0;
    let waveTime = 0;
    let vortexAngle = 0;
    let frameCounter = 0;
    let fpsTimer = performance.now();

    // Canvas resize handling with HiDPI 8K backing buffer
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

    // The High-Performance 60 FPS Render Loop
    const render = (time: number) => {
      if (!isRunning) return;

      try {
        const dt = Math.min((time - lastTime) / 1000, 0.08);
        lastTime = time;

        // FPS calculation
        frameCounter++;
        if (time - fpsTimer > 500) {
          currentFpsRef.current = Math.round((frameCounter * 1000) / (time - fpsTimer));
          frameCounter = 0;
          fpsTimer = time;
        }

        const width = canvas.width;
        const height = canvas.height;
        const cx = width / 2;
        const cy = height / 2;

        // Determine view scale based on screen dimensions
        const minDim = Math.min(width, height);
        const responsiveScale = Math.max(0.75, minDim / 680);
        const fov = 380 * responsiveScale;
        const cameraDistance = 250;

        // Inertial rotation damping
        const rot = rotationRef.current;
        if (!isDraggingRef.current) {
          // Ambient slow rotation when idle
          const ambientYawSpeed = state === "thinking" ? 1.6 : state === "listening" ? 0.35 : 0.22;
          rot.targetYaw += ambientYawSpeed * dt;

          // Parallax tracking from mouse hover
          if (mouseHoverRef.current.isHovering) {
            rot.yaw += (rot.targetYaw + mouseHoverRef.current.x * 0.4 - rot.yaw) * 0.08;
            rot.pitch += (rot.targetPitch + mouseHoverRef.current.y * 0.25 - rot.pitch) * 0.08;
          } else {
            rot.yaw += (rot.targetYaw - rot.yaw) * 0.06;
            rot.pitch += (rot.targetPitch - rot.pitch) * 0.06;
          }
        }

        const cosYaw = Math.cos(rot.yaw);
        const sinYaw = Math.sin(rot.yaw);
        const cosPitch = Math.cos(rot.pitch);
        const sinPitch = Math.sin(rot.pitch);

        // Update time steps
        radarSweepAngle = (radarSweepAngle + dt * 1.85) % (Math.PI * 2);
        waveTime += dt * 3.5;
        vortexAngle += dt * 4.2;

        // Smoothly decay telemetry pulse intensity
        currentPulseRef.current = Math.max(0, currentPulseRef.current - dt * 1.5);
        const pulse = currentPulseRef.current;

        // Telemetry shockwave radius calculation
        let waveRadius = -1;
        if (pulseWavefrontRef.current.active) {
          const elapsedSec = (time - pulseWavefrontRef.current.startTime) / 1000;
          const WAVE_DURATION = 0.75; // 750ms outward expansion
          const progress = elapsedSec / WAVE_DURATION;
          if (progress >= 1.0) {
            pulseWavefrontRef.current.active = false;
          } else {
            // Expands outward from core (radius 0) through sphere (SPHERE_BASE_RADIUS * 1.25)
            waveRadius = progress * (SPHERE_BASE_RADIUS * 1.25);
          }
        }

        const effectiveAudio = smoothedAudioRef.current;

        // 1. Deep Obsidian Space Clear
        ctx.fillStyle = "#030712";
        ctx.fillRect(0, 0, width, height);

        // 2. Translucent Cyber Radial Ambient Glow
        const glowRad = Math.max(20, minDim * (0.48 + pulse * 0.08));
        const glowGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, glowRad);
        if (state === "thinking") {
          glowGrad.addColorStop(0, `rgba(168, 85, 247, ${0.16 + pulse * 0.12})`);
          glowGrad.addColorStop(0.45, "rgba(99, 102, 241, 0.08)");
          glowGrad.addColorStop(1, "rgba(3, 7, 18, 0)");
        } else if (state === "listening") {
          glowGrad.addColorStop(0, `rgba(16, 185, 129, ${0.18 + pulse * 0.12})`);
          glowGrad.addColorStop(0.45, "rgba(6, 182, 212, 0.08)");
          glowGrad.addColorStop(1, "rgba(3, 7, 18, 0)");
        } else {
          // Standard Cyberpunk Cyan / Orange Core Glow with pulse intensification
          const cyanAlpha = 0.12 + pulse * 0.14;
          const amberAlpha = 0.04 + pulse * 0.08;
          glowGrad.addColorStop(0, `rgba(0, 240, 255, ${cyanAlpha})`);
          glowGrad.addColorStop(0.35, `rgba(255, 132, 0, ${amberAlpha})`);
          glowGrad.addColorStop(1, "rgba(3, 7, 18, 0)");
        }
        ctx.fillStyle = glowGrad;
        ctx.fillRect(0, 0, width, height);

        // 3. Render 3 Concentric Orbital Radar Rings (Pulse Synchronized)
        ctx.save();
        const baseRingRadius = minDim * 0.32;
        const ringPulseOffset = pulse * 3.5;
        
        // Outer Radar Ring
        ctx.beginPath();
        ctx.strokeStyle = `rgba(0, 240, 255, ${0.22 + pulse * 0.28})`;
        ctx.lineWidth = 1.2 + pulse * 0.8;
        ctx.setLineDash([4, 6]);
        ctx.arc(cx, cy, baseRingRadius + ringPulseOffset, 0, Math.PI * 2);
        ctx.stroke();

        // Mid Radar Ring (Solar Amber Accent)
        ctx.beginPath();
        ctx.strokeStyle = `rgba(255, 132, 0, ${0.28 + pulse * 0.32})`;
        ctx.lineWidth = 1.0 + pulse * 0.8;
        ctx.setLineDash([8, 8]);
        ctx.arc(cx, cy, (baseRingRadius * 0.68) + ringPulseOffset * 0.7, 0, Math.PI * 2);
        ctx.stroke();

        // Inner Quantum Ring
        ctx.beginPath();
        ctx.strokeStyle = `rgba(0, 240, 255, ${0.35 + pulse * 0.35})`;
        ctx.lineWidth = 1.5 + pulse * 1.0;
        ctx.setLineDash([]);
        ctx.arc(cx, cy, (baseRingRadius * 0.35) + ringPulseOffset * 0.4, 0, Math.PI * 2);
        ctx.stroke();

        // Dynamic Shockwave Wavefront Ring (when telemetry spike is traveling)
        if (waveRadius > 0) {
          const screenWaveR = (waveRadius / SPHERE_BASE_RADIUS) * baseRingRadius;
          ctx.beginPath();
          ctx.strokeStyle = `rgba(0, 240, 255, ${(1 - waveRadius / (SPHERE_BASE_RADIUS * 1.25)) * 0.45})`;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([2, 4]);
          ctx.arc(cx, cy, screenWaveR, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 4. Rotating Lidar Radar Sweep Line with Trailing Phosphor
        const sweepLength = baseRingRadius * 1.06;
        const sweepX = cx + Math.cos(radarSweepAngle) * sweepLength;
        const sweepY = cy + Math.sin(radarSweepAngle) * sweepLength;

        // Trailing sweep sector gradient
        const trailSector = ctx.createRadialGradient(cx, cy, 0, cx, cy, sweepLength);
        trailSector.addColorStop(0, "rgba(255, 255, 255, 0.15)");
        trailSector.addColorStop(0.8, "rgba(0, 240, 255, 0.06)");
        trailSector.addColorStop(1, "rgba(0, 240, 255, 0)");

        ctx.fillStyle = trailSector;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, sweepLength, radarSweepAngle - 0.45, radarSweepAngle);
        ctx.closePath();
        ctx.fill();

        // Crisp Sweep Line
        ctx.beginPath();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
        ctx.lineWidth = 1.4;
        ctx.moveTo(cx, cy);
        ctx.lineTo(sweepX, sweepY);
        ctx.stroke();
        ctx.restore();

        // 5. Additive Blending for 8K Quantum Glow Particles
        ctx.globalCompositeOperation = "lighter";

        // Pre-sampled node positions for telemetry micro-filaments (when pulse > 0.3)
        const filamentNodesX: number[] = [];
        const filamentNodesY: number[] = [];

        // Particle Physics and Rendering
        for (let i = 0; i < count; i++) {
          let px = posX[i];
          let py = posY[i];
          let pz = posZ[i];

          // Context-aware dynamic physics manipulation
          if (state === "listening") {
            // Acoustic radial ripple wave
            const distFromCenter = Math.sqrt(px * px + py * py + pz * pz);
            const ripple = Math.sin(distFromCenter * 0.06 - waveTime * 4) * (6 + (effectiveAudio / 100) * 18);
            const scaleFactor = 1 + ripple / distFromCenter;
            px *= scaleFactor;
            py *= scaleFactor;
            pz *= scaleFactor;
          } else if (state === "thinking") {
            // Fluid flowing vector wave across the 8K/2K quantum matrix engine
            const theta = baseTheta[i] + vortexAngle * 0.45;
            const phi = basePhi[i];
            // Flowing vector wave oscillation combining spherical harmonics and longitudinal traveling waves
            const waveFlow = Math.sin(phi * 4.0 - waveTime * 3.2 + i * 0.015) * 14.0 + Math.cos(theta * 3.0 + waveTime * 2.5) * 8.0;
            const pulseR = (baseRadius[i] + waveFlow) * (0.90 + Math.sin(vortexAngle * 2.2 + i * 0.02) * 0.08);
            px = pulseR * Math.sin(phi) * Math.cos(theta);
            py = pulseR * Math.cos(phi) * 0.95;
            pz = pulseR * Math.sin(phi) * Math.sin(theta);
          } else {
            // Ambient orbital drift
            const theta = baseTheta[i] + orbitSpeed[i] * dt * 0.2;
            baseTheta[i] = theta;
            const r = baseRadius[i];
            const phi = basePhi[i];
            px = r * Math.sin(phi) * Math.cos(theta);
            py = r * Math.cos(phi) * 0.95;
            pz = r * Math.sin(phi) * Math.sin(theta);
          }

          // 3D Distance from origin for wavefront pulse check
          const dist3D = Math.sqrt(px * px + py * py + pz * pz);

          // Calculate telemetry shockwave interaction on this specific node
          let nodePulseFactor = pulse * 0.35;
          if (waveRadius > 0) {
            const distDelta = Math.abs(dist3D - waveRadius);
            if (distDelta < 22) {
              const waveIntensity = (1 - distDelta / 22) * pulse;
              nodePulseFactor = Math.max(nodePulseFactor, waveIntensity);
            }
          }

          // 3D Yaw Rotation
          const x1 = px * cosYaw + pz * sinYaw;
          const z1 = -px * sinYaw + pz * cosYaw;

          // 3D Pitch Rotation
          const y2 = py * cosPitch - z1 * sinPitch;
          const z2 = py * sinPitch + z1 * cosPitch;

          // Perspective Projection
          const depth = z2 + cameraDistance;
          if (depth <= 15) continue; // Behind camera clip

          const scale = fov / depth;
          const sx = cx + x1 * scale;
          const sy = cy + y2 * scale;

          // Viewport clip
          if (sx < -10 || sx > width + 10 || sy < -10 || sy > height + 10) continue;

          // Depth alpha & sizing with subtle telemetry pulse scaling
          const depthAlpha = Math.min(Math.max((z2 + 150) / 300, 0.12), 1.0);
          
          // Subtle pulse size expansion: scales by up to +40% on active telemetry pulse
          const pSize = Math.max(0.7, size[i] * scale * (0.9 + nodePulseFactor * 0.45));

          // Base colors
          let r = colR[i];
          let g = colG[i];
          let b = colB[i];

          // Telemetry pulse luminescence boost (flares towards cyan/white during data spikes)
          if (nodePulseFactor > 0.04) {
            r = Math.min(255, r + Math.floor(nodePulseFactor * 130));
            g = Math.min(255, g + Math.floor(nodePulseFactor * 160));
            b = 255;
          }

          // Radar sweep luminance flash
          const angle = Math.atan2(sy - cy, sx - cx);
          const angleDiff = Math.abs(((angle - radarSweepAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
          
          if (angleDiff < 0.22) {
            const boost = (1 - angleDiff / 0.22);
            r = Math.min(255, r + Math.floor(boost * 180));
            g = Math.min(255, g + Math.floor(boost * 180));
            b = 255;
            trailAlpha[i] = Math.max(trailAlpha[i], boost);
          } else {
            trailAlpha[i] = Math.max(0, trailAlpha[i] - dt * 1.5);
          }

          // Alpha boosted by both radar trail and telemetry pulse
          const currentAlpha = Math.min(
            1.0, 
            depthAlpha * (0.8 + trailAlpha[i] * 0.5 + nodePulseFactor * 0.6)
          );

          // Draw the matrix node
          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${currentAlpha})`;
          ctx.fillRect(sx - pSize / 2, sy - pSize / 2, pSize, pSize);

          // Subtle glowing corona bloom for primary synaptic conduit nodes on telemetry spike
          if (nodePulseFactor > 0.18 && i % 8 === 0) {
            const haloSize = pSize * 2.6;
            ctx.fillStyle = `rgba(0, 240, 255, ${nodePulseFactor * 0.35})`;
            ctx.fillRect(sx - haloSize / 2, sy - haloSize / 2, haloSize, haloSize);
          }

          // Sample select nodes for synaptic routing filaments during strong spikes
          if (pulse > 0.3 && i % 180 === 0 && filamentNodesX.length < 24) {
            filamentNodesX.push(sx);
            filamentNodesY.push(sy);
          }
        }

        // Draw subtle synaptic data routing filaments between sampled nodes during spikes
        if (filamentNodesX.length > 1 && pulse > 0.25) {
          ctx.beginPath();
          ctx.strokeStyle = `rgba(0, 240, 255, ${pulse * 0.28})`;
          ctx.lineWidth = 0.8;
          for (let f = 0; f < filamentNodesX.length - 1; f += 2) {
            ctx.moveTo(filamentNodesX[f], filamentNodesY[f]);
            ctx.lineTo(filamentNodesX[f + 1], filamentNodesY[f + 1]);
          }
          ctx.stroke();
        }

        // Reset blend mode
        ctx.globalCompositeOperation = "source-over";

      } catch (err) {
        console.warn("[Empire8KNeuralSphere] Frame recovery:", err);
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    // Interactive Drag Controls (Mouse & Touch)
    const container = containerRef.current;
    if (!container) return;

    const handleMouseDown = (e: MouseEvent) => {
      if (!isInteractive) return;
      isDraggingRef.current = true;
      dragStartRef.current = { x: e.clientX, y: e.clientY };
    };

    const handleMouseMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const normX = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const normY = ((e.clientY - rect.top) / rect.height) * 2 - 1;

      mouseHoverRef.current = {
        x: normX,
        y: normY,
        isHovering: true,
      };

      if (isDraggingRef.current) {
        const deltaX = e.clientX - dragStartRef.current.x;
        const deltaY = e.clientY - dragStartRef.current.y;
        dragStartRef.current = { x: e.clientX, y: e.clientY };

        rotationRef.current.yaw += deltaX * 0.006;
        rotationRef.current.pitch += deltaY * 0.006;
        rotationRef.current.targetYaw = rotationRef.current.yaw;
        rotationRef.current.targetPitch = rotationRef.current.pitch;
      }
    };

    const handleMouseUp = () => {
      isDraggingRef.current = false;
    };

    const handleMouseLeave = () => {
      isDraggingRef.current = false;
      mouseHoverRef.current.isHovering = false;
    };

    // Touch controls for mobile responsiveness
    const handleTouchStart = (e: TouchEvent) => {
      if (!isInteractive || e.touches.length === 0) return;
      isDraggingRef.current = true;
      dragStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    };

    const handleTouchMove = (e: TouchEvent) => {
      if (!isDraggingRef.current || e.touches.length === 0) return;
      const deltaX = e.touches[0].clientX - dragStartRef.current.x;
      const deltaY = e.touches[0].clientY - dragStartRef.current.y;
      dragStartRef.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };

      rotationRef.current.yaw += deltaX * 0.006;
      rotationRef.current.pitch += deltaY * 0.006;
      rotationRef.current.targetYaw = rotationRef.current.yaw;
      rotationRef.current.targetPitch = rotationRef.current.pitch;
    };

    const handleTouchEnd = () => {
      isDraggingRef.current = false;
    };

    container.addEventListener("mousedown", handleMouseDown);
    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    container.addEventListener("mouseleave", handleMouseLeave);

    container.addEventListener("touchstart", handleTouchStart, { passive: true });
    window.addEventListener("touchmove", handleTouchMove, { passive: true });
    window.addEventListener("touchend", handleTouchEnd, { passive: true });

    const handleResize = () => {
      updateSize();
    };
    window.addEventListener("resize", handleResize);

    return () => {
      isRunning = false;
      cancelAnimationFrame(animId);
      window.removeEventListener("resize", handleResize);
      container.removeEventListener("mousedown", handleMouseDown);
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
      container.removeEventListener("mouseleave", handleMouseLeave);
      container.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchmove", handleTouchMove);
      window.removeEventListener("touchend", handleTouchEnd);
    };
  }, [state, isInteractive]);

  return (
    <div
      ref={containerRef}
      onClick={onSphereClick}
      className={`relative w-full h-full overflow-hidden select-none cursor-grab active:cursor-grabbing ${className}`}
    >
      {/* 8K Canvas Backing Store */}
      <canvas
        ref={canvasRef}
        className="w-full h-full object-cover block"
      />

      {/* Subtle Scanlines Overlay */}
      <div className="absolute inset-0 pointer-events-none scanlines opacity-10" />
    </div>
  );
};
