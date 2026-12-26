// File: core/vision/studio_mp4_renderer.ts
/**
 * Empire OS // Studio MP4 Renderer (ffmpeg)
 *
 * Renders a sequence of scene stills into a crisp 1080p/4K MP4 with:
 * - Smooth Ken Burns motion per scene
 * - Crossfade (xfade) transitions between scenes
 * - Synced Malayalam voiceover (provided audio or auto-generated via edge-tts/Gemini)
 * - Ambient BGM (uploaded track or generated harmonic ambient bed)
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";
import { generateMalayalamVoiceover } from "./edge_tts_engine";

export interface StudioRenderSceneInput {
  title?: string;
  narration?: string;
  narrationMl?: string;
  narrationEn?: string;
  subtitle?: string;
  subtitleMl?: string;
  subtitleEn?: string;
  durationSec?: number;
  imageUrl?: string;
  imageBase64?: string;
  imageDataUrl?: string;
  audioBase64?: string;
  audioDataUrl?: string;
  audioUrl?: string;
  cameraMotion?: string;
  moodColorHex?: string;
  sfx?: string;
  isHook?: boolean;
}

export interface StudioRenderInput {
  title?: string;
  resolution?: "1080p" | "4k";
  aspectRatio?: "16:9" | "9:16" | "1:1";
  fps?: number;
  mode?: string;
  scenes: StudioRenderSceneInput[];
  voiceoverBase64?: string;
  voiceoverDataUrl?: string;
  voiceoverUrl?: string;
  bgmBase64?: string;
  bgmDataUrl?: string;
  bgmUrl?: string;
  bgmVolume?: number;
  voiceGender?: string;
  voice?: string;
  mood?: "horror" | "comedy" | "emotional";
  language?: string;
  viralGenre?: string;
  subtitlesEnabled?: boolean;
  sfxEnabled?: boolean;
  accentHex?: string;
  outputDir: string;
  assetsDir: string;
}

export interface StudioRenderResult {
  success: true;
  fileName: string;
  url: string;
  downloadUrl: string;
  durationSec: number;
  width: number;
  height: number;
  fps: number;
  resolution: "1080p" | "4k";
  aspectRatio: string;
  sceneCount: number;
  fileSizeBytes: number;
  hasVoiceover: boolean;
  hasBgm: boolean;
  hasSubtitles: boolean;
  hasSfx: boolean;
  bgmDucked: boolean;
  engine: "ffmpeg";
  renderingMs: number;
}

function runFfmpeg(args: string[], timeoutMs = 240000, env?: NodeJS.ProcessEnv): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn("ffmpeg", args, {
      stdio: ["ignore", "ignore", "pipe"],
      env: env || process.env,
    });
    let stderrTail = "";
    const timeout = setTimeout(() => {
      try {
        child.kill("SIGKILL");
      } catch {
        // ignore
      }
    }, timeoutMs);
    child.stderr?.on("data", (chunk: Buffer) => {
      stderrTail = (stderrTail + chunk.toString()).slice(-1800);
    });
    child.on("error", (err) => {
      clearTimeout(timeout);
      reject(new Error(`Failed to run ffmpeg: ${err.message}`));
    });
    child.on("close", (code) => {
      clearTimeout(timeout);
      if (code !== 0) reject(new Error(`FFmpeg failed (exit ${code}): ${stderrTail}`));
      else resolve();
    });
  });
}

function probeMediaDuration(filePath: string): Promise<number | null> {
  return new Promise((resolve) => {
    const child = spawn(
      "ffprobe",
      ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", filePath],
      { stdio: ["ignore", "pipe", "ignore"] }
    );
    let out = "";
    const timer = setTimeout(() => {
      try {
        child.kill("SIGKILL");
      } catch {}
      resolve(null);
    }, 8000);
    child.stdout?.on("data", (chunk: Buffer) => {
      out += chunk.toString();
    });
    child.on("error", () => {
      clearTimeout(timer);
      resolve(null);
    });
    child.on("close", () => {
      clearTimeout(timer);
      const value = parseFloat(out.trim());
      resolve(Number.isFinite(value) && value > 0 ? value : null);
    });
  });
}

// Build an ffmpeg atempo chain for any speed-up factor (each link stays in 0.5x-2x).
function buildAtempoChain(speed: number): string {
  const clamped = Math.max(0.5, Math.min(6, speed));
  const stages: number[] = [];
  let remaining = clamped;
  while (remaining > 2.0) {
    stages.push(2.0);
    remaining /= 2.0;
  }
  if (remaining > 1.001) stages.push(remaining);
  return stages.map((s) => `atempo=${s.toFixed(4)}`).join(",");
}

function dimensionsFor(resolution: "1080p" | "4k", aspectRatio: string) {
  const fourK = resolution === "4k";
  if (aspectRatio === "9:16") {
    return fourK ? { width: 2160, height: 3840 } : { width: 1080, height: 1920 };
  }
  if (aspectRatio === "1:1") {
    return fourK ? { width: 2160, height: 2160 } : { width: 1080, height: 1080 };
  }
  return fourK ? { width: 3840, height: 2160 } : { width: 1920, height: 1080 };
}

function parseDataPayload(input: string): { buffer: Buffer; ext: string } | null {
  const raw = (input || "").trim();
  if (!raw) return null;
  const match = /^data:([^;,]+)?(;base64)?,(.*)$/s.exec(raw);
  if (match) {
    const mime = (match[1] || "").toLowerCase();
    const isBase64 = Boolean(match[2]);
    const payload = match[3] || "";
    const buffer = Buffer.from(payload, isBase64 ? "base64" : "utf8");
    if (!buffer.length) return null;
    let ext = ".bin";
    if (mime.includes("png")) ext = ".png";
    else if (mime.includes("jpeg") || mime.includes("jpg")) ext = ".jpg";
    else if (mime.includes("webp")) ext = ".webp";
    else if (mime.includes("svg")) ext = ".svg";
    else if (mime.includes("mpeg") || mime.includes("mp3")) ext = ".mp3";
    else if (mime.includes("wav")) ext = ".wav";
    else if (mime.includes("ogg")) ext = ".ogg";
    else if (mime.includes("mp4") || mime.includes("m4a")) ext = ".m4a";
    else if (mime.includes("json")) ext = ".json";
    return { buffer, ext };
  }
  // Plain base64 fallback
  if (/^[a-zA-Z0-9+/=\s]+$/.test(raw) && raw.length > 32) {
    const buffer = Buffer.from(raw.replace(/\s+/g, ""), "base64");
    if (buffer.length > 0) return { buffer, ext: ".bin" };
  }
  return null;
}

async function fetchBuffer(url: string, timeoutMs = 15000): Promise<{ buffer: Buffer; contentType: string } | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const arr = await res.arrayBuffer();
    return { buffer: Buffer.from(arr), contentType: res.headers.get("content-type") || "" };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function extForContentType(contentType: string): string {
  const ct = contentType.toLowerCase();
  if (ct.includes("png")) return ".png";
  if (ct.includes("jpeg") || ct.includes("jpg")) return ".jpg";
  if (ct.includes("webp")) return ".webp";
  if (ct.includes("mpeg") || ct.includes("mp3")) return ".mp3";
  if (ct.includes("wav")) return ".wav";
  if (ct.includes("ogg")) return ".ogg";
  return ".bin";
}

function parseHex(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!hex) return fallback;
  const m = hex.replace("#", "").trim().match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return fallback;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

/** Writes a compact PPM gradient still, used when a scene has no image asset. */
function writeProceduralStill(filePath: string, width: number, height: number, colorHex: string | undefined, index: number) {
  const smallW = 480;
  const smallH = Math.max(2, Math.round((smallW * height) / width));
  const [pr, pg, pb] = parseHex(colorHex, [14, 116, 144]);
  const header = Buffer.from(`P6\n${smallW} ${smallH}\n255\n`, "ascii");
  const body = Buffer.alloc(smallW * smallH * 3);
  const cx = smallW * (0.3 + (index % 3) * 0.2);
  const cy = smallH * 0.38;
  const radius = Math.min(smallW, smallH) * 0.22;
  for (let y = 0; y < smallH; y++) {
    for (let x = 0; x < smallW; x++) {
      const idx = (y * smallW + x) * 3;
      const yn = y / smallH;
      const xn = x / smallW;
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const glow = Math.max(0, 1 - dist / (radius * 2.4));
      const r = Math.round(5 + pr * (0.25 + glow * 0.85) + xn * 18);
      const g = Math.round(10 + pg * (0.22 + glow * 0.75) + yn * 24);
      const b = Math.round(22 + pb * (0.3 + glow * 0.9) + yn * 36);
      body[idx] = Math.min(255, r);
      body[idx + 1] = Math.min(255, g);
      body[idx + 2] = Math.min(255, b);
    }
  }
  fs.writeFileSync(filePath, Buffer.concat([header, body]));
}

