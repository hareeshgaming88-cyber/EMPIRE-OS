// File: src/services/jarvisOrchestrator.ts
// Autonomous Multi-Studio Orchestrator for Empire OS (Jarvis Core + appActionBus).
// Detects natural-language commands (English, Malayalam, Manglish) and chains
// 3D CGI Assembly -> Google Flow -> Malayalam Video Studio (or Meesho / Action Reel -> Video Studio)
// using the HD Photorealistic 4-Frame Video & 4-Layer Procedural Web Audio Engine.

import { dispatchTabAction } from "../state/appActionBus";
import { buildPhysicalAssemblyMetadata } from "../components/cgi/cgiPhysicsPrompt";
import {
  BUS_HIGHWAY_PRESET,
  CGI_BUILT_IN_PRESETS,
  type CgiSceneConfig,
} from "../components/cgi/cgiTypes";
import type { AssemblyToFlowPayload } from "../types/bridges";
import type {
  FlowAspectRatio,
  FlowToMalayalamBridgePayload,
} from "../types/googleFlowBridge";
import {
  fetchFourPhotorealFrames,
  renderPhotorealReelWebm,
  type PhotorealReelScene,
  type ReelSfxKind,
} from "./photorealReelEngine";

export type AutonomousPipelineId = "cgi_video" | "action_scene" | "meesho_reel";

export interface DetectedPipelineIntent {
  pipeline: AutonomousPipelineId;
  topic: string;
  aspectRatio: FlowAspectRatio;
  language: "malayalam" | "english" | "bilingual";
}

export type OrchestratorStepStatus = "pending" | "running" | "done" | "fallback";

export interface OrchestratorStepState {
  id: string;
  index: number;
  total: number;
  label: string;
  detail: string;
  status: OrchestratorStepStatus;
}

export interface OrchestratorScenePreview {
  title: string;
  subtitleMl: string;
  subtitleEn?: string;
  imageUrl?: string;
  sfxKind?: ReelSfxKind;
  sfxLabel?: string;
  durationSec: number;
}

export interface OrchestratorResult {
  pipeline: AutonomousPipelineId;
  title: string;
  aspectRatio: "9:16" | "16:9";
  videoUrl: string | null;
  imageUrl: string | null;
  frameUrls?: string[];
  hasAudio?: boolean;
  realFramesCount?: number;
  mimeType: string;
  subtitleMl: string;
  subtitleEn: string;
  promptUsed: string;
  continuitySeed?: number;
  soundCueCount?: number;
  targetStudio: string;
  targetStudioLabel: string;
  providerSummary: string;
  fallbackUsed: boolean;
  scenes: OrchestratorScenePreview[];
  createdAt: string;
}

export interface OrchestratorRunState {
  runId: string;
  pipeline: AutonomousPipelineId;
  headline: string;
  command: string;
  status: "running" | "done";
  steps: OrchestratorStepState[];
  activeStepIdx: number;
  progressPct: number;
  result?: OrchestratorResult;
  startedAt: string;
  finishedAt?: string;
}

export const AUTONOMOUS_QUICK_CHIPS = [
  {
    id: "chip-cgi-bus",
    label: "⚡ Auto-Create 3D Bus Reel",
    command: "Make a 3D CGI 9:16 video of a futuristic KSRTC cyber bus in Kerala rain with Malayalam narration",
  },
  {
    id: "chip-mass-action",
    label: "🎬 Auto-Create Mass Action Scene",
    command: "Auto-Create Mass Action Scene in Kerala rain and fire with Malayalam dialogue",
  },
  {
    id: "chip-meesho-reel",
    label: "🛍️ Auto-Create Meesho Viral Reel",
    command: "Create a viral Meesho product reel in Malayalam for travel gadgets",
  },
] as const;

/**
 * Triggers the Jarvis Autonomous Orchestrator from ANY active screen by bringing
 * Jarvis Core (`jarvis`) to the foreground and dispatching the command automatically.
 */
export function triggerGlobalJarvisPipeline(command: string): boolean {
  const clean = (command || "").trim();
  if (!clean) return false;
  return dispatchTabAction({
    target: "jarvis",
    action: "focus_and_run",
    parameters: { command: clean },
  });
}

const CREATE_VERBS =
  /(auto[- ]?create|create|make|build|generate|produce|render|shoot|reel|video|short|ഉണ്ടാക്ക|നിർമ്മിക്ക|ക്രിയേറ്റ്|ചെയ്യ|വീഡിയോ|റീൽ)/i;

const GENERIC_VIDEO_KEYWORDS =
  /\b(video|reel|reels|short|shorts|clip|trailer|teaser|cinema|cinematic|movie|story\s*reel|viral\s*reel)\b|വീഡിയോ|റീൽ/i;

const CGI_KEYWORDS =
  /(3d\s*cgi|3d\s*assembly|cgi\s*video|cgi\s*reel|3d\s*bus|futuristic\s*bus|cyber\s*bus|ksrtc|sports\s*car|cargo\s*truck|smartwatch|3d\s*drone|3d\s*villa|3d\s*robot|assembly\s*video|3d\s+video|3d\s+reel|3ഡി|ബസ്)/i;

