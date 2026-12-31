// File: src/services/googleFlowService.ts
// Client-side service layer for Google Flow Studio.
// Communicates strictly with server-side /api/flow/* routes (never imports @google/genai on the client).

import { dispatchTabAction } from "../state/appActionBus";
import {
  renderSmartCinematicSceneCanvas,
  validateRasterImageElement,
} from "./cinematicFallbackCanvas";
import type {
  FlowAspectRatio,
  FlowAssetResult,
  FlowBridgeStatus,
  FlowCameraMotion,
  FlowCgiPresetImport,
  FlowEnhanceResult,
  FlowMood,
  FlowRoutingMode,
  FlowToMalayalamBridgePayload,
} from "../types/googleFlowBridge";

export type {
  FlowActiveEngine,
  FlowAspectRatio,
  FlowAssetResult,
  FlowBridgeStatus,
  FlowCameraMotion,
  FlowCgiPresetImport,
  FlowEnhanceResult,
  FlowMood,
  FlowRoutingMode,
  FlowStudioMode,
  FlowToMalayalamBridgePayload,
} from "../types/googleFlowBridge";

const BRIDGE_HISTORY_STORAGE_KEY = "empire_os_google_flow_history_v1";

export const CGI_IMPORT_PRESETS: FlowCgiPresetImport[] = [
  {
    id: "preset-modern-bus",
    title: "Modern Bus Highway Reveal",
    prompt:
      "Photorealistic aerodynamic modern passenger bus speeding down a sunlit open coastal highway, glossy metallic body reflections, golden hour flares, wheel motion blur, 4k CGI commercial",
    cameraMotion: "Tracking Shot",
    mood: "Cinematic",
    aspectRatio: "16:9",
  },
  {
    id: "preset-cyber-sports-car",
    title: "Cyber Sports Car (Neon Rain)",
    prompt:
      "Sleek matte-obsidian cyber sports car assembling and launching on wet asphalt under neon cyan and magenta rain reflections, sparks flying, anamorphic lens flare, 4k photorealistic",
    cameraMotion: "Whip Pan",
    mood: "Sci-Fi",
    aspectRatio: "9:16",
  },
  {
    id: "preset-heavy-cargo-truck",
    title: "Heavy Cargo Truck Convoy",
    prompt:
      "Massive armored futuristic heavy cargo truck roaring through a misty mountain highway pass at dawn, diesel exhaust trails, dramatic warm headlights piercing fog, 4k cinema",
    cameraMotion: "Drone Aerial",
    mood: "Mass Action",
    aspectRatio: "16:9",
  },
  {
    id: "preset-luxury-smartwatch",
    title: "Luxury Titanium Smartwatch",
    prompt:
      "Macro luxury product commercial of a brushed titanium smartwatch assembling in mid-air on a dark obsidian pedestal, glowing sapphire OLED screen, crisp studio rim lighting, 4k",
    cameraMotion: "Slow Push-In",
    mood: "Cinematic",
    aspectRatio: "9:16",
  },
  {
    id: "preset-modern-glass-villa",
    title: "Modern Glass Villa",
    prompt:
      "Architectural drone reveal of a futuristic cantilevered glass villa overlooking Kerala backwaters at twilight, warm glowing interior lights, serene water reflections, 4k photorealistic",
    cameraMotion: "Drone Aerial",
    mood: "Emotional",
    aspectRatio: "16:9",
  },
  {
    id: "preset-scifi-drone",
    title: "Sci-Fi Tactical Drone",
    prompt:
      "Carbon-fiber autonomous tactical drone locking titanium rotors in mid-air inside a cyber rainstorm, glowing cyan plasma rings, dramatic slow motion sparks, 4k CGI",
    cameraMotion: "Tracking Shot",
    mood: "Sci-Fi",
    aspectRatio: "9:16",
  },
];