async function resolveSceneImage(
  scene: StudioRenderSceneInput,
  index: number,
  tmpDir: string,
  assetsDir: string,
  outputDir: string
): Promise<string> {
  const data = scene.imageDataUrl || scene.imageBase64;
  if (data) {
    const parsed = parseDataPayload(data);
    if (parsed) {
      const ext = parsed.ext === ".bin" ? ".png" : parsed.ext;
      const filePath = path.join(tmpDir, `scene_${index}_img${ext}`);
      fs.writeFileSync(filePath, parsed.buffer);
      return filePath;
    }
  }

  const url = (scene.imageUrl || "").trim();
  if (url) {
    if (url.startsWith("data:")) {
      const parsed = parseDataPayload(url);
      if (parsed) {
        const filePath = path.join(tmpDir, `scene_${index}_img${parsed.ext === ".bin" ? ".png" : parsed.ext}`);
        fs.writeFileSync(filePath, parsed.buffer);
        return filePath;
      }
    } else if (url.startsWith("/api/video/assets/")) {
      const name = path.basename(url);
      const candidate = path.resolve(assetsDir, name);
      if (candidate.startsWith(path.resolve(assetsDir) + path.sep) && fs.existsSync(candidate)) {
        return candidate;
      }
    } else if (url.startsWith("/api/video/files/")) {
      const name = path.basename(url);
      const candidate = path.resolve(outputDir, name);
      if (candidate.startsWith(path.resolve(outputDir) + path.sep) && fs.existsSync(candidate)) {
        return candidate;
      }
    } else if (/^https?:\/\//i.test(url)) {
      const fetched = await fetchBuffer(url);
      if (fetched) {
        const ext = extForContentType(fetched.contentType) || ".jpg";
        const filePath = path.join(tmpDir, `scene_${index}_img${ext === ".bin" ? ".jpg" : ext}`);
        fs.writeFileSync(filePath, fetched.buffer);
        return filePath;
      }
    }
  }

  // Fallback: procedural gradient still so rendering never fails on a missing visual
  const ppmPath = path.join(tmpDir, `scene_${index}_bg.ppm`);
  writeProceduralStill(ppmPath, 1920, 1080, scene.moodColorHex, index);
  return ppmPath;
}

