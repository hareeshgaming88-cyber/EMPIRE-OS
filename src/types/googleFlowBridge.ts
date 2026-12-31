// File: src/types/googleFlowBridge.ts
// Shared strict TypeScript schemas for Google Flow Studio & Malayalam Video Studio bridge.

export type FlowRoutingMode = "auto_hybrid" | "local_bridge" | "cloud_api";
export type FlowActiveEngine = "LOCAL_BRIDGE" | "CLOUD_API";
export type FlowStudioMode = "flow_video" | "flow_frames";
export type FlowAspectRatio = "16:9" | "9:16" | "1:1";
export type FlowCameraMotion =
  | "Tracking Shot"
  | "Drone Aerial"
  | "Slow Push-In"
  | "Whip Pan"
  | "Static Cinematic";
export type FlowMood = "Mass Action" | "Sci-Fi" | "Emotional" | "Cinematic";

/**
 * Standardized cross-studio bridge JSON payload emitted over Empire OS appActionBus
 * when sending generated Flow videos or storyboard frames to Malayalam Video Studio.
 */
export interface FlowToMalayalamBridgePayload {
  bridgeVersion: "1.0";
  sourceModule: "GOOGLE_FLOW_STUDIO";
  targetModule: "MALAYALAM_VIDEO_STUDIO";
  timestamp: string;
  asset: {
    id: string;
    type: "video" | "image";
    mediaUrl: string;
    aspectRatio: "9:16" | "16:9" | "1:1";
    durationSeconds: number;
  };
  sceneMetadata: {
    originalPrompt: string;
    enhancedVisualPrompt: string;
    cameraMotion: string;
    suggestedMalayalamSubtitle: string;
    suggestedMood: FlowMood;
  };
}

export interface FlowBridgeStatus {
  ok: boolean;
  healthToken: "FLOW_ENGINE: ONLINE";
  localBridgeUrl: string;
  localBridgeActive: boolean;
  localBridgeLatencyMs: number | null;
  localBridgeError?: string;
  cloudApiConfigured: boolean;
  paidMediaKeyEnabled: boolean;
  activeEngine: FlowActiveEngine;
  badgeLabel: string;
  supportedModels: {
    promptEnhancer: string;
    videoCloud: string;
    imageCloud: string;
    imageFreeFallback: string;
  };
}

export interface FlowEnhanceResult {
  success: boolean;
  originalPrompt: string;
  enhancedVisualPrompt: string;
  suggestedMalayalamSubtitle: string;
  suggestedMood: FlowMood;
  cameraMotion: FlowCameraMotion;
  provider: string;
  model: string;
}

export interface FlowAssetResult {
  id: string;
  type: "video" | "image";
  mediaUrl: string;
  fallbackSvgDataUrl?: string;
  aspectRatio: FlowAspectRatio;
  durationSeconds: number;
  originalPrompt: string;
  enhancedVisualPrompt: string;
  cameraMotion: FlowCameraMotion;
  suggestedMalayalamSubtitle: string;
  suggestedMood: FlowMood;
  engineUsed: FlowActiveEngine;
  badgeLabel: string;
  providerLabel: string;
  modelUsed: string;
  createdAt: string;
  note?: string;
}

export interface FlowCgiPresetImport {
  id: string;
  title: string;
  prompt: string;
  cameraMotion: FlowCameraMotion;
  mood: FlowMood;
  aspectRatio: FlowAspectRatio;
}
