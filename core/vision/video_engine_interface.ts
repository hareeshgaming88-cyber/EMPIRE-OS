// File: core/vision/video_engine_interface.ts
/**
 * Empire OS // Vision Architecture: Generative AI Video Engine Interfaces
 *
 * Formal abstraction for cinematic AI video generation, prompt interpolation,
 * motion keyframing, and video stream synthesis.
 */

export interface VideoStoryboardBeat {
  beatIndex: number;
  timeRangeSec: string;
  caption: string;
  visualFocus: string;
  cameraMotion: string;
}

export interface VideoStoryboardPlan {
  title: string;
  subtitle: string;
  hudBadge: string;
  primaryRgb: [number, number, number];
  secondaryRgb: [number, number, number];
  accentRgb: [number, number, number];
  motionStyle: "ORBITAL" | "WARP" | "RADAR" | "CINEMATIC_PAN";
  beats: VideoStoryboardBeat[];
  directorModel: string;
}

export interface VideoGenerationJob {
  jobId: string;
  prompt: string;
  characterName?: string;
  aspectRatio: "16:9" | "9:16" | "1:1";
  durationSeconds: number;
  fps: 30 | 60;
  resolution?: string;
  status: "QUEUED" | "PROCESSING" | "COMPLETED" | "FAILED";
  progressPercent: number;
  engineMode?: string;
  videoUrl?: string;
  previewThumbnailUrl?: string;
  outputFileName?: string;
  fileSizeBytes?: number;
  storyboard?: VideoStoryboardPlan;
  error?: string;
  createdAt: number;
  updatedAt?: number;
  completedAt?: number;
}

export interface SubmitVideoJobParams {
  prompt: string;
  aspectRatio?: "16:9" | "9:16" | "1:1";
  durationSeconds?: number;
  fps?: 30 | 60;
  characterName?: string;
  waitForCompletion?: boolean;
}

export interface IVideoGenerationEngine {
  submitVideoJob(params: SubmitVideoJobParams): Promise<VideoGenerationJob>;
  getJobStatus(jobId: string): Promise<VideoGenerationJob | null>;
  cancelJob(jobId: string): Promise<boolean>;
}
