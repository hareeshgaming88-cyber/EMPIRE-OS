import type { Express, Request, Response } from "express";
import { aiProviderManager } from "../core/ai_provider_manager";

type CgiVehicleType = "bus" | "sports_car" | "cargo_truck";
type CgiLightingMood =
  | "golden_hour"
  | "daylight"
  | "neon_rain"
  | "cyber_night"
  | "studio_dramatic";
type CgiEnvironmentType =
  | "highway"
  | "studioPedestal"
  | "architecturalPlot"
  | "cyberGrid";
type CgiSoundTheme = "highway" | "studio" | "construction" | "cyber";
type CgiPrimitiveType =
  | "box"
  | "roundedBox"
  | "cylinder"
  | "sphere"
  | "torus"
  | "cone"
  | "plane"
  | "extrudedFrame";
type CgiMaterialKind =
  | "metallic"
  | "glass"
  | "matte"
  | "emissive"
  | "rubber"
  | "wood";
type CgiEntryAnimation =
  | "dropFromSky"
  | "slideFromSides"
  | "riseFromGround"
  | "spiralIn"
  | "zoomSnap";

interface BlueprintPart {
  id: string;
  name?: string;
  primitive: CgiPrimitiveType;
  dimensions: [number, number, number];
  param?: number;
  position: [number, number, number];
  rotation?: [number, number, number];
  color: string;
  material: CgiMaterialKind;
  opacity?: number;
  emissiveIntensity?: number;
  entryAnimation: CgiEntryAnimation;
  slideAxis?: "x" | "z";
  slideSign?: number;
  spinAfterLock?: { axis: "x" | "y" | "z"; speed: number };
  roughness?: number;
  metalness?: number;
  displayText?: string;
  displaySubtext?: string;
}

interface BlueprintStage {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  startSec: number;
  endSec: number;
  sparkColor?: string;
  soundKind?: "precision" | "hydraulic" | "shell" | "cyber";
  parts: BlueprintPart[];
}

interface UniversalBlueprint {
  environmentType: CgiEnvironmentType;
  soundTheme: CgiSoundTheme;
  turntable?: boolean;
  hoverAfterAssembly?: boolean;
  stages: BlueprintStage[];
}

interface NormalizedSceneConfig {
  id: string;
  title: string;
  subtitle: string;
  mode: "vehicle" | "universal";
  vehicleType: CgiVehicleType;
  environmentType: CgiEnvironmentType;
  soundTheme: CgiSoundTheme;
  bodyColor: string;
  accentColor: string;
  chassisColor: string;
  interiorColor: string;
  windowTint: string;
  rimColor: string;
  headlightColor: string;
  environmentPreset: string;
  lightingMood: CgiLightingMood;
  skyTopHex: string;
  skyHorizonHex: string;
  fogHex: string;
  groundHex: string;
  roadHex: string;
  stripeHex: string;
  assemblySpeed: number;
  notes: string;
  prompt: string;
  source: "ai" | "fallback";
  blueprint?: UniversalBlueprint;
}

const HEX_RE = /^#[0-9a-fA-F]{6}$/;
const ALLOWED_PRIMITIVES = new Set<CgiPrimitiveType>([
  "box",
  "roundedBox",
  "cylinder",
  "sphere",
  "torus",
  "cone",
  "plane",
  "extrudedFrame",
]);
const ALLOWED_MATERIALS = new Set<CgiMaterialKind>([
  "metallic",
  "glass",
  "matte",
  "emissive",
  "rubber",
  "wood",
]);
const ALLOWED_ANIMS = new Set<CgiEntryAnimation>([
  "dropFromSky",
  "slideFromSides",
  "riseFromGround",
  "spiralIn",
  "zoomSnap",
]);

function safeHex(val: unknown, fallback: string): string {
  if (typeof val === "string" && HEX_RE.test(val.trim())) {
    return val.trim().toLowerCase();
  }
  return fallback;
}

function safeNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === "number" ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

function safeVec3(
  val: unknown,
  min: number,
  max: number,
  fallback: [number, number, number]
): [number, number, number] {
  if (!Array.isArray(val) || val.length < 3) return fallback;
  return [
    safeNum(val[0], min, max, fallback[0]),
    safeNum(val[1], min, max, fallback[1]),
    safeNum(val[2], min, max, fallback[2]),
  ];
}

function safeEnvType(val: unknown, fallback: CgiEnvironmentType): CgiEnvironmentType {
  if (
    val === "highway" ||
    val === "studioPedestal" ||
    val === "architecturalPlot" ||
    val === "cyberGrid"
  ) {
    return val;
  }
  return fallback;
}

function safeSoundTheme(val: unknown, fallback: CgiSoundTheme): CgiSoundTheme {
  if (
    val === "highway" ||
    val === "studio" ||
    val === "construction" ||
    val === "cyber"
  ) {
    return val;
  }
  return fallback;
}

function safeMood(val: unknown, fallback: CgiLightingMood): CgiLightingMood {
  if (
    val === "golden_hour" ||
    val === "daylight" ||
    val === "neon_rain" ||
    val === "cyber_night" ||
    val === "studio_dramatic"
  ) {
    return val;
  }
  return fallback;
}

function safeVehicle(val: unknown, fallback: CgiVehicleType): CgiVehicleType {
  if (val === "bus" || val === "sports_car" || val === "cargo_truck") return val;
  return fallback;
}

function isClassicHighwayVehiclePrompt(prompt: string): boolean {
  const l = prompt.toLowerCase();
  const isNonVehicle =
    /(watch|phone|iphone|smartphone|sneaker|shoe|house|villa|building|tower|apartment|drone|robot|humanoid|chair|table|sofa|desk|lamp|camera|headphone|speaker|bottle|perfume|coffee|guitar|laptop|tablet|console|gadget|pc)/i.test(
      l
    );
  if (isNonVehicle) return false;
  return /(bus|coach|sports car|supercar|ferrari|lamborghini|porsche|coupe|sedan|cargo truck|lorry|semi truck|freight truck|hauler|truck)/i.test(
    l
  );
}

