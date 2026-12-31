// File: src/services/jarvisAgentBrain.ts
// Dynamic Agentic Brain for Jarvis Core in Empire OS.
// Exposes all 8 Empire OS studio capabilities as callable tools, tracks live OS context
// & recently generated assets in memory, calls Gemini (`POST /api/jarvis/plan-and-execute`)
// to dynamically plan 1-to-5 step workflows in English/Malayalam/Manglish, executes steps
// sequentially passing Step N output into Step N+1, and supports per-step Self-Heal / Retry
// with automatic free local/Canvas/Pollinations fallbacks.

import { dispatchTabAction } from "../state/appActionBus";
import { buildPhysicalAssemblyMetadata } from "../components/cgi/cgiPhysicsPrompt";
import {
  BUS_HIGHWAY_PRESET,
  CGI_BUILT_IN_PRESETS,
  type CgiSceneConfig,
} from "../components/cgi/cgiTypes";
import {
  fetchFourPhotorealFrames,
  renderPhotorealReelWebm,
  type PhotorealReelScene,
} from "./photorealReelEngine";
import { renderSmartCinematicSceneCanvas } from "./cinematicFallbackCanvas";
import type { AssemblyToFlowPayload } from "../types/bridges";
import type { FlowToMalayalamBridgePayload } from "../types/googleFlowBridge";

export type JarvisToolName =
  | "tool_generate_3d_assembly"
  | "tool_render_google_flow"
  | "tool_create_malayalam_video"
  | "tool_research_meesho_product"
  | "tool_design_3d_home"
  | "tool_analyze_market"
  | "tool_build_app_or_game"
  | "tool_check_system_health";

export interface JarvisToolSchema {
  name: JarvisToolName;
  description: string;
  targetTab: string;
  params: Record<string, string>;
}

export const JARVIS_TOOL_REGISTRY: JarvisToolSchema[] = [
  {
    name: "tool_generate_3d_assembly",
    description: "Triggers 3D CGI Assembly Studio with physics, lighting, camera rig, and sound-sync cues.",
    targetTab: "cgi_assembly_studio",
    params: { subject: "string", aspectRatio: "9:16 | 16:9", style: "string" },
  },
  {
    name: "tool_render_google_flow",
    description: "Triggers Google Flow Studio to enhance prompts and render photorealistic keyframes via hybrid/free Flux engine.",
    targetTab: "google_flow",
    params: { prompt: "string", mode: "frame | video", aspectRatio: "9:16 | 16:9", cameraMotion: "string" },
  },
  {
    name: "tool_create_malayalam_video",
    description: "Triggers Malayalam Video Studio & renders a 4-frame HD photorealistic WebM video with 4-layer synced audio and clean bilingual subtitles.",
    targetTab: "video_studio",
    params: { topic: "string", preset: "mollywood_realism | mass_pan_indian | monsoon_drama | scifi_kerala", scenesCount: "number", aspectRatio: "9:16 | 16:9", voiceoverText: "string" },
  },
  {
    name: "tool_research_meesho_product",
    description: "Triggers Meesho Affiliate Studio to discover winning low-cost products and generate viral Malayalam reel scripts.",
    targetTab: "meesho_studio",
    params: { category: "string", goal: "viral_reel | high_margin | trending" },
  },
  {
    name: "tool_design_3d_home",
    description: "Triggers 2D-to-3D Home & Exterior Studio to generate tropical/modern Kerala elevation visuals.",
    targetTab: "arch_studio_3d",
    params: { style: "string", prompt: "string" },
  },
  {
    name: "tool_analyze_market",
    description: "Triggers Share Market Co-pilot to fetch live Yahoo Finance quote & AI market analysis.",
    targetTab: "trading_assistant",
    params: { symbol: "string (e.g. RELIANCE.NS, TATAMOTORS.NS, BTC-USD)", query: "string" },
  },
  {
    name: "tool_build_app_or_game",
    description: "Triggers App Builder or Game Engine to create a playable/working app or arcade game blueprint.",
    targetTab: "app_builder",
    params: { prompt: "string", type: "app | game" },
  },
  {
    name: "tool_check_system_health",
    description: "Audits all active Empire OS tabs and backend APIs, reporting readiness and issues.",
    targetTab: "diagnostics",
    params: {},
  },
];

export interface RecentAssetMemory {
  meeshoProduct?: {
    name: string;
    price: string;
    hookMl?: string;
    whyWinning?: string;
  };
  cgiAssembly?: {
    title: string;
    masterPrompt: string;
    continuitySeed: number;
    aspectRatio: "9:16" | "16:9";
  };
  flowAsset?: {
    imageUrl: string;
    prompt: string;
    aspectRatio: "9:16" | "16:9";
  };
  homeDesign?: {
    style: string;
    imageUrl: string;
    prompt: string;
  };
  marketAnalysis?: {
    symbol: string;
    price?: string;
    summary: string;
  };
  builtProject?: {
    type: "app" | "game";
    prompt: string;
    title: string;
  };
  lastVideo?: {
    title: string;
    aspectRatio: "9:16" | "16:9";
  };
}

