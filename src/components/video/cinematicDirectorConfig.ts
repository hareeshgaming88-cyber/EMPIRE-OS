// File: src/components/video/cinematicDirectorConfig.ts
// Authentic Malayalam Cinema Director Engine presets, Visual DNA continuity schema,
// and strict anti-CGI / realism prompt injector helpers.

export type DirectorPresetId =
  | "mollywood_realism"
  | "mass_pan_indian"
  | "monsoon_drama"
  | "scifi_kerala";

export interface VisualDNA {
  enabled: boolean;
  presetId: DirectorPresetId;
  characterFeatures: string;
  wardrobe: string;
  lightingMood: string;
  colorGrading: string;
  cameraSpec: string;
  localTextures: string;
  lockedAt?: string;
}

export interface DirectorPreset {
  id: DirectorPresetId;
  label: string;
  shortLabel: string;
  mlLabel: string;
  tagline: string;
  accentClass: string;
  activeClass: string;
  defaultDna: Omit<VisualDNA, "enabled" | "presetId" | "lockedAt">;
}

export const DIRECTOR_PRESETS: Record<DirectorPresetId, DirectorPreset> = {
  mollywood_realism: {
    id: "mollywood_realism",
    label: "Mollywood Raw Realism (LJP/Pothen style)",
    shortLabel: "Mollywood Raw",
    mlLabel: "മോളിവുഡ് റിയലിസം",
    tagline: "Natural tea-shop tungsten, monsoon overcast & 35mm handheld honesty",
    accentClass: "text-amber-300",
    activeClass: "border-amber-400/70 bg-amber-500/20 text-amber-100",
    defaultDna: {
      characterFeatures:
        "ordinary Malayali lead in late 30s, thick natural beard, slightly tired expressive eyes, real skin pores and light sweat imperfections",
      wardrobe:
        "slightly wrinkled checked cotton shirt with rolled sleeves and traditional faded mundu",
      lightingMood:
        "warm tungsten tea-shop bulbs mixed with cool monsoon overcast daylight",
      colorGrading:
        "raw earthy film print grade, deep natural shadows, muted ochre and forest greens",
      cameraSpec:
        "35mm anamorphic lens, shallow depth of field, subtle handheld camera movement, organic Kodak film grain",
      localTextures:
        "damp laterite walls, weathered wooden benches, wet asphalt reflecting dim streetlamps, lush coconut palms",
    },
  },
  mass_pan_indian: {
    id: "mass_pan_indian",
    label: "Mass Action Pan-Indian",
    shortLabel: "Mass Action",
    mlLabel: "മാസ് ആക്ഷൻ",
    tagline: "Golden hour tropical rim light, anamorphic flares & raw grit",
    accentClass: "text-rose-300",
    activeClass: "border-rose-400/70 bg-rose-500/20 text-rose-100",
    defaultDna: {
      characterFeatures:
        "rugged South Indian hero with sharp jawline, windblown dark hair, intense calm gaze, authentic dusty skin texture and sweat sheen",
      wardrobe:
        "dark charcoal textured linen shirt over weathered leather jacket, subtle silver chain",
      lightingMood:
        "dramatic golden hour tropical backlight cutting through rain mist and warm amber fire glow",
      colorGrading:
        "high-contrast cinema grade, rich warm highlights with deep slate-teal shadows",
      cameraSpec:
        "35mm anamorphic lens, low-angle tracking frame, shallow depth of field, subtle handheld tension, natural film grain",
      localTextures:
        "rain-slicked asphalt, rusting iron shutters, swirling dust particles, dense tropical foliage",
    },
  },
  monsoon_drama: {
    id: "monsoon_drama",
    label: "Atmospheric Monsoon Drama",
    shortLabel: "Monsoon Drama",
    mlLabel: "മഴക്കാല ഡ്രാമ",
    tagline: "Soft overcast rain light, misty Western Ghats & quiet poetry",
    accentClass: "text-emerald-300",
    activeClass: "border-emerald-400/70 bg-emerald-500/20 text-emerald-100",
    defaultDna: {
      characterFeatures:
        "expressive South Indian lead with quiet melancholic gaze, damp strands of hair, natural unretouched skin texture",
      wardrobe:
        "simple handloom cotton kurta or muted earth-toned traditional kasavu attire soaked slightly by rain",
      lightingMood:
        "soft diffused Kerala monsoon overcast daylight with warm oil-lamp interior glow",
      colorGrading:
        "restrained atmospheric emerald, slate-blue and warm amber shadow palette",
      cameraSpec:
        "50mm vintage cinema lens, shallow depth of field, gentle breathing handheld framing, fine 35mm film grain",
      localTextures:
        "dripping red-tiled Kerala roof eaves, mossy courtyard stone, wet veranda teak pillars, mist-covered palm canopy",
    },
  },
  scifi_kerala: {
    id: "scifi_kerala",
    label: "Sci-Fi Kerala",
    shortLabel: "Sci-Fi Kerala",
    mlLabel: "സയൻസ് ഫിക്ഷൻ കേരള",
    tagline: "Grounded practical-effects Kochi rain noir with zero plastic gloss",
    accentClass: "text-cyan-300",
    activeClass: "border-cyan-400/70 bg-cyan-500/20 text-cyan-100",
    defaultDna: {
      characterFeatures:
        "composed South Indian engineer-protagonist, damp dark hair, subtle stubble, realistic facial skin texture and worn eyes",
      wardrobe:
        "weathered matte utility trench jacket layered over dark cotton shirt with practical hardware harness",
      lightingMood:
        "rain-soaked Kochi night lit by practical cyan dock beacons and warm tungsten tea-stall lamps",
      colorGrading:
        "grounded desaturated steel-blue and amber cinema grade, authentic night halation",
      cameraSpec:
        "35mm anamorphic cinema lens, practical reflections, shallow depth of field, subtle handheld drift, organic 35mm grain",
      localTextures:
        "wet concrete jetty, rippled backwater reflections, corroded steel cranes, tropical monsoon drizzle",
    },
  },
};

