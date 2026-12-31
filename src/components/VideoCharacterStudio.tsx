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
  Cpu,
  Landmark,
  Copy,
  Clock,
  Hash,
  TrendingUp,
  Check,
  Zap,
} from "lucide-react";
import { clearPendingActions, subscribeTabActions } from "../state/appActionBus";
import {
  ACTION_STYLE_PRESETS,
  ActionCameraTransform,
  ActionColorGrade,
  ActionReelMeta,
  ActionStyleId,
  computeActionCameraTransform,
  drawCinematicActionVfx,
} from "./video/cinematicActionConfig";
import {
  injectCinematicRealismLocal,
  loadSavedVisualDna,
  VisualDNA,
} from "./video/cinematicDirectorConfig";
import { CinematicDirectorPanel } from "./video/CinematicDirectorPanel";

type ReelMood = "horror" | "comedy" | "emotional";
type ViralGenreId = "suspense" | "motivation" | "horror" | "tech" | "history";
type ReelLanguage = "malayalam" | "english" | "bilingual";
type TtsVoice = "Kore" | "Puck" | "Charon" | "Zephyr";
type CameraMotion = "ORBITAL" | "WARP" | "RADAR" | "CINEMATIC_PAN" | "ZOOM_IN" | "PAN_LEFT";
type AspectFormat = "16:9" | "9:16";
type ExportResolution = "1080p" | "4k";
type StudioVisualMode = "photorealistic" | "motion_graphics";

interface MotionGraphicShape {
  type: "circle" | "ring" | "triangle" | "grid" | "wave" | "blob";
  x: number;
  y: number;
  size: number;
  color: string;
  delay: number;
}

interface MotionGraphicsSpec {
  headline: string;
  kicker: string;
  kineticWords: string[];
  palette: {
    background: string;
    primary: string;
    accent: string;
    text: string;
  };
  shapes: MotionGraphicShape[];
  illustrationSvg: string;
  spring: { stiffness: number; damping: number; mass: number };
  transition: "fade" | "slide" | "scale" | "wipe";
  kineticStyle: string;
  model?: string;
  usedFallback?: boolean;
}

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
  motionGraphics?: MotionGraphicsSpec;
  sfx?: string;
  actionEffect?: string;
  isHook?: boolean;
}

interface ViralPostingTip {
  day: string;
  time: string;
  timezone: string;
  why: string;
}

interface ViralMeta {
  hook: { text: string; textMl: string; textEn: string; durationSec: number; reason: string };
  loopEnding: { textMl: string; textEn: string; note: string };
  caption: string;
  captionMl: string;
  captionEn: string;
  hashtags: string[];
  captionWithHashtags: string;
  bestPostingTimes: ViralPostingTip[];
  bestPostingTimeTip: string;
  retentionTips: string[];
  bgmMood?: string;
  provider?: string;
  model?: string;
  usedFallback?: boolean;
  genreLabel?: string;
  genreLabelMl?: string;
}

interface StoryReelData {
  title: string;
  mood: ReelMood;
  aspectRatio: AspectFormat;
  scenes: StoryScene[];
  genre?: ViralGenreId;
  language?: ReelLanguage;
  viralMeta?: ViralMeta;
  actionConfig?: ActionReelMeta;
  directorDna?: VisualDNA;
}

const VIRAL_GENRE_CONFIG: Record<
  ViralGenreId,
  {
    label: string;
    mlLabel: string;
    icon: any;
    color: string;
    accentHex: string;
    mood: ReelMood;
    defaultPrompt: string;
  }
> = {
  suspense: {
    label: "Suspense / Mystery",
    mlLabel: "സസ്പെൻസ്",
    icon: Eye,
    color: "text-amber-300",
    accentHex: "#FFD166",
    mood: "horror",
    defaultPrompt: "A dramatic mystery unfolds on a rain-soaked Kochi highway at midnight",
  },
  motivation: {
    label: "Life Lessons / Motivation",
    mlLabel: "ജീവിതപാഠങ്ങൾ",
    icon: Sparkles,
    color: "text-yellow-300",
    accentHex: "#FFE566",
    mood: "emotional",
    defaultPrompt: "A powerful life lesson about starting again after failure",
  },
  horror: {
    label: "Horror / Paranormal",
    mlLabel: "ഹൊറർ",
    icon: Flame,
    color: "text-rose-400",
    accentHex: "#FF4D6D",
    mood: "horror",
    defaultPrompt: "A haunted ancestral bedroom where nobody is allowed to sleep after midnight",
  },
  tech: {
    label: "Tech / AI Facts",
    mlLabel: "ടെക് അറിവുകൾ",
    icon: Cpu,
    color: "text-cyan-300",
    accentHex: "#22D3EE",
    mood: "emotional",
    defaultPrompt: "How AI is changing everyday jobs faster than we expected",
  },
  history: {
    label: "Historical / Mythology",
    mlLabel: "ചരിത്രം",
    icon: Landmark,
    color: "text-orange-300",
    accentHex: "#F59E0B",
    mood: "emotional",
    defaultPrompt: "How ancient Kerala ports traded pepper with kings across the world",
  },
};

const FONT_ML = `"Viral Malayalam", "Viral Poppins", "Noto Sans Malayalam", "Arial Black", sans-serif`;
const FONT_EN = `"Viral Poppins", "Poppins", "Arial Black", sans-serif`;

function moodForViralGenre(genre: ViralGenreId): ReelMood {
  return VIRAL_GENRE_CONFIG[genre].mood;
}

function normalizeViralGenre(raw: unknown): ViralGenreId | null {
  const key = String(raw || "").toLowerCase().trim();
  if (key in VIRAL_GENRE_CONFIG) return key as ViralGenreId;
  if (key.includes("susp") || key.includes("myst")) return "suspense";
  if (key.includes("motiv") || key.includes("life")) return "motivation";
  if (key.includes("horr") || key.includes("paran")) return "horror";
  if (key.includes("tech") || key.includes("ai")) return "tech";
  if (key.includes("hist") || key.includes("myth")) return "history";
  return null;
}

function primaryNarrationForLanguage(scene: StoryScene, language: ReelLanguage | undefined): string {
  const lang = language || "bilingual";
  if (lang === "english") return scene.narrationEn || scene.narrationMl || "";
  return scene.narrationMl || scene.narrationEn || "";
}

function primarySubtitleForLanguage(scene: StoryScene, language: ReelLanguage | undefined): string {
  const lang = language || "bilingual";
  if (lang === "english") {
    return sanitizeClientSpokenNarration(scene.subtitleEn || scene.narrationEn || scene.subtitleMl || scene.narrationMl || "");
  }
  return sanitizeClientSpokenNarration(scene.subtitleMl || scene.narrationMl || scene.subtitleEn || scene.narrationEn || "");
}

function secondarySubtitleForLanguage(scene: StoryScene, language: ReelLanguage | undefined): string {
  if ((language || "bilingual") !== "bilingual") return "";
  return sanitizeClientSpokenNarration(scene.subtitleEn || scene.narrationEn || "");
}

function accentForReel(reel: StoryReelData | null): string {
  if (reel?.genre && VIRAL_GENRE_CONFIG[reel.genre]) return VIRAL_GENRE_CONFIG[reel.genre].accentHex;
  return MOOD_CONFIG[reel?.mood || "emotional"].accentHex;
}

/** Wraps text into at most `maxLines` lines inside `maxWidth`. */
function wrapCleanSubtitleLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  const words = clean.split(" ").filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
      if (lines.length === maxLines - 1) break;
    } else {
      current = test;
    }
  }
  const usedCount = lines.join(" ").split(" ").filter(Boolean).length;
  const tail = words.slice(usedCount).join(" ");
  if (tail) lines.push(tail);
  else if (current) lines.push(current);
  return lines.slice(0, maxLines);
}

/**
 * Draws ONE clean, high-contrast rounded subtitle pill at the bottom-center safe zone
 * (clear of mobile controls): Malayalam text on top, clean English translation below.
 * Zero overlapping word-pop shadows or duplicate faded text.
 */