export async function checkGoogleFlowStatus(): Promise<FlowBridgeStatus> {
  const res = await fetch("/api/flow/status", { method: "GET" });
  if (!res.ok) {
    throw new Error(`Failed to reach Flow Engine status (HTTP ${res.status}).`);
  }
  return (await res.json()) as FlowBridgeStatus;
}

export async function enhanceFlowPrompt(params: {
  prompt: string;
  cameraMotion: FlowCameraMotion;
  aspectRatio: FlowAspectRatio;
}): Promise<FlowEnhanceResult> {
  const res = await fetch("/api/flow/enhance-prompt", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || "Prompt enhancement failed.");
  }
  return data as FlowEnhanceResult;
}

function verifyImageDataUrl(
  src: string,
  aspectRatio: FlowAspectRatio
): Promise<boolean> {
  return new Promise((resolve) => {
    if (!src || src.startsWith("data:image/svg")) {
      resolve(false);
      return;
    }
    const img = new Image();
    if (!src.startsWith("data:")) img.crossOrigin = "anonymous";
    const t = window.setTimeout(() => resolve(false), 12000);
    img.onload = () => {
      window.clearTimeout(t);
      const check = validateRasterImageElement(img, aspectRatio);
      resolve(check.ok);
    };
    img.onerror = () => {
      window.clearTimeout(t);
      resolve(false);
    };
    img.src = src;
  });
}

