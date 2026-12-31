// File: core/vision/gemini_video_media.ts
/**
 * Empire OS // AI Video Studio Media Engine (Free-Tier Gemini Audio & Custom SVG Scene Art)
 *
 * 1. Crystal-Clear Malayalam Voiceover (`gemini-3.8-flash-lite-tts` on `v1beta` via `audioAi`)
 *    -> Returns native 24kHz 16-bit WAV audio (`audio/wav`) with natural Malayalam pronunciation
 *       plus phrase segments for resilient multi-segment fallback.
 * 2. Rich Custom 9:16 SVG Vector Illustrations (`gemini-3.5-flash-lite` / `gemini-helium` via Interactions API)
 *    -> Generates bespoke layered SVG vector scenes + detects scene `animationType`
 *       so the HTML5 Canvas renders live 60 FPS animated actors & effects on top.
 */

import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { GoogleGenAI } from "@google/genai";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import { sanitizeSpokenNarration } from "./malayalam_story_planner";

const execFileAsync = promisify(execFile);

// Dedicated module-scope v1beta client for Gemini 3.8 TTS (per @google/genai guidelines)
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Shared default client for free-tier Gemini SVG scene generation
const textAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

export type SceneMood = "horror" | "comedy" | "emotional";
export type CameraMotionType =
  | "ORBITAL"
  | "WARP"
  | "RADAR"
  | "CINEMATIC_PAN"
  | "ZOOM_IN"
  | "PAN_LEFT";

export type SceneAnimationType =
  | "school"
  | "basketball"
  | "karate"
  | "skating"
  | "classroom"
  | "horror"
  | "comedy"
  | "emotional";

export type JarvisVoiceName = "Charon" | "Puck" | "Kore" | "Aoede" | "Fenrir" | "Zephyr";

export interface TtsGenerationResult {
  audioBase64: string;
  mimeType: string;
  audioDataUrl: string;
  model: string;
  voice?: string;
  language?: string;
  segments: string[];
  cached?: boolean;
}

export interface SceneIllustrationResult {
  svgMarkup: string;
  svgDataUrl: string;
  model: string;
  usedFallback: boolean;
  animationType: SceneAnimationType;
}

function hasValidGeminiKey(): boolean {
  const k = process.env.GEMINI_API_KEY;
  return Boolean(k && k !== "MY_GEMINI_API_KEY" && k.trim().length > 10);
}

/**
 * Splits Malayalam/English narration into crisp spoken clauses and adds gentle pause markers
 * so neural TTS pronounces complex Malayalam compound words naturally.
 */
export function splitMalayalamSegments(rawText: string): string[] {
  const clean = (rawText || "")
    .replace(/\s+/g, " ")
    .trim();
  if (!clean) return [];

  const parts = clean
    .split(/(?<=[.!?।,])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length > 1) return parts;

  // If a single long Malayalam sentence > 65 chars without commas, break near natural middle word
  if (clean.length > 65) {
    const words = clean.split(" ");
    if (words.length >= 6) {
      const mid = Math.ceil(words.length / 2);
      return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
    }
  }
  return [clean];
}

function normalizeMalayalamForTts(rawText: string): string {
  const segments = splitMalayalamSegments(rawText);
  return segments.join(", ");
}

export function inferSceneAnimationType(
  sceneTitle: string,
  visualPrompt: string,
  mood: SceneMood = "emotional"
): SceneAnimationType {
  const combined = `${sceneTitle} ${visualPrompt}`.toLowerCase();
  if (/basketball|hoop|court|dribble|dunk|ബാസ്കറ്റ്/.test(combined)) return "basketball";
  if (/karate|martial|dojo|kick|punch|taekwondo|കരാട്ടെ/.test(combined)) return "karate";
  if (/skat|roller|skate|rink|wheel|സ്കേറ്റ്/.test(combined)) return "skating";
  if (/class|study|book|teacher|chalkboard|desk|learn|ക്ലാസ്സ്/.test(combined)) return "classroom";
  if (/school|campus|building|flag|gate|yard|cloud|bird|സ്കൂൾ|വിദ്യാലയം/.test(combined)) return "school";
  if (mood === "horror" || /ghost|haunted|moon|night|tharavadu|rain|ഭയം/.test(combined)) return "horror";
  if (mood === "comedy" || /laugh|funny|tea|comedy|കോമഡി/.test(combined)) return "comedy";
  return "emotional";
}

function splitTranslateTtsChunks(text: string, maxLen = 170): string[] {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const sentences = splitMalayalamSegments(clean);
  const chunks: string[] = [];
  let current = "";

  for (const seg of sentences) {
    if (seg.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      const words = seg.split(" ");
      let buf = "";
      for (const w of words) {
        const next = buf ? `${buf} ${w}` : w;
        if (next.length > maxLen && buf) {
          chunks.push(buf);
          buf = w;
        } else {
          buf = next;
        }
      }
      if (buf) chunks.push(buf);
      continue;
    }

    const candidate = current ? `${current}, ${seg}` : seg;
    if (candidate.length <= maxLen) {
      current = candidate;
    } else {
      if (current) chunks.push(current);
      current = seg;
    }
  }
  if (current) chunks.push(current);
  return chunks.filter(Boolean);
}

/**
 * Keyless free neural TTS fallback (supports both Malayalam `ml` and Indian English `en`)
 * converted to 24kHz mono WAV via ffmpeg so WebAudio AnalyserNode always receives clean audio.
 */
async function generateFreeNeuralMalayalamTtsFallback(
  spokenText: string,
  segments: string[],
  targetLang: "ml" | "en" = "ml"
): Promise<TtsGenerationResult> {
  const chunks = splitTranslateTtsChunks(spokenText, 170);
  if (chunks.length === 0) {
    throw new Error("Empty text for neural fallback TTS.");
  }

  const mp3Buffers: Buffer[] = [];
  for (const chunk of chunks.slice(0, 6)) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(
      chunk
    )}&tl=${targetLang}&client=tw-ob`;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const resp = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
          Referer: "https://translate.google.com/",
        },
        signal: controller.signal,
      });
      if (!resp.ok) {
        throw new Error(`Translate TTS HTTP ${resp.status}`);
      }
      const arr = await resp.arrayBuffer();
      const buf = Buffer.from(arr);
      if (buf.length < 256) {
        throw new Error("Translate TTS returned empty audio buffer");
      }
      mp3Buffers.push(buf);
    } finally {
      clearTimeout(timer);
    }
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "empire-tts-"));
  try {
    const partFiles: string[] = [];
    mp3Buffers.forEach((buf, idx) => {
      const fp = path.join(tmpDir, `part_${idx}.mp3`);
      fs.writeFileSync(fp, buf);
      partFiles.push(fp);
    });

    const outWavPath = path.join(tmpDir, "merged.wav");
    if (partFiles.length === 1) {
      await execFileAsync(
        "ffmpeg",
        ["-y", "-i", partFiles[0], "-ar", "24000", "-ac", "1", "-c:a", "pcm_s16le", outWavPath],
        { timeout: 10000 }
      );
    } else {
      const listPath = path.join(tmpDir, "concat.txt");
      fs.writeFileSync(
        listPath,
        partFiles.map((fp) => `file '${fp.replace(/'/g, "'\\''")}'`).join("\n"),
        "utf8"
      );
      await execFileAsync(
        "ffmpeg",
        [
          "-y",
          "-f",
          "concat",
          "-safe",
          "0",
          "-i",
          listPath,
          "-ar",
          "24000",
          "-ac",
          "1",
          "-c:a",
          "pcm_s16le",
          outWavPath,
        ],
        { timeout: 12000 }
      );
    }

    const wavBuf = fs.readFileSync(outWavPath);
    const wavB64 = wavBuf.toString("base64");
    return {
      audioBase64: wavB64,
      mimeType: "audio/wav",
      audioDataUrl: `data:audio/wav;base64,${wavB64}`,
      model: targetLang === "ml" ? "neural-malayalam-tts" : "neural-english-tts",
      language: targetLang === "ml" ? "ml-IN" : "en-IN",
      segments,
    };
  } catch {
    const firstB64 = mp3Buffers[0].toString("base64");
    return {
      audioBase64: firstB64,
      mimeType: "audio/mpeg",
      audioDataUrl: `data:audio/mpeg;base64,${firstB64}`,
      model: targetLang === "ml" ? "neural-malayalam-tts-mp3" : "neural-english-tts-mp3",
      language: targetLang === "ml" ? "ml-IN" : "en-IN",
      segments,
    };
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  }
}