async function resolveAudioSource(
  payload: { dataUrl?: string; base64?: string; url?: string } | undefined,
  tmpDir: string,
  prefix: string,
  assetsDir: string,
  outputDir: string
): Promise<string | null> {
  if (!payload) return null;
  const data = payload.dataUrl || payload.base64;
  if (data) {
    const parsed = parseDataPayload(data);
    if (parsed) {
      const filePath = path.join(tmpDir, `${prefix}${parsed.ext === ".bin" ? ".mp3" : parsed.ext}`);
      fs.writeFileSync(filePath, parsed.buffer);
      return filePath;
    }
  }
  const url = (payload.url || "").trim();
  if (url) {
    if (url.startsWith("data:")) {
      const parsed = parseDataPayload(url);
      if (parsed) {
        const filePath = path.join(tmpDir, `${prefix}${parsed.ext === ".bin" ? ".mp3" : parsed.ext}`);
        fs.writeFileSync(filePath, parsed.buffer);
        return filePath;
      }
    } else if (url.startsWith("/api/video/assets/")) {
      const candidate = path.resolve(assetsDir, path.basename(url));
      if (candidate.startsWith(path.resolve(assetsDir) + path.sep) && fs.existsSync(candidate)) return candidate;
    } else if (url.startsWith("/api/video/files/")) {
      const candidate = path.resolve(outputDir, path.basename(url));
      if (candidate.startsWith(path.resolve(outputDir) + path.sep) && fs.existsSync(candidate)) return candidate;
    } else if (/^https?:\/\//i.test(url)) {
      const fetched = await fetchBuffer(url);
      if (fetched) {
        const ext = extForContentType(fetched.contentType) || ".mp3";
        const filePath = path.join(tmpDir, `${prefix}${ext === ".bin" ? ".mp3" : ext}`);
        fs.writeFileSync(filePath, fetched.buffer);
        return filePath;
      }
    }
  }
  return null;
}

function kenBurnsFilter(
  width: number,
  height: number,
  fps: number,
  durationSec: number,
  cameraMotion: string | undefined,
  extraFilters: string[] = []
): string {
  const frames = Math.max(15, Math.round(durationSec * fps));
  const motion = String(cameraMotion || "ZOOM_IN").toUpperCase();
  let zoomExpr = "min(zoom+0.0009,1.18)";
  let xExpr = "iw/2-(iw/zoom/2)";
  let yExpr = "ih/2-(ih/zoom/2)";

  if (motion === "WARP") {
    zoomExpr = "min(zoom+0.0014,1.24)";
  } else if (motion === "PAN_LEFT") {
    zoomExpr = "1.12";
    xExpr = `max(0,min(iw-(iw/zoom),iw/2-(iw/zoom/2)+(0.5-on/${frames})*iw*0.045))`;
  } else if (motion === "CINEMATIC_PAN") {
    zoomExpr = "1.12";
    xExpr = `max(0,min(iw-(iw/zoom),iw/2-(iw/zoom/2)+(on/${frames}-0.5)*iw*0.04))`;
    yExpr = `max(0,min(ih-(ih/zoom),ih/2-(ih/zoom/2)+(on/${frames}-0.5)*ih*0.018))`;
  } else if (motion === "ORBITAL" || motion === "RADAR") {
    zoomExpr = `1.08+0.04*sin(on/${frames}*PI)`;
    xExpr = `max(0,min(iw-(iw/zoom),iw/2-(iw/zoom/2)+sin(on/${frames}*2*PI)*iw*0.012))`;
    yExpr = `max(0,min(ih-(ih/zoom),ih/2-(ih/zoom/2)+cos(on/${frames}*PI)*ih*0.01))`;
  }

  return [
    `scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase`,
    `crop=${width * 2}:${height * 2}`,
    `zoompan=z='${zoomExpr}':x='${xExpr}':y='${yExpr}':d=${frames}:s=${width}x${height}:fps=${fps}`,
    "setsar=1",
    ...extraFilters,
    "format=yuv420p",
  ].join(",");
}

// ---------------------------------------------------------------------------
// Viral pop-up subtitles (ASS / libass) + SFX helpers
// ---------------------------------------------------------------------------

function cleanSubtitleText(raw: unknown): string {
  if (typeof raw !== "string") return "";
  return raw.replace(/\s+/g, " ").trim();
}

function escapeAssText(word: string): string {
  return word.replace(/\\/g, "//").replace(/\{/g, "(").replace(/\}/g, ")").replace(/\r?\n/g, " ");
}