const ACTION_KEYWORDS =
  /(mass\s*action|action\s*scene|movie\s*entry|hero\s*entry|mass\s*entry|gangster|rain\s*and\s*fire|cyber\s*warrior|മാസ്|ആക്ഷൻ|നായകൻ|മഴയത്ത്|സിനിമ)/i;

const MEESHO_KEYWORDS =
  /(meesho|affiliate|dropship|viral\s*product|product\s*reel|travel\s*gadget|kitchen\s*gadget|മീഷോ|പ്രൊഡക്ട്)/i;

export function detectAutonomousPipelineIntent(
  rawText: string
): DetectedPipelineIntent | null {
  const text = (rawText || "").trim();
  if (!text || text.length < 4) return null;

  if (/^(open|show|go to|launch|navigate)\b/i.test(text) && !CREATE_VERBS.test(text.replace(/^open\b/i, ""))) {
    return null;
  }

  const aspectRatio: FlowAspectRatio = /\b(16:9|landscape|wide|horizontal|youtube)\b/i.test(text)
    ? "16:9"
    : "9:16";
  const wantsEnglishOnly = /\benglish\s+only\b/i.test(text) && !/malayalam|മലയാളം/i.test(text);
  const language: "malayalam" | "english" | "bilingual" = wantsEnglishOnly
    ? "english"
    : /malayalam|മലയാളം|manglish/i.test(text)
    ? "malayalam"
    : "malayalam";

  const hasVerb = CREATE_VERBS.test(text);

  if (MEESHO_KEYWORDS.test(text) && hasVerb) {
    return { pipeline: "meesho_reel", topic: text, aspectRatio: "9:16", language };
  }
  if (CGI_KEYWORDS.test(text) && (hasVerb || /3d\s*cgi|3d\s*bus|futuristic\s*bus|ksrtc/i.test(text))) {
    return { pipeline: "cgi_video", topic: text, aspectRatio, language };
  }
  if (ACTION_KEYWORDS.test(text) && (hasVerb || /mass\s*action|action\s*scene/i.test(text))) {
    return { pipeline: "action_scene", topic: text, aspectRatio, language };
  }
  // Catch-all for any video/reel/3D creation prompt so Jarvis never opens unrelated legacy windows
  if (hasVerb && GENERIC_VIDEO_KEYWORDS.test(text)) {
    return { pipeline: "action_scene", topic: text, aspectRatio, language };
  }

  return null;
}

function makeSteps(pipeline: AutonomousPipelineId): OrchestratorStepState[] {
  if (pipeline === "cgi_video") {
    return [
      { id: "prompt", index: 1, total: 4, label: "Generating 3D Physics Prompt", detail: "Waiting...", status: "pending" },
      { id: "flow", index: 2, total: 4, label: "Preloading 4 Photorealistic HD Frames", detail: "Waiting...", status: "pending" },
      { id: "audio", index: 3, total: 4, label: "Mixing 4-Layer Audio & Malayalam Subtitles", detail: "Waiting...", status: "pending" },
      { id: "done", index: 4, total: 4, label: "Final HD Video Ready!", detail: "Waiting...", status: "pending" },
    ];
  }
  if (pipeline === "meesho_reel") {
    return [
      { id: "script", index: 1, total: 4, label: "Finding Product & Writing 4-Beat Script", detail: "Waiting...", status: "pending" },
      { id: "realism", index: 2, total: 4, label: "Preloading 4 Photorealistic HD Frames", detail: "Waiting...", status: "pending" },
      { id: "render", index: 3, total: 4, label: "Mixing 4-Layer Audio & 9:16 Reel", detail: "Waiting...", status: "pending" },
      { id: "done", index: 4, total: 4, label: "Final HD Video Ready!", detail: "Waiting...", status: "pending" },
    ];
  }
  return [
    { id: "script", index: 1, total: 4, label: "Planning 4-Scene Action Storyboard", detail: "Waiting...", status: "pending" },
    { id: "realism", index: 2, total: 4, label: "Preloading 4 Photorealistic HD Frames", detail: "Waiting...", status: "pending" },
    { id: "render", index: 3, total: 4, label: "Mixing 4-Layer Audio & Malayalam Subtitles", detail: "Waiting...", status: "pending" },
    { id: "done", index: 4, total: 4, label: "Final HD Video Ready!", detail: "Waiting...", status: "pending" },
  ];
}

function getHeadline(pipeline: AutonomousPipelineId): string {
  if (pipeline === "cgi_video") return "Pipeline A: 3D CGI → 4 HD Flux Frames → Audio-Muxed WebM";
  if (pipeline === "meesho_reel") return "Pipeline B: Meesho Product → 4 HD Flux Frames → 9:16 Reel";
  return "Pipeline B: Mass Action → 4 HD Flux Frames → Audio-Muxed WebM";
}