// Per-model rate-limit cooldown so a 429 quota error doesn't stall every TTS request for 30s
const ttsModelCooldownUntil = new Map<string, number>();
const jarvisTtsCache = new Map<string, TtsGenerationResult>();
const MAX_JARVIS_TTS_CACHE = 40;

function isModelOnCooldown(model: string): boolean {
  const until = ttsModelCooldownUntil.get(model) || 0;
  return Date.now() < until;
}

function recordModelCooldownIfRateLimited(model: string, err: any) {
  const msg = String(err?.message || err || "");
  if (/\b429\b|rate limit|quota|resource_exhausted/i.test(msg)) {
    // Cool down for 5 minutes after a 429 quota limit
    ttsModelCooldownUntil.set(model, Date.now() + 5 * 60 * 1000);
  }
}

function cleanJarvisTextForNeuralSpeech(raw: string): string {
  const stripped = (raw || "")
    .replace(/```[\s\S]*?```/g, " Code snippet is ready on your screen. ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]+\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s+/gm, "")
    .replace(/^\s*[-*+•]\s+/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/[*_~`|]+/g, "")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s*[•·—–]\s*/g, ", ")
    .replace(/[\n\r]+/g, ". ")
    .replace(/\.{2,}/g, ".")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (stripped.length <= 780) return stripped;
  // Truncate cleanly at a sentence boundary to keep voice replies crisp and snappy
  const sliced = stripped.slice(0, 780);
  const lastStop = Math.max(sliced.lastIndexOf("."), sliced.lastIndexOf("?"), sliced.lastIndexOf("!"), sliced.lastIndexOf("।"));
  return lastStop > 180 ? sliced.slice(0, lastStop + 1) : sliced;
}

/**
 * High-clarity Neural AI Voice for Jarvis powered by Gemini native audio TTS
 * (`gemini-3.8-flash-tts` primary for all 4 natural voices: Charon, Puck, Kore, Aoede;
 * `gemini-3.8-flash-lite-tts` fallback; free neural speech fallback on quota exhaustion).
 */
export async function generateJarvisNeuralTts(params: {
  text: string;
  voice?: JarvisVoiceName;
  language?: "auto" | "ml-IN" | "en-IN" | "en-US";
  style?: string;
}): Promise<TtsGenerationResult> {
  const cleanText = cleanJarvisTextForNeuralSpeech(params.text || "");
  if (!cleanText) {
    throw new Error("Text is required for Jarvis neural voice.");
  }

  const allowedVoices = new Set<JarvisVoiceName>(["Charon", "Puck", "Kore", "Aoede", "Fenrir", "Zephyr"]);
  const voice: JarvisVoiceName =
    params.voice && allowedVoices.has(params.voice) ? params.voice : "Charon";

  const containsMalayalam = /[\u0D00-\u0D7F]/.test(cleanText);
  const resolvedLang: "ml-IN" | "en-IN" =
    params.language === "ml-IN"
      ? "ml-IN"
      : params.language === "en-IN" || params.language === "en-US"
      ? containsMalayalam
        ? "ml-IN"
        : "en-IN"
      : containsMalayalam
      ? "ml-IN"
      : "en-IN";

  const cacheKey = `${voice}|${resolvedLang}|${cleanText}`;
  const cached = jarvisTtsCache.get(cacheKey);
  if (cached) {
    return { ...cached, cached: true };
  }

  const segments = splitMalayalamSegments(cleanText);
  const spokenText = segments.join(", ");

  const voicePersonaStyle =
    params.style ||
    (voice === "Charon"
      ? "Calm, deep, composed, intelligent AI butler voice like a futuristic personal assistant with crisp natural pauses and warm clarity"
      : voice === "Puck"
      ? "Clear, lively, confident, helpful male AI companion with natural conversational pacing and expressive clarity"
      : voice === "Aoede"
      ? "Soft, articulate, graceful, warm female AI assistant with fluent natural intonation and calm pauses"
      : "Warm, clear, reassuring, natural female AI assistant with human conversational cadence");

  const fullStyle =
    resolvedLang === "ml-IN"
      ? `${voicePersonaStyle}. Speak fluently and naturally in Kerala Malayalam (ml-IN) with accurate pronunciation of any English terms.`
      : `${voicePersonaStyle}. Speak fluently and naturally with clear pronunciation and smooth human intonation.`;

  let lastErr: any;
  if (hasValidGeminiKey()) {
    // Prefer gemini-3.8-flash-tts (all 4 voices verified working) then lite TTS
    const ttsModels = ["gemini-3.8-flash-tts", "gemini-3.8-flash-lite-tts"];
    for (const model of ttsModels) {
      if (isModelOnCooldown(model)) continue;
      let timer: NodeJS.Timeout | undefined;
      try {
        const interaction = await Promise.race([
          audioAi.interactions.create({
            model,
            input: [
              {
                type: "text",
                text: spokenText,
                annotations: [
                  {
                    type: "speech_metadata",
                    style: fullStyle,
                  },
                ],
              },
            ],
            response_format: { type: "audio" },
            generation_config: {
              speech_config: [
                {
                  language: resolvedLang,
                  voice,
                },
              ],
            },
            store: false,
          } as any),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error(`Jarvis TTS timeout (${model})`)), 14000);
          }),
        ]);
        if (timer) clearTimeout(timer);

        const audio = (interaction as any)?.output_audio;
        if (!audio?.data) {
          throw new Error(`Jarvis TTS (${model}) returned empty audio payload.`);
        }

        const mimeType = audio.mime_type || "audio/wav";
        const result: TtsGenerationResult = {
          audioBase64: audio.data,
          mimeType,
          audioDataUrl: `data:${mimeType};base64,${audio.data}`,
          model,
          voice,
          language: resolvedLang,
          segments,
        };
        if (jarvisTtsCache.size >= MAX_JARVIS_TTS_CACHE) {
          const oldest = jarvisTtsCache.keys().next().value;
          if (oldest) jarvisTtsCache.delete(oldest);
        }
        jarvisTtsCache.set(cacheKey, result);
        return result;
      } catch (err: any) {
        if (timer) clearTimeout(timer);
        lastErr = err;
        recordModelCooldownIfRateLimited(model, err);
        eventBusService.emitLog(
          "JARVIS_NEURAL_TTS",
          `Model ${model} (${voice}) fallback trigger: ${String(err?.message || err).slice(0, 140)}`,
          LogLevel.INFO
        );
      }
    }
  }

  try {
    const fallbackResult = await generateFreeNeuralMalayalamTtsFallback(
      spokenText,
      segments,
      resolvedLang === "ml-IN" ? "ml" : "en"
    );
    return { ...fallbackResult, voice };
  } catch (fallbackErr: any) {
    eventBusService.emitLog(
      "JARVIS_NEURAL_TTS",
      `All Jarvis TTS engines failed: ${fallbackErr?.message || lastErr?.message || "unknown"}`,
      LogLevel.WARN
    );
    throw lastErr || fallbackErr;
  }
}

/**
 * Generates crystal-clear Malayalam WAV voiceover via Gemini's free native audio TTS
 * (`gemini-3.8-flash-lite-tts` / `gemini-3.8-flash-tts`), failing fast on 429 quota limits
 * into free neural Malayalam WAV synthesis so exported videos NEVER lack spoken audio.
 */
export async function generateMalayalamTts(params: {
  text: string;
  mood?: SceneMood;
  voice?: "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr";
  style?: string;
}): Promise<TtsGenerationResult> {
  const sanitized = sanitizeSpokenNarration(params.text || "");
  const cleanText = sanitized || (params.text || "").trim();
  if (!cleanText) {
    throw new Error("Narration text is required for TTS.");
  }

  const segments = splitMalayalamSegments(cleanText);
  const spokenText = normalizeMalayalamForTts(cleanText);

  const moodStyle =
    params.style ||
    (params.mood === "horror"
      ? "Deep, atmospheric, suspenseful Kerala Malayalam storyteller with crisp consonant articulation and dramatic pauses"
      : params.mood === "comedy"
      ? "Warm, lively, cheerful Kerala Malayalam narrator with crisp articulation and expressive tone"
      : "Warm, gentle, crystal-clear Kerala Malayalam narrator speaking smoothly at a natural pace");

  const defaultVoice =
    params.voice ||
    (params.mood === "horror" ? "Charon" : params.mood === "comedy" ? "Puck" : "Kore");

  let lastErr: any;
  if (hasValidGeminiKey()) {
    const ttsModels = ["gemini-3.8-flash-lite-tts", "gemini-3.8-flash-tts"];
    for (const model of ttsModels) {
      if (isModelOnCooldown(model)) continue;
      let timer: NodeJS.Timeout | undefined;
      try {
        const interaction = await Promise.race([
          audioAi.interactions.create({
            model,
            input: [
              {
                type: "text",
                text: spokenText,
                annotations: [
                  {
                    type: "speech_metadata",
                    style: moodStyle,
                  },
                ],
              },
            ],
            response_format: { type: "audio" },
            generation_config: {
              speech_config: [
                {
                  language: "ml-IN",
                  voice: defaultVoice,
                },
              ],
            },
            store: false,
          } as any),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error(`Gemini TTS request timed out (${model})`)), 11000);
          }),
        ]);

        if (timer) clearTimeout(timer);

        const audio = (interaction as any)?.output_audio;
        if (!audio?.data) {
          throw new Error(`Gemini TTS (${model}) returned empty audio payload.`);
        }

        const mimeType = audio.mime_type || "audio/wav";
        return {
          audioBase64: audio.data,
          mimeType,
          audioDataUrl: `data:${mimeType};base64,${audio.data}`,
          model,
          segments,
        };
      } catch (err: any) {
        if (timer) clearTimeout(timer);
        lastErr = err;
        recordModelCooldownIfRateLimited(model, err);
        const msg = String(err?.message || err);
        eventBusService.emitLog(
          "VIDEO_GEMINI_TTS",
          `Gemini TTS ${model} fallback trigger: ${msg.slice(0, 140)}`,
          LogLevel.INFO
        );
      }
    }
  }

  // Seamless spoken Malayalam neural TTS WAV fallback when Gemini TTS free quota (429) or key is unavailable
  try {
    return await generateFreeNeuralMalayalamTtsFallback(spokenText, segments);
  } catch (fallbackErr: any) {
    eventBusService.emitLog(
      "VIDEO_GEMINI_TTS",
      `All Malayalam TTS providers failed: ${fallbackErr?.message || lastErr?.message || "unknown"}`,
      LogLevel.WARN
    );
    throw lastErr || fallbackErr;
  }
}

/**
 * Strips any unsafe SVG tags/attributes so rendered SVGs never execute scripts or taint canvas.
 */
function sanitizeSvgMarkup(rawSvg: string): string | null {
  const match = rawSvg.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;
  let svg = match[0];

  svg = svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*["']\s*(https?:|javascript:|data:text)[^"']*["']/gi, "")
    .trim();

  if (!/\bxmlns\s*=/.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/\bviewBox\s*=/.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg viewBox="0 0 720 1280"');
  }
  if (!/\bwidth\s*=/.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg width="720" height="1280"');
  }

  return svg;
}

function toSvgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

/**
 * Rich thematic vector illustration generator fallback when offline or rate-limited.
 */
function buildRichThematicSvgFallback(
  animationType: SceneAnimationType,
  mood: SceneMood = "emotional"
): string {
  const palette =
    mood === "horror"
      ? { skyTop: "#090d1a", skyMid: "#2b0920", skyBot: "#111827", accent: "#f43f5e", glow: "#fb7185", ground: "#0f172a" }
      : mood === "comedy"
      ? { skyTop: "#0284c7", skyMid: "#38bdf8", skyBot: "#fef08a", accent: "#f59e0b", glow: "#fde047", ground: "#15803d" }
      : { skyTop: "#0369a1", skyMid: "#38bdf8", skyBot: "#fde68a", accent: "#6366f1", glow: "#fcd34d", ground: "#16a34a" };

  let sceneElements = "";

  if (animationType === "basketball") {
    sceneElements = `
      <circle cx="130" cy="180" r="65" fill="#fef08a" opacity="0.85"/>
      <rect x="0" y="740" width="720" height="540" fill="#15803d"/>
      <polygon points="40,760 680,760 695,1220 25,1220" fill="#ea580c" stroke="#fed7aa" stroke-width="6"/>
      <circle cx="360" cy="960" r="90" fill="none" stroke="#fed7aa" stroke-width="5"/>
      <line x1="40" y1="960" x2="680" y2="960" stroke="#fed7aa" stroke-width="4" opacity="0.7"/>
      <rect x="535" y="370" width="22" height="410" fill="#334155"/>
      <rect x="430" y="275" width="185" height="130" rx="12" fill="#f8fafc" stroke="#dc2626" stroke-width="8"/>
      <rect x="488" y="328" width="72" height="56" fill="none" stroke="#dc2626" stroke-width="5"/>
      <ellipse cx="485" cy="405" rx="38" ry="9" fill="none" stroke="#ef4444" stroke-width="7"/>
      <path d="M452 410 L466 462 L504 462 L518 410" fill="none" stroke="#e2e8f0" stroke-width="3.5" stroke-dasharray="6,4"/>
      <circle cx="285" cy="610" r="35" fill="#fdba74"/>
      <path d="M256 592 Q285 566 314 592" fill="#0f172a"/>
      <rect x="255" y="646" width="60" height="96" rx="16" fill="#2563eb"/>
      <path d="M260 662 L205 618" stroke="#fdba74" stroke-width="18" stroke-linecap="round"/>
      <path d="M312 662 L378 565" stroke="#fdba74" stroke-width="18" stroke-linecap="round"/>
      <path d="M270 742 L250 835 M300 742 L334 828" stroke="#1e3a8a" stroke-width="20" stroke-linecap="round"/>
      <circle cx="145" cy="715" r="30" fill="#fed7aa"/>
      <rect x="120" y="748" width="50" height="84" rx="13" fill="#10b981"/>
      <path d="M132 832 L124 910 M158 832 L172 910" stroke="#064e3b" stroke-width="16" stroke-linecap="round"/>
    `;
  } else if (animationType === "karate") {
    sceneElements = `
      <rect x="0" y="210" width="720" height="570" fill="#fef3c7" opacity="0.28"/>
      <g stroke="#92400e" stroke-width="4" opacity="0.45">
        <line x1="180" y1="210" x2="180" y2="780"/><line x1="360" y1="210" x2="360" y2="780"/><line x1="540" y1="210" x2="540" y2="780"/>
        <line x1="0" y1="395" x2="720" y2="395"/><line x1="0" y1="585" x2="720" y2="585"/>
      </g>
      <circle cx="360" cy="410" r="145" fill="#dc2626" opacity="0.72"/>
      <rect x="0" y="780" width="720" height="500" fill="#92400e"/>
      <rect x="0" y="780" width="720" height="28" fill="#b45309"/>
      <circle cx="305" cy="545" r="37" fill="#fdba74"/>
      <path d="M270 530 Q305 500 340 530" fill="#0f172a"/>
      <rect x="270" y="534" width="70" height="10" fill="#ef4444"/>
      <polygon points="266,584 344,584 360,722 252,722" fill="#f8fafc" stroke="#cbd5e1" stroke-width="3"/>
      <rect x="260" y="672" width="90" height="16" fill="#0f172a"/>
      <path d="M285 722 L274 875" stroke="#f8fafc" stroke-width="28" stroke-linecap="round"/>
      <path d="M328 710 L488 620" stroke="#f8fafc" stroke-width="26" stroke-linecap="round"/>
      <path d="M270 610 L198 585 M342 610 L422 570" stroke="#f8fafc" stroke-width="20" stroke-linecap="round"/>
      <circle cx="525" cy="705" r="32" fill="#fed7aa"/>
      <rect x="498" y="738" width="54" height="86" rx="12" fill="#f8fafc"/>
      <rect x="502" y="795" width="46" height="12" fill="#2563eb"/>
    `;
  } else if (animationType === "skating") {
    sceneElements = `
      <rect x="0" y="640" width="720" height="220" fill="#16a34a"/>
      <circle cx="95" cy="605" r="65" fill="#15803d"/><circle cx="625" cy="595" r="72" fill="#15803d"/>
      <path d="M0 830 Q360 715 720 830 L720 1280 L0 1280 Z" fill="#334155"/>
      <path d="M0 905 Q360 790 720 905" fill="none" stroke="#fde047" stroke-width="8" stroke-dasharray="28,22"/>
      <circle cx="380" cy="545" r="37" fill="#fed7aa"/>
      <path d="M341 542 Q380 482 419 542 Z" fill="#06b6d4"/>
      <rect x="346" y="586" width="68" height="106" rx="18" fill="#ec4899"/>
      <path d="M350 612 L272 644 M410 612 L488 574" stroke="#ec4899" stroke-width="20" stroke-linecap="round"/>
      <path d="M366 688 L325 815 M396 688 L440 805" stroke="#1e293b" stroke-width="22" stroke-linecap="round"/>
      <rect x="295" y="810" width="54" height="22" rx="6" fill="#f8fafc"/>
      <circle cx="307" cy="840" r="10" fill="#22d3ee"/><circle cx="337" cy="840" r="10" fill="#22d3ee"/>
      <rect x="420" y="800" width="54" height="22" rx="6" fill="#f8fafc"/>
      <circle cx="432" cy="830" r="10" fill="#22d3ee"/><circle cx="462" cy="830" r="10" fill="#22d3ee"/>
    `;
  } else if (animationType === "classroom") {
    sceneElements = `
      <rect x="0" y="210" width="720" height="630" fill="#fef9c3" opacity="0.92"/>
      <rect x="40" y="260" width="160" height="220" rx="8" fill="#7dd3fc" stroke="#b45309" stroke-width="10"/>
      <line x1="120" y1="260" x2="120" y2="480" stroke="#b45309" stroke-width="6"/>
      <line x1="40" y1="370" x2="200" y2="370" stroke="#b45309" stroke-width="6"/>
      <polygon points="40,260 200,260 440,860 120,860" fill="#fde047" opacity="0.16"/>
      <rect x="235" y="265" width="445" height="250" rx="10" fill="#065f46" stroke="#92400e" stroke-width="14"/>
      <text x="458" y="365" fill="#ecfdf5" font-size="42" font-weight="bold" text-anchor="middle" font-family="sans-serif">അ ആ ഇ ഈ</text>
      <text x="458" y="425" fill="#fde68a" font-size="26" font-weight="bold" text-anchor="middle" font-family="sans-serif">LEARN • PLAY • GROW</text>
      <rect x="0" y="840" width="720" height="440" fill="#d97706"/>
      <circle cx="240" cy="645" r="32" fill="#fdba74"/>
      <rect x="210" y="678" width="60" height="82" rx="14" fill="#3b82f6"/>
      <circle cx="480" cy="645" r="32" fill="#fed7aa"/>
      <rect x="450" y="678" width="60" height="82" rx="14" fill="#f43f5e"/>
      <rect x="145" y="750" width="190" height="24" rx="5" fill="#78350f"/>
      <rect x="195" y="732" width="80" height="18" fill="#ffffff" stroke="#38bdf8" stroke-width="2"/>
      <rect x="385" y="750" width="190" height="24" rx="5" fill="#78350f"/>
      <rect x="435" y="732" width="80" height="18" fill="#ffffff" stroke="#fbbf24" stroke-width="2"/>
    `;
  } else if (animationType === "school") {
    sceneElements = `
      <circle cx="575" cy="195" r="68" fill="#fde047" opacity="0.92"/>
      <path d="M0 780 Q180 715 360 765 T720 755 L720 1280 L0 1280 Z" fill="#16a34a"/>
      <polygon points="270,820 450,820 570,1280 150,1280" fill="#e2e8f0"/>
      <rect x="92" y="425" width="536" height="395" rx="10" fill="#fef3c7" stroke="#d97706" stroke-width="6"/>
      <polygon points="62,435 360,255 658,435" fill="#dc2626"/>
      <circle cx="360" cy="365" r="35" fill="#ffffff" stroke="#b91c1c" stroke-width="5"/>
      <line x1="360" y1="365" x2="360" y2="342" stroke="#0f172a" stroke-width="4"/>
      <line x1="360" y1="365" x2="378" y2="365" stroke="#0f172a" stroke-width="4"/>
      <rect x="135" y="490" width="76" height="92" rx="6" fill="#38bdf8" stroke="#78350f" stroke-width="5"/>
      <rect x="509" y="490" width="76" height="92" rx="6" fill="#38bdf8" stroke="#78350f" stroke-width="5"/>
      <rect x="292" y="645" width="136" height="175" rx="8" fill="#92400e"/>
      <rect x="242" y="532" width="236" height="46" rx="8" fill="#1e3a8a"/>
      <text x="360" y="562" fill="#fde047" font-size="22" font-weight="bold" text-anchor="middle" font-family="sans-serif">VIDYALAYAM SCHOOL</text>
      <rect x="42" y="665" width="28" height="155" fill="#78350f"/>
      <circle cx="56" cy="630" r="68" fill="#15803d"/>
      <rect x="650" y="665" width="28" height="155" fill="#78350f"/>
      <circle cx="664" cy="630" r="68" fill="#15803d"/>
    `;
  } else if (animationType === "horror") {
    sceneElements = `
      <circle cx="520" cy="270" r="90" fill="#ffe4e6" opacity="0.88"/>
      <path d="M90 830 L90 560 L240 450 L480 450 L630 560 L630 830 Z" fill="#090d16" stroke="#881337" stroke-width="4"/>
      <polygon points="150,470 360,330 570,470" fill="#1e1b4b"/>
      <rect x="210" y="575" width="54" height="82" fill="#f43f5e" opacity="0.75"/>
      <rect x="456" y="575" width="54" height="82" fill="#f43f5e" opacity="0.75"/>
      <rect x="320" y="660" width="80" height="170" fill="#4c0519" stroke="#fb7185" stroke-width="3"/>
      <path d="M360 150 L360 320" stroke="#94a3b8" stroke-width="3"/>
      <circle cx="360" cy="340" r="24" fill="#fbbf24" opacity="0.85"/>
    `;
  } else {
    sceneElements = `
      <circle cx="360" cy="410" r="130" fill="${palette.glow}" opacity="0.35"/>
      <circle cx="360" cy="410" r="85" fill="${palette.glow}" opacity="0.75"/>
      <path d="M0 780 Q180 650 360 760 T720 740 L720 1280 L0 1280 Z" fill="${palette.ground}"/>
      <circle cx="290" cy="675" r="30" fill="#f8fafc"/>
      <rect x="266" y="708" width="48" height="90" rx="14" fill="${palette.accent}"/>
      <circle cx="430" cy="685" r="28" fill="#f8fafc"/>
      <rect x="408" y="716" width="44" height="82" rx="14" fill="#10b981"/>
    `;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280" width="720" height="1280">
    <defs>
      <linearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="${palette.skyTop}"/>
        <stop offset="55%" stop-color="${palette.skyMid}"/>
        <stop offset="100%" stop-color="${palette.skyBot}"/>
      </linearGradient>
    </defs>
    <rect width="720" height="1280" fill="url(#bgGrad)"/>
    ${sceneElements}
    <rect x="0" y="920" width="720" height="360" fill="url(#bgGrad)" opacity="0.35"/>
  </svg>`;
}

/**
 * Generates bespoke layered 9:16 custom SVG vector illustrations using free-tier Gemini Flash
 * (`gemini-3.5-flash-lite` primary, `gemini-helium` fallback), with sanitization and animation typing.
 */
export async function generateSceneIllustrationSvg(params: {
  sceneTitle: string;
  visualPrompt: string;
  mood?: SceneMood;
  cameraMotion?: CameraMotionType;
}): Promise<SceneIllustrationResult> {
  const sceneTitle = (params.sceneTitle || "Story Scene").trim();
  const visualPrompt = (params.visualPrompt || sceneTitle).trim();
  const mood: SceneMood =
    params.mood === "horror" || params.mood === "comedy" || params.mood === "emotional"
      ? params.mood
      : "emotional";

  const animationType = inferSceneAnimationType(sceneTitle, visualPrompt, mood);

  if (hasValidGeminiKey()) {
    const modelsToTry = ["gemini-3.5-flash-lite", "gemini-helium", "gemini-4-hydrogen"];
    const prompt = [
      `Create a rich, detailed, vibrant custom 9:16 SVG vector scene illustration for an animated story reel.`,
      `Scene Title: "${sceneTitle}"`,
      `Visual Scene Description: "${visualPrompt}"`,
      `Mood: ${mood} (Theme focus: ${animationType})`,
      `Strict requirements:`,
      `- Return ONLY clean raw <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 1280" width="720" height="1280">...</svg> markup (no prose or markdown fences).`,
      `- Use 25-55 crisp SVG elements with layered <linearGradient>/<radialGradient> sky, midground scenery/buildings/trees, expressive illustrated children/characters in action poses, shadows, and rim highlights.`,
      `- Keep the lower area (y=960..1280) clean darker ground/vignette so bottom subtitles stay sharp and legible.`,
      `- Never include <script>, <foreignObject>, external image links, or inline event attributes.`,
    ].join("\n");

    for (const model of modelsToTry) {
      let timer: NodeJS.Timeout | undefined;
      try {
        const interaction = await Promise.race([
          textAi.interactions.create({
            model,
            input: prompt,
            generation_config: {
              thinking_level: model === "gemini-4-hydrogen" ? "low" : "minimal",
            },
            store: false,
          } as any),
          new Promise<never>((_, reject) => {
            timer = setTimeout(() => reject(new Error(`Scene SVG generation timed out (${model})`)), 26000);
          }),
        ]);

        if (timer) clearTimeout(timer);

        const raw = (interaction as any)?.output_text || "";
        const sanitized = sanitizeSvgMarkup(raw);
        if (sanitized && sanitized.length > 260) {
          return {
            svgMarkup: sanitized,
            svgDataUrl: toSvgDataUrl(sanitized),
            model,
            usedFallback: false,
            animationType,
          };
        }
      } catch (err: any) {
        if (timer) clearTimeout(timer);
        eventBusService.emitLog(
          "VIDEO_SCENE_ART",
          `Gemini (${model}) SVG fallback for "${sceneTitle}": ${err?.message || err}`,
          LogLevel.WARN
        );
      }
    }
  }

  const fallbackSvg = buildRichThematicSvgFallback(animationType, mood);
  return {
    svgMarkup: fallbackSvg,
    svgDataUrl: toSvgDataUrl(fallbackSvg),
    model: "vector-scene-engine-v2",
    usedFallback: true,
    animationType,
  };
}

// ---------------------------------------------------------------------------
// Free Pollinations.ai Photorealistic Cinema Visuals + Cached Proxy Helper
// ---------------------------------------------------------------------------

export interface PhotorealSceneResult {
  imageUrl: string;
  pollinationsUrl: string;
  fallbackSvgDataUrl: string;
  cleanVisualPrompt: string;
  width: number;
  height: number;
  seed: number;
  model: string;
  usedFallback: boolean;
  animationType: SceneAnimationType;
}

interface CachedPollinationsImage {
  buffer: Buffer;
  mimeType: string;
  createdAt: number;
}

const pollinationsImageCache = new Map<string, CachedPollinationsImage>();
const MAX_POLLINATIONS_CACHE = 32;

export function clearPollinationsImageCache(): number {
  const cleared = pollinationsImageCache.size;
  pollinationsImageCache.clear();
  return cleared;
}

export const POLLINATIONS_FACE_SAFETY_SUFFIX =
  ", solo subject or scenery only, no crowd, no multiple faces, sharp focus, clean anatomy";

const FORBIDDEN_GROUP_WORD_REGEX =
  /\b(villagers|crowds?|groups?|peoples?|childrens?|kids|singers?|choirs?|chorus|dancers?|families|family|friends|couples?|students|boys|girls|teachers|workers|athletes|players|audiences?|spectators|passengers|onlookers|everyone|everybody|men|women|humans|persons)\b/gi;

/**
 * Strictly forbids group shots, crowds, or multiple people in `visualPrompt`.
 * Rewrites every visualPrompt into EITHER:
 *  - a single solo subject in sharp studio portrait focus (85mm portrait lens), OR
 *  - pure scenic/object cinematography without faces.
 */
export function enhanceVisualPromptForFaceSafety(rawVisualPrompt: string): string {
  const original = String(rawVisualPrompt || "").replace(/[\r\n]+/g, " ").trim();

  if (!original) {
    return "glowing traditional Kerala wooden house porch at morning golden hour, sunlit palm leaves, architectural symmetry, cinematic bokeh, 4k photorealistic";
  }

  // Detect any multi-person / crowd / group phrasing
  const hasGroupOrCrowd =
    /\b(villagers|crowds?|groups?|peoples?|childrens?|kids|singers?|choirs?|chorus|dancers?|families|family|friends|couples?|students|boys|girls|teachers|workers|athletes|players|audiences?|spectators|passengers|onlookers|everyone|everybody|multiple\s+people|many\s+people|many\s+faces|group\s+shot|crowd\s+shot|crowd\s+scene|team\s+photo|family\s+photo)\b/i.test(
      original
    );

  // Strip negative phrases, group/crowd clauses, and plural human nouns
  let cleaned = original
    .replace(/\b(no|without|avoid)\s+(distorted\s+|tiny\s+|distant\s+|small\s+|multiple\s+|blurred\s+)*(faces?|crowds?|people|persons?)\b/gi, "")
    .replace(/\b(a|an|the)?\s*(distant|large|huge|small|tiny|happy|joyful|smiling|singing|dancing|playing|busy|packed|bustling)?\s*(crowd|group|gathering|line|row|team|class|choir|chorus|family)\s+of\s+(happy|joyful|smiling|young|local)?\s*(villagers|children|kids|students|people|singers|dancers|friends|men|women|boys|girls|families|workers|players|athletes)\b/gi, "single solo person")
    .replace(/\b(group shot|crowd scene|crowd shot|multiple people|many people|many faces|group photo|family photo|team photo|in the distance|far away)\b/gi, "")
    .replace(/\b(with|and|among)\s+(villagers|singers|choir|chorus|dancers|friends|family|families|couple|crowd|crowds|group|groups|children|kids|students|boys|girls|teachers|workers|athletes|players|spectators|audience|passengers|onlookers|everyone|everybody|people|persons|humans)\b/gi, "")
    .replace(/\b(men)\b/gi, "single man")
    .replace(/\b(women)\b/gi, "single woman")
    .replace(FORBIDDEN_GROUP_WORD_REGEX, "")
    .replace(/\b(a|an|the)\s+(of|in|on|at|with|and)\b/gi, "$2")
    .replace(/\bsingle\s+solo\s+person\b/gi, "single person")
    .replace(/\bsingle\s+single\b/gi, "single")
    .replace(/\b(solo|single)\s+(solo|single)\b/gi, "single")
    .replace(/\b(with|and)\s*([,.]|$)/gi, "$2")
    .replace(/\s*,\s*,+/g, ", ")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "")
    .trim();

  // If the original input was a group/crowd shot, enforce at most ONE solo subject OR pure scenic framing
  if (hasGroupOrCrowd) {
    cleaned = cleaned
      .replace(/^of\s+/i, "")
      .replace(/\b(and|with)\s*$/i, "")
      .trim();
  }

  // If rewriting left awkward fragments (e.g., lone preposition/verb or multiple "single" subjects), keep only a crisp scenic/solo description
  const singleMentions = cleaned.match(/\bsingle\b/gi) || [];
  if (singleMentions.length > 1) {
    cleaned = cleaned
      .replace(/\b(single\s+)(man|woman|boy|girl|child|student|teacher|athlete|vocalist|dancer|artisan|person)\b/gi, "")
      .replace(/\b(with|and)\s+(with|and)\b/gi, "and")
      .replace(/\s*,\s*,+/g, ", ")
      .replace(/\s{2,}/g, " ")
      .replace(/^[\s,.;:-]+|[\s,.;:-]+$/g, "")
      .trim();
  }

  if (!cleaned || cleaned.length < 12) {
    return "glowing Kerala courtyard lamp beside carved wooden porch pillars at dusk, warm fairy lights, cinematic bokeh, 4k photorealistic";
  }

  const lower = cleaned.toLowerCase();
  const hasSoloHuman =
    /\b(single|solo|woman|man|girl|boy|child|student|teacher|athlete|vocalist|dancer|artisan|portrait|person|karate|smiling)\b/i.test(
      lower
    );

  if (hasSoloHuman) {
    const hasSoloMarker = /\b(single|solo portrait|one person|solo subject)\b/i.test(lower);
    const prefixed = hasSoloMarker ? cleaned : `single solo subject, ${cleaned}`;
    const hasPortraitLens = /85mm|portrait lens|sharp facial features/i.test(prefixed);
    const enriched = hasPortraitLens
      ? prefixed
      : `${prefixed}, sharp facial features, 85mm portrait lens, shallow depth of field, studio portrait focus`;
    return enriched.slice(0, 340).replace(/[\s,]+$/, "");
  }

  // Pure scenic / object cinematography without faces
  const hasScenicMarker = /4k photorealistic|cinematic bokeh|pure scenic/i.test(lower);
  const scenic = hasScenicMarker
    ? cleaned
    : `${cleaned}, pure scenic cinematography, warm natural lighting, cinematic bokeh, 4k photorealistic`;
  return scenic.slice(0, 340).replace(/[\s,]+$/, "");
}

export function appendPollinationsFaceSafetySuffix(prompt: string): string {
  const base = String(prompt || "")
    .replace(FORBIDDEN_GROUP_WORD_REGEX, "")
    .replace(/\s*,\s*solo subject or scenery only.*$/i, "")
    .replace(/\s*,\s*,+/g, ", ")
    .replace(/\s{2,}/g, " ")
    .replace(/[\s,]+$/, "")
    .trim();
  const safeBase = base.slice(0, 340).replace(/[\s,]+$/, "");
  return `${safeBase}${POLLINATIONS_FACE_SAFETY_SUFFIX}`;
}

export function buildPollinationsVisualPrompt(
  rawVisualPrompt: string,
  sceneTitle: string,
  mood: SceneMood = "emotional"
): string {
  const faceSafe = enhanceVisualPromptForFaceSafety(
    rawVisualPrompt || sceneTitle || "sunlit modern Kerala wooden porch surrounded by tropical palm leaves"
  );

  const atmosphere =
    mood === "horror"
      ? "moody atmospheric cinema lighting, subtle mist, dramatic shadows, ultra realistic 4k photograph"
      : mood === "comedy"
      ? "bright vibrant sunny natural daylight, crisp cinema still, ultra realistic 4k photography"
      : "golden hour warm cinematic sunlight, cinematic bokeh, photorealistic film still 4k";

  const hasPhotoKeywords = /photorealistic|cinematic|photography|8k|4k|film still|realistic/i.test(faceSafe);
  const composed = hasPhotoKeywords
    ? `${faceSafe}, no text, no watermark`
    : `${faceSafe}, ${atmosphere}, no text, no watermark`;

  return appendPollinationsFaceSafetySuffix(composed);
}

export function buildPollinationsUrl(
  cleanVisualPrompt: string,
  opts: { width?: number; height?: number; seed?: number } = {}
): string {
  const width = Math.max(480, Math.min(1920, Math.round(opts.width || 1280)));
  const height = Math.max(480, Math.min(1920, Math.round(opts.height || 720)));
  const seed = Number.isFinite(opts.seed) ? Math.abs(Math.floor(opts.seed!)) : 1042;
  const finalPrompt = appendPollinationsFaceSafetySuffix(cleanVisualPrompt);
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(finalPrompt)}?width=${width}&height=${height}&model=flux&enhance=true&nologo=true&seed=${seed}`;
}

interface ImageDimensions {
  width: number;
  height: number;
}

/** Reads intrinsic dimensions for PNG, JPEG and WebP without extra dependencies. */
export function readImageDimensions(buffer: Buffer): ImageDimensions | null {
  if (buffer.length < 16) return null;
  // PNG: IHDR chunk
  if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
    const width = buffer.readUInt32BE(16);
    const height = buffer.readUInt32BE(20);
    return width > 0 && height > 0 ? { width, height } : null;
  }
  // WebP: RIFF....WEBP
  if (buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP") {
    const chunk = buffer.toString("ascii", 12, 16);
    try {
      if (chunk === "VP8X" && buffer.length >= 30) {
        const width = 1 + buffer.readUIntLE(24, 3);
        const height = 1 + buffer.readUIntLE(27, 3);
        return { width, height };
      }
      if (chunk === "VP8 " && buffer.length >= 30) {
        const width = buffer.readUInt16LE(26) & 0x3fff;
        const height = buffer.readUInt16LE(28) & 0x3fff;
        return { width, height };
      }
      if (chunk === "VP8L" && buffer.length >= 25) {
        const bits = buffer.readUInt32LE(21);
        const width = (bits & 0x3fff) + 1;
        const height = ((bits >> 14) & 0x3fff) + 1;
        return { width, height };
      }
    } catch {}
    return null;
  }
  // JPEG: scan SOF markers
  if (buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = buffer[offset + 1];
      if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
        offset += 2;
        continue;
      }
      if (marker === 0xda || marker === 0xd9) break;
      const segmentLength = buffer.readUInt16BE(offset + 2);
      if (segmentLength < 2) break;
      if (
        (marker >= 0xc0 && marker <= 0xc3) ||
        (marker >= 0xc5 && marker <= 0xc7) ||
        (marker >= 0xc9 && marker <= 0xcb) ||
        (marker >= 0xcd && marker <= 0xcf)
      ) {
        const height = buffer.readUInt16BE(offset + 5);
        const width = buffer.readUInt16BE(offset + 7);
        return width > 0 && height > 0 ? { width, height } : null;
      }
      offset += 2 + segmentLength;
    }
  }
  return null;
}

/**
 * Rejects quota/placeholder cards that Pollinations sometimes returns as HTTP 200.
 * Real Flux renders keep the requested dimensions; placeholder cards are square or
 * use a different aspect ratio, so a strict aspect-ratio check catches them.
 */
export function isPollinationsPlaceholderImage(
  buffer: Buffer,
  expectedWidth: number,
  expectedHeight: number
): boolean {
  if (expectedWidth <= 0 || expectedHeight <= 0) return false;
  const dims = readImageDimensions(buffer);
  if (!dims) return false;
  const expectedAspect = expectedWidth / expectedHeight;
  const actualAspect = dims.width / dims.height;
  const aspectDrift = Math.abs(actualAspect - expectedAspect) / expectedAspect;
  const widthDrift = Math.abs(dims.width - expectedWidth) / expectedWidth;
  const heightDrift = Math.abs(dims.height - expectedHeight) / expectedHeight;
  // Also treat tiny square error cards as placeholders for any non-square target.
  const isSquarePlaceholder = dims.width === dims.height && Math.abs(expectedAspect - 1) > 0.1;
  return isSquarePlaceholder || aspectDrift > 0.18 || widthDrift > 0.35 || heightDrift > 0.35;
}

export function isValidPollinationsUrl(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    return (
      u.protocol === "https:" &&
      u.hostname === "image.pollinations.ai" &&
      u.pathname.startsWith("/prompt/")
    );
  } catch {
    return false;
  }
}

const recentPollinationsHashes = new Map<string, string>();
const MAX_HASH_HISTORY = 32;

export async function fetchPollinationsImageBuffer(
  pollinationsUrl: string
): Promise<{ buffer: Buffer; mimeType: string } | null> {
  if (!isValidPollinationsUrl(pollinationsUrl)) return null;

  const cached = pollinationsImageCache.get(pollinationsUrl);
  if (cached && Date.now() - cached.createdAt < 1000 * 60 * 30) {
    return { buffer: cached.buffer, mimeType: cached.mimeType };
  }

  let promptPathKey = pollinationsUrl;
  try {
    promptPathKey = new URL(pollinationsUrl).pathname;
  } catch {}

  for (let attempt = 0; attempt < 2; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 16000);
    try {
      const resp = await fetch(pollinationsUrl, {
        method: "GET",
        signal: controller.signal,
        headers: {
          Accept: "image/jpeg,image/png,image/webp,image/*",
          "User-Agent": "EmpireOS-CinemaStudio/1.0",
          "Cache-Control": "no-cache",
        },
      });
      clearTimeout(timer);

      // Immediately reject rate-limit / gateway errors without retrying
      if (resp.status === 402 || resp.status === 429 || resp.status === 502 || resp.status === 503) {
        eventBusService.emitLog(
          "VIDEO_POLLINATIONS",
          `Pollinations rate-limit/gateway status (${resp.status}); routing to backup generator.`,
          LogLevel.INFO
        );
        return null;
      }

      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}`);
      }

      if (resp.headers.get("x-ratelimit-remaining") === "0") {
        return null;
      }

      const mimeType = resp.headers.get("content-type") || "image/jpeg";
      if (!mimeType.startsWith("image/") || mimeType.includes("svg")) {
        throw new Error(`Unexpected content-type: ${mimeType}`);
      }
      const arr = await resp.arrayBuffer();
      const buffer = Buffer.from(arr);
      if (buffer.length < 10_000) {
        throw new Error(`Image too small (${buffer.length} bytes) — likely placeholder`);
      }

      // Reject HTTP 200 quota/bee placeholder images (wrong aspect / 1:1 square for non-square target)
      try {
        const requested = new URL(pollinationsUrl);
        const expectedWidth = Number(requested.searchParams.get("width")) || 0;
        const expectedHeight = Number(requested.searchParams.get("height")) || 0;
        if (isPollinationsPlaceholderImage(buffer, expectedWidth, expectedHeight)) {
          const dims = readImageDimensions(buffer);
          eventBusService.emitLog(
            "VIDEO_POLLINATIONS",
            `Pollinations placeholder image rejected (${dims ? `${dims.width}x${dims.height}` : "unknown size"}); routing to backup.`,
            LogLevel.WARN
          );
          return null;
        }
      } catch {}

      // Reject identical binary image returned for two distinct prompts (Pollinations static rate-limit bee)
      const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
      const prevPath = recentPollinationsHashes.get(sha256);
      if (prevPath && prevPath !== promptPathKey) {
        eventBusService.emitLog(
          "VIDEO_POLLINATIONS",
          "Pollinations returned identical binary artwork across distinct prompts; rejecting placeholder.",
          LogLevel.WARN
        );
        return null;
      }
      if (recentPollinationsHashes.size >= MAX_HASH_HISTORY) {
        const oldestHash = recentPollinationsHashes.keys().next().value;
        if (oldestHash) recentPollinationsHashes.delete(oldestHash);
      }
      recentPollinationsHashes.set(sha256, promptPathKey);

      if (pollinationsImageCache.size >= MAX_POLLINATIONS_CACHE) {
        const oldestKey = pollinationsImageCache.keys().next().value;
        if (oldestKey) pollinationsImageCache.delete(oldestKey);
      }
      pollinationsImageCache.set(pollinationsUrl, {
        buffer,
        mimeType,
        createdAt: Date.now(),
      });
      return { buffer, mimeType };
    } catch (err: any) {
      clearTimeout(timer);
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 400));
      } else {
        eventBusService.emitLog(
          "VIDEO_POLLINATIONS",
          `Pollinations fetch fallback: ${err?.message || err}`,
          LogLevel.WARN
        );
      }
    }
  }
  return null;
}