function buildVehicleFallback(rawPrompt: string): NormalizedSceneConfig {
  const lower = rawPrompt.toLowerCase();
  let vehicleType: CgiVehicleType = "bus";
  if (/(car|coupe|ferrari|lamborghini|porsche|supercar|sport|racing|drift)/i.test(lower)) {
    vehicleType = "sports_car";
  } else if (/(truck|cargo|lorry|hauler|semi|rig|freight|armored)/i.test(lower)) {
    vehicleType = "cargo_truck";
  }

  let lightingMood: CgiLightingMood = "golden_hour";
  let environmentPreset = "desert_highway";
  if (/(rain|wet|storm)/i.test(lower)) {
    lightingMood = "neon_rain";
    environmentPreset = "neon_boulevard";
  } else if (/(cyber|neon|night|tokyo|midnight)/i.test(lower)) {
    lightingMood = "cyber_night";
    environmentPreset = "neon_boulevard";
  } else if (/(day|noon|bright|industrial)/i.test(lower)) {
    lightingMood = "daylight";
    environmentPreset = vehicleType === "cargo_truck" ? "industrial_strip" : "coastal_highway";
  }

  const isDark = lightingMood === "neon_rain" || lightingMood === "cyber_night";
  const isDay = lightingMood === "daylight";
  const accentColor = isDark ? "#00f0ff" : "#f59e0b";
  let bodyColor =
    vehicleType === "sports_car" ? "#c81d3a" : vehicleType === "cargo_truck" ? "#d97706" : "#0e3a5c";
  if (lower.includes("green") || lower.includes("emerald")) bodyColor = "#047857";
  else if (lower.includes("purple") || lower.includes("violet")) bodyColor = "#6d28d9";
  else if (lower.includes("gold") || lower.includes("yellow")) bodyColor = "#d97706";
  else if (lower.includes("white") || lower.includes("silver")) bodyColor = "#d8e0e8";
  else if (lower.includes("black") || lower.includes("matte")) bodyColor = "#1a1f28";
  else if (lower.includes("red") || lower.includes("crimson")) bodyColor = "#b91c1c";
  else if (lower.includes("blue") || lower.includes("cyan")) bodyColor = "#0369a1";

  return {
    id: `dir-veh-${Date.now()}`,
    title:
      vehicleType === "sports_car"
        ? "Custom Hypercar"
        : vehicleType === "cargo_truck"
        ? "Custom Cargo Hauler"
        : "Custom Highway Coach",
    subtitle: rawPrompt.length > 52 ? `${rawPrompt.slice(0, 49)}...` : rawPrompt,
    mode: "vehicle",
    vehicleType,
    environmentType: "highway",
    soundTheme: "highway",
    bodyColor,
    accentColor,
    chassisColor: isDark ? "#1a2230" : "#26303c",
    interiorColor: isDark ? "#161b26" : "#1f2b3a",
    windowTint: isDark ? "#070e18" : "#0b1a28",
    rimColor: "#dbe4ee",
    headlightColor: isDark ? "#d1fbff" : "#fff8e8",
    environmentPreset,
    lightingMood,
    skyTopHex: isDark ? "#070b18" : isDay ? "#3174b8" : "#204e85",
    skyHorizonHex: isDark ? "#1d2f58" : isDay ? "#d6e4f0" : "#f3c18c",
    fogHex: isDark ? "#162442" : isDay ? "#cbd9e6" : "#e6b888",
    groundHex: isDark ? "#111622" : isDay ? "#7b8075" : "#9e774e",
    roadHex: isDark ? "#151921" : "#24282e",
    stripeHex: isDark ? accentColor : "#f5be49",
    assemblySpeed: 1.0,
    notes: "Directed locally with highway vehicle rig.",
    prompt: rawPrompt,
    source: "fallback",
  };
}

