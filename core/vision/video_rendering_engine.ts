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
import { GoogleGenAI } from "@google/genai";
import {
  IVideoGenerationEngine,
  SubmitVideoJobParams,
  VideoGenerationJob,
  VideoStoryboardPlan,
} from "./video_engine_interface";
import { persistentDatabase, DatabaseRecord } from "../persistence/database";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import { exportAssSubtitles } from "./malayalam_story_planner";
import {
  VideoExportRecord,
  VideoPipelineJobRecord,
  VideoProjectRecord,
  VideoSceneRecord,
  videoStudioStore,
} from "./video_studio_store";

interface PersistedVideoJobRecord extends DatabaseRecord, Omit<VideoGenerationJob, "updatedAt"> {}

export interface ProjectExportOptions {
  subtitlesEnabled?: boolean;
  bgmAssetId?: string | null;
  bgmVolume?: number;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  fps?: 30 | 60;
  waitForCompletion?: boolean;
}

export interface ProjectExportResult {
  job: VideoPipelineJobRecord;
  exportRecord: VideoExportRecord | null;
}

function escapeFfmpegFilterPath(filePath: string): string {
  return filePath
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/'/g, "\\'")
    .replace(/\[/g, "\\[")
    .replace(/\]/g, "\\]")
    .replace(/,/g, "\\,");
}

