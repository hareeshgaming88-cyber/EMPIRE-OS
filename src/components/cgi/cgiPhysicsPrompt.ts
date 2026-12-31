// File: src/components/cgi/cgiPhysicsPrompt.ts
// Physical realism, anti-toy CGI prompt synthesizer, continuity seeding,
// and timed procedural sound-sync metadata builder for 3D CGI Assembly Studio.

import {
  CgiCameraPreset,
  CgiEnvironmentType,
  CgiLightingMood,
  CgiSceneConfig,
  CgiSoundTheme,
  getStagesForConfig,
} from "./cgiTypes";
import type { AssemblySoundSyncCue } from "../../types/bridges";
import type { FlowAspectRatio } from "../../types/googleFlowBridge";

const TOY_CGI_PATTERNS: RegExp[] = [
  /\btoy[- ]?like\b/gi,
  /\bclean\s+sterile\b/gi,
  /\bsterile\s+3d\b/gi,
  /\bsterile\b/gi,
  /\bplastic(y|ky)?\b/gi,
  /\bglossy\s+(cartoon|cgi|render)\b/gi,
  /\bcartoon(ish|y)?\b/gi,
  /\bvideo\s+game\s+render\b/gi,
  /\boversaturated\b/gi,
  /\bsmooth\s+clay\b/gi,
  /\blow[- ]poly\b/gi,
  /\bunreal\s+default\b/gi,
  /\bgeneric\s+cgi\b/gi,
  /\bflat\s+studio\s+render\b/gi,
];

/**
 * Strips sterile, plastic, or toy-like CGI descriptors so generated prompts
 * stay grounded in gritty, physically believable cinematography.
 */
export function stripToyCgiKeywords(input: string): string {
  let cleaned = input || "";
  for (const rx of TOY_CGI_PATTERNS) {
    cleaned = cleaned.replace(rx, "");
  }
  return cleaned.replace(/\s{2,}/g, " ").replace(/\s+,/g, ",").trim();
}

/**
 * Deterministic 32-bit FNV-1a seed derived from subject id/title so consecutive
 * renders of the same assembly sequence keep consistent visual DNA.
 */
export function computeContinuitySeed(id: string, title: string): number {
  const key = `${id || "cgi"}::${title || "subject"}`.toLowerCase().trim();
  let hash = 0x811c9dc5;
  for (let i = 0; i < key.length; i += 1) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  const positive = (hash >>> 0) % 899_999_999;
  return 100_000_000 + positive;
}

export function buildCameraRig(
  preset: CgiCameraPreset,
  envType: CgiEnvironmentType,
  aspectRatio: FlowAspectRatio
): string {
  const frameTag =
    aspectRatio === "9:16"
      ? "vertical 9:16 reel framing with tight hero depth"
      : aspectRatio === "1:1"
      ? "balanced 1:1 square commercial framing"
      : "widescreen 16:9 anamorphic framing";

  const envVibration =
    envType === "highway"
      ? "dynamic tracking-vehicle shake synced to asphalt vibration"
      : envType === "architecturalPlot"
      ? "subtle hydraulic crane micro-drift and wind inertia"
      : envType === "cyberGrid"
      ? "stabilized magnetic gimbal inertia with micro-parallax"
      : "weighted motion-control slider inertia with gentle lens breathing";

  const lensByPreset: Record<CgiCameraPreset, string> = {
    hero_3q: `low-angle tracking dolly (3/4 hero profile), 35mm anamorphic prime lens, 180-degree shutter motion blur, ${envVibration}, ${frameTag}`,
    low_wheel: `ground-skimming low-angle tracking rig at 0.35m axle clearance, 28mm wide cinema lens, streaking road motion blur, ${envVibration}, ${frameTag}`,
    top_blueprint: `high-angle jib-crane overhead tracking sweep descending into hero lock, 40mm cinema prime, crisp mechanical parallax, ${envVibration}, ${frameTag}`,
    front_dynamic: `reverse chase Russian-arm dolly sweeping tight across front fascia, 50mm anamorphic lens with natural flare streaks, ${envVibration}, ${frameTag}`,
  };

  return lensByPreset[preset] || lensByPreset.hero_3q;
}