function buildUniversalFallback(rawPrompt: string): NormalizedSceneConfig {
  const l = rawPrompt.toLowerCase();

  // Smartphone blueprint fallback
  if (/(phone|iphone|smartphone|mobile)/i.test(l)) {
    return {
      id: `dir-uni-${Date.now()}`,
      title: "Flagship Smartphone",
      subtitle: "Precision glass & titanium slab assembly",
      mode: "universal",
      vehicleType: "sports_car",
      environmentType: "studioPedestal",
      soundTheme: "studio",
      bodyColor: "#1e293b",
      accentColor: "#38bdf8",
      chassisColor: "#0f172a",
      interiorColor: "#111827",
      windowTint: "#020617",
      rimColor: "#e2e8f0",
      headlightColor: "#38bdf8",
      environmentPreset: "studioPedestal",
      lightingMood: "studio_dramatic",
      skyTopHex: "#04070e",
      skyHorizonHex: "#152038",
      fogHex: "#0c1324",
      groundHex: "#090e1a",
      roadHex: "#111827",
      stripeHex: "#38bdf8",
      assemblySpeed: 1.0,
      notes: "Local procedural smartphone assembly blueprint.",
      prompt: rawPrompt,
      source: "fallback",
      blueprint: {
        environmentType: "studioPedestal",
        soundTheme: "studio",
        turntable: true,
        stages: [
          {
            id: "internals",
            label: "Battery & Logic Board",
            shortLabel: "Logic",
            description: "High-density cell and silicon motherboard rise onto showcase stage",
            startSec: 0,
            endSec: 2.5,
            sparkColor: "#38bdf8",
            soundKind: "precision",
            parts: [
              { id: "bat", primitive: "roundedBox", dimensions: [1.55, 0.16, 2.35], param: 0.08, position: [-0.08, 1.55, 0.6], color: "#0f172a", material: "matte", entryAnimation: "riseFromGround" },
              { id: "pcb", primitive: "roundedBox", dimensions: [1.45, 0.08, 1.55], param: 0.06, position: [0.05, 1.55, -1.25], color: "#065f46", material: "matte", entryAnimation: "dropFromSky" },
              { id: "soc", primitive: "box", dimensions: [0.55, 0.09, 0.55], position: [0.05, 1.65, -1.25], color: "#cbd5e1", material: "metallic", entryAnimation: "zoomSnap" },
            ],
          },
          {
            id: "frame",
            label: "Titanium Midframe",
            shortLabel: "Frame",
            description: "Aerospace-grade brushed titanium chassis frame encloses electronics",
            startSec: 2.5,
            endSec: 5.0,
            sparkColor: "#fbbf24",
            soundKind: "precision",
            parts: [
              { id: "back_glass", primitive: "roundedBox", dimensions: [2.1, 0.08, 4.35], param: 0.04, position: [0, 1.38, 0], color: "#1e293b", material: "glass", opacity: 0.88, entryAnimation: "riseFromGround" },
              { id: "ti_frame", primitive: "extrudedFrame", dimensions: [2.18, 4.44, 0.34], param: 0.14, position: [0, 1.58, 0], rotation: [90, 0, 0], color: "#cbd5e1", material: "metallic", entryAnimation: "dropFromSky" },
            ],
          },
          {
            id: "cameras",
            label: "Pro Camera Array",
            shortLabel: "Cameras",
            description: "Triple optical camera rings and flash module lock into rear island",
            startSec: 5.0,
            endSec: 7.4,
            sparkColor: "#00f0ff",
            soundKind: "precision",
            parts: [
              { id: "cam_island", primitive: "roundedBox", dimensions: [1.05, 0.12, 1.05], param: 0.05, position: [-0.46, 1.3, -1.52], color: "#0f172a", material: "metallic", entryAnimation: "zoomSnap" },
              { id: "lens_1", primitive: "cylinder", dimensions: [0.22, 0.22, 0.14], position: [-0.66, 1.24, -1.72], color: "#38bdf8", material: "glass", opacity: 0.82, entryAnimation: "riseFromGround" },
              { id: "lens_2", primitive: "cylinder", dimensions: [0.22, 0.22, 0.14], position: [-0.66, 1.24, -1.3], color: "#38bdf8", material: "glass", opacity: 0.82, entryAnimation: "riseFromGround" },
              { id: "lens_3", primitive: "cylinder", dimensions: [0.22, 0.22, 0.14], position: [-0.24, 1.24, -1.52], color: "#38bdf8", material: "glass", opacity: 0.82, entryAnimation: "riseFromGround" },
            ],
          },
          {
            id: "display",
            label: "AMOLED Display",
            shortLabel: "Screen",
            description: "Edge-to-edge glowing OLED screen seals the front chassis",
            startSec: 7.4,
            endSec: 10.0,
            sparkColor: "#38bdf8",
            soundKind: "shell",
            parts: [
              { id: "oled", primitive: "plane", dimensions: [1.96, 4.18, 0.04], position: [0, 1.76, 0], rotation: [-90, 0, 0], color: "#020617", material: "emissive", emissiveIntensity: 1.4, displayText: "EMPIRE", displaySubtext: "PRO TITANIUM", entryAnimation: "dropFromSky" },
              { id: "shield_glass", primitive: "roundedBox", dimensions: [2.04, 0.05, 4.26], param: 0.02, position: [0, 1.81, 0], color: "#bae6fd", material: "glass", opacity: 0.28, entryAnimation: "dropFromSky" },
            ],
          },
          {
            id: "showcase",
            label: "Hero Showcase",
            shortLabel: "Hero",
            description: "Completed flagship orbits smoothly under dramatic studio rim lighting",
            startSec: 10.0,
            endSec: 12.0,
            parts: [],
          },
        ],
      },
    };
  }

  // Humanoid robot / mech fallback
  if (/(robot|mech|android|humanoid|cyborg|bot)/i.test(l)) {
    return {
      id: `dir-uni-${Date.now()}`,
      title: "Cyber Humanoid Unit",
      subtitle: "Modular bipedal frame assembly",
      mode: "universal",
      vehicleType: "sports_car",
      environmentType: "cyberGrid",
      soundTheme: "cyber",
      bodyColor: "#cbd5e1",
      accentColor: "#00f0ff",
      chassisColor: "#1e293b",
      interiorColor: "#0f172a",
      windowTint: "#06b6d4",
      rimColor: "#94a3b8",
      headlightColor: "#00f0ff",
      environmentPreset: "cyberGrid",
      lightingMood: "cyber_night",
      skyTopHex: "#030712",
      skyHorizonHex: "#13294b",
      fogHex: "#0a162e",
      groundHex: "#060b16",
      roadHex: "#0b1220",
      stripeHex: "#00f0ff",
      assemblySpeed: 1.0,
      notes: "Local procedural humanoid robot blueprint.",
      prompt: rawPrompt,
      source: "fallback",
      blueprint: {
        environmentType: "cyberGrid",
        soundTheme: "cyber",
        turntable: true,
        stages: [
          {
            id: "legs",
            label: "Servo Legs",
            shortLabel: "Legs",
            description: "Armored bipedal actuators and stabilizer feet lock onto cyber grid",
            startSec: 0,
            endSec: 2.6,
            sparkColor: "#00f0ff",
            soundKind: "hydraulic",
            parts: [
              { id: "foot_l", primitive: "roundedBox", dimensions: [0.65, 0.28, 1.1], param: 0.08, position: [-0.62, 0.14, 0.12], color: "#1e293b", material: "metallic", entryAnimation: "riseFromGround" },
              { id: "foot_r", primitive: "roundedBox", dimensions: [0.65, 0.28, 1.1], param: 0.08, position: [0.62, 0.14, 0.12], color: "#1e293b", material: "metallic", entryAnimation: "riseFromGround" },
              { id: "leg_l", primitive: "cylinder", dimensions: [0.24, 0.28, 2.2], position: [-0.62, 1.38, 0], color: "#cbd5e1", material: "metallic", entryAnimation: "dropFromSky" },
              { id: "leg_r", primitive: "cylinder", dimensions: [0.24, 0.28, 2.2], position: [0.62, 1.38, 0], color: "#cbd5e1", material: "metallic", entryAnimation: "dropFromSky" },
            ],
          },
          {
            id: "torso",
            label: "Chest & Arc Core",
            shortLabel: "Torso",
            description: "Titanium chest armor and glowing reactor core descend onto pelvis",
            startSec: 2.6,
            endSec: 5.2,
            sparkColor: "#fbbf24",
            soundKind: "hydraulic",
            parts: [
              { id: "pelvis", primitive: "roundedBox", dimensions: [1.65, 0.55, 0.9], param: 0.1, position: [0, 2.65, 0], color: "#334155", material: "metallic", entryAnimation: "dropFromSky" },
              { id: "chest", primitive: "roundedBox", dimensions: [2.1, 1.75, 1.15], param: 0.16, position: [0, 3.8, 0], color: "#e2e8f0", material: "metallic", entryAnimation: "dropFromSky" },
              { id: "arc_core", primitive: "torus", dimensions: [0.34, 0.08, 20], position: [0, 3.9, 0.58], color: "#00f0ff", material: "emissive", emissiveIntensity: 3.2, entryAnimation: "zoomSnap" },
            ],
          },
          {
            id: "arms",
            label: "Hydraulic Arms",
            shortLabel: "Arms",
            description: "Dual articulated arms slide laterally into shoulder sockets",
            startSec: 5.2,
            endSec: 7.6,
            sparkColor: "#00f0ff",
            soundKind: "cyber",
            parts: [
              { id: "arm_l", primitive: "roundedBox", dimensions: [0.52, 2.1, 0.56], param: 0.12, position: [-1.42, 3.45, 0], color: "#cbd5e1", material: "metallic", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: -1 },
              { id: "arm_r", primitive: "roundedBox", dimensions: [0.52, 2.1, 0.56], param: 0.12, position: [1.42, 3.45, 0], color: "#cbd5e1", material: "metallic", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: 1 },
              { id: "sh_l", primitive: "sphere", dimensions: [0.42, 0.42, 0.42], position: [-1.32, 4.45, 0], color: "#1e293b", material: "metallic", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: -1 },
              { id: "sh_r", primitive: "sphere", dimensions: [0.42, 0.42, 0.42], position: [1.32, 4.45, 0], color: "#1e293b", material: "metallic", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: 1 },
            ],
          },
          {
            id: "head",
            label: "Optical Visor Head",
            shortLabel: "Head",
            description: "Sensor dome and luminous cyan optical visor snap online",
            startSec: 7.6,
            endSec: 10.0,
            sparkColor: "#00f0ff",
            soundKind: "shell",
            parts: [
              { id: "head_dome", primitive: "roundedBox", dimensions: [0.95, 0.92, 0.96], param: 0.2, position: [0, 5.2, 0], color: "#e2e8f0", material: "metallic", entryAnimation: "spiralIn" },
              { id: "visor", primitive: "box", dimensions: [0.76, 0.22, 0.12], position: [0, 5.24, 0.48], color: "#00f0ff", material: "emissive", emissiveIntensity: 3.6, entryAnimation: "zoomSnap" },
            ],
          },
          {
            id: "online",
            label: "Unit Activated",
            shortLabel: "Online",
            description: "Completed humanoid unit rotates under luminous cyber stage lighting",
            startSec: 10.0,
            endSec: 12.0,
            parts: [],
          },
        ],
      },
    };
  }

  // Generic architectural building / villa fallback
  if (/(house|villa|building|home|office|tower|mansion|cabin)/i.test(l)) {
    return {
      id: `dir-uni-${Date.now()}`,
      title: "Modern Architectural Build",
      subtitle: "Concrete, timber & glass residence",
      mode: "universal",
      vehicleType: "bus",
      environmentType: "architecturalPlot",
      soundTheme: "construction",
      bodyColor: "#e2e8f0",
      accentColor: "#f59e0b",
      chassisColor: "#334155",
      interiorColor: "#92400e",
      windowTint: "#93c5fd",
      rimColor: "#cbd5e1",
      headlightColor: "#fef08a",
      environmentPreset: "architecturalPlot",
      lightingMood: "golden_hour",
      skyTopHex: "#2c6cb0",
      skyHorizonHex: "#f3cfa3",
      fogHex: "#e6c9a5",
      groundHex: "#4d6b45",
      roadHex: "#334155",
      stripeHex: "#f59e0b",
      assemblySpeed: 1.0,
      notes: "Local procedural architectural blueprint.",
      prompt: rawPrompt,
      source: "fallback",
      blueprint: {
        environmentType: "architecturalPlot",
        soundTheme: "construction",
        stages: [
          {
            id: "slab",
            label: "Foundation Slab",
            shortLabel: "Plinth",
            description: "Concrete foundation and deck rise from ground plot",
            startSec: 0,
            endSec: 2.5,
            soundKind: "hydraulic",
            parts: [
              { id: "plinth", primitive: "box", dimensions: [9.5, 0.5, 7.0], position: [0, 0.25, 0], color: "#64748b", material: "matte", entryAnimation: "riseFromGround" },
              { id: "deck", primitive: "box", dimensions: [9.8, 0.16, 2.4], position: [0, 0.08, 4.2], color: "#8b5a2b", material: "wood", entryAnimation: "riseFromGround" },
            ],
          },
          {
            id: "structure",
            label: "Steel Frame & Core",
            shortLabel: "Frame",
            description: "Primary structural columns and timber walls snap into plinth",
            startSec: 2.5,
            endSec: 5.5,
            soundKind: "hydraulic",
            parts: [
              { id: "c1", primitive: "box", dimensions: [0.35, 3.6, 0.35], position: [-4.2, 2.2, 2.9], color: "#1e293b", material: "metallic", entryAnimation: "dropFromSky" },
              { id: "c2", primitive: "box", dimensions: [0.35, 3.6, 0.35], position: [4.2, 2.2, 2.9], color: "#1e293b", material: "metallic", entryAnimation: "dropFromSky" },
              { id: "c3", primitive: "box", dimensions: [0.35, 3.6, 0.35], position: [-4.2, 2.2, -2.9], color: "#1e293b", material: "metallic", entryAnimation: "dropFromSky" },
              { id: "c4", primitive: "box", dimensions: [0.35, 3.6, 0.35], position: [4.2, 2.2, -2.9], color: "#1e293b", material: "metallic", entryAnimation: "dropFromSky" },
              { id: "core", primitive: "box", dimensions: [4.4, 3.4, 5.2], position: [-1.8, 2.1, -0.2], color: "#9a6332", material: "wood", entryAnimation: "riseFromGround" },
            ],
          },
          {
            id: "glazing",
            label: "Glass Walls",
            shortLabel: "Glass",
            description: "Panoramic glass facade panels slide between steel columns",
            startSec: 5.5,
            endSec: 8.0,
            soundKind: "precision",
            parts: [
              { id: "glass_f", primitive: "box", dimensions: [8.0, 3.2, 0.14], position: [0, 2.1, 2.8], color: "#7dd3fc", material: "glass", opacity: 0.45, entryAnimation: "slideFromSides", slideAxis: "x", slideSign: 1 },
              { id: "glow", primitive: "box", dimensions: [3.2, 1.5, 0.25], position: [1.8, 1.9, 0.6], color: "#fbbf24", material: "emissive", emissiveIntensity: 2.3, entryAnimation: "zoomSnap" },
            ],
          },
          {
            id: "roof",
            label: "Cantilever Roof",
            shortLabel: "Roof",
            description: "Floating metallic roof canopy seals structure",
            startSec: 8.0,
            endSec: 10.2,
            soundKind: "shell",
            parts: [
              { id: "roof_slab", primitive: "box", dimensions: [11.2, 0.45, 8.2], position: [0.2, 4.15, 0.2], color: "#1e293b", material: "metallic", entryAnimation: "dropFromSky" },
              { id: "roof_led", primitive: "box", dimensions: [10.6, 0.12, 0.18], position: [0.2, 3.9, 4.15], color: "#fde047", material: "emissive", emissiveIntensity: 2.6, entryAnimation: "zoomSnap" },
            ],
          },
          {
            id: "reveal",
            label: "Final Reveal",
            shortLabel: "Reveal",
            description: "Completed architectural build under golden-hour illumination",
            startSec: 10.2,
            endSec: 12.0,
            parts: [],
          },
        ],
      },
    };
  }

  // Universal fallback showcase object (studio product sculpture)
  return {
    id: `dir-uni-${Date.now()}`,
    title: rawPrompt.length > 30 ? `${rawPrompt.slice(0, 27)}...` : rawPrompt,
    subtitle: "Studio procedural product assembly",
    mode: "universal",
    vehicleType: "sports_car",
    environmentType: "studioPedestal",
    soundTheme: "studio",
    bodyColor: "#334155",
    accentColor: "#00f0ff",
    chassisColor: "#0f172a",
    interiorColor: "#1e293b",
    windowTint: "#38bdf8",
    rimColor: "#e2e8f0",
    headlightColor: "#00f0ff",
    environmentPreset: "studioPedestal",
    lightingMood: "studio_dramatic",
    skyTopHex: "#05070e",
    skyHorizonHex: "#151d30",
    fogHex: "#0d1322",
    groundHex: "#090e1a",
    roadHex: "#111827",
    stripeHex: "#00f0ff",
    assemblySpeed: 1.0,
    notes: "Local fallback product showcase assembly.",
    prompt: rawPrompt,
    source: "fallback",
    blueprint: {
      environmentType: "studioPedestal",
      soundTheme: "studio",
      turntable: true,
      stages: [
        {
          id: "base_core",
          label: "Chassis Base",
          shortLabel: "Base",
          description: "Weighted anodized core rises onto rotating showcase pedestal",
          startSec: 0,
          endSec: 2.8,
          sparkColor: "#00f0ff",
          soundKind: "precision",
          parts: [
            { id: "base", primitive: "roundedBox", dimensions: [2.6, 0.45, 2.2], param: 0.14, position: [0, 0.9, 0], color: "#1e293b", material: "metallic", entryAnimation: "riseFromGround" },
            { id: "ring", primitive: "torus", dimensions: [1.05, 0.06, 24], position: [0, 1.15, 0], rotation: [90, 0, 0], color: "#00f0ff", material: "emissive", emissiveIntensity: 2.6, entryAnimation: "spiralIn" },
          ],
        },
        {
          id: "body",
          label: "Primary Housing",
          shortLabel: "Housing",
          description: "Machined outer shell and side panels slide into alignment",
          startSec: 2.8,
          endSec: 6.0,
          sparkColor: "#fbbf24",
          soundKind: "precision",
          parts: [
            { id: "shell", primitive: "roundedBox", dimensions: [2.2, 1.6, 1.8], param: 0.22, position: [0, 1.9, 0], color: "#cbd5e1", material: "metallic", entryAnimation: "dropFromSky" },
            { id: "trim_l", primitive: "roundedBox", dimensions: [0.22, 1.1, 1.3], param: 0.06, position: [-1.18, 1.9, 0], color: "#0f172a", material: "rubber", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: -1 },
            { id: "trim_r", primitive: "roundedBox", dimensions: [0.22, 1.1, 1.3], param: 0.06, position: [1.18, 1.9, 0], color: "#0f172a", material: "rubber", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: 1 },
          ],
        },
        {
          id: "optics",
          label: "Display & Glass",
          shortLabel: "Display",
          description: "Optical lens and luminous display plate lock into face",
          startSec: 6.0,
          endSec: 9.2,
          sparkColor: "#00f0ff",
          soundKind: "shell",
          parts: [
            { id: "glass_cap", primitive: "extrudedFrame", dimensions: [1.85, 1.3, 0.16], param: 0.14, position: [0, 1.95, 0.94], color: "#0f172a", material: "metallic", entryAnimation: "zoomSnap" },
            { id: "face", primitive: "plane", dimensions: [1.52, 0.98, 0.04], position: [0, 1.95, 1.03], color: "#020617", material: "emissive", emissiveIntensity: 1.5, displayText: "STUDIO", displaySubtext: "PRO EDITION", entryAnimation: "zoomSnap" },
          ],
        },
        {
          id: "reveal",
          label: "Hero Showcase",
          shortLabel: "Hero",
          description: "Completed product rotates under studio rim illumination",
          startSec: 9.2,
          endSec: 12.0,
          parts: [],
        },
      ],
    },
  };
}