export const FORBIDDEN_CGI_PATTERNS: RegExp[] = [
  /\bplastic(?:-looking|\s+skin)?\b/gi,
  /\bglossy\b/gi,
  /\b3d\s*render(?:ed|ing)?\b/gi,
  /\bcgi\b/gi,
  /\boctane\s*render\b/gi,
  /\bunreal\s*engine\b/gi,
  /\bv-?ray\b/gi,
  /\bblender\s*render\b/gi,
  /\bairbrushed\b/gi,
  /\bwaxy(?:\s+skin)?\b/gi,
  /\bhyper-?smooth\b/gi,
  /\bdoll-?like\b/gi,
  /\bporcelain\s+skin\b/gi,
  /\bshiny\s+skin\b/gi,
  /\bpixar\b/gi,
  /\bdisney\b/gi,
  /\banime\b/gi,
  /\bcartoon(?:ish)?\b/gi,
  /\bfake\s+neon\b/gi,
  /\bvideo\s*game\s+graphics\b/gi,
  /\bsynthetic\s+textures?\b/gi,
  /\bover-?saturated\b/gi,
  /\bdigital\s+illustration\b/gi,
];

/**
 * Removes generic plastic/glossy CGI buzzwords while keeping clean readable prompt punctuation.
 */
export function stripPlasticCgiKeywords(rawPrompt: string): {
  cleaned: string;
  removedCount: number;
} {
  let out = rawPrompt || "";
  let removedCount = 0;

  for (const regex of FORBIDDEN_CGI_PATTERNS) {
    const matches = out.match(regex);
    if (matches && matches.length > 0) {
      removedCount += matches.length;
      out = out.replace(regex, "");
    }
  }

  out = out
    .replace(/\s{2,}/g, " ")
    .replace(/,\s*,+/g, ", ")
    .replace(/^\s*,\s*|\s*,\s*$/g, "")
    .trim();

  return { cleaned: out, removedCount };
}

