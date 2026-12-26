// File: server/social/instagram_service.ts
/**
 * Empire OS // Instagram Graph API Publishing Bridge
 *
 * - Publishes 9:16 Reels using INSTAGRAM_ACCESS_TOKEN + INSTAGRAM_ACCOUNT_ID.
 * - Instagram's Content Publishing API has no native scheduled_publish_time, so
 *   scheduling is handled by a persistent local queue that creates the container
 *   and calls media_publish at the scheduled time (containers expire in 24h).
 * - Never exposes tokens in responses or logs.
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

export interface InstagramConfig {
  configured: boolean;
  missingEnv: string[];
  apiVersion: string;
  accountIdPreview: string;
}

export interface PublishReelInput {
  fileName?: string;
  videoUrl?: string;
  caption?: string;
  scheduledAt?: string;
  shareToFeed?: boolean;
  coverUrl?: string;
  thumbOffsetMs?: number;
  baseUrl?: string;
  videoDir?: string;
}

export interface ScheduledPublishJob {
  id: string;
  fileName?: string;
  videoUrl: string;
  caption: string;
  shareToFeed: boolean;
  scheduledAt: string;
  status: "scheduled" | "processing" | "published" | "failed";
  createdAt: string;
  updatedAt: string;
  containerId?: string;
  mediaId?: string;
  permalink?: string;
  error?: string;
}

export interface PublishReelResult {
  success: boolean;
  status:
    | "published"
    | "scheduled"
    | "not_configured"
    | "invalid_request"
    | "video_not_found"
    | "upstream_error";
  httpStatus: number;
  configured?: boolean;
  missingEnv?: string[];
  error?: string;
  jobId?: string;
  scheduledAt?: string;
  containerId?: string;
  mediaId?: string;
  permalink?: string;
  captionPreview?: string;
  fileName?: string;
  videoUrl?: string;
  manualDownloadUrl?: string;
  manualDownloadAvailable: boolean;
  jobs?: ScheduledPublishJob[];
}

const MAX_CAPTION_LENGTH = 2200;
const MAX_SCHEDULE_DAYS = 30;
const SAFE_FILE_NAME = /^[A-Za-z0-9_.-]+\.(mp4|mov|m4v|webm)$/i;

const jobs = new Map<string, ScheduledPublishJob>();
let jobsLoaded = false;
let schedulerTimer: NodeJS.Timeout | null = null;
let schedulerBusy = false;
let schedulerBaseUrl = "";

function scheduleFilePath(): string {
  return path.join(process.cwd(), "data", "social", "instagram_schedule.json");
}

function videoOutputDir(inputDir?: string): string {
  return path.resolve(inputDir || process.env.VIDEO_OUTPUT_DIR || path.join(process.cwd(), "data", "videos"));
}

function apiVersion(): string {
  return (process.env.INSTAGRAM_API_VERSION || "v27.0").trim().replace(/^v/i, "v");
}

export function getInstagramConfig(): InstagramConfig {
  const token = (process.env.INSTAGRAM_ACCESS_TOKEN || "").trim();
  const accountId = (process.env.INSTAGRAM_ACCOUNT_ID || "").trim();
  const missingEnv: string[] = [];
  if (!token) missingEnv.push("INSTAGRAM_ACCESS_TOKEN");
  if (!accountId) missingEnv.push("INSTAGRAM_ACCOUNT_ID");
  const configured = missingEnv.length === 0;
  return {
    configured,
    missingEnv,
    apiVersion: apiVersion(),
    accountIdPreview: accountId ? `***${accountId.slice(-4)}` : "",
  };
}

function loadJobs(): void {
  if (jobsLoaded) return;
  jobsLoaded = true;
  try {
    const file = scheduleFilePath();
    if (!fs.existsSync(file)) return;
    const raw = JSON.parse(fs.readFileSync(file, "utf8"));
    const list: any[] = Array.isArray(raw) ? raw : Array.isArray(raw?.jobs) ? raw.jobs : [];
    for (const item of list) {
      if (!item || typeof item !== "object" || typeof item.id !== "string") continue;
      jobs.set(item.id, {
        id: item.id,
        fileName: typeof item.fileName === "string" ? item.fileName : undefined,
        videoUrl: String(item.videoUrl || ""),
        caption: String(item.caption || ""),
        shareToFeed: item.shareToFeed !== false,
        scheduledAt: String(item.scheduledAt || new Date().toISOString()),
        status: ["scheduled", "processing", "published", "failed"].includes(item.status) ? item.status : "failed",
        createdAt: String(item.createdAt || new Date().toISOString()),
        updatedAt: String(item.updatedAt || new Date().toISOString()),
        containerId: item.containerId,
        mediaId: item.mediaId,
        permalink: item.permalink,
        error: item.error,
      });
    }
  } catch {
    // Ignore malformed schedule files; never block publishing.
  }
}

function persistJobs(): void {
  try {
    const file = scheduleFilePath();
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const list = Array.from(jobs.values())
      .sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt))
      .slice(-200);
    fs.writeFileSync(file, JSON.stringify({ jobs: list }, null, 2), "utf8");
  } catch {
    // persistence failure must not break the publish response
  }
}

export function listInstagramJobs(): ScheduledPublishJob[] {
  loadJobs();
  return Array.from(jobs.values()).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 50);
}

function probeVideoDimensions(filePath: string): Promise<{ width: number; height: number; durationSec: number } | null> {
  return new Promise((resolve) => {
    const child = spawn(
      "ffprobe",
      [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=width,height:format=duration",
        "-of",
        "json",
        filePath,
      ],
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
      try {
        const parsed = JSON.parse(out);
        const stream = Array.isArray(parsed?.streams) ? parsed.streams[0] : null;
        const width = Number(stream?.width) || 0;
        const height = Number(stream?.height) || 0;
        const durationSec = Number(parsed?.format?.duration) || 0;
        if (width > 0 && height > 0) resolve({ width, height, durationSec });
        else resolve(null);
      } catch {
        resolve(null);
      }
    });
  });
}

function buildPublicVideoUrl(input: PublishReelInput): { ok: boolean; url?: string; error?: string; fileName?: string; localPath?: string } {
  const rawVideoUrl = typeof input.videoUrl === "string" ? input.videoUrl.trim() : "";
  const rawFileName = typeof input.fileName === "string" ? input.fileName.trim() : "";

  if (rawFileName) {
    if (!SAFE_FILE_NAME.test(rawFileName) || rawFileName.includes("..")) {
      return { ok: false, error: "Invalid video fileName. Use a rendered MP4 filename only." };
    }
    const localPath = path.join(videoOutputDir(input.videoDir), rawFileName);
    if (!fs.existsSync(localPath)) {
      return { ok: false, error: `Rendered video not found: ${rawFileName}. Render the reel in Video Studio first.`, fileName: rawFileName };
    }
    const baseEnv = (process.env.PUBLIC_BASE_URL || input.baseUrl || "").trim().replace(/\/+$/, "");
    if (!baseEnv) return { ok: false, error: "PUBLIC_BASE_URL is required so Instagram can download the video.", fileName: rawFileName };
    if (!/^https:\/\//i.test(baseEnv)) {
      return { ok: false, error: "Instagram requires a public HTTPS URL. Set PUBLIC_BASE_URL to your HTTPS tunnel or domain.", fileName: rawFileName };
    }
    if (/^https:\/\/(localhost|127\.0\.0\.1)/i.test(baseEnv) && process.env.INSTAGRAM_ALLOW_LOCAL_URL !== "true") {
      return { ok: false, error: "PUBLIC_BASE_URL is localhost. Use a public HTTPS URL (tunnel or deployed domain).", fileName: rawFileName };
    }
    return {
      ok: true,
      fileName: rawFileName,
      localPath,
      url: `${baseEnv}/api/video/files/${encodeURIComponent(rawFileName)}`,
    };
  }

  if (rawVideoUrl) {
    if (!/^https:\/\//i.test(rawVideoUrl)) {
      return { ok: false, error: "videoUrl must be a public HTTPS URL that Instagram can download." };
    }
    if (/^https:\/\/(localhost|127\.0\.0\.1)/i.test(rawVideoUrl)) {
      return { ok: false, error: "videoUrl points to localhost. Instagram needs a public HTTPS URL." };
    }
    return { ok: true, url: rawVideoUrl };
  }

  return { ok: false, error: "Provide fileName (rendered reel) or a public HTTPS videoUrl." };
}

async function graphRequest(
  pathName: string,
  options: { method: "GET" | "POST"; params?: Record<string, string>; timeoutMs?: number }
): Promise<any> {
  const token = (process.env.INSTAGRAM_ACCESS_TOKEN || "").trim();
  const version = apiVersion();
  const base = `https://graph.facebook.com/${version}/${pathName.replace(/^\/+/, "")}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs || 45000);
  try {
    let res: Response;
    if (options.method === "GET") {
      const url = new URL(base);
      Object.entries({ ...(options.params || {}), access_token: token }).forEach(([k, v]) => url.searchParams.set(k, v));
      res = await fetch(url.toString(), { method: "GET", signal: controller.signal });
    } else {
      const form = new URLSearchParams();
      Object.entries({ ...(options.params || {}), access_token: token }).forEach(([k, v]) => form.set(k, v));
      res = await fetch(base, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: form.toString(),
        signal: controller.signal,
      });
    }
    const text = await res.text();
    let parsed: any = {};
    try {
      parsed = text ? JSON.parse(text) : {};
    } catch {
      parsed = { raw: text.slice(0, 300) };
    }
    if (!res.ok) {
      const errMsg =
        parsed?.error?.message ||
        parsed?.error_description ||
        `Instagram Graph API error (HTTP ${res.status})`;
      const code = parsed?.error?.code ? ` [code ${parsed.error.code}]` : "";
      throw new Error(`${String(errMsg).slice(0, 260)}${code}`);
    }
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

async function waitForContainerFinished(containerId: string): Promise<void> {
  const pollInterval = Math.max(250, Number(process.env.INSTAGRAM_POLL_INTERVAL_MS) || 3000);
  const pollTimeout = Math.max(1000, Number(process.env.INSTAGRAM_POLL_TIMEOUT_MS) || 90000);
  const startedAt = Date.now();
  while (Date.now() - startedAt < pollTimeout) {
    const status = await graphRequest(containerId, { method: "GET", params: { fields: "status_code,status" } });
    const code = String(status?.status_code || "").toUpperCase();
    if (code === "FINISHED" || code === "PUBLISHED") return;
    if (code === "ERROR" || code === "EXPIRED") {
      throw new Error(`Instagram could not process the reel container (${code})${status?.status ? `: ${status.status}` : ""}`);
    }
    await new Promise((r) => setTimeout(r, pollInterval));
  }
  throw new Error("Instagram video processing timed out. Try again in a minute.");
}

async function publishNow(args: {
  videoUrl: string;
  caption: string;
  shareToFeed: boolean;
  coverUrl?: string;
  thumbOffsetMs?: number;
}): Promise<{ containerId: string; mediaId: string; permalink?: string }> {
  const accountId = (process.env.INSTAGRAM_ACCOUNT_ID || "").trim();
  const params: Record<string, string> = {
    media_type: "REELS",
    video_url: args.videoUrl,
    caption: args.caption,
    share_to_feed: args.shareToFeed ? "true" : "false",
  };
  if (args.coverUrl) params.cover_url = args.coverUrl;
  if (Number.isFinite(args.thumbOffsetMs) && Number(args.thumbOffsetMs) >= 0) {
    params.thumb_offset = String(Math.round(Number(args.thumbOffsetMs)));
  }
  const container = await graphRequest(`${accountId}/media`, { method: "POST", params });
  const containerId = String(container?.id || "");
  if (!containerId) throw new Error("Instagram did not return a media container ID.");
  await waitForContainerFinished(containerId);
  const published = await graphRequest(`${accountId}/media_publish`, {
    method: "POST",
    params: { creation_id: containerId },
  });
  const mediaId = String(published?.id || "");
  if (!mediaId) throw new Error("Instagram did not return a published media ID.");
  let permalink: string | undefined;
  try {
    const info = await graphRequest(mediaId, { method: "GET", params: { fields: "permalink,media_product_type" } });
    if (info?.permalink) permalink = String(info.permalink);
  } catch {
    // permalink is optional
  }
  return { containerId, mediaId, permalink };
}

function baseResult(partial: Partial<PublishReelResult>): PublishReelResult {
  return {
    success: false,
    status: "invalid_request",
    httpStatus: 400,
    manualDownloadAvailable: false,
    ...partial,
  };
}

/**
 * Main service entry: publishes immediately, or schedules a persistent job for future publishing.
 */
