// File: core/vision/video_studio_store.ts
/**
 * Empire OS // AI Video Studio Phase 1 — Relational SQLite Store
 *
 * Manages normalized CRUD across Migration #4 tables:
 * - video_projects
 * - video_characters
 * - video_scenes
 * - media_assets
 * - video_pipeline_jobs
 * - video_exports
 */

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { databaseManager } from "../persistence/database_manager";
import { migrationManager } from "../persistence/migration_manager";

export type VideoLanguageMode = "malayalam" | "bilingual" | "english";
export type VideoAspectRatio = "16:9" | "9:16" | "1:1";
export type MediaAssetType =
  | "reference_image"
  | "bgm_audio"
  | "scene_clip"
  | "subtitle_ass"
  | "thumbnail"
  | "final_mp4";
export type PipelineJobType = "story_plan" | "scene_render" | "project_export" | "legacy_render";

export interface SceneDialogueLine {
  speakerId: string;
  speakerName: string;
  language: "ml" | "en" | "mixed";
  lineMl: string;
  lineEn: string;
  emotion?: string;
}

export interface MediaAssetRecord {
  id: string;
  projectId: string | null;
  assetType: MediaAssetType;
  fileName: string;
  storagePath: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  metadata: Record<string, any>;
  createdAt: number;
}

export interface VideoCharacterRecord {
  id: string;
  projectId: string | null;
  name: string;
  title: string;
  role: string;
  voiceStyle: string;
  bio: string;
  colorHex: string;
  referenceImageAssetId: string | null;
  referenceImageUrl: string | null;
  defaultPrompt: string;
  createdAt: number;
  updatedAt: number;
}

export interface VideoSceneRecord {
  id: string;
  projectId: string;
  sceneIndex: number;
  title: string;
  durationSec: number;
  narrationMl: string;
  narrationEn: string;
  dialogue: SceneDialogueLine[];
  visualPrompt: string;
  cameraMotion: string;
  characterIds: string[];
  moodColorHex: string;
  status: string;
  createdAt: number;
  updatedAt: number;
}

export interface VideoProjectRecord {
  id: string;
  title: string;
  prompt: string;
  language: VideoLanguageMode;
  targetDurationSec: number;
  aspectRatio: VideoAspectRatio;
  fps: number;
  bgmAssetId: string | null;
  bgmVolume: number;
  subtitlesEnabled: boolean;
  status: string;
  createdAt: number;
  updatedAt: number;
  scenes?: VideoSceneRecord[];
  bgmAsset?: MediaAssetRecord | null;
}

export interface VideoPipelineJobRecord {
  id: string;
  projectId: string | null;
  jobType: PipelineJobType;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
  progressPercent: number;
  currentStep: string;
  outputAssetId: string | null;
  outputUrl: string | null;
  error: string | null;
  params: Record<string, any>;
  createdAt: number;
  updatedAt: number;
  completedAt: number | null;
}

export interface VideoExportRecord {
  id: string;
  projectId: string;
  jobId: string | null;
  fileName: string;
  url: string;
  thumbnailUrl: string | null;
  durationSec: number;
  resolution: string;
  fps: number;
  fileSizeBytes: number;
  subtitleFormat: string;
  bgmMixed: boolean;
  createdAt: number;
}