function assTimestamp(ms: number): string {
  const totalCs = Math.max(0, Math.round(ms / 10));
  const h = Math.floor(totalCs / 360000);
  const m = Math.floor((totalCs % 360000) / 6000);
  const s = Math.floor((totalCs % 6000) / 100);
  const cs = totalCs % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

function hexToAssBgr(hex: string | undefined, fallback = "00E5FF"): string {
  const m = String(hex || "").trim().replace("#", "").match(/^([0-9a-f]{6})$/i);
  if (!m) return fallback;
  const r = m[1].slice(0, 2).toUpperCase();
  const g = m[1].slice(2, 4).toUpperCase();
  const b = m[1].slice(4, 6).toUpperCase();
  return `${b}${g}${r}`;
}

function splitSubtitleChunks(text: string, maxWords: number, maxChars: number): string[] {
  const words = cleanSubtitleText(text).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const chunks: string[] = [];
  let current: string[] = [];
  const flush = () => {
    if (current.length) {
      chunks.push(current.join(" "));
      current = [];
    }
  };
  for (const word of words) {
    const test = current.length ? `${current.join(" ")} ${word}` : word;
    const tooManyWords = current.length >= maxWords;
    const tooLong = current.length > 0 && Array.from(test).length > maxChars;
    if (tooManyWords || tooLong) flush();
    current.push(word);
  }
  flush();
  return chunks;
}

function buildSubtitleEvents(
  text: string,
  durationSec: number,
  opts: {
    style: string;
    x: number;
    y: number;
    maxWords: number;
    maxChars: number;
    accentBgr: string;
  }
): string[] {
  const chunks = splitSubtitleChunks(text, opts.maxWords, opts.maxChars);
  if (chunks.length === 0) return [];
  const events: string[] = [];
  const slot = durationSec / chunks.length;

  chunks.forEach((chunk, chunkIdx) => {
    const words = chunk.split(/\s+/).filter(Boolean);
    const weights = words.map((w) => Math.max(1, Array.from(w).length));
    const totalWeight = weights.reduce((a, b) => a + b, 0);
    const chunkStart = chunkIdx * slot;
    const chunkEnd = Math.min(durationSec, (chunkIdx + 1) * slot);
    const chunkDur = Math.max(0.12, chunkEnd - chunkStart);
    let consumed = 0;

    words.forEach((_, activeIdx) => {
      const wStart = chunkStart + (consumed / totalWeight) * chunkDur;
      consumed += weights[activeIdx];
      const wEnd = chunkStart + (consumed / totalWeight) * chunkDur;
      const startMs = Math.round(wStart * 1000);
      const endMs = Math.max(startMs + 60, Math.round(wEnd * 1000));
      const renderedWords = words
        .map((word, i) => {
          const safe = escapeAssText(word);
          if (i === activeIdx) return `{\\c&H${opts.accentBgr}&}${safe}{\\c&HFFFFFF&}`;
          return safe;
        })
        .join(" ");
      const lead =
        activeIdx === 0
          ? `{\\an5\\pos(${opts.x},${opts.y})\\fad(60,0)\\fscx112\\fscy112\\t(0,110,\\fscx100\\fscy100)}`
          : `{\\an5\\pos(${opts.x},${opts.y})}`;
      events.push(
        `Dialogue: 0,${assTimestamp(startMs)},${assTimestamp(endMs)},${opts.style},,0,0,0,,${lead}${renderedWords}`
      );
    });
  });

  return events;
}

/**
 * Writes an ASS subtitle file for one scene: bold pop-up words, active word
 * highlighted in accent colour, thick dark outline + drop shadow, spring-like
 * scale pop at each new phrase and optional smaller English secondary line.
 */
function writeViralAssFile(params: {
  filePath: string;
  primaryText: string;
  secondaryText?: string;
  durationSec: number;
  width: number;
  height: number;
  accentHex?: string;
  primaryIsEnglish: boolean;
}): boolean {
  const primary = cleanSubtitleText(params.primaryText);
  const secondary = cleanSubtitleText(params.secondaryText || "");
  if (!primary && !secondary) return false;

  const { width, height, durationSec } = params;
  const portrait = height > width;
  const base = Math.min(width, height);
  const primarySize = Math.max(24, Math.round(base * 0.064));
  const secondarySize = Math.max(16, Math.round(primarySize * 0.62));
  const outline = Math.max(3, Math.round(primarySize * 0.075));
  const shadow = Math.max(2, Math.round(primarySize * 0.05));
  const secondaryOutline = Math.max(2, Math.round(secondarySize * 0.075));
  const secondaryShadow = Math.max(2, Math.round(secondarySize * 0.05));
  const accentBgr = hexToAssBgr(params.accentHex, "00E5FF");
  const primaryFont = params.primaryIsEnglish ? "Poppins" : "Noto Sans Malayalam";
  const centerX = Math.round(width / 2);
  const primaryY = Math.round(height * (portrait ? 0.675 : 0.79));
  const maxWords = portrait ? 4 : 5;
  const primaryMaxChars = portrait ? 24 : 34;
  const secondaryMaxChars = portrait ? 36 : 52;

  const events: string[] = [];
  if (primary) {
    events.push(
      ...buildSubtitleEvents(primary, durationSec, {
        style: "ViralPrimary",
        x: centerX,
        y: primaryY,
        maxWords,
        maxChars: primaryMaxChars,
        accentBgr,
      })
    );
  }
  if (secondary) {
    events.push(
      ...buildSubtitleEvents(secondary, durationSec, {
        style: "ViralSecondary",
        x: centerX,
        y: primary ? primaryY + Math.round(primarySize * 1.1) : primaryY,
        maxWords: maxWords + 1,
        maxChars: secondaryMaxChars,
        accentBgr,
      })
    );
  }
  if (events.length === 0) return false;

  const ass = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${width}`,
    `PlayResY: ${height}`,
    "WrapStyle: 2",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: ViralPrimary,${primaryFont},${primarySize},&H00FFFFFF,&H00${accentBgr},&H00000000,&H99000000,-1,0,0,0,100,100,0,0,1,${outline},${shadow},5,0,0,0,1`,
    `Style: ViralSecondary,Poppins,${secondarySize},&H00FFFFFF,&H00${accentBgr},&H00000000,&H99000000,-1,0,0,0,100,100,0,0,1,${secondaryOutline},${secondaryShadow},5,0,0,0,1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    ...events,
    "",
  ].join("\n");

  // If primary is empty but secondary exists, place secondary at the primary line.
  fs.writeFileSync(params.filePath, ass, "utf8");
  return true;
}

function escapeFilterPath(p: string): string {
  return p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
}

function escapeXmlText(p: string): string {
  return p.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

type SfxKey = "whoosh" | "impact" | "riser" | "heartbeat" | "glitch" | "chime" | "thunder" | "sparkle";

const SFX_KEYS = new Set<SfxKey>(["whoosh", "impact", "riser", "heartbeat", "glitch", "chime", "thunder", "sparkle"]);

function normalizeSfxKey(raw: unknown): SfxKey | null {
  const key = String(raw || "").toLowerCase().trim();
  return SFX_KEYS.has(key as SfxKey) ? (key as SfxKey) : null;
}

function defaultSfxForGenre(genre: string | undefined, index: number, total: number): SfxKey {
  const key = String(genre || "").toLowerCase();
  const isLast = index === total - 1;
  if (index === 0) return "impact";
  if (isLast) return "riser";
  if (key.includes("tech")) return index % 2 === 0 ? "glitch" : "whoosh";
  if (key.includes("motiv")) return index % 2 === 0 ? "chime" : "whoosh";
  if (key.includes("hist")) return index % 2 === 0 ? "whoosh" : "thunder";
  return index % 2 === 0 ? "heartbeat" : "whoosh";
}

const SFX_RECIPES: Record<SfxKey, { source: string; filter: string }> = {
  whoosh: {
    source: "anoisesrc=color=pink:duration=0.6:sample_rate=44100:amplitude=0.35",
    filter: "highpass=f=420,lowpass=f=4800,afade=t=in:st=0:d=0.16,afade=t=out:st=0.3:d=0.28,volume=0.7",
  },
  impact: {
    source: "sine=frequency=68:sample_rate=44100:duration=0.5",
    filter: "afade=t=in:st=0:d=0.012,afade=t=out:st=0.07:d=0.42,volume=0.95",
  },
  riser: {
    source: "aevalsrc=exprs=0.22*sin(2*PI*(160*t+520*t*t)):duration=0.85:sample_rate=44100",
    filter: "afade=t=in:st=0:d=0.02,afade=t=out:st=0.6:d=0.24,volume=0.8",
  },
  heartbeat: {
    source: "sine=frequency=56:sample_rate=44100:duration=0.68",
    filter: "tremolo=frequency=4.6:depth=0.55,afade=t=in:st=0:d=0.04,afade=t=out:st=0.4:d=0.26,volume=0.85",
  },
  glitch: {
    source: "anoisesrc=color=white:duration=0.24:sample_rate=44100:amplitude=0.32",
    filter: "highpass=f=900,lowpass=f=6200,tremolo=frequency=19:depth=0.8,afade=t=out:st=0.07:d=0.16,volume=0.6",
  },
  chime: {
    source: "sine=frequency=880:sample_rate=44100:duration=0.75",
    filter: "afade=t=in:st=0:d=0.02,afade=t=out:st=0.18:d=0.55,volume=0.55",
  },
  thunder: {
    source: "anoisesrc=color=pink:duration=1.1:sample_rate=44100:amplitude=0.5",
    filter: "lowpass=f=260,afade=t=in:st=0:d=0.05,afade=t=out:st=0.32:d=0.76,volume=1.0",
  },
  sparkle: {
    source: "sine=frequency=1320:sample_rate=44100:duration=0.55",
    filter: "tremolo=frequency=11:depth=0.45,afade=t=in:st=0:d=0.02,afade=t=out:st=0.2:d=0.34,volume=0.5",
  },
};

async function buildSfxTrack(params: {
  tmpDir: string;
  totalDuration: number;
  scenes: Array<{ durationSec: number; sfx?: string }>;
  viralGenre?: string;
  enabled: boolean;
}): Promise<string | null> {
  if (!params.enabled) return null;
  const total = params.totalDuration;
  const cues: Array<{ file: string; delayMs: number }> = [];
  let cursor = 0;

  for (let i = 0; i < params.scenes.length; i++) {
    const scene = params.scenes[i];
    const explicit = normalizeSfxKey(scene.sfx);
    const key = explicit || (params.viralGenre ? defaultSfxForGenre(params.viralGenre, i, params.scenes.length) : null);
    const sceneStart = cursor;
    cursor += scene.durationSec;
    if (!key) continue;
    const recipe = SFX_RECIPES[key];
    if (!recipe) continue;
    const cuePath = path.join(params.tmpDir, `sfx_cue_${i}.wav`);
    try {
      await runFfmpeg(
        [
          "-y",
          "-f",
          "lavfi",
          "-i",
          recipe.source,
          "-af",
          recipe.filter,
          "-ar",
          "44100",
          "-ac",
          "2",
          "-c:a",
          "pcm_s16le",
          cuePath,
        ],
        20000
      );
      if (fs.existsSync(cuePath) && fs.statSync(cuePath).size > 512) {
        const leadMs = key === "whoosh" ? 120 : 0;
        cues.push({ file: cuePath, delayMs: Math.max(0, Math.round(sceneStart * 1000 - leadMs)) });
      }
    } catch {
      // A failed subtle SFX cue must never block the main video render.
    }
  }

  if (cues.length === 0) return null;
  const sfxPath = path.join(params.tmpDir, "sfx_track.wav");
  const fadeOutStart = Math.max(0, total - 0.8).toFixed(2);
  const args: string[] = ["-y"];
  const parts: string[] = [];
  cues.forEach((cue, i) => {
    args.push("-i", cue.file);
    parts.push(`[${i}:a]adelay=${cue.delayMs}|${cue.delayMs}[s${i}]`);
  });
  const labels = cues.map((_, i) => `[s${i}]`).join("");
  const mix = cues.length > 1 ? `${labels}amix=inputs=${cues.length}:duration=longest:normalize=0` : `${labels}anull`;
  parts.push(
    `${mix},apad=whole_dur=${total.toFixed(2)},atrim=0:${total.toFixed(2)},aresample=44100,afade=t=in:st=0:d=0.05,afade=t=out:st=${fadeOutStart}:d=0.7[aout]`
  );
  args.push("-filter_complex", parts.join(";"), "-map", "[aout]", "-ar", "44100", "-ac", "2", "-c:a", "pcm_s16le", sfxPath);

  try {
    await runFfmpeg(args, 60000);
    if (fs.existsSync(sfxPath) && fs.statSync(sfxPath).size > 512) return sfxPath;
  } catch {
    // ignore SFX track failure
  }
  return null;
}

export async function renderStudioMp4(input: StudioRenderInput): Promise<StudioRenderResult> {
  const startedAt = Date.now();
  const scenesIn = Array.isArray(input.scenes) ? input.scenes.slice(0, 6) : [];
  if (scenesIn.length === 0) {
    throw new Error("At least one scene is required to render an MP4.");
  }

  const resolution: "1080p" | "4k" = input.resolution === "4k" ? "4k" : "1080p";
  const aspectRatio = input.aspectRatio === "9:16" || input.aspectRatio === "1:1" ? input.aspectRatio : "16:9";
  const fps = input.fps === 60 ? 60 : 30;
  const { width, height } = dimensionsFor(resolution, aspectRatio);

  // Short-form viral reels can run up to 60s (up to 6 scenes); keep enough room for full narration + loop ending.
  let remaining = 60;
  const scenes = scenesIn
    .map((s) => ({
      ...s,
      durationSec: Math.max(1.5, Math.min(20, Number(s.durationSec) || 4)),
    }))
    .filter((s) => {
      if (remaining <= 0.4) return false;
      s.durationSec = Math.round(Math.min(s.durationSec, remaining) * 10) / 10;
      remaining -= s.durationSec;
      return s.durationSec >= 1;
    });
  if (scenes.length === 0) throw new Error("Scene durations are invalid.");

  const outputDir = path.resolve(input.outputDir);
  const assetsDir = path.resolve(input.assetsDir);
  if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true });
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "empire-studio-mp4-"));

  const language: "malayalam" | "english" | "bilingual" =
    input.language === "english"
      ? "english"
      : input.language === "malayalam"
      ? "malayalam"
      : input.language === "bilingual"
      ? "bilingual"
      : "bilingual";
  const subtitlesEnabled = input.subtitlesEnabled !== false;
  const sfxEnabled = input.sfxEnabled !== false;
  const accentHex = input.accentHex;

  // Bundled fonts in public/fonts make Malayalam + English libass rendering deterministic.
  // The static ffmpeg build needs an explicit fontconfig file because the VM has no system fonts.
  const fontsDir = path.resolve(process.cwd(), "public", "fonts");
  const hasBundledFonts =
    fs.existsSync(path.join(fontsDir, "NotoSansMalayalam.ttf")) && fs.existsSync(path.join(fontsDir, "Poppins-Black.ttf"));
  let clipEnv: NodeJS.ProcessEnv | undefined;
  if (hasBundledFonts) {
    try {
      const fcCache = path.join(tmpDir, "fc-cache");
      fs.mkdirSync(fcCache, { recursive: true });
      const fontsConf = path.join(tmpDir, "fonts.conf");
      fs.writeFileSync(
        fontsConf,
        `<?xml version="1.0"?>\n<!DOCTYPE fontconfig SYSTEM "fonts.dtd">\n<fontconfig><dir>${escapeXmlText(
          fontsDir
        )}</dir><cachedir>${escapeXmlText(fcCache)}</cachedir></fontconfig>\n`,
        "utf8"
      );
      clipEnv = { ...process.env, FONTCONFIG_FILE: fontsConf };
    } catch {
      clipEnv = undefined;
    }
  }
  let hasSubtitles = false;
  // Crossfade duration is decided up front so each non-final clip can carry a short
  // overlap tail. That keeps the final video length exactly equal to the sum of scene
  // durations, so concatenated narration, SFX and burned subtitles stay in sync.
  const fade = scenes.length > 1 ? Math.min(0.55, Math.min(...scenes.map((s) => s.durationSec)) * 0.25) : 0;

  try {
    // 1. Render each scene clip with Ken Burns motion + burned viral pop-up subtitles
    const sceneClipPaths: string[] = [];
    for (let i = 0; i < scenes.length; i++) {
      const scene = scenes[i];
      const imagePath = await resolveSceneImage(scene, i, tmpDir, assetsDir, outputDir);
      const clipPath = path.join(tmpDir, `clip_${i}.mp4`);
      const clipDuration = scene.durationSec + (i < scenes.length - 1 ? fade : 0);

      const extraFilters: string[] = [];
      if (subtitlesEnabled) {
        const primaryText =
          language === "english"
            ? cleanSubtitleText(scene.subtitleEn || scene.subtitle || scene.narrationEn || scene.subtitleMl || scene.narrationMl || scene.narration)
            : cleanSubtitleText(scene.subtitleMl || scene.subtitle || scene.narrationMl || scene.narration || scene.narrationEn);
        const secondaryText =
          language === "bilingual"
            ? cleanSubtitleText(scene.subtitleEn || scene.narrationEn || "")
            : "";
        if (primaryText || secondaryText) {
          const assPath = path.join(tmpDir, `sub_${i}.ass`);
          const written = writeViralAssFile({
            filePath: assPath,
            primaryText,
            secondaryText,
            durationSec: scene.durationSec,
            width,
            height,
            accentHex,
            primaryIsEnglish: language === "english",
          });
          if (written && hasBundledFonts) {
            extraFilters.push(
              `ass=filename='${escapeFilterPath(assPath)}':fontsdir='${escapeFilterPath(fontsDir)}'`
            );
            hasSubtitles = true;
          }
        }
      }

      const filter = kenBurnsFilter(width, height, fps, clipDuration, scene.cameraMotion, extraFilters);
      await runFfmpeg(
        [
          "-y",
          "-loop",
          "1",
          "-i",
          imagePath,
          "-vf",
          filter,
          "-t",
          clipDuration.toFixed(2),
          "-an",
          "-c:v",
          "libx264",
          "-preset",
          "ultrafast",
          "-crf",
          "20",
          "-pix_fmt",
          "yuv420p",
          clipPath,
        ],
        240000,
        extraFilters.length ? clipEnv : undefined
      );
      sceneClipPaths.push(clipPath);
    }

    // 2. Combine clips with crossfade transitions.
    // Each transition starts exactly at the next scene's audio/subtitle start time;
    // the previous clip's extra tail supplies the fade-out frames without losing duration.
    const videoOnlyPath = path.join(tmpDir, "video_only.mp4");
    let totalVideoDuration = scenes.reduce((acc, s) => acc + s.durationSec, 0);

    if (scenes.length === 1) {
      fs.copyFileSync(sceneClipPaths[0], videoOnlyPath);
    } else {
      const inputs: string[] = [];
      sceneClipPaths.forEach((clip) => inputs.push("-i", clip));
      const filterParts: string[] = [];
      sceneClipPaths.forEach((_, i) => {
        filterParts.push(`[${i}:v]fps=${fps}[v${i}]`);
      });
      const transitions = ["fade", "smoothleft", "fadeblack", "smoothright", "circleopen"];
      let currentLabel = "v0";
      let sceneStart = scenes[0].durationSec;
      for (let i = 1; i < scenes.length; i++) {
        const offset = sceneStart;
        const outLabel = `x${i}`;
        filterParts.push(
          `[${currentLabel}][v${i}]xfade=transition=${transitions[(i - 1) % transitions.length]}:duration=${fade.toFixed(2)}:offset=${offset.toFixed(2)}[${outLabel}]`
        );
        currentLabel = outLabel;
        sceneStart += scenes[i].durationSec;
      }
      totalVideoDuration = sceneStart;
      await runFfmpeg([
        "-y",
        ...inputs,
        "-filter_complex",
        filterParts.join(";"),
        "-map",
        `[${currentLabel}]`,
        "-an",
        "-r",
        String(fps),
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "21",
        "-pix_fmt",
        "yuv420p",
        videoOnlyPath,
      ]);
    }
    totalVideoDuration = Math.round(totalVideoDuration * 10) / 10;

    // 3. Build synced Malayalam voiceover track
    const voicePath = path.join(tmpDir, "voice.wav");
    let hasVoiceover = false;

    const singleVoiceSource = await resolveAudioSource(
      { dataUrl: input.voiceoverDataUrl, base64: input.voiceoverBase64, url: input.voiceoverUrl },
      tmpDir,
      "voice_single",
      assetsDir,
      outputDir
    );

    if (singleVoiceSource) {
      await runFfmpeg([
        "-y",
        "-i",
        singleVoiceSource,
        "-af",
        `apad=whole_dur=${totalVideoDuration.toFixed(2)},atrim=0:${totalVideoDuration.toFixed(2)},aresample=44100`,
        "-ac",
        "2",
        "-c:a",
        "pcm_s16le",
        voicePath,
      ]);
      hasVoiceover = true;
    } else {
      const sceneAudioFiles: string[] = [];
      let anySceneAudio = false;
      for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        const dur = scene.durationSec;
        const outWav = path.join(tmpDir, `scene_voice_${i}.wav`);
        let sourcePath = await resolveAudioSource(
          { dataUrl: scene.audioDataUrl, base64: scene.audioBase64, url: scene.audioUrl },
          tmpDir,
          `scene_audio_${i}`,
          assetsDir,
          outputDir
        );

        if (!sourcePath) {
          const narration = (
            language === "english"
              ? scene.narrationEn || scene.narration || scene.narrationMl || ""
              : scene.narrationMl || scene.narration || scene.narrationEn || ""
          ).trim();
          if (narration) {
            try {
              const generated = await generateMalayalamVoiceover({
                text: narration,
                language,
                gender: input.voiceGender,
                voice: input.voice,
                mood: input.mood,
                assetsDir,
              });
              const buf = Buffer.from(generated.audioBase64, "base64");
              const ext = generated.mimeType.includes("mpeg") ? ".mp3" : ".wav";
              sourcePath = path.join(tmpDir, `scene_generated_${i}${ext}`);
              fs.writeFileSync(sourcePath, buf);
            } catch {
              sourcePath = null;
            }
          }
        }

        if (sourcePath) {
          // Opening hook: keep the exported hook close to 3s without cutting speech.
          // If narration is longer than the hook slot, gently speed it up to fit the full sentence.
          const isHookScene = i === 0 || Boolean(scene.isHook);
          let audioFilter = `apad=whole_dur=${dur.toFixed(2)},atrim=0:${dur.toFixed(2)},aresample=44100`;
          if (isHookScene) {
            const sourceDuration = await probeMediaDuration(sourcePath);
            if (sourceDuration && sourceDuration > dur + 0.05) {
              const speed = sourceDuration / Math.max(1.5, dur);
              audioFilter = `${buildAtempoChain(speed)},apad=whole_dur=${dur.toFixed(2)},atrim=0:${dur.toFixed(2)},aresample=44100`;
            }
          }
          await runFfmpeg([
            "-y",
            "-i",
            sourcePath,
            "-af",
            audioFilter,
            "-ac",
            "2",
            "-c:a",
            "pcm_s16le",
            outWav,
          ]);
          anySceneAudio = true;
        } else {
          await runFfmpeg([
            "-y",
            "-f",
            "lavfi",
            "-i",
            "anullsrc=r=44100:cl=stereo",
            "-t",
            dur.toFixed(2),
            "-c:a",
            "pcm_s16le",
            outWav,
          ]);
        }
        sceneAudioFiles.push(outWav);
      }

      if (anySceneAudio) {
        const listPath = path.join(tmpDir, "voice_concat.txt");
        fs.writeFileSync(
          listPath,
          sceneAudioFiles.map((fp) => `file '${fp.replace(/'/g, "'\\''")}'`).join("\n") + "\n",
          "utf8"
        );
        await runFfmpeg([
          "-y",
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          listPath,
          "-ar",
          "44100",
          "-ac",
          "2",
          "-c:a",
          "pcm_s16le",
          voicePath,
        ]);
        hasVoiceover = true;
      }
    }

    // 4. Build BGM track (uploaded or ambient harmonic synth bed)
    const bgmPath = path.join(tmpDir, "bgm.wav");
    const bgmVolume = Math.max(0, Math.min(1, Number.isFinite(Number(input.bgmVolume)) ? Number(input.bgmVolume) : 0.25));
    const fadeOutStart = Math.max(0, totalVideoDuration - 1.2).toFixed(2);
    const bgmSource = await resolveAudioSource(
      { dataUrl: input.bgmDataUrl, base64: input.bgmBase64, url: input.bgmUrl },
      tmpDir,
      "bgm_upload",
      assetsDir,
      outputDir
    );

    if (bgmSource) {
      await runFfmpeg([
        "-y",
        "-stream_loop",
        "-1",
        "-i",
        bgmSource,
        "-t",
        totalVideoDuration.toFixed(2),
        "-af",
        `aresample=44100,afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart}:d=1.2`,
        "-ac",
        "2",
        "-c:a",
        "pcm_s16le",
        bgmPath,
      ]);
    } else {
      const bedVol = Math.max(0.02, Math.min(0.16, bgmVolume * 0.55)).toFixed(3);
      await runFfmpeg([
        "-y",
        "-f",
        "lavfi",
        "-i",
        `sine=frequency=110:sample_rate=44100:duration=${totalVideoDuration.toFixed(2)}`,
        "-f",
        "lavfi",
        "-i",
        `sine=frequency=164.81:sample_rate=44100:duration=${totalVideoDuration.toFixed(2)}`,
        "-f",
        "lavfi",
        "-i",
        `sine=frequency=220:sample_rate=44100:duration=${totalVideoDuration.toFixed(2)}`,
        "-filter_complex",
        `[0:a][1:a][2:a]amix=inputs=3:duration=shortest:normalize=0,lowpass=f=680,volume=${bedVol},afade=t=in:st=0:d=0.8,afade=t=out:st=${fadeOutStart}:d=1.2[aout]`,
        "-map",
        "[aout]",
        "-ar",
        "44100",
        "-ac",
        "2",
        "-c:a",
        "pcm_s16le",
        bgmPath,
      ]);
    }

    // 5. Build subtle scene SFX track (generated locally, placed at scene starts)
    const sfxPath = await buildSfxTrack({
      tmpDir,
      totalDuration: totalVideoDuration,
      scenes,
      viralGenre: input.viralGenre,
      enabled: sfxEnabled,
    });
    const hasSfx = Boolean(sfxPath);

    // 6. Final mux: video + voiceover + BGM (sidechain-ducked under voice) + subtle SFX
    const fileName = `studio_${resolution}_${Date.now()}_${crypto.randomBytes(3).toString("hex")}.mp4`;
    const finalPath = path.join(outputDir, fileName);
    const muxArgs: string[] = ["-y", "-i", videoOnlyPath];
    const muxFilters: string[] = [];
    const mixLabels: string[] = [];
    let voiceIdx = -1;
    let bgmIdx = -1;
    let sfxIdx = -1;

    if (hasVoiceover) {
      muxArgs.push("-i", voicePath);
      voiceIdx = 1;
    }
    muxArgs.push("-i", bgmPath);
    bgmIdx = muxArgs.filter((a) => a === "-i").length - 1;
    if (hasSfx && sfxPath) {
      muxArgs.push("-i", sfxPath);
      sfxIdx = muxArgs.filter((a) => a === "-i").length - 1;
    }

    // Uploaded BGM uses bgmVolume; generated ambient bed is already scaled to bedVol.
    const bgmGain = bgmSource ? Math.max(0.05, Math.min(1, bgmVolume)) : 1;
    if (hasVoiceover) {
      muxFilters.push(`[${voiceIdx}:a]volume=1.0,asplit=2[voice][voiceKey]`);
      muxFilters.push(`[${bgmIdx}:a]volume=${bgmGain.toFixed(3)}[bgmPre]`);
      muxFilters.push(
        `[bgmPre][voiceKey]sidechaincompress=threshold=0.025:ratio=8:attack=20:release=320:makeup=1[bgmDuck]`
      );
      mixLabels.push("[voice]", "[bgmDuck]");
    } else {
      muxFilters.push(`[${bgmIdx}:a]volume=${bgmGain.toFixed(3)}[bgmOut]`);
      mixLabels.push("[bgmOut]");
    }
    if (hasSfx && sfxIdx >= 0) {
      muxFilters.push(`[${sfxIdx}:a]volume=1.0[sfx]`);
      mixLabels.push("[sfx]");
    }
    if (mixLabels.length > 1) {
      muxFilters.push(
        `${mixLabels.join("")}amix=inputs=${mixLabels.length}:duration=first:normalize=0[aout]`
      );
    } else {
      muxFilters.push(`${mixLabels[0]}anull[aout]`);
    }

    muxArgs.push(
      "-filter_complex",
      muxFilters.join(";"),
      "-map",
      "0:v:0",
      "-map",
      "[aout]",
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-ar",
      "44100",
      "-t",
      totalVideoDuration.toFixed(2),
      "-movflags",
      "+faststart",
      finalPath
    );
    await runFfmpeg(muxArgs);

    const stat = fs.statSync(finalPath);
    return {
      success: true,
      fileName,
      url: `/api/video/files/${fileName}`,
      downloadUrl: `/api/video/files/${fileName}`,
      durationSec: totalVideoDuration,
      width,
      height,
      fps,
      resolution,
      aspectRatio,
      sceneCount: scenes.length,
      fileSizeBytes: stat.size,
      hasVoiceover,
      hasBgm: true,
      hasSubtitles,
      hasSfx,
      bgmDucked: hasVoiceover,
      engine: "ffmpeg",
      renderingMs: Date.now() - startedAt,
    };
  } finally {
    try {
      if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup failure
    }
  }
}