export async function generateFlowFrame(params: {
  prompt: string;
  enhancedPrompt?: string;
  aspectRatio: FlowAspectRatio;
  cameraMotion: FlowCameraMotion;
  routingMode: FlowRoutingMode;
  suggestedMood: FlowMood;
  suggestedMalayalamSubtitle?: string;
  sceneIndex?: number;
}): Promise<FlowAssetResult> {
  const promptForBackup = params.enhancedPrompt || params.prompt;
  try {
    const res = await fetch("/api/flow/generate-frame", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(params),
      signal: AbortSignal.timeout(25000),
    });
    const data = await res.json();
    if (res.ok && data?.success && data?.asset) {
      const asset = data.asset as FlowAssetResult & { requiresBackupCanvas?: boolean };
      if (!asset.requiresBackupCanvas && asset.mediaUrl) {
        const valid = await verifyImageDataUrl(asset.mediaUrl, params.aspectRatio);
        if (valid) return asset;
      }
      // Server requested backup canvas or returned a placeholder -> render 3D-shaded cinematic scene
      const canvasUrl = renderSmartCinematicSceneCanvas({
        prompt: promptForBackup,
        aspectRatio: params.aspectRatio,
        sceneIdx: params.sceneIndex ?? 0,
      });
      return {
        ...asset,
        mediaUrl: canvasUrl,
        providerLabel: "Smart 3D Cinematic Scene Engine (Zero Bee Backup)",
        modelUsed: "cinematic-canvas-3d",
      };
    }
    throw new Error(data?.error || `Frame generation failed (HTTP ${res.status}).`);
  } catch {
    const canvasUrl = renderSmartCinematicSceneCanvas({
      prompt: promptForBackup,
      aspectRatio: params.aspectRatio,
      sceneIdx: params.sceneIndex ?? 0,
    });
    return {
      id: `flow-backup-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      type: "image",
      mediaUrl: canvasUrl,
      aspectRatio: params.aspectRatio,
      durationSeconds: 5,
      originalPrompt: params.prompt,
      enhancedVisualPrompt: promptForBackup,
      cameraMotion: params.cameraMotion,
      suggestedMalayalamSubtitle: params.suggestedMalayalamSubtitle || "",
      suggestedMood: params.suggestedMood,
      engineUsed: "CLOUD_API",
      badgeLabel: "CINEMATIC SCENE ENGINE (BACKUP)",
      providerLabel: "Smart 3D Cinematic Scene Engine",
      modelUsed: "cinematic-canvas-3d",
      createdAt: new Date().toISOString(),
    };
  }
}

export async function generateStaggeredFlowFrames(
  prompts: string[],
  options: {
    aspectRatio: FlowAspectRatio;
    cameraMotion: FlowCameraMotion;
    routingMode: FlowRoutingMode;
    suggestedMood: FlowMood;
  }
): Promise<FlowAssetResult[]> {
  const results: FlowAssetResult[] = [];
  for (let i = 0; i < prompts.length; i += 1) {
    if (i > 0) {
      await new Promise((r) => setTimeout(r, 1200));
    }
    const asset = await generateFlowFrame({
      prompt: prompts[i],
      aspectRatio: options.aspectRatio,
      cameraMotion: options.cameraMotion,
      routingMode: options.routingMode,
      suggestedMood: options.suggestedMood,
      sceneIndex: i,
    });
    results.push(asset);
  }
  return results;
}

export async function generateFlowVideo(params: {
  prompt: string;
  enhancedPrompt?: string;
  aspectRatio: FlowAspectRatio;
  cameraMotion: FlowCameraMotion;
  routingMode: FlowRoutingMode;
  suggestedMood: FlowMood;
  durationSeconds?: number;
  referenceImageDataUrl?: string;
  suggestedMalayalamSubtitle?: string;
}): Promise<
  | { ok: true; asset: FlowAssetResult }
  | { ok: false; requiresPaidKey?: boolean; error: string; badgeLabel?: string }
> {
  const res = await fetch("/api/flow/generate-video", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success || !data?.asset) {
    return {
      ok: false,
      requiresPaidKey: Boolean(data?.requiresPaidKey || res.status === 402),
      badgeLabel: data?.badgeLabel,
      error: data?.error || `Video generation failed (HTTP ${res.status}).`,
    };
  }
  return { ok: true, asset: data.asset as FlowAssetResult };
}

export function buildFlowToMalayalamPayload(
  asset: FlowAssetResult
): FlowToMalayalamBridgePayload {
  return {
    bridgeVersion: "1.0",
    sourceModule: "GOOGLE_FLOW_STUDIO",
    targetModule: "MALAYALAM_VIDEO_STUDIO",
    timestamp: new Date().toISOString(),
    asset: {
      id: asset.id,
      type: asset.type,
      mediaUrl: asset.mediaUrl,
      aspectRatio: asset.aspectRatio,
      durationSeconds: asset.durationSeconds,
    },
    sceneMetadata: {
      originalPrompt: asset.originalPrompt,
      enhancedVisualPrompt: asset.enhancedVisualPrompt,
      cameraMotion: asset.cameraMotion,
      suggestedMalayalamSubtitle: asset.suggestedMalayalamSubtitle,
      suggestedMood: asset.suggestedMood,
    },
  };
}

export function sendFlowAssetToMalayalamStudio(
  asset: FlowAssetResult
): FlowToMalayalamBridgePayload {
  const payload = buildFlowToMalayalamPayload(asset);
  dispatchTabAction({
    target: "video_studio",
    action: "import_flow_asset",
    parameters: payload as unknown as Record<string, any>,
  });
  return payload;
}

export function loadFlowHistory(): FlowAssetResult[] {
  try {
    const raw = localStorage.getItem(BRIDGE_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.slice(0, 12) : [];
  } catch {
    return [];
  }
}

export function saveFlowHistory(items: FlowAssetResult[]): void {
  try {
    // Strip massive base64 videos before persisting to localStorage to stay under quota
    const compact = items.slice(0, 12).map((item) => ({
      ...item,
      mediaUrl:
        item.mediaUrl.length > 250_000 && item.fallbackSvgDataUrl
          ? item.fallbackSvgDataUrl
          : item.mediaUrl.length > 600_000
          ? item.fallbackSvgDataUrl || ""
          : item.mediaUrl,
    }));
    localStorage.setItem(BRIDGE_HISTORY_STORAGE_KEY, JSON.stringify(compact));
  } catch {
    // Ignore storage quota warnings cleanly
  }
}