function normalizeBlueprint(raw: any, fallbackEnv: CgiEnvironmentType, fallbackSound: CgiSoundTheme): UniversalBlueprint | null {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.stages) || raw.stages.length < 2) {
    return null;
  }

  const environmentType = safeEnvType(raw.environmentType, fallbackEnv);
  const soundTheme = safeSoundTheme(raw.soundTheme, fallbackSound);
  const rawStages = raw.stages.slice(0, 8);
  const stageCount = rawStages.length;
  const normalizedStages: BlueprintStage[] = [];

  for (let i = 0; i < stageCount; i++) {
    const s = rawStages[i] || {};
    const defaultStart = Number(((i / stageCount) * 12.0).toFixed(2));
    const defaultEnd = Number((((i + 1) / stageCount) * 12.0).toFixed(2));
    const startSec = safeNum(s.startSec, 0, 11.8, defaultStart);
    const endSec = safeNum(s.endSec, startSec + 0.3, 12.0, Math.max(startSec + 0.5, defaultEnd));

    const parts: BlueprintPart[] = [];
    if (Array.isArray(s.parts)) {
      for (let j = 0; j < Math.min(14, s.parts.length); j++) {
        const p = s.parts[j];
        if (!p || typeof p !== "object") continue;
        const prim: CgiPrimitiveType = ALLOWED_PRIMITIVES.has(p.primitive)
          ? p.primitive
          : "box";
        const mat: CgiMaterialKind = ALLOWED_MATERIALS.has(p.material)
          ? p.material
          : "metallic";
        const anim: CgiEntryAnimation = ALLOWED_ANIMS.has(p.entryAnimation)
          ? p.entryAnimation
          : "dropFromSky";

        const part: BlueprintPart = {
          id: typeof p.id === "string" && p.id.trim() ? p.id.trim().slice(0, 32) : `p_${i}_${j}`,
          name: typeof p.name === "string" ? p.name.trim().slice(0, 40) : undefined,
          primitive: prim,
          dimensions: safeVec3(p.dimensions, 0.03, 24, [1, 1, 1]),
          param: p.param !== undefined ? safeNum(p.param, 0.01, 2.0, 0.12) : undefined,
          position: safeVec3(p.position, -18, 18, [0, 1.5, 0]),
          rotation: Array.isArray(p.rotation)
            ? safeVec3(p.rotation, -360, 360, [0, 0, 0])
            : undefined,
          color: safeHex(p.color, "#94a3b8"),
          material: mat,
          opacity: p.opacity !== undefined ? safeNum(p.opacity, 0.1, 1, 0.45) : undefined,
          emissiveIntensity:
            p.emissiveIntensity !== undefined
              ? safeNum(p.emissiveIntensity, 0.3, 5.0, 2.0)
              : undefined,
          entryAnimation: anim,
          slideAxis: p.slideAxis === "x" || p.slideAxis === "z" ? p.slideAxis : undefined,
          slideSign:
            p.slideSign === 1 || p.slideSign === -1 ? p.slideSign : undefined,
          roughness: p.roughness !== undefined ? safeNum(p.roughness, 0.02, 1, 0.3) : undefined,
          metalness: p.metalness !== undefined ? safeNum(p.metalness, 0, 1, 0.7) : undefined,
          displayText:
            typeof p.displayText === "string" && p.displayText.trim()
              ? p.displayText.trim().slice(0, 12)
              : undefined,
          displaySubtext:
            typeof p.displaySubtext === "string" && p.displaySubtext.trim()
              ? p.displaySubtext.trim().slice(0, 24)
              : undefined,
        };

        if (
          p.spinAfterLock &&
          typeof p.spinAfterLock === "object" &&
          (p.spinAfterLock.axis === "x" ||
            p.spinAfterLock.axis === "y" ||
            p.spinAfterLock.axis === "z")
        ) {
          part.spinAfterLock = {
            axis: p.spinAfterLock.axis,
            speed: safeNum(p.spinAfterLock.speed, -24, 24, 10),
          };
        }

        parts.push(part);
      }
    }

    const label =
      typeof s.label === "string" && s.label.trim()
        ? s.label.trim().slice(0, 32)
        : `Stage ${i + 1}`;

    normalizedStages.push({
      id: typeof s.id === "string" && s.id.trim() ? s.id.trim().slice(0, 24) : `stage_${i + 1}`,
      label,
      shortLabel:
        typeof s.shortLabel === "string" && s.shortLabel.trim()
          ? s.shortLabel.trim().slice(0, 12)
          : label.split(" ")[0].slice(0, 12),
      description:
        typeof s.description === "string" && s.description.trim()
          ? s.description.trim().slice(0, 100)
          : `Assemble ${label.toLowerCase()} components`,
      startSec,
      endSec,
      sparkColor: s.sparkColor ? safeHex(s.sparkColor, "#ffd166") : undefined,
      soundKind:
        s.soundKind === "precision" ||
        s.soundKind === "hydraulic" ||
        s.soundKind === "shell" ||
        s.soundKind === "cyber"
          ? s.soundKind
          : undefined,
      parts,
    });
  }

  // Ensure monotonic 0..12 coverage
  normalizedStages[0].startSec = 0;
  normalizedStages[normalizedStages.length - 1].endSec = 12.0;
  for (let i = 1; i < normalizedStages.length; i++) {
    if (normalizedStages[i].startSec < normalizedStages[i - 1].endSec - 0.1) {
      const split = Number(((i / normalizedStages.length) * 12.0).toFixed(2));
      normalizedStages[i - 1].endSec = split;
      normalizedStages[i].startSec = split;
    }
  }

  const totalParts = normalizedStages.reduce((acc, st) => acc + st.parts.length, 0);
  if (totalParts < 3) return null;

  return {
    environmentType,
    soundTheme,
    turntable: Boolean(raw.turntable),
    hoverAfterAssembly: Boolean(raw.hoverAfterAssembly),
    stages: normalizedStages,
  };
}

