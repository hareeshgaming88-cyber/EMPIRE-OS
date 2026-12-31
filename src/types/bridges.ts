// File: src/types/bridges.ts
// Standardized Empire OS cross-studio bridge payload contracts.

import type { FlowAspectRatio, FlowCameraMotion, FlowToMalayalamBridgePayload } from "./googleFlowBridge";

export type { FlowToMalayalamBridgePayload };

/**
 * Timed mechanical sound-design cue synced to a 3D CGI assembly sequence
 * so Google Flow Studio and Malayalam Video Studio stay aligned.
 */
export interface AssemblySoundSyncCue {
  timeSec: number;
  endSec: number;
  cue: string;
  description: string;
}

/**
 * Standardized payload emitted from 3D CGI Assembly Studio to Google Flow Studio
 * via Empire OS appActionBus (`target: "google_flow", action: "import_assembly_render"`).
 */
export interface AssemblyToFlowPayload {
  bridgeVersion: "1.0";
  sourceModule: "3D_CGI_ASSEMBLY_STUDIO";
  targetModule: "GOOGLE_FLOW_STUDIO";
  timestamp: string;
  camera_rig: string;
  lighting_setup: string;
  material_physics: string;
  aspect_ratio: FlowAspectRatio;
  continuity_seed: number;
  sound_sync_cues: AssemblySoundSyncCue[];
  renderConfig: {
    subjectName: string;
    masterVisualPrompt: string;
    aspectRatio: FlowAspectRatio;
    recommendedCameraMotion: FlowCameraMotion;
    audioCue: string;
    autoStartRender: boolean;
  };
}