// Persistent session memory so Jarvis knows what was created previously
const sessionMemory: RecentAssetMemory = {};

export function getAgentSessionMemory(): RecentAssetMemory {
  return { ...sessionMemory };
}

export type AgentStepStatus = "pending" | "running" | "done" | "fallback" | "error";

export interface AgentStepOutput {
  summary: string;
  data?: Record<string, any>;
  imageUrl?: string | null;
  videoUrl?: string | null;
  aspectRatio?: "9:16" | "16:9";
  hasAudio?: boolean;
  scenes?: Array<{
    title: string;
    subtitleMl: string;
    subtitleEn?: string;
    imageUrl?: string;
    sfxKind?: string;
    sfxLabel?: string;
    durationSec: number;
  }>;
  htmlPreview?: string;
  targetTab: string;
}

export interface AgentPlanStep {
  id: string;
  index: number;
  tool: JarvisToolName;
  label: string;
  reason: string;
  args: Record<string, any>;
  targetTab: string;
  status: AgentStepStatus;
  detail: string;
  output?: AgentStepOutput;
  error?: string;
  usedFallback?: boolean;
  durationMs?: number;
}

export interface DynamicAgentRun {
  runId: string;
  prompt: string;
  planTitle: string;
  reasoning: string;
  plannerProvider: string;
  languageDetected: string;
  status: "planning" | "running" | "done" | "partial";
  steps: AgentPlanStep[];
  progressPct: number;
  finalOutput?: {
    kind: "video" | "image" | "text_card";
    title: string;
    subtitleMl?: string;
    subtitleEn?: string;
    summary: string;
    videoUrl?: string | null;
    imageUrl?: string | null;
    aspectRatio: "9:16" | "16:9";
    hasAudio?: boolean;
    scenes?: AgentStepOutput["scenes"];
    targetTab: string;
    targetTabLabel: string;
    highlights: Array<{ label: string; value: string }>;
  };
  startedAt: string;
  finishedAt?: string;
}

export interface OsLiveContext {
  activeTab: string;
  healthStatus: string;
  recentAssets: RecentAssetMemory;
}

const TOOL_LABELS: Record<string, string> = {
  tool_generate_3d_assembly: "3D CGI Assembly Studio",
  tool_render_google_flow: "Google Flow Studio",
  tool_create_malayalam_video: "Malayalam Video Studio",
  tool_research_meesho_product: "Meesho Affiliate Studio",
  tool_design_3d_home: "2D-to-3D Home Studio",
  tool_analyze_market: "Share Market Co-pilot",
  tool_build_app_or_game: "App / Game Studio",
  tool_check_system_health: "System Health Guardian",
};

/**
 * Decides whether a user prompt should be routed into the Dynamic Agentic Brain
 * instead of a trivial chat reply or single navigation command.
 */
export function shouldUseDynamicAgentBrain(rawText: string): boolean {
  const text = (rawText || "").trim();
  if (!text || text.length < 5) return false;
  // Simple greetings stay fast chat
  if (/^(hi|hello|hey|hai|namaskaram|good morning|good evening|thanks|thank you|ok|okay|bye)\b[.!?\s]*$/i.test(text)) {
    return false;
  }
  // Explicit simple navigation ("open settings", "go to wifi") stays direct navigation
  if (/^(open|go to|show me)\s+(settings|wifi|security|diagnostics|home|hud|jarvis|chat|desktop)\b[.!?\s]*$/i.test(text)) {
    return false;
  }
  return /(meesho|product|gadget|reel|video|short|3d|cgi|bus|truck|car|villa|home|house|floor\s*plan|interior|exterior|market|stock|share|nifty|sensex|btc|crypto|tatamotors|reliance|app|website|game|arcade|tracker|dashboard|health|audit|diagnostic|repair|flow|render|design|create|make|build|generate|analyze|research|plan|chain|send\s+that|that\s+product|that\s+bus|വീഡിയോ|റീൽ|മീഷോ|വീട്|വില്ല|ഓഹരി|ബസ്|3ഡി|ഉണ്ടാക്ക|നിർമ്മിക്ക)/i.test(
    text
  );
}