export function buildLightingSetup(
  envType: CgiEnvironmentType,
  lightingMood?: CgiLightingMood
): string {
  if (lightingMood === "neon_rain") {
    return "gritty wet-asphalt overcast night, sodium-vapor and cyan practical reflections streaking off damp metal, high-contrast rim separation, atmospheric mist scatter";
  }
  if (lightingMood === "cyber_night") {
    return "industrial night hangar lighting, cold steel overhead practicals, razor-sharp amber and cyan edge kickers, dense volumetric haze beams, deep crushed shadows";
  }
  if (lightingMood === "golden_hour") {
    return "low-angle harsh golden-hour sunlight raking across brushed metal grain, long grounded contact shadows, warm tungsten rim bounce, dusty atmospheric backlight";
  }
  if (lightingMood === "studio_dramatic") {
    return "hard directional industrial softbox strips over dark concrete cyclorama, high-contrast specular edge falloff, faint overhead rig haze, grounded floor reflections";
  }

  const byEnv: Record<CgiEnvironmentType, string> = {
    highway:
      "harsh low-angle desert daylight with overcast horizon bounce, natural sky dome reflections across paint and glass, deep under-chassis ambient occlusion, sunlit dust haze",
    studioPedestal:
      "gritty dark industrial engineering bay lighting, hard linear overhead light banks casting crisp metallic specular strips, warm tungsten accent rim, subtle particulate air haze",
    architecturalPlot:
      "natural diffused overcast-to-sunlight architectural daylight, soft sky fill into raw concrete joints, crisp directional ground shadows, warm horizon bounce",
    cyberGrid:
      "moody dark fabrication chamber with recessed linear tungsten and cool steel rim tubes, strong Fresnel metal grazing light, subtle atmospheric ionization haze",
  };
  return byEnv[envType] || byEnv.highway;
}

export function buildMaterialPhysics(
  envType: CgiEnvironmentType,
  soundTheme: CgiSoundTheme
): string {
  const dustTag =
    envType === "highway"
      ? "volumetric road dust plumes, subtle rubber abrasion haze, and faint diesel/exhaust heat shimmer"
      : envType === "architecturalPlot"
      ? "drifting airborne concrete/mineral dust motes illuminated by raking light shafts"
      : envType === "cyberGrid"
      ? "fine floating ionized spark embers and cool micro-condensation vapor on cold steel"
      : "tiny suspended workshop dust specks catching narrow rim beams";

  const weightTag =
    soundTheme === "highway" || soundTheme === "construction"
      ? "heavy suspension compression, rebound damping, tire sidewall squat, and authentic chassis inertia on impact lock"
      : "tactile mechanical mass with damped micro-rebound, high-torque detent snap, and realistic center-of-gravity settling";

  return [
    "micro-scratches and anisotropic grain on brushed steel and anodized aluminum",
    "subtle machining marks, oil-film variation, and faint dust trapped inside panel seams and bolt recesses",
    weightTag,
    dustTag,
    "physically accurate Fresnel environment reflections across clearcoat, tempered glass, and matte rubber",
  ].join("; ");
}

function classifyStageSfx(
  label: string,
  soundTheme: CgiSoundTheme,
  stageIndex: number,
  totalStages: number
): { cue: string; description: string } {
  const lower = label.toLowerCase();
  const isFinal = stageIndex === totalStages - 1;

  if (lower.includes("wheel") || lower.includes("tire") || lower.includes("axle") || lower.includes("susp")) {
    return {
      cue: "Pneumatic Lock & Suspension Thud",
      description: "High-pressure hydraulic hiss, heavy lug-nut torque click, deep rubber/suspension compression thump",
    };
  }
  if (lower.includes("chassis") || lower.includes("frame") || lower.includes("base") || lower.includes("found")) {
    return {
      cue: "Hydraulic Drop & Metallic Lock Click",
      description: "Low-end structural boom, metallic latch clack, steel frame resonance settle",
    };
  }
  if (lower.includes("engine") || lower.includes("power") || lower.includes("motor") || lower.includes("drive")) {
    return {
      cue: "Engine Rumble & Servo Spool",
      description: "Deep combustion or turbine rumble ramp, precision servo whine, pressurized valve hiss",
    };
  }
  if (lower.includes("glass") || lower.includes("screen") || lower.includes("optic") || lower.includes("lens")) {
    return {
      cue: "Precision Seal & Vacuum Hiss",
      description: "Crisp machined detent click, soft pneumatic gasket seal hiss, subtle harmonic glass ping",
    };
  }
  if (lower.includes("body") || lower.includes("shell") || lower.includes("armor") || lower.includes("panel") || lower.includes("roof")) {
    return {
      cue: "Weld Spark Sizzle & Panel Lock",
      description: "Tight pneumatic clamp thud, metallic lock clicks, brief welding spark crackle on seam lock",
    };
  }
  if (isFinal) {
    return {
      cue: soundTheme === "cyber" ? "Sub-Bass Power Lock & Ignition" : "Engine Rumble & Sub-Bass Lock",
      description:
        soundTheme === "highway"
          ? "Final heavy latch clack, deep engine rumble ignition, roaring tire-roll & wind rush swell"
          : soundTheme === "studio"
          ? "Micro-precision bezel lock click, warm sub-bass harmonic bloom, quiet studio room tone"
          : soundTheme === "construction"
          ? "Massive hydraulic lock release hiss, steel resonance groan, deep sub-bass completion thump"
          : "Electromagnetic latch snap, turbine power-up sweep, sub-bass drop",
    };
  }

  return {
    cue: soundTheme === "cyber" ? "Servo Whir & Detent Click" : "Hydraulic Hiss & Metallic Lock",
    description: "Compressed air hydraulic hiss, sharp metallic lock clicks, subtle mechanical inertia thud",
  };
}

