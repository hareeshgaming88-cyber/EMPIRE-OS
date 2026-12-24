// File: src/components/VideoCharacterStudio.tsx
import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  Clapperboard,
  Sparkles,
  Play,
  Square,
  Download,
  Volume2,
  VolumeX,
  RefreshCw,
  Flame,
  Laugh,
  Heart,
  Loader2,
  CheckCircle2,
  Mic,
  Film,
  Eye,
  Volume1,
  Trash2,
} from "lucide-react";
import { clearPendingActions, subscribeTabActions } from "../state/appActionBus";

type ReelMood = "horror" | "comedy" | "emotional";
type TtsVoice = "Kore" | "Puck" | "Charon" | "Zephyr";
type CameraMotion = "ORBITAL" | "WARP" | "RADAR" | "CINEMATIC_PAN" | "ZOOM_IN" | "PAN_LEFT";
type AspectFormat = "16:9" | "9:16";
type ExportResolution = "1080p" | "4k";

interface StoryScene {
  sceneIndex: number;
  title: string;
  durationSec: number;
  narrationMl: string;
  narrationEn: string;
  subtitleMl: string;
  subtitleEn: string;
  visualPrompt: string;
  cameraMotion: CameraMotion;
  imageUrl?: string;
  pollinationsUrl?: string;
  fallbackSvgDataUrl?: string;
  artModel?: string;
  audioDataUrl?: string;
  audioDurationSec?: number;
  speechSegments?: string[];
}

interface StoryReelData {
  title: string;
  mood: ReelMood;
  aspectRatio: AspectFormat;
  scenes: StoryScene[];
}

const MOOD_CONFIG: Record<
  ReelMood,
  { label: string; mlLabel: string; icon: any; color: string; accentHex: string }
> = {
  horror: {
    label: "Horror",
    mlLabel: "ഹൊറർ",
    icon: Flame,
    color: "text-rose-400",
    accentHex: "#f43f5e",
  },
  comedy: {
    label: "Comedy",
    mlLabel: "കോമഡി",
    icon: Laugh,
    color: "text-amber-400",
    accentHex: "#f59e0b",
  },
  emotional: {
    label: "Emotional",
    mlLabel: "കണ്ണീർ / സെന്റി",
    icon: Heart,
    color: "text-cyan-400",
    accentHex: "#22d3ee",
  },
};