export const ALLOWED_UPLOAD_MIME_TYPES: Record<string, { assetType: "reference_image" | "bgm_audio"; ext: string }> = {
  "image/png": { assetType: "reference_image", ext: ".png" },
  "image/jpeg": { assetType: "reference_image", ext: ".jpg" },
  "image/jpg": { assetType: "reference_image", ext: ".jpg" },
  "image/webp": { assetType: "reference_image", ext: ".webp" },
  "audio/mpeg": { assetType: "bgm_audio", ext: ".mp3" },
  "audio/mp3": { assetType: "bgm_audio", ext: ".mp3" },
  "audio/wav": { assetType: "bgm_audio", ext: ".wav" },
  "audio/x-wav": { assetType: "bgm_audio", ext: ".wav" },
  "audio/ogg": { assetType: "bgm_audio", ext: ".ogg" },
  "audio/mp4": { assetType: "bgm_audio", ext: ".m4a" },
  "audio/x-m4a": { assetType: "bgm_audio", ext: ".m4a" },
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

const DEFAULT_CHARACTERS = [
  {
    id: "char_kage",
    name: "Kage",
    title: "Cyber Ronin",
    role: "Lead Protagonist",
    voiceStyle: "Deep calm Malayalam & English",
    bio: "Stealth operative navigating neon rain-soaked Kochi streets with plasma telemetry.",
    colorHex: "#8B5CF6",
    defaultPrompt: "Neon cyber-rain in futuristic Kochi, Kage scanning skyline beacons with calm focus",
  },
  {
    id: "char_aegis",
    name: "Aegis-9",
    title: "Quantum Sentinel",
    role: "AI Co-Pilot",
    voiceStyle: "Crisp analytic bilingual voice",
    bio: "Orbital intelligence core translating sensor feeds into Malayalam strategy briefs.",
    colorHex: "#06B6D4",
    defaultPrompt: "Holographic orbital command room with cyan telemetry rings and calm tactical narration",
  },
  {
    id: "char_valkyrie",
    name: "Valkyrie",
    title: "Zero-G Pilot",
    role: "Mission Specialist",
    voiceStyle: "Energetic warm conversational Malayalam",
    bio: "High-speed atmospheric pilot bridging orbital relays and ground rescue crews.",
    colorHex: "#F43F5E",
    defaultPrompt: "High-altitude sunrise glide above monsoon clouds, crimson cockpit HUD glowing steadily",
  },
];

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export class VideoStudioStore {
  private static instance: VideoStudioStore;
  private assetsDir: string;
  private initialized = false;

  private constructor() {
    this.assetsDir = path.resolve(process.cwd(), "data", "video_assets");
    this.ensureInitialized();
  }

  public static getInstance(): VideoStudioStore {
    if (!VideoStudioStore.instance) {
      VideoStudioStore.instance = new VideoStudioStore();
    }
    return VideoStudioStore.instance;
  }

  public ensureInitialized(): void {
    if (this.initialized) return;
    if (!fs.existsSync(this.assetsDir)) {
      fs.mkdirSync(this.assetsDir, { recursive: true });
    }
    migrationManager.runMigrations();
    this.seedDefaultCharactersIfEmpty();
    this.initialized = true;
  }

  public getAssetsDir(): string {
    this.ensureInitialized();
    return this.assetsDir;
  }

  private seedDefaultCharactersIfEmpty(): void {
    try {
      const countRow = databaseManager
        .prepare("SELECT COUNT(*) as cnt FROM video_characters")
        .get() as { cnt: number } | undefined;
      if ((countRow?.cnt || 0) > 0) return;

      const now = Date.now();
      const stmt = databaseManager.prepare(`
        INSERT OR IGNORE INTO video_characters (
          id, project_id, name, title, role, voice_style, bio, color_hex,
          reference_image_asset_id, default_prompt, created_at, updated_at
        ) VALUES (?, NULL, ?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)
      `);
      for (const c of DEFAULT_CHARACTERS) {
        stmt.run(c.id, c.name, c.title, c.role, c.voiceStyle, c.bio, c.colorHex, c.defaultPrompt, now, now);
      }
    } catch (err) {
      console.warn("[VideoStudioStore] Failed seeding default characters:", err);
    }
  }

  // --- MEDIA ASSETS ---
  private mapAssetRow(row: any): MediaAssetRecord {
    return {
      id: row.id,
      projectId: row.project_id ?? null,
      assetType: row.asset_type,
      fileName: row.file_name,
      storagePath: row.storage_path,
      mimeType: row.mime_type,
      sizeBytes: Number(row.size_bytes || 0),
      url: row.url,
      metadata: safeJsonParse<Record<string, any>>(row.metadata_json, {}),
      createdAt: Number(row.created_at),
    };
  }

  public registerAsset(params: {
    id?: string;
    projectId?: string | null;
    assetType: MediaAssetType;
    fileName: string;
    storagePath: string;
    mimeType: string;
    sizeBytes: number;
    url: string;
    metadata?: Record<string, any>;
  }): MediaAssetRecord {
    this.ensureInitialized();
    const id = params.id || `asset_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const now = Date.now();
    databaseManager
      .prepare(`
        INSERT INTO media_assets (
          id, project_id, asset_type, file_name, storage_path, mime_type, size_bytes, url, metadata_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        params.projectId ?? null,
        params.assetType,
        params.fileName,
        params.storagePath,
        params.mimeType,
        params.sizeBytes,
        params.url,
        JSON.stringify(params.metadata || {}),
        now
      );
    return this.getAsset(id)!;
  }

  public saveUploadedBase64Asset(params: {
    dataBase64: string;
    mimeType: string;
    originalName?: string;
    projectId?: string | null;
  }): MediaAssetRecord {
    this.ensureInitialized();
    const normalizedMime = (params.mimeType || "").toLowerCase().trim();
    const spec = ALLOWED_UPLOAD_MIME_TYPES[normalizedMime];
    if (!spec) {
      throw new Error(
        `Unsupported MIME type "${params.mimeType}". Allowed: PNG, JPEG, WEBP images and MP3, WAV, OGG, M4A audio.`
      );
    }

    // Strip optional data URL prefix
    const cleaned = params.dataBase64.includes(",")
      ? params.dataBase64.split(",").pop() || ""
      : params.dataBase64;
    const buffer = Buffer.from(cleaned, "base64");
    if (buffer.length === 0) {
      throw new Error("Uploaded file is empty.");
    }
    if (buffer.length > MAX_UPLOAD_BYTES) {
      throw new Error("Uploaded file exceeds the 10 MB limit.");
    }

    const baseSlug = (params.originalName || spec.assetType)
      .replace(/\.[^.]+$/, "")
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .slice(0, 32)
      .replace(/^_+|_+$/g, "") || spec.assetType;
    const assetId = `asset_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const fileName = `${baseSlug}_${crypto.randomBytes(4).toString("hex")}${spec.ext}`;
    const resolvedPath = path.resolve(this.assetsDir, fileName);
    if (!resolvedPath.startsWith(this.assetsDir + path.sep)) {
      throw new Error("Invalid asset path.");
    }

    fs.writeFileSync(resolvedPath, buffer);
    return this.registerAsset({
      id: assetId,
      projectId: params.projectId ?? null,
      assetType: spec.assetType,
      fileName,
      storagePath: resolvedPath,
      mimeType: normalizedMime,
      sizeBytes: buffer.length,
      url: `/api/video/assets/${fileName}`,
      metadata: {
        originalName: params.originalName || fileName,
      },
    });
  }

  public getAsset(id: string): MediaAssetRecord | null {
    this.ensureInitialized();
    const row = databaseManager.prepare("SELECT * FROM media_assets WHERE id = ?").get(id);
    return row ? this.mapAssetRow(row) : null;
  }

  public listAssets(assetType?: MediaAssetType): MediaAssetRecord[] {
    this.ensureInitialized();
    const rows = assetType
      ? databaseManager
          .prepare("SELECT * FROM media_assets WHERE asset_type = ? ORDER BY created_at DESC LIMIT 200")
          .all(assetType)
      : databaseManager.prepare("SELECT * FROM media_assets ORDER BY created_at DESC LIMIT 200").all();
    return rows.map((r) => this.mapAssetRow(r));
  }

  // --- CHARACTERS ---
  private mapCharacterRow(row: any): VideoCharacterRecord {
    const assetId = row.reference_image_asset_id ?? null;
    const assetUrl = row.asset_url ?? (assetId ? this.getAsset(assetId)?.url ?? null : null);
    return {
      id: row.id,
      projectId: row.project_id ?? null,
      name: row.name,
      title: row.title || "",
      role: row.role || "Lead",
      voiceStyle: row.voice_style || "",
      bio: row.bio || "",
      colorHex: row.color_hex || "#06B6D4",
      referenceImageAssetId: assetId,
      referenceImageUrl: assetUrl,
      defaultPrompt: row.default_prompt || "",
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at),
    };
  }

  public listCharacters(projectId?: string): VideoCharacterRecord[] {
    this.ensureInitialized();
    const rows = projectId
      ? databaseManager
          .prepare(`
            SELECT c.*, a.url as asset_url
            FROM video_characters c
            LEFT JOIN media_assets a ON a.id = c.reference_image_asset_id
            WHERE c.project_id IS NULL OR c.project_id = ?
            ORDER BY c.created_at ASC
          `)
          .all(projectId)
      : databaseManager
          .prepare(`
            SELECT c.*, a.url as asset_url
            FROM video_characters c
            LEFT JOIN media_assets a ON a.id = c.reference_image_asset_id
            ORDER BY c.created_at ASC
          `)
          .all();
    return rows.map((r) => this.mapCharacterRow(r));
  }

  public getCharacter(id: string): VideoCharacterRecord | null {
    this.ensureInitialized();
    const row = databaseManager
      .prepare(`
        SELECT c.*, a.url as asset_url
        FROM video_characters c
        LEFT JOIN media_assets a ON a.id = c.reference_image_asset_id
        WHERE c.id = ?
      `)
      .get(id);
    return row ? this.mapCharacterRow(row) : null;
  }

  public createCharacter(input: {
    name: string;
    title?: string;
    role?: string;
    voiceStyle?: string;
    bio?: string;
    colorHex?: string;
    referenceImageAssetId?: string | null;
    defaultPrompt?: string;
    projectId?: string | null;
  }): VideoCharacterRecord {
    this.ensureInitialized();
    const name = (input.name || "").trim();
    if (!name) throw new Error("Character name is required.");
    const id = `char_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const now = Date.now();
    const colorHex = /^#[0-9a-fA-F]{6}$/.test(input.colorHex || "") ? input.colorHex! : "#06B6D4";
    databaseManager
      .prepare(`
        INSERT INTO video_characters (
          id, project_id, name, title, role, voice_style, bio, color_hex,
          reference_image_asset_id, default_prompt, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        input.projectId ?? null,
        name,
        (input.title || "").trim(),
        (input.role || "Supporting").trim(),
        (input.voiceStyle || "Natural Malayalam / English").trim(),
        (input.bio || "").trim(),
        colorHex,
        input.referenceImageAssetId ?? null,
        (input.defaultPrompt || "").trim(),
        now,
        now
      );
    return this.getCharacter(id)!;
  }

  public updateCharacter(
    id: string,
    patch: Partial<{
      name: string;
      title: string;
      role: string;
      voiceStyle: string;
      bio: string;
      colorHex: string;
      referenceImageAssetId: string | null;
      defaultPrompt: string;
    }>
  ): VideoCharacterRecord | null {
    this.ensureInitialized();
    const existing = this.getCharacter(id);
    if (!existing) return null;

    const colorHex =
      patch.colorHex && /^#[0-9a-fA-F]{6}$/.test(patch.colorHex) ? patch.colorHex : existing.colorHex;

    databaseManager
      .prepare(`
        UPDATE video_characters
        SET name = ?, title = ?, role = ?, voice_style = ?, bio = ?, color_hex = ?,
            reference_image_asset_id = ?, default_prompt = ?, updated_at = ?
        WHERE id = ?
      `)
      .run(
        patch.name !== undefined ? patch.name.trim() || existing.name : existing.name,
        patch.title !== undefined ? patch.title.trim() : existing.title,
        patch.role !== undefined ? patch.role.trim() : existing.role,
        patch.voiceStyle !== undefined ? patch.voiceStyle.trim() : existing.voiceStyle,
        patch.bio !== undefined ? patch.bio.trim() : existing.bio,
        colorHex,
        patch.referenceImageAssetId !== undefined
          ? patch.referenceImageAssetId
          : existing.referenceImageAssetId,
        patch.defaultPrompt !== undefined ? patch.defaultPrompt.trim() : existing.defaultPrompt,
        Date.now(),
        id
      );
    return this.getCharacter(id);
  }

  public deleteCharacter(id: string): boolean {
    this.ensureInitialized();
    const res = databaseManager.prepare("DELETE FROM video_characters WHERE id = ?").run(id);
    return Number(res.changes || 0) > 0;
  }

  // --- PROJECTS & SCENES ---
  private mapSceneRow(row: any): VideoSceneRecord {
    return {
      id: row.id,
      projectId: row.project_id,
      sceneIndex: Number(row.scene_index),
      title: row.title,
      durationSec: Number(row.duration_sec),
      narrationMl: row.narration_ml || "",
      narrationEn: row.narration_en || "",
      dialogue: safeJsonParse<SceneDialogueLine[]>(row.dialogue_json, []),
      visualPrompt: row.visual_prompt || "",
      cameraMotion: row.camera_motion || "CINEMATIC_PAN",
      characterIds: safeJsonParse<string[]>(row.character_ids_json, []),
      moodColorHex: row.mood_color_hex || "#0EA5E9",
      status: row.status || "PLANNED",
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at),
    };
  }

  private mapProjectRow(row: any, includeRelations = false): VideoProjectRecord {
    const project: VideoProjectRecord = {
      id: row.id,
      title: row.title,
      prompt: row.prompt,
      language: (row.language as VideoLanguageMode) || "bilingual",
      targetDurationSec: Number(row.target_duration_sec || 20),
      aspectRatio: (row.aspect_ratio as VideoAspectRatio) || "16:9",
      fps: Number(row.fps || 30),
      bgmAssetId: row.bgm_asset_id ?? null,
      bgmVolume: Number(row.bgm_volume ?? 0.35),
      subtitlesEnabled: Boolean(row.subtitles_enabled),
      status: row.status || "DRAFT",
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at),
    };
    if (includeRelations) {
      project.scenes = this.listScenes(project.id);
      project.bgmAsset = project.bgmAssetId ? this.getAsset(project.bgmAssetId) : null;
    }
    return project;
  }

  public listProjects(): VideoProjectRecord[] {
    this.ensureInitialized();
    const rows = databaseManager
      .prepare("SELECT * FROM video_projects ORDER BY updated_at DESC LIMIT 100")
      .all();
    return rows.map((r) => this.mapProjectRow(r, true));
  }

  public getProject(id: string): VideoProjectRecord | null {
    this.ensureInitialized();
    const row = databaseManager.prepare("SELECT * FROM video_projects WHERE id = ?").get(id);
    return row ? this.mapProjectRow(row, true) : null;
  }

  public createProject(input: {
    title: string;
    prompt: string;
    language?: VideoLanguageMode;
    targetDurationSec?: number;
    aspectRatio?: VideoAspectRatio;
    fps?: number;
    bgmAssetId?: string | null;
    bgmVolume?: number;
    subtitlesEnabled?: boolean;
    status?: string;
  }): VideoProjectRecord {
    this.ensureInitialized();
    const id = `proj_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const now = Date.now();
    const duration = Math.max(4, Math.min(30, Math.round(Number(input.targetDurationSec) || 20)));
    const aspect: VideoAspectRatio =
      input.aspectRatio === "9:16" || input.aspectRatio === "1:1" ? input.aspectRatio : "16:9";
    const fps = Number(input.fps) === 60 ? 60 : 30;
    const language: VideoLanguageMode =
      input.language === "malayalam" || input.language === "english" ? input.language : "bilingual";
    const vol = Math.max(0, Math.min(1, Number.isFinite(input.bgmVolume) ? Number(input.bgmVolume) : 0.35));

    databaseManager
      .prepare(`
        INSERT INTO video_projects (
          id, title, prompt, language, target_duration_sec, aspect_ratio, fps,
          bgm_asset_id, bgm_volume, subtitles_enabled, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        (input.title || "Untitled Story").trim(),
        (input.prompt || "").trim(),
        language,
        duration,
        aspect,
        fps,
        input.bgmAssetId ?? null,
        vol,
        input.subtitlesEnabled === false ? 0 : 1,
        input.status || "DRAFT",
        now,
        now
      );
    return this.getProject(id)!;
  }

  public updateProject(
    id: string,
    patch: Partial<{
      title: string;
      prompt: string;
      language: VideoLanguageMode;
      targetDurationSec: number;
      aspectRatio: VideoAspectRatio;
      fps: number;
      bgmAssetId: string | null;
      bgmVolume: number;
      subtitlesEnabled: boolean;
      status: string;
      scenes: Array<Partial<VideoSceneRecord> & { title: string }>;
    }>
  ): VideoProjectRecord | null {
    this.ensureInitialized();
    const existing = this.getProject(id);
    if (!existing) return null;

    databaseManager.transaction(() => {
      databaseManager
        .prepare(`
          UPDATE video_projects
          SET title = ?, prompt = ?, language = ?, target_duration_sec = ?, aspect_ratio = ?,
              fps = ?, bgm_asset_id = ?, bgm_volume = ?, subtitles_enabled = ?, status = ?, updated_at = ?
          WHERE id = ?
        `)
        .run(
          patch.title !== undefined ? patch.title.trim() || existing.title : existing.title,
          patch.prompt !== undefined ? patch.prompt.trim() : existing.prompt,
          patch.language || existing.language,
          patch.targetDurationSec !== undefined
            ? Math.max(4, Math.min(30, Math.round(Number(patch.targetDurationSec) || existing.targetDurationSec)))
            : existing.targetDurationSec,
          patch.aspectRatio || existing.aspectRatio,
          patch.fps !== undefined ? (Number(patch.fps) === 60 ? 60 : 30) : existing.fps,
          patch.bgmAssetId !== undefined ? patch.bgmAssetId : existing.bgmAssetId,
          patch.bgmVolume !== undefined ? Math.max(0, Math.min(1, Number(patch.bgmVolume))) : existing.bgmVolume,
          patch.subtitlesEnabled !== undefined
            ? patch.subtitlesEnabled
              ? 1
              : 0
            : existing.subtitlesEnabled
            ? 1
            : 0,
          patch.status || existing.status,
          Date.now(),
          id
        );

      if (Array.isArray(patch.scenes)) {
        this.replaceScenes(id, patch.scenes);
      }
    });

    return this.getProject(id);
  }

  public deleteProject(id: string): boolean {
    this.ensureInitialized();
    const res = databaseManager.prepare("DELETE FROM video_projects WHERE id = ?").run(id);
    return Number(res.changes || 0) > 0;
  }

  public clearAllProjectsAndQueue(): {
    projectsDeleted: number;
    scenesDeleted: number;
    jobsDeleted: number;
    exportsDeleted: number;
  } {
    this.ensureInitialized();
    let projectsDeleted = 0;
    let scenesDeleted = 0;
    let jobsDeleted = 0;
    let exportsDeleted = 0;

    databaseManager.transaction(() => {
      exportsDeleted = Number(
        databaseManager.prepare("DELETE FROM video_exports").run().changes || 0
      );
      jobsDeleted = Number(
        databaseManager.prepare("DELETE FROM video_pipeline_jobs").run().changes || 0
      );
      scenesDeleted = Number(
        databaseManager.prepare("DELETE FROM video_scenes").run().changes || 0
      );
      projectsDeleted = Number(
        databaseManager.prepare("DELETE FROM video_projects").run().changes || 0
      );
    });

    return { projectsDeleted, scenesDeleted, jobsDeleted, exportsDeleted };
  }

  public listScenes(projectId: string): VideoSceneRecord[] {
    this.ensureInitialized();
    const rows = databaseManager
      .prepare("SELECT * FROM video_scenes WHERE project_id = ? ORDER BY scene_index ASC")
      .all(projectId);
    return rows.map((r) => this.mapSceneRow(r));
  }

  public replaceScenes(
    projectId: string,
    scenes: Array<{
      id?: string;
      sceneIndex?: number;
      title: string;
      durationSec?: number;
      narrationMl?: string;
      narrationEn?: string;
      dialogue?: SceneDialogueLine[];
      visualPrompt?: string;
      cameraMotion?: string;
      characterIds?: string[];
      moodColorHex?: string;
      status?: string;
    }>
  ): VideoSceneRecord[] {
    this.ensureInitialized();
    const now = Date.now();
    databaseManager.prepare("DELETE FROM video_scenes WHERE project_id = ?").run(projectId);
    const insert = databaseManager.prepare(`
      INSERT INTO video_scenes (
        id, project_id, scene_index, title, duration_sec, narration_ml, narration_en,
        dialogue_json, visual_prompt, camera_motion, character_ids_json, mood_color_hex,
        status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    scenes.forEach((scene, idx) => {
      const sceneId = scene.id && scene.id.startsWith("scn_")
        ? scene.id
        : `scn_${Date.now()}_${idx}_${crypto.randomBytes(2).toString("hex")}`;
      const duration = Math.max(1.5, Math.min(15, Number(scene.durationSec) || 5));
      const mood = /^#[0-9a-fA-F]{6}$/.test(scene.moodColorHex || "") ? scene.moodColorHex! : "#0EA5E9";
      insert.run(
        sceneId,
        projectId,
        scene.sceneIndex ?? idx + 1,
        (scene.title || `Scene ${idx + 1}`).trim(),
        duration,
        (scene.narrationMl || "").trim(),
        (scene.narrationEn || "").trim(),
        JSON.stringify(Array.isArray(scene.dialogue) ? scene.dialogue : []),
        (scene.visualPrompt || "").trim(),
        (scene.cameraMotion || "CINEMATIC_PAN").trim(),
        JSON.stringify(Array.isArray(scene.characterIds) ? scene.characterIds : []),
        mood,
        scene.status || "PLANNED",
        now,
        now
      );
    });
    return this.listScenes(projectId);
  }

  // --- PIPELINE JOBS ---
  private mapPipelineJobRow(row: any): VideoPipelineJobRecord {
    return {
      id: row.id,
      projectId: row.project_id ?? null,
      jobType: row.job_type,
      status: row.status,
      progressPercent: Number(row.progress_percent || 0),
      currentStep: row.current_step || "",
      outputAssetId: row.output_asset_id ?? null,
      outputUrl: row.output_url ?? null,
      error: row.error ?? null,
      params: safeJsonParse<Record<string, any>>(row.params_json, {}),
      createdAt: Number(row.created_at),
      updatedAt: Number(row.updated_at),
      completedAt: row.completed_at ? Number(row.completed_at) : null,
    };
  }

  public createPipelineJob(input: {
    id?: string;
    projectId?: string | null;
    jobType: PipelineJobType;
    status?: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
    progressPercent?: number;
    currentStep?: string;
    params?: Record<string, any>;
  }): VideoPipelineJobRecord {
    this.ensureInitialized();
    const id = input.id || `pjob_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const now = Date.now();
    databaseManager
      .prepare(`
        INSERT INTO video_pipeline_jobs (
          id, project_id, job_type, status, progress_percent, current_step,
          output_asset_id, output_url, error, params_json, created_at, updated_at, completed_at
        ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?, ?, NULL)
      `)
      .run(
        id,
        input.projectId ?? null,
        input.jobType,
        input.status || "QUEUED",
        input.progressPercent ?? 0,
        input.currentStep || "Queued",
        JSON.stringify(input.params || {}),
        now,
        now
      );
    return this.getPipelineJob(id)!;
  }

  public updatePipelineJob(
    id: string,
    patch: Partial<{
      status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
      progressPercent: number;
      currentStep: string;
      outputAssetId: string | null;
      outputUrl: string | null;
      error: string | null;
      completedAt: number | null;
    }>
  ): VideoPipelineJobRecord | null {
    this.ensureInitialized();
    const existing = this.getPipelineJob(id);
    if (!existing) return null;
    databaseManager
      .prepare(`
        UPDATE video_pipeline_jobs
        SET status = ?, progress_percent = ?, current_step = ?, output_asset_id = ?,
            output_url = ?, error = ?, updated_at = ?, completed_at = ?
        WHERE id = ?
      `)
      .run(
        patch.status ?? existing.status,
        patch.progressPercent ?? existing.progressPercent,
        patch.currentStep ?? existing.currentStep,
        patch.outputAssetId !== undefined ? patch.outputAssetId : existing.outputAssetId,
        patch.outputUrl !== undefined ? patch.outputUrl : existing.outputUrl,
        patch.error !== undefined ? patch.error : existing.error,
        Date.now(),
        patch.completedAt !== undefined ? patch.completedAt : existing.completedAt,
        id
      );
    return this.getPipelineJob(id);
  }

  public getPipelineJob(id: string): VideoPipelineJobRecord | null {
    this.ensureInitialized();
    const row = databaseManager.prepare("SELECT * FROM video_pipeline_jobs WHERE id = ?").get(id);
    return row ? this.mapPipelineJobRow(row) : null;
  }

  public listPipelineJobs(limit = 50): VideoPipelineJobRecord[] {
    this.ensureInitialized();
    const rows = databaseManager
      .prepare("SELECT * FROM video_pipeline_jobs ORDER BY created_at DESC LIMIT ?")
      .all(limit);
    return rows.map((r) => this.mapPipelineJobRow(r));
  }

  // --- EXPORTS ---
  private mapExportRow(row: any): VideoExportRecord {
    return {
      id: row.id,
      projectId: row.project_id,
      jobId: row.job_id ?? null,
      fileName: row.file_name,
      url: row.url,
      thumbnailUrl: row.thumbnail_url ?? null,
      durationSec: Number(row.duration_sec),
      resolution: row.resolution,
      fps: Number(row.fps),
      fileSizeBytes: Number(row.file_size_bytes || 0),
      subtitleFormat: row.subtitle_format || "ass_libass_malayalam",
      bgmMixed: Boolean(row.bgm_mixed),
      createdAt: Number(row.created_at),
    };
  }

  public recordExport(input: {
    projectId: string;
    jobId?: string | null;
    fileName: string;
    url: string;
    thumbnailUrl?: string | null;
    durationSec: number;
    resolution: string;
    fps: number;
    fileSizeBytes: number;
    subtitleFormat: string;
    bgmMixed: boolean;
  }): VideoExportRecord {
    this.ensureInitialized();
    const id = `exp_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`;
    const now = Date.now();
    databaseManager
      .prepare(`
        INSERT INTO video_exports (
          id, project_id, job_id, file_name, url, thumbnail_url, duration_sec,
          resolution, fps, file_size_bytes, subtitle_format, bgm_mixed, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        input.projectId,
        input.jobId ?? null,
        input.fileName,
        input.url,
        input.thumbnailUrl ?? null,
        input.durationSec,
        input.resolution,
        input.fps,
        input.fileSizeBytes,
        input.subtitleFormat,
        input.bgmMixed ? 1 : 0,
        now
      );
    const row = databaseManager.prepare("SELECT * FROM video_exports WHERE id = ?").get(id);
    return this.mapExportRow(row);
  }

  public listExports(limit = 50): VideoExportRecord[] {
    this.ensureInitialized();
    const rows = databaseManager
      .prepare("SELECT * FROM video_exports ORDER BY created_at DESC LIMIT ?")
      .all(limit);
    return rows.map((r) => this.mapExportRow(r));
  }
}

export const videoStudioStore = VideoStudioStore.getInstance();
