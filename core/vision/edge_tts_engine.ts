// File: core/vision/edge_tts_engine.ts
/**
 * Free local Malayalam voiceover generator.
 *
 * Primary engine: Microsoft Edge neural TTS via the local `edge-tts` CLI/module.
 *   - Male:   ml-IN-MidhunNeural
 *   - Female: ml-IN-SobhanaNeural
 * Fallback engine: existing Gemini audio TTS pipeline (generateMalayalamTts).
 */

import { execFile } from "node:child_process";
import { promisify } from "node:util";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { generateMalayalamTts, type SceneMood } from "./gemini_video_media";

const execFileAsync = promisify(execFile);

export type MalayalamVoiceGender = "male" | "female";
export type VoiceoverLanguage = "malayalam" | "english";

export const EDGE_MALAYALAM_VOICES: Record<MalayalamVoiceGender, string> = {
  male: "ml-IN-MidhunNeural",
  female: "ml-IN-SobhanaNeural",
};

export const EDGE_ENGLISH_VOICES: Record<MalayalamVoiceGender, string> = {
  male: "en-IN-PrabhatNeural",
  female: "en-IN-NeerjaNeural",
};

export interface MalayalamVoiceoverParams {
  text: string;
  gender?: string;
  voice?: string;
  language?: string;
  mood?: SceneMood;
  style?: string;
  assetsDir: string;
}

export interface MalayalamVoiceoverResult {
  audioBase64: string;
  audioDataUrl: string;
  mimeType: string;
  model: string;
  voice: string;
  gender: MalayalamVoiceGender;
  engine: "edge-tts" | "gemini-fallback";
  fallbackUsed: boolean;
  fallbackReason?: string;
  fileName: string;
  url: string;
  segments?: string[];
  edgeVoice: string;
}

export function resolveVoiceoverLanguage(language?: string): VoiceoverLanguage {
  const key = String(language || "").toLowerCase().trim();
  if (key === "english" || key === "en" || key === "en-in" || key === "en_us" || key === "en-us") {
    return "english";
  }
  return "malayalam";
}

export function resolveVoiceForLanguage(
  language: string | undefined,
  gender?: string,
  voice?: string
): { gender: MalayalamVoiceGender; edgeVoice: string; language: VoiceoverLanguage } {
  const lang = resolveVoiceoverLanguage(language);
  const g = String(gender || "").toLowerCase().trim();
  const v = String(voice || "").toLowerCase().trim();
  const voices = lang === "english" ? EDGE_ENGLISH_VOICES : EDGE_MALAYALAM_VOICES;

  if (
    g.includes("female") ||
    v.includes("sobhana") ||
    v.includes("neerja") ||
    ["kore", "puck", "zephyr", "female"].includes(v)
  ) {
    return { gender: "female", edgeVoice: voices.female, language: lang };
  }
  if (g.includes("male") || v.includes("midhun") || v.includes("prabhat") || v === "charon") {
    return { gender: "male", edgeVoice: voices.male, language: lang };
  }
  return { gender: "female", edgeVoice: voices.female, language: lang };
}

export function resolveMalayalamGenderAndVoice(
  gender?: string,
  voice?: string
): { gender: MalayalamVoiceGender; edgeVoice: string } {
  const resolved = resolveVoiceForLanguage("malayalam", gender, voice);
  return { gender: resolved.gender, edgeVoice: resolved.edgeVoice };
}

function toGeminiVoice(voice?: string, gender?: MalayalamVoiceGender): "Kore" | "Puck" | "Charon" | "Fenrir" | "Zephyr" {
  const normalized = String(voice || "").toLowerCase();
  if (normalized === "puck") return "Puck";
  if (normalized === "charon") return "Charon";
  if (normalized === "fenrir") return "Fenrir";
  if (normalized === "zephyr") return "Zephyr";
  if (normalized === "kore") return "Kore";
  return gender === "male" ? "Charon" : "Kore";
}

async function runEdgeTtsAttempt(
  cmd: string,
  args: string[],
  outputPath: string
): Promise<boolean> {
  try {
    await execFileAsync(cmd, args, {
      timeout: 25000,
      maxBuffer: 1024 * 1024,
      windowsHide: true,
    });
    if (fs.existsSync(outputPath)) {
      const stat = fs.statSync(outputPath);
      if (stat.size > 512) return true;
    }
  } catch {
    // Command missing or failed; caller tries the next variant.
  }
  return false;
}