export function createDefaultVisualDna(
  presetId: DirectorPresetId = "mollywood_realism"
): VisualDNA {
  const preset = DIRECTOR_PRESETS[presetId];
  return {
    enabled: true,
    presetId,
    ...preset.defaultDna,
  };
}

/**
 * Deterministic film-grade Malayalam cinema realism injector that enforces locked
 * Visual DNA continuity across consecutive scenes and strips plastic/CGI keywords.
 */
export function injectCinematicRealismLocal(
  scenePrompt: string,
  dna: VisualDNA
): { prompt: string; removedCgiCount: number } {
  const { cleaned, removedCount } = stripPlasticCgiKeywords(scenePrompt);
  if (!dna.enabled) {
    return { prompt: cleaned, removedCgiCount: removedCount };
  }

  const parts: string[] = [];
  if (cleaned) parts.push(cleaned);

  // Only inject character DNA if the prompt isn't explicitly a pure landscape with no character cues
  const isPureScenery =
    /\b(empty\s+(road|street|room|veranda|house|forest)|landscape|establishing\s+shot|aerial|hanging\s+lamp|tea\s+cup|raindrops\s+on)\b/i.test(
      cleaned
    ) && !/\b(man|woman|hero|character|he|she|face|portrait|eyes|person|walk|stand|sit|look)\b/i.test(cleaned);

  if (!isPureScenery && dna.characterFeatures.trim()) {
    parts.push(dna.characterFeatures.trim());
  }
  if (!isPureScenery && dna.wardrobe.trim()) {
    parts.push(dna.wardrobe.trim());
  }
  if (dna.lightingMood.trim()) parts.push(dna.lightingMood.trim());
  if (dna.localTextures.trim()) parts.push(dna.localTextures.trim());
  if (dna.cameraSpec.trim()) parts.push(dna.cameraSpec.trim());
  if (dna.colorGrading.trim()) parts.push(dna.colorGrading.trim());

  parts.push(
    "authentic live-action cinema still, natural imperfections, raw unretouched photography"
  );

  const merged = stripPlasticCgiKeywords(parts.join(", "));
  return {
    prompt: merged.cleaned,
    removedCgiCount: removedCount + merged.removedCount,
  };
}

const STORAGE_KEY = "empire_os_director_visual_dna_v1";

export function loadSavedVisualDna(): VisualDNA {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultVisualDna("mollywood_realism");
    const parsed = JSON.parse(raw) as Partial<VisualDNA>;
    const presetId: DirectorPresetId =
      parsed.presetId && parsed.presetId in DIRECTOR_PRESETS
        ? (parsed.presetId as DirectorPresetId)
        : "mollywood_realism";
    const base = createDefaultVisualDna(presetId);
    return {
      enabled: typeof parsed.enabled === "boolean" ? parsed.enabled : true,
      presetId,
      characterFeatures:
        typeof parsed.characterFeatures === "string" && parsed.characterFeatures.trim()
          ? parsed.characterFeatures
          : base.characterFeatures,
      wardrobe:
        typeof parsed.wardrobe === "string" && parsed.wardrobe.trim()
          ? parsed.wardrobe
          : base.wardrobe,
      lightingMood:
        typeof parsed.lightingMood === "string" && parsed.lightingMood.trim()
          ? parsed.lightingMood
          : base.lightingMood,
      colorGrading:
        typeof parsed.colorGrading === "string" && parsed.colorGrading.trim()
          ? parsed.colorGrading
          : base.colorGrading,
      cameraSpec:
        typeof parsed.cameraSpec === "string" && parsed.cameraSpec.trim()
          ? parsed.cameraSpec
          : base.cameraSpec,
      localTextures:
        typeof parsed.localTextures === "string" && parsed.localTextures.trim()
          ? parsed.localTextures
          : base.localTextures,
      lockedAt: typeof parsed.lockedAt === "string" ? parsed.lockedAt : undefined,
    };
  } catch {
    return createDefaultVisualDna("mollywood_realism");
  }
}

export function saveVisualDna(dna: VisualDNA): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(dna));
  } catch {
    // ignore quota errors
  }
}