function pickLocalCgiPreset(topic: string): CgiSceneConfig {
  const lower = topic.toLowerCase();
  if (/car|sports|lamborghini|ferrari|mustang|coupe/.test(lower)) {
    return CGI_BUILT_IN_PRESETS.find((p) => p.id.includes("car")) || BUS_HIGHWAY_PRESET;
  }
  if (/truck|cargo|lorry|convoy/.test(lower)) {
    return CGI_BUILT_IN_PRESETS.find((p) => p.id.includes("truck")) || BUS_HIGHWAY_PRESET;
  }
  if (/watch|smartwatch/.test(lower)) {
    return CGI_BUILT_IN_PRESETS.find((p) => p.id.includes("watch")) || BUS_HIGHWAY_PRESET;
  }
  if (/villa|house|home|building/.test(lower)) {
    return CGI_BUILT_IN_PRESETS.find((p) => p.id.includes("villa") || p.id.includes("house")) || BUS_HIGHWAY_PRESET;
  }
  if (/drone|quad|uav/.test(lower)) {
    return CGI_BUILT_IN_PRESETS.find((p) => p.id.includes("drone")) || BUS_HIGHWAY_PRESET;
  }
  return BUS_HIGHWAY_PRESET;
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 900000) + 10000;
}

function buildFourCgiScenes(
  subject: string,
  userPrompt: string,
  baseSeed: number,
  hookMl: string,
  aspectRatio: "9:16" | "16:9"
): PhotorealReelScene[] {
  const ratioTag = aspectRatio === "9:16" ? "vertical 9:16 composition" : "widescreen 16:9 cinema composition";
  const core = `${userPrompt.replace(/\b(9:16|16:9|make a|create a|video of|with malayalam narration)\b/gi, "").trim() || subject}`;
  const realism = `photorealistic 35mm cinema still, physically based materials, natural wet reflections, volumetric atmosphere, crisp focus, high dynamic range, no text, no watermark, ${ratioTag}`;

  return [
    {
      title: "01 · Hook / Establishing",
      subtitleMl: hookMl || `${subject} — എഞ്ചിൻ ഇരമ്പുന്നു!`,
      subtitleEn: `${subject} — Chassis locks onto the wet highway.`,
      visualPrompt: `Dramatic wide establishing shot of ${core}, heavy reinforced steel chassis and glowing headlights powering up on a rain-slicked Kerala asphalt highway at dusk, ${realism}`,
      sfxKind: "ambient_intro",
      sfxLabel: "Ambient Intro + Hook",
      seed: baseSeed + 101,
      durationSec: 2.8,
    },
    {
      title: "02 · Assembly Build",
      subtitleMl: "ഹൈഡ്രോളിക് പാനലുകൾ കൃത്യമായി ലോക്കാകുന്നു.",
      subtitleEn: "Brushed metal armor panels locking tightly into place.",
      visualPrompt: `Extreme close-up industrial macro shot of ${core}, precision hydraulic pistons and brushed steel mechanical armor panels locking seamlessly with subtle sparks and micro-scratches, warm tungsten shop rim light, ${realism}`,
      sfxKind: "build_riser",
      sfxLabel: "Hydraulic + Riser",
      seed: baseSeed + 202,
      durationSec: 2.8,
    },
    {
      title: "03 · Climax / Peak Action",
      subtitleMl: "മഴയും മിന്നലും കീറിമുറിച്ച് അതിവേഗ യാത്ര!",
      subtitleEn: "Carving through heavy Kerala monsoon rain and neon mist.",
      visualPrompt: `Low-angle tracking action shot of ${core} tearing down a lush rain-soaked Kerala highway during a dramatic monsoon thunderstorm, water spray exploding off massive tires, vibrant emerald palms and glowing reflections, ${realism}`,
      sfxKind: "peak_impact",
      sfxLabel: "Bass Drop + Roar",
      seed: baseSeed + 303,
      durationSec: 2.8,
    },
    {
      title: "04 · Mass Finale",
      subtitleMl: `${subject} — ഭാവിയുടെ കരുത്ത്!`,
      subtitleEn: `${subject} — Built for the next era.`,
      visualPrompt: `Epic blockbuster hero reveal of the fully assembled ${core} framed in crisp golden-hour twilight light after rain, wet mirror road reflections, dramatic depth of field, commercial automotive photography, ${realism}`,
      sfxKind: "outro_swell",
      sfxLabel: "Outro Swell",
      seed: baseSeed + 404,
      durationSec: 2.8,
    },
  ];
}