function drawViralPopSubtitles(
  ctx: CanvasRenderingContext2D,
  params: {
    reel: StoryReelData;
    scene: StoryScene;
    w: number;
    h: number;
    sceneProgress: number;
    isPlaying: boolean;
  }
): void {
  const { reel, scene, w, h, sceneProgress, isPlaying } = params;
  const language = reel.language || "bilingual";
  const primaryText = primarySubtitleForLanguage(scene, language);
  const secondaryText = secondarySubtitleForLanguage(scene, language);
  if (!primaryText && !secondaryText) return;

  const portrait = h > w;
  const base = Math.min(w, h);
  const primarySize = Math.max(18, Math.round(base * (portrait ? 0.041 : 0.036)));
  const secondarySize = Math.max(13, Math.round(primarySize * 0.68));
  const accentHex = accentForReel(reel);
  const primaryFont = language === "english" ? FONT_EN : FONT_ML;
  const maxTextW = w * (portrait ? 0.80 : 0.72);
  const lineGap = Math.round(primarySize * 0.32);

  // Gentle fade-in/out synced strictly to the active scene
  const fadeAlpha = isPlaying
    ? sceneProgress < 0.08
      ? Math.max(0.2, sceneProgress / 0.08)
      : sceneProgress > 0.94
      ? Math.max(0.2, (1 - sceneProgress) / 0.06)
      : 1
    : 1;

  ctx.save();
  ctx.globalAlpha = fadeAlpha;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  ctx.font = `700 ${primarySize}px ${primaryFont}`;
  const primaryLines = primaryText ? wrapCleanSubtitleLines(ctx, primaryText, maxTextW, 2) : [];
  const primaryLineH = primarySize * 1.28;
  const maxPrimaryW = primaryLines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);

  const showSecondary = Boolean(secondaryText && secondaryText !== primaryText);
  ctx.font = `500 ${secondarySize}px ${FONT_EN}`;
  const secondaryLines = showSecondary
    ? wrapCleanSubtitleLines(ctx, secondaryText, maxTextW, 2)
    : [];
  const secondaryLineH = secondarySize * 1.3;
  const maxSecondaryW = secondaryLines.reduce((m, l) => Math.max(m, ctx.measureText(l).width), 0);

  const padX = Math.round(primarySize * 0.9);
  const padY = Math.round(primarySize * 0.56);
  const innerH =
    primaryLines.length * primaryLineH +
    secondaryLines.length * secondaryLineH +
    (primaryLines.length > 0 && secondaryLines.length > 0 ? lineGap : 0);
  const pillW = Math.min(w - 32, Math.max(maxPrimaryW, maxSecondaryW) + padX * 2);
  const pillH = innerH + padY * 2;
  const bottomSafe = h * (portrait ? 0.13 : 0.09);
  const pillX = w / 2 - pillW / 2;
  const pillY = h - bottomSafe - pillH;

  ctx.fillStyle = "rgba(7, 13, 25, 0.80)";
  ctx.strokeStyle = `${accentHex}70`;
  ctx.lineWidth = Math.max(1.25, base * 0.0022);
  ctx.beginPath();
  ctx.roundRect(pillX, pillY, pillW, pillH, Math.round(primarySize * 0.58));
  ctx.fill();
  ctx.stroke();

  let cursorY = pillY + padY;
  if (primaryLines.length > 0) {
    ctx.font = `700 ${primarySize}px ${primaryFont}`;
    ctx.fillStyle = "#ffffff";
    primaryLines.forEach((line) => {
      ctx.fillText(line, w / 2, cursorY + primaryLineH / 2, pillW - padX * 1.3);
      cursorY += primaryLineH;
    });
  }
  if (secondaryLines.length > 0) {
    if (primaryLines.length > 0) cursorY += lineGap;
    ctx.font = `500 ${secondarySize}px ${FONT_EN}`;
    ctx.fillStyle = "#e2e8f0";
    secondaryLines.forEach((line) => {
      ctx.fillText(line, w / 2, cursorY + secondaryLineH / 2, pillW - padX * 1.3);
      cursorY += secondaryLineH;
    });
  }
  ctx.restore();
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
  alpha: number,
  actionTransform?: ActionCameraTransform
) {
  if (!img.complete || img.naturalWidth === 0 || img.naturalHeight === 0) return;

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  // Subtle contrast & crispness boost when upscaling HD stills cleanly to 4K
  const is4kOutput = Math.max(canvasW, canvasH) >= 3840;
  ctx.filter = actionTransform
    ? "contrast(1.14) saturate(1.12) brightness(0.98)"
    : is4kOutput
    ? "contrast(1.08) saturate(1.09) brightness(1.01)"
    : "contrast(1.05) saturate(1.06)";
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const p = Math.max(0, Math.min(1, progress));
  // Smooth ease-in-out curve for organic cinema camera glide
  const ease = p * p * (3 - 2 * p);

  let zoom = 1.04 + ease * 0.09 + (actionTransform?.zoomBoost ?? 0);
  let panX = actionTransform?.shakeX ?? 0;
  let panY = actionTransform?.shakeY ?? 0;

  if (motion === "ZOOM_IN" || motion === "WARP") {
    zoom = 1.03 + ease * 0.13 + (actionTransform?.zoomBoost ?? 0);
    panY += -ease * canvasH * 0.015;
  } else if (motion === "CINEMATIC_PAN") {
    zoom = 1.12 + (actionTransform?.zoomBoost ?? 0);
    panX += (ease - 0.5) * -canvasW * 0.045;
    panY += (ease - 0.5) * -canvasH * 0.018;
  } else if (motion === "PAN_LEFT") {
    zoom = 1.12 + (actionTransform?.zoomBoost ?? 0);
    panX += (0.5 - ease) * canvasW * 0.05;
  } else if (motion === "ORBITAL" || motion === "RADAR") {
    zoom = 1.08 + Math.sin(ease * Math.PI) * 0.06 + (actionTransform?.zoomBoost ?? 0);
    panX += Math.sin(ease * Math.PI * 1.4) * canvasW * 0.02;
    panY += Math.cos(ease * Math.PI) * canvasH * 0.015;
  }

  // Ensure enough overscan when camera shakes or tilts
  if (actionTransform && Math.abs(actionTransform.shakeX) + Math.abs(actionTransform.shakeY) > 0.5) {
    zoom += 0.05;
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

  if (actionTransform && Math.abs(actionTransform.rotationRad) > 0.0005) {
    ctx.translate(canvasW / 2 + panX, canvasH / 2 + panY);
    ctx.rotate(actionTransform.rotationRad);
    ctx.drawImage(img, -drawW / 2, -drawH / 2, drawW, drawH);
  } else {
    const dx = (canvasW - drawW) / 2 + panX;
    const dy = (canvasH - drawH) / 2 + panY;
    ctx.drawImage(img, dx, dy, drawW, drawH);
  }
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
  vig.addColorStop(1, "rgba(2, 6, 23, 0.22)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, w, h);

  ctx.restore();
}

// --- Motion Graphics Canvas Engine (kinetic typography + animated vector shapes + spring transitions) ---
const motionSvgCache = new Map<string, HTMLImageElement>();

function motionSvgToDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function getLoadedMotionSvg(svg: string | undefined): HTMLImageElement | null {
  if (!svg || typeof Image === "undefined") return null;
  const key = motionSvgToDataUrl(svg);
  const existing = motionSvgCache.get(key);
  if (existing) return existing;
  const img = new Image();
  img.decoding = "async";
  img.src = key;
  motionSvgCache.set(key, img);
  return img;
}

function preloadMotionSvg(svg: string | undefined): Promise<void> {
  if (!svg || typeof Image === "undefined") return Promise.resolve();
  const key = motionSvgToDataUrl(svg);
  let img = motionSvgCache.get(key);
  if (!img) {
    img = new Image();
    img.src = key;
    motionSvgCache.set(key, img);
  }
  if (img.complete && img.naturalWidth > 0) return Promise.resolve();
  return new Promise((resolve) => {
    const timer = window.setTimeout(() => resolve(), 4000);
    img!.onload = () => {
      window.clearTimeout(timer);
      resolve();
    };
    img!.onerror = () => {
      window.clearTimeout(timer);
      resolve();
    };
  });
}

function hexToRgba(hex: string | undefined, alpha: number): string {
  const clean = (hex || "#22d3ee").replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.padEnd(6, "0").slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return `rgba(34, 211, 238, ${alpha})`;
  return `rgba(${(num >> 16) & 255}, ${(num >> 8) & 255}, ${num & 255}, ${alpha})`;
}

function springPopEase(t: number): number {
  const p = Math.max(0, Math.min(1, t));
  const c = 1.70158;
  return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2);
}

function drawMotionGraphicsFrame(
  ctx: CanvasRenderingContext2D,
  spec: MotionGraphicsSpec,
  w: number,
  h: number,
  progress: number,
  nowMs: number,
  alpha: number = 1
) {
  const p = Math.max(0, Math.min(1, progress));
  const t = nowMs / 1000;
  const pal = spec.palette || { background: "#041226", primary: "#22d3ee", accent: "#818cf8", text: "#f0f9ff" };
  const minDim = Math.min(w, h);
  const portrait = h > w;

  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));

  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, pal.background || "#041226");
  bg.addColorStop(0.55, hexToRgba(pal.primary, 0.2));
  bg.addColorStop(1, "#020617");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Animated vector shapes with staggered spring entrance
  (spec.shapes || []).slice(0, 10).forEach((shape, i) => {
    const delay = Math.max(0, Math.min(0.85, Number(shape.delay) || 0));
    const local = Math.max(0, Math.min(1, (p - delay * 0.35) / 0.28));
    if (local <= 0) return;
    const spr = springPopEase(local);
    const sx = (Number(shape.x) || 0.5) * w + Math.sin(t * 0.5 + i * 1.7) * w * 0.008;
    const sy = (Number(shape.y) || 0.5) * h + Math.cos(t * 0.4 + i * 1.3) * h * 0.008;
    const size = Math.max(8, (Number(shape.size) || 0.08) * minDim * (0.45 + 0.55 * spr));
    const color = shape.color || pal.primary;

    ctx.save();
    ctx.globalAlpha *= 0.85;
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = Math.max(2, minDim * 0.004);

    if (shape.type === "ring") {
      ctx.beginPath();
      ctx.arc(sx, sy, size, 0, Math.PI * 2);
      ctx.stroke();
    } else if (shape.type === "triangle") {
      ctx.beginPath();
      ctx.moveTo(sx, sy - size);
      ctx.lineTo(sx + size * 0.9, sy + size * 0.7);
      ctx.lineTo(sx - size * 0.9, sy + size * 0.7);
      ctx.closePath();
      ctx.globalAlpha *= 0.55;
      ctx.fill();
    } else if (shape.type === "grid") {
      for (let g = -2; g <= 2; g++) {
        ctx.beginPath();
        ctx.moveTo(sx + g * size * 0.42, sy - size);
        ctx.lineTo(sx + g * size * 0.42, sy + size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(sx - size, sy + g * size * 0.42);
        ctx.lineTo(sx + size, sy + g * size * 0.42);
        ctx.stroke();
      }
    } else if (shape.type === "wave") {
      ctx.beginPath();
      for (let k = 0; k <= 18; k++) {
        const px = sx - size + (k / 18) * size * 2;
        const py = sy + Math.sin(k * 0.8 + t * 2 + i) * size * 0.25;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (shape.type === "blob") {
      ctx.globalAlpha *= 0.35;
      ctx.beginPath();
      ctx.arc(sx, sy, size * 0.8, 0, Math.PI * 2);
      ctx.arc(sx + size * 0.5, sy + size * 0.2, size * 0.6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha *= 0.35;
      ctx.beginPath();
      ctx.arc(sx, sy, size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  });

  // Smooth scene entrance (spring/fade/slide/scale/wipe)
  const intro = Math.max(0, Math.min(1, p / 0.16));
  const introEase = 1 - Math.pow(1 - intro, 3);
  const trans = spec.transition || "fade";
  ctx.save();
  if (trans === "slide") ctx.translate((1 - introEase) * w * 0.1, 0);
  else if (trans === "scale") {
    const sc = 0.92 + 0.08 * introEase;
    ctx.translate(w / 2, h / 2);
    ctx.scale(sc, sc);
    ctx.translate(-w / 2, -h / 2);
  } else if (trans === "wipe") ctx.translate(-(1 - introEase) * w * 0.06, 0);
  ctx.globalAlpha *= introEase;

  // Custom vector illustration SVG
  const svgImg = getLoadedMotionSvg(spec.illustrationSvg);
  if (svgImg && svgImg.complete && svgImg.naturalWidth > 0) {
    const imgAspect = svgImg.naturalWidth / svgImg.naturalHeight;
    const canvasAspect = w / h;
    let dw = w;
    let dh = h;
    if (imgAspect > canvasAspect) {
      dh = h;
      dw = h * imgAspect;
    } else {
      dw = w;
      dh = w / imgAspect;
    }
    ctx.save();
    ctx.globalAlpha *= 0.92;
    ctx.drawImage(svgImg, (w - dw) / 2, (h - dh) / 2 + Math.sin(t * 0.5) * h * 0.01, dw, dh);
    ctx.restore();
  }

  // Readability scrim
  const scrim = ctx.createLinearGradient(0, 0, 0, h);
  scrim.addColorStop(0, hexToRgba(pal.background, 0.25));
  scrim.addColorStop(0.55, hexToRgba(pal.background, 0.05));
  scrim.addColorStop(1, hexToRgba("#020617", 0.78));
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  // Kinetic typography
  const pad = Math.round(w * 0.07);
  const kickerSize = Math.max(11, Math.round(minDim * 0.022));
  const headlineSize = Math.round(minDim * (portrait ? 0.092 : 0.08));

  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  if (spec.kicker) {
    ctx.font = `700 ${kickerSize}px monospace`;
    const label = spec.kicker.toUpperCase();
    const kw = ctx.measureText(label).width + kickerSize * 1.5;
    ctx.fillStyle = hexToRgba(pal.accent, 0.92);
    ctx.beginPath();
    ctx.roundRect(pad, pad, Math.min(kw, w - pad * 2), kickerSize * 2.1, kickerSize);
    ctx.fill();
    ctx.fillStyle = "#020617";
    ctx.fillText(label, pad + kickerSize * 0.75, pad + kickerSize * 1.42);
  }

  ctx.font = `800 ${headlineSize}px 'Noto Sans Malayalam', sans-serif`;
  const headlineLines = wrapCanvasText(ctx, spec.headline || "", w - pad * 2, 3);
  const headlineStartY = pad + kickerSize * 2.1 + Math.round(headlineSize * 1.05);
  const hLocal = Math.max(0, Math.min(1, (p - 0.02) / 0.18));
  const hEase = springPopEase(hLocal);
  ctx.save();
  ctx.translate(0, (1 - hEase) * headlineSize * 0.25);
  ctx.globalAlpha *= Math.max(0, Math.min(1, hEase));
  ctx.shadowColor = hexToRgba(pal.primary, 0.65);
  ctx.shadowBlur = headlineSize * 0.3;
  ctx.fillStyle = pal.text || "#f0f9ff";
  headlineLines.forEach((line, lineIdx) => {
    ctx.fillText(line, pad, headlineStartY + lineIdx * headlineSize * 1.08, w - pad * 2);
  });
  ctx.restore();

  const barY = headlineStartY + Math.max(1, headlineLines.length) * headlineSize * 1.08 + headlineSize * 0.18;
  ctx.fillStyle = pal.primary || "#22d3ee";
  ctx.fillRect(pad, barY, Math.max(36, (w - pad * 2) * 0.22 * Math.max(0, Math.min(1, hEase))), Math.max(4, minDim * 0.008));

  // Staggered kinetic word pills
  const wordSize = Math.max(12, Math.round(minDim * 0.032));
  ctx.font = `700 ${wordSize}px 'Noto Sans Malayalam', sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  let wx = pad;
  let wy = barY + Math.round(minDim * 0.095);
  (spec.kineticWords || []).slice(0, 5).forEach((word, idx) => {
    const text = String(word || "").trim();
    if (!text) return;
    const local = Math.max(0, Math.min(1, (p - 0.12 - idx * 0.05) / 0.16));
    const spr = springPopEase(local);
    if (spr <= 0.01) return;
    const tw = ctx.measureText(text).width + minDim * 0.03;
    if (wx + tw > w - pad && wx > pad) {
      wx = pad;
      wy += wordSize * 1.6;
    }
    const pillH = Math.round(wordSize * 1.6);
    ctx.save();
    ctx.globalAlpha *= Math.min(1, spr);
    ctx.translate(wx + tw / 2, wy);
    ctx.scale(0.75 + 0.25 * spr, 0.75 + 0.25 * spr);
    ctx.fillStyle = idx % 2 === 0 ? hexToRgba(pal.accent, 0.92) : hexToRgba(pal.primary, 0.92);
    ctx.beginPath();
    ctx.roundRect(-tw / 2, -pillH / 2, tw, pillH, pillH / 2);
    ctx.fill();
    ctx.fillStyle = "#020617";
    ctx.fillText(text, 0, 0);
    ctx.restore();
    wx += tw + minDim * 0.012;
  });

  ctx.restore();
  ctx.restore();
}

function renderMotionGraphicsStillDataUrl(
  spec: MotionGraphicsSpec,
  aspectRatio: AspectFormat,
  maxWidth = 1600
): string | undefined {
  if (typeof document === "undefined") return undefined;
  const aspect = aspectRatio === "9:16" ? 9 / 16 : 16 / 9;
  let width = maxWidth;
  let height = Math.round(width / aspect);
  if (height > maxWidth) {
    height = maxWidth;
    width = Math.round(height * aspect);
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return undefined;
  drawMotionGraphicsFrame(ctx, spec, width, height, 0.52, 1400, 1);
  return canvas.toDataURL("image/jpeg", 0.92);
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
    ctx.fillText("Select a viral genre & Generate Reel", w / 2, h / 2);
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
    if (prevScene.motionGraphics) {
      drawMotionGraphicsFrame(ctx, prevScene.motionGraphics, w, h, 1.0, nowMs, 1 - fadeAlpha);
    } else if (prevImg) {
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

  const actionCfg = reel.actionConfig;
  const actionTransform = actionCfg
    ? computeActionCameraTransform({
        progress: sceneProgress,
        tSec: nowMs / 1000,
        w,
        h,
        config: actionCfg,
        effect: currentScene.actionEffect,
      })
    : undefined;

  if (currentScene.motionGraphics) {
    drawMotionGraphicsFrame(ctx, currentScene.motionGraphics, w, h, sceneProgress, nowMs, fadeAlpha);
  } else {
    const curImg = getLoadedImage(currentScene);
    if (curImg && curImg.complete && curImg.naturalWidth > 0) {
      drawCinemaKenBurnsImage(
        ctx,
        curImg,
        w,
        h,
        sceneProgress,
        currentScene.cameraMotion || "ZOOM_IN",
        fadeAlpha,
        actionTransform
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
  }

  // Light leaks, bokeh & vignette
  drawCinemaAtmosphere(ctx, reel.mood, w, h, nowMs / 1000);

  // Blockbuster Movie Director VFX (Color grade LUT, rain streaks, embers, lens flare, impact flash, letterbox)
  if (actionCfg) {
    drawCinematicActionVfx(ctx, {
      w,
      h,
      tSec: nowMs / 1000,
      progress: sceneProgress,
      config: actionCfg,
      impactFlash: actionTransform?.impactFlash ?? 0,
    });
  }

  // Subtle feathered bottom gradient (keeps photorealistic imagery crisp and vibrant)
  const scrimTop = h * 0.74;
  const scrim = ctx.createLinearGradient(0, scrimTop, 0, h);
  scrim.addColorStop(0, "rgba(2, 6, 23, 0)");
  scrim.addColorStop(1, "rgba(2, 6, 23, 0.34)");
  ctx.fillStyle = scrim;
  ctx.fillRect(0, scrimTop, w, h - scrimTop);

  // Animated Instagram-style bold pop-up subtitles (active word highlight + drop shadow)
  drawViralPopSubtitles(ctx, {
    reel,
    scene: currentScene,
    w,
    h,
    sceneProgress,
    isPlaying,
  });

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
      ctx.fillStyle = accentForReel(reel);
      ctx.fillRect(sx, trackY, segW * fillRatio, trackH);
    }
  });
}

export const VideoCharacterStudio: React.FC = () => {
  const [selectedGenre, setSelectedGenre] = useState<ViralGenreId>("suspense");
  const [selectedLanguage, setSelectedLanguage] = useState<ReelLanguage>("bilingual");
  const [selectedVoice, setSelectedVoice] = useState<TtsVoice>("Kore");
  const [aspectFormat, setAspectFormat] = useState<AspectFormat>("9:16");
  const [exportResolution, setExportResolution] = useState<ExportResolution>("4k");
  const [visualMode, setVisualMode] = useState<StudioVisualMode>("photorealistic");
  const [studioMode, setStudioMode] = useState<"storytelling" | "action_director">("storytelling");
  const [actionStyleId, setActionStyleId] = useState<ActionStyleId>("mass_rain_fire");
  const [characterAnchor, setCharacterAnchor] = useState<string>(
    ACTION_STYLE_PRESETS.mass_rain_fire.defaultAnchor
  );
  const [actionGrade, setActionGrade] = useState<ActionColorGrade>("teal_orange");
  const [actionRain, setActionRain] = useState<boolean>(true);
  const [actionEmbers, setActionEmbers] = useState<boolean>(true);
  const [actionFlare, setActionFlare] = useState<boolean>(true);
  const [actionSpeedRamp, setActionSpeedRamp] = useState<boolean>(true);
  const [actionLetterbox, setActionLetterbox] = useState<boolean>(true);
  const [visualDna, setVisualDna] = useState<VisualDNA>(() => loadSavedVisualDna());
  const [customPrompt, setCustomPrompt] = useState("");
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [genStage, setGenStage] = useState<string>("");
  const [visualProgress, setVisualProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [reelData, setReelData] = useState<StoryReelData | null>(null);
  const [importedCgiClip, setImportedCgiClip] = useState<{
    url: string;
    mimeType: string;
    title: string;
    aspectRatio: AspectFormat;
    durationSec: number;
    prompt: string;
    ownedUrl: boolean;
  } | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentSceneIdx, setCurrentSceneIdx] = useState<number>(0);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [recordedVideoUrl, setRecordedVideoUrl] = useState<string | null>(null);
  const [isRenderingMp4, setIsRenderingMp4] = useState<boolean>(false);
  const [renderedMp4Url, setRenderedMp4Url] = useState<string | null>(null);
  const [renderedMp4FileName, setRenderedMp4FileName] = useState<string>("malayalam-cinema.mp4");
  const [notice, setNotice] = useState<string | null>(null);
  const [ttsStatusLabel, setTtsStatusLabel] = useState<string>("Neural Story Voice");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const speakerGainRef = useRef<GainNode | null>(null);
  const recordDestRef = useRef<MediaStreamAudioDestinationNode | null>(null);
  const exportKeepAliveStopRef = useRef<(() => void) | null>(null);
  const stopBgmRef = useRef<(() => void) | null>(null);
  const activeVoiceSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const bgmGainRef = useRef<GainNode | null>(null);
  const bgmBaseGainRef = useRef<number>(0.045);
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
    setTimeout(() => setNotice(null), 5000);
  }, []);

  const copyToClipboard = useCallback(
    async (text: string, field: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopiedField(field);
        window.setTimeout(() => setCopiedField((prev) => (prev === field ? null : prev)), 1800);
      } catch {
        showNotice("Copy failed — select the text and copy manually.");
      }
    },
    [showNotice]
  );

  // Load bundled bold caption fonts for the canvas preview + browser WebM export.
  useEffect(() => {
    if (typeof document === "undefined" || !("fonts" in document) || typeof FontFace === "undefined") return;
    let cancelled = false;
    const loadFonts = async () => {
      try {
        const faces = [
          new FontFace("Viral Poppins", "url(/fonts/Poppins-Black.ttf)", { weight: "900" }),
          new FontFace("Viral Malayalam", "url(/fonts/NotoSansMalayalam.ttf)", { weight: "400 900" }),
        ];
        const loaded = await Promise.all(faces.map((face) => face.load()));
        if (cancelled) return;
        loaded.forEach((face) => document.fonts.add(face));
      } catch {
        // Canvas falls back to system fonts if bundled fonts cannot be loaded.
      }
    };
    void loadFonts();
    return () => {
      cancelled = true;
    };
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
    async (primaryUrl?: string, fallbackUrl?: string, expectedAspect?: AspectFormat): Promise<string | undefined> => {
      const matchesExpectedAspect = (img: HTMLImageElement): boolean => {
        if (!expectedAspect || !img.naturalWidth || !img.naturalHeight) return true;
        const target = expectedAspect === "16:9" ? 16 / 9 : 9 / 16;
        const actual = img.naturalWidth / img.naturalHeight;
        return Math.abs(actual - target) / target <= 0.18;
      };
      const attemptLoad = (url: string, enforceAspect = false): Promise<boolean> =>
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
            if (img.naturalWidth > 0 && (!enforceAspect || matchesExpectedAspect(img))) {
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
          const ok = await attemptLoad(primaryUrl, Boolean(expectedAspect));
          if (ok) return primaryUrl;
          await new Promise((r) => setTimeout(r, 400));
        }
      }

      if (fallbackUrl) {
        await attemptLoad(fallbackUrl, false);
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
    try {
      const ctx = audioCtxRef.current;
      const gain = bgmGainRef.current;
      if (ctx && gain) gain.gain.setTargetAtTime(bgmBaseGainRef.current, ctx.currentTime, 0.08);
    } catch {}
  }, []);

  const stopBgm = useCallback(() => {
    if (stopBgmRef.current) {
      stopBgmRef.current();
      stopBgmRef.current = null;
    }
    bgmGainRef.current = null;
  }, []);

  // Smoothly ducks the ambient BGM under narration (sidechain-style) for preview + WebM export.
  const setBgmDucked = useCallback((ducked: boolean) => {
    const ctx = audioCtxRef.current;
    const gain = bgmGainRef.current;
    if (!ctx || !gain) return;
    try {
      const target = bgmBaseGainRef.current * (ducked ? 0.32 : 1);
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
    } catch {}
  }, []);

  // Lightweight WebAudio SFX (whoosh / impact / riser / heartbeat / glitch / chime) routed into
  // both speakers and the MediaRecorder destination so browser exports keep subtle SFX.
  const playSubtleSfx = useCallback(
    async (sfx?: string) => {
      const key = String(sfx || "").toLowerCase().trim();
      if (!key || key === "none") return;
      if (isMutedRef.current && !isRecordingRef.current) return;
      try {
        const ctx = await ensureAudioContext();
        const now = ctx.currentTime;
        const out = ctx.createGain();
        out.gain.value = 1;
        if (speakerGainRef.current) out.connect(speakerGainRef.current);
        else out.connect(ctx.destination);
        if (recordDestRef.current) out.connect(recordDestRef.current);

        if (key === "bass_drop") {
          const osc = ctx.createOscillator();
          const g = ctx.createGain();
          osc.type = "sawtooth";
          osc.frequency.setValueAtTime(118, now);
          osc.frequency.exponentialRampToValueAtTime(28, now + 0.95);
          const lp = ctx.createBiquadFilter();
          lp.type = "lowpass";
          lp.frequency.setValueAtTime(340, now);
          lp.frequency.exponentialRampToValueAtTime(75, now + 0.95);
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(0.24, now + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
          osc.connect(lp);
          lp.connect(g);
          g.connect(out);
          osc.start(now);
          osc.stop(now + 1.1);
          return;
        }

        if (key === "sword_impact") {
          // Metallic blade slash + ring
          const ring = ctx.createOscillator();
          const ringG = ctx.createGain();
          ring.type = "triangle";
          ring.frequency.setValueAtTime(1920, now);
          ring.frequency.exponentialRampToValueAtTime(640, now + 0.35);
          ringG.gain.setValueAtTime(0.0001, now);
          ringG.gain.exponentialRampToValueAtTime(0.11, now + 0.006);
          ringG.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
          ring.connect(ringG);
          ringG.connect(out);
          ring.start(now);
          ring.stop(now + 0.42);
        }

        if (key === "punch_impact") {
          const thud = ctx.createOscillator();
          const thudG = ctx.createGain();
          thud.type = "sine";
          thud.frequency.setValueAtTime(140, now);
          thud.frequency.exponentialRampToValueAtTime(36, now + 0.24);
          thudG.gain.setValueAtTime(0.0001, now);
          thudG.gain.exponentialRampToValueAtTime(0.26, now + 0.008);
          thudG.gain.exponentialRampToValueAtTime(0.0001, now + 0.28);
          thud.connect(thudG);
          thudG.connect(out);
          thud.start(now);
          thud.stop(now + 0.3);
        }

        if (key === "whoosh" || key === "thunder" || key === "glitch" || key === "fire_whoosh" || key === "sword_impact" || key === "punch_impact") {
          const dur =
            key === "thunder"
              ? 1.35
              : key === "fire_whoosh"
              ? 0.9
              : key === "punch_impact"
              ? 0.16
              : key === "sword_impact"
              ? 0.28
              : key === "glitch"
              ? 0.24
              : 0.55;
          const buffer = ctx.createBuffer(1, Math.max(1, Math.floor(ctx.sampleRate * dur)), ctx.sampleRate);
          const data = buffer.getChannelData(0);
          for (let i = 0; i < data.length; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 1.3);
          }
          const src = ctx.createBufferSource();
          src.buffer = buffer;
          const filter = ctx.createBiquadFilter();
          filter.type =
            key === "thunder"
              ? "lowpass"
              : key === "glitch" || key === "sword_impact"
              ? "highpass"
              : "bandpass";
          filter.frequency.value =
            key === "thunder"
              ? 240
              : key === "fire_whoosh"
              ? 480
              : key === "sword_impact"
              ? 2400
              : key === "glitch"
              ? 1600
              : 900;
          const g = ctx.createGain();
          const vol =
            key === "thunder"
              ? 0.2
              : key === "fire_whoosh"
              ? 0.14
              : key === "punch_impact"
              ? 0.12
              : key === "sword_impact"
              ? 0.12
              : key === "glitch"
              ? 0.055
              : 0.085;
          g.gain.setValueAtTime(0.0001, now);
          g.gain.exponentialRampToValueAtTime(vol, now + 0.03);
          g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
          src.connect(filter);
          filter.connect(g);
          g.connect(out);
          src.start(now);
          src.stop(now + dur + 0.02);
          return;
        }

        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const baseFreq =
          key === "impact" ? 70 : key === "riser" ? 180 : key === "heartbeat" ? 58 : key === "chime" ? 880 : 1320;
        const dur = key === "riser" ? 0.85 : key === "chime" ? 0.7 : key === "heartbeat" ? 0.6 : 0.45;
        const vol = key === "impact" ? 0.12 : key === "riser" ? 0.045 : key === "heartbeat" ? 0.09 : 0.04;
        osc.type = key === "riser" ? "sawtooth" : "sine";
        osc.frequency.setValueAtTime(baseFreq, now);
        if (key === "riser") osc.frequency.exponentialRampToValueAtTime(680, now + dur * 0.82);
        else if (key === "heartbeat") osc.frequency.exponentialRampToValueAtTime(42, now + 0.2);
        g.gain.setValueAtTime(0.0001, now);
        g.gain.exponentialRampToValueAtTime(vol, now + Math.min(0.1, dur * 0.3));
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(out);
        osc.start(now);
        osc.stop(now + dur + 0.02);
      } catch {
        // Subtle SFX must never interrupt playback.
      }
    },
    [ensureAudioContext]
  );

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
        bgmBaseGainRef.current = gain.gain.value || 0.045;
        bgmGainRef.current = gain;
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
          if (bgmGainRef.current === gain) bgmGainRef.current = null;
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
      const reelLanguage = reel.language || "bilingual";
      const updatedScenes = await Promise.all(
        reel.scenes.map(async (sc) => {
          const cleanNarration = sanitizeClientSpokenNarration(primaryNarrationForLanguage(sc, reelLanguage));
          let audioDataUrl = sc.audioDataUrl;
          if (!audioDataUrl && cleanNarration) {
            for (let attempt = 0; attempt < 2 && !audioDataUrl; attempt++) {
              try {
                const ttsRes = await fetch("/api/video/generate-malayalam-tts", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    text: cleanNarration,
                    language: reelLanguage === "english" ? "english" : "malayalam",
                    mood: reel.mood,
                    voice: selectedVoice,
                    gender: selectedVoice === "Charon" ? "male" : "female",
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
            ...(reelLanguage === "english"
              ? { narrationEn: cleanNarration || sc.narrationEn }
              : { narrationMl: cleanNarration || sc.narrationMl }),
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
      void playSubtleSfx(scene.sfx);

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

      const reelLanguage = reel.language || "bilingual";
      const cleanText = sanitizeClientSpokenNarration(primaryNarrationForLanguage(scene, reelLanguage));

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

            // Keep the opening hook close to 3s: speed up only the hook audio when the
            // neural voice runs long, so every spoken word still plays in full.
            const isHookScene = idx === 0 || Boolean(scene.isHook);
            if (isHookScene) {
              const hookTarget = Math.max(2.6, scene.durationSec || 3.2);
              const hookRate = Math.min(3, Math.max(1, audioBuf.duration / hookTarget));
              if (hookRate > 1.02) {
                try {
                  source.playbackRate.value = hookRate;
                } catch {}
              }
              sceneActiveDurationRef.current = Math.max(2.5, audioBuf.duration / Math.max(1, hookRate) + 0.22);
            } else {
              sceneActiveDurationRef.current = Math.max(2.5, audioBuf.duration + 0.26);
            }
            setTtsStatusLabel(
              reelLanguage === "english" ? "Buffered English Neural Audio" : "Buffered Malayalam Neural Audio"
            );

            source.onended = () => {
              if (activeVoiceSourceRef.current === source) {
                activeVoiceSourceRef.current = null;
              }
              setBgmDucked(false);
              try {
                voiceGain.disconnect();
              } catch {}
              advanceAfterPause();
            };

            activeVoiceSourceRef.current = source;
            setBgmDucked(true);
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
        const isEnglish = reelLanguage === "english";
        const preferredVoice = isEnglish
          ? voices.find((v) => v.lang.toLowerCase().includes("en-in") && v.name.toLowerCase().includes("google")) ||
            voices.find((v) => v.lang.toLowerCase().startsWith("en-in")) ||
            voices.find((v) => v.lang.toLowerCase().startsWith("en"))
          : voices.find((v) => v.lang.toLowerCase().includes("ml-in") && v.name.toLowerCase().includes("google")) ||
            voices.find((v) => v.lang.toLowerCase().startsWith("ml")) ||
            voices.find((v) => v.lang.toLowerCase().includes("en-in"));

        sceneActiveDurationRef.current = Math.max(scene.durationSec || 5.5, segments.length * 2.8);
        setTtsStatusLabel(isEnglish ? "Multi-Segment English Voice" : "Multi-Segment Malayalam Voice");

        let segIdx = 0;
        const speakNextSeg = () => {
          if (token !== playbackTokenRef.current || !isPlayingRef.current) return;
          if (segIdx >= segments.length) {
            setBgmDucked(false);
            advanceAfterPause();
            return;
          }
          const utter = new SpeechSynthesisUtterance(segments[segIdx++]);
          utter.lang = isEnglish ? "en-IN" : "ml-IN";
          if (preferredVoice) utter.voice = preferredVoice;
          utter.rate = reel.mood === "horror" ? 0.86 : reel.mood === "comedy" ? 0.98 : 0.92;
          utter.onend = () => {
            if (token !== playbackTokenRef.current || !isPlayingRef.current) return;
            speechQueueTimerRef.current = window.setTimeout(speakNextSeg, 140);
          };
          utter.onerror = () => {
            setBgmDucked(false);
            advanceAfterPause();
          };
          setBgmDucked(true);
          synth.speak(utter);
        };

        try {
          synth.cancel();
        } catch {}
        speakNextSeg();
        return;
      }

      // 3. Muted silent or offline recording timing path (BGM still flows into recordDestRef during recording)
      setBgmDucked(false);
      const fallbackDur = Math.max(4.5, scene.durationSec || 5.5);
      sceneActiveDurationRef.current = fallbackDur;
      interSceneTimerRef.current = window.setTimeout(advanceAfterPause, fallbackDur * 1000);
    },
    [decodePaddedAudioUrl, ensureAudioContext, stopActiveVoiceAndTimers, stopBgm, setBgmDucked, playSubtleSfx]
  );

  // Pre-hydrate all scene visual images before Playback or 4K Export so zero scenes stay blank
  const ensureAllSceneVisualsReady = useCallback(
    async (reel: StoryReelData): Promise<StoryReelData> => {
      const total = reel.scenes.length;
      const missingIndices = reel.scenes
        .map((sc, idx) => ({ sc, idx }))
        .filter(({ sc }) => {
          if (sc.motionGraphics) return false;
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
                  genre: reel.genre,
                  sceneTitle: sc.title,
                  visualPrompt: sc.visualPrompt,
                  seed: 4100 + idx * 71,
                }),
              });
              const item = await res.json();
              if (item?.success) {
                // Quota/placeholder responses never become scene visuals: use generated vector art.
                imageUrl = item.usedFallback ? item.fallbackSvgDataUrl : item.imageUrl;
                pollinationsUrl = item.pollinationsUrl;
                fallbackSvgDataUrl = item.fallbackSvgDataUrl;
                artModel = item.usedFallback ? "generated-vector-art" : item.model;
              }
            } catch {}
          }

          const readyUrl = await loadImageWithRetry(imageUrl, fallbackSvgDataUrl, reel.aspectRatio);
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
      title: "സന്തോഷത്തിന്റെ വിദ്യാലയം (4K Reel Showcase)",
      mood: "emotional",
      aspectRatio: "16:9",
      language: "bilingual",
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

          // Skip the Pollinations URL when the server reports quota/placeholder fallback.
          const mountPrimary = item.usedFallback ? undefined : item.imageUrl;
          const readyUrl = await loadImageWithRetry(mountPrimary, item.fallbackSvgDataUrl, "16:9");
          if (mountGenId !== generationIdRef.current) return;

          loadedVisualCount += 1;
          setVisualProgress({ loaded: Math.min(loadedVisualCount, totalStarter), total: totalStarter });

          setReelData((prev) => {
            if (!prev || mountGenId !== generationIdRef.current) return prev;
            const nextScenes = prev.scenes.map((cur, i) =>
              i === idx
                ? {
                    ...cur,
                    imageUrl: readyUrl || item.fallbackSvgDataUrl,
                    pollinationsUrl: item.pollinationsUrl,
                    fallbackSvgDataUrl: item.fallbackSvgDataUrl,
                    artModel: item.usedFallback ? "generated-vector-art" : item.model,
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
      fetch("/api/video/generate-malayalam-tts", {
        method: "POST",
        signal: mountController.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: sc.narrationMl,
          mood: "emotional",
          voice: "Kore",
          gender: "female",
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
      setRenderedMp4Url(null);
      setIsRenderingMp4(false);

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

  // Viral Reels Pipeline: Purge old -> aiProviderManager hook/script/captions -> HD visuals / Motion Graphics -> synced narration
  const handleGenerateStoryReel = useCallback(
    async (
      overrideGenre?: ViralGenreId,
      overridePrompt?: string,
      autoPlay: boolean = false,
      overrideOptions?: {
        language?: ReelLanguage;
        aspectFormat?: AspectFormat;
        planData?: any;
        productImages?: string[];
      }
    ) => {
      const activeGenre = overrideGenre || selectedGenre;
      const genreConf = VIRAL_GENRE_CONFIG[activeGenre];
      const activeMood = moodForViralGenre(activeGenre);
      const activeLanguage = overrideOptions?.language || selectedLanguage;
      const activePrompt = overridePrompt !== undefined ? overridePrompt : customPrompt;
      const activeFormat = overrideOptions?.aspectFormat || aspectFormat;
      const productImages = (overrideOptions?.productImages || []).filter(
        (img) => typeof img === "string" && img.length > 0
      );

      // Step 0: Purge any previous scenes, audio/video playback, caches, and SQLite project queue
      await purgePreviousProject({ keepPrompt: true, silent: true });

      const runGenId = ++generationIdRef.current;
      const runController = new AbortController();
      activeAbortControllerRef.current = runController;

      const isActionMode = studioMode === "action_director" && !overrideOptions?.planData;
      const actionPreset = ACTION_STYLE_PRESETS[actionStyleId];

      setIsGenerating(true);
      setGenStage(
        isActionMode
          ? `Step 1/4: Action Director crafting 5-scene ${actionPreset.label} storyboard & SFX cues...`
          : `Step 1/4: aiProviderManager crafting 3-second ${genreConf.label} hook, story, captions & hashtags...`
      );

      try {
        const promptText =
          activePrompt.trim() ||
          (isActionMode ? actionPreset.defaultPrompt : genreConf.defaultPrompt);

        let data: any;
        if (overrideOptions?.planData && Array.isArray(overrideOptions.planData.scenes) && overrideOptions.planData.scenes.length > 0) {
          // Product reel script arrives pre-built from the Meesho Studio pipeline.
          data = { ...overrideOptions.planData, success: true };
        } else if (isActionMode) {
          const res = await fetch("/api/video/action-plan", {
            method: "POST",
            signal: runController.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompt: promptText,
              styleId: actionStyleId,
              characterAnchor: characterAnchor.trim() || actionPreset.defaultAnchor,
              language: activeLanguage,
              aspectRatio: activeFormat,
            }),
          });
          data = await res.json();
          if (runGenId !== generationIdRef.current) return;
          if (!res.ok || !data.success || !Array.isArray(data.scenes) || data.scenes.length === 0) {
            throw new Error(data.error || "Action storyboard planning failed.");
          }
        } else {
          const res = await fetch("/api/video/viral-plan", {
            method: "POST",
            signal: runController.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              prompt: promptText,
              genre: activeGenre,
              language: activeLanguage,
              targetDurationSec: 26,
              aspectRatio: activeFormat,
              fps: 30,
              clearPrevious: true,
            }),
          });
          data = await res.json();
          if (runGenId !== generationIdRef.current) return;
          if (!res.ok || !data.success || !Array.isArray(data.scenes) || data.scenes.length === 0) {
            throw new Error(data.error || "Viral story planning failed.");
          }
        }
        if (runGenId !== generationIdRef.current) return;

        const allowedMotions = ["ORBITAL", "WARP", "RADAR", "CINEMATIC_PAN", "ZOOM_IN", "PAN_LEFT"];
        const projectTitle =
          data.title ||
          data.titleMl ||
          (isActionMode ? actionPreset.label : `${genreConf.label} Viral Reel`);
        let builtScenes: StoryScene[] = data.scenes.map((s: any, idx: number) => {
          const title = s.title || `Scene ${idx + 1}`;
          const narrationMl = sanitizeClientSpokenNarration(s.narrationMl || s.narration || s.narrationEn || "");
          const narrationEn = sanitizeClientSpokenNarration(s.narrationEn || s.narration || s.narrationMl || "");
          const rawVisualPrompt = (s.visualPrompt || `${title}, cinematic photograph`).trim();
          const visualPrompt = visualDna.enabled
            ? injectCinematicRealismLocal(rawVisualPrompt, visualDna).prompt
            : rawVisualPrompt;
          const subMl = sanitizeClientSpokenNarration(s.subtitleMl || narrationMl || title);
          const subEn = sanitizeClientSpokenNarration(s.subtitleEn || narrationEn || "");
          return {
            sceneIndex: idx + 1,
            title,
            durationSec: Math.max(2.6, Number(s.durationSec) || 5),
            narrationMl: narrationMl || narrationEn || "കഥ തുടരുന്നു...",
            narrationEn: narrationEn || narrationMl,
            subtitleMl: subMl || narrationMl,
            subtitleEn: subEn || narrationEn || narrationMl,
            visualPrompt,
            cameraMotion: allowedMotions.includes(String(s.cameraMotion))
              ? (s.cameraMotion as CameraMotion)
              : "ZOOM_IN",
            sfx: typeof s.sfx === "string" && s.sfx ? s.sfx : "none",
            actionEffect: typeof s.actionEffect === "string" ? s.actionEffect : undefined,
            isHook: idx === 0 || Boolean(s.isHook),
          };
        });

        const viralMeta: ViralMeta = {
          hook: {
            text: data.hook?.text || data.hook?.textMl || data.hook?.textEn || "",
            textMl: data.hook?.textMl || "",
            textEn: data.hook?.textEn || "",
            durationSec: Number(data.hook?.durationSec) || 3,
            reason: data.hook?.reason || "",
          },
          loopEnding: {
            textMl: data.loopEnding?.textMl || "",
            textEn: data.loopEnding?.textEn || "",
            note: data.loopEnding?.note || "",
          },
          caption: data.caption || "",
          captionMl: data.captionMl || "",
          captionEn: data.captionEn || "",
          hashtags: Array.isArray(data.hashtags) ? data.hashtags.filter((h: any) => typeof h === "string") : [],
          captionWithHashtags:
            data.captionWithHashtags ||
            `${data.caption || ""}\n\n${(Array.isArray(data.hashtags) ? data.hashtags.join(" ") : "")}`.trim(),
          bestPostingTimes: Array.isArray(data.bestPostingTimes) ? data.bestPostingTimes : [],
          bestPostingTimeTip: data.bestPostingTimeTip || "",
          retentionTips: Array.isArray(data.retentionTips) ? data.retentionTips : [],
          bgmMood: data.bgmMood,
          provider: data.provider,
          model: data.model,
          usedFallback: Boolean(data.usedFallback),
          genreLabel: data.genreLabel || genreConf.label,
          genreLabelMl: data.genreLabelMl || genreConf.mlLabel,
        };

        const totalScenes = builtScenes.length;
        let visualLoadedCount = 0;
        let photorealSuccessCount = 0;
        let motionGraphicsCount = 0;
        let geminiTtsSuccessCount = 0;
        let edgeTtsSuccessCount = 0;

        setVisualProgress({ loaded: 0, total: totalScenes });
        setGenStage(`Loading Scene Visuals (0/${totalScenes})...`);

        // Set initial planned scenes immediately so user sees timeline while visuals populate progressively
        setReelData({
          title: projectTitle,
          mood: activeMood,
          aspectRatio: activeFormat,
          genre: activeGenre,
          language: activeLanguage,
          viralMeta,
          scenes: builtScenes,
        });

        // Fetch scene visuals: uploaded product photos, LLM motion graphics OR HD Pollinations photos
        const visualPromises = builtScenes.map(async (sc, idx) => {
          if (productImages.length > 0) {
            const productImage = productImages[idx % productImages.length];
            await loadImageWithRetry(productImage, undefined);
            if (runGenId !== generationIdRef.current) return null;
            visualLoadedCount += 1;
            setVisualProgress({ loaded: visualLoadedCount, total: totalScenes });
            setGenStage(`Loading product visuals (${visualLoadedCount}/${totalScenes})...`);
            return {
              motionGraphics: undefined,
              imageUrl: productImage,
              fallbackSvgDataUrl: productImage,
              artModel: "uploaded-product-image",
            };
          }
          if (visualMode === "motion_graphics") {
            let spec: MotionGraphicsSpec | null = null;
            let model = "motion-graphics-canvas";
            try {
              const r = await fetch("/api/video/scenes/motion-graphics", {
                method: "POST",
                signal: runController.signal,
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  mood: activeMood,
                  aspectRatio: activeFormat,
                  genre: activeGenre,
                  sceneTitle: sc.title,
                  visualPrompt: sc.visualPrompt,
                  narrationMl: activeLanguage === "english" ? sc.narrationEn : sc.narrationMl,
                  sceneIndex: idx + 1,
                }),
              });
              const item = await r.json();
              if (item?.success) {
                spec = (item.spec || item) as MotionGraphicsSpec;
                model = spec?.model || item.model || "motion-graphics";
              }
            } catch {}

            if (runGenId !== generationIdRef.current) return null;

            if (spec) {
              await preloadMotionSvg(spec.illustrationSvg);
              if (runGenId !== generationIdRef.current) return null;
              const still = renderMotionGraphicsStillDataUrl(spec, activeFormat, 1280);
              if (still) await loadImageWithRetry(still);
              if (runGenId !== generationIdRef.current) return null;
              motionGraphicsCount += 1;
              visualLoadedCount += 1;
              setVisualProgress({ loaded: visualLoadedCount, total: totalScenes });
              setGenStage(`Designing Motion Graphics (${visualLoadedCount}/${totalScenes})...`);
              return {
                motionGraphics: spec,
                imageUrl: still,
                fallbackSvgDataUrl: still,
                artModel: model,
              };
            }
          }

          let photoItem: any = null;
          try {
            const r = await fetch("/api/video/scenes/photoreal", {
              method: "POST",
              signal: runController.signal,
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                mood: activeMood,
                aspectRatio: activeFormat,
                genre: activeGenre,
                sceneTitle: sc.title,
                visualPrompt: sc.visualPrompt,
                seed: 5200 + idx * 149,
              }),
            });
            photoItem = await r.json();
          } catch {}

          if (runGenId !== generationIdRef.current) return null;

          // On Pollinations quota/placeholder, skip its URL completely and show generated vector art.
          const primaryUrl = photoItem?.usedFallback ? undefined : photoItem?.imageUrl;
          const readyUrl = await loadImageWithRetry(
            primaryUrl,
            photoItem?.fallbackSvgDataUrl,
            activeFormat
          );
          if (runGenId !== generationIdRef.current) return null;

          if (photoItem?.success && !photoItem.usedFallback) {
            photorealSuccessCount += 1;
          }

          visualLoadedCount += 1;
          setVisualProgress({ loaded: visualLoadedCount, total: totalScenes });
          setGenStage(`Loading Scene Visuals (${visualLoadedCount}/${totalScenes})...`);

          return {
            motionGraphics: undefined as MotionGraphicsSpec | undefined,
            imageUrl: readyUrl || photoItem?.fallbackSvgDataUrl,
            pollinationsUrl: photoItem?.pollinationsUrl,
            fallbackSvgDataUrl: photoItem?.fallbackSvgDataUrl,
            artModel: photoItem?.usedFallback
              ? "generated-vector-art"
              : photoItem?.model || "pollinations-flux-hd",
          };
        });

        const ttsPromises = builtScenes.map((sc) =>
          fetch("/api/video/generate-malayalam-tts", {
            method: "POST",
            signal: runController.signal,
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              text: primaryNarrationForLanguage(sc, activeLanguage),
              language: activeLanguage === "english" ? "english" : "malayalam",
              mood: activeMood,
              voice: selectedVoice,
              gender: selectedVoice === "Charon" ? "male" : "female",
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
        setGenStage("Finalizing synced narration, animated subtitles & 4K canvas assets...");

        builtScenes = await Promise.all(
          builtScenes.map(async (sc, idx) => {
            const vis = visualResults[idx];
            const ttsItem = ttsResults[idx];
            let audioDataUrl: string | undefined;
            let audioDurationSec: number | undefined;
            if (ttsItem?.success && ttsItem.audioDataUrl) {
              audioDataUrl = ttsItem.audioDataUrl;
              if (ttsItem.engine === "edge-tts") edgeTtsSuccessCount++;
              else geminiTtsSuccessCount++;
              const decoded = await decodePaddedAudioUrl(audioDataUrl);
              if (decoded?.duration) {
                audioDurationSec = decoded.duration;
              }
            }
            const primaryNarration = primaryNarrationForLanguage(sc, activeLanguage);

            return {
              ...sc,
              motionGraphics: vis?.motionGraphics,
              imageUrl: vis?.imageUrl,
              pollinationsUrl: vis?.pollinationsUrl,
              fallbackSvgDataUrl: vis?.fallbackSvgDataUrl,
              artModel: vis?.artModel || (visualMode === "motion_graphics" ? "motion-graphics" : "pollinations-flux-hd"),
              audioDataUrl,
              audioDurationSec,
              speechSegments: Array.isArray(ttsItem?.segments)
                ? ttsItem.segments
                : splitClientMalayalamSegments(primaryNarration),
              durationSec: (() => {
                if (!audioDurationSec) return sc.durationSec;
                const isHookScene = idx === 0 || Boolean(sc.isHook);
                if (isHookScene) {
                  // Keep the exported hook near 3s. Longer neural narration is sped up
                  // in preview and in the MP4 renderer, never trimmed mid-sentence.
                  const rawDur = Math.max(1.0, audioDurationSec - 0.7);
                  if (rawDur <= 3.0) return 3.0;
                  if (rawDur <= 3.5) return Math.round(rawDur * 10) / 10;
                  return 3.2;
                }
                return Math.max(sc.durationSec, Math.round((audioDurationSec - 0.55) * 10) / 10);
              })(),
            };
          })
        );

        if (runGenId !== generationIdRef.current) return;

        // Keep total reel under the 60s MP4 renderer cap so the loop ending is never trimmed.
        const totalBuiltDuration = builtScenes.reduce((sum, s) => sum + s.durationSec, 0);
        if (totalBuiltDuration > 59) {
          const excess = totalBuiltDuration - 59;
          const bodyScenes = builtScenes.filter((s) => !s.isHook);
          const bodySum = bodyScenes.reduce((sum, s) => sum + s.durationSec, 0) || 1;
          bodyScenes.forEach((s) => {
            const minDur = Math.max(2.6, (s.audioDurationSec || 0) - 0.55);
            s.durationSec = Math.max(minDur, Math.round((s.durationSec - excess * (s.durationSec / bodySum)) * 10) / 10);
          });
        }

        setVisualProgress(null);
        const languageLabel = activeLanguage === "english" ? "English" : "Malayalam";
        setTtsStatusLabel(
          edgeTtsSuccessCount > 0
            ? `Edge Neural ${languageLabel} (${edgeTtsSuccessCount}/${builtScenes.length})`
            : geminiTtsSuccessCount > 0
            ? `Neural ${languageLabel} Audio (${geminiTtsSuccessCount}/${builtScenes.length})`
            : `Multi-Segment ${languageLabel} Voice`
        );

        const generatedReel: StoryReelData = {
          title: projectTitle,
          mood: isActionMode ? "horror" : activeMood,
          aspectRatio: activeFormat,
          genre: activeGenre,
          language: activeLanguage,
          viralMeta,
          scenes: builtScenes,
          directorDna: visualDna,
          ...(isActionMode
            ? {
                actionConfig: {
                  styleId: actionStyleId,
                  grade: actionGrade,
                  characterAnchor: characterAnchor.trim() || actionPreset.defaultAnchor,
                  rain: actionRain,
                  embers: actionEmbers,
                  flare: actionFlare,
                  letterbox: actionLetterbox,
                  shakeIntensity: actionPreset.shakeIntensity,
                  speedRamp: actionSpeedRamp,
                },
              }
            : {}),
        };
        reelDataRef.current = generatedReel;
        setReelData(generatedReel);

        const vectorArtCount = Math.max(0, totalScenes - motionGraphicsCount - photorealSuccessCount);
        const visualSummary =
          productImages.length > 0
            ? `${productImages.length} product photo${productImages.length > 1 ? "s" : ""}`
            : visualMode === "motion_graphics"
            ? `${motionGraphicsCount} motion graphics scenes`
            : photorealSuccessCount > 0
            ? `${photorealSuccessCount} HD photos${vectorArtCount ? ` + ${vectorArtCount} generated art` : ""}`
            : `${vectorArtCount} generated vector art scenes`;
        const plannerLabel = viralMeta.usedFallback
          ? "built-in viral hook engine"
          : `${viralMeta.provider || "aiProviderManager"} · ${viralMeta.model || "viral script"}`;
        showNotice(
          `Viral reel ready! 3-sec hook + loop ending (${plannerLabel}) · ${totalScenes}/${totalScenes} ${visualSummary} · ${edgeTtsSuccessCount + geminiTtsSuccessCount}/${builtScenes.length} ${languageLabel} voice tracks · animated pop-up subtitles + ducked BGM & subtle SFX armed.`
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
      selectedGenre,
      selectedLanguage,
      customPrompt,
      aspectFormat,
      selectedVoice,
      visualMode,
      studioMode,
      actionStyleId,
      characterAnchor,
      actionGrade,
      actionRain,
      actionEmbers,
      actionFlare,
      actionSpeedRamp,
      actionLetterbox,
      visualDna,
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
          `Exported true ${exportResolution.toUpperCase()} (${targetW}×${targetH}) Viral Reel with animated pop-up subtitles, narration, ducked BGM & subtle SFX!`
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

  // Server-side ffmpeg viral MP4 render (Ken Burns + crossfades + burned pop-up subtitles + ducked BGM + SFX)
  const handleRenderServerMp4 = async () => {
    const activeReel = reelDataRef.current;
    if (!activeReel || isRenderingMp4 || isRecording) return;

    setIsRenderingMp4(true);
    setRenderedMp4Url(null);
    showNotice(
      `Rendering ${exportResolution.toUpperCase()} viral MP4 with ffmpeg — Ken Burns, burned pop-up subtitles, ducked BGM, subtle SFX & narration...`
    );

    try {
      const visuallyReady = await ensureAllSceneVisualsReady(activeReel);
      const hydrated = await ensureAllSceneAudioReady(visuallyReady);
      const exportAspect = hydrated.aspectRatio;
      const exportLanguage = hydrated.language || "bilingual";
      const exportAccent = accentForReel(hydrated);

      const scenesPayload = hydrated.scenes.map((sc) => {
        let imageDataUrl: string | undefined;
        let imageUrl: string | undefined;
        if (sc.motionGraphics) {
          imageDataUrl = renderMotionGraphicsStillDataUrl(sc.motionGraphics, exportAspect, 1600);
        } else if (sc.imageUrl && sc.imageUrl.startsWith("data:")) {
          imageDataUrl = sc.imageUrl;
        } else if (sc.imageUrl && /^https?:\/\//i.test(sc.imageUrl)) {
          imageUrl = sc.imageUrl;
        } else if (sc.fallbackSvgDataUrl) {
          imageDataUrl = sc.fallbackSvgDataUrl;
        } else if (sc.imageUrl) {
          imageUrl = sc.imageUrl;
        }

        const durationSec = Math.max(1.5, Number(sc.durationSec) || 5);
        return {
          title: sc.title,
          narrationMl: sc.narrationMl,
          narrationEn: sc.narrationEn,
          subtitle: primarySubtitleForLanguage(sc, exportLanguage),
          subtitleMl: sc.subtitleMl,
          subtitleEn: sc.subtitleEn,
          durationSec: Math.round(durationSec * 10) / 10,
          imageDataUrl,
          imageUrl,
          audioDataUrl: sc.audioDataUrl,
          cameraMotion: sc.cameraMotion,
          sfx: sc.sfx || "none",
          isHook: Boolean(sc.isHook),
        };
      });

      const res = await fetch("/api/video/render-4k-mp4", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: hydrated.title,
          resolution: exportResolution,
          aspectRatio: exportAspect,
          fps: 30,
          mode: visualMode,
          scenes: scenesPayload,
          voiceGender: selectedVoice === "Charon" ? "male" : "female",
          voice: selectedVoice,
          mood: hydrated.mood,
          language: exportLanguage,
          viralGenre: hydrated.genre,
          accentHex: exportAccent,
          subtitlesEnabled: true,
          sfxEnabled: true,
          bgmVolume: 0.25,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        throw new Error(data?.error || `Studio MP4 render failed (${res.status})`);
      }
      setRenderedMp4Url(data.url);
      setRenderedMp4FileName(data.fileName || `viral-reel-${exportResolution}.mp4`);
      try {
        const latestReel = {
          fileName: data.fileName,
          url: data.url,
          width: data.width,
          height: data.height,
          durationSec: data.durationSec,
          aspectRatio: exportAspect,
          title: hydrated.title,
          renderedAt: Date.now(),
        };
        localStorage.setItem("empire_latest_reel_mp4", JSON.stringify(latestReel));
        window.dispatchEvent(new CustomEvent("empire:reel-rendered", { detail: latestReel }));
      } catch {}
      showNotice(
        `Viral ${String(data.resolution || exportResolution).toUpperCase()} MP4 ready (${data.width}×${data.height}, ${data.durationSec}s) — burned pop-up subtitles${data.hasSubtitles === false ? " (font fallback)" : ""}, ducked BGM & subtle SFX.`
      );
    } catch (err: any) {
      showNotice(`${err?.message || "Server MP4 render failed"} — switching to browser Canvas export fallback.`);
      setIsRenderingMp4(false);
      await handleRecordAndExport();
      return;
    } finally {
      setIsRenderingMp4(false);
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
        setImportedCgiClip((prev) => {
          if (prev?.ownedUrl) URL.revokeObjectURL(prev.url);
          return null;
        });
        await purgeProjectRef.current({ keepPrompt: false, silent: false });
        return;
      }
      if (act === "import_cgi_video") {
        const incomingBlob = params.blob instanceof Blob ? params.blob : null;
        const incomingUrl =
          incomingBlob
            ? URL.createObjectURL(incomingBlob)
            : typeof params.blobUrl === "string"
            ? params.blobUrl
            : "";
        if (!incomingUrl) return;
        const incomingAspect: AspectFormat =
          params.aspectRatio === "16:9" ? "16:9" : "9:16";
        const incomingTitle =
          typeof params.title === "string" && params.title.trim()
            ? params.title.trim()
            : "3D CGI Assembly Render";
        const incomingPrompt =
          typeof params.prompt === "string" && params.prompt.trim()
            ? params.prompt.trim()
            : `${incomingTitle} — cinematic 3D vehicle assembly reveal`;
        const incomingDuration =
          typeof params.durationSec === "number" && Number.isFinite(params.durationSec)
            ? params.durationSec
            : 12;
        const incomingMime =
          typeof params.mimeType === "string" && params.mimeType
            ? params.mimeType
            : incomingBlob?.type || "video/webm";
        setImportedCgiClip((prev) => {
          if (prev?.ownedUrl) URL.revokeObjectURL(prev.url);
          return {
            url: incomingUrl,
            mimeType: incomingMime,
            title: incomingTitle,
            aspectRatio: incomingAspect,
            durationSec: incomingDuration,
            prompt: incomingPrompt,
            ownedUrl: Boolean(incomingBlob),
          };
        });
        setAspectFormat(incomingAspect);
        setSelectedGenre("tech");
        setCustomPrompt(
          `Create an exciting Malayalam viral reel narration for: ${incomingPrompt}`
        );
        return;
      }
      if (act === "import_flow_asset" && params.sourceModule === "GOOGLE_FLOW_STUDIO" && params.asset?.mediaUrl) {
        const flowAsset = params.asset as {
          id?: string;
          type?: "video" | "image";
          mediaUrl: string;
          aspectRatio?: "9:16" | "16:9" | "1:1";
          durationSeconds?: number;
        };
        const meta = (params.sceneMetadata || {}) as {
          originalPrompt?: string;
          enhancedVisualPrompt?: string;
          cameraMotion?: string;
          suggestedMalayalamSubtitle?: string;
          suggestedMood?: string;
        };
        const aspect: AspectFormat = flowAsset.aspectRatio === "16:9" ? "16:9" : "9:16";
        const mlSub = String(meta.suggestedMalayalamSubtitle || meta.originalPrompt || "ഗൂഗിൾ ഫ്ലോ സീൻ").trim();
        const enPrompt = String(meta.enhancedVisualPrompt || meta.originalPrompt || "Google Flow cinematic frame").trim();
        const camRaw = String(meta.cameraMotion || "").toLowerCase();
        const camMotion: CameraMotion = camRaw.includes("drone")
          ? "ORBITAL"
          : camRaw.includes("push")
          ? "ZOOM_IN"
          : camRaw.includes("whip")
          ? "PAN_LEFT"
          : "CINEMATIC_PAN";
        const durationSec = Math.max(3, Math.min(15, Number(flowAsset.durationSeconds) || 5));

        const mappedMood: ReelMood =
          String(meta.suggestedMood || "").toLowerCase().includes("emotional")
            ? "emotional"
            : String(meta.suggestedMood || "").toLowerCase().includes("action")
            ? "horror"
            : "emotional";

        if (flowAsset.type === "video") {
          setImportedCgiClip((prev) => {
            if (prev?.ownedUrl) URL.revokeObjectURL(prev.url);
            return {
              url: flowAsset.mediaUrl,
              mimeType: "video/webm",
              title: `Google Flow • ${meta.cameraMotion || "Clip"}`,
              aspectRatio: aspect,
              durationSec,
              prompt: enPrompt,
              ownedUrl: false,
            };
          });
        }

        setAspectFormat(aspect);
        setCustomPrompt(mlSub);
        setReelData((prev) => {
          const existingScenes = prev?.scenes ?? [];
          const nextIdx = existingScenes.length + 1;
          const appendedScene: StoryScene = {
            sceneIndex: nextIdx,
            title: `Flow Scene ${nextIdx}`,
            durationSec,
            narrationMl: mlSub,
            narrationEn: enPrompt.slice(0, 120),
            subtitleMl: mlSub,
            subtitleEn: enPrompt.slice(0, 120),
            visualPrompt: enPrompt,
            cameraMotion: camMotion,
            imageUrl: flowAsset.type === "image" ? flowAsset.mediaUrl : undefined,
            artModel: "GOOGLE_FLOW_STUDIO",
            sfx: "whoosh",
          };
          return {
            title: prev?.title || "Google Flow Malayalam Reel",
            mood: prev?.mood || mappedMood,
            aspectRatio: aspect,
            scenes: [...existingScenes, appendedScene],
            genre: prev?.genre,
            language: prev?.language || "malayalam",
            viralMeta: prev?.viralMeta,
            actionConfig: prev?.actionConfig,
          };
        });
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
      if (act === "plan_story" || act === "generate_story" || act === "generate_video" || act === "generate_reel") {
        let genreArg: ViralGenreId | undefined =
          (typeof params.genre === "string" ? normalizeViralGenre(params.genre) : null) || undefined;
        if (!genreArg && typeof params.mood === "string") {
          const moodKey = params.mood.toLowerCase();
          if (moodKey === "horror") genreArg = "horror";
          else if (moodKey === "comedy" || moodKey === "emotional") genreArg = "motivation";
          else genreArg = normalizeViralGenre(moodKey) || undefined;
        }
        if (genreArg) setSelectedGenre(genreArg);
        const promptArg = typeof params.prompt === "string" ? params.prompt : undefined;
        if (promptArg !== undefined) setCustomPrompt(promptArg);
        const shouldAutoPlay = params.autoPlay !== false;

        // Meesho Growth Studio pipeline: pre-built 4-beat promo script + product photos.
        const planData = params.meeshoScript || params.planData || undefined;
        const rawLanguage = String(planData?.language || params.language || "").toLowerCase();
        const languageArg: ReelLanguage | undefined =
          rawLanguage === "english" ? "english" : rawLanguage === "malayalam" ? "malayalam" : rawLanguage === "bilingual" ? "bilingual" : undefined;
        const aspectArg: AspectFormat | undefined = planData
          ? "9:16"
          : params.aspectRatio === "16:9"
          ? "16:9"
          : params.aspectRatio === "9:16"
          ? "9:16"
          : undefined;
        const productImages = Array.isArray(params.productImages)
          ? params.productImages.filter((img: any) => typeof img === "string" && img.length > 0)
          : Array.isArray(planData?.productImages)
          ? planData.productImages.filter((img: any) => typeof img === "string" && img.length > 0)
          : [];
        if (planData) {
          if (!genreArg) {
            genreArg = "tech";
            setSelectedGenre("tech");
          }
          setAspectFormat("9:16");
          if (languageArg) setSelectedLanguage(languageArg);
          setVisualProgress(null);
        }
        await generateReelRef.current(genreArg, promptArg, shouldAutoPlay, {
          language: languageArg,
          aspectFormat: aspectArg,
          planData,
          productImages,
        });
      }
    });
  }, []);

  const activeAspect = reelData?.aspectRatio || aspectFormat;
  const previewCanvasW = activeAspect === "16:9" ? 960 : 540;
  const previewCanvasH = activeAspect === "16:9" ? 540 : 960;
  const viralMetaView = reelData?.viralMeta || null;
  const activeReelLanguage = reelData?.language || "bilingual";
  const hookDisplayText = viralMetaView
    ? activeReelLanguage === "english"
      ? viralMetaView.hook.textEn || viralMetaView.hook.text
      : viralMetaView.hook.textMl || viralMetaView.hook.text
    : "";
  const hookAltText = viralMetaView
    ? activeReelLanguage === "english"
      ? viralMetaView.hook.textMl
      : viralMetaView.hook.textEn
    : "";
  const loopDisplayText = viralMetaView
    ? activeReelLanguage === "english"
      ? viralMetaView.loopEnding.textEn
      : viralMetaView.loopEnding.textMl
    : "";
  const outputSizeLabel =
    exportResolution === "4k"
      ? aspectFormat === "9:16"
        ? "2160×3840 (4K 9:16)"
        : "3840×2160 (4K 16:9)"
      : aspectFormat === "9:16"
      ? "1080×1920 (HD 9:16)"
      : "1920×1080 (HD 16:9)";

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
              <span>Instagram Viral Storytelling &amp; 4K Reels Studio</span>
              <span className="px-2.5 py-0.5 text-[10px] font-mono rounded bg-fuchsia-500/15 text-fuchsia-200 border border-fuchsia-500/40 flex items-center gap-1">
                <Zap className="w-3 h-3" />
                <span>3-Sec Hook Engine</span>
              </span>
              <span className="px-2.5 py-0.5 text-[10px] font-mono rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/40 flex items-center gap-1">
                <Mic className="w-3 h-3" />
                <span>{ttsStatusLabel}</span>
              </span>
            </h2>
            <p className="text-xs text-cyan-200/70">
              aiProviderManager viral hooks, captions, hashtags &amp; posting times • animated word-highlight pop-up subtitles • 4K 9:16 / 16:9 Ken Burns MP4 with ducked BGM &amp; subtle SFX.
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

      {/* Imported 3D CGI Assembly Studio Bridge Card */}
      {importedCgiClip && (
        <div className="rounded-xl border border-amber-400/45 bg-[#071222] p-4 flex flex-col md:flex-row gap-4 items-start">
          <div
            className={`shrink-0 rounded-lg overflow-hidden border border-cyan-500/35 bg-black ${
              importedCgiClip.aspectRatio === "9:16"
                ? "w-40 aspect-[9/16]"
                : "w-full md:w-72 aspect-video"
            }`}
          >
            <video
              src={importedCgiClip.url}
              controls
              playsInline
              loop
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex-1 min-w-0 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 text-[10px] font-mono rounded bg-amber-500/15 text-amber-200 border border-amber-400/40">
                IMPORTED FROM 3D CGI STUDIO
              </span>
              <span className="text-[11px] font-mono text-cyan-300">
                {importedCgiClip.aspectRatio} · {importedCgiClip.durationSec}s
              </span>
            </div>
            <h3 className="text-sm font-bold text-white truncate">
              {importedCgiClip.title}
            </h3>
            <p className="text-xs text-slate-300">
              {importedCgiClip.prompt}
            </p>
            <p className="text-[11px] text-cyan-200/75">
              Ready for Malayalam voiceover, word-highlight captions, and background music.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  void generateReelRef.current("tech", customPrompt, true, {
                    aspectFormat: importedCgiClip.aspectRatio,
                  });
                }}
                className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/50 text-cyan-100 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate Malayalam Voiceover &amp; Captions</span>
              </button>
              <a
                href={importedCgiClip.url}
                download={`cgi-${importedCgiClip.title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.${
                  importedCgiClip.mimeType.includes("mp4") ? "mp4" : "webm"
                }`}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 text-emerald-200 text-xs font-semibold flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download CGI Clip</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setImportedCgiClip((prev) => {
                    if (prev?.ownedUrl) URL.revokeObjectURL(prev.url);
                    return null;
                  });
                }}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Dismiss</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Grid: Generator Controls (Left) + Cinema Preview & Export (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl bg-[#061224]/85 border border-cyan-500/30 p-5 space-y-4 shadow-[0_0_24px_rgba(0,240,255,0.08)]">
            <h3 className="text-sm font-semibold text-cyan-100 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-cyan-300" />
              <span>1. Studio Mode, Style &amp; 4K Format</span>
            </h3>

            {/* Mode Switcher: Storytelling vs Cinematic Action & Movie Director */}
            <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#030914] p-1 border border-cyan-500/25">
              <button
                type="button"
                onClick={() => setStudioMode("storytelling")}
                className={`py-2 px-2 rounded-md text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  studioMode === "storytelling"
                    ? "bg-cyan-500/25 text-cyan-100 border border-cyan-400/50"
                    : "text-slate-400 hover:text-white border border-transparent"
                }`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Storytelling Mode</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setStudioMode("action_director");
                  setVisualMode("photorealistic");
                }}
                className={`py-2 px-2 rounded-md text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                  studioMode === "action_director"
                    ? "bg-amber-500/25 text-amber-100 border border-amber-400/55"
                    : "text-slate-400 hover:text-white border border-transparent"
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-amber-300" />
                <span>Movie Director Mode</span>
              </button>
            </div>

            {studioMode === "storytelling" ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                {(Object.keys(VIRAL_GENRE_CONFIG) as ViralGenreId[]).map((g) => {
                  const conf = VIRAL_GENRE_CONFIG[g];
                  const Icon = conf.icon;
                  const active = selectedGenre === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSelectedGenre(g)}
                      className={`p-2.5 rounded-lg border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                        active
                          ? "bg-cyan-500/20 border-cyan-400 text-white shadow-[0_0_16px_rgba(0,240,255,0.2)]"
                          : "bg-slate-900/70 border-slate-700/70 text-slate-400 hover:text-white"
                      }`}
                    >
                      <Icon className={`w-5 h-5 ${conf.color}`} />
                      <span className="text-[11px] font-bold text-center leading-tight">{conf.label}</span>
                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full inline-block" style={{ backgroundColor: conf.accentHex }} />
                        {conf.mlLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3 rounded-lg bg-[#040a16] border border-amber-500/30 p-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {(Object.keys(ACTION_STYLE_PRESETS) as ActionStyleId[]).map((sid) => {
                    const p = ACTION_STYLE_PRESETS[sid];
                    const active = actionStyleId === sid;
                    return (
                      <button
                        key={sid}
                        type="button"
                        onClick={() => {
                          setActionStyleId(sid);
                          setCharacterAnchor(p.defaultAnchor);
                          setActionGrade(p.grade);
                          setActionRain(p.rain);
                          setActionEmbers(p.embers);
                          setActionFlare(p.flare);
                          setActionSpeedRamp(p.speedRamp);
                          setActionLetterbox(p.letterbox);
                        }}
                        className={`p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                          active
                            ? "bg-amber-500/18 border-amber-400/70 text-white"
                            : "bg-slate-900/70 border-slate-700/70 text-slate-300 hover:border-amber-400/40"
                        }`}
                      >
                        <div className="flex items-center gap-1.5">
                          <span
                            className="w-2 h-2 rounded-full shrink-0"
                            style={{ backgroundColor: p.accentHex }}
                          />
                          <span className="text-[11px] font-bold leading-tight">{p.label}</span>
                        </div>
                        <p className="text-[10px] text-amber-200/80 mt-0.5">{p.mlLabel}</p>
                        <p className="text-[9px] text-slate-400 mt-0.5 line-clamp-2">{p.tagline}</p>
                      </button>
                    );
                  })}
                </div>

                {/* Character Anchor for cross-scene consistency */}
                <div className="space-y-1">
                  <label className="text-[10px] font-mono uppercase tracking-wider text-amber-300 block">
                    Character Anchor (Consistent Outfit, Hair, Lighting &amp; Face)
                  </label>
                  <textarea
                    rows={2}
                    value={characterAnchor}
                    onChange={(e) => setCharacterAnchor(e.target.value)}
                    placeholder="Describe hero outfit, beard/hair, lighting & facial look locked across all 5 shots..."
                    className="w-full rounded-md bg-[#020610] border border-amber-500/35 p-2 text-[11px] text-slate-100 placeholder-slate-500 focus:outline-none focus:border-amber-400"
                  />
                </div>

                {/* Color Grade Selector */}
                <div className="space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300/80 block">
                    Color Grading LUT
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                    {(
                      [
                        { id: "teal_orange", label: "Teal & Orange" },
                        { id: "noir_contrast", label: "Noir Cyan" },
                        { id: "golden_fire", label: "Golden Fire" },
                        { id: "cyber_neon", label: "Cyber Neon" },
                      ] as const
                    ).map((g) => (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => setActionGrade(g.id)}
                        className={`py-1 px-1.5 rounded text-[10px] font-mono border cursor-pointer ${
                          actionGrade === g.id
                            ? "bg-amber-500/25 border-amber-400 text-amber-100"
                            : "bg-slate-900/70 border-slate-700 text-slate-400 hover:text-white"
                        }`}
                      >
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Live Action VFX Toggles */}
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: "Rain Streaks", active: actionRain, toggle: () => setActionRain((v) => !v) },
                    { label: "Fire Embers", active: actionEmbers, toggle: () => setActionEmbers((v) => !v) },
                    { label: "Anamorphic Flare", active: actionFlare, toggle: () => setActionFlare((v) => !v) },
                    { label: "Speed Ramp + Shake", active: actionSpeedRamp, toggle: () => setActionSpeedRamp((v) => !v) },
                    { label: "2.39:1 Letterbox", active: actionLetterbox, toggle: () => setActionLetterbox((v) => !v) },
                  ].map((fx) => (
                    <button
                      key={fx.label}
                      type="button"
                      onClick={fx.toggle}
                      className={`px-2 py-1 rounded text-[10px] font-mono border cursor-pointer ${
                        fx.active
                          ? "bg-cyan-500/20 border-cyan-400/60 text-cyan-100"
                          : "bg-slate-900/60 border-slate-700 text-slate-400"
                      }`}
                    >
                      {fx.active ? "ON · " : ""}{fx.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Language Selector */}
            <div className="space-y-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300/80 block">
                Narration &amp; Pop-Up Subtitle Language
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(
                  [
                    { id: "malayalam", label: "മലയാളം" },
                    { id: "english", label: "English" },
                    { id: "bilingual", label: "Bilingual" },
                  ] as const
                ).map((langOpt) => (
                  <button
                    key={langOpt.id}
                    type="button"
                    onClick={() => setSelectedLanguage(langOpt.id)}
                    className={`py-1.5 px-2 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                      selectedLanguage === langOpt.id
                        ? "bg-cyan-500/20 border-cyan-400 text-cyan-100"
                        : "bg-slate-900/70 border-slate-700 text-slate-400 hover:text-white"
                    }`}
                  >
                    {langOpt.label}
                  </button>
                ))}
              </div>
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

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-900/60 border border-cyan-500/20 px-3 py-2 text-[10px] font-mono">
              <span className="text-cyan-200">Output: {outputSizeLabel}</span>
              <span className="text-emerald-300">Pop-up subtitles · Ducked BGM · SFX</span>
            </div>

            {/* Visual Engine Mode Toggle */}
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300/80 block">
                Visual Engine Mode
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    { id: "photorealistic", label: "Photorealistic Mode" },
                    { id: "motion_graphics", label: "Motion Graphics Mode" },
                  ] as const
                ).map((modeOpt) => (
                  <button
                    key={modeOpt.id}
                    type="button"
                    onClick={() => setVisualMode(modeOpt.id)}
                    className={`py-2 px-2 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer ${
                      visualMode === modeOpt.id
                        ? modeOpt.id === "motion_graphics"
                          ? "bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-100"
                          : "bg-cyan-500/20 border-cyan-400 text-cyan-100"
                        : "bg-slate-900/70 border-slate-700 text-slate-400 hover:text-white"
                    }`}
                  >
                    {modeOpt.label}
                  </button>
                ))}
              </div>
              <p className="text-[10px] text-slate-400 leading-relaxed">
                {visualMode === "motion_graphics"
                  ? "Active LLM designs kinetic typography, animated SVG/Canvas vectors & spring transitions per scene."
                  : "Realistic HD cinema stills with smooth Ken Burns camera motion & crossfades."}
              </p>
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
                    { id: "Kore", label: "Kore · Female" },
                    { id: "Puck", label: "Puck · Female" },
                    { id: "Charon", label: "Charon · Male" },
                    { id: "Zephyr", label: "Zephyr · Female" },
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

            <CinematicDirectorPanel
              prompt={customPrompt}
              visualDna={visualDna}
              onChangeVisualDna={setVisualDna}
              onApplyEnhancedPrompt={(enriched, metaNote) => {
                setCustomPrompt(enriched);
                showNotice(`Kerala Realism injected (${metaNote})`);
              }}
            />

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-cyan-100/90 block">
                {studioMode === "action_director"
                  ? "Movie Scene Idea (Malayalam, Manglish, or English)"
                  : "Story Topic / Prompt (Malayalam or English)"}
              </label>
              <textarea
                rows={3}
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
                placeholder={
                  studioMode === "action_director"
                    ? `e.g., ${ACTION_STYLE_PRESETS[actionStyleId].defaultPrompt}`
                    : `e.g., ${VIRAL_GENRE_CONFIG[selectedGenre].defaultPrompt}...`
                }
                className="w-full rounded-lg bg-[#030914] border border-cyan-500/30 p-3 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 leading-relaxed"
              />
              <p className="text-[10px] text-slate-400 leading-relaxed">
                {studioMode === "action_director"
                  ? "Generates a 5-scene mass action storyboard with Character Anchor consistency, punchy Malayalam dialogues & auto-synced thunder/sword/punch/bass-drop SFX."
                  : "The engine locks a 3-second scroll-stopping hook, rises emotionally, loops the ending, and returns caption, hashtags, posting times + SFX plan."}
              </p>
            </div>

            <button
              onClick={() => handleGenerateStoryReel()}
              disabled={isGenerating}
              className={`w-full py-3 rounded-lg disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                studioMode === "action_director"
                  ? "bg-amber-600 hover:bg-amber-500 shadow-[0_0_20px_rgba(245,158,11,0.28)]"
                  : "bg-cyan-600 hover:bg-cyan-500 shadow-[0_0_20px_rgba(0,240,255,0.25)]"
              }`}
            >
              {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : studioMode === "action_director" ? <Flame className="w-4 h-4" /> : <Film className="w-4 h-4" />}
              <span>
                {isGenerating
                  ? genStage || "Generating..."
                  : studioMode === "action_director"
                  ? "Generate 5-Scene Action Movie Reel"
                  : visualMode === "motion_graphics"
                  ? "Generate Viral Motion Graphics Reel"
                  : "Generate Viral Story Reel"}
              </span>
            </button>

            {visualProgress && (
              <div className="rounded-lg bg-cyan-950/50 border border-cyan-400/35 px-3 py-2 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono text-cyan-200">
                  <span className="flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-300" />
                    <span>
                      Loading Scene Visuals &amp; Neural Voice ({visualProgress.loaded}/{visualProgress.total}...)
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
              <h4 className="text-xs font-semibold text-cyan-200 uppercase tracking-wider flex items-center justify-between gap-2">
                <span>Viral Story Timeline ({reelData.scenes.length} Scenes)</span>
                <span className="text-[10px] font-mono text-emerald-300">3-sec hook · loop ending</span>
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
                        <span className="flex items-center gap-1.5 min-w-0 truncate">
                          {s.isHook && (
                            <span className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-amber-500/20 text-amber-200 border border-amber-400/40 shrink-0">
                              3s HOOK
                            </span>
                          )}
                          <span className="truncate">
                            {s.sceneIndex}. {s.title}
                          </span>
                        </span>
                        <span className="text-[10px] font-mono text-cyan-300 shrink-0">
                          {s.durationSec.toFixed(1)}s
                        </span>
                      </div>
                      <div className="text-[11px] text-emerald-200/95 flex items-start gap-1">
                        <Volume1 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
                        <span className="line-clamp-2">
                          {primaryNarrationForLanguage(s, reelData.language || "bilingual")}
                        </span>
                      </div>
                      <div className="text-[10px] text-cyan-300/70 flex items-start gap-1">
                        <Eye className="w-3 h-3 shrink-0 mt-0.5 text-cyan-400/75" />
                        <span className="truncate">
                          {s.motionGraphics
                            ? `Motion graphics: ${s.motionGraphics.kineticStyle} · ${s.motionGraphics.transition} transition`
                            : `Visual only: ${s.visualPrompt}`}
                        </span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Viral Growth Kit: hook, loop ending, caption, hashtags, posting times & retention tips */}
          {reelData && viralMetaView && (
            <div className="rounded-xl bg-[#061224]/85 border border-fuchsia-500/30 p-4 space-y-3 shadow-[0_0_24px_rgba(217,70,239,0.08)]">
              <h4 className="text-xs font-semibold text-fuchsia-200 uppercase tracking-wider flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5">
                  <TrendingUp className="w-3.5 h-3.5 text-fuchsia-300" />
                  <span>Instagram Growth Kit</span>
                </span>
                <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-slate-900/80 border border-fuchsia-500/25 text-fuchsia-200/80">
                  {viralMetaView.usedFallback
                    ? "Built-in viral hook engine"
                    : `${viralMetaView.provider || "aiProviderManager"} · ${viralMetaView.model || "viral script"}`}
                </span>
              </h4>

              {/* 3-Second Hook */}
              <div className="rounded-lg bg-amber-500/10 border border-amber-400/30 p-3 space-y-1.5">
                <div className="flex items-center gap-2">
                  <span className="px-1.5 py-0.5 text-[9px] font-mono rounded bg-amber-400/25 text-amber-100 border border-amber-300/40">
                    3-SEC HOOK
                  </span>
                  <span className="text-[10px] font-mono text-amber-200/70">First scene locked to {viralMetaView.hook.durationSec || 3}s</span>
                </div>
                <p className="text-xs font-semibold text-white leading-relaxed">{hookDisplayText}</p>
                {hookAltText && <p className="text-[11px] text-amber-100/70 leading-relaxed">{hookAltText}</p>}
                {viralMetaView.hook.reason && (
                  <p className="text-[10px] text-amber-100/60 leading-relaxed">{viralMetaView.hook.reason}</p>
                )}
              </div>

              {/* Loopable Ending */}
              {loopDisplayText && (
                <div className="rounded-lg bg-slate-900/65 border border-slate-700/70 p-3 space-y-1">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                    <RefreshCw className="w-3 h-3" /> Loopable Ending
                  </span>
                  <p className="text-[11px] text-slate-200 leading-relaxed">{loopDisplayText}</p>
                  {viralMetaView.loopEnding.note && (
                    <p className="text-[10px] text-slate-400 leading-relaxed">{viralMetaView.loopEnding.note}</p>
                  )}
                </div>
              )}

              {/* Caption + Hashtags */}
              <div className="rounded-lg bg-slate-900/65 border border-slate-700/70 p-3 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-fuchsia-300 flex items-center gap-1">
                    <Hash className="w-3 h-3" /> Auto Caption &amp; Viral Hashtags
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void copyToClipboard(viralMetaView.caption, "caption")}
                      className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600/70 text-[10px] text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      {copiedField === "caption" ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                      <span>Caption</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void copyToClipboard(viralMetaView.captionWithHashtags, "captionAll")}
                      className="px-2 py-1 rounded bg-fuchsia-600/80 hover:bg-fuchsia-500 border border-fuchsia-400/40 text-[10px] text-white flex items-center gap-1 cursor-pointer"
                    >
                      {copiedField === "captionAll" ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                      <span>Copy caption + tags</span>
                    </button>
                  </div>
                </div>
                <p className="text-[11px] text-slate-200 whitespace-pre-wrap leading-relaxed">{viralMetaView.caption}</p>
                {viralMetaView.hashtags.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-0.5">
                    {viralMetaView.hashtags.map((tag) => (
                      <span
                        key={tag}
                        className="px-1.5 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/25 text-[10px] font-mono text-cyan-200"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              {/* Best Posting Times */}
              <div className="rounded-lg bg-slate-900/65 border border-slate-700/70 p-3 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                    <Clock className="w-3 h-3" /> Best Posting Time Tips
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void copyToClipboard(
                        viralMetaView.bestPostingTimes
                          .map((t) => `${t.day} · ${t.time} ${t.timezone} — ${t.why}`)
                          .join("\n"),
                        "postingTimes"
                      )
                    }
                    className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-600/70 text-[10px] text-slate-200 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedField === "postingTimes" ? <Check className="w-3 h-3 text-emerald-300" /> : <Copy className="w-3 h-3" />}
                    <span>Copy</span>
                  </button>
                </div>
                <div className="space-y-1.5">
                  {viralMetaView.bestPostingTimes.map((tip, i) => (
                    <div key={`${tip.day}-${i}`} className="text-[11px] leading-relaxed">
                      <span className="font-semibold text-emerald-200">
                        {tip.day} · {tip.time} {tip.timezone}
                      </span>
                      {tip.why && <span className="text-slate-400"> — {tip.why}</span>}
                    </div>
                  ))}
                </div>
              </div>

              {/* Retention Tips */}
              {viralMetaView.retentionTips.length > 0 && (
                <div className="rounded-lg bg-slate-900/65 border border-slate-700/70 p-3 space-y-1.5">
                  <span className="text-[10px] font-mono uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" /> Retention Tips
                  </span>
                  <ul className="space-y-1">
                    {viralMetaView.retentionTips.map((tip, i) => (
                      <li key={i} className="text-[11px] text-slate-300 leading-relaxed flex items-start gap-1.5">
                        <span className="text-cyan-400 mt-0.5">•</span>
                        <span>{tip}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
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
                <span>{isPlaying ? "Stop Reel" : "Play Reel"}</span>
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
                onClick={() => void handleRenderServerMp4()}
                disabled={!reelData || isRenderingMp4 || isRecording || isGenerating}
                className="px-4 py-2.5 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 transition-all shadow-md cursor-pointer"
              >
                {isRenderingMp4 ? <Loader2 className="w-4 h-4 animate-spin" /> : <Film className="w-4 h-4" />}
                <span>
                  {isRenderingMp4
                    ? `Rendering ${exportResolution.toUpperCase()} MP4...`
                    : `Render Viral MP4 (${exportResolution.toUpperCase()})`}
                </span>
              </button>

              <button
                onClick={handleRecordAndExport}
                disabled={!reelData || isRecording || isGenerating || isRenderingMp4}
                className="px-4 py-2.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-2 transition-all shadow-md cursor-pointer"
              >
                {isRecording ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>
                  {isRecording
                    ? `Recording ${exportResolution.toUpperCase()}...`
                    : `Canvas Export ${exportResolution.toUpperCase()} (WebM)`}
                </span>
              </button>
            </div>

            {renderedMp4Url && (
              <div className="mt-4 w-full p-3 rounded-lg bg-fuchsia-500/10 border border-fuchsia-400/35 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <span className="text-fuchsia-100">
                    FFmpeg Viral MP4 ready · {exportResolution.toUpperCase()} {activeAspect} · burned pop-up subtitles + ducked BGM + subtle SFX + full narration
                  </span>
                  <a
                    href={renderedMp4Url}
                    download={renderedMp4FileName}
                    className="px-3 py-1.5 rounded-md bg-fuchsia-600 hover:bg-fuchsia-500 text-white font-semibold flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download .mp4</span>
                  </a>
                </div>
                <video
                  src={renderedMp4Url}
                  controls
                  playsInline
                  className="w-full rounded-lg border border-fuchsia-400/30 bg-black"
                />
              </div>
            )}

            {recordedVideoUrl && (
              <div className="mt-4 w-full p-3 rounded-lg bg-emerald-500/12 border border-emerald-400/35 flex items-center justify-between gap-3 text-xs">
                <span className="text-emerald-200">
                  Browser Canvas export ready ({exportResolution.toUpperCase()} · .webm) with pop-up subtitles, narration, ducked BGM & SFX
                </span>
                <a
                  href={recordedVideoUrl}
                  download={`viral-reel-${exportResolution}.webm`}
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
