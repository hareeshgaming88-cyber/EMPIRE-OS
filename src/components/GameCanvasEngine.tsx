// File: src/components/GameCanvasEngine.tsx
import React, { useRef, useEffect, useState } from "react";
import { 
  Gamepad2, 
  Play, 
  RotateCcw, 
  Sparkles, 
  Volume2, 
  VolumeX, 
  ShieldAlert, 
  Zap, 
  Maximize2,
  Crosshair,
  ArrowLeft,
  ArrowRight,
  Flame
} from "lucide-react";
import { subscribeTabActions } from "../state/appActionBus";

export const GameCanvasEngine: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [score, setScore] = useState(0);
  const [wave, setWave] = useState(1);
  const [shield, setShield] = useState(100);
  const [gameOver, setGameOver] = useState(false);
  const [fps, setFps] = useState(60);

  // Keyboard and state refs for smooth requestAnimationFrame
  const gameStateRef = useRef({
    player: { x: 300, y: 380, width: 32, height: 32, speed: 6 },
    lasers: [] as Array<{ x: number; y: number; speed: number; id: number }>,
    enemies: [] as Array<{ x: number; y: number; width: number; height: number; speed: number; hp: number }>,
    particles: [] as Array<{ x: number; y: number; vx: number; vy: number; life: number; color: string }>,
    keys: { left: false, right: false, fire: false },
    score: 0,
    shield: 100,
    wave: 1,
    lastFrameTime: performance.now(),
    frameCount: 0,
    fpsTimer: performance.now(),
  });

  useEffect(() => {
    const isEditingInput = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (!el) return false;
      const tag = el.tagName?.toUpperCase();
      return tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable;
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (isEditingInput(e)) return;

      if (e.code === "ArrowLeft" || e.code === "KeyA") {
        gameStateRef.current.keys.left = true;
      }
      if (e.code === "ArrowRight" || e.code === "KeyD") {
        gameStateRef.current.keys.right = true;
      }
      if (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp") {
        if (e.code === "Space") {
          e.preventDefault();
        }
        gameStateRef.current.keys.fire = true;
        spawnLaser();
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (isEditingInput(e)) return;

      if (e.code === "ArrowLeft" || e.code === "KeyA") gameStateRef.current.keys.left = false;
      if (e.code === "ArrowRight" || e.code === "KeyD") gameStateRef.current.keys.right = false;
      if (e.code === "Space" || e.code === "KeyW" || e.code === "ArrowUp") gameStateRef.current.keys.fire = false;
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, []);

  const spawnLaser = () => {
    const p = gameStateRef.current.player;
    gameStateRef.current.lasers.push({
      x: p.x + p.width / 2 - 2,
      y: p.y - 4,
      speed: 9,
      id: Math.random(),
    });
  };

  const spawnExplosion = (x: number, y: number, color: string = "#00E5FF") => {
    for (let i = 0; i < 12; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = Math.random() * 3 + 1;
      gameStateRef.current.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 1.0,
        color,
      });
    }
  };

  const resetGame = () => {
    const canvas = canvasRef.current;
    const w = canvas ? canvas.width : 600;
    const h = canvas ? canvas.height : 420;

    gameStateRef.current = {
      player: { x: w / 2 - 16, y: h - 50, width: 32, height: 32, speed: 6 },
      lasers: [],
      enemies: [],
      particles: [],
      keys: { left: false, right: false, fire: false },
      score: 0,
      shield: 100,
      wave: 1,
      lastFrameTime: performance.now(),
      frameCount: 0,
      fpsTimer: performance.now(),
    };
    setScore(0);
    setShield(100);
    setWave(1);
    setGameOver(false);
    setIsPlaying(true);
  };

  // Listen for live commands dispatched by Main AI (Jarvis)
  useEffect(() => {
    return subscribeTabActions("game_engine", (payload) => {
      const state = gameStateRef.current;
      const canvas = canvasRef.current;
      const w = canvas ? canvas.width : 680;
      switch (payload.action) {
        case "spawn_wave": {
          const count = Math.min(12, Math.max(3, Number(payload.parameters?.enemyWaveCount) || 6));
          for (let i = 0; i < count; i++) {
            const ew = 28 + Math.random() * 8;
            state.enemies.push({
              x: Math.random() * (w - ew - 20) + 10,
              y: -20 - i * 26,
              width: ew,
              height: 24,
              speed: 1.8 + Math.random() * 1.8 + state.wave * 0.25,
              hp: 1,
            });
          }
          state.wave += 1;
          setWave(state.wave);
          break;
        }
        case "speed_boost": {
          state.player.speed = Math.min(14, state.player.speed + 4);
          spawnLaser();
          setTimeout(() => {
            gameStateRef.current.player.speed = 6;
          }, 8000);
          break;
        }
        case "reset_game":
          resetGame();
          break;
        case "pause":
          setIsPlaying(false);
          break;
        case "resume":
          if (!gameOver) setIsPlaying(true);
          break;
        default:
          break;
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameOver]);

  // Main animation render loop
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;

    const loop = () => {
      const state = gameStateRef.current;
      const w = canvas.width;
      const h = canvas.height;

      // Calculate FPS
      state.frameCount++;
      const now = performance.now();
      if (now - state.fpsTimer >= 1000) {
        setFps(state.frameCount);
        state.frameCount = 0;
        state.fpsTimer = now;
      }

      // Update Player position
      if (state.keys.left && state.player.x > 10) {
        state.player.x -= state.player.speed;
      }
      if (state.keys.right && state.player.x < w - state.player.width - 10) {
        state.player.x += state.player.speed;
      }

      // Spawn Enemies periodically
      if (Math.random() < 0.035 + state.wave * 0.005) {
        const ew = 28 + Math.random() * 8;
        state.enemies.push({
          x: Math.random() * (w - ew - 20) + 10,
          y: -30,
          width: ew,
          height: 24,
          speed: 1.5 + Math.random() * 2 + state.wave * 0.3,
          hp: 1,
        });
      }

      // Update Lasers
      for (let i = state.lasers.length - 1; i >= 0; i--) {
        const laser = state.lasers[i];
        laser.y -= laser.speed;
        if (laser.y < -10) {
          state.lasers.splice(i, 1);
        }
      }

      // Update Enemies & Collisions
      for (let i = state.enemies.length - 1; i >= 0; i--) {
        const enemy = state.enemies[i];
        enemy.y += enemy.speed;

        // Check laser hits
        for (let j = state.lasers.length - 1; j >= 0; j--) {
          const l = state.lasers[j];
          if (
            l.x >= enemy.x &&
            l.x <= enemy.x + enemy.width &&
            l.y >= enemy.y &&
            l.y <= enemy.y + enemy.height
          ) {
            spawnExplosion(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, "#FF0055");
            state.lasers.splice(j, 1);
            state.enemies.splice(i, 1);
            state.score += 50;
            setScore(state.score);

            if (state.score > state.wave * 350) {
              state.wave += 1;
              setWave(state.wave);
            }
            break;
          }
        }

        // Check player collision
        const p = state.player;
        if (
          enemy.y + enemy.height >= p.y &&
          enemy.y <= p.y + p.height &&
          enemy.x + enemy.width >= p.x &&
          enemy.x <= p.x + p.width
        ) {
          spawnExplosion(p.x + p.width / 2, p.y + p.height / 2, "#7CFFB2");
          state.enemies.splice(i, 1);
          state.shield = Math.max(0, state.shield - 20);
          setShield(state.shield);
          if (state.shield <= 0) {
            setGameOver(true);
            setIsPlaying(false);
          }
        } else if (enemy.y > h + 30) {
          state.enemies.splice(i, 1);
        }
      }

      // Update Particles
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const pt = state.particles[i];
        pt.x += pt.vx;
        pt.y += pt.vy;
        pt.life -= 0.04;
        if (pt.life <= 0) {
          state.particles.splice(i, 1);
        }
      }

      // CLEAR & DRAW BACKGROUND (Cyberpunk grid)
      ctx.fillStyle = "#07090E";
      ctx.fillRect(0, 0, w, h);

      // Grid lines
      ctx.strokeStyle = "rgba(0, 229, 255, 0.08)";
      ctx.lineWidth = 1;
      const step = 32;
      for (let x = 0; x < w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // DRAW PARTICLES
      for (const pt of state.particles) {
        ctx.fillStyle = pt.color;
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0;

      // DRAW LASERS
      ctx.fillStyle = "#00E5FF";
      ctx.shadowColor = "#00E5FF";
      ctx.shadowBlur = 8;
      for (const l of state.lasers) {
        ctx.fillRect(l.x, l.y, 4, 14);
      }
      ctx.shadowBlur = 0;

      // DRAW ENEMIES (Cyber Rogue Drones)
      for (const enemy of state.enemies) {
        ctx.fillStyle = "#FF0055";
        ctx.shadowColor = "#FF0055";
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(enemy.x + enemy.width / 2, enemy.y + enemy.height);
        ctx.lineTo(enemy.x, enemy.y);
        ctx.lineTo(enemy.x + enemy.width, enemy.y);
        ctx.closePath();
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // DRAW PLAYER DRONE
      const p = state.player;
      ctx.fillStyle = "#7CFFB2";
      ctx.shadowColor = "#00E5FF";
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.moveTo(p.x + p.width / 2, p.y);
      ctx.lineTo(p.x, p.y + p.height);
      ctx.lineTo(p.x + p.width / 2, p.y + p.height - 8);
      ctx.lineTo(p.x + p.width, p.y + p.height);
      ctx.closePath();
      ctx.fill();

      // Thruster Flame
      ctx.fillStyle = "#00E5FF";
      ctx.beginPath();
      ctx.moveTo(p.x + p.width / 2 - 4, p.y + p.height);
      ctx.lineTo(p.x + p.width / 2, p.y + p.height + 8 + Math.random() * 6);
      ctx.lineTo(p.x + p.width / 2 + 4, p.y + p.height);
      ctx.closePath();
      ctx.fill();
      ctx.shadowBlur = 0;

      if (isPlaying && !gameOver) {
        animId = requestAnimationFrame(loop);
      }
    };

    animId = requestAnimationFrame(loop);

    // ResizeObserver to adapt to container resizing on mobile/desktop without context loss
    let resizeObserver: ResizeObserver | null = null;
    let resizeRaf: number | null = null;
    if (canvas && typeof ResizeObserver !== "undefined") {
      resizeObserver = new ResizeObserver((entries) => {
        if (resizeRaf) cancelAnimationFrame(resizeRaf);
        resizeRaf = requestAnimationFrame(() => {
          for (const entry of entries) {
            if (entry.contentRect && entry.contentRect.width > 0) {
              // Keep game coordinate system intact while adapting display bounding
              const aspect = 680 / 420;
              const targetWidth = Math.min(680, Math.floor(entry.contentRect.width));
              const targetHeight = Math.floor(targetWidth / aspect);
              if (canvas.style.maxHeight !== `${targetHeight}px`) {
                canvas.style.maxHeight = `${targetHeight}px`;
              }
            }
          }
        });
      });
      if (canvas.parentElement) {
        resizeObserver.observe(canvas.parentElement);
      }
    }

    return () => {
      cancelAnimationFrame(animId);
      if (resizeRaf) cancelAnimationFrame(resizeRaf);
      if (resizeObserver) resizeObserver.disconnect();
    };
  }, [isPlaying, gameOver]);

  return (
    <div className="space-y-4">
      {/* Header Bar */}
      <div className="cyber-card p-4 rounded-2xl border border-cyan-500/30 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-cyan-950 border border-cyan-400 flex items-center justify-center text-cyan-400 shadow-[0_0_15px_rgba(0,229,255,0.3)]">
            <Gamepad2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold font-hud text-slate-100 flex items-center gap-2">
              <span>ANIMATED GAME & CANVAS ENGINE</span>
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-cyan-950 text-cyan-300 border border-cyan-500/40">
                MODULE: game/
              </span>
            </h3>
            <p className="text-xs font-mono text-slate-400">
              60 FPS Cyberpunk canvas physics simulator with particle shaders and collision matrix.
            </p>
          </div>
        </div>

        {/* Stats HUD Bar */}
        <div className="flex items-center gap-3 font-mono text-xs">
          <div className="px-3 py-1 rounded bg-slate-900 border border-slate-800 flex items-center gap-1.5">
            <span className="text-slate-400">SCORE:</span>
            <span className="text-cyan-300 font-bold">{score}</span>
          </div>
          <div className="px-3 py-1 rounded bg-slate-900 border border-slate-800 flex items-center gap-1.5">
            <span className="text-slate-400">WAVE:</span>
            <span className="text-emerald-400 font-bold">{wave}</span>
          </div>
          <div className="px-3 py-1 rounded bg-slate-900 border border-slate-800 flex items-center gap-1.5">
            <span className="text-slate-400">SHIELD:</span>
            <span className={`font-bold ${shield > 40 ? "text-emerald-400" : "text-rose-400 animate-pulse"}`}>
              {shield}%
            </span>
          </div>
          <div className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-[10px] text-cyan-400 hidden sm:block">
            {fps} FPS
          </div>
        </div>
      </div>

      {/* Main Canvas Frame */}
      <div className="cyber-card p-3 rounded-2xl border border-cyan-500/40 bg-slate-950 relative overflow-hidden flex flex-col items-center">
        
        {/* Game Canvas */}
        <canvas
          ref={canvasRef}
          width={680}
          height={420}
          className="w-full max-w-2xl h-[320px] sm:h-[420px] rounded-xl border border-cyan-500/30 bg-[#07090E] shadow-[0_0_30px_rgba(0,229,255,0.15)]"
        />

        {/* Game Over Overlay */}
        {gameOver && (
          <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-6 space-y-4 animate-in fade-in duration-200">
            <ShieldAlert className="w-12 h-12 text-rose-500 animate-bounce" />
            <h4 className="text-xl font-bold font-hud text-rose-400 tracking-wider">
              SHIELD CRITICAL // SENTINEL DESTROYED
            </h4>
            <p className="text-xs font-mono text-slate-300">
              Final Sector Score: <span className="text-cyan-300 font-bold">{score}</span> • Waves Repelled: {wave}
            </p>
            <button
              onClick={resetGame}
              className="px-6 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-hud text-xs font-extrabold flex items-center gap-2 shadow-[0_0_20px_rgba(0,229,255,0.4)]"
            >
              <RotateCcw className="w-4 h-4" />
              <span>RELAUNCH SENTINEL</span>
            </button>
          </div>
        )}

        {/* Touch Controls for Mobile Screen */}
        <div className="w-full max-w-2xl mt-3 flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onMouseDown={() => (gameStateRef.current.keys.left = true)}
              onMouseUp={() => (gameStateRef.current.keys.left = false)}
              onMouseLeave={() => (gameStateRef.current.keys.left = false)}
              onTouchStart={(e) => { e.preventDefault(); gameStateRef.current.keys.left = true; }}
              onTouchEnd={() => (gameStateRef.current.keys.left = false)}
              onTouchCancel={() => (gameStateRef.current.keys.left = false)}
              className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-cyan-300 active:bg-cyan-500 active:text-slate-950 min-h-[44px] flex items-center gap-1 font-mono text-xs font-bold touch-none select-none cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>LEFT</span>
            </button>

            <button
              type="button"
              onMouseDown={() => (gameStateRef.current.keys.right = true)}
              onMouseUp={() => (gameStateRef.current.keys.right = false)}
              onMouseLeave={() => (gameStateRef.current.keys.right = false)}
              onTouchStart={(e) => { e.preventDefault(); gameStateRef.current.keys.right = true; }}
              onTouchEnd={() => (gameStateRef.current.keys.right = false)}
              onTouchCancel={() => (gameStateRef.current.keys.right = false)}
              className="px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-cyan-300 active:bg-cyan-500 active:text-slate-950 min-h-[44px] flex items-center gap-1 font-mono text-xs font-bold touch-none select-none cursor-pointer"
            >
              <span>RIGHT</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={resetGame}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 touch-manipulation cursor-pointer"
              title="Reset Simulator"
              aria-label="Reset Simulator"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onMouseDown={spawnLaser}
              onTouchStart={(e) => { e.preventDefault(); spawnLaser(); }}
              className="px-5 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 active:bg-rose-400 text-white font-hud text-xs font-extrabold flex items-center gap-1.5 shadow-[0_0_15px_rgba(255,0,85,0.4)] min-h-[44px] touch-none select-none cursor-pointer"
            >
              <Zap className="w-4 h-4" />
              <span>FIRE LASER</span>
            </button>
          </div>
        </div>

      </div>

      {/* Controller Guide */}
      <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs font-mono text-slate-400 flex flex-wrap items-center justify-between gap-2">
        <span>KEYBOARD CONTROLS: <strong>[A / Left Arrow]</strong> Move Left • <strong>[D / Right Arrow]</strong> Move Right • <strong>[Spacebar]</strong> Fire Laser</span>
        <span className="text-cyan-400">TOUCHPAD & PHONE FRIENDLY</span>
      </div>
    </div>
  );
};