function buildFourActionScenes(
  title: string,
  userPrompt: string,
  baseSeed: number,
  apiScenes: any[] | undefined,
  hookMl: string,
  hookEn: string,
  aspectRatio: "9:16" | "16:9"
): PhotorealReelScene[] {
  const ratioTag = aspectRatio === "9:16" ? "vertical 9:16 composition" : "widescreen 16:9 cinema composition";
  const core = userPrompt.replace(/\b(auto-?create|create|make|with malayalam dialogue)\b/gi, "").trim() || title;
  const realism = `authentic Malayalam cinema still, 35mm anamorphic lens, natural human skin texture, wet asphalt reflections, crisp lighting, natural film grain, no text, no watermark, ${ratioTag}`;
  const sfxOrder: ReelSfxKind[] = ["ambient_intro", "build_riser", "peak_impact", "outro_swell"];
  const sfxLabels = ["Ambient Intro + Hook", "Hydraulic + Riser", "Bass Drop + Thunder", "Outro Swell"];

  const defaultShots = [
    {
      title: "01 · Hook / Establishing",
      ml: hookMl,
      en: hookEn,
      vis: `Dramatic wide establishing shot of ${core}, convoy SUV headlights cutting through Kerala monsoon night mist, glowing streetlamps on wet road, ${realism}`,
    },
    {
      title: "02 · Action Build",
      ml: "ഓരോ നിമിഷവും തീപ്പൊരി പോലെ ഉയരുന്നു.",
      en: "Every heartbeat builds the calm before the storm.",
      vis: `Tight cinematic detail shot of ${core}, bearded South Indian hero hand gripping a metallic door handle in heavy rain, glowing warm ember sparks reflecting on wet steel, ${realism}`,
    },
    {
      title: "03 · Climax / Detail",
      ml: "മഴയും തീയും അവന്റെ വഴി തടയില്ല!",
      en: "Neither storm nor fire can stop his entry.",
      vis: `Dynamic low-angle slow-motion shot of an intense South Indian action hero in a soaked dark shirt striding boldly through pouring monsoon rain and warm orange firelight embers, dramatic rim light, ${realism}`,
    },
    {
      title: "04 · Mass Finale",
      ml: "ഇത് അവന്റെ കളിയാണ്. അവൻ എത്തിക്കഴിഞ്ഞു!",
      en: "The countdown is over. He has arrived.",
      vis: `Iconic blockbuster hero finale silhouette framed against bright car beams and drifting fire embers after heavy rain, crisp high-contrast cinema color grade, ${realism}`,
    },
  ];

  return defaultShots.map((d, idx) => {
    const api = Array.isArray(apiScenes) ? apiScenes[idx] : null;
    return {
      title: api?.title || d.title,
      subtitleMl: api?.subtitleMl || api?.narrationMl || d.ml,
      subtitleEn: api?.subtitleEn || api?.narrationEn || d.en,
      visualPrompt: api?.visualPrompt
        ? `${String(api.visualPrompt).slice(0, 420)}, ${realism}`
        : d.vis,
      sfxKind: sfxOrder[idx],
      sfxLabel: sfxLabels[idx],
      seed: baseSeed + (idx + 1) * 137,
      durationSec: 2.8,
    };
  });
}

function buildFourMeeshoScenes(
  productName: string,
  productPrice: string,
  baseSeed: number,
  apiScenes: any[] | undefined,
  hookMl: string,
  aspectRatio: "9:16" | "16:9"
): PhotorealReelScene[] {
  const ratioTag = aspectRatio === "9:16" ? "vertical 9:16 composition" : "widescreen 16:9 cinema composition";
  const realism = `crisp commercial product photography, warm natural Kerala daylight, shallow depth of field, vibrant clean colors, ultra sharp texture, no text, no watermark, ${ratioTag}`;
  const sfxOrder: ReelSfxKind[] = ["ambient_intro", "build_riser", "peak_impact", "outro_swell"];
  const sfxLabels = ["Ambient Intro + Hook", "Build Riser", "Peak Bass Impact", "Outro Swell"];

  const defaults = [
    {
      title: "01 · Hook / Reveal",
      ml: hookMl,
      en: `Only ₹${productPrice}! This clever travel gadget went viral.`,
      vis: `Bright eye-catching commercial hero shot of ${productName} held naturally against a warm blurred tropical Kerala travel backdrop, crisp morning sunlight, ${realism}`,
    },
    {
      title: "02 · Build & Quality",
      ml: "ചെറുതാണെങ്കിലും ഡിസൈൻ സൂപ്പറാണ്!",
      en: "Compact build with smart everyday precision.",
      vis: `Extreme macro studio close-up of ${productName} on a clean wooden tabletop showing sleek matte finish, buttons, and fine build quality, soft warm rim light, ${realism}`,
    },
    {
      title: "03 · Climax Demo",
      ml: "യാത്രയിലും വീട്ടിലും ഒരുപോലെ ഉപകാരപ്രദം.",
      en: "Effortless to carry and use anywhere on the go.",
      vis: `Lifestyle commercial photo of a smiling young Indian traveler using ${productName} outdoors on a scenic lush green Kerala highway trip, natural overcast daylight, ${realism}`,
    },
    {
      title: "04 · Finale Offer",
      ml: `₹${productPrice} ലിമിറ്റഡ് ഓഫർ — ഇപ്പോൾ തന്നെ നേടൂ!`,
      en: `Limited ₹${productPrice} deal — grab yours today!`,
      vis: `Clean premium flat-lay commercial packshot of ${productName} with subtle golden-hour shadow streaks, neat modern travel accessories around it, crisp studio contrast, ${realism}`,
    },
  ];

  return defaults.map((d, idx) => {
    const api = Array.isArray(apiScenes) ? apiScenes[idx] : null;
    return {
      title: api?.title || d.title,
      subtitleMl: api?.narrationMl || api?.subtitleMl || d.ml,
      subtitleEn: api?.narrationEn || api?.subtitleEn || d.en,
      visualPrompt: d.vis,
      sfxKind: sfxOrder[idx],
      sfxLabel: sfxLabels[idx],
      seed: baseSeed + (idx + 1) * 193,
      durationSec: 2.8,
    };
  });
}

