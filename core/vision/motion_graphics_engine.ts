// File: core/vision/motion_graphics_engine.ts
/**
 * Empire OS // Studio-Grade Motion Graphics Engine
 *
 * Uses the active AI model (via aiProviderManager) to design a per-scene motion
 * graphics specification: kinetic typography, vector illustration SVG, palette,
 * animated shapes, spring easing and transition style. Falls back to a rich
 * deterministic design when the LLM is unavailable.
 */

import { aiProviderManager } from "../ai_provider_manager";

export type MotionGraphicsTransition = "fade" | "slide" | "scale" | "wipe";

export interface MotionGraphicShape {
  type: "circle" | "ring" | "triangle" | "grid" | "wave" | "blob";
  x: number;
  y: number;
  size: number;
  color: string;
  delay: number;
}

export interface MotionGraphicsSpec {
  headline: string;
  kicker: string;
  kineticWords: string[];
  palette: {
    background: string;
    primary: string;
    accent: string;
    text: string;
  };
  shapes: MotionGraphicShape[];
  illustrationSvg: string;
  spring: {
    stiffness: number;
    damping: number;
    mass: number;
  };
  transition: MotionGraphicsTransition;
  kineticStyle: string;
  model: string;
  usedFallback: boolean;
}

export interface MotionGraphicsParams {
  sceneTitle: string;
  visualPrompt?: string;
  narration?: string;
  mood?: "horror" | "comedy" | "emotional";
  aspectRatio?: "16:9" | "9:16" | "1:1";
  sceneIndex?: number;
}

function clamp(n: number, min: number, max: number): number {
  if (!Number.isFinite(n)) return min;
  return Math.max(min, Math.min(max, n));
}