function extractJsonObject(text: string): Record<string, any> | null {
  const cleaned = text
    .replace(/```json\s*/gi, "")
    .replace(/```\s*/g, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function registerCgiStudioRoutes(app: Express): void {
  app.post("/api/cgi/scene-director", async (req: Request, res: Response) => {
    const rawPrompt =
      typeof req.body?.prompt === "string" ? req.body.prompt.trim().slice(0, 450) : "";
    if (!rawPrompt) {
      res.status(400).json({ error: "Please enter a scene prompt." });
      return;
    }

    const wantVehicle = isClassicHighwayVehiclePrompt(rawPrompt);
    const fallback = wantVehicle
      ? buildVehicleFallback(rawPrompt)
      : buildUniversalFallback(rawPrompt);

    const systemPrompt = wantVehicle
      ? [
          "You are the 3D CGI Scene Director for Empire OS.",
          "Return ONE raw JSON object with NO markdown, NO code fences, NO extra text.",
          "This prompt is a highway vehicle. Use mode: \"vehicle\".",
          "Allowed vehicleType: \"bus\" | \"sports_car\" | \"cargo_truck\".",
          "Allowed lightingMood: \"golden_hour\" | \"daylight\" | \"neon_rain\" | \"cyber_night\".",
          "Allowed environmentPreset: \"desert_highway\" | \"coastal_highway\" | \"neon_boulevard\" | \"industrial_strip\".",
          "Required keys: mode, title, subtitle, vehicleType, bodyColor, accentColor, chassisColor, interiorColor, windowTint, rimColor, headlightColor, environmentPreset, lightingMood, skyTopHex, skyHorizonHex, fogHex, groundHex, roadHex, stripeHex, assemblySpeed (0.7..1.4), notes.",
          "Use valid 6-digit hex strings (#rrggbb).",
        ].join("\n")
      : [
          "You are the Universal Procedural 3D CGI Scene Director for Empire OS.",
          "Convert ANY subject (smartwatch, smartphone, sneaker, house, villa, robot, drone, camera, furniture, product, etc.) into a stunning multi-part Three.js JSON blueprint.",
          "Return ONE raw JSON object with NO markdown, NO code fences, NO commentary.",
          "Schema:",
          '{',
          '  "mode": "universal",',
          '  "title": "Short 2-4 word title",',
          '  "subtitle": "Short 4-7 word tagline",',
          '  "environmentType": "studioPedestal" | "architecturalPlot" | "cyberGrid",',
          '  "soundTheme": "studio" | "construction" | "cyber",',
          '  "lightingMood": "studio_dramatic" | "golden_hour" | "daylight" | "cyber_night",',
          '  "bodyColor": "#rrggbb", "accentColor": "#rrggbb", "skyTopHex": "#rrggbb", "skyHorizonHex": "#rrggbb", "fogHex": "#rrggbb", "groundHex": "#rrggbb",',
          '  "notes": "One brief sentence",',
          '  "blueprint": {',
          '    "environmentType": "studioPedestal" | "architecturalPlot" | "cyberGrid",',
          '    "soundTheme": "studio" | "construction" | "cyber",',
          '    "turntable": true/false,',
          '    "hoverAfterAssembly": true/false,',
          '    "stages": [ // 4 to 7 sequential stages covering 0.0 to 12.0 seconds, final stage is hero showcase with empty parts []',
          '      {',
          '        "id": "stage_id", "label": "Stage Name", "shortLabel": "Short", "description": "One short line",',
          '        "startSec": 0.0, "endSec": 2.2, "sparkColor": "#rrggbb", "soundKind": "precision" | "hydraulic" | "shell" | "cyber",',
          '        "parts": [ // 2 to 6 well-proportioned parts per stage (12-28 parts total). Place parts RELATIVE to each other carefully with NO wild gaps!',
          '          {',
          '            "id": "part_id",',
          '            "primitive": "box" | "roundedBox" | "cylinder" | "sphere" | "torus" | "cone" | "plane" | "extrudedFrame",',
          '            "dimensions": [w, h, d], // cylinder: [rTop, rBottom, height]; sphere: [r, r, r]; torus: [radius, tube, 24]; extrudedFrame: [outerW, outerH, depth]',
          '            "param": 0.12, // optional corner radius or frame wall thickness',
          '            "position": [x, y, z], // For studioPedestal keep y >= 0.7 so object sits cleanly on pedestal (top y=0.6)! For architecturalPlot keep base at y=0.0!',
          '            "rotation": [rxDeg, ryDeg, rzDeg], // degrees',
          '            "color": "#rrggbb",',
          '            "material": "metallic" | "glass" | "matte" | "emissive" | "rubber" | "wood",',
          '            "opacity": 0.45, // optional for glass',
          '            "emissiveIntensity": 2.2, // optional for emissive',
          '            "displayText": "10:09", // optional ONLY on a plane screen/watch face',
          '            "displaySubtext": "SAT 26", // optional subtitle on screen',
          '            "entryAnimation": "dropFromSky" | "slideFromSides" | "riseFromGround" | "spiralIn" | "zoomSnap",',
          '            "slideAxis": "x" | "z", "slideSign": 1 | -1,',
          '            "spinAfterLock": { "axis": "y", "speed": 14 } // optional for propellers/rotors/wheels',
          '          }',
          '        ]',
          '      }',
          '    ]',
          '  }',
          '}',
          "Guidelines: Make geometry cohesive, recognizable, and properly grounded. For gadgets/watches/shoes/cameras use studioPedestal + studio + turntable:true. For houses/buildings use architecturalPlot + construction + scale ~8-12 units. For drones/robots/sci-fi use cyberGrid + cyber.",
        ].join("\n");

    try {
      const inference = await aiProviderManager.executeInference({
        prompt: `Direct this 3D procedural assembly: "${rawPrompt}"`,
        systemPrompt,
        temperature: 0.35,
        maxTokens: wantVehicle ? 480 : 2800,
      });

      const parsed = extractJsonObject(inference.text || "");
      if (!parsed) {
        res.json({ scene: fallback, providerUsed: inference.providerUsed, fallbackUsed: true });
        return;
      }

      if (wantVehicle || parsed.mode === "vehicle") {
        const scene: NormalizedSceneConfig = {
          id: `ai-veh-${Date.now()}`,
          title:
            typeof parsed.title === "string" && parsed.title.trim()
              ? parsed.title.trim().slice(0, 48)
              : fallback.title,
          subtitle:
            typeof parsed.subtitle === "string" && parsed.subtitle.trim()
              ? parsed.subtitle.trim().slice(0, 72)
              : fallback.subtitle,
          mode: "vehicle",
          vehicleType: safeVehicle(parsed.vehicleType, fallback.vehicleType),
          environmentType: "highway",
          soundTheme: "highway",
          bodyColor: safeHex(parsed.bodyColor, fallback.bodyColor),
          accentColor: safeHex(parsed.accentColor, fallback.accentColor),
          chassisColor: safeHex(parsed.chassisColor, fallback.chassisColor),
          interiorColor: safeHex(parsed.interiorColor, fallback.interiorColor),
          windowTint: safeHex(parsed.windowTint, fallback.windowTint),
          rimColor: safeHex(parsed.rimColor, fallback.rimColor),
          headlightColor: safeHex(parsed.headlightColor, fallback.headlightColor),
          environmentPreset:
            typeof parsed.environmentPreset === "string"
              ? parsed.environmentPreset
              : fallback.environmentPreset,
          lightingMood: safeMood(parsed.lightingMood, fallback.lightingMood),
          skyTopHex: safeHex(parsed.skyTopHex, fallback.skyTopHex),
          skyHorizonHex: safeHex(parsed.skyHorizonHex, fallback.skyHorizonHex),
          fogHex: safeHex(parsed.fogHex, fallback.fogHex),
          groundHex: safeHex(parsed.groundHex, fallback.groundHex),
          roadHex: safeHex(parsed.roadHex, fallback.roadHex),
          stripeHex: safeHex(parsed.stripeHex, fallback.stripeHex),
          assemblySpeed: safeNum(parsed.assemblySpeed, 0.65, 1.45, 1.0),
          notes:
            typeof parsed.notes === "string" && parsed.notes.trim()
              ? parsed.notes.trim().slice(0, 140)
              : fallback.notes,
          prompt: rawPrompt,
          source: "ai",
        };
        res.json({
          scene,
          providerUsed: inference.providerUsed,
          model: inference.model,
          fallbackUsed: false,
        });
        return;
      }

      const normalizedBlueprint = normalizeBlueprint(
        parsed.blueprint || parsed,
        fallback.environmentType,
        fallback.soundTheme
      );
      if (!normalizedBlueprint) {
        res.json({ scene: fallback, providerUsed: inference.providerUsed, fallbackUsed: true });
        return;
      }

      const scene: NormalizedSceneConfig = {
        id: `ai-uni-${Date.now()}`,
        title:
          typeof parsed.title === "string" && parsed.title.trim()
            ? parsed.title.trim().slice(0, 48)
            : fallback.title,
        subtitle:
          typeof parsed.subtitle === "string" && parsed.subtitle.trim()
            ? parsed.subtitle.trim().slice(0, 72)
            : fallback.subtitle,
        mode: "universal",
        vehicleType: "sports_car",
        environmentType: normalizedBlueprint.environmentType,
        soundTheme: normalizedBlueprint.soundTheme,
        bodyColor: safeHex(parsed.bodyColor, fallback.bodyColor),
        accentColor: safeHex(parsed.accentColor, fallback.accentColor),
        chassisColor: safeHex(parsed.chassisColor, fallback.chassisColor),
        interiorColor: safeHex(parsed.interiorColor, fallback.interiorColor),
        windowTint: safeHex(parsed.windowTint, fallback.windowTint),
        rimColor: safeHex(parsed.rimColor, fallback.rimColor),
        headlightColor: safeHex(parsed.headlightColor, fallback.headlightColor),
        environmentPreset: normalizedBlueprint.environmentType,
        lightingMood: safeMood(parsed.lightingMood, fallback.lightingMood),
        skyTopHex: safeHex(parsed.skyTopHex, fallback.skyTopHex),
        skyHorizonHex: safeHex(parsed.skyHorizonHex, fallback.skyHorizonHex),
        fogHex: safeHex(parsed.fogHex, fallback.fogHex),
        groundHex: safeHex(parsed.groundHex, fallback.groundHex),
        roadHex: safeHex(parsed.roadHex, fallback.roadHex),
        stripeHex: safeHex(parsed.stripeHex, fallback.stripeHex),
        assemblySpeed: safeNum(parsed.assemblySpeed, 0.7, 1.35, 1.0),
        notes:
          typeof parsed.notes === "string" && parsed.notes.trim()
            ? parsed.notes.trim().slice(0, 140)
            : fallback.notes,
        prompt: rawPrompt,
        source: "ai",
        blueprint: normalizedBlueprint,
      };

      res.json({
        scene,
        providerUsed: inference.providerUsed,
        model: inference.model,
        fallbackUsed: false,
      });
    } catch {
      res.json({ scene: fallback, providerUsed: "local_fallback", fallbackUsed: true });
    }
  });
}