async function fetchJsonSafe(url: string, body: Record<string, any>, timeoutMs = 15000): Promise<any | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export interface RunPipelineOptions {
  intent: DetectedPipelineIntent;
  onUpdate: (state: OrchestratorRunState) => void;
}

export async function runAutonomousPipeline(
  options: RunPipelineOptions
): Promise<OrchestratorRunState> {
  const { intent, onUpdate } = options;
  const runId = `orch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
  const steps = makeSteps(intent.pipeline);
  const targetAspect: "9:16" | "16:9" = intent.aspectRatio === "16:9" ? "16:9" : "9:16";
  const baseSeed = hashSeed(`${intent.topic}-${Date.now()}`);

  const state: OrchestratorRunState = {
    runId,
    pipeline: intent.pipeline,
    headline: getHeadline(intent.pipeline),
    command: intent.topic,
    status: "running",
    steps,
    activeStepIdx: 0,
    progressPct: 8,
    startedAt: new Date().toISOString(),
  };

  const emit = () => {
    onUpdate({
      ...state,
      steps: state.steps.map((s) => ({ ...s })),
    });
  };

  const markStep = (idx: number, status: OrchestratorStepStatus, detail: string, pct: number) => {
    state.steps[idx] = { ...state.steps[idx], status, detail };
    state.activeStepIdx = idx;
    state.progressPct = pct;
    emit();
  };

  emit();

  let fallbackUsed = false;

  if (intent.pipeline === "cgi_video") {
    // STEP 1: Physics prompt & blueprint
    markStep(0, "running", "Building physically grounded 3D assembly blueprint...", 15);
    const localPreset = pickLocalCgiPreset(intent.topic);
    const [directorResp, enhResp] = await Promise.all([
      fetchJsonSafe("/api/cgi/scene-director", { prompt: intent.topic }, 15000),
      fetchJsonSafe("/api/flow/enhance-prompt", { prompt: intent.topic, aspectRatio: targetAspect }, 12000),
    ]);

    const sceneConfig: CgiSceneConfig = directorResp?.scene || localPreset;
    if (!directorResp?.scene) fallbackUsed = true;
    const physics = buildPhysicalAssemblyMetadata(sceneConfig, intent.topic, "hero_3q", targetAspect);

    dispatchTabAction({
      target: "cgi_assembly_studio",
      action: "set_aspect",
      parameters: { aspectRatio: targetAspect },
    });
    if (localPreset?.id && !directorResp?.scene) {
      dispatchTabAction({
        target: "cgi_assembly_studio",
        action: "set_preset",
        parameters: { preset: localPreset.id },
      });
    }

    const subtitleMl =
      enhResp?.suggestedMalayalamSubtitle ||
      `${sceneConfig.title} — അതിശയിപ്പിക്കുന്ന 3D CGI അസംബ്ലി`;
    const subtitleEn = `${sceneConfig.title} — Hyper-realistic 3D CGI sequence`;

    markStep(
      0,
      directorResp?.scene ? "done" : "fallback",
      `${sceneConfig.title} • Seed #${physics.continuity_seed} • 4 HD scenes ready`,
      26
    );

    const assemblyPayload: AssemblyToFlowPayload = {
      bridgeVersion: "1.0",
      sourceModule: "3D_CGI_ASSEMBLY_STUDIO",
      targetModule: "GOOGLE_FLOW_STUDIO",
      timestamp: new Date().toISOString(),
      camera_rig: physics.camera_rig,
      lighting_setup: physics.lighting_setup,
      material_physics: physics.material_physics,
      aspect_ratio: targetAspect,
      continuity_seed: physics.continuity_seed,
      sound_sync_cues: physics.sound_sync_cues,
      renderConfig: {
        subjectName: sceneConfig.title,
        masterVisualPrompt: physics.masterVisualPrompt,
        aspectRatio: targetAspect,
        recommendedCameraMotion: "Tracking Shot",
        audioCue: physics.audioCue,
        autoStartRender: true,
      },
    };
    dispatchTabAction({
      target: "google_flow",
      action: "import_assembly_render",
      parameters: assemblyPayload as unknown as Record<string, any>,
    });

    // STEP 2: Fetch & preload 4 real photorealistic Flux frames sequentially (1200ms stagger)
    const fourScenes = buildFourCgiScenes(
      sceneConfig.title,
      intent.topic,
      physics.continuity_seed,
      subtitleMl,
      targetAspect
    );
    markStep(1, "running", "Fetching 4 photorealistic frames sequentially (0/4)...", 36);
    const loadedFrames = await fetchFourPhotorealFrames(
      fourScenes,
      targetAspect,
      "#38bdf8",
      (done, total) => {
        markStep(
          1,
          "running",
          `Preloaded ${done}/${total} photorealistic HD frames...`,
          36 + Math.round((done / total) * 28)
        );
      }
    );
    const realCount = loadedFrames.filter((f) => f.source !== "photo_fallback").length;
    if (realCount < 4) fallbackUsed = true;
    markStep(
      1,
      realCount > 0 ? "done" : "fallback",
      `${realCount}/4 real photorealistic Flux frames preloaded`,
      66
    );

    // STEP 3: Render HD 60fps Ken Burns video with 4-layer procedural Web Audio SFX + single clean subtitle pill
    markStep(2, "running", "Recording HD WebM with 4-layer SFX & Malayalam subtitles...", 72);
    const rendered = await renderPhotorealReelWebm({
      frames: loadedFrames,
      aspectRatio: targetAspect,
      accentHex: "#38bdf8",
      sceneDurationSec: 2.8,
      onRenderProgress: (pct) => {
        markStep(
          2,
          "running",
          `Encoding HD video + 4-layer audio (${pct}%)...`,
          72 + Math.round(pct * 0.24)
        );
      },
    });

    const bridgePayload: FlowToMalayalamBridgePayload = {
      bridgeVersion: "1.0",
      sourceModule: "GOOGLE_FLOW_STUDIO",
      targetModule: "MALAYALAM_VIDEO_STUDIO",
      timestamp: new Date().toISOString(),
      asset: {
        id: `flow-auto-${Date.now()}`,
        type: rendered.videoUrl ? "video" : "image",
        mediaUrl: rendered.videoUrl || rendered.posterUrl,
        aspectRatio: targetAspect,
        durationSeconds: Math.round(rendered.totalDurationSec),
      },
      sceneMetadata: {
        originalPrompt: intent.topic,
        enhancedVisualPrompt: physics.masterVisualPrompt,
        cameraMotion: "Tracking Shot",
        suggestedMalayalamSubtitle: subtitleMl,
        suggestedMood: "Sci-Fi",
      },
    };
    dispatchTabAction({
      target: "video_studio",
      action: "import_flow_asset",
      parameters: bridgePayload as unknown as Record<string, any>,
    });

    markStep(
      2,
      "done",
      rendered.hasAudio
        ? "4-layer audio (Intro • Riser • Peak Impact • Outro Swell) muxed!"
        : "4 HD frames & bilingual subtitles synced",
      97
    );

    state.result = {
      pipeline: "cgi_video",
      title: sceneConfig.title,
      aspectRatio: targetAspect,
      videoUrl: rendered.videoUrl,
      imageUrl: rendered.posterUrl,
      frameUrls: rendered.frameUrls,
      hasAudio: rendered.hasAudio,
      realFramesCount: realCount,
      mimeType: rendered.mimeType,
      subtitleMl,
      subtitleEn,
      promptUsed: physics.masterVisualPrompt,
      continuitySeed: physics.continuity_seed,
      soundCueCount: 4,
      targetStudio: "video_studio",
      targetStudioLabel: "Malayalam Video Studio",
      providerSummary: `${realCount}/4 Photorealistic Flux Frames • ${rendered.hasAudio ? "4-Layer WebM Audio" : "HD Video"}`,
      fallbackUsed,
      scenes: loadedFrames.map((f) => ({
        title: f.scene.title,
        subtitleMl: f.scene.subtitleMl,
        subtitleEn: f.scene.subtitleEn,
        imageUrl: f.imageUrl,
        sfxKind: f.scene.sfxKind,
        sfxLabel: f.scene.sfxLabel,
        durationSec: f.scene.durationSec || 2.8,
      })),
      createdAt: new Date().toISOString(),
    };
    state.status = "done";
    state.finishedAt = new Date().toISOString();
    markStep(3, "done", "Ready to preview with sound, download .webm, or open in Studio", 100);
    return state;
  }

  if (intent.pipeline === "meesho_reel") {
    // STEP 1: Winning product + hook script
    markStep(0, "running", "Researching winning Meesho product & writing 4-beat script...", 18);
    const prodResp = await fetchJsonSafe(
      "/api/meesho/product-research",
      { niche: intent.topic, budget: "500" },
      14000
    );
    const topProduct = prodResp?.products?.[0];
    const productName = topProduct?.name || "Portable Mini Neck Fan & Travel Organizer";
    const productPrice = String(topProduct?.suggestedSellingPrice || 399);

    const scriptResp = await fetchJsonSafe(
      "/api/meesho/reel-script",
      {
        productName,
        description: topProduct?.whyWinning || "High-converting problem-solving gadget under ₹500",
        price: productPrice,
        offer: "Limited-time Meesho deal",
        language: "malayalam",
      },
      14000
    );

    const hookMl =
      scriptResp?.scenes?.[0]?.narrationMl ||
      scriptResp?.hook ||
      `₹${productPrice} മാത്രം! യാത്രയിൽ ഈ ഗാഡ്ജറ്റ് ഉണ്ടെങ്കിൽ സൂപ്പറായിരിക്കും!`;
    if (!scriptResp?.scenes?.length) fallbackUsed = true;

    markStep(
      0,
      scriptResp?.scenes?.length ? "done" : "fallback",
      `${productName} (₹${productPrice})`,
      28
    );

    // STEP 2: Fetch & preload 4 real photorealistic Flux product frames sequentially (1200ms stagger)
    const fourScenes = buildFourMeeshoScenes(
      productName,
      productPrice,
      baseSeed,
      scriptResp?.scenes,
      hookMl,
      "9:16"
    );
    markStep(1, "running", "Fetching 4 photorealistic product frames sequentially (0/4)...", 36);
    const loadedFrames = await fetchFourPhotorealFrames(
      fourScenes,
      "9:16",
      "#f97316",
      (done, total) => {
        markStep(
          1,
          "running",
          `Preloaded ${done}/${total} photorealistic product frames...`,
          36 + Math.round((done / total) * 28)
        );
      }
    );
    const realCount = loadedFrames.filter((f) => f.source !== "photo_fallback").length;
    if (realCount < 4) fallbackUsed = true;
    markStep(
      1,
      realCount > 0 ? "done" : "fallback",
      `${realCount}/4 photorealistic product frames ready`,
      66
    );

    // STEP 3: Render HD 9:16 WebM with 4-layer SFX + single clean subtitle pill
    markStep(2, "running", "Encoding 9:16 viral reel with 4-layer sound...", 72);
    const rendered = await renderPhotorealReelWebm({
      frames: loadedFrames,
      aspectRatio: "9:16",
      accentHex: "#f97316",
      sceneDurationSec: 2.8,
      onRenderProgress: (pct) => {
        markStep(
          2,
          "running",
          `Encoding 9:16 HD reel + audio (${pct}%)...`,
          72 + Math.round(pct * 0.24)
        );
      },
    });

    dispatchTabAction({
      target: "video_studio",
      action: "import_flow_asset",
      parameters: {
        bridgeVersion: "1.0",
        sourceModule: "GOOGLE_FLOW_STUDIO",
        targetModule: "MALAYALAM_VIDEO_STUDIO",
        timestamp: new Date().toISOString(),
        asset: {
          id: `meesho-auto-${Date.now()}`,
          type: rendered.videoUrl ? "video" : "image",
          mediaUrl: rendered.videoUrl || rendered.posterUrl,
          aspectRatio: "9:16",
          durationSeconds: Math.round(rendered.totalDurationSec),
        },
        sceneMetadata: {
          originalPrompt: intent.topic,
          enhancedVisualPrompt: fourScenes[0].visualPrompt,
          cameraMotion: "Slow Push-In",
          suggestedMalayalamSubtitle: hookMl,
          suggestedMood: "Cinematic",
        },
      },
    });

    markStep(2, "done", "9:16 HD reel + audio synced to Malayalam Video Studio", 97);

    state.result = {
      pipeline: "meesho_reel",
      title: `${productName} Reel`,
      aspectRatio: "9:16",
      videoUrl: rendered.videoUrl,
      imageUrl: rendered.posterUrl,
      frameUrls: rendered.frameUrls,
      hasAudio: rendered.hasAudio,
      realFramesCount: realCount,
      mimeType: rendered.mimeType,
      subtitleMl: hookMl,
      subtitleEn: `${productName} — ₹${productPrice} Viral Meesho Promo`,
      promptUsed: fourScenes[0].visualPrompt,
      soundCueCount: 4,
      targetStudio: "video_studio",
      targetStudioLabel: "Malayalam Video Studio",
      providerSummary: `${realCount}/4 Photorealistic Flux Frames • ${rendered.hasAudio ? "4-Layer WebM Audio" : "HD Video"}`,
      fallbackUsed,
      scenes: loadedFrames.map((f) => ({
        title: f.scene.title,
        subtitleMl: f.scene.subtitleMl,
        subtitleEn: f.scene.subtitleEn,
        imageUrl: f.imageUrl,
        sfxKind: f.scene.sfxKind,
        sfxLabel: f.scene.sfxLabel,
        durationSec: f.scene.durationSec || 2.8,
      })),
      createdAt: new Date().toISOString(),
    };
    state.status = "done";
    state.finishedAt = new Date().toISOString();
    markStep(3, "done", "Ready to preview with sound, download .webm, or open in Studio", 100);
    return state;
  }

  // PIPELINE B (ACTION SCENE)
  markStep(0, "running", "Planning 4-scene Malayalam mass action storyboard...", 18);
  const actionResp = await fetchJsonSafe(
    "/api/video/action-plan",
    {
      prompt: intent.topic,
      presetId: "mass_rain_fire",
      characterAnchor: "Intense bearded South Indian hero, soaked black shirt, natural rain lighting",
    },
    16000
  );
  const actionTitle = actionResp?.title || "Mass Rain Entry";
  const hookMl =
    actionResp?.hook?.textMl ||
    actionResp?.hook?.text ||
    "മഴയും ഇടിയും... അവൻ വരുന്നു!";
  const hookEn =
    actionResp?.hook?.textEn || "Thunder and rain... He arrives!";
  if (!actionResp?.scenes?.length) fallbackUsed = true;

  markStep(
    0,
    actionResp?.scenes?.length ? "done" : "fallback",
    `${actionTitle} (4 HD action frames)`,
    28
  );

  // STEP 2: Fetch & preload 4 real photorealistic Flux action frames sequentially (1200ms stagger)
  const fourScenes = buildFourActionScenes(
    actionTitle,
    intent.topic,
    baseSeed,
    actionResp?.scenes,
    hookMl,
    hookEn,
    targetAspect
  );
  markStep(1, "running", "Fetching 4 photorealistic action frames sequentially (0/4)...", 36);
  const loadedFrames = await fetchFourPhotorealFrames(
    fourScenes,
    targetAspect,
    "#f59e0b",
    (done, total) => {
      markStep(
        1,
        "running",
        `Preloaded ${done}/${total} photorealistic action frames...`,
        36 + Math.round((done / total) * 28)
      );
    }
  );
  const realCount = loadedFrames.filter((f) => f.source !== "photo_fallback").length;
  if (realCount < 4) fallbackUsed = true;
  markStep(
    1,
    realCount > 0 ? "done" : "fallback",
    `${realCount}/4 photorealistic action frames preloaded`,
    66
  );

  // STEP 3: Render HD WebM with 4-layer SFX + single clean subtitle pill
  markStep(2, "running", "Encoding HD action clip with 4-layer audio...", 72);
  const rendered = await renderPhotorealReelWebm({
    frames: loadedFrames,
    aspectRatio: targetAspect,
    accentHex: "#f59e0b",
    sceneDurationSec: 2.8,
    onRenderProgress: (pct) => {
      markStep(
        2,
        "running",
        `Encoding HD action reel + audio (${pct}%)...`,
        72 + Math.round(pct * 0.24)
      );
    },
  });

  dispatchTabAction({
    target: "video_studio",
    action: "import_flow_asset",
    parameters: {
      bridgeVersion: "1.0",
      sourceModule: "GOOGLE_FLOW_STUDIO",
      targetModule: "MALAYALAM_VIDEO_STUDIO",
      timestamp: new Date().toISOString(),
      asset: {
        id: `action-auto-${Date.now()}`,
        type: rendered.videoUrl ? "video" : "image",
        mediaUrl: rendered.videoUrl || rendered.posterUrl,
        aspectRatio: targetAspect,
        durationSeconds: Math.round(rendered.totalDurationSec),
      },
      sceneMetadata: {
        originalPrompt: intent.topic,
        enhancedVisualPrompt: fourScenes[0].visualPrompt,
        cameraMotion: "Tracking Shot",
        suggestedMalayalamSubtitle: hookMl,
        suggestedMood: "Mass Action",
      },
    },
  });

  markStep(2, "done", "Action reel & 4-layer audio bridged to Malayalam Video Studio", 97);

  state.result = {
    pipeline: "action_scene",
    title: actionTitle,
    aspectRatio: targetAspect,
    videoUrl: rendered.videoUrl,
    imageUrl: rendered.posterUrl,
    frameUrls: rendered.frameUrls,
    hasAudio: rendered.hasAudio,
    realFramesCount: realCount,
    mimeType: rendered.mimeType,
    subtitleMl: hookMl,
    subtitleEn: hookEn,
    promptUsed: fourScenes[0].visualPrompt,
    soundCueCount: 4,
    targetStudio: "video_studio",
    targetStudioLabel: "Malayalam Video Studio",
    providerSummary: `${realCount}/4 Photorealistic Flux Frames • ${rendered.hasAudio ? "4-Layer WebM Audio" : "HD Video"}`,
    fallbackUsed,
    scenes: loadedFrames.map((f) => ({
      title: f.scene.title,
      subtitleMl: f.scene.subtitleMl,
      subtitleEn: f.scene.subtitleEn,
      imageUrl: f.imageUrl,
      sfxKind: f.scene.sfxKind,
      sfxLabel: f.scene.sfxLabel,
      durationSec: f.scene.durationSec || 2.8,
    })),
    createdAt: new Date().toISOString(),
  };
  state.status = "done";
  state.finishedAt = new Date().toISOString();
  markStep(3, "done", "Ready to preview with sound, download .webm, or open in Studio", 100);
  return state;
}
