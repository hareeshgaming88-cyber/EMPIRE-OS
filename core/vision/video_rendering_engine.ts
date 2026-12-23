// File: core/vision/video_rendering_engine.ts
/**
 * Empire OS // Vision Architecture: Real Video Rendering Pipeline
 *
 * Implements IVideoGenerationEngine using:
 * 1. Gemini 4 Hydrogen (`gemini-4-hydrogen`) AI Storyboard Director when GEMINI_API_KEY is available,
 *    with deterministic cyberpunk scene parsing fallback.
 * 2. Real backend FFmpeg (`libx264` + `aac`) procedural RGB24 video synthesis & MP4 muxing
 *    persisted in `data/videos/` and tracked in SQLite WAL (`video_jobs`).
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { spawn, spawnSync, ChildProcess } from "child_process";
import { GoogleGenAI, Type } from "@google/genai";
import {
  IVideoGenerationEngine,
  SubmitVideoJobParams,
  VideoGenerationJob,
  VideoStoryboardPlan,
} from "./video_engine_interface";
import { persistentDatabase, DatabaseRecord } from "../persistence/database";
import { eventBusService, LogLevel } from "../../server/event_bus_service";

interface PersistedVideoJobRecord extends DatabaseRecord, Omit<VideoGenerationJob, "updatedAt"> {}

// Compact 5x7 uppercase bitmap font for clean, zero-dependency HUD typography inside rendered frames
const FONT_5X7: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
  J: ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10011", "10101", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00100", "00100"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
  "|": ["00100", "00100", "00100", "00100", "00100", "00100", "00100"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
};

function clampByte(n: number): number {
  return n < 0 ? 0 : n > 255 ? 255 : n | 0;
}

function getDimensions(aspectRatio: "16:9" | "9:16" | "1:1"): { width: number; height: number } {
  if (aspectRatio === "9:16") return { width: 384, height: 672 };
  if (aspectRatio === "1:1") return { width: 512, height: 512 };
  return { width: 640, height: 360 };
}

export class VideoRenderingEngine implements IVideoGenerationEngine {
  private static instance: VideoRenderingEngine;
  private outputDir: string;
  private jobs: Map<string, VideoGenerationJob> = new Map();
  private activeProcesses: Map<string, ChildProcess> = new Map();
  private jobPromises: Map<string, Promise<VideoGenerationJob>> = new Map();
  private ffmpegAvailable: boolean = false;
  private aiClient: GoogleGenAI | null = null;

  private constructor() {
    this.outputDir = path.resolve(process.cwd(), "data", "videos");
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
    this.ffmpegAvailable = this.checkFfmpeg();
    this.hydrateFromStorage();
  }

  public static getInstance(): VideoRenderingEngine {
    if (!VideoRenderingEngine.instance) {
      VideoRenderingEngine.instance = new VideoRenderingEngine();
    }
    return VideoRenderingEngine.instance;
  }

  private checkFfmpeg(): boolean {
    try {
      const res = spawnSync("ffmpeg", ["-version"], { stdio: "ignore", timeout: 3000 });
      return res.status === 0;
    } catch {
      return false;
    }
  }

  private getGeminiClient(): GoogleGenAI | null {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === "MY_GEMINI_API_KEY" || apiKey.trim().length < 10) {
      return null;
    }
    if (!this.aiClient) {
      this.aiClient = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          },
        },
      });
    }
    return this.aiClient;
  }

  private hydrateFromStorage(): void {
    try {
      const stored = persistentDatabase.getAll<PersistedVideoJobRecord>("video_jobs");
      this.jobs.clear();
      for (const rec of stored) {
        // Recover stale mid-flight jobs after restart cleanly
        if (rec.status === "PROCESSING" || rec.status === "QUEUED") {
          const outPath = rec.outputFileName ? path.join(this.outputDir, rec.outputFileName) : "";
          if (outPath && fs.existsSync(outPath)) {
            rec.status = "COMPLETED";
            rec.progressPercent = 100;
          } else {
            rec.status = "FAILED";
            rec.error = "Render interrupted during server restart.";
          }
          this.persistJob(rec);
        }
        this.jobs.set(rec.jobId, rec);
      }
    } catch {
      // ignore initial empty table
    }
  }

  private persistJob(job: VideoGenerationJob): void {
    const now = Date.now();
    const record: PersistedVideoJobRecord = {
      ...job,
      id: job.jobId,
      createdAt: job.createdAt || now,
      updatedAt: now,
    };
    try {
      const existing = persistentDatabase.get("video_jobs", job.jobId);
      if (existing) {
        persistentDatabase.update("video_jobs", job.jobId, record as any);
      } else {
        persistentDatabase.insert("video_jobs", record as any);
      }
    } catch {
      // non-fatal persistence fallback
    }
  }

  public getOutputDir(): string {
    return this.outputDir;
  }

  public getPipelineStatus() {
    const all = this.listJobs();
    return {
      online: this.ffmpegAvailable,
      ffmpegAvailable: this.ffmpegAvailable,
      aiDirectorAvailable: Boolean(this.getGeminiClient()),
      engine: "FFmpeg libx264 + Gemini 4 Hydrogen Scene Director",
      outputDir: this.outputDir,
      totalJobs: all.length,
      activeJobs: all.filter((j) => j.status === "QUEUED" || j.status === "PROCESSING").length,
      completedJobs: all.filter((j) => j.status === "COMPLETED").length,
    };
  }

  public async submitVideoJob(params: SubmitVideoJobParams): Promise<VideoGenerationJob> {
    const prompt = (params.prompt || "").trim();
    if (!prompt) {
      throw new Error("Video generation prompt cannot be empty.");
    }

    const aspectRatio: "16:9" | "9:16" | "1:1" =
      params.aspectRatio === "9:16" || params.aspectRatio === "1:1" ? params.aspectRatio : "16:9";
    const durationSeconds = Math.max(2, Math.min(12, Math.round(params.durationSeconds || 4)));
    const fps: 30 | 60 = params.fps === 60 ? 60 : 30;
    const { width, height } = getDimensions(aspectRatio);

    const jobId = `vid-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
    const job: VideoGenerationJob = {
      jobId,
      prompt,
      characterName: params.characterName,
      aspectRatio,
      durationSeconds,
      fps,
      resolution: `${width}x${height}`,
      status: "QUEUED",
      progressPercent: 0,
      engineMode: this.ffmpegAvailable ? "FFMPEG_LIBX264_AI_DIRECTOR" : "ENGINE_UNAVAILABLE",
      createdAt: Date.now(),
      updatedAt: Date.now(),
    };

    this.jobs.set(jobId, job);
    this.persistJob(job);

    eventBusService.emitLog(
      "VIDEO_PIPELINE",
      `Queued video render [${jobId}] (${aspectRatio}, ${durationSeconds}s @ ${fps}fps): "${prompt.slice(0, 80)}"`,
      LogLevel.INFO
    );

    const renderPromise = this.runRenderPipeline(job);
    this.jobPromises.set(jobId, renderPromise);

    if (params.waitForCompletion) {
      return await renderPromise;
    }

    return { ...job };
  }

  private async runRenderPipeline(job: VideoGenerationJob): Promise<VideoGenerationJob> {
    try {
      if (!this.ffmpegAvailable) {
        throw new Error("FFmpeg binary is not available on this host.");
      }

      job.status = "PROCESSING";
      job.progressPercent = 10;
      this.persistJob(job);

      // Step 1: AI Storyboard Direction (`gemini-4-hydrogen`, free-tier supported)
      const storyboard = await this.buildStoryboard(job.prompt, job.durationSeconds, job.characterName);
      job.storyboard = storyboard;
      job.progressPercent = 25;
      this.persistJob(job);

      // Step 2: Render frames & mux MP4 + preview thumbnail via FFmpeg
      const outputFileName = `${job.jobId}.mp4`;
      const thumbFileName = `${job.jobId}.jpg`;
      const outputPath = path.join(this.outputDir, outputFileName);
      const thumbPath = path.join(this.outputDir, thumbFileName);

      await this.renderMp4WithFfmpeg(job, storyboard, outputPath, thumbPath);

      const stat = fs.statSync(outputPath);
      job.status = "COMPLETED";
      job.progressPercent = 100;
      job.outputFileName = outputFileName;
      job.fileSizeBytes = stat.size;
      job.videoUrl = `/api/video/files/${outputFileName}`;
      job.previewThumbnailUrl = fs.existsSync(thumbPath) ? `/api/video/files/${thumbFileName}` : undefined;
      job.completedAt = Date.now();
      this.persistJob(job);

      eventBusService.emitLog(
        "VIDEO_PIPELINE",
        `Completed video render [${job.jobId}] -> ${job.videoUrl} (${Math.round(stat.size / 1024)} KB)`,
        LogLevel.INFO
      );

      return job;
    } catch (err: any) {
      job.status = "FAILED";
      job.error = err?.message || String(err);
      this.persistJob(job);
      eventBusService.emitLog(
        "VIDEO_PIPELINE",
        `Video render failed [${job.jobId}]: ${job.error}`,
        LogLevel.WARN
      );
      return job;
    } finally {
      this.activeProcesses.delete(job.jobId);
      this.jobPromises.delete(job.jobId);
    }
  }

  private async buildStoryboard(
    prompt: string,
    durationSeconds: number,
    characterName?: string
  ): Promise<VideoStoryboardPlan> {
    const fallback = this.createDeterministicStoryboard(prompt, durationSeconds, characterName);
    const ai = this.getGeminiClient();
    if (!ai) {
      return fallback;
    }

    try {
      const response = await Promise.race([
        ai.models.generateContent({
          model: "gemini-4-hydrogen",
          contents: `Create a compact cinematic 3-beat storyboard JSON for a ${durationSeconds}s video clip.\nPrompt: "${prompt}"${characterName ? `\nCharacter: ${characterName}` : ""}`,
          config: {
            systemInstruction:
              "Return clean JSON matching the schema. Keep titles and captions short (max 28 ASCII characters) for crisp HUD video overlay.",
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                subtitle: { type: Type.STRING },
                hudBadge: { type: Type.STRING },
                motionStyle: { type: Type.STRING, enum: ["ORBITAL", "WARP", "RADAR", "CINEMATIC_PAN"] },
                primaryHex: { type: Type.STRING },
                secondaryHex: { type: Type.STRING },
                accentHex: { type: Type.STRING },
                beats: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      caption: { type: Type.STRING },
                      visualFocus: { type: Type.STRING },
                      cameraMotion: { type: Type.STRING },
                    },
                  },
                },
              },
            },
          },
        }),
        new Promise<never>((_, reject) => setTimeout(() => reject(new Error("Storyboard timeout")), 5000)),
      ]);

      const parsed = JSON.parse((response.text || "{}").trim());
      const parseHex = (hex: unknown, def: [number, number, number]): [number, number, number] => {
        if (typeof hex !== "string") return def;
        const m = hex.replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
        if (!m) return def;
        return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
      };

      const beatsRaw = Array.isArray(parsed.beats) && parsed.beats.length > 0 ? parsed.beats.slice(0, 3) : fallback.beats;
      const beatSpan = durationSeconds / beatsRaw.length;

      return {
        title: String(parsed.title || fallback.title).slice(0, 32),
        subtitle: String(parsed.subtitle || fallback.subtitle).slice(0, 44),
        hudBadge: String(parsed.hudBadge || fallback.hudBadge).slice(0, 20),
        primaryRgb: parseHex(parsed.primaryHex, fallback.primaryRgb),
        secondaryRgb: parseHex(parsed.secondaryHex, fallback.secondaryRgb),
        accentRgb: parseHex(parsed.accentHex, fallback.accentRgb),
        motionStyle:
          parsed.motionStyle === "WARP" ||
          parsed.motionStyle === "RADAR" ||
          parsed.motionStyle === "CINEMATIC_PAN"
            ? parsed.motionStyle
            : "ORBITAL",
        beats: beatsRaw.map((b: any, i: number) => ({
          beatIndex: i + 1,
          timeRangeSec: `${(i * beatSpan).toFixed(1)}s - ${((i + 1) * beatSpan).toFixed(1)}s`,
          caption: String(b.caption || `SCENE ${i + 1}`).slice(0, 36),
          visualFocus: String(b.visualFocus || "Kinetic HUD motion"),
          cameraMotion: String(b.cameraMotion || "Smooth push-in"),
        })),
        directorModel: "gemini-4-hydrogen",
      };
    } catch {
      return fallback;
    }
  }

  private createDeterministicStoryboard(
    prompt: string,
    durationSeconds: number,
    characterName?: string
  ): VideoStoryboardPlan {
    const lower = prompt.toLowerCase();
    let primaryRgb: [number, number, number] = [0, 229, 255];
    let secondaryRgb: [number, number, number] = [16, 48, 96];
    let accentRgb: [number, number, number] = [124, 255, 178];
    let motionStyle: VideoStoryboardPlan["motionStyle"] = "ORBITAL";

    if (lower.includes("fire") || lower.includes("afterburner") || lower.includes("mach") || lower.includes("red") || lower.includes("pink")) {
      primaryRgb = [255, 42, 109];
      secondaryRgb = [56, 12, 42];
      accentRgb = [255, 196, 0];
      motionStyle = "WARP";
    } else if (lower.includes("emerald") || lower.includes("shield") || lower.includes("defense") || lower.includes("matrix")) {
      primaryRgb = [0, 255, 157];
      secondaryRgb = [8, 48, 36];
      accentRgb = [0, 229, 255];
      motionStyle = "RADAR";
    } else if (lower.includes("sunset") || lower.includes("ocean") || lower.includes("nature") || lower.includes("golden")) {
      primaryRgb = [255, 170, 51];
      secondaryRgb = [24, 38, 72];
      accentRgb = [80, 210, 255];
      motionStyle = "CINEMATIC_PAN";
    }

    const words = prompt.replace(/[^a-zA-Z0-9\s]/g, " ").trim().split(/\s+/).filter(Boolean);
    const title = (characterName ? characterName.split("//")[0].trim() : words.slice(0, 4).join(" ") || "EMPIRE SYNTH").toUpperCase();
    const subtitle = words.slice(0, 7).join(" ").toUpperCase() || "AUTONOMOUS VIDEO PIPELINE";
    const span = durationSeconds / 3;

    return {
      title: title.slice(0, 28),
      subtitle: subtitle.slice(0, 40),
      hudBadge: "EMPIRE VIDEO V1",
      primaryRgb,
      secondaryRgb,
      accentRgb,
      motionStyle,
      beats: [
        {
          beatIndex: 1,
          timeRangeSec: `0.0s - ${span.toFixed(1)}s`,
          caption: (words.slice(0, 4).join(" ") || "INITIALIZING SCENE").toUpperCase(),
          visualFocus: "Establishing kinetic grid & core pulse",
          cameraMotion: "Slow dolly push-in",
        },
        {
          beatIndex: 2,
          timeRangeSec: `${span.toFixed(1)}s - ${(span * 2).toFixed(1)}s`,
          caption: (words.slice(4, 8).join(" ") || "DYNAMIC MOTION LOCK").toUpperCase(),
          visualFocus: "Orbital vector acceleration",
          cameraMotion: "Parallax tracking sweep",
        },
        {
          beatIndex: 3,
          timeRangeSec: `${(span * 2).toFixed(1)}s - ${durationSeconds.toFixed(1)}s`,
          caption: (words.slice(8, 12).join(" ") || "FINAL RENDER ATTESTED").toUpperCase(),
          visualFocus: "Telemetry lock & climax frame",
          cameraMotion: "Stabilized orbital lock",
        },
      ],
      directorModel: "deterministic-kinetic-director",
    };
  }

  private renderMp4WithFfmpeg(
    job: VideoGenerationJob,
    storyboard: VideoStoryboardPlan,
    outputPath: string,
    thumbPath: string
  ): Promise<void> {
    const { width, height } = getDimensions(job.aspectRatio);
    const totalFrames = job.durationSeconds * job.fps;

    return new Promise((resolve, reject) => {
      // Pipe raw RGB24 frames via stdin and mux a subtle harmonic synth wave via FFmpeg lavfi
      const ffmpegArgs = [
        "-y",
        "-f",
        "rawvideo",
        "-vcodec",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s",
        `${width}x${height}`,
        "-r",
        String(job.fps),
        "-i",
        "pipe:0",
        "-f",
        "lavfi",
        "-i",
        `sine=frequency=110:sample_rate=44100:duration=${job.durationSeconds}`,
        "-af",
        "volume=0.04,afade=t=in:st=0:d=0.4,afade=t=out:st=" + Math.max(0, job.durationSeconds - 0.5).toFixed(2) + ":d=0.5",
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "23",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "96k",
        "-shortest",
        "-movflags",
        "+faststart",
        outputPath,
      ];

      const child = spawn("ffmpeg", ffmpegArgs, { stdio: ["pipe", "ignore", "pipe"] });
      this.activeProcesses.set(job.jobId, child);

      let stderrTail = "";
      child.stderr?.on("data", (chunk: Buffer) => {
        stderrTail = (stderrTail + chunk.toString()).slice(-1500);
      });

      child.on("error", (err) => {
        reject(new Error(`Failed to spawn ffmpeg: ${err.message}`));
      });

      child.on("close", (code) => {
        if (code !== 0) {
          reject(new Error(`FFmpeg exited with code ${code}: ${stderrTail}`));
          return;
        }
        // Generate thumbnail from frame at ~40% of clip
        spawnSync(
          "ffmpeg",
          ["-y", "-ss", (job.durationSeconds * 0.4).toFixed(2), "-i", outputPath, "-frames:v", "1", "-q:v", "4", thumbPath],
          { stdio: "ignore", timeout: 4000 }
        );
        resolve();
      });

      const frameBuffer = Buffer.alloc(width * height * 3);
      let frameIdx = 0;

      const writeNextFrames = () => {
        let canContinue = true;
        while (frameIdx < totalFrames && canContinue) {
          this.drawFrame(frameBuffer, width, height, frameIdx, totalFrames, job, storyboard);
          canContinue = child.stdin.write(frameBuffer);
          frameIdx++;

          if (frameIdx % Math.max(1, Math.floor(totalFrames / 6)) === 0) {
            job.progressPercent = Math.min(92, 25 + Math.round((frameIdx / totalFrames) * 65));
          }
        }

        if (frameIdx < totalFrames) {
          child.stdin.once("drain", writeNextFrames);
        } else {
          child.stdin.end();
        }
      };

      child.stdin.on("error", () => {
        // Ignore EPIPE if process was cancelled
      });

      writeNextFrames();
    });
  }

  private drawFrame(
    buf: Buffer,
    w: number,
    h: number,
    frameIdx: number,
    totalFrames: number,
    job: VideoGenerationJob,
    sb: VideoStoryboardPlan
  ): void {
    const t = totalFrames > 1 ? frameIdx / (totalFrames - 1) : 0;
    const phase = t * Math.PI * 2;
    const [pr, pg, pb] = sb.primaryRgb;
    const [sr, sg, sbBlue] = sb.secondaryRgb;
    const [ar, ag, ab] = sb.accentRgb;

    const cx = w * 0.5 + Math.sin(phase) * (w * 0.04);
    const cy = h * 0.46 + Math.cos(phase * 2) * (h * 0.025);
    const horizonY = Math.floor(h * 0.62);

    // 1. Background gradient + perspective horizon grid + subtle CRT scanlines
    for (let y = 0; y < h; y++) {
      const yn = y / h;
      const scanDim = (y & 3) === 0 ? 0.86 : 1.0;
      const horizonGlow = Math.exp(-Math.abs(y - horizonY) / (h * 0.09)) * 0.45;

      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 3;
        let r = 6 + sr * (0.35 + yn * 0.55) + pr * horizonGlow;
        let g = 9 + sg * (0.35 + yn * 0.55) + pg * horizonGlow;
        let b = 16 + sbBlue * (0.4 + yn * 0.55) + pb * horizonGlow;

        // Perspective ground grid below horizon
        if (y > horizonY) {
          const depth = (y - horizonY) / (h - horizonY);
          const worldX = ((x - w * 0.5) / (0.18 + depth * 0.9)) * 0.03;
          const worldZ = 1.0 / (0.05 + depth) + t * 5.0;
          const gridX = Math.abs(worldX - Math.round(worldX)) < 0.035;
          const gridZ = Math.abs(worldZ - Math.round(worldZ)) < 0.09;
          if (gridX || gridZ) {
            const intensity = (0.2 + 0.55 * depth) * (gridZ && gridX ? 1.2 : 0.85);
            r += pr * intensity * 0.55;
            g += pg * intensity * 0.55;
            b += pb * intensity * 0.55;
          }
        }

        buf[idx] = clampByte(r * scanDim);
        buf[idx + 1] = clampByte(g * scanDim);
        buf[idx + 2] = clampByte(b * scanDim);
      }
    }

    // 2. Starfield / Kinetic Particles
    const particleCount = 48;
    for (let i = 0; i < particleCount; i++) {
      const seed = (i * 9301 + 49297) % 233280;
      const speed = 0.4 + (seed % 100) / 120;
      const px = Math.floor(((seed * 0.73 + frameIdx * speed * 4) % w + w) % w);
      const py = Math.floor(((seed * 0.29 + Math.sin(phase + i) * 14) % horizonY + horizonY) % horizonY);
      this.plotPixelBlend(buf, w, h, px, py, ar, ag, ab, 0.85);
      this.plotPixelBlend(buf, w, h, px + 1, py, pr, pg, pb, 0.5);
    }

    // 3. Central Pulsing Holographic Core & Orbital Rings
    const baseRadius = Math.min(w, h) * (0.16 + 0.02 * Math.sin(phase * 3));
    this.drawCircleRing(buf, w, h, cx, cy, baseRadius, 2.2, pr, pg, pb, 0.92);
    this.drawCircleRing(buf, w, h, cx, cy, baseRadius * 1.28, 1.4, ar, ag, ab, 0.65);

    // Sweeping radar/orbital satellite arc
    for (let a = 0; a < 28; a++) {
      const ang = phase * (sb.motionStyle === "WARP" ? 3 : 2) - a * 0.05;
      const rx = cx + Math.cos(ang) * (baseRadius * 1.28);
      const ry = cy + Math.sin(ang) * (baseRadius * 1.28);
      const alpha = (1 - a / 28) * 0.95;
      this.drawFilledDisc(buf, w, h, rx, ry, a === 0 ? 4 : 2, ar, ag, ab, alpha);
    }

    // Inner glowing energy core
    this.drawFilledDisc(buf, w, h, cx, cy, baseRadius * 0.35, pr, pg, pb, 0.25);
    this.drawFilledDisc(buf, w, h, cx, cy, baseRadius * 0.16, 255, 255, 255, 0.75);

    // 4. Audio-reactive style telemetry waveform bars near bottom
    const barCount = 24;
    const barAreaW = Math.floor(w * 0.56);
    const barStartX = Math.floor((w - barAreaW) * 0.5);
    const barBaseY = Math.floor(h * 0.84);
    for (let b = 0; b < barCount; b++) {
      const barH = Math.floor(6 + Math.abs(Math.sin(phase * 3 + b * 0.55)) * (h * 0.08));
      const bx = barStartX + Math.floor((b / barCount) * barAreaW);
      const bw = Math.max(3, Math.floor(barAreaW / barCount) - 3);
      this.fillRect(buf, w, h, bx, barBaseY - barH, bw, barH, ar, ag, ab, 0.75);
    }

    // 5. Top & Bottom Cinematic HUD Framing + Captions
    this.fillRect(buf, w, h, 14, 12, w - 28, 34, 8, 12, 22, 0.78);
    this.drawRectOutline(buf, w, h, 14, 12, w - 28, 34, pr, pg, pb, 0.65);

    const scale = w >= 500 ? 2 : 1;
    this.drawText(buf, w, h, sb.title, 24, 22, scale, 240, 248, 255);
    this.drawText(buf, w, h, `${sb.hudBadge} | ${job.fps}FPS`, Math.max(24, w - 210), 25, 1, ar, ag, ab);

    // Bottom storyboard beat caption & timeline bar
    const beatIdx = Math.min(sb.beats.length - 1, Math.floor(t * sb.beats.length));
    const currentBeat = sb.beats[beatIdx];
    this.fillRect(buf, w, h, 14, h - 54, w - 28, 42, 8, 12, 22, 0.82);
    this.drawRectOutline(buf, w, h, 14, h - 54, w - 28, 42, pr, pg, pb, 0.65);
    this.drawText(buf, w, h, currentBeat?.caption || sb.subtitle, 24, h - 44, scale >= 2 ? 2 : 1, 255, 255, 255);

    // Timeline progress bar
    const barW = w - 48;
    this.fillRect(buf, w, h, 24, h - 22, barW, 4, 30, 41, 59, 0.9);
    this.fillRect(buf, w, h, 24, h - 22, Math.max(4, Math.floor(barW * t)), 4, pr, pg, pb, 1.0);
  }

  private plotPixelBlend(
    buf: Buffer,
    w: number,
    h: number,
    x: number,
    y: number,
    r: number,
    g: number,
    b: number,
    alpha: number
  ): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= w || iy < 0 || iy >= h) return;
    const idx = (iy * w + ix) * 3;
    const inv = 1 - alpha;
    buf[idx] = clampByte(buf[idx] * inv + r * alpha);
    buf[idx + 1] = clampByte(buf[idx + 1] * inv + g * alpha);
    buf[idx + 2] = clampByte(buf[idx + 2] * inv + b * alpha);
  }

  private fillRect(
    buf: Buffer,
    w: number,
    h: number,
    x: number,
    y: number,
    rw: number,
    rh: number,
    r: number,
    g: number,
    b: number,
    alpha: number
  ): void {
    const x0 = Math.max(0, Math.floor(x));
    const y0 = Math.max(0, Math.floor(y));
    const x1 = Math.min(w, Math.floor(x + rw));
    const y1 = Math.min(h, Math.floor(y + rh));
    const inv = 1 - alpha;
    for (let py = y0; py < y1; py++) {
      for (let px = x0; px < x1; px++) {
        const idx = (py * w + px) * 3;
        buf[idx] = clampByte(buf[idx] * inv + r * alpha);
        buf[idx + 1] = clampByte(buf[idx + 1] * inv + g * alpha);
        buf[idx + 2] = clampByte(buf[idx + 2] * inv + b * alpha);
      }
    }
  }

  private drawRectOutline(
    buf: Buffer,
    w: number,
    h: number,
    x: number,
    y: number,
    rw: number,
    rh: number,
    r: number,
    g: number,
    b: number,
    alpha: number
  ): void {
    this.fillRect(buf, w, h, x, y, rw, 1, r, g, b, alpha);
    this.fillRect(buf, w, h, x, y + rh - 1, rw, 1, r, g, b, alpha);
    this.fillRect(buf, w, h, x, y, 1, rh, r, g, b, alpha);
    this.fillRect(buf, w, h, x + rw - 1, y, 1, rh, r, g, b, alpha);
  }

  private drawCircleRing(
    buf: Buffer,
    w: number,
    h: number,
    cx: number,
    cy: number,
    radius: number,
    thickness: number,
    r: number,
    g: number,
    b: number,
    alpha: number
  ): void {
    const minX = Math.max(0, Math.floor(cx - radius - thickness - 2));
    const maxX = Math.min(w - 1, Math.ceil(cx + radius + thickness + 2));
    const minY = Math.max(0, Math.floor(cy - radius - thickness - 2));
    const maxY = Math.min(h - 1, Math.ceil(cy + radius + thickness + 2));
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dist = Math.hypot(px - cx, py - cy);
        const diff = Math.abs(dist - radius);
        if (diff <= thickness) {
          const a = alpha * (1 - diff / (thickness + 0.5));
          this.plotPixelBlend(buf, w, h, px, py, r, g, b, a);
        }
      }
    }
  }

  private drawFilledDisc(
    buf: Buffer,
    w: number,
    h: number,
    cx: number,
    cy: number,
    radius: number,
    r: number,
    g: number,
    b: number,
    alpha: number
  ): void {
    const minX = Math.max(0, Math.floor(cx - radius - 1));
    const maxX = Math.min(w - 1, Math.ceil(cx + radius + 1));
    const minY = Math.max(0, Math.floor(cy - radius - 1));
    const maxY = Math.min(h - 1, Math.ceil(cy + radius + 1));
    for (let py = minY; py <= maxY; py++) {
      for (let px = minX; px <= maxX; px++) {
        const dist = Math.hypot(px - cx, py - cy);
        if (dist <= radius) {
          const a = alpha * (1 - (dist / (radius + 0.5)) * 0.5);
          this.plotPixelBlend(buf, w, h, px, py, r, g, b, a);
        }
      }
    }
  }

  private drawText(
    buf: Buffer,
    w: number,
    h: number,
    text: string,
    startX: number,
    startY: number,
    scale: number,
    r: number,
    g: number,
    b: number
  ): void {
    const upper = text.toUpperCase();
    let cursorX = Math.floor(startX);
    const stepX = 6 * scale;
    for (let i = 0; i < upper.length; i++) {
      if (cursorX + stepX > w - 18) break;
      const glyph = FONT_5X7[upper[i]] || FONT_5X7[" "];
      for (let row = 0; row < 7; row++) {
        const line = glyph[row];
        for (let col = 0; col < 5; col++) {
          if (line[col] === "1") {
            this.fillRect(
              buf,
              w,
              h,
              cursorX + col * scale,
              startY + row * scale,
              scale,
              scale,
              r,
              g,
              b,
              0.96
            );
          }
        }
      }
      cursorX += stepX;
    }
  }

  public async getJobStatus(jobId: string): Promise<VideoGenerationJob | null> {
    return this.jobs.get(jobId) || null;
  }

  public listJobs(): VideoGenerationJob[] {
    return Array.from(this.jobs.values()).sort((a, b) => b.createdAt - a.createdAt);
  }

  public async cancelJob(jobId: string): Promise<boolean> {
    const job = this.jobs.get(jobId);
    if (!job) return false;
    const proc = this.activeProcesses.get(jobId);
    if (proc) {
      try {
        proc.kill("SIGTERM");
      } catch {
        // ignore kill errors
      }
      this.activeProcesses.delete(jobId);
    }
    if (job.status === "QUEUED" || job.status === "PROCESSING") {
      job.status = "FAILED";
      job.error = "Cancelled by operator.";
      this.persistJob(job);
    }
    return true;
  }
}

export const videoRenderingEngine = VideoRenderingEngine.getInstance();