function sanitizeClientSpokenNarration(raw: string): string {
  return (raw || "")
    .replace(/\[[^\]]*\]/g, "")
    .replace(/\([^)]*(shot|pan|zoom|camera|cut|scene|bg|background|lighting|angle|visual|frame)[^)]*\)/gi, "")
    .replace(/^(scene\s*\d+|shot\s*\d+|visuals?|camera|narration|voiceover|audio|bg|background)\s*[:\-–—]\s*/i, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function splitClientMalayalamSegments(text: string): string[] {
  const clean = sanitizeClientSpokenNarration(text).replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const parts = clean
    .split(/(?<=[.!?।,])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length > 1) return parts;
  if (clean.length > 60) {
    const words = clean.split(" ");
    if (words.length >= 6) {
      const mid = Math.ceil(words.length / 2);
      return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
    }
  }
  return [clean];
}

function createPaddedAudioBuffer(
  ctx: AudioContext,
  source: AudioBuffer,
  padBeforeSec = 0.28,
  padAfterSec = 0.42
): AudioBuffer {
  const sr = source.sampleRate;
  const beforeSamples = Math.round(padBeforeSec * sr);
  const afterSamples = Math.round(padAfterSec * sr);
  const totalSamples = beforeSamples + source.length + afterSamples;
  const padded = ctx.createBuffer(source.numberOfChannels, totalSamples, sr);

  for (let ch = 0; ch < source.numberOfChannels; ch++) {
    const destData = padded.getChannelData(ch);
    const srcData = source.getChannelData(ch);
    destData.set(srcData, beforeSamples);
  }
  return padded;
}

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = (text || "").trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    const test = current ? `${current} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = w;
      if (lines.length >= maxLines - 1) break;
    } else {
      current = test;
    }
  }
  if (current && lines.length < maxLines) {
    lines.push(current);
  }
  return lines.slice(0, maxLines);
}

/**
 * Draws photorealistic image with smooth cinema Ken Burns camera motion & cover crop (no stretching).
 */
function drawCinemaKenBurnsImage(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  canvasW: number,
  canvasH: number,
  progress: number,
  motion: CameraMotion,
  alpha: number
) {
  if (!img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) return;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  // Subtle contrast & crispness boost when upscaling HD stills cleanly to 4K
  const is4kOutput = Math.max(canvasW, canvasH) >= 3840;
  ctx.filter = is4kOutput
    ? "contrast(1.08) saturate(1.09) brightness(1.01)"
    : "contrast(1.05) saturate(1.06)";
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const p = Math.max(0, Math.min(1, progress));
  // Smooth ease-in-out curve for organic cinema camera glide
  const ease = p * p * (3 - 2 * p);

  let zoom = 1.04 + ease * 0.09;
  let panX = 0;
  let panY = 0;

  if (motion === "ZOOM_IN" || motion === "WARP") {
    zoom = 1.03 + ease * 0.13;
    panY = -ease * canvasH * 0.015;
  } else if (motion === "CINEMATIC_PAN") {
    zoom = 1.12;
    panX = (ease - 0.5) * -canvasW * 0.045;
    panY = (ease - 0.5) * -canvasH * 0.018;
  } else if (motion === "PAN_LEFT") {
    zoom = 1.12;
    panX = (0.5 - ease) * canvasW * 0.05;
  } else if (motion === "ORBITAL" || motion === "RADAR") {
    zoom = 1.08 + Math.sin(ease * Math.PI) * 0.06;
    panX = Math.sin(ease * Math.PI * 1.4) * canvasW * 0.02;
    panY = Math.cos(ease * Math.PI) * canvasH * 0.015;
  }

  // Compute cover dimensions
  const imgAspect = img.naturalWidth / img.naturalHeight;
  const canvasAspect = canvasW / canvasH;
  let baseW = canvasW;
  let baseH = canvasH;
  if (imgAspect > canvasAspect) {
    baseH = canvasH;
    baseW = canvasH * imgAspect;
  } else {
    baseW = canvasW;
    baseH = canvasW / imgAspect;
  }

  const drawW = baseW * zoom;
  const drawH = baseH * zoom;
  const dx = (canvasW - drawW) / 2 + panX;
  const dy = (canvasH - drawH) / 2 + panY;

  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

/**
 * Adds cinema-grade depth parallax bokeh, drifting atmospheric light leaks, and warm film vignette.
 */
function drawCinemaAtmosphere(
  ctx: CanvasRenderingContext2D,
  mood: ReelMood,
  w: number,
  h: number,
  tSec: number
) {
  ctx.save();

  // 1. Subtle anamorphic light leak drift along upper frame
  const leakX = w * (0.25 + Math.sin(tSec * 0.35) * 0.25);
  const leakY = h * 0.14;
  const leakRadius = Math.max(w, h) * 0.45;
  const leak = ctx.createRadialGradient(leakX, leakY, 0, leakX, leakY, leakRadius);

  if (mood === "horror") {
    leak.addColorStop(0, "rgba(244, 63, 94, 0.16)");
    leak.addColorStop(0.5, "rgba(56, 189, 248, 0.06)");
    leak.addColorStop(1, "rgba(2, 6, 23, 0)");
  } else if (mood === "comedy") {
    leak.addColorStop(0, "rgba(253, 224, 71, 0.18)");
    leak.addColorStop(0.45, "rgba(56, 189, 248, 0.07)");
    leak.addColorStop(1, "rgba(2, 6, 23, 0)");
  } else {
    leak.addColorStop(0, "rgba(251, 191, 36, 0.16)");
    leak.addColorStop(0.45, "rgba(34, 211, 238, 0.08)");
    leak.addColorStop(1, "rgba(2, 6, 23, 0)");
  }

  ctx.globalCompositeOperation = "screen";
  ctx.fillStyle = leak;
  ctx.fillRect(0, 0, w, h);

  // 2. Depth-parallax floating atmospheric dust/bokeh orbs
  const count = 16;
  const unit = Math.min(w, h);
  for (let i = 0; i < count; i++) {
    const depth = 0.4 + (i % 4) * 0.25;
    const bx = ((i * 173 + tSec * 22 * depth) % (w + 60)) - 30;
    const by = ((i * 127 + Math.sin(tSec * 0.6 + i) * 35) % (h * 0.85));
    const r = unit * (0.0022 + (i % 3) * 0.0014) * depth;
    ctx.fillStyle =
      mood === "horror"
        ? `rgba(186, 230, 253, ${0.12 * depth})`
        : `rgba(254, 240, 138, ${0.18 * depth})`;
    ctx.beginPath();
    ctx.arc(bx, by, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalCompositeOperation = "source-over";

  // 3. Cinema Edge Vignette
  const vig = ctx.createRadialGradient(
    w * 0.5,
    h * 0.48,
    Math.min(w, h) * 0.34,
    w * 0.5,
    h * 0.5,
    Math.max(w, h) * 0.78
  );
  vig.addColorStop(0, "rgba(0, 0, 0, 0)");
  vig.addColorStop(1, "rgba(2, 6, 23, 0.52)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();
}

/**
 * Shared frame renderer used for BOTH live preview canvas and 1080p/4K export canvas.
 */
function renderCinemaFrame(params: {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  nowMs: number;
  reel: StoryReelData | null;
  currentSceneIdx: number;
  prevSceneIdx: number | null;
  transitionStartMs: number;
  sceneProgress: number;
  isPlaying: boolean;
  getLoadedImage: (scene: StoryScene | undefined) => HTMLImageElement | null;
}) {
  const {
    ctx,
    w,
    h,
    nowMs,
    reel,
    currentSceneIdx,
    prevSceneIdx,
    transitionStartMs,
    sceneProgress,
    isPlaying,
    getLoadedImage,
  } = params;

  const scale = w / (w > h ? 960 : 540);
  const pad = Math.round(20 * scale);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (!reel || reel.scenes.length === 0) {
    ctx.fillStyle = "#040b18";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "#67e8f9";
    ctx.font = `600 ${Math.round(18 * scale)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.fillText("Select a mood & Generate Cinema Reel", w / 2, h / 2);
    return;
  }

  const idx = Math.min(currentSceneIdx, reel.scenes.length - 1);
  const currentScene = reel.scenes[idx];

  ctx.fillStyle = "#020617";
  ctx.fillRect(0, 0, w, h);

  // Smooth 0.85s cross-fade between scenes
  const transitionElapsedSec = (nowMs - transitionStartMs) / 1000;
  const isCrossFading = prevSceneIdx !== null && transitionElapsedSec < 0.85;
  const fadeAlpha = isCrossFading ? Math.min(1, transitionElapsedSec / 0.85) : 1;

  if (isCrossFading && prevSceneIdx !== null) {
    const prevScene = reel.scenes[prevSceneIdx];
    const prevImg = getLoadedImage(prevScene);
    if (prevImg) {
      drawCinemaKenBurnsImage(
        ctx,
        prevImg,
        w,
        h,
        1.0,
        prevScene?.cameraMotion || "ZOOM_IN",
        1 - fadeAlpha
      );
    }
  }

  const curImg = getLoadedImage(currentScene);
  if (curImg && curImg.complete && curImg.naturalWidth > 0) {
    drawCinemaKenBurnsImage(
      ctx,
      curImg,
      w,
      h,
      sceneProgress,
      currentScene.cameraMotion || "ZOOM_IN",
      fadeAlpha
    );
  } else {
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, "#081426");
    grad.addColorStop(
      0.5,
      reel.mood === "horror" ? "#3b0718" : reel.mood === "comedy" ? "#451a03" : "#0c2d48"
    );
    grad.addColorStop(1, "#020617");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  }

  // Light leaks, bokeh & vignette
  drawCinemaAtmosphere(ctx, reel.mood, w, h, nowMs / 1000);

  // Lower Broadcast Scrim
  const scrimTop = h * 0.62;
  const scrim = ctx.createLinearGradient(0, scrimTop, 0, h);
  scrim.addColorStop(0, "rgba(2, 6, 23, 0)");
  scrim.addColorStop(0.45, "rgba(2, 6, 23, 0.58)");
  scrim.addColorStop(1, "rgba(2, 6, 23, 0.92)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, scrimTop, w, h - scrimTop);

  // Lower-Third Subtitle Pill (Malayalam + English)
  ctx.save();
  const boxW = Math.min(w - pad * 2, w > h ? Math.round(w * 0.78) : w - pad * 2);
  const boxX = (w - boxW) / 2;
  const boxH = Math.round((w > h ? 88 : 102) * scale);
  const boxY = h - boxH - Math.round(32 * scale);

  ctx.fillStyle = "rgba(4, 10, 22, 0.84)";
  ctx.beginPath();
  ctx.roundRect(boxX, boxY, boxW, boxH, Math.round(12 * scale));
  ctx.fill();
  ctx.strokeStyle = "rgba(56, 189, 248, 0.25)";
  ctx.lineWidth = Math.max(1, scale);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.font = `bold ${Math.round((w > h ? 19 : 17) * scale)}px 'Noto Sans Malayalam', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const mlText = sanitizeClientSpokenNarration(currentScene.subtitleMl || currentScene.narrationMl);
  const mlLines = wrapCanvasText(ctx, mlText, boxW - Math.round(36 * scale), 2);
  const mlStartY = boxY + Math.round((mlLines.length === 1 ? 30 : 23) * scale);
  mlLines.forEach((ln, lineIdx) => {
    ctx.fillText(ln, w / 2, mlStartY + lineIdx * Math.round(23 * scale), boxW - Math.round(28 * scale));
  });

  if (currentScene.subtitleEn) {
    ctx.fillStyle = "#bae6fd";
    ctx.font = `500 ${Math.round(12.5 * scale)}px sans-serif`;
    const enLines = wrapCanvasText(
      ctx,
      sanitizeClientSpokenNarration(currentScene.subtitleEn),
      boxW - Math.round(36 * scale),
      1
    );
    if (enLines[0]) {
      ctx.fillText(enLines[0], w / 2, boxY + boxH - Math.round(18 * scale), boxW - Math.round(28 * scale));
    }
  }
  ctx.restore();

  // Slim Bottom Progress Track
  const segGap = Math.round(4 * scale);
  const trackW = w - pad * 2;
  const segW = (trackW - segGap * (reel.scenes.length - 1)) / reel.scenes.length;
  const trackY = h - Math.round(16 * scale);
  const trackH = Math.max(3, Math.round(3.5 * scale));

  reel.scenes.forEach((_, sIdx) => {
    const sx = pad + sIdx * (segW + segGap);
    ctx.fillStyle = "rgba(255, 255, 255, 0.2)";
    ctx.fillRect(sx, trackY, segW, trackH);
    let fillRatio = 0;
    if (sIdx < idx) fillRatio = 1;
    else if (sIdx === idx) fillRatio = isPlaying ? sceneProgress : 0.12;
    if (fillRatio > 0) {
      ctx.fillStyle = MOOD_CONFIG[reel.mood].accentHex;
      ctx.fillRect(sx, trackY, segW * fillRatio, trackH);
    }
  });
}

export const VideoCharacterStudio: React.FC = () => {
  const [selectedMood, setSelectedMood] = useState<ReelMood>("emotional");
  const [selectedVoice, setSelectedVoice] = useState<TtsVoice>("Kore");
  const [aspectFormat, setAspectFormat] = useState<AspectFormat>("16:9");
  const [exportResolution, setExportResolution] = useState<ExportResolution>("4k");
  const [customPrompt, setCustomPrompt] = useState("");
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [genStage, setGenStage] = useState<string>("");
  const [visualProgress, setVisualProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [reelData, setReelData] = useState<StoryReelData | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentSceneIdx, setCurrentSceneIdx] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [ttsStatusLabel, setTtsStatusLabel] = useState<string>("Gemini Neural Malayalam Audio");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const speakerGainRef = useRef<GainNode | null>(null);
  const recordDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const exportKeepAliveStopRef = useRef<(() => void) | null>(null);
  const stopBgmRef = useRef<(() => void) | null>(null);
  const activeVoiceSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const decodedAudioCacheRef = useRef<Map<string, AudioBuffer>>(new Map());
  const sceneImageCacheRef = useRef<Map<string, HTMLImageElement>>(new Map());

  // Audio-chained progression refs (never cuts off mid-sentence!)
  const playbackTokenRef = useRef<number>(0);
  const interSceneTimerRef = useRef<number | null>(null);
  const speechQueueTimerRef = useRef<number | null>(null);
  const onPlaylistCompleteRef = useRef<(() => void) | null>(null);

  const prevSceneIdxRef = useRef<number | null>(null);
  const transitionStartRef = useRef<number>(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const synthRef = useRef<SpeechSynthesis | null>(null);

  // Cancellation & strict project isolation refs (prevents stale videos/audio mixing into new runs)
  const generationIdRef = useRef<number>(0);
  const activeAbortControllerRef = useRef<AbortController | null>(null);
  const recordedVideoUrlRef = useRef<string | null>(null);

  // Refs synced to animation loop
  const reelDataRef = useRef<StoryReelData | null>(null);
  const isPlayingRef = useRef<boolean>(false);
  const isRecordingRef = useRef<boolean>(false);
  const currentSceneIdxRef = useRef<number>(0);
  const sceneElapsedRef = useRef<number>(0);
  const sceneActiveDurationRef = useRef<number>(6.0);
  const sceneProgressRef = useRef<number>(0);
  const isMutedRef = useRef<boolean>(false);

  reelDataRef.current = reelData;
  isPlayingRef.current = isPlaying;
  isRecordingRef.current = isRecording;
  currentSceneIdxRef.current = currentSceneIdx;
  recordedVideoUrlRef.current = recordedVideoUrl;

  const showNotice = useCallback((text: string) => {
    setNotice(text);
    setTimeout(() => setNotice(null), 4500);
  }, []);

  const preloadImage = useCallback((url?: string): HTMLImageElement | null => {
    if (!url) return null;
    const cached = sceneImageCacheRef.current.get(url);
    if (cached) return cached;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = url;
    sceneImageCacheRef.current.set(url, img);
    return img;
  }, []);

  // Awaits full image download + decode with automatic retry & SVG fallback so no scene renders blank
  const loadImageWithRetry = useCallback(
    async (primaryUrl?: string, fallbackUrl?: string): Promise<string | undefined> => {
      const attemptLoad = (url: string): Promise<boolean> =>
        new Promise((resolve) => {
          const img = new Image();
          img.crossOrigin = "anonymous";
          const timeout = window.setTimeout(() => resolve(false), 16000);
          img.onload = async () => {
            window.clearTimeout(timeout);
            try {
              if (typeof img.decode === "function") {
                await img.decode();
              }
            } catch {}
            if (img.naturalWidth > 0) {
              sceneImageCacheRef.current.set(url, img);
              resolve(true);
            } else {
              resolve(false);
            }
          };
          img.onerror = () => {
            window.clearTimeout(timeout);
            resolve(false);
          };
          img.src = url;
        });

      if (primaryUrl) {
        const existing = sceneImageCacheRef.current.get(primaryUrl);
        if (existing && existing.complete && existing.naturalWidth > 0) {
          return primaryUrl;
        }
        for (let attempt = 0; attempt < 2; attempt++) {
          const ok = await attemptLoad(primaryUrl);
          if (ok) return primaryUrl;
          await new Promise((r) => setTimeout(r, 400));
        }
      }

      if (fallbackUrl) {
        await attemptLoad(fallbackUrl);
        return fallbackUrl;
      }
      return undefined;
    },
    []
  );

  const getLoadedSceneImage = useCallback(
    (scene: StoryScene | undefined): HTMLImageElement | null => {
      if (!scene) return null;
      if (scene.imageUrl) {
        const primary = preloadImage(scene.imageUrl);
        if (primary && primary.complete && primary.naturalWidth > 0) return primary;
      }
      if (scene.fallbackSvgDataUrl) {
        const fb = preloadImage(scene.fallbackSvgDataUrl);
        if (fb && fb.complete && fb.naturalWidth > 0) return fb;
      }
      return null;
    },
    [preloadImage]
  );

  const ensureAudioContext = useCallback(async () => {
    if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      audioCtxRef.current = new AudioCtx();
      speakerGainRef.current = null;
      recordDestRef.current = null;
    }
    const ctx = audioCtxRef.current;
    if (ctx.state === "suspended") {
      try {
        await ctx.resume();
      } catch {}
    }
    if (!speakerGainRef.current) {
      const spkGain = ctx.createGain();
      spkGain.gain.setValueAtTime(isMutedRef.current ? 0 : 1, ctx.currentTime);
      spkGain.connect(ctx.destination);
      speakerGainRef.current = spkGain;
    }
    const existingTracks = recordDestRef.current?.stream?.getAudioTracks() || [];
    const hasLiveTrack = existingTracks.some((t) => t.readyState === "live");
    if ((!recordDestRef.current || !hasLiveTrack) && ctx.createMediaStreamDestination) {
      recordDestRef.current = ctx.createMediaStreamDestination();
    }
    return ctx;
  }, []);

  const decodePaddedAudioUrl = useCallback(
    async (dataUrl: string): Promise<AudioBuffer | null> => {
      const existing = decodedAudioCacheRef.current.get(dataUrl);
      if (existing) return existing;
      try {
        const ctx = await ensureAudioContext();
        const res = await fetch(dataUrl);
        const arrBuf = await res.arrayBuffer();
        const rawBuf = await ctx.decodeAudioData(arrBuf);
        const paddedBuf = createPaddedAudioBuffer(ctx, rawBuf, 0.28, 0.42);
        decodedAudioCacheRef.current.set(dataUrl, paddedBuf);
        return paddedBuf;
      } catch {
        return null;
      }
    },
    [ensureAudioContext]
  );

  const stopActiveVoiceAndTimers = useCallback(() => {
    playbackTokenRef.current += 1;
    if (interSceneTimerRef.current !== null) {
      window.clearTimeout(interSceneTimerRef.current);
      interSceneTimerRef.current = null;
    }
    if (speechQueueTimerRef.current !== null) {
      window.clearTimeout(speechQueueTimerRef.current);
      speechQueueTimerRef.current = null;
    }
    if (activeVoiceSourceRef.current) {
      try {
        activeVoiceSourceRef.current.onended = null;
        activeVoiceSourceRef.current.stop();
        activeVoiceSourceRef.current.disconnect();
      } catch {}
      activeVoiceSourceRef.current = null;
    }
    if (synthRef.current) {
      try {
        synthRef.current.cancel();
      } catch {}
    }
  }, []);

  const stopBgm = useCallback(() => {
    if (stopBgmRef.current) {
      stopBgmRef.current();
      stopBgmRef.current = null;
    }
  }, []);

  useEffect(() => {
    isMutedRef.current = isMuted;
    const ctx = audioCtxRef.current;
    const spk = speakerGainRef.current;
    if (ctx && spk) {
      try {
        spk.gain.setTargetAtTime(isMuted ? 0 : 1, ctx.currentTime, 0.02);
      } catch {
        spk.gain.value = isMuted ? 0 : 1;
      }
    }
  }, [isMuted]);

  const startBgm = useCallback(
    async (mood: ReelMood, opts: { forceForExport?: boolean } = {}) => {
      stopBgm();
      if (isMutedRef.current && !opts.forceForExport && !isRecordingRef.current) {
        return () => {};
      }
      try {
        const ctx = await ensureAudioContext();
        const osc = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        filter.type = "lowpass";
        filter.frequency.setValueAtTime(mood === "horror" ? 420 : 920, ctx.currentTime);

        if (mood === "horror") {
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(55, ctx.currentTime);
          osc2.type = "sine";
          osc2.frequency.setValueAtTime(82.41, ctx.currentTime);
          gain.gain.setValueAtTime(0.055, ctx.currentTime);
        } else if (mood === "comedy") {
          osc.type = "sine";
          osc.frequency.setValueAtTime(261.63, ctx.currentTime);
          osc2.type = "triangle";
          osc2.frequency.setValueAtTime(329.63, ctx.currentTime);
          gain.gain.setValueAtTime(0.042, ctx.currentTime);
        } else {
          osc.type = "triangle";
          osc.frequency.setValueAtTime(196.0, ctx.currentTime);
          osc2.type = "sine";
          osc2.frequency.setValueAtTime(293.66, ctx.currentTime);
          gain.gain.setValueAtTime(0.048, ctx.currentTime);
        }

        osc.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        if (speakerGainRef.current) {
          gain.connect(speakerGainRef.current);
        } else {
          gain.connect(ctx.destination);
        }
        if (recordDestRef.current) {
          gain.connect(recordDestRef.current);
        }
        osc.start();
        osc2.start();

        const cleanup = () => {
          try {
            osc.stop();
            osc2.stop();
            osc.disconnect();
            osc2.disconnect();
            filter.disconnect();
            gain.disconnect();
          } catch {}
        };
        stopBgmRef.current = cleanup;
        return cleanup;
      } catch {
        return () => {};
      }
    },
    [ensureAudioContext, stopBgm]
  );

  // Pre-generate & decode ALL scenes' Gemini Malayalam WAV buffers before Play/Export
  const ensureAllSceneAudioReady = useCallback(
    async (reel: StoryReelData): Promise<StoryReelData> => {
      const updatedScenes = await Promise.all(
        reel.scenes.map(async (sc) => {
          const cleanNarration = sanitizeClientSpokenNarration(sc.narrationMl);
          let audioDataUrl = sc.audioDataUrl;
          if (!audioDataUrl && cleanNarration) {
            for (let attempt = 0; attempt < 2 && !audioDataUrl; attempt++) {
              try {
                const ttsRes = await fetch("/api/video/tts", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    text: cleanNarration,
                    mood: reel.mood,
                    voice: selectedVoice,
                  }),
                });
                const ttsData = await ttsRes.json();
                if (ttsData?.success && ttsData.audioDataUrl) {
                  audioDataUrl = ttsData.audioDataUrl;
                }
              } catch {}
              if (!audioDataUrl && attempt === 0) {
                await new Promise((r) => setTimeout(r, 300));
              }
            }
          }

          let audioDurationSec = sc.audioDurationSec;
          if (audioDataUrl) {
            const buf = await decodePaddedAudioUrl(audioDataUrl);
            if (buf) {
              audioDurationSec = buf.duration;
            }
          }

          return {
            ...sc,
            narrationMl: cleanNarration || sc.narrationMl,
            audioDataUrl,
            audioDurationSec,
          };
        })
      );

      const nextReel: StoryReelData = { ...reel, scenes: updatedScenes };
      reelDataRef.current = nextReel;
      setReelData(nextReel);
      return nextReel;
    },
    [decodePaddedAudioUrl, selectedVoice]
  );

  // Glitch-free `onended`-chained scene audio & timeline driver (NEVER cuts sentences mid-way!)
  const playChainedSceneAt = useCallback(
    async (reel: StoryReelData, idx: number, token: number) => {
      if (token !== playbackTokenRef.current || !isPlayingRef.current) return;
      if (idx >= reel.scenes.length) {
        // Complete playlist smoothly
        isPlayingRef.current = false;
        setIsPlaying(false);
        stopBgm();
        stopActiveVoiceAndTimers();
        prevSceneIdxRef.current = null;
        currentSceneIdxRef.current = 0;
        setCurrentSceneIdx(0);
        if (onPlaylistCompleteRef.current) {
          const cb = onPlaylistCompleteRef.current;
          onPlaylistCompleteRef.current = null;
          cb();
        }
        return;
      }

      const scene = reel.scenes[idx];
      currentSceneIdxRef.current = idx;
      setCurrentSceneIdx(idx);
      sceneElapsedRef.current = 0;
      sceneProgressRef.current = 0;

      const advanceAfterPause = () => {
        if (token !== playbackTokenRef.current || !isPlayingRef.current) return;
        interSceneTimerRef.current = window.setTimeout(() => {
          if (token !== playbackTokenRef.current || !isPlayingRef.current) return;
          if (idx + 1 < reel.scenes.length) {
            prevSceneIdxRef.current = idx;
            transitionStartRef.current = performance.now();
          }
          void playChainedSceneAt(reel, idx + 1, token);
        }, 260);
      };

      const cleanText = sanitizeClientSpokenNarration(scene.narrationMl);

      // 1. Primary path: Buffered padded Malayalam WAV/MP3 driven by AudioBufferSourceNode.onended
      // Always route narration into recordDestRef during active recording even if speaker output is muted
      if ((!isMutedRef.current || isRecordingRef.current) && scene.audioDataUrl) {
        const audioBuf = await decodePaddedAudioUrl(scene.audioDataUrl);
        if (token !== playbackTokenRef.current || !isPlayingRef.current) return;

        if (audioBuf) {
          try {
            const ctx = await ensureAudioContext();
            if (ctx.state === "suspended") {
              await ctx.resume();
            }
            const source = ctx.createBufferSource();
            source.buffer = audioBuf;
            const voiceGain = ctx.createGain();
            voiceGain.gain.setValueAtTime(1.0, ctx.currentTime);
            source.connect(voiceGain);
            if (speakerGainRef.current) {
              voiceGain.connect(speakerGainRef.current);
            } else {
              voiceGain.connect(ctx.destination);
            }
            if (recordDestRef.current) {
              voiceGain.connect(recordDestRef.current);
            }

            sceneActiveDurationRef.current = Math.max(2.5, audioBuf.duration + 0.26);
            setTtsStatusLabel("Buffered Malayalam Neural Audio");

            source.onended = () => {
              if (activeVoiceSourceRef.current === source) {
                activeVoiceSourceRef.current = null;
              }
              try {
                voiceGain.disconnect();
              } catch {}
              advanceAfterPause();
            };

            activeVoiceSourceRef.current = source;
            source.start();
            return;
          } catch {}
        }
      }

      // 2. Fallback path for preview ONLY (not during active WebAudio recording, since SpeechSynthesis doesn't enter MediaRecorder)
      if (!isRecordingRef.current && !isMutedRef.current && synthRef.current && cleanText) {
        const synth = synthRef.current;
        const segments = splitClientMalayalamSegments(cleanText);
        const voices = synth.getVoices ? synth.getVoices() : [];
        const mlVoice =
          voices.find((v) => v.lang.toLowerCase().includes("ml-in") && v.name.toLowerCase().includes("google")) ||
          voices.find((v) => v.lang.toLowerCase().startsWith("ml")) ||
          voices.find((v) => v.lang.toLowerCase().includes("en-in"));

        sceneActiveDurationRef.current = Math.max(scene.durationSec || 5.5, segments.length * 2.8);
        setTtsStatusLabel("Multi-Segment Malayalam Voice");

        let segIdx = 0;
        const speakNextSeg = () => {
          if (token !== playbackTokenRef.current || !isPlayingRef.current) return;
          if (segIdx >= segments.length) {
            advanceAfterPause();
            return;
          }
          const utter = new SpeechSynthesisUtterance(segments[segIdx++]);
          utter.lang = "ml-IN";
          if (mlVoice) utter.voice = mlVoice;
          utter.rate = reel.mood === "horror" ? 0.86 : reel.mood === "comedy" ? 0.98 : 0.92;
          utter.onend = () => {
            if (token !== playbackTokenRef.current || !isPlayingRef.current) return;
            speechQueueTimerRef.current = window.setTimeout(speakNextSeg, 140);
          };
          utter.onerror = () => {
            advanceAfterPause();
          };
          synth.speak(utter);
        };

        try {
          synth.cancel();
        } catch {}
        speakNextSeg();
        return;
      }

      // 3. Muted silent or offline recording timing path (BGM still flows into recordDestRef during recording)
      const fallbackDur = Math.max(4.5, scene.durationSec || 5.5);
      sceneActiveDurationRef.current = fallbackDur;
      interSceneTimerRef.current = window.setTimeout(advanceAfterPause, fallbackDur * 1000);
    },
    [decodePaddedAudioUrl, ensureAudioContext, stopActiveVoiceAndTimers, stopBgm]
  );

  // Pre-hydrate all scene visual images before Playback or 4K Export so zero scenes stay blank
  const ensureAllSceneVisualsReady = useCallback(
    async (reel: StoryReelData): Promise<StoryReelData> => {
      const total = reel.scenes.length;
      const missingIndices = reel.scenes
        .map((sc, idx) => ({ sc, idx }))
        .filter(({ sc }) => {
          const loaded = getLoadedSceneImage(sc);
          return !loaded;
        });

      if (missingIndices.length === 0) return reel;

      let completed = total - missingIndices.length;
      setVisualProgress({ loaded: completed, total });

      const updatedScenes = [...reel.scenes];
      await Promise.all(
        missingIndices.map(async ({ sc, idx }) => {
          let imageUrl = sc.imageUrl;
          let pollinationsUrl = sc.pollinationsUrl;
          let fallbackSvgDataUrl = sc.fallbackSvgDataUrl;
          let artModel = sc.artModel;

          if (!imageUrl) {
            try {
              const res = await fetch("/api/video/scenes/photoreal", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  mood: reel.mood,
                  aspectRatio: reel.aspectRatio,
                  sceneTitle: sc.title,
                  visualPrompt: sc.visualPrompt,
                  seed: 4100 + idx * 71,
                }),
              });
              const item = await res.json();
              if (item?.success) {
                imageUrl = item.imageUrl;
                pollinationsUrl = item.pollinationsUrl;
                fallbackSvgDataUrl = item.fallbackSvgDataUrl;
                artModel = item.model;
              }
            } catch {}
          }

          const readyUrl = await loadImageWithRetry(imageUrl, fallbackSvgDataUrl);
          updatedScenes[idx] = {
            ...sc,
            imageUrl: readyUrl || fallbackSvgDataUrl || imageUrl,
            pollinationsUrl,
            fallbackSvgDataUrl,
            artModel: artModel || sc.artModel,
          };
          completed += 1;
          setVisualProgress({ loaded: Math.min(completed, total), total });
        })
      );

      setVisualProgress(null);
      const nextReel: StoryReelData = { ...reel, scenes: updatedScenes };
      reelDataRef.current = nextReel;
      setReelData(nextReel);
      return nextReel;
    },
    [getLoadedSceneImage, loadImageWithRetry]
  );

  // Load 5 crisp starter school cinema showcase scenes with fast HD Pollinations visuals & progressive loading
  useEffect(() => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      synthRef.current = window.speechSynthesis;
    }

    const starterScenes: StoryScene[] = [
      {
        sceneIndex: 1,
        title: "വിദ്യാലയ അങ്കണം (Campus Welcome)",
        durationSec: 5.5,
        narrationMl: "മനോഹരമായ പ്രകൃതിക്ക് നടുവിൽ, കുട്ടികൾക്ക് മികച്ച വിദ്യാഭ്യാസവും സ്നേഹവും ലഭിക്കുന്ന വിദ്യാലയം.",
        narrationEn: "Set amidst lush greenery, our school nurtures excellence and joyful learning.",
        subtitleMl: "കുട്ടികൾക്ക് മികച്ച വിദ്യാഭ്യാസവും സ്നേഹവും നൽകുന്ന വിദ്യാലയം.",
        subtitleEn: "A sunlit campus nurturing bright futures.",
        visualPrompt: "sunlit modern Kerala school courtyard with terracotta roof tiles and lush green palm fronds, warm morning light, cinematic bokeh, 4k photorealistic",
        cameraMotion: "ZOOM_IN",
      },
      {
        sceneIndex: 2,
        title: "കായിക മികവ് (Basketball Court)",
        durationSec: 5.5,
        narrationMl: "പഠനത്തോടൊപ്പം കായിക മികവ് വളർത്താൻ, ആധുനിക ബാസ്കറ്റ്ബോൾ കോർട്ടും പരിശീലനവും.",
        narrationEn: "Building teamwork and athletic spirit on our outdoor basketball court.",
        subtitleMl: "കായിക മികവ് വളർത്താൻ ആധുനിക ബാസ്കറ്റ്ബോൾ പരിശീലനം.",
        subtitleEn: "Championship outdoor basketball training.",
        visualPrompt: "orange leather basketball resting on a painted sunlit outdoor court beside crisp net hoop shadow, warm golden hour glow, cinematic bokeh, 4k photorealistic",
        cameraMotion: "CINEMATIC_PAN",
      },
      {
        sceneIndex: 3,
        title: "ആത്മവിശ്വാസം (Karate Dojo)",
        durationSec: 5.5,
        narrationMl: "കരാട്ടെ പരിശീലനത്തിലൂടെ ഓരോ വിദ്യാർത്ഥിയും അച്ചടക്കവും ആത്മവിശ്വാസവും നേടുന്നു.",
        narrationEn: "Empowering confidence and discipline through expert karate coaching.",
        subtitleMl: "കരാട്ടെ പരിശീലനത്തിലൂടെ തിളങ്ങുന്ന ആത്മവിശ്വാസം.",
        subtitleEn: "Discipline and confidence in karate training.",
        visualPrompt: "single South Indian teen in crisp white karate uniform standing calmly in a sunlit courtyard, sharp facial features, 85mm portrait lens, shallow depth of field, 4k photorealistic",
        cameraMotion: "PAN_LEFT",
      },
      {
        sceneIndex: 4,
        title: "സ്കേറ്റിംഗ് ട്രാക്ക് (Roller Skating)",
        durationSec: 5.5,
        narrationMl: "സുരക്ഷിതമായ സ്കേറ്റിംഗ് ട്രാക്കിൽ പറന്ന്, കുട്ടികൾ പുതിയ ഉയരങ്ങൾ കീഴടക്കുന്നു.",
        narrationEn: "Gliding with joy and balance across our dedicated campus skating rink.",
        subtitleMl: "സുരക്ഷിതമായ സ്കേറ്റിംഗ് ട്രാക്കിൽ സന്തോഷത്തോടെ.",
        subtitleEn: "Joyful roller skating on campus track.",
        visualPrompt: "gleaming pair of classic roller skates resting on a smooth sunlit asphalt campus track bordered by tropical foliage, shallow depth of field, cinematic bokeh, 4k photorealistic",
        cameraMotion: "CINEMATIC_PAN",
      },
      {
        sceneIndex: 5,
        title: "സ്മാർട്ട് ക്ലാസ്സ്മുറികൾ (Admissions Open)",
        durationSec: 5.8,
        narrationMl: "അറിവിന്റെ പുതിയ ലോകത്തേക്ക് സ്വാഗതം. പുതിയ അധ്യയന വർഷത്തേക്കുള്ള അഡ്മിഷൻ ആരംഭിച്ചിരിക്കുന്നു.",
        narrationEn: "Step into tomorrow inside our bright classrooms. Admissions are now open.",
        subtitleMl: "പുതിയ അധ്യയന വർഷത്തേക്കുള്ള അഡ്മിഷൻ ആരംഭിച്ചിരിക്കുന്നു.",
        subtitleEn: "Modern bright classrooms • Admissions Open.",
        visualPrompt: "single South Indian child reading an open illustrated book beside a bright sunlit classroom window, sharp facial features, 85mm portrait lens, warm shallow depth of field, 4k photorealistic",
        cameraMotion: "ORBITAL",
      },
    ];

    setReelData({
      title: "സന്തോഷത്തിന്റെ വിദ്യാലയം (4K Cinema Showcase)",
      mood: "emotional",
      aspectRatio: "16:9",
      scenes: starterScenes,
    });

    // Progressive per-scene Pollinations HD hydration with live (1/5...) indicator + retry fallback
    const mountGenId = ++generationIdRef.current;
    const mountController = new AbortController();
    activeAbortControllerRef.current = mountController;
    const totalStarter = starterScenes.length;
    let loadedVisualCount = 0;
    setVisualProgress({ loaded: 0, total: totalStarter });

    Promise.all(
      starterScenes.map(async (sc, idx) => {
        try {
          const r = await fetch("/api/video/scenes/photoreal", {
            method: "POST",
            signal: mountController.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mood: "emotional",
              aspectRatio: "16:9",
              sceneTitle: sc.title,
              visualPrompt: sc.visualPrompt,
              seed: 4100 + idx * 71,
            }),
          });
          const item = await r.json();
          if (mountGenId !== generationIdRef.current || !item?.success) return;

          const readyUrl = await loadImageWithRetry(item.imageUrl, item.fallbackSvgDataUrl);
          if (mountGenId !== generationIdRef.current) return;

          loadedVisualCount += 1;
          setVisualProgress({ loaded: Math.min(loadedVisualCount, totalStarter), total: totalStarter });

          setReelData((prev) => {
            if (!prev || mountGenId !== generationIdRef.current) return prev;
            const nextScenes = prev.scenes.map((cur, i) =>
              i === idx
                ? {
                    ...cur,
                    imageUrl: readyUrl || item.fallbackSvgDataUrl || item.imageUrl,
                    pollinationsUrl: item.pollinationsUrl,
                    fallbackSvgDataUrl: item.fallbackSvgDataUrl,
                    artModel: item.model,
                  }
                : cur
            );
            return { ...prev, scenes: nextScenes };
          });
        } catch {
          if (mountGenId === generationIdRef.current) {
            loadedVisualCount += 1;
            setVisualProgress({ loaded: Math.min(loadedVisualCount, totalStarter), total: totalStarter });
          }
        }
      })
    ).finally(() => {
      if (mountGenId === generationIdRef.current) {
        setVisualProgress(null);
      }
    });

    // Pre-fetch buffered Gemini Malayalam WAV voiceovers
    starterScenes.forEach((sc, idx) => {
      fetch("/api/video/tts", {
        method: "POST",
        signal: mountController.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sc.narrationMl,
          mood: "emotional",
          voice: "Kore",
        }),
      })
        .then((r) => r.json())
        .then((tts) => {
          if (tts?.success && tts.audioDataUrl && mountGenId === generationIdRef.current) {
            setReelData((prev) => {
              if (!prev || mountGenId !== generationIdRef.current) return prev;
              const nextScenes = prev.scenes.map((item, i) =>
                i === idx
                  ? {
                      ...item,
                      audioDataUrl: tts.audioDataUrl,
                      speechSegments: Array.isArray(tts.segments) ? tts.segments : item.speechSegments,
                    }
                  : item
              );
              return { ...prev, scenes: nextScenes };
            });
          }
        })
        .catch(() => {});
    });

    return () => {
      mountController.abort();
      if (activeAbortControllerRef.current === mountController) {
        activeAbortControllerRef.current = null;
      }
    };
  }, [loadImageWithRetry]);

  // Immediately stops playback/recording, aborts in-flight jobs, purges caches, localStorage, and SQLite project queue
  const purgePreviousProject = useCallback(
    async (opts: { keepPrompt?: boolean; silent?: boolean } = {}) => {
      generationIdRef.current += 1;

      if (activeAbortControllerRef.current) {
        try {
          activeAbortControllerRef.current.abort();
        } catch {}
        activeAbortControllerRef.current = null;
      }

      clearPendingActions("video_studio");

      // Stop active recording & keepalive cleanly without emitting stale download link
      onPlaylistCompleteRef.current = null;
      if (exportKeepAliveStopRef.current) {
        exportKeepAliveStopRef.current();
        exportKeepAliveStopRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        try {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
        } catch {}
      }
      mediaRecorderRef.current = null;
      recordedChunksRef.current = [];
      exportCanvasRef.current = null;
      isRecordingRef.current = false;
      setIsRecording(false);

      // Stop all audio, voice, speech synthesis, and canvas progression
      isPlayingRef.current = false;
      setIsPlaying(false);
      stopBgm();
      stopActiveVoiceAndTimers();

      if (recordedVideoUrlRef.current) {
        try {
          URL.revokeObjectURL(recordedVideoUrlRef.current);
        } catch {}
      }
      setRecordedVideoUrl(null);

      // Purge in-memory image/audio caches
      sceneImageCacheRef.current.clear();
      decodedAudioCacheRef.current.clear();

      // Clear any persisted Video Studio keys from localStorage
      try {
        for (let i = localStorage.length - 1; i >= 0; i--) {
          const k = localStorage.key(i);
          if (k && /^(video_studio|empire_video|malayalam_reel)/i.test(k)) {
            localStorage.removeItem(k);
          }
        }
      } catch {}

      currentSceneIdxRef.current = 0;
      setCurrentSceneIdx(0);
      prevSceneIdxRef.current = null;
      sceneElapsedRef.current = 0;
      sceneProgressRef.current = 0;
      reelDataRef.current = null;
      setReelData(null);
      setVisualProgress(null);
      setIsGenerating(false);
      setGenStage("");
      if (!opts.keepPrompt) {
        setCustomPrompt("");
      }

      // Synchronously blank preview canvas
      const previewCanvas = canvasRef.current;
      if (previewCanvas) {
        const pCtx = previewCanvas.getContext("2d");
        if (pCtx) {
          renderCinemaFrame({
            ctx: pCtx,
            w: previewCanvas.width,
            h: previewCanvas.height,
            nowMs: performance.now(),
            reel: null,
            currentSceneIdx: 0,
            prevSceneIdx: null,
            transitionStartMs: 0,
            sceneProgress: 0,
            isPlaying: false,
            getLoadedImage: getLoadedSceneImage,
          });
        }
      }

      // Purge SQLite projects, scenes, jobs, exports + server image cache
      try {
        await fetch("/api/video/projects/clear", { method: "POST" });
      } catch {}

      if (!opts.silent) {
        showNotice("Previous project, scenes, cache & queue cleared — ready for a fresh script!");
      }
    },
    [getLoadedSceneImage, showNotice, stopActiveVoiceAndTimers, stopBgm]
  );

  // Full Free Cinema Pipeline: Auto-Purges previous project/queue first -> Story Plan -> HD Visuals -> Buffered Malayalam TTS
  const handleGenerateStoryReel = useCallback(
    async (overrideMood?: ReelMood, overridePrompt?: string, autoPlay: boolean = false) => {
      const activeMood = overrideMood || selectedMood;
      const activePrompt = overridePrompt !== undefined ? overridePrompt : customPrompt;
      const activeFormat = aspectFormat;

      // Step 0: Purge any previous scenes, audio/video playback, caches, and SQLite project queue
      await purgePreviousProject({ keepPrompt: true, silent: true });

      const runGenId = ++generationIdRef.current;
      const runController = new AbortController();
      activeAbortControllerRef.current = runController;

      setIsGenerating(true);
      setGenStage("Step 1/3: Writing natural Malayalam narration & photorealistic visual prompts...");

      try {
        const promptText =
          activePrompt.trim() ||
          (activeMood === "horror"
            ? "A suspenseful mystery night story at an old Kerala Tharavadu house in monsoon mist"
            : activeMood === "comedy"
            ? "A joyful comedy about college friends opening a bustling Kerala tea cafe"
            : "A vibrant school promotional video highlighting lush campus, basketball, karate, skating, and smart classrooms with admissions open");

        const res = await fetch("/api/video/projects/plan-story", {
          method: "POST",
          signal: runController.signal,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt: promptText,
            title: `Malayalam ${activeMood.toUpperCase()} Cinema`,
            language: "bilingual",
            targetDurationSec: 28,
            aspectRatio: activeFormat,
            clearPrevious: true,
          }),
        });
        const data = await res.json();
        if (runGenId !== generationIdRef.current) return;
        if (!data.success || !Array.isArray(data.scenes) || data.scenes.length === 0) {
          throw new Error(data.error || "Story planning failed.");
        }

        const projectTitle = data.project?.title || `Malayalam ${activeMood.toUpperCase()} Cinema`;
        let builtScenes: StoryScene[] = data.scenes.map((s: any, idx: number) => {
          const title = s.title || `Scene ${idx + 1}`;
          const narrationMl = sanitizeClientSpokenNarration(s.narrationMl || "");
          const narrationEn = sanitizeClientSpokenNarration(s.narrationEn || "");
          const visualPrompt = (s.visualPrompt || `${title}, photorealistic cinema still`).trim();
          const subMl = sanitizeClientSpokenNarration(s.dialogue?.[0]?.lineMl || narrationMl || title);
          const subEn = sanitizeClientSpokenNarration(s.dialogue?.[0]?.lineEn || narrationEn || title);
          return {
            sceneIndex: idx + 1,
            title,
            durationSec: Math.max(5.0, Number(s.durationSec) || 5.6),
            narrationMl: narrationMl || "കഥ തുടരുന്നു...",
            narrationEn,
            subtitleMl: subMl.slice(0, 82),
            subtitleEn: subEn.slice(0, 82),
            visualPrompt,
            cameraMotion: s.cameraMotion || "ZOOM_IN",
          };
        });

        const totalScenes = builtScenes.length;
        let visualLoadedCount = 0;
        let photorealSuccessCount = 0;
        let geminiTtsSuccessCount = 0;

        setVisualProgress({ loaded: 0, total: totalScenes });
        setGenStage(`Loading Scene Visuals (0/${totalScenes})...`);

        // Set initial planned scenes immediately so user sees timeline while visuals populate progressively
        setReelData({
          title: projectTitle,
          mood: activeMood,
          aspectRatio: activeFormat,
          scenes: builtScenes,
        });

        // Fetch fast HD Pollinations visuals per scene with live progress counter + retry fallback
        const visualPromises = builtScenes.map(async (sc, idx) => {
          let photoItem: any = null;
          try {
            const r = await fetch("/api/video/scenes/photoreal", {
              method: "POST",
              signal: runController.signal,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                mood: activeMood,
                aspectRatio: activeFormat,
                sceneTitle: sc.title,
                visualPrompt: sc.visualPrompt,
                seed: 5200 + idx * 149,
              }),
            });
            photoItem = await r.json();
          } catch {}

          if (runGenId !== generationIdRef.current) return null;

          const readyUrl = await loadImageWithRetry(
            photoItem?.imageUrl,
            photoItem?.fallbackSvgDataUrl
          );
          if (runGenId !== generationIdRef.current) return null;

          if (photoItem?.success && !photoItem.usedFallback) {
            photorealSuccessCount += 1;
          }

          visualLoadedCount += 1;
          setVisualProgress({ loaded: visualLoadedCount, total: totalScenes });
          setGenStage(`Loading Scene Visuals (${visualLoadedCount}/${totalScenes})...`);

          return {
            imageUrl: readyUrl || photoItem?.fallbackSvgDataUrl || photoItem?.imageUrl,
            pollinationsUrl: photoItem?.pollinationsUrl,
            fallbackSvgDataUrl: photoItem?.fallbackSvgDataUrl,
            artModel: photoItem?.model || "pollinations-flux-hd",
          };
        });

        const ttsPromises = builtScenes.map((sc) =>
          fetch("/api/video/tts", {
            method: "POST",
            signal: runController.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: sc.narrationMl,
              mood: activeMood,
              voice: selectedVoice,
            }),
          })
            .then((r) => r.json())
            .catch(() => null)
        );

        const [visualResults, ttsResults] = await Promise.all([
          Promise.all(visualPromises),
          Promise.all(ttsPromises),
        ]);

        if (runGenId !== generationIdRef.current) return;
        setGenStage("Finalizing buffered Malayalam audio & 4K canvas assets...");

        builtScenes = await Promise.all(
          builtScenes.map(async (sc, idx) => {
            const vis = visualResults[idx];
            const ttsItem = ttsResults[idx];
            let audioDataUrl: string | undefined;
            let audioDurationSec: number | undefined;
            if (ttsItem?.success && ttsItem.audioDataUrl) {
              audioDataUrl = ttsItem.audioDataUrl;
              geminiTtsSuccessCount++;
              const decoded = await decodePaddedAudioUrl(audioDataUrl);
              if (decoded?.duration) {
                audioDurationSec = decoded.duration;
              }
            }

            return {
              ...sc,
              imageUrl: vis?.imageUrl,
              pollinationsUrl: vis?.pollinationsUrl,
              fallbackSvgDataUrl: vis?.fallbackSvgDataUrl,
              artModel: vis?.artModel || "pollinations-flux-hd",
              audioDataUrl,
              audioDurationSec,
              speechSegments: Array.isArray(ttsItem?.segments)
                ? ttsItem.segments
                : splitClientMalayalamSegments(sc.narrationMl),
              durationSec: audioDurationSec
                ? Math.max(sc.durationSec, Math.ceil(audioDurationSec * 10) / 10 + 0.4)
                : sc.durationSec,
            };
          })
        );

        if (runGenId !== generationIdRef.current) return;

        setVisualProgress(null);
        setTtsStatusLabel(
          geminiTtsSuccessCount > 0
            ? `Gemini Malayalam Audio (${geminiTtsSuccessCount}/${builtScenes.length})`
            : "Multi-Segment Malayalam Voice"
        );

        const generatedReel: StoryReelData = {
          title: projectTitle,
          mood: activeMood,
          aspectRatio: activeFormat,
          scenes: builtScenes,
        };
        reelDataRef.current = generatedReel;
        setReelData(generatedReel);

        showNotice(
          `Ready! Preloaded ${totalScenes}/${totalScenes} scene visuals (${photorealSuccessCount} HD photos) + ${geminiTtsSuccessCount}/${builtScenes.length} Malayalam audio tracks.`
        );

        if (autoPlay && generatedReel.scenes.length > 0 && runGenId === generationIdRef.current) {
          await ensureAudioContext();
          const token = ++playbackTokenRef.current;
          isPlayingRef.current = true;
          setIsPlaying(true);
          void startBgm(generatedReel.mood);
          void playChainedSceneAt(generatedReel, 0, token);
        }
      } catch (err: any) {
        if (err?.name !== "AbortError" && runGenId === generationIdRef.current) {
          setVisualProgress(null);
          showNotice(err?.message || "Cinema generation encountered an issue.");
        }
      } finally {
        if (runGenId === generationIdRef.current) {
          setIsGenerating(false);
          setGenStage("");
        }
        if (activeAbortControllerRef.current === runController) {
          activeAbortControllerRef.current = null;
        }
      }
    },
    [
      selectedMood,
      customPrompt,
      aspectFormat,
      selectedVoice,
      purgePreviousProject,
      loadImageWithRetry,
      decodePaddedAudioUrl,
      showNotice,
      ensureAudioContext,
      startBgm,
      playChainedSceneAt,
    ]
  );

  // Persistent 60 FPS Cinema Canvas Renderer (updates BOTH Preview Canvas and active 1080p/4K Export Canvas)
  useEffect(() => {
    let lastTime = performance.now();

    const renderLoop = (now: number) => {
      animFrameRef.current = requestAnimationFrame(renderLoop);
      const dt = Math.min(0.08, (now - lastTime) / 1000);
      lastTime = now;

      const activeReel = reelDataRef.current;
      if (isPlayingRef.current && activeReel && activeReel.scenes.length > 0) {
        sceneElapsedRef.current += dt;
        const dur = Math.max(2.5, sceneActiveDurationRef.current);
        // Smooth progress approaches 0.99 while waiting cleanly for audio `onended`
        sceneProgressRef.current = Math.min(0.99, sceneElapsedRef.current / dur);
      }

      const previewCanvas = canvasRef.current;
      if (previewCanvas) {
        const pCtx = previewCanvas.getContext("2d");
        if (pCtx) {
          renderCinemaFrame({
            ctx: pCtx,
            w: previewCanvas.width,
            h: previewCanvas.height,
            nowMs: now,
            reel: activeReel,
            currentSceneIdx: currentSceneIdxRef.current,
            prevSceneIdx: prevSceneIdxRef.current,
            transitionStartMs: transitionStartRef.current,
            sceneProgress: sceneProgressRef.current,
            isPlaying: isPlayingRef.current,
            getLoadedImage: getLoadedSceneImage,
          });
        }
      }

      if (isRecordingRef.current && exportCanvasRef.current) {
        const exCanvas = exportCanvasRef.current;
        const exCtx = exCanvas.getContext("2d");
        if (exCtx) {
          renderCinemaFrame({
            ctx: exCtx,
            w: exCanvas.width,
            h: exCanvas.height,
            nowMs: now,
            reel: activeReel,
            currentSceneIdx: currentSceneIdxRef.current,
            prevSceneIdx: prevSceneIdxRef.current,
            transitionStartMs: transitionStartRef.current,
            sceneProgress: sceneProgressRef.current,
            isPlaying: isPlayingRef.current,
            getLoadedImage: getLoadedSceneImage,
          });
        }
      }
    };

    animFrameRef.current = requestAnimationFrame(renderLoop);
    return () => {
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [getLoadedSceneImage]);

  useEffect(() => {
    return () => {
      if (exportKeepAliveStopRef.current) {
        exportKeepAliveStopRef.current();
        exportKeepAliveStopRef.current = null;
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
        try {
          mediaRecorderRef.current.onstop = null;
          mediaRecorderRef.current.stop();
        } catch {}
      }
      stopBgm();
      stopActiveVoiceAndTimers();
    };
  }, [stopBgm, stopActiveVoiceAndTimers]);

  const handlePlayToggle = async () => {
    const activeReel = reelDataRef.current;
    if (!activeReel || activeReel.scenes.length === 0) return;

    if (!isPlaying) {
      await ensureAudioContext();
      const visuallyReady = await ensureAllSceneVisualsReady(activeReel);
      const hydrated = await ensureAllSceneAudioReady(visuallyReady);
      const token = ++playbackTokenRef.current;
      isPlayingRef.current = true;
      setIsPlaying(true);
      void startBgm(hydrated.mood);
      void playChainedSceneAt(hydrated, currentSceneIdxRef.current, token);
    } else {
      isPlayingRef.current = false;
      setIsPlaying(false);
      stopBgm();
      stopActiveVoiceAndTimers();
    }
  };

  const handleRestart = () => {
    isPlayingRef.current = false;
    setIsPlaying(false);
    setCurrentSceneIdx(0);
    currentSceneIdxRef.current = 0;
    prevSceneIdxRef.current = null;
    sceneElapsedRef.current = 0;
    sceneProgressRef.current = 0;
    onPlaylistCompleteRef.current = null;
    stopBgm();
    stopActiveVoiceAndTimers();
  };

  // True 4K / 1080p Export combining canvas.captureStream(30) + AudioContext.createMediaStreamDestination()
  const handleRecordAndExport = async () => {
    const activeReel = reelDataRef.current;
    if (!activeReel || isRecording) return;

    setIsRecording(true);
    isRecordingRef.current = true;
    setRecordedVideoUrl(null);
    handleRestart();
    // Re-arm recording flag after handleRestart
    isRecordingRef.current = true;

    try {
      const ctx = await ensureAudioContext();
      const visuallyReady = await ensureAllSceneVisualsReady(activeReel);
      const hydrated = await ensureAllSceneAudioReady(visuallyReady);

      const isPortrait = hydrated.aspectRatio === "9:16";
      const targetW =
        exportResolution === "4k" ? (isPortrait ? 2160 : 3840) : isPortrait ? 1080 : 1920;
      const targetH =
        exportResolution === "4k" ? (isPortrait ? 3840 : 2160) : isPortrait ? 1920 : 1080;

      const offscreen = document.createElement("canvas");
      offscreen.width = targetW;
      offscreen.height = targetH;
      const exCtx = offscreen.getContext("2d");
      if (exCtx) {
        exCtx.imageSmoothingEnabled = true;
        exCtx.imageSmoothingQuality = "high";
        renderCinemaFrame({
          ctx: exCtx,
          w: targetW,
          h: targetH,
          nowMs: performance.now(),
          reel: hydrated,
          currentSceneIdx: 0,
          prevSceneIdx: null,
          transitionStartMs: 0,
          sceneProgress: 0,
          isPlaying: true,
          getLoadedImage: getLoadedSceneImage,
        });
      }
      exportCanvasRef.current = offscreen;

      // Ensure all AudioBuffers are decoded cleanly BEFORE MediaRecorder begins
      await Promise.all(
        hydrated.scenes.map((sc) =>
          sc.audioDataUrl ? decodePaddedAudioUrl(sc.audioDataUrl) : Promise.resolve(null)
        )
      );

      // Ensure record destination exists and stays clock-synced with a low-level keepalive oscillator + BGM
      if (!recordDestRef.current && ctx.createMediaStreamDestination) {
        recordDestRef.current = ctx.createMediaStreamDestination();
      }
      const audioDest = recordDestRef.current;
      if (exportKeepAliveStopRef.current) {
        exportKeepAliveStopRef.current();
        exportKeepAliveStopRef.current = null;
      }
      if (audioDest) {
        const keepOsc = ctx.createOscillator();
        const keepGain = ctx.createGain();
        keepOsc.frequency.setValueAtTime(24, ctx.currentTime);
        keepGain.gain.setValueAtTime(0.00025, ctx.currentTime);
        keepOsc.connect(keepGain);
        keepGain.connect(audioDest);
        keepOsc.start();
        exportKeepAliveStopRef.current = () => {
          try {
            keepOsc.stop();
            keepOsc.disconnect();
            keepGain.disconnect();
          } catch {}
        };
      }

      // Start BGM BEFORE creating unified stream & starting MediaRecorder so audio frames flow immediately
      await startBgm(hydrated.mood, { forceForExport: true });

      const canvasStream = offscreen.captureStream(30);
      const audioTracks = audioDest ? audioDest.stream.getAudioTracks() : [];
      const unifiedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...audioTracks,
      ]);

      const supportedMime =
        ["video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"].find((m) =>
          MediaRecorder.isTypeSupported(m)
        ) || "video/webm";

      const recorder = new MediaRecorder(unifiedStream, {
        mimeType: supportedMime,
        videoBitsPerSecond: exportResolution === "4k" ? 18_000_000 : 8_000_000,
        audioBitsPerSecond: 192_000,
      });
      mediaRecorderRef.current = recorder;
      recordedChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = () => {
        if (exportKeepAliveStopRef.current) {
          exportKeepAliveStopRef.current();
          exportKeepAliveStopRef.current = null;
        }
        const blob = new Blob(recordedChunksRef.current, { type: supportedMime });
        const url = URL.createObjectURL(blob);
        setRecordedVideoUrl(url);
        setIsRecording(false);
        isRecordingRef.current = false;
        exportCanvasRef.current = null;
        stopBgm();
        stopActiveVoiceAndTimers();
        showNotice(
          `Exported true ${exportResolution.toUpperCase()} (${targetW}×${targetH}) Cinema Video with Malayalam Voice & BGM!`
        );
      };

      onPlaylistCompleteRef.current = () => {
        window.setTimeout(() => {
          if (mediaRecorderRef.current && mediaRecorderRef.current.state === "recording") {
            try {
              mediaRecorderRef.current.requestData?.();
            } catch {}
            mediaRecorderRef.current.stop();
          }
        }, 450);
      };

      recorder.start(250);
      const token = ++playbackTokenRef.current;
      isPlayingRef.current = true;
      setIsPlaying(true);
      void playChainedSceneAt(hydrated, 0, token);
    } catch (err: any) {
      if (exportKeepAliveStopRef.current) {
        exportKeepAliveStopRef.current();
        exportKeepAliveStopRef.current = null;
      }
      setIsRecording(false);
      isRecordingRef.current = false;
      exportCanvasRef.current = null;
      onPlaylistCompleteRef.current = null;
      stopBgm();
      stopActiveVoiceAndTimers();
      showNotice(err?.message || "MediaRecorder export failed in this browser.");
    }
  };

  const generateReelRef = useRef(handleGenerateStoryReel);
  generateReelRef.current = handleGenerateStoryReel;
  const playToggleRef = useRef(handlePlayToggle);
  playToggleRef.current = handlePlayToggle;
  const recordExportRef = useRef(handleRecordAndExport);
  recordExportRef.current = handleRecordAndExport;
  const purgeProjectRef = useRef(purgePreviousProject);
  purgeProjectRef.current = purgePreviousProject;

  useEffect(() => {
    return subscribeTabActions("video_studio", async (directive) => {
      const act = (directive.action || "").toLowerCase();
      const params = directive.parameters || {};
      if (act === "clear_project" || act === "new_project" || act === "reset") {
        await purgeProjectRef.current({ keepPrompt: false, silent: false });
        return;
      }
      if (act === "set_prompt" && typeof params.prompt === "string") {
        setCustomPrompt(params.prompt);
        return;
      }
      if (act === "play_reel" || act === "play") {
        void playToggleRef.current();
        return;
      }
      if (act === "export_video" || act === "export_project") {
        void recordExportRef.current();
        return;
      }
      if (act === "plan_story" || act === "generate_story" || act === "generate_video") {
        const moodArg: ReelMood | undefined =
          typeof params.mood === "string" && ["horror", "comedy", "emotional"].includes(params.mood.toLowerCase())
            ? (params.mood.toLowerCase() as ReelMood)
            : undefined;
        if (moodArg) setSelectedMood(moodArg);
        const promptArg = typeof params.prompt === "string" ? params.prompt : undefined;
        if (promptArg !== undefined) setCustomPrompt(promptArg);
        const shouldAutoPlay = params.autoPlay !== false;
        await generateReelRef.current(moodArg, promptArg, shouldAutoPlay);
      }
    });
  }, []);

  const activeAspect = reelData?.aspectRatio || aspectFormat;
  const previewCanvasW = activeAspect === "16:9" ? 960 : 540;
  const previewCanvasH = activeAspect === "16:9" ? 540 : 960;

  return (
    <div className="space-y-6 text-slate-100 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cyan-500/25 pb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-500/15 border border-cyan-400/40 flex items-center justify-center text-cyan-300 shadow-[0_0_15px_rgba(0,240,255,0.2)]">
            <Clapperboard className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight flex flex-wrap items-center gap-2">
              <span>Malayalam Photorealistic Cinema Studio</span>
              <span className="px-2.5 py-0.5 text-[10px] font-mono rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                <Mic className="w-3 h-3" />
                <span>{ttsStatusLabel}</span>
              </span>
            </h2>
            <p className="text-xs text-cyan-200/70">
              Free Pollinations.ai realistic HD visuals • Ken Burns 1080p/4K motion • Glitch-free buffered Malayalam voiceover.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void purgePreviousProject({ keepPrompt: false, silent: false })}
            className="px-3.5 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/45 text-rose-200 text-xs font-semibold flex items-center gap-1.5 transition-all shadow-[0_0_14px_rgba(244,63,94,0.16)] cursor-pointer"
            title="Stop audio/canvas, purge cached scenes & SQLite queue, and start fresh"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-300" />
            <span>New Project / Clear</span>
          </button>

          <button
            onClick={() => setIsMuted((prev) => !prev)}
            className="p-2 rounded-lg bg-[#061224] hover:bg-cyan-950/60 border border-cyan-500/35 text-cyan-200 transition-all cursor-pointer"
            title={isMuted ? "Unmute audio" : "Mute audio"}
          >
            {isMuted ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4 text-emerald-400" />
            )}
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center gap-2 rounded-xl bg-cyan-500/12 border border-cyan-400/40 px-4 py-2.5 text-xs text-cyan-100">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-cyan-300" />
          <span>{notice}</span>
        </div>
      )}

      {/* Main Grid: Generator Controls (Left) + Cinema Preview & Export (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl bg-[#061224]/85 border border-cyan-500/30 p-5 space-y-4 shadow-[0_0_24px_rgba(0,240,255,0.08)]">
            <h3 className="text-sm font-semibold text-cyan-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-300" />
              <span>1. Cinema Mood, Format &amp; Malayalam Voice</span>
            </h3>

            {/* Mood Selector */}
            <div className="grid grid-cols-3 gap-2.5">
              {(["horror", "comedy", "emotional"] as const).map((m) => {
                const conf = MOOD_CONFIG[m];
                const Icon = conf.icon;
                const active = selectedMood === m;
                return (
                  <button
                    key={m}
                    onClick={() => setSelectedMood(m)}
                    className={`p-3 rounded-lg border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                      active
                        ? "bg-cyan-500/20 border-cyan-400 text-white shadow-[0_0_16px_rgba(0,240,255,0.2)]"
                        : "bg-slate-900/70 border-slate-700/70 text-slate-400 hover:text-white"
                    }`}
                  >
                    <Icon className={`w-5 h-5 ${conf.color}`} />
                    <span className="text-xs font-bold">{conf.label}</span>
                    <span className="text-[10px] text-slate-400">{conf.mlLabel}</span>
                  </button>
                );
              })}
            </div>

            {/* Aspect Ratio & Resolution */}
            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300/80 block">
                  Aspect Ratio
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(["16:9", "9:16"] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setAspectFormat(fmt)}
                      className={`py-1.5 px-2 rounded-md text-[11px] font-mono border transition-colors cursor-pointer ${
                        aspectFormat === fmt
                          ? "bg-cyan-500/20 border-cyan-400 text-cyan-100"
                          : "bg-slate-900/70 border-slate-700 text-slate-400 hover:text-white"
                      }`}
                    >
                      {fmt === "16:9" ? "16:9 Cinema" : "9:16 Reel"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300/80 block">
                  Export Quality
                </span>
                <div className="grid grid-cols-2 gap-1.5">
                  {(["1080p", "4k"] as const).map((resOpt) => (
                    <button
                      key={resOpt}
                      type="button"
                      onClick={() => setExportResolution(resOpt)}
                      className={`py-1.5 px-2 rounded-md text-[11px] font-mono border transition-colors cursor-pointer ${
                        exportResolution === resOpt
                          ? "bg-emerald-500/20 border-emerald-400 text-emerald-100"
                          : "bg-slate-900/70 border-slate-700 text-slate-400 hover:text-white"
                      }`}
                    >
                      {resOpt === "1080p" ? "1080p HD" : "4K UHD"}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Voice Persona */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="text-xs text-cyan-200/80 flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-cyan-400" />
                <span>Voice:</span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "Kore", label: "Kore" },
                    { id: "Puck", label: "Puck" },
                    { id: "Charon", label: "Charon" },
                    { id: "Zephyr", label: "Zephyr" },
                  ] as const
                ).map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setSelectedVoice(v.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                      selectedVoice === v.id
                        ? "bg-cyan-500/20 border-cyan-400 text-cyan-100"
                        : "bg-slate-900/70 border-slate-700 text-slate-400 hover:text-white"
                    }`}
                  >
                    {v.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-cyan-100/90 block">
                Video Topic / Story Script (Malayalam or English)
              </label>
              <textarea
                rows={3}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder="e.g., Bright school promo showcasing green campus, kids playing basketball, karate & skating, smart classrooms, admissions open..."
                className="w-full rounded-lg bg-[#030914] border border-cyan-500/30 p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 leading-relaxed"
              />
            </div>

            <button
              onClick={() => handleGenerateStoryReel()}
              disabled={isGenerating}
              className="w-full py-3 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all shadow-[0_0_20px_rgba(0,240,255,0.25)] cursor-pointer"
            >
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4" />}
              <span>
                {isGenerating ? genStage || "Generating Photorealistic Cinema..." : "Generate Realistic Cinema Video"}
              </span>
            </button>

            {visualProgress && (
              <div className="rounded-lg bg-cyan-950/50 border border-cyan-400/35 px-3 py-2 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-cyan-200">
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300" />
                    <span>
                      Loading Scene Visuals ({visualProgress.loaded}/{visualProgress.total}...)
                    </span>
                  </span>
                  <span>
                    {Math.round((visualProgress.loaded / Math.max(1, visualProgress.total)) * 100)}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className="h-full bg-cyan-400 transition-all duration-300"
                    style={{
                      width: `${Math.round((visualProgress.loaded / Math.max(1, visualProgress.total)) * 100)}%`,
                    }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* Scene Breakdown showing STRICT separation between Spoken Narration vs Image Visual Prompt */}
          {reelData && (
            <div className="rounded-xl bg-[#061224]/85 border border-cyan-500/30 p-4 space-y-3">
              <h4 className="text-xs font-semibold text-cyan-200 uppercase tracking-wider flex items-center justify-between">
                <span>Cinema Timeline ({reelData.scenes.length} Scenes)</span>
                <span className="text-[10px] font-mono text-emerald-300">Narration ≠ Visual Prompt</span>
              </h4>
              <div className="space-y-2.5 max-h-80 overflow-auto pr-1">
                {reelData.scenes.map((s, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={async () => {
                      prevSceneIdxRef.current = currentSceneIdx;
                      transitionStartRef.current = performance.now();
                      sceneElapsedRef.current = 0;
                      sceneProgressRef.current = 0;
                      currentSceneIdxRef.current = idx;
                      setCurrentSceneIdx(idx);
                      if (isPlaying) {
                        stopActiveVoiceAndTimers();
                        const token = ++playbackTokenRef.current;
                        isPlayingRef.current = true;
                        void playChainedSceneAt(reelData, idx, token);
                      }
                    }}
                    className={`w-full text-left p-2.5 rounded-lg border text-xs flex items-start gap-3 transition-all cursor-pointer ${
                      currentSceneIdx === idx
                        ? "bg-cyan-500/15 border-cyan-400 text-white"
                        : "bg-slate-900/65 border-slate-700/70 text-slate-300 hover:border-cyan-500/40"
                    }`}
                  >
                    <div className="w-16 h-11 rounded overflow-hidden bg-slate-950 border border-cyan-500/30 shrink-0 flex items-center justify-center mt-0.5">
                      {s.imageUrl ? (
                        <img
                          src={s.imageUrl}
                          alt={s.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Loader2 className="w-4 h-4 animate-spin text-cyan-400/70" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="font-semibold text-white flex items-center justify-between gap-2">
                        <span className="truncate">
                          {s.sceneIndex}. {s.title}
                        </span>
                        <span className="text-[10px] font-mono text-cyan-300 shrink-0">
                          {(s.audioDurationSec || s.durationSec).toFixed(1)}s
                        </span>
                      </div>
                      <div className="text-[11px] text-emerald-200/95 flex items-start gap-1">
                        <Volume1 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
                        <span className="line-clamp-2">{s.narrationMl}</span>
                      </div>
                      <div className="text-[10px] text-cyan-300/70 flex items-start gap-1">
                        <Eye className="w-3 h-3 shrink-0 mt-0.5 text-cyan-400/75" />
                        <span className="truncate">Visual only: {s.visualPrompt}</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Photorealistic Ken Burns Canvas Player + 1080p/4K Exporter */}
        <div className="lg:col-span-7 flex flex-col items-center space-y-4">
          <div className="w-full rounded-2xl bg-[#061224]/85 border border-cyan-500/35 p-4 shadow-[0_0_32px_rgba(0,240,255,0.12)] flex flex-col items-center">
            <div
              className={`relative rounded-xl overflow-hidden border border-cyan-400/35 bg-black shadow-2xl ${
                activeAspect === "16:9" ? "w-full aspect-video" : "w-[310px] h-[551px]"
              }`}
            >
              <canvas
                ref={canvasRef}
                width={previewCanvasW}
                height={previewCanvasH}
                className="w-full h-full object-contain"
              />
              {visualProgress && (
                <div className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-slate-950/85 border border-cyan-400/45 text-[11px] font-mono text-cyan-200 flex items-center gap-1.5 backdrop-blur-sm">
                  <Loader2 className="w-3 h-3 animate-spin text-cyan-300" />
                  <span>
                    Loading Scene Visuals ({visualProgress.loaded}/{visualProgress.total}...)
                  </span>
                </div>
              )}
            </div>

            {/* Player Controls */}
            <div className="flex flex-wrap items-center justify-center gap-2.5 mt-4 w-full">
              <button
                onClick={handlePlayToggle}
                disabled={!reelData || isRecording || isGenerating}
                className="px-5 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 transition-all shadow-md cursor-pointer"
              >
                {isPlaying ? <Square className="w-4 h-4 fill-white" /> : <Play className="w-4 h-4 fill-white" />}
                <span>{isPlaying ? "Stop Cinema" : "Play Cinema"}</span>
              </button>

              <button
                onClick={handleRestart}
                disabled={!reelData || isRecording}
                className="p-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/30 text-cyan-200 transition-all cursor-pointer"
                title="Restart from Scene 1"
              >
                <RefreshCw className="w-4 h-4" />
              </button>

              <button
                onClick={handleRecordAndExport}
                disabled={!reelData || isRecording || isGenerating}
                className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 transition-all shadow-md cursor-pointer"
              >
                {isRecording ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>
                  {isRecording
                    ? `Recording ${exportResolution.toUpperCase()}...`
                    : `Record & Export ${exportResolution.toUpperCase()}`}
                </span>
              </button>
            </div>

            {recordedVideoUrl && (
              <div className="mt-4 w-full p-3 rounded-lg bg-emerald-500/12 border border-emerald-400/35 flex items-center justify-between gap-3 text-xs">
                <span className="text-emerald-200">
                  {exportResolution.toUpperCase()} Cinema Video + Buffered Malayalam Voice ready (.webm)
                </span>
                <a
                  href={recordedVideoUrl}
                  download={`malayalam-cinema-${exportResolution}.webm`}
                  className="px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