async function generateWithEdgeTts(
  text: string,
  edgeVoice: string,
  outputPath: string
): Promise<boolean> {
  const variants: Array<{ cmd: string; args: string[] }> = [
    {
      cmd: "edge-tts",
      args: ["--voice", edgeVoice, "--text", text, "--write-media", outputPath],
    },
    {
      cmd: "python3",
      args: ["-m", "edge_tts", "--voice", edgeVoice, "--text", text, "--write-media", outputPath],
    },
    {
      cmd: "python",
      args: ["-m", "edge_tts", "--voice", edgeVoice, "--text", text, "--write-media", outputPath],
    },
  ];

  for (const variant of variants) {
    if (fs.existsSync(outputPath)) {
      try {
        fs.unlinkSync(outputPath);
      } catch {
        // ignore cleanup failure
      }
    }
    const ok = await runEdgeTtsAttempt(variant.cmd, variant.args, outputPath);
    if (ok) return true;
  }
  return false;
}

/**
 * Generates Malayalam MP3 via edge-tts. If edge-tts is not installed or fails,
 * falls back to Gemini audio synthesis and persists the result in assetsDir.
 */
export async function generateMalayalamVoiceover(
  params: MalayalamVoiceoverParams
): Promise<MalayalamVoiceoverResult> {
  const text = (params.text || "").replace(/\s+/g, " ").trim().slice(0, 5000);
  if (!text) {
    throw new Error("Narration text is required for Malayalam TTS.");
  }

  const { gender, edgeVoice, language } = resolveVoiceForLanguage(params.language, params.gender, params.voice);
  const assetsDir = path.resolve(params.assetsDir);
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "empire-edge-tts-"));
  const tmpMp3 = path.join(tmpDir, "voice.mp3");

  try {
    const edgeOk = await generateWithEdgeTts(text, edgeVoice, tmpMp3);
    if (edgeOk) {
      const buffer = fs.readFileSync(tmpMp3);
      const fileNamePrefix = language === "english" ? "english_voice" : "malayalam_voice";
      const fileName = `${fileNamePrefix}_${gender}_${Date.now()}_${crypto.randomBytes(3).toString("hex")}.mp3`;
      const filePath = path.join(assetsDir, fileName);
      fs.writeFileSync(filePath, buffer);
      const audioBase64 = buffer.toString("base64");
      return {
        audioBase64,
        audioDataUrl: `data:audio/mpeg;base64,${audioBase64}`,
        mimeType: "audio/mpeg",
        model: `edge-tts:${edgeVoice}`,
        voice: edgeVoice,
        gender,
        engine: "edge-tts",
        fallbackUsed: false,
        fileName,
        url: `/api/video/assets/${fileName}`,
        edgeVoice,
      };
    }
  } finally {
    try {
      if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore temp cleanup
    }
  }

  // Fallback: Gemini audio pipeline (which also has its own neural fallback)
  const geminiVoice = toGeminiVoice(params.voice, gender);
  const fallback = await generateMalayalamTts({
    text,
    mood: params.mood,
    voice: geminiVoice,
    style: params.style,
  });

  const mimeType = fallback.mimeType || "audio/wav";
  const audioBase64 = (fallback.audioBase64 || "").trim();
  if (!audioBase64) {
    throw new Error("Gemini audio fallback returned empty audio.");
  }
  const ext = mimeType.includes("mpeg") || mimeType.includes("mp3") ? ".mp3" : ".wav";
  const fileNamePrefix = language === "english" ? "english_voice" : "malayalam_voice";
  const fileName = `${fileNamePrefix}_gemini_${gender}_${Date.now()}_${crypto.randomBytes(3).toString("hex")}${ext}`;
  const filePath = path.join(assetsDir, fileName);
  fs.writeFileSync(filePath, Buffer.from(audioBase64, "base64"));

  return {
    audioBase64,
    audioDataUrl: fallback.audioDataUrl || `data:${mimeType};base64,${audioBase64}`,
    mimeType,
    model: fallback.model || "gemini-tts",
    voice: geminiVoice,
    gender,
    engine: "gemini-fallback",
    fallbackUsed: true,
    fallbackReason: "edge-tts is not installed or failed; used Gemini audio fallback.",
    fileName,
    url: `/api/video/assets/${fileName}`,
    segments: fallback.segments,
    edgeVoice,
  };
}