/**
 * First-tier backup visual generator using the server's GEMINI_API_KEY
 * via @google/genai Interactions API (`gemini-3.1-flash-lite-image`).
 * Returns null cleanly if key is absent, restricted, or rate-limited.
 */
export async function generateGeminiImageBackup(
  prompt: string,
  aspectRatio: "9:16" | "16:9" | "1:1" = "9:16"
): Promise<{ dataUrl: string; model: string } | null> {
  if (!hasValidGeminiKey()) return null;
  const models = ["gemini-3.1-flash-lite-image"];
  for (const model of models) {
    if (isModelOnCooldown(model)) continue;
    let timer: NodeJS.Timeout | undefined;
    try {
      const interaction = await Promise.race([
        textAi.interactions.create({
          model,
          input: prompt.slice(0, 750),
          response_format: {
            type: "image",
            aspect_ratio: aspectRatio,
          },
          store: false,
        } as any),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error(`Gemini image timeout (${model})`)), 18000);
        }),
      ]);
      if (timer) clearTimeout(timer);

      let imgData = (interaction as any)?.output_image?.data;
      let imgMime = (interaction as any)?.output_image?.mime_type || "image/png";

      if (!imgData && Array.isArray((interaction as any)?.steps)) {
        for (const step of (interaction as any).steps) {
          if (step?.type === "model_output" && Array.isArray(step?.content)) {
            const imgBlock = step.content.find((b: any) => b?.type === "image" && b?.data);
            if (imgBlock) {
              imgData = imgBlock.data;
              imgMime = imgBlock.mime_type || "image/png";
              break;
            }
          }
        }
      }

      if (typeof imgData === "string" && imgData.length > 200) {
        return {
          dataUrl: `data:${imgMime};base64,${imgData}`,
          model,
        };
      }
    } catch (err: any) {
      if (timer) clearTimeout(timer);
      recordModelCooldownIfRateLimited(model, err);
      eventBusService.emitLog(
        "VIDEO_GEMINI_IMAGE_BACKUP",
        `Gemini image backup (${model}) unavailable: ${String(err?.message || err).slice(0, 140)}`,
        LogLevel.INFO
      );
    }
  }
  return null;
}