function parseHexToRgb(hex: string | undefined, fallback: [number, number, number]): [number, number, number] {
  if (!hex) return fallback;
  const m = hex.replace("#", "").match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return fallback;
  return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
}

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
  private libassAvailable: boolean = false;
  private malayalamFontAvailable: boolean = false;
  private aiClient: GoogleGenAI | null = null;

  private constructor() {
    this.outputDir = path.resolve(process.cwd(), "data", "videos");
    if (!fs.existsSync(this.outputDir)) {
      fs.mkdirSync(this.outputDir, { recursive: true });
    }
    this.ffmpegAvailable = this.checkFfmpeg();
    this.libassAvailable = this.checkLibass();
    this.malayalamFontAvailable = this.checkMalayalamFont();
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

  private checkLibass(): boolean {
    try {
      const res = spawnSync("ffmpeg", ["-filters"], { encoding: "utf-8", timeout: 3000 });
      return res.status === 0 && /\bass\b/.test(res.stdout || "");
    } catch {
      return false;
    }
  }

  private checkMalayalamFont(): boolean {
    try {
      const knownPaths = [
        "/usr/share/fonts/truetype/noto/NotoSansMalayalam-Regular.ttf",
        "/usr/share/fonts/truetype/noto/NotoSansMalayalam-Bold.ttf",
      ];
      if (knownPaths.some((p) => fs.existsSync(p))) return true;
      const res = spawnSync("fc-list", [":lang=ml"], { encoding: "utf-8", timeout: 3000 });
      return res.status === 0 && (res.stdout || "").toLowerCase().includes("malayalam");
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
    const exportsList = videoStudioStore.listExports(50);
    return {
      online: this.ffmpegAvailable,
      ffmpegAvailable: this.ffmpegAvailable,
      libassAvailable: this.libassAvailable,
      malayalamFontAvailable: this.malayalamFontAvailable,
      malayalamFont: this.malayalamFontAvailable ? "Noto Sans Malayalam" : null,
      aiDirectorAvailable: Boolean(this.getGeminiClient()),
      maxDurationSec: 30,
      engine: "FFmpeg libx264 + libass (Noto Sans Malayalam) + Gemini 3.5 Flash-Lite",
      outputDir: this.outputDir,
      totalJobs: all.length,
      totalExports: exportsList.length,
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
    const durationSeconds = Math.max(2, Math.min(30, Math.round(params.durationSeconds || 4)));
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
      let timer: NodeJS.Timeout | undefined;
      const response = await Promise.race([
        ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: `Create a compact cinematic 3-beat storyboard JSON for a ${durationSeconds}s video clip.\nPrompt: "${prompt}"${characterName ? `\nCharacter: ${characterName}` : ""}`,
          system_instruction:
            "Return clean JSON matching the schema. Keep titles and captions short (max 28 ASCII characters) for crisp HUD video overlay.",
          store: false,
          generation_config: {
            thinking_level: "minimal",
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: {
              type: "object",
              properties: {
                title: { type: "string" },
                subtitle: { type: "string" },
                hudBadge: { type: "string" },
                motionStyle: { type: "string", enum: ["ORBITAL", "WARP", "RADAR", "CINEMATIC_PAN"] },
                primaryHex: { type: "string" },
                secondaryHex: { type: "string" },
                accentHex: { type: "string" },
                beats: {
                  type: "array",
                  items: {
                    type: "object",
                    properties: {
                      caption: { type: "string" },
                      visualFocus: { type: "string" },
                      cameraMotion: { type: "string" },
                    },
                  },
                },
              },
            },
          },
        } as any),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new Error("Storyboard timeout")), 8000);
        }),
      ]);
      if (timer) clearTimeout(timer);

      const parsed = JSON.parse(((response as any)?.output_text || "{}").trim());
      const beatsRaw = Array.isArray(parsed.beats) && parsed.beats.length > 0 ? parsed.beats.slice(0, 3) : fallback.beats;
      const beatSpan = durationSeconds / beatsRaw.length;

      return {
        title: String(parsed.title || fallback.title).slice(0, 32),
        subtitle: String(parsed.subtitle || fallback.subtitle).slice(0, 44),
        hudBadge: String(parsed.hudBadge || fallback.hudBadge).slice(0, 20),
        primaryRgb: parseHexToRgb(parsed.primaryHex, fallback.primaryRgb),
        secondaryRgb: parseHexToRgb(parsed.secondaryHex, fallback.secondaryRgb),
        accentRgb: parseHexToRgb(parsed.accentHex, fallback.accentRgb),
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
        directorModel: "gemini-3.5-flash-lite",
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

  // --- PHASE 1: MULTI-SCENE CONCAT + LIBASS MALAYALAM SUBTITLES + BGM MIX ---
  public async renderProjectExport(
    projectId: string,
    options: ProjectExportOptions = {}
  ): Promise<ProjectExportResult> {
    const project = videoStudioStore.getProject(projectId);
    if (!project) {
      throw new Error(`Video project "${projectId}" not found.`);
    }
    const scenes = (project.scenes || []).slice().sort((a, b) => a.sceneIndex - b.sceneIndex);
    if (scenes.length === 0) {
      throw new Error("Project has no scenes yet. Generate a story plan first.");
    }

    const job = videoStudioStore.createPipelineJob({
      projectId,
      jobType: "project_export",
      status: "QUEUED",
      progressPercent: 2,
      currentStep: "Queued multi-scene MP4 export",
      params: { options },
    });

    const promise = this.runProjectExportPipeline(job.id, project, scenes, options);
    if (options.waitForCompletion === false) {
      promise.catch(() => {});
      return { job, exportRecord: null };
    }
    return await promise;
  }

  private async runProjectExportPipeline(
    jobId: string,
    project: VideoProjectRecord,
    rawScenes: VideoSceneRecord[],
    options: ProjectExportOptions
  ): Promise<ProjectExportResult> {
    const tmpDir = path.join(this.outputDir, `tmp_${jobId}`);
    try {
      if (!this.ffmpegAvailable) {
        throw new Error("FFmpeg binary is not available on this host.");
      }

      fs.mkdirSync(tmpDir, { recursive: true });
      videoStudioStore.updatePipelineJob(jobId, {
        status: "PROCESSING",
        progressPercent: 8,
        currentStep: "Preparing scenes & character assets",
      });

      const aspectRatio = options.aspectRatio || project.aspectRatio || "16:9";
      const fps: 30 | 60 = options.fps === 60 || project.fps === 60 ? 60 : 30;
      const { width, height } = getDimensions(aspectRatio);
      const subtitlesEnabled = options.subtitlesEnabled !== undefined ? options.subtitlesEnabled : project.subtitlesEnabled;
      const bgmAssetId = options.bgmAssetId !== undefined ? options.bgmAssetId : project.bgmAssetId;
      const bgmVolume = Math.max(
        0,
        Math.min(1, Number.isFinite(options.bgmVolume) ? Number(options.bgmVolume) : project.bgmVolume ?? 0.35)
      );

      // Clamp total export duration to 30s
      let remaining = 30;
      const scenes: VideoSceneRecord[] = [];
      for (const s of rawScenes) {
        if (remaining <= 0.5) break;
        const clamped = Math.max(1.5, Math.min(remaining, Number(s.durationSec) || 5));
        scenes.push({ ...s, durationSec: Math.round(clamped * 10) / 10 });
        remaining -= clamped;
      }
      const totalDurationSec = Math.round(scenes.reduce((acc, s) => acc + s.durationSec, 0) * 10) / 10;

      const characters = videoStudioStore.listCharacters(project.id);
      const charMap = new Map(characters.map((c) => [c.id, c]));

      // Step 1: Render each scene clip to an individual MP4 segment
      const segmentPaths: string[] = [];
      for (let i = 0; i < scenes.length; i++) {
        const scene = scenes[i];
        const segPath = path.join(tmpDir, `scene_${String(i + 1).padStart(2, "0")}.mp4`);
        const refImagePath = this.resolveSceneReferenceImagePath(scene, charMap);

        videoStudioStore.updatePipelineJob(jobId, {
          progressPercent: 12 + Math.round((i / scenes.length) * 50),
          currentStep: refImagePath
            ? `Animating Scene ${i + 1}/${scenes.length} with reference image`
            : `Rendering Scene ${i + 1}/${scenes.length} (${scene.cameraMotion})`,
        });

        if (refImagePath) {
          await this.renderReferenceImageScene(refImagePath, segPath, width, height, fps, scene.durationSec, i);
        } else {
          await this.renderProceduralSceneClip(scene, segPath, width, height, fps);
        }
        segmentPaths.push(segPath);
      }

      // Step 2: Write concat demuxer list & concatenate scenes
      videoStudioStore.updatePipelineJob(jobId, {
        progressPercent: 68,
        currentStep: `Concatenating ${segmentPaths.length} scenes`,
      });
      const concatListPath = path.join(tmpDir, "concat.txt");
      const concatContent = segmentPaths
        .map((p) => `file '${p.replace(/'/g, "'\\''")}'`)
        .join("\n");
      fs.writeFileSync(concatListPath, concatContent + "\n", "utf-8");

      const concatRawPath = path.join(tmpDir, "concat_raw.mp4");
      await this.runFfmpegCommand([
        "-y",
        "-f",
        "concat",
        "-safe",
        "0",
        "-i",
        concatListPath,
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "22",
        "-pix_fmt",
        "yuv420p",
        "-an",
        concatRawPath,
      ]);

      // Step 3: Build UTF-8 ASS subtitles with Noto Sans Malayalam
      let assPath: string | null = null;
      let subtitleAssetId: string | null = null;
      if (subtitlesEnabled) {
        const assContent = exportAssSubtitles(scenes, {
          width,
          height,
          language: project.language,
          fontName: "Noto Sans Malayalam",
        });
        const assFileName = `${jobId}.ass`;
        assPath = path.join(this.outputDir, assFileName);
        fs.writeFileSync(assPath, assContent, "utf-8");
        const assAsset = videoStudioStore.registerAsset({
          projectId: project.id,
          assetType: "subtitle_ass",
          fileName: assFileName,
          storagePath: assPath,
          mimeType: "text/x-ssa",
          sizeBytes: Buffer.byteLength(assContent, "utf-8"),
          url: `/api/video/files/${assFileName}`,
          metadata: { font: "Noto Sans Malayalam", language: project.language },
        });
        subtitleAssetId = assAsset.id;
      }

      // Step 4: Final mux — burn libass Malayalam subtitles + mix BGM audio
      videoStudioStore.updatePipelineJob(jobId, {
        progressPercent: 82,
        currentStep: subtitlesEnabled
          ? "Burning Malayalam subtitles (libass) & mixing BGM"
          : "Mixing BGM audio & finalizing MP4",
      });

      const finalFileName = `${jobId}.mp4`;
      const thumbFileName = `${jobId}.jpg`;
      const finalPath = path.join(this.outputDir, finalFileName);
      const thumbPath = path.join(this.outputDir, thumbFileName);

      const bgmAsset = bgmAssetId ? videoStudioStore.getAsset(bgmAssetId) : null;
      const useUploadedBgm = Boolean(bgmAsset && bgmAsset.storagePath && fs.existsSync(bgmAsset.storagePath));
      const fadeOutStart = Math.max(0, totalDurationSec - 1.2).toFixed(2);

      const muxArgs: string[] = ["-y", "-i", concatRawPath];

      if (useUploadedBgm && bgmAsset) {
        muxArgs.push("-stream_loop", "-1", "-i", bgmAsset.storagePath);
      } else {
        // Warm low-volume harmonic ambient chord bed (A2 + E3 + A3)
        muxArgs.push(
          "-f",
          "lavfi",
          "-i",
          `sine=frequency=110:sample_rate=44100:duration=${totalDurationSec}`
        );
        muxArgs.push(
          "-f",
          "lavfi",
          "-i",
          `sine=frequency=164.81:sample_rate=44100:duration=${totalDurationSec}`
        );
        muxArgs.push(
          "-f",
          "lavfi",
          "-i",
          `sine=frequency=220:sample_rate=44100:duration=${totalDurationSec}`
        );
      }

      const filterParts: string[] = [];
      let videoMap = "0:v:0";
      if (assPath && this.libassAvailable) {
        filterParts.push(`[0:v]ass=${escapeFfmpegFilterPath(assPath)}[vout]`);
        videoMap = "[vout]";
      }

      let audioMap = "1:a:0";
      if (useUploadedBgm) {
        filterParts.push(
          `[1:a]atrim=0:${totalDurationSec.toFixed(2)},asetpts=PTS-STARTPTS,volume=${bgmVolume.toFixed(2)},afade=t=in:st=0:d=0.6,afade=t=out:st=${fadeOutStart}:d=1.2[aout]`
        );
        audioMap = "[aout]";
      } else {
        const bedVol = Math.max(0.02, Math.min(0.18, bgmVolume * 0.22)).toFixed(3);
        filterParts.push(
          `[1:a][2:a][3:a]amix=inputs=3:duration=shortest:normalize=0,lowpass=f=680,volume=${bedVol},afade=t=in:st=0:d=0.8,afade=t=out:st=${fadeOutStart}:d=1.2[aout]`
        );
        audioMap = "[aout]";
      }

      if (filterParts.length > 0) {
        muxArgs.push("-filter_complex", filterParts.join(";"));
      }
      muxArgs.push(
        "-map",
        videoMap,
        "-map",
        audioMap,
        "-c:v",
        "libx264",
        "-preset",
        "fast",
        "-crf",
        "22",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-t",
        totalDurationSec.toFixed(2),
        "-movflags",
        "+faststart",
        finalPath
      );

      await this.runFfmpegCommand(muxArgs);

      // Step 5: Generate poster thumbnail
      spawnSync(
        "ffmpeg",
        ["-y", "-ss", Math.min(1.0, totalDurationSec * 0.35).toFixed(2), "-i", finalPath, "-frames:v", "1", "-q:v", "3", thumbPath],
        { stdio: "ignore", timeout: 5000 }
      );

      const stat = fs.statSync(finalPath);
      const mp4Asset = videoStudioStore.registerAsset({
        projectId: project.id,
        assetType: "final_mp4",
        fileName: finalFileName,
        storagePath: finalPath,
        mimeType: "video/mp4",
        sizeBytes: stat.size,
        url: `/api/video/files/${finalFileName}`,
        metadata: {
          resolution: `${width}x${height}`,
          fps,
          durationSec: totalDurationSec,
          subtitleAssetId,
          bgmMode: useUploadedBgm ? "uploaded_track" : "ambient_synth_chord",
        },
      });

      let thumbUrl: string | null = null;
      if (fs.existsSync(thumbPath)) {
        const thumbStat = fs.statSync(thumbPath);
        const thumbAsset = videoStudioStore.registerAsset({
          projectId: project.id,
          assetType: "thumbnail",
          fileName: thumbFileName,
          storagePath: thumbPath,
          mimeType: "image/jpeg",
          sizeBytes: thumbStat.size,
          url: `/api/video/files/${thumbFileName}`,
        });
        thumbUrl = thumbAsset.url;
      }

      const exportRecord = videoStudioStore.recordExport({
        projectId: project.id,
        jobId,
        fileName: finalFileName,
        url: mp4Asset.url,
        thumbnailUrl: thumbUrl,
        durationSec: totalDurationSec,
        resolution: `${width}x${height}`,
        fps,
        fileSizeBytes: stat.size,
        subtitleFormat: subtitlesEnabled && this.libassAvailable ? "ass_libass_malayalam" : "none",
        bgmMixed: true,
      });

      videoStudioStore.updateProject(project.id, { status: "EXPORTED" });
      const finishedJob = videoStudioStore.updatePipelineJob(jobId, {
        status: "COMPLETED",
        progressPercent: 100,
        currentStep: `Exported ${totalDurationSec}s MP4 (${scenes.length} scenes)`,
        outputAssetId: mp4Asset.id,
        outputUrl: mp4Asset.url,
        completedAt: Date.now(),
      })!;

      eventBusService.emitLog(
        "VIDEO_PIPELINE",
        `Exported multi-scene MP4 [${jobId}] (${scenes.length} scenes, ${totalDurationSec}s, ${Math.round(stat.size / 1024)} KB) -> ${mp4Asset.url}`,
        LogLevel.INFO
      );

      return { job: finishedJob, exportRecord };
    } catch (err: any) {
      const errorMsg = err?.message || String(err);
      const failedJob = videoStudioStore.updatePipelineJob(jobId, {
        status: "FAILED",
        currentStep: "Export failed",
        error: errorMsg,
        completedAt: Date.now(),
      })!;
      eventBusService.emitLog("VIDEO_PIPELINE", `Project export failed [${jobId}]: ${errorMsg}`, LogLevel.WARN);
      return { job: failedJob, exportRecord: null };
    } finally {
      try {
        if (fs.existsSync(tmpDir)) {
          fs.rmSync(tmpDir, { recursive: true, force: true });
        }
      } catch {
        // ignore temp cleanup failure
      }
    }
  }

  private resolveSceneReferenceImagePath(
    scene: VideoSceneRecord,
    charMap: Map<string, { referenceImageAssetId: string | null }>
  ): string | null {
    for (const cid of scene.characterIds || []) {
      const ch = charMap.get(cid);
      if (ch?.referenceImageAssetId) {
        const asset = videoStudioStore.getAsset(ch.referenceImageAssetId);
        if (asset?.storagePath && fs.existsSync(asset.storagePath)) {
          return asset.storagePath;
        }
      }
    }
    return null;
  }

  private renderReferenceImageScene(
    imagePath: string,
    outputPath: string,
    width: number,
    height: number,
    fps: number,
    durationSec: number,
    sceneIdx: number
  ): Promise<void> {
    const frames = Math.max(15, Math.round(durationSec * fps));
    const zoomExpr =
      sceneIdx % 2 === 0
        ? `min(zoom+0.0012,1.16)`
        : `if(lte(zoom,1.0),1.14,max(1.0,zoom-0.0010))`;
    const filter = [
      `scale=${width * 2}:${height * 2}:force_original_aspect_ratio=increase`,
      `crop=${width * 2}:${height * 2}`,
      `zoompan=z='${zoomExpr}':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=${frames}:s=${width}x${height}:fps=${fps}`,
      `drawbox=x=0:y=${Math.round(height * 0.72)}:w=${width}:h=${Math.round(height * 0.28)}:color=black@0.42:t=fill`,
      `fade=t=in:st=0:d=0.35`,
      `fade=t=out:st=${Math.max(0, durationSec - 0.35).toFixed(2)}:d=0.35`,
      `format=yuv420p`,
    ].join(",");

    return this.runFfmpegCommand([
      "-y",
      "-loop",
      "1",
      "-i",
      imagePath,
      "-vf",
      filter,
      "-t",
      durationSec.toFixed(2),
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-crf",
      "22",
      "-pix_fmt",
      "yuv420p",
      "-an",
      outputPath,
    ]);
  }

  private renderProceduralSceneClip(
    scene: VideoSceneRecord,
    outputPath: string,
    width: number,
    height: number,
    fps: number
  ): Promise<void> {
    const durationSec = Math.max(1.5, scene.durationSec || 4);
    const totalFrames = Math.max(15, Math.round(durationSec * fps));
    const primaryRgb = parseHexToRgb(scene.moodColorHex, [6, 182, 212]);
    const secondaryRgb: [number, number, number] = [
      Math.max(8, Math.round(primaryRgb[0] * 0.22)),
      Math.max(12, Math.round(primaryRgb[1] * 0.22)),
      Math.max(24, Math.round(primaryRgb[2] * 0.28)),
    ];
    const accentRgb: [number, number, number] = [
      Math.min(255, primaryRgb[0] + 65),
      Math.min(255, primaryRgb[1] + 55),
      Math.min(255, primaryRgb[2] + 45),
    ];

    const sb: VideoStoryboardPlan = {
      title: scene.title,
      subtitle: "",
      hudBadge: "",
      primaryRgb,
      secondaryRgb,
      accentRgb,
      motionStyle:
        scene.cameraMotion === "WARP" || scene.cameraMotion === "RADAR" || scene.cameraMotion === "CINEMATIC_PAN"
          ? scene.cameraMotion
          : "ORBITAL",
      beats: [],
      directorModel: "scene-renderer",
    };

    return new Promise((resolve, reject) => {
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
        String(fps),
        "-i",
        "pipe:0",
        "-vf",
        `fade=t=in:st=0:d=0.25,fade=t=out:st=${Math.max(0, durationSec - 0.25).toFixed(2)}:d=0.25`,
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "23",
        "-pix_fmt",
        "yuv420p",
        "-an",
        outputPath,
      ];

      const child = spawn("ffmpeg", ffmpegArgs, { stdio: ["pipe", "ignore", "pipe"] });
      let stderrTail = "";
      child.stderr?.on("data", (chunk: Buffer) => {
        stderrTail = (stderrTail + chunk.toString()).slice(-1200);
      });
      child.on("error", (err) => reject(err));
      child.on("close", (code) => {
        if (code !== 0) reject(new Error(`Scene render failed (exit ${code}): ${stderrTail}`));
        else resolve();
      });

      const buf = Buffer.alloc(width * height * 3);
      let frameIdx = 0;
      const writeNext = () => {
        let canContinue = true;
        while (frameIdx < totalFrames && canContinue) {
          this.drawCleanSceneFrame(buf, width, height, frameIdx, totalFrames, sb);
          canContinue = child.stdin.write(buf);
          frameIdx++;
        }
        if (frameIdx < totalFrames) {
          child.stdin.once("drain", writeNext);
        } else {
          child.stdin.end();
        }
      };
      child.stdin.on("error", () => {});
      writeNext();
    });
  }

  private drawCleanSceneFrame(
    buf: Buffer,
    w: number,
    h: number,
    frameIdx: number,
    totalFrames: number,
    sb: VideoStoryboardPlan
  ): void {
    const t = totalFrames > 1 ? frameIdx / (totalFrames - 1) : 0;
    const phase = t * Math.PI * 2;
    const [pr, pg, pb] = sb.primaryRgb;
    const [sr, sg, sbBlue] = sb.secondaryRgb;
    const [ar, ag, ab] = sb.accentRgb;

    const cx = w * 0.5 + Math.sin(phase) * (w * 0.05);
    const cy = h * 0.44 + Math.cos(phase * 1.5) * (h * 0.03);
    const horizonY = Math.floor(h * 0.60);

    for (let y = 0; y < h; y++) {
      const yn = y / h;
      const horizonGlow = Math.exp(-Math.abs(y - horizonY) / (h * 0.11)) * 0.5;
      for (let x = 0; x < w; x++) {
        const idx = (y * w + x) * 3;
        let r = 7 + sr * (0.45 + yn * 0.65) + pr * horizonGlow;
        let g = 10 + sg * (0.45 + yn * 0.65) + pg * horizonGlow;
        let b = 18 + sbBlue * (0.5 + yn * 0.65) + pb * horizonGlow;

        if (y > horizonY) {
          const depth = (y - horizonY) / (h - horizonY);
          const worldX = ((x - w * 0.5) / (0.18 + depth * 0.9)) * 0.03;
          const worldZ = 1.0 / (0.05 + depth) + t * (sb.motionStyle === "WARP" ? 7.0 : 4.0);
          if (Math.abs(worldX - Math.round(worldX)) < 0.03 || Math.abs(worldZ - Math.round(worldZ)) < 0.08) {
            const intensity = (0.18 + 0.45 * depth);
            r += pr * intensity * 0.45;
            g += pg * intensity * 0.45;
            b += pb * intensity * 0.45;
          }
        }
        buf[idx] = clampByte(r);
        buf[idx + 1] = clampByte(g);
        buf[idx + 2] = clampByte(b);
      }
    }

    const baseRadius = Math.min(w, h) * (0.17 + 0.02 * Math.sin(phase * 2));
    this.drawCircleRing(buf, w, h, cx, cy, baseRadius, 2.2, pr, pg, pb, 0.88);
    this.drawCircleRing(buf, w, h, cx, cy, baseRadius * 1.32, 1.4, ar, ag, ab, 0.55);
    this.drawFilledDisc(buf, w, h, cx, cy, baseRadius * 0.34, pr, pg, pb, 0.24);
    this.drawFilledDisc(buf, w, h, cx, cy, baseRadius * 0.14, 255, 255, 255, 0.72);

    // Subtle dark lower gradient band for crisp libass Malayalam subtitle legibility
    this.fillRect(buf, w, h, 0, Math.round(h * 0.72), w, Math.round(h * 0.28), 4, 8, 16, 0.52);
  }

  private runFfmpegCommand(args: string[]): Promise<void> {
    return new Promise((resolve, reject) => {
      const child = spawn("ffmpeg", args, { stdio: ["ignore", "ignore", "pipe"] });
      let stderrTail = "";
      child.stderr?.on("data", (chunk: Buffer) => {
        stderrTail = (stderrTail + chunk.toString()).slice(-1800);
      });
      child.on("error", (err) => reject(new Error(`Failed to run ffmpeg: ${err.message}`)));
      child.on("close", (code) => {
        if (code !== 0) reject(new Error(`FFmpeg failed (code ${code}): ${stderrTail}`));
        else resolve();
      });
    });
  }
}

export const videoRenderingEngine = VideoRenderingEngine.getInstance();