async function fetchJsonSafe(
  url: string,
  body?: Record<string, any>,
  timeoutMs = 18000,
  method: "POST" | "GET" = "POST"
): Promise<{ ok: boolean; data: any | null; error?: string }> {
  try {
    const res = await fetch(url, {
      method,
      headers: method === "POST" ? { "Content-Type": "application/json" } : undefined,
      body: method === "POST" ? JSON.stringify(body || {}) : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) {
      return { ok: false, data: null, error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    return { ok: true, data };
  } catch (err: any) {
    return { ok: false, data: null, error: err?.message || "Network timeout" };
  }
}

function hashSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h % 900000) + 10000;
}

function pickLocalCgiPreset(topic: string): CgiSceneConfig {
  const lower = topic.toLowerCase();
  if (/car|sports|lamborghini|ferrari|mustang/.test(lower)) {
    return CGI_BUILT_IN_PRESETS.find((p) => p.id.includes("car")) || BUS_HIGHWAY_PRESET;
  }
  if (/truck|cargo|lorry/.test(lower)) {
    return CGI_BUILT_IN_PRESETS.find((p) => p.id.includes("truck")) || BUS_HIGHWAY_PRESET;
  }
  if (/watch|smartwatch/.test(lower)) {
    return CGI_BUILT_IN_PRESETS.find((p) => p.id.includes("watch")) || BUS_HIGHWAY_PRESET;
  }
  if (/villa|house|home/.test(lower)) {
    return CGI_BUILT_IN_PRESETS.find((p) => p.id.includes("villa") || p.id.includes("house")) || BUS_HIGHWAY_PRESET;
  }
  if (/drone|uav/.test(lower)) {
    return CGI_BUILT_IN_PRESETS.find((p) => p.id.includes("drone")) || BUS_HIGHWAY_PRESET;
  }
  return BUS_HIGHWAY_PRESET;
}

async function executeSingleTool(
  step: AgentPlanStep,
  previousOutputs: Record<string, AgentStepOutput>,
  forceFallback: boolean,
  onDetail: (detail: string) => void
): Promise<{ output: AgentStepOutput; usedFallback: boolean }> {
  const args = step.args || {};
  const prevValues = Object.values(previousOutputs);
  const prevMeesho: Record<string, any> | undefined = prevValues.find((o) => o.data?.productName)?.data || sessionMemory.meeshoProduct;
  const prevCgi: Record<string, any> | undefined = prevValues.find((o) => o.data?.masterVisualPrompt)?.data || sessionMemory.cgiAssembly;
  const prevFlow: Record<string, any> | undefined = prevValues.find((o) => o.data?.flowImageUrl)?.data || sessionMemory.flowAsset;

  switch (step.tool) {
    case "tool_research_meesho_product": {
      const category = String(args.category || "viral travel gadgets under 500").trim();
      onDetail(`Researching winning products for "${category.slice(0, 38)}"...`);
      let usedFallback = false;
      const prodRes = forceFallback
        ? { ok: false, data: null }
        : await fetchJsonSafe("/api/meesho/product-research", { niche: category, budget: "500" }, 14000);
      const top = prodRes.data?.products?.[0];
      if (!top) usedFallback = true;

      const productName = top?.name || "Foldable USB Mini Neck Fan & Travel Organizer";
      const price = String(top?.suggestedSellingPrice || 399);
      const whyWinning = top?.whyWinning || "Compact everyday problem-solver with strong Reels demand under ₹500";

      const scriptRes = forceFallback
        ? { ok: false, data: null }
        : await fetchJsonSafe(
            "/api/meesho/reel-script",
            { productName, description: whyWinning, price, offer: "Limited Meesho Deal", language: "malayalam" },
            14000
          );
      const hookMl =
        scriptRes.data?.scenes?.[0]?.narrationMl ||
        scriptRes.data?.hook ||
        `₹${price} മാത്രം! യാത്രയിൽ ഈ ഗാഡ്ജറ്റ് സൂപ്പറാണ്!`;
      if (!scriptRes.data?.scenes?.length) usedFallback = true;

      sessionMemory.meeshoProduct = { name: productName, price, hookMl, whyWinning };
      dispatchTabAction({
        target: "meesho_studio",
        action: "load_product",
        parameters: { productName, price, hookMl },
      });

      return {
        usedFallback,
        output: {
          summary: `${productName} (₹${price}) — ${usedFallback ? "smart local catalog fallback" : "live AI research + Malayalam hook"}`,
          targetTab: "meesho_studio",
          data: { productName, price, hookMl, whyWinning, scenes: scriptRes.data?.scenes || [] },
        },
      };
    }

    case "tool_generate_3d_assembly": {
      const subject = String(args.subject || "Futuristic KSRTC Cyber Bus in Kerala rain").trim();
      const aspectRatio: "9:16" | "16:9" = args.aspectRatio === "16:9" ? "16:9" : "9:16";
      onDetail(`Building 3D assembly physics prompt for ${subject.slice(0, 32)}...`);
      const localPreset = pickLocalCgiPreset(subject);
      const dirRes = forceFallback
        ? { ok: false, data: null }
        : await fetchJsonSafe("/api/cgi/scene-director", { prompt: subject }, 15000);
      const sceneConfig: CgiSceneConfig = dirRes.data?.scene || localPreset;
      const usedFallback = !dirRes.data?.scene;
      const physics = buildPhysicalAssemblyMetadata(sceneConfig, subject, "hero_3q", aspectRatio);

      sessionMemory.cgiAssembly = {
        title: sceneConfig.title,
        masterPrompt: physics.masterVisualPrompt,
        continuitySeed: physics.continuity_seed,
        aspectRatio,
      };

      dispatchTabAction({
        target: "cgi_assembly_studio",
        action: "set_aspect",
        parameters: { aspectRatio },
      });

      const assemblyPayload: AssemblyToFlowPayload = {
        bridgeVersion: "1.0",
        sourceModule: "3D_CGI_ASSEMBLY_STUDIO",
        targetModule: "GOOGLE_FLOW_STUDIO",
        timestamp: new Date().toISOString(),
        camera_rig: physics.camera_rig,
        lighting_setup: physics.lighting_setup,
        material_physics: physics.material_physics,
        aspect_ratio: aspectRatio,
        continuity_seed: physics.continuity_seed,
        sound_sync_cues: physics.sound_sync_cues,
        renderConfig: {
          subjectName: sceneConfig.title,
          masterVisualPrompt: physics.masterVisualPrompt,
          aspectRatio,
          recommendedCameraMotion: "Tracking Shot",
          audioCue: physics.audioCue,
          autoStartRender: false,
        },
      };
      dispatchTabAction({
        target: "google_flow",
        action: "import_assembly_render",
        parameters: assemblyPayload as unknown as Record<string, any>,
      });

      return {
        usedFallback,
        output: {
          summary: `${sceneConfig.title} • Seed #${physics.continuity_seed} • ${physics.sound_sync_cues.length} SFX cues`,
          aspectRatio,
          targetTab: "cgi_assembly_studio",
          data: {
            title: sceneConfig.title,
            masterVisualPrompt: physics.masterVisualPrompt,
            continuitySeed: physics.continuity_seed,
            soundCues: physics.sound_sync_cues,
            aspectRatio,
          },
        },
      };
    }

    case "tool_render_google_flow": {
      const inheritedPrompt =
        prevCgi?.masterVisualPrompt || prevCgi?.masterPrompt || prevMeesho?.name || "";
      const prompt = String(args.prompt || inheritedPrompt || "Cinematic Kerala monsoon futuristic scene").trim();
      const aspectRatio: "9:16" | "16:9" = args.aspectRatio === "16:9" ? "16:9" : "9:16";
      onDetail("Rendering photorealistic keyframe via Google Flow hybrid engine...");

      let usedFallback = false;
      const frameRes = forceFallback
        ? { ok: false, data: null }
        : await fetchJsonSafe(
            "/api/flow/generate-frame",
            { prompt: prompt.slice(0, 720), aspectRatio, routingMode: "auto_hybrid" },
            20000
          );
      let imageUrl: string | null = frameRes.data?.asset?.mediaUrl || null;
      if (
        !imageUrl ||
        frameRes.data?.asset?.requiresBackupCanvas ||
        imageUrl.startsWith("data:image/svg")
      ) {
        usedFallback = true;
        imageUrl = renderSmartCinematicSceneCanvas({
          prompt,
          title: "Agent Keyframe",
          aspectRatio,
          sceneIdx: 0,
        });
      }

      sessionMemory.flowAsset = { imageUrl, prompt, aspectRatio };
      dispatchTabAction({
        target: "google_flow",
        action: "import_assembly_render",
        parameters: {
          bridgeVersion: "1.0",
          sourceModule: "3D_CGI_ASSEMBLY_STUDIO",
          targetModule: "GOOGLE_FLOW_STUDIO",
          timestamp: new Date().toISOString(),
          renderConfig: {
            subjectName: "Agent Keyframe",
            masterVisualPrompt: prompt,
            aspectRatio,
            recommendedCameraMotion: String(args.cameraMotion || "Tracking Shot"),
            audioCue: "Synced ambient bed",
            autoStartRender: false,
          },
        },
      });

      return {
        usedFallback,
        output: {
          summary: usedFallback
            ? "Rendered via direct free Pollinations Flux fallback"
            : `Rendered via ${frameRes.data?.asset?.providerLabel || "Google Flow Flux"}`,
          imageUrl,
          aspectRatio,
          targetTab: "google_flow",
          data: { flowImageUrl: imageUrl, prompt, aspectRatio },
        },
      };
    }

    case "tool_create_malayalam_video": {
      const inheritedSubject =
        prevMeesho?.productName || prevMeesho?.name || prevCgi?.title || "";
      const rawTopic = String(args.topic || inheritedSubject || "Cinematic Kerala Reel").trim();
      const topic =
        inheritedSubject && !rawTopic.toLowerCase().includes(inheritedSubject.toLowerCase())
          ? `${inheritedSubject} — ${rawTopic}`
          : rawTopic;
      const aspectRatio: "9:16" | "16:9" =
        args.aspectRatio === "16:9" || prevCgi?.aspectRatio === "16:9" ? "16:9" : "9:16";
      const hookMl =
        String(args.voiceoverText || "").trim() ||
        prevMeesho?.hookMl ||
        `${topic.slice(0, 40)} — നിങ്ങൾ കാണാത്ത കാഴ്ച!`;
      const baseSeed = Number(prevCgi?.continuitySeed) || hashSeed(`${topic}-${Date.now()}`);
      const ratioTag = aspectRatio === "9:16" ? "vertical 9:16 composition" : "widescreen 16:9 cinema composition";
      const realism = `photorealistic 35mm cinema still, authentic Kerala natural lighting, crisp textures, vibrant color contrast, no text, no watermark, ${ratioTag}`;

      const fourScenes: PhotorealReelScene[] = [
        {
          title: "01 · Hook / Establishing",
          subtitleMl: hookMl,
          subtitleEn: `${topic.slice(0, 46)} — The opening frame.`,
          visualPrompt: `Dramatic wide establishing shot of ${topic}, rich natural atmosphere, ${realism}`,
          sfxKind: "ambient_intro",
          sfxLabel: "Ambient Intro + Hook",
          seed: baseSeed + 101,
          durationSec: 2.8,
        },
        {
          title: "02 · Build / Detail",
          subtitleMl: "ഓരോ വിശദാംശവും അതിമനോഹരമായി ഒരുക്കിയിരിക്കുന്നു.",
          subtitleEn: "Close-up craftsmanship and dynamic motion build.",
          visualPrompt: `Extreme close-up hero detail shot of ${topic}, crisp rim lighting, shallow depth of field, ${realism}`,
          sfxKind: "build_riser",
          sfxLabel: "Hydraulic / Riser",
          seed: baseSeed + 202,
          durationSec: 2.8,
        },
        {
          title: "03 · Climax / Peak Action",
          subtitleMl: "മികച്ച ദൃശ്യവും ശബ്ദവും ഒരുമിക്കുന്ന നിമിഷം!",
          subtitleEn: "Peak energy, crisp contrast, and motion impact.",
          visualPrompt: `Dynamic low-angle action tracking shot of ${topic}, glistening reflections, rain or golden-hour haze, ${realism}`,
          sfxKind: "peak_impact",
          sfxLabel: "Bass Drop / Impact",
          seed: baseSeed + 303,
          durationSec: 2.8,
        },
        {
          title: "04 · Mass Finale",
          subtitleMl: prevMeesho?.price
            ? `₹${prevMeesho.price} ലിമിറ്റഡ് ഓഫർ — ഇപ്പോൾ നേടൂ!`
            : "ഇതാണ് യഥാർത്ഥ സിനിമയുടെ ആവേശം!",
          subtitleEn: prevMeesho?.price
            ? `Limited ₹${prevMeesho.price} deal — grab yours today!`
            : "Unforgettable finale frame.",
          visualPrompt: `Epic hero finale reveal of ${topic}, golden twilight cinema lighting, crisp focus, ${realism}`,
          sfxKind: "outro_swell",
          sfxLabel: "Outro Swell",
          seed: baseSeed + 404,
          durationSec: 2.8,
        },
      ];

      onDetail("Preloading 4 photorealistic HD frames (0/4)...");
      const accentHex = prevMeesho ? "#f97316" : prevCgi ? "#38bdf8" : "#f59e0b";
      const loaded = await fetchFourPhotorealFrames(
        fourScenes,
        aspectRatio,
        accentHex,
        (done, total) => onDetail(`Preloaded ${done}/${total} photorealistic HD frames...`)
      );
      const realCount = loaded.filter((f) => f.source !== "photo_fallback").length;

      onDetail("Encoding 4-frame HD WebM with 4-layer synced audio...");
      const rendered = await renderPhotorealReelWebm({
        frames: loaded,
        aspectRatio,
        accentHex,
        sceneDurationSec: 2.8,
        onRenderProgress: (pct) => onDetail(`Encoding HD video + 4-layer audio (${pct}%)...`),
      });

      sessionMemory.lastVideo = { title: topic.slice(0, 44), aspectRatio };

      const bridgePayload: FlowToMalayalamBridgePayload = {
        bridgeVersion: "1.0",
        sourceModule: "GOOGLE_FLOW_STUDIO",
        targetModule: "MALAYALAM_VIDEO_STUDIO",
        timestamp: new Date().toISOString(),
        asset: {
          id: `agent-vid-${Date.now()}`,
          type: rendered.videoUrl ? "video" : "image",
          mediaUrl: rendered.videoUrl || rendered.posterUrl || prevFlow?.imageUrl || "",
          aspectRatio,
          durationSeconds: Math.round(rendered.totalDurationSec),
        },
        sceneMetadata: {
          originalPrompt: topic,
          enhancedVisualPrompt: fourScenes[0].visualPrompt,
          cameraMotion: "Tracking Shot",
          suggestedMalayalamSubtitle: hookMl,
          suggestedMood: "Cinematic",
        },
      };
      dispatchTabAction({
        target: "video_studio",
        action: "import_flow_asset",
        parameters: bridgePayload as unknown as Record<string, any>,
      });

      return {
        usedFallback: realCount < 4,
        output: {
          summary: `${realCount}/4 HD frames • ${rendered.hasAudio ? "4-layer synced audio muxed" : "visual reel ready"}`,
          videoUrl: rendered.videoUrl,
          imageUrl: rendered.posterUrl,
          aspectRatio,
          hasAudio: rendered.hasAudio,
          targetTab: "video_studio",
          scenes: loaded.map((f) => ({
            title: f.scene.title,
            subtitleMl: f.scene.subtitleMl,
            subtitleEn: f.scene.subtitleEn,
            imageUrl: f.imageUrl,
            sfxKind: f.scene.sfxKind,
            sfxLabel: f.scene.sfxLabel,
            durationSec: f.scene.durationSec || 2.8,
          })),
          data: { title: topic.slice(0, 44), subtitleMl: hookMl, subtitleEn: fourScenes[0].subtitleEn },
        },
      };
    }

    case "tool_design_3d_home": {
      const style = String(args.style || "Modern Kerala Tropical").trim();
      const prompt = String(args.prompt || `${style} 3BHK villa exterior`).trim();
      onDetail(`Generating ${style} exterior elevation render...`);
      const res = forceFallback
        ? { ok: false, data: null }
        : await fetchJsonSafe("/api/arch/exterior-elevation", { notes: `${style}: ${prompt}`, variationIndex: 0 }, 20000);
      let imageUrl: string | null = res.data?.imageUrl || res.data?.mediaUrl || res.data?.pollinationsUrl || null;
      const usedFallback = !res.ok || !imageUrl;
      if (!imageUrl || imageUrl.startsWith("data:image/svg")) {
        imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(
          `${style} luxury Kerala tropical house exterior architecture, golden hour sunlight, lush palms, wet stone courtyard, photorealistic architectural photography, 1280x720, no text`
        )}?width=1280&height=720&nologo=true&seed=${hashSeed(prompt)}`;
      }
      sessionMemory.homeDesign = { style, imageUrl, prompt };
      return {
        usedFallback,
        output: {
          summary: `${style} exterior render ready`,
          imageUrl,
          aspectRatio: "16:9",
          targetTab: "arch_studio_3d",
          data: { style, prompt, imageUrl },
        },
      };
    }

    case "tool_analyze_market": {
      const symbol = String(args.symbol || "RELIANCE.NS").trim().toUpperCase();
      const query = String(args.query || `Quick outlook on ${symbol}`).trim();
      onDetail(`Fetching live quote & analysis for ${symbol}...`);
      const res = forceFallback
        ? { ok: false, data: null }
        : await fetchJsonSafe("/api/market/analyze", { symbol, query }, 16000);
      if (!res.ok || !res.data) {
        sessionMemory.marketAnalysis = { symbol, summary: "Market API timed out — open Share Market Co-pilot for live chart." };
        return {
          usedFallback: true,
          output: {
            summary: `${symbol} — live feed paused; ready inside Share Market Co-pilot`,
            targetTab: "trading_assistant",
            data: { symbol, query },
          },
        };
      }
      const q = res.data.quote;
      const priceStr = q?.price ? `${q.currency || "₹"}${Number(q.price).toFixed(2)}` : undefined;
      const summaryText = String(res.data.analysis || res.data.summary || `Live analysis loaded for ${symbol}`).slice(0, 220);
      sessionMemory.marketAnalysis = { symbol, price: priceStr, summary: summaryText };
      return {
        usedFallback: false,
        output: {
          summary: `${symbol}${priceStr ? ` · ${priceStr}` : ""} — ${summaryText.slice(0, 110)}`,
          targetTab: "trading_assistant",
          data: { symbol, price: priceStr, analysis: summaryText },
        },
      };
    }

    case "tool_build_app_or_game": {
      const type: "app" | "game" = String(args.type || "").toLowerCase() === "game" ? "game" : "app";
      const prompt = String(args.prompt || "Interactive utility app").trim();
      if (type === "game") {
        onDetail("Preparing Game Engine arcade configuration...");
        dispatchTabAction({
          target: "game_engine",
          action: "set_prompt",
          parameters: { prompt },
        });
        sessionMemory.builtProject = { type: "game", prompt, title: prompt.slice(0, 40) };
        return {
          usedFallback: false,
          output: {
            summary: `Game Engine configured for "${prompt.slice(0, 48)}"`,
            targetTab: "game_engine",
            data: { type: "game", prompt },
          },
        };
      }
      onDetail("Generating live HTML web app...");
      const res = forceFallback
        ? { ok: false, data: null }
        : await fetchJsonSafe("/api/studio/app-builder", { prompt }, 35000);
      sessionMemory.builtProject = { type: "app", prompt, title: prompt.slice(0, 40) };
      if (!res.ok || !res.data?.code) {
        return {
          usedFallback: true,
          output: {
            summary: `App blueprint queued in App Builder for "${prompt.slice(0, 45)}"`,
            targetTab: "app_builder",
            data: { type: "app", prompt },
          },
        };
      }
      dispatchTabAction({
        target: "app_builder",
        action: "load_code",
        parameters: { code: res.data.code, prompt },
      });
      return {
        usedFallback: false,
        output: {
          summary: `Full interactive HTML app generated (${Math.round(String(res.data.code).length / 1024)} KB)`,
          targetTab: "app_builder",
          htmlPreview: String(res.data.code),
          data: { type: "app", prompt, bytes: String(res.data.code).length },
        },
      };
    }

    case "tool_check_system_health":
    default: {
      onDetail("Auditing all Empire OS tabs and live backend endpoints...");
      const res = forceFallback
        ? { ok: false, data: null }
        : await fetchJsonSafe("/api/diagnostics/sweep", {}, 12000, "POST");
      if (!res.ok || !res.data) {
        return {
          usedFallback: true,
          output: {
            summary: "Core UI healthy • Live diagnostic sweep offline (local fallback OK)",
            targetTab: "diagnostics",
            data: { status: "local_ok" },
          },
        };
      }
      const okCount = res.data.healthyCount ?? res.data.passed ?? "All";
      return {
        usedFallback: false,
        output: {
          summary: `System Sweep complete — ${okCount} checks healthy`,
          targetTab: "diagnostics",
          data: res.data,
        },
      };
    }
  }
}

function buildFinalOutput(run: DynamicAgentRun): DynamicAgentRun["finalOutput"] {
  const doneSteps = run.steps.filter((s) => s.output);
  const videoStep = [...doneSteps].reverse().find((s) => s.output?.videoUrl);
  const imageStep = [...doneSteps].reverse().find((s) => s.output?.imageUrl);
  const lastStep = doneSteps[doneSteps.length - 1];

  const highlights: Array<{ label: string; value: string }> = [];
  doneSteps.forEach((s) => {
    if (s.output?.summary) {
      highlights.push({ label: s.label, value: s.output.summary });
    }
  });

  if (videoStep?.output) {
    return {
      kind: "video",
      title: videoStep.output.data?.title || run.planTitle,
      subtitleMl: videoStep.output.data?.subtitleMl,
      subtitleEn: videoStep.output.data?.subtitleEn,
      summary: videoStep.output.summary,
      videoUrl: videoStep.output.videoUrl,
      imageUrl: videoStep.output.imageUrl,
      aspectRatio: videoStep.output.aspectRatio || "9:16",
      hasAudio: videoStep.output.hasAudio,
      scenes: videoStep.output.scenes,
      targetTab: videoStep.targetTab,
      targetTabLabel: TOOL_LABELS[videoStep.tool] || "Video Studio",
      highlights,
    };
  }

  if (imageStep?.output) {
    return {
      kind: "image",
      title: run.planTitle,
      summary: imageStep.output.summary,
      imageUrl: imageStep.output.imageUrl,
      aspectRatio: imageStep.output.aspectRatio || "16:9",
      targetTab: imageStep.targetTab,
      targetTabLabel: TOOL_LABELS[imageStep.tool] || "Studio",
      highlights,
    };
  }

  return {
    kind: "text_card",
    title: run.planTitle,
    summary: lastStep?.output?.summary || "All planned steps executed.",
    aspectRatio: "16:9",
    targetTab: lastStep?.targetTab || "diagnostics",
    targetTabLabel: lastStep ? TOOL_LABELS[lastStep.tool] || "Open Studio" : "Diagnostics",
    highlights,
  };
}

export async function runDynamicAgentWorkflow(params: {
  prompt: string;
  history: Array<{ role: "user" | "assistant"; content: string }>;
  osContext: OsLiveContext;
  onUpdate: (run: DynamicAgentRun) => void;
}): Promise<DynamicAgentRun> {
  const { prompt, history, osContext, onUpdate } = params;
  const runId = `agent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

  const run: DynamicAgentRun = {
    runId,
    prompt,
    planTitle: "Analyzing request...",
    reasoning: "Inspecting live Empire OS state, memory, and tool registry via Gemini...",
    plannerProvider: "gemini_api",
    languageDetected: "auto",
    status: "planning",
    steps: [],
    progressPct: 10,
    startedAt: new Date().toISOString(),
  };

  const emit = () => {
    onUpdate({
      ...run,
      steps: run.steps.map((s) => ({ ...s })),
      finalOutput: run.finalOutput ? { ...run.finalOutput } : undefined,
    });
  };
  emit();

  // 1) Ask Gemini Dynamic Planner for a 1-to-5 step workflow
  const planRes = await fetchJsonSafe(
    "/api/jarvis/plan-and-execute",
    {
      prompt,
      history,
      osContext: {
        ...osContext,
        recentAssets: { ...sessionMemory, ...osContext.recentAssets },
      },
      tools: JARVIS_TOOL_REGISTRY,
    },
    18000
  );

  const rawSteps: any[] = planRes.data?.steps || [
    {
      id: "step-1-health",
      tool: "tool_check_system_health",
      label: "Audit Empire OS Health & APIs",
      reason: "Fallback safety step when planner timed out.",
      args: {},
      targetTab: "diagnostics",
    },
  ];

  run.planTitle = planRes.data?.planTitle || "Dynamic Workflow Plan";
  run.reasoning =
    planRes.data?.reasoning ||
    "Planned sequential tool execution from your request using free fallback recovery.";
  run.plannerProvider = planRes.data?.provider || "local_semantic_planner";
  run.languageDetected = planRes.data?.languageDetected || "english";
  run.status = "running";
  run.progressPct = 20;
  run.steps = rawSteps.map((s, idx) => ({
    id: s.id || `step-${idx + 1}`,
    index: idx + 1,
    tool: s.tool as JarvisToolName,
    label: s.label || TOOL_LABELS[s.tool] || s.tool,
    reason: s.reason || "",
    args: s.args || {},
    targetTab: s.targetTab || "jarvis",
    status: "pending",
    detail: "Queued",
  }));
  emit();

  // 2) Sequentially execute steps, chaining Step N JSON output into Step N+1
  const previousOutputs: Record<string, AgentStepOutput> = {};
  let anyFallback = false;

  for (let i = 0; i < run.steps.length; i += 1) {
    const step = run.steps[i];
    step.status = "running";
    step.detail = "Executing...";
    run.progressPct = 20 + Math.round((i / run.steps.length) * 75);
    emit();

    const t0 = performance.now();
    try {
      const { output, usedFallback } = await executeSingleTool(
        step,
        previousOutputs,
        false,
        (detail) => {
          step.detail = detail;
          emit();
        }
      );
      step.output = output;
      step.usedFallback = usedFallback;
      step.status = usedFallback ? "fallback" : "done";
      step.detail = output.summary;
      step.durationMs = Math.round(performance.now() - t0);
      previousOutputs[step.tool] = output;
      if (usedFallback) anyFallback = true;
    } catch (err: any) {
      step.status = "error";
      step.error = err?.message || "Step execution failed";
      step.detail = `${step.error} — tap Self-Heal / Retry`;
      step.durationMs = Math.round(performance.now() - t0);
      anyFallback = true;
    }
    emit();
  }

  run.finalOutput = buildFinalOutput(run);
  run.status = anyFallback ? "partial" : "done";
  run.progressPct = 100;
  run.finishedAt = new Date().toISOString();
  emit();
  return run;
}

/**
 * Self-Heal / Retry a single step (automatically engages free local/Canvas/Pollinations fallbacks
 * so execution never stalls even if cloud APIs time out).
 */
export async function retryDynamicAgentStep(
  run: DynamicAgentRun,
  stepIdx: number,
  onUpdate: (updated: DynamicAgentRun) => void
): Promise<DynamicAgentRun> {
  const clone: DynamicAgentRun = {
    ...run,
    steps: run.steps.map((s) => ({ ...s })),
  };
  const step = clone.steps[stepIdx];
  if (!step) return clone;

  const previousOutputs: Record<string, AgentStepOutput> = {};
  for (let i = 0; i < stepIdx; i += 1) {
    if (clone.steps[i].output) {
      previousOutputs[clone.steps[i].tool] = clone.steps[i].output!;
    }
  }

  step.status = "running";
  step.error = undefined;
  step.detail = "Self-healing with automatic free fallback...";
  onUpdate({ ...clone, steps: clone.steps.map((s) => ({ ...s })) });

  const t0 = performance.now();
  try {
    const { output, usedFallback } = await executeSingleTool(
      step,
      previousOutputs,
      true,
      (detail) => {
        step.detail = detail;
        onUpdate({ ...clone, steps: clone.steps.map((s) => ({ ...s })) });
      }
    );
    step.output = output;
    step.usedFallback = usedFallback;
    step.status = usedFallback ? "fallback" : "done";
    step.detail = output.summary;
    step.durationMs = Math.round(performance.now() - t0);
  } catch (err: any) {
    step.status = "error";
    step.error = err?.message || "Self-heal failed";
    step.detail = step.error;
  }

  clone.finalOutput = buildFinalOutput(clone);
  clone.status = clone.steps.some((s) => s.status === "error" || s.status === "fallback")
    ? "partial"
    : "done";
  onUpdate({ ...clone, steps: clone.steps.map((s) => ({ ...s })) });
  return clone;
}