function safeHex(value: unknown, fallback: string): string {
  if (typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

export function sanitizeMotionSvg(raw: string): string | null {
  if (typeof raw !== "string") return null;
  const match = raw.match(/<svg[\s\S]*?<\/svg>/i);
  if (!match) return null;
  let svg = match[0]
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    .replace(/(href|xlink:href)\s*=\s*["']\s*(https?:|javascript:|data:text)[^"']*["']/gi, "")
    .trim();
  if (!/\bxmlns\s*=/.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  }
  if (!/\bviewBox\s*=/.test(svg)) {
    svg = svg.replace(/<svg\b/i, '<svg viewBox="0 0 960 540"');
  }
  return svg.slice(0, 24000);
}

function moodPalette(mood: string) {
  if (mood === "horror") {
    return { background: "#0b0614", primary: "#f43f5e", accent: "#22d3ee", text: "#fff1f2" };
  }
  if (mood === "comedy") {
    return { background: "#1c1204", primary: "#f59e0b", accent: "#38bdf8", text: "#fffbeb" };
  }
  return { background: "#041226", primary: "#22d3ee", accent: "#818cf8", text: "#f0f9ff" };
}

function buildFallbackIllustration(
  mood: string,
  palette: { background: string; primary: string; accent: string; text: string },
  sceneIndex: number
): string {
  if (mood === "horror") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">
      <defs>
        <radialGradient id="mgGlow" cx="50%" cy="35%" r="70%">
          <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0.55"/>
          <stop offset="100%" stop-color="${palette.background}" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <rect width="960" height="540" fill="none"/>
      <circle cx="700" cy="150" r="110" fill="url(#mgGlow)"/>
      <path d="M0 430 C180 360 300 470 480 410 C650 355 790 450 960 390 L960 540 L0 540 Z" fill="#05030c" opacity="0.85"/>
      <path d="M120 140 l38 64 -76 0 z" fill="${palette.accent}" opacity="0.7"/>
      <path d="M210 170 l24 40 -48 0 z" fill="${palette.primary}" opacity="0.65"/>
      <circle cx="790" cy="190" r="48" fill="${palette.text}" opacity="0.82"/>
      <circle cx="808" cy="178" r="42" fill="${palette.background}"/>
      <path d="M620 360 C660 300 730 300 770 360 C730 400 660 400 620 360 Z" fill="${palette.primary}" opacity="0.35"/>
      <path d="M560 420 q70 -60 140 0 q70 55 160 0" stroke="${palette.accent}" stroke-width="4" fill="none" opacity="0.55"/>
      <g opacity="0.45" fill="${palette.text}">
        <circle cx="320" cy="90" r="2"/><circle cx="420" cy="60" r="1.6"/><circle cx="520" cy="110" r="2.2"/>
        <circle cx="880" cy="80" r="1.8"/><circle cx="80" cy="220" r="2"/>
      </g>
    </svg>`;
  }
  if (mood === "comedy") {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">
      <circle cx="750" cy="160" r="120" fill="${palette.primary}" opacity="0.3"/>
      <circle cx="720" cy="140" r="64" fill="${palette.primary}" opacity="0.85"/>
      <path d="M0 430 Q140 340 280 420 T560 410 T960 420 L960 540 L0 540 Z" fill="#0f766e" opacity="0.65"/>
      <g fill="${palette.accent}" opacity="0.85">
        <circle cx="160" cy="150" r="34"/><circle cx="235" cy="110" r="22"/><circle cx="290" cy="170" r="28"/>
      </g>
      <g stroke="${palette.text}" stroke-width="5" fill="none" opacity="0.75">
        <path d="M480 200 q50 -60 100 0 q-50 60 -100 0 Z"/>
        <path d="M530 170 q24 30 0 60"/>
      </g>
      <g fill="${palette.text}" opacity="0.5">
        <circle cx="680" cy="320" r="7"/><circle cx="760" cy="280" r="5"/><circle cx="850" cy="340" r="6"/>
      </g>
    </svg>`;
  }
  if (sceneIndex % 2 === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">
      <defs>
        <linearGradient id="mgSky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="${palette.background}" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <rect width="960" height="540" fill="url(#mgSky)"/>
      <circle cx="760" cy="140" r="72" fill="${palette.accent}" opacity="0.8"/>
      <path d="M0 410 C190 330 330 460 520 390 C690 330 810 430 960 370 L960 540 L0 540 Z" fill="${palette.primary}" opacity="0.4"/>
      <path d="M0 455 C220 390 400 500 620 430 C760 390 860 460 960 430 L960 540 L0 540 Z" fill="${palette.background}" opacity="0.9"/>
      <g stroke="${palette.text}" stroke-width="3" fill="none" opacity="0.55">
        <path d="M280 180 q40 -50 80 0 q40 -50 80 0"/>
        <path d="M630 90 q26 -32 52 0 q26 -32 52 0"/>
      </g>
    </svg>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540">
    <defs>
      <radialGradient id="mgOrb" cx="50%" cy="50%" r="55%">
        <stop offset="0%" stop-color="${palette.primary}" stop-opacity="0.75"/>
        <stop offset="100%" stop-color="${palette.background}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <circle cx="690" cy="250" r="190" fill="url(#mgOrb)"/>
    <g stroke="${palette.accent}" fill="none" opacity="0.8">
      <ellipse cx="690" cy="250" rx="170" ry="62" stroke-width="4" transform="rotate(-18 690 250)"/>
      <ellipse cx="690" cy="250" rx="130" ry="130" stroke-width="2" opacity="0.5"/>
      <circle cx="690" cy="250" r="64" fill="${palette.primary}" opacity="0.55"/>
    </g>
    <g fill="${palette.text}" opacity="0.8">
      <circle cx="520" cy="310" r="10"/><circle cx="860" cy="190" r="7"/><circle cx="780" cy="420" r="5"/>
    </g>
    <path d="M0 460 Q180 390 360 450 T720 430 T960 440 L960 540 L0 540 Z" fill="${palette.background}" opacity="0.88"/>
  </svg>`;
}

function buildFallbackSpec(params: MotionGraphicsParams): MotionGraphicsSpec {
  const mood = params.mood || "emotional";
  const palette = moodPalette(mood);
  const title = (params.sceneTitle || "Scene").replace(/\s+/g, " ").trim();
  const narration = (params.narration || params.visualPrompt || "").replace(/\s+/g, " ").trim();
  const words = narration
    .split(/\s+/)
    .filter((w) => w.length > 3)
    .slice(0, 12);
  const kineticWords = [title, ...words].filter(Boolean).slice(0, 4);
  const sceneIndex = Number(params.sceneIndex) || 1;
  const idx = Math.max(0, sceneIndex - 1);

  const shapeTypes: MotionGraphicShape["type"][] = ["ring", "circle", "triangle", "wave", "grid", "blob"];
  const shapes: MotionGraphicShape[] = Array.from({ length: 6 }).map((_, i) => ({
    type: shapeTypes[(i + idx) % shapeTypes.length],
    x: 0.12 + ((i * 0.17 + idx * 0.07) % 0.78),
    y: 0.14 + ((i * 0.23 + idx * 0.11) % 0.68),
    size: 0.06 + ((i * 0.03 + 0.05) % 0.13),
    color: i % 2 === 0 ? palette.primary : palette.accent,
    delay: 0.06 * i,
  }));

  const transitions: MotionGraphicsTransition[] = ["slide", "scale", "fade", "wipe"];
  return {
    headline: title.length > 58 ? `${title.slice(0, 55)}...` : title,
    kicker:
      mood === "horror"
        ? "KERALA NIGHT STORY"
        : mood === "comedy"
        ? "JOYFUL MALAYALAM REEL"
        : "MALAYALAM CINEMA",
    kineticWords: kineticWords.map((w) => (w.length > 28 ? w.slice(0, 26) : w)),
    palette,
    shapes,
    illustrationSvg: buildFallbackIllustration(mood, palette, idx),
    spring: { stiffness: 190, damping: 18, mass: 1 },
    transition: transitions[idx % transitions.length],
    kineticStyle: mood === "horror" ? "dramatic-rise" : mood === "comedy" ? "bouncy-pop" : "silk-slide",
    model: "motion-graphics-fallback",
    usedFallback: true,
  };
}

function parseJsonObject(raw: string): any | null {
  if (!raw) return null;
  const cleaned = raw.replace(/```json/gi, "").replace(/```/g, "").trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

function normalizeLlmSpec(raw: any, params: MotionGraphicsParams): MotionGraphicsSpec | null {
  if (!raw || typeof raw !== "object") return null;
  const fallback = buildFallbackSpec(params);
  const paletteRaw = raw.palette && typeof raw.palette === "object" ? raw.palette : {};
  const palette = {
    background: safeHex(paletteRaw.background, fallback.palette.background),
    primary: safeHex(paletteRaw.primary, fallback.palette.primary),
    accent: safeHex(paletteRaw.accent, fallback.palette.accent),
    text: safeHex(paletteRaw.text, fallback.palette.text),
  };

  const svg = sanitizeMotionSvg(typeof raw.illustrationSvg === "string" ? raw.illustrationSvg : "");
  const headline =
    typeof raw.headline === "string" && raw.headline.trim()
      ? raw.headline.trim().slice(0, 80)
      : fallback.headline;
  const kicker =
    typeof raw.kicker === "string" && raw.kicker.trim()
      ? raw.kicker.trim().slice(0, 48)
      : fallback.kicker;
  const kineticWords = Array.isArray(raw.kineticWords)
    ? raw.kineticWords
        .filter((w: any) => typeof w === "string" && w.trim())
        .map((w: string) => w.trim().slice(0, 32))
        .slice(0, 6)
    : fallback.kineticWords;

  const allowedTypes = new Set(["circle", "ring", "triangle", "grid", "wave", "blob"]);
  const shapes: MotionGraphicShape[] = Array.isArray(raw.shapes)
    ? raw.shapes
        .filter((s: any) => s && typeof s === "object")
        .slice(0, 10)
        .map((s: any, i: number) => ({
          type: allowedTypes.has(String(s.type)) ? (String(s.type) as MotionGraphicShape["type"]) : "circle",
          x: clamp(Number(s.x), 0, 1),
          y: clamp(Number(s.y), 0, 1),
          size: clamp(Number(s.size), 0.02, 0.4),
          color: safeHex(s.color, i % 2 === 0 ? palette.primary : palette.accent),
          delay: clamp(Number(s.delay), 0, 0.8),
        }))
    : fallback.shapes;

  const springRaw = raw.spring && typeof raw.spring === "object" ? raw.spring : {};
  const transitionRaw = String(raw.transition || "").toLowerCase();
  const transition: MotionGraphicsTransition = ["fade", "slide", "scale", "wipe"].includes(transitionRaw)
    ? (transitionRaw as MotionGraphicsTransition)
    : fallback.transition;

  return {
    headline,
    kicker,
    kineticWords: kineticWords.length ? kineticWords : fallback.kineticWords,
    palette,
    shapes: shapes.length ? shapes : fallback.shapes,
    illustrationSvg: svg || fallback.illustrationSvg,
    spring: {
      stiffness: clamp(Number(springRaw.stiffness), 80, 320) || 190,
      damping: clamp(Number(springRaw.damping), 8, 30) || 18,
      mass: clamp(Number(springRaw.mass), 0.5, 2.5) || 1,
    },
    transition,
    kineticStyle:
      typeof raw.kineticStyle === "string" && raw.kineticStyle.trim()
        ? raw.kineticStyle.trim().slice(0, 48)
        : fallback.kineticStyle,
    model: "llm-motion-designer",
    usedFallback: false,
  };
}

export async function generateMotionGraphicsSpec(
  params: MotionGraphicsParams
): Promise<MotionGraphicsSpec> {
  const mood = params.mood || "emotional";
  const aspect = params.aspectRatio || "16:9";
  const viewBox = aspect === "9:16" ? "0 0 540 960" : aspect === "1:1" ? "0 0 720 720" : "0 0 960 540";

  const systemPrompt =
    "You are an elite motion graphics director for Malayalam short films. " +
    "Return ONLY valid JSON. Design kinetic typography, a custom vector illustration SVG, background shapes, palette, spring physics and transition. " +
    "The illustrationSvg must be a simple safe inline SVG (no scripts, no foreignObject, no external URLs, no on* attributes).";

  const userPrompt = `Design motion graphics for this scene.
Scene title: ${params.sceneTitle}
Narration: ${params.narration || ""}
Visual prompt: ${params.visualPrompt || ""}
Mood: ${mood}
Aspect ratio: ${aspect}
Use SVG viewBox "${viewBox}".

Return JSON exactly with this shape:
{
  "headline": "short cinematic title",
  "kicker": "small uppercase label",
  "kineticWords": ["3 to 5 short words or phrases"],
  "palette": {"background":"#hex","primary":"#hex","accent":"#hex","text":"#hex"},
  "shapes": [{"type":"circle|ring|triangle|grid|wave|blob","x":0.0,"y":0.0,"size":0.1,"color":"#hex","delay":0.1}],
  "illustrationSvg": "<svg xmlns='http://www.w3.org/2000/svg' viewBox='${viewBox}'>...</svg>",
  "spring": {"stiffness": 190, "damping": 18, "mass": 1},
  "transition": "fade|slide|scale|wipe",
  "kineticStyle": "short style label"
}`;

  try {
    const inference = await aiProviderManager.executeInference({
      prompt: userPrompt,
      systemPrompt,
      temperature: 0.45,
      maxTokens: 1400,
    });
    if (inference.available !== false && inference.text.trim()) {
      const parsed = parseJsonObject(inference.text);
      const normalized = normalizeLlmSpec(parsed, params);
      if (normalized) {
        normalized.model = inference.model || normalized.model;
        return normalized;
      }
    }
  } catch {
    // fall through to deterministic fallback
  }

  return buildFallbackSpec(params);
}