export async function generatePhotorealisticSceneAsset(params: {
  sceneTitle: string;
  visualPrompt: string;
  mood?: SceneMood;
  aspectRatio?: "16:9" | "9:16";
  seed?: number;
}): Promise<PhotorealSceneResult> {
  const mood: SceneMood =
    params.mood === "horror" || params.mood === "comedy" || params.mood === "emotional"
      ? params.mood
      : "emotional";
  const aspectRatio = params.aspectRatio === "9:16" ? "9:16" : "16:9";
  // Fast HD generation resolution (upscaled smoothly to 4K on HTML5 Canvas during export)
  const width = aspectRatio === "16:9" ? 1280 : 720;
  const height = aspectRatio === "16:9" ? 720 : 1280;
  const seed = Number.isFinite(params.seed)
    ? Math.abs(Math.floor(params.seed!))
    : Math.floor(1000 + Math.random() * 89999);

  const animationType = inferSceneAnimationType(params.sceneTitle, params.visualPrompt, mood);
  const cleanVisualPrompt = buildPollinationsVisualPrompt(
    params.visualPrompt,
    params.sceneTitle,
    mood
  );
  const pollinationsUrl = buildPollinationsUrl(cleanVisualPrompt, { width, height, seed });
  const fallbackSvgDataUrl = toSvgDataUrl(buildRichThematicSvgFallback(animationType, mood));

  // Try the server-side cache; on quota/placeholder responses return generated vector art directly.
  // Never hand the client a Pollinations URL that may resolve to a "Free limit reached" card.
  const fetched = await fetchPollinationsImageBuffer(pollinationsUrl);
  const imageUrl = fetched
    ? `/api/video/pollinations-image?url=${encodeURIComponent(pollinationsUrl)}`
    : fallbackSvgDataUrl;

  return {
    imageUrl,
    pollinationsUrl,
    fallbackSvgDataUrl,
    cleanVisualPrompt,
    width,
    height,
    seed,
    model: fetched ? "pollinations-flux-hd" : "generated-vector-art",
    usedFallback: !fetched,
    animationType,
  };
}