export async function publishInstagramReel(input: PublishReelInput): Promise<PublishReelResult> {
  const config = getInstagramConfig();
  const source = buildPublicVideoUrl(input);
  const manualDownloadUrl = source.fileName ? `/api/video/files/${encodeURIComponent(source.fileName)}` : undefined;

  if (!config.configured) {
    return baseResult({
      status: "not_configured",
      httpStatus: 503,
      configured: false,
      missingEnv: config.missingEnv,
      error: `Instagram publishing is not configured. Add ${config.missingEnv.join(" and ")} to .env. You can still download the reel manually.`,
      fileName: source.fileName,
      videoUrl: source.url,
      manualDownloadUrl,
      manualDownloadAvailable: Boolean(manualDownloadUrl),
    });
  }

  if (!source.ok || !source.url) {
    return baseResult({
      status: source.fileName && !source.error?.includes("URL") ? "video_not_found" : "invalid_request",
      httpStatus: source.fileName && !source.error?.includes("URL") ? 404 : 400,
      configured: true,
      error: source.error || "Invalid video source.",
      fileName: source.fileName,
      manualDownloadUrl,
      manualDownloadAvailable: Boolean(manualDownloadUrl),
    });
  }

  // Validate that a local rendered video is a vertical 9:16 Reel.
  if (source.localPath) {
    const dims = await probeVideoDimensions(source.localPath);
    if (dims) {
      const ratio = dims.width / dims.height;
      const isVerticalReel = dims.height > dims.width && ratio >= 0.49 && ratio <= 0.64;
      if (!isVerticalReel) {
        return baseResult({
          status: "invalid_request",
          httpStatus: 400,
          configured: true,
          error: `Only 9:16 vertical videos can be published as Reels (got ${dims.width}x${dims.height}).`,
          fileName: source.fileName,
          videoUrl: source.url,
          manualDownloadUrl,
          manualDownloadAvailable: Boolean(manualDownloadUrl),
        });
      }
    }
  }

  const caption = String(input.caption || "").trim().slice(0, MAX_CAPTION_LENGTH);
  const shareToFeed = input.shareToFeed !== false;

  // Schedule a future publish job in the persistent local queue.
  if (input.scheduledAt) {
    const when = new Date(input.scheduledAt);
    if (Number.isNaN(when.getTime())) {
      return baseResult({
        status: "invalid_request",
        httpStatus: 400,
        configured: true,
        error: "scheduledAt must be a valid ISO date/time.",
        fileName: source.fileName,
        manualDownloadUrl,
        manualDownloadAvailable: Boolean(manualDownloadUrl),
      });
    }
    if (when.getTime() <= Date.now() + 5000) {
      return baseResult({
        status: "invalid_request",
        httpStatus: 400,
        configured: true,
        error: "scheduledAt must be in the future. Remove the date to publish now.",
        fileName: source.fileName,
        manualDownloadUrl,
        manualDownloadAvailable: Boolean(manualDownloadUrl),
      });
    }
    if (when.getTime() - Date.now() > MAX_SCHEDULE_DAYS * 24 * 60 * 60 * 1000) {
      return baseResult({
        status: "invalid_request",
        httpStatus: 400,
        configured: true,
        error: `scheduledAt must be within ${MAX_SCHEDULE_DAYS} days.`,
        fileName: source.fileName,
        manualDownloadUrl,
        manualDownloadAvailable: Boolean(manualDownloadUrl),
      });
    }
    loadJobs();
    const nowIso = new Date().toISOString();
    const job: ScheduledPublishJob = {
      id: `igjob_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
      fileName: source.fileName,
      videoUrl: source.url,
      caption,
      shareToFeed,
      scheduledAt: when.toISOString(),
      status: "scheduled",
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    jobs.set(job.id, job);
    persistJobs();
    schedulerBaseUrl = (process.env.PUBLIC_BASE_URL || input.baseUrl || schedulerBaseUrl || "").trim();
    ensureScheduler();
    return baseResult({
      success: true,
      status: "scheduled",
      httpStatus: 202,
      configured: true,
      jobId: job.id,
      scheduledAt: job.scheduledAt,
      fileName: source.fileName,
      videoUrl: source.url,
      captionPreview: caption.slice(0, 120),
      manualDownloadUrl,
      manualDownloadAvailable: Boolean(manualDownloadUrl),
    });
  }

  // Publish immediately through the Graph API.
  try {
    const published = await publishNow({
      videoUrl: source.url,
      caption,
      shareToFeed,
      coverUrl: typeof input.coverUrl === "string" && /^https:\/\//i.test(input.coverUrl) ? input.coverUrl : undefined,
      thumbOffsetMs: input.thumbOffsetMs,
    });
    return baseResult({
      success: true,
      status: "published",
      httpStatus: 200,
      configured: true,
      containerId: published.containerId,
      mediaId: published.mediaId,
      permalink: published.permalink,
      fileName: source.fileName,
      videoUrl: source.url,
      captionPreview: caption.slice(0, 120),
      manualDownloadUrl,
      manualDownloadAvailable: Boolean(manualDownloadUrl),
    });
  } catch (err: any) {
    return baseResult({
      status: "upstream_error",
      httpStatus: 502,
      configured: true,
      error: String(err?.message || err).slice(0, 300),
      fileName: source.fileName,
      videoUrl: source.url,
      manualDownloadUrl,
      manualDownloadAvailable: Boolean(manualDownloadUrl),
    });
  }
}

async function processDueJobs(): Promise<void> {
  if (schedulerBusy) return;
  loadJobs();
  const now = Date.now();
  const due = Array.from(jobs.values()).filter(
    (job) => job.status === "scheduled" && new Date(job.scheduledAt).getTime() <= now
  );
  if (due.length === 0) return;
  schedulerBusy = true;
  try {
    for (const job of due) {
      const config = getInstagramConfig();
      job.status = "processing";
      job.updatedAt = new Date().toISOString();
      persistJobs();
      if (!config.configured) {
        job.status = "failed";
        job.error = `Instagram env missing: ${config.missingEnv.join(", ")}`;
        job.updatedAt = new Date().toISOString();
        persistJobs();
        continue;
      }
      try {
        const published = await publishNow({
          videoUrl: job.videoUrl,
          caption: job.caption,
          shareToFeed: job.shareToFeed,
        });
        job.status = "published";
        job.containerId = published.containerId;
        job.mediaId = published.mediaId;
        job.permalink = published.permalink;
        job.error = undefined;
      } catch (err: any) {
        job.status = "failed";
        job.error = String(err?.message || err).slice(0, 300);
      }
      job.updatedAt = new Date().toISOString();
      persistJobs();
    }
  } finally {
    schedulerBusy = false;
  }
}

function ensureScheduler(): void {
  if (schedulerTimer) return;
  schedulerTimer = setInterval(() => {
    void processDueJobs();
  }, 15000);
  try {
    schedulerTimer.unref?.();
  } catch {}
  // Kick off due-job processing shortly after scheduling too.
  setTimeout(() => void processDueJobs(), 250).unref?.();
}