export function buildSoundSyncCues(cfg: CgiSceneConfig): AssemblySoundSyncCue[] {
  const soundTheme: CgiSoundTheme =
    cfg.soundTheme || cfg.blueprint?.soundTheme || "highway";
  const stages = getStagesForConfig(cfg);
  const cues: AssemblySoundSyncCue[] = stages.map((st, idx) => {
    const { cue, description } = classifyStageSfx(
      `${st.label} ${st.description}`,
      soundTheme,
      idx,
      stages.length
    );
    return {
      timeSec: Number(st.startSec.toFixed(1)),
      endSec: Number(st.endSec.toFixed(1)),
      cue,
      description,
    };
  });
  return cues;
}

export interface PhysicalAssemblyMetadata {
  masterVisualPrompt: string;
  camera_rig: string;
  lighting_setup: string;
  material_physics: string;
  aspect_ratio: FlowAspectRatio;
  continuity_seed: number;
  sound_sync_cues: AssemblySoundSyncCue[];
  audioCue: string;
}

export function buildPhysicalAssemblyMetadata(
  cfg: CgiSceneConfig,
  rawUserPrompt: string,
  cameraPreset: CgiCameraPreset,
  aspectRatio: FlowAspectRatio
): PhysicalAssemblyMetadata {
  const envType: CgiEnvironmentType =
    cfg.environmentType || cfg.blueprint?.environmentType || "highway";
  const soundTheme: CgiSoundTheme =
    cfg.soundTheme || cfg.blueprint?.soundTheme || "highway";

  const cleanedUserPrompt = stripToyCgiKeywords(
    rawUserPrompt.trim() || cfg.prompt?.trim() || `${cfg.title} — ${cfg.subtitle}`
  );

  const stageNotes = getStagesForConfig(cfg)
    .map((st) => `${st.label} (${st.startSec.toFixed(1)}s-${st.endSec.toFixed(1)}s)`)
    .join(" → ");

  const camera_rig = buildCameraRig(cameraPreset, envType, aspectRatio);
  const lighting_setup = buildLightingSetup(envType, cfg.lightingMood);
  const material_physics = buildMaterialPhysics(envType, soundTheme);
  const continuity_seed = computeContinuitySeed(cfg.id, cfg.title);
  const sound_sync_cues = buildSoundSyncCues(cfg);

  const audioCue = sound_sync_cues
    .map((c) => `${c.timeSec.toFixed(1)}s ${c.cue}`)
    .join(" | ");

  const masterVisualPrompt = [
    `Hyper-realistic, physically grounded live-action CGI industrial assembly film of ${cfg.title}: ${cleanedUserPrompt}.`,
    `Sequential assembly choreography: ${stageNotes}.`,
    `Camera & motion: ${camera_rig}.`,
    `Material physics & wear: ${material_physics}.`,
    `Lighting & environment (${envType}): ${lighting_setup}.`,
    `Shot on large-format cinema sensor, natural film grain, authentic gravity and mechanical weight, real-world optical imperfections. No toy-like proportions, no clean sterile 3D renders, no plastic sheen.`,
  ].join(" ");

  return {
    masterVisualPrompt,
    camera_rig,
    lighting_setup,
    material_physics,
    aspect_ratio: aspectRatio,
    continuity_seed,
    sound_sync_cues,
    audioCue,
  };
}
