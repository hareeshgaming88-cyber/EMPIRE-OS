export type CgiVehicleType = "bus" | "sports_car" | "cargo_truck";

export type CgiSceneMode = "vehicle" | "universal";

export type CgiLightingMood =
  | "golden_hour"
  | "daylight"
  | "neon_rain"
  | "cyber_night"
  | "studio_dramatic";

export type CgiEnvironmentPreset =
  | "desert_highway"
  | "coastal_highway"
  | "neon_boulevard"
  | "industrial_strip"
  | "highway"
  | "studioPedestal"
  | "architecturalPlot"
  | "cyberGrid";

export type CgiEnvironmentType =
  | "highway"
  | "studioPedestal"
  | "architecturalPlot"
  | "cyberGrid";

export type CgiSoundTheme = "highway" | "studio" | "construction" | "cyber";

export type CgiPrimitiveType =
  | "box"
  | "roundedBox"
  | "cylinder"
  | "sphere"
  | "torus"
  | "cone"
  | "plane"
  | "extrudedFrame";

export type CgiMaterialKind =
  | "metallic"
  | "glass"
  | "matte"
  | "emissive"
  | "rubber"
  | "wood";

export type CgiEntryAnimation =
  | "dropFromSky"
  | "slideFromSides"
  | "riseFromGround"
  | "spiralIn"
  | "zoomSnap";

export type CgiSnapKind =
  | "wheel"
  | "interior"
  | "shell"
  | "chassis"
  | "precision"
  | "hydraulic"
  | "cyber";

export interface CgiBlueprintPart {
  id: string;
  name?: string;
  primitive: CgiPrimitiveType;
  /** [width/radiusTop, height/radiusBottom, depth/thickness] depending on primitive */
  dimensions: [number, number, number];
  /** Optional corner radius or hole/tube ratio */
  param?: number;
  position: [number, number, number];
  rotation?: [number, number, number]; // degrees for readability from LLM
  color: string;
  material: CgiMaterialKind;
  opacity?: number;
  emissiveIntensity?: number;
  entryAnimation: CgiEntryAnimation;
  /** Optional slide direction sign (-1 or 1) for slideFromSides */
  slideAxis?: "x" | "z";
  slideSign?: number;
  /** Optional continuous subtle spin after lock (e.g., drone rotors) */
  spinAfterLock?: { axis: "x" | "y" | "z"; speed: number };
  /** Optional metalness / roughness overrides */
  roughness?: number;
  metalness?: number;
  /** Optional label texture text drawn on plane/box face (e.g. watch OLED clock) */
  displayText?: string;
  displaySubtext?: string;
}

export interface CgiBlueprintStage {
  id: string;
  label: string;
  shortLabel: string;
  description: string;
  startSec: number;
  endSec: number;
  sparkColor?: string;
  soundKind?: "precision" | "hydraulic" | "shell" | "cyber";
  parts: CgiBlueprintPart[];
}

export interface CgiUniversalBlueprint {
  environmentType: CgiEnvironmentType;
  soundTheme: CgiSoundTheme;
  /** Slowly rotate the showcase pedestal or vehicle turntable when true */
  turntable?: boolean;
  /** Optional gentle hover oscillation once assembled (e.g. drones) */
  hoverAfterAssembly?: boolean;
  /** Grounded offset adjustment if needed */
  baseYOffset?: number;
  /** Sequential stages covering 0.0s .. 12.0s (typically 4 to 8 stages) */
  stages: CgiBlueprintStage[];
}

export type CgiCameraPreset =
  | "hero_3q"
  | "low_wheel"
  | "top_blueprint"
  | "front_dynamic";

export type CgiAspectRatio = "16:9" | "9:16";

export type CgiStageId = string;

export interface CgiAssemblyStage {
  id: CgiStageId;
  label: string;
  shortLabel: string;
  startSec: number;
  endSec: number;
  description: string;
}

export interface CgiSceneConfig {
  id: string;
  title: string;
  subtitle: string;
  mode?: CgiSceneMode;
  vehicleType: CgiVehicleType;
  environmentType?: CgiEnvironmentType;
  soundTheme?: CgiSoundTheme;
  bodyColor: string;
  accentColor: string;
  chassisColor: string;
  interiorColor: string;
  windowTint: string;
  rimColor: string;
  headlightColor: string;
  environmentPreset: CgiEnvironmentPreset;
  lightingMood: CgiLightingMood;
  skyTopHex: string;
  skyHorizonHex: string;
  fogHex: string;
  groundHex: string;
  roadHex: string;
  stripeHex: string;
  assemblySpeed: number;
  notes?: string;
  prompt?: string;
  source?: "preset" | "ai" | "fallback";
  blueprint?: CgiUniversalBlueprint;
}

export const CGI_TIMELINE_DURATION = 12.0;

export const CGI_ASSEMBLY_STAGES: CgiAssemblyStage[] = [
  {
    id: "chassis",
    label: "Chassis Frame",
    shortLabel: "Chassis",
    startSec: 0.0,
    endSec: 2.0,
    description: "Bare steel ladder chassis rolls forward on highway",
  },
  {
    id: "wheels",
    label: "Wheel Drop",
    shortLabel: "Wheels",
    startSec: 2.0,
    endSec: 4.2,
    description: "Heavy-duty tires & chrome rims snap onto axles with sparks",
  },
  {
    id: "interior",
    label: "Interior Lock",
    shortLabel: "Interior",
    startSec: 4.2,
    endSec: 6.8,
    description: "Ergonomic cabin seating and console descend onto frame",
  },
  {
    id: "body_shell",
    label: "Body Shell",
    shortLabel: "Shell",
    startSec: 6.8,
    endSec: 9.5,
    description: "Aerodynamic metallic shell & tinted glass enclose frame",
  },
  {
    id: "full_speed",
    label: "Full Speed",
    shortLabel: "Cruise",
    startSec: 9.5,
    endSec: 12.0,
    description: "Completed vehicle accelerates down the open highway",
  },
];

export const CGI_CAMERA_PRESETS: Array<{
  id: CgiCameraPreset;
  label: string;
  shortLabel: string;
}> = [
  { id: "hero_3q", label: "3/4 Hero Tracking", shortLabel: "3/4 Hero" },
  { id: "low_wheel", label: "Low Detail Angle", shortLabel: "Low Detail" },
  { id: "top_blueprint", label: "Top-Down Blueprint", shortLabel: "Blueprint" },
  { id: "front_dynamic", label: "Front Dynamic", shortLabel: "Front" },
];

export const BUS_HIGHWAY_PRESET: CgiSceneConfig = {
  id: "preset-modern-bus",
  title: "Modern Bus (Highway)",
  subtitle: "Golden-hour desert expressway assembly",
  mode: "vehicle",
  vehicleType: "bus",
  environmentType: "highway",
  soundTheme: "highway",
  bodyColor: "#0e3a5c",
  accentColor: "#00f0ff",
  chassisColor: "#26303c",
  interiorColor: "#1f2b3a",
  windowTint: "#0b1a28",
  rimColor: "#d9e3ee",
  headlightColor: "#e6faff",
  environmentPreset: "desert_highway",
  lightingMood: "golden_hour",
  skyTopHex: "#204e85",
  skyHorizonHex: "#f3c18c",
  fogHex: "#e6b888",
  groundHex: "#9e774e",
  roadHex: "#23262b",
  stripeHex: "#f5be49",
  assemblySpeed: 1.0,
  notes: "Signature 12-second modern coach assembly on a sunlit desert highway.",
  source: "preset",
};

export const SPORTS_CAR_PRESET: CgiSceneConfig = {
  id: "preset-cyber-sports-car",
  title: "Cyber Sports Car",
  subtitle: "Neon-lit twilight boulevard assembly",
  mode: "vehicle",
  vehicleType: "sports_car",
  environmentType: "highway",
  soundTheme: "highway",
  bodyColor: "#c81d3a",
  accentColor: "#00f0ff",
  chassisColor: "#1e242c",
  interiorColor: "#161920",
  windowTint: "#09111c",
  rimColor: "#eef3f8",
  headlightColor: "#c2f7ff",
  environmentPreset: "neon_boulevard",
  lightingMood: "neon_rain",
  skyTopHex: "#070b18",
  skyHorizonHex: "#1c2d52",
  fogHex: "#162442",
  groundHex: "#111622",
  roadHex: "#151921",
  stripeHex: "#00f0ff",
  assemblySpeed: 1.0,
  notes: "Low-slung wedge coupe assembling with electric cyan accents and wet asphalt reflections.",
  source: "preset",
};

export const CARGO_TRUCK_PRESET: CgiSceneConfig = {
  id: "preset-heavy-cargo-truck",
  title: "Heavy Cargo Truck",
  subtitle: "Crisp daylight industrial expressway assembly",
  mode: "vehicle",
  vehicleType: "cargo_truck",
  environmentType: "highway",
  soundTheme: "highway",
  bodyColor: "#d97706",
  accentColor: "#fde68a",
  chassisColor: "#252b33",
  interiorColor: "#2a2e35",
  windowTint: "#0f1c29",
  rimColor: "#cbd5e1",
  headlightColor: "#fff8e1",
  environmentPreset: "industrial_strip",
  lightingMood: "daylight",
  skyTopHex: "#3174b8",
  skyHorizonHex: "#d6e4f0",
  fogHex: "#cbd9e6",
  groundHex: "#7b8075",
  roadHex: "#262a2f",
  stripeHex: "#f59e0b",
  assemblySpeed: 1.0,
  notes: "Heavy 6-wheel hauler with reinforced container shell and diesel highway cruise.",
  source: "preset",
};

export const LUXURY_SMARTWATCH_PRESET: CgiSceneConfig = {
  id: "preset-luxury-smartwatch",
  title: "Luxury Smartwatch",
  subtitle: "Titanium precision horology showcase",
  mode: "universal",
  vehicleType: "sports_car",
  environmentType: "studioPedestal",
  soundTheme: "studio",
  bodyColor: "#cbd5e1",
  accentColor: "#38bdf8",
  chassisColor: "#1e293b",
  interiorColor: "#0f172a",
  windowTint: "#020617",
  rimColor: "#f8fafc",
  headlightColor: "#38bdf8",
  environmentPreset: "studioPedestal",
  lightingMood: "studio_dramatic",
  skyTopHex: "#05070e",
  skyHorizonHex: "#151d30",
  fogHex: "#0d1322",
  groundHex: "#0b101b",
  roadHex: "#141a28",
  stripeHex: "#38bdf8",
  assemblySpeed: 1.0,
  notes: "Multi-stage studio assembly of a titanium smartwatch with OLED dial and fluoroelastomer straps.",
  source: "preset",
  blueprint: {
    environmentType: "studioPedestal",
    soundTheme: "studio",
    turntable: true,
    hoverAfterAssembly: false,
    stages: [
      {
        id: "core_pcb",
        label: "Processor & Battery",
        shortLabel: "Core PCB",
        description: "Dual-core SiP chip, copper coil, and high-density lithium cell align on pedestal",
        startSec: 0.0,
        endSec: 2.0,
        sparkColor: "#38bdf8",
        soundKind: "precision",
        parts: [
          {
            id: "battery_cell",
            primitive: "roundedBox",
            dimensions: [1.45, 0.18, 1.7],
            param: 0.12,
            position: [0, 1.55, 0],
            color: "#1e293b",
            material: "matte",
            entryAnimation: "riseFromGround",
          },
          {
            id: "pcb_board",
            primitive: "roundedBox",
            dimensions: [1.28, 0.08, 1.52],
            param: 0.1,
            position: [0, 1.7, 0],
            color: "#065f46",
            material: "matte",
            entryAnimation: "dropFromSky",
          },
          {
            id: "sip_chip",
            primitive: "box",
            dimensions: [0.58, 0.09, 0.58],
            position: [0, 1.79, -0.15],
            color: "#e2e8f0",
            material: "metallic",
            entryAnimation: "zoomSnap",
          },
          {
            id: "wireless_coil",
            primitive: "torus",
            dimensions: [0.46, 0.045, 16],
            position: [0, 1.44, 0],
            rotation: [90, 0, 0],
            color: "#d97706",
            material: "metallic",
            entryAnimation: "spiralIn",
          },
        ],
      },
      {
        id: "titanium_case",
        label: "Titanium Case",
        shortLabel: "Case",
        description: "CNC-milled Grade-5 titanium body frame and sensor back lock around core",
        startSec: 2.0,
        endSec: 4.1,
        sparkColor: "#fbbf24",
        soundKind: "precision",
        parts: [
          {
            id: "sensor_back",
            primitive: "cylinder",
            dimensions: [0.72, 0.78, 0.14],
            position: [0, 1.38, 0],
            color: "#0f172a",
            material: "glass",
            entryAnimation: "riseFromGround",
          },
          {
            id: "sensor_ring",
            primitive: "torus",
            dimensions: [0.42, 0.03, 18],
            position: [0, 1.32, 0],
            rotation: [90, 0, 0],
            color: "#10b981",
            material: "emissive",
            emissiveIntensity: 2.2,
            entryAnimation: "zoomSnap",
          },
          {
            id: "case_frame",
            primitive: "extrudedFrame",
            dimensions: [1.95, 2.28, 0.52],
            param: 0.24,
            position: [0, 1.72, 0],
            rotation: [90, 0, 0],
            color: "#cbd5e1",
            material: "metallic",
            metalness: 0.96,
            roughness: 0.18,
            entryAnimation: "dropFromSky",
          },
        ],
      },
      {
        id: "crown_controls",
        label: "Crown & Buttons",
        shortLabel: "Crown",
        description: "Tactile knurled digital crown and anodized action button slide into chassis",
        startSec: 4.1,
        endSec: 5.9,
        sparkColor: "#f59e0b",
        soundKind: "precision",
        parts: [
          {
            id: "digital_crown",
            primitive: "cylinder",
            dimensions: [0.22, 0.22, 0.28],
            position: [1.1, 1.72, -0.45],
            rotation: [0, 0, 90],
            color: "#d97706",
            material: "metallic",
            entryAnimation: "slideFromSides",
            slideAxis: "x",
            slideSign: 1,
          },
          {
            id: "side_button",
            primitive: "roundedBox",
            dimensions: [0.16, 0.2, 0.56],
            param: 0.05,
            position: [1.04, 1.72, 0.36],
            color: "#94a3b8",
            material: "metallic",
            entryAnimation: "slideFromSides",
            slideAxis: "x",
            slideSign: 1,
          },
          {
            id: "action_button",
            primitive: "roundedBox",
            dimensions: [0.16, 0.2, 0.48],
            param: 0.05,
            position: [-1.04, 1.72, -0.05],
            color: "#f97316",
            material: "metallic",
            entryAnimation: "slideFromSides",
            slideAxis: "x",
            slideSign: -1,
          },
        ],
      },
      {
        id: "oled_display",
        label: "OLED Display & Glass",
        shortLabel: "Display",
        description: "Luminous LTPO OLED watch face and sapphire crystal shield descend into bezel",
        startSec: 5.9,
        endSec: 7.9,
        sparkColor: "#00f0ff",
        soundKind: "shell",
        parts: [
          {
            id: "oled_panel",
            primitive: "plane",
            dimensions: [1.5, 1.82, 0.04],
            position: [0, 1.94, 0],
            rotation: [-90, 0, 0],
            color: "#020617",
            material: "emissive",
            emissiveIntensity: 1.4,
            displayText: "10:09",
            displaySubtext: "SAT 26 · 72 BPM",
            entryAnimation: "dropFromSky",
          },
          {
            id: "sapphire_crystal",
            primitive: "roundedBox",
            dimensions: [1.62, 0.08, 1.94],
            param: 0.06,
            position: [0, 2.02, 0],
            color: "#bae6fd",
            material: "glass",
            opacity: 0.34,
            entryAnimation: "dropFromSky",
          },
          {
            id: "bezel_glow",
            primitive: "extrudedFrame",
            dimensions: [1.82, 2.14, 0.05],
            param: 0.09,
            position: [0, 2.0, 0],
            rotation: [90, 0, 0],
            color: "#38bdf8",
            material: "emissive",
            emissiveIntensity: 1.6,
            entryAnimation: "zoomSnap",
          },
        ],
      },
      {
        id: "watch_straps",
        label: "Straps & Clasp",
        shortLabel: "Straps",
        description: "Ribbed fluoroelastomer straps and brushed buckle snap onto top and bottom lugs",
        startSec: 7.9,
        endSec: 10.1,
        sparkColor: "#38bdf8",
        soundKind: "precision",
        parts: [
          {
            id: "strap_top_1",
            primitive: "roundedBox",
            dimensions: [1.26, 0.2, 1.2],
            param: 0.08,
            position: [0, 1.62, -1.68],
            rotation: [12, 0, 0],
            color: "#111827",
            material: "rubber",
            entryAnimation: "slideFromSides",
            slideAxis: "z",
            slideSign: -1,
          },
          {
            id: "strap_top_2",
            primitive: "roundedBox",
            dimensions: [1.24, 0.18, 1.1],
            param: 0.08,
            position: [0, 1.24, -2.65],
            rotation: [26, 0, 0],
            color: "#1f2937",
            material: "rubber",
            entryAnimation: "slideFromSides",
            slideAxis: "z",
            slideSign: -1,
          },
          {
            id: "strap_bot_1",
            primitive: "roundedBox",
            dimensions: [1.26, 0.2, 1.2],
            param: 0.08,
            position: [0, 1.62, 1.68],
            rotation: [-12, 0, 0],
            color: "#111827",
            material: "rubber",
            entryAnimation: "slideFromSides",
            slideAxis: "z",
            slideSign: 1,
          },
          {
            id: "strap_bot_2",
            primitive: "roundedBox",
            dimensions: [1.24, 0.18, 1.1],
            param: 0.08,
            position: [0, 1.24, 2.65],
            rotation: [-26, 0, 0],
            color: "#1f2937",
            material: "rubber",
            entryAnimation: "slideFromSides",
            slideAxis: "z",
            slideSign: 1,
          },
          {
            id: "clasp_buckle",
            primitive: "roundedBox",
            dimensions: [1.34, 0.1, 0.26],
            param: 0.04,
            position: [0, 1.5, -2.18],
            rotation: [18, 0, 0],
            color: "#e2e8f0",
            material: "metallic",
            entryAnimation: "zoomSnap",
          },
        ],
      },
      {
        id: "showcase",
        label: "Hero Showcase",
        shortLabel: "Showcase",
        description: "Completed luxury smartwatch orbits smoothly under dramatic studio rim lighting",
        startSec: 10.1,
        endSec: 12.0,
        parts: [],
      },
    ],
  },
};

export const MODERN_VILLA_PRESET: CgiSceneConfig = {
  id: "preset-modern-glass-villa",
  title: "Modern Glass Villa",
  subtitle: "Cantilevered daylight architectural build",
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
  notes: "Two-story cantilevered villa assembling from concrete plinth to warm glowing glass residence.",
  source: "preset",
  blueprint: {
    environmentType: "architecturalPlot",
    soundTheme: "construction",
    turntable: false,
    hoverAfterAssembly: false,
    stages: [
      {
        id: "foundation",
        label: "Concrete Foundation",
        shortLabel: "Plinth",
        description: "Reinforced concrete slab and reflecting infinity pool deck rise from plot",
        startSec: 0.0,
        endSec: 2.0,
        sparkColor: "#f59e0b",
        soundKind: "hydraulic",
        parts: [
          {
            id: "main_slab",
            primitive: "box",
            dimensions: [11.2, 0.45, 7.6],
            position: [0, 0.22, -0.4],
            color: "#64748b",
            material: "matte",
            entryAnimation: "riseFromGround",
          },
          {
            id: "terrace_wood",
            primitive: "box",
            dimensions: [11.6, 0.16, 3.0],
            position: [0, 0.08, 4.4],
            color: "#8b5a2b",
            material: "wood",
            entryAnimation: "riseFromGround",
          },
          {
            id: "pool_water",
            primitive: "plane",
            dimensions: [6.4, 2.2, 0.05],
            position: [1.8, 0.17, 4.55],
            rotation: [-90, 0, 0],
            color: "#0ea5e9",
            material: "glass",
            opacity: 0.72,
            entryAnimation: "zoomSnap",
          },
        ],
      },
      {
        id: "steel_pillars",
        label: "Steel Pillars",
        shortLabel: "Pillars",
        description: "Structural dark-steel columns and cantilevered upper frame drop into anchors",
        startSec: 2.0,
        endSec: 4.0,
        sparkColor: "#fbbf24",
        soundKind: "hydraulic",
        parts: [
          { id: "col_1", primitive: "box", dimensions: [0.34, 3.2, 0.34], position: [-4.9, 2.04, 2.9], color: "#1e293b", material: "metallic", entryAnimation: "dropFromSky" },
          { id: "col_2", primitive: "box", dimensions: [0.34, 3.2, 0.34], position: [0.0, 2.04, 2.9], color: "#1e293b", material: "metallic", entryAnimation: "dropFromSky" },
          { id: "col_3", primitive: "box", dimensions: [0.34, 3.2, 0.34], position: [4.9, 2.04, 2.9], color: "#1e293b", material: "metallic", entryAnimation: "dropFromSky" },
          { id: "col_4", primitive: "box", dimensions: [0.34, 3.2, 0.34], position: [-4.9, 2.04, -3.5], color: "#1e293b", material: "metallic", entryAnimation: "dropFromSky" },
          { id: "col_5", primitive: "box", dimensions: [0.34, 3.2, 0.34], position: [4.9, 2.04, -3.5], color: "#1e293b", material: "metallic", entryAnimation: "dropFromSky" },
        ],
      },
      {
        id: "core_walls",
        label: "Timber & Stone Core",
        shortLabel: "Core Walls",
        description: "Insulated concrete rear wall and warm teak accent louvers slide together",
        startSec: 4.0,
        endSec: 6.0,
        sparkColor: "#f59e0b",
        soundKind: "hydraulic",
        parts: [
          { id: "rear_wall", primitive: "box", dimensions: [10.4, 3.1, 0.36], position: [0, 2.0, -3.6], color: "#cbd5e1", material: "matte", entryAnimation: "slideFromSides", slideAxis: "z", slideSign: -1 },
          { id: "left_wall", primitive: "box", dimensions: [0.36, 3.1, 6.8], position: [-5.0, 2.0, -0.3], color: "#94a3b8", material: "matte", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: -1 },
          { id: "wood_core", primitive: "box", dimensions: [2.8, 3.0, 5.2], position: [-2.4, 1.96, -0.7], color: "#9a6332", material: "wood", entryAnimation: "riseFromGround" },
          { id: "mid_slab", primitive: "box", dimensions: [12.4, 0.48, 8.6], position: [0.4, 3.82, 0.0], color: "#f1f5f9", material: "matte", entryAnimation: "dropFromSky" },
        ],
      },
      {
        id: "glass_walls",
        label: "Glass Curtain Walls",
        shortLabel: "Glass",
        description: "Double-height low-E architectural glazing panels enclose living areas",
        startSec: 6.0,
        endSec: 7.9,
        sparkColor: "#38bdf8",
        soundKind: "precision",
        parts: [
          { id: "glass_front_gf", primitive: "box", dimensions: [9.4, 2.95, 0.14], position: [0.1, 1.94, 2.85], color: "#7dd3fc", material: "glass", opacity: 0.42, entryAnimation: "slideFromSides", slideAxis: "x", slideSign: 1 },
          { id: "glass_right_gf", primitive: "box", dimensions: [0.14, 2.95, 6.2], position: [4.85, 1.94, -0.35], color: "#7dd3fc", material: "glass", opacity: 0.42, entryAnimation: "slideFromSides", slideAxis: "x", slideSign: 1 },
          { id: "upper_box", primitive: "box", dimensions: [6.4, 2.65, 5.6], position: [-1.4, 5.38, -0.8], color: "#e2e8f0", material: "matte", entryAnimation: "dropFromSky" },
          { id: "glass_upper", primitive: "box", dimensions: [5.4, 2.25, 0.14], position: [-1.3, 5.36, 2.02], color: "#bae6fd", material: "glass", opacity: 0.46, entryAnimation: "zoomSnap" },
          { id: "wood_soffit", primitive: "box", dimensions: [4.4, 2.65, 0.25], position: [3.6, 5.38, -1.9], color: "#a16236", material: "wood", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: 1 },
        ],
      },
      {
        id: "roof_lighting",
        label: "Roof & Warm Lights",
        shortLabel: "Roof + Glow",
        description: "Floating roof fascia and warm architectural LED strips power on at golden hour",
        startSec: 7.9,
        endSec: 10.0,
        sparkColor: "#fde047",
        soundKind: "shell",
        parts: [
          { id: "upper_roof", primitive: "box", dimensions: [11.4, 0.42, 7.2], position: [0.2, 6.92, -0.5], color: "#1e293b", material: "metallic", entryAnimation: "dropFromSky" },
          { id: "glow_strip_1", primitive: "box", dimensions: [11.8, 0.12, 0.2], position: [0.4, 3.6, 4.25], color: "#fcd34d", material: "emissive", emissiveIntensity: 2.8, entryAnimation: "zoomSnap" },
          { id: "glow_strip_2", primitive: "box", dimensions: [10.8, 0.12, 0.2], position: [0.2, 6.72, 3.05], color: "#fde68a", material: "emissive", emissiveIntensity: 2.6, entryAnimation: "zoomSnap" },
          { id: "interior_glow", primitive: "box", dimensions: [4.2, 1.4, 0.3], position: [1.8, 1.8, 0.6], color: "#fbbf24", material: "emissive", emissiveIntensity: 2.1, entryAnimation: "zoomSnap" },
          { id: "balcony_rail", primitive: "box", dimensions: [4.8, 0.9, 0.08], position: [3.8, 4.52, 2.9], color: "#93c5fd", material: "glass", opacity: 0.36, entryAnimation: "riseFromGround" },
        ],
      },
      {
        id: "architectural_reveal",
        label: "Architectural Reveal",
        shortLabel: "Reveal",
        description: "Completed glass villa bathed in golden-hour light with reflecting pool",
        startSec: 10.0,
        endSec: 12.0,
        parts: [],
      },
    ],
  },
};

export const SCIFI_DRONE_PRESET: CgiSceneConfig = {
  id: "preset-scifi-drone",
  title: "Sci-Fi Drone",
  subtitle: "Cyber grid quad-rotor tactical assembly",
  mode: "universal",
  vehicleType: "sports_car",
  environmentType: "cyberGrid",
  soundTheme: "cyber",
  bodyColor: "#1e293b",
  accentColor: "#00f0ff",
  chassisColor: "#0f172a",
  interiorColor: "#111827",
  windowTint: "#06b6d4",
  rimColor: "#94a3b8",
  headlightColor: "#00f0ff",
  environmentPreset: "cyberGrid",
  lightingMood: "cyber_night",
  skyTopHex: "#030712",
  skyHorizonHex: "#112244",
  fogHex: "#0a162e",
  groundHex: "#060b16",
  roadHex: "#0b1220",
  stripeHex: "#00f0ff",
  assemblySpeed: 1.0,
  notes: "Tactical carbon quad-rotor assembling mid-air over a luminous cyber grid with spinning blades.",
  source: "preset",
  blueprint: {
    environmentType: "cyberGrid",
    soundTheme: "cyber",
    turntable: false,
    hoverAfterAssembly: true,
    stages: [
      {
        id: "flight_core",
        label: "Avionics Core",
        shortLabel: "Core",
        description: "Carbon flight chassis and quantum battery core materialize above cyber grid",
        startSec: 0.0,
        endSec: 2.0,
        sparkColor: "#00f0ff",
        soundKind: "cyber",
        parts: [
          { id: "core_body", primitive: "roundedBox", dimensions: [1.6, 0.56, 2.2], param: 0.14, position: [0, 2.2, 0], color: "#1e293b", material: "metallic", entryAnimation: "riseFromGround" },
          { id: "battery_pack", primitive: "roundedBox", dimensions: [1.1, 0.34, 1.3], param: 0.08, position: [0, 2.52, -0.15], color: "#0f172a", material: "rubber", entryAnimation: "dropFromSky" },
          { id: "core_led", primitive: "torus", dimensions: [0.34, 0.05, 16], position: [0, 2.71, -0.15], rotation: [90, 0, 0], color: "#00f0ff", material: "emissive", emissiveIntensity: 3.2, entryAnimation: "zoomSnap" },
        ],
      },
      {
        id: "rotor_arms",
        label: "Carbon Rotor Arms",
        shortLabel: "Arms",
        description: "Four swept tubular carbon arms slide out and lock onto chassis sockets",
        startSec: 2.0,
        endSec: 4.1,
        sparkColor: "#38bdf8",
        soundKind: "precision",
        parts: [
          { id: "arm_fl", primitive: "box", dimensions: [2.2, 0.16, 0.22], position: [-1.35, 2.2, 1.15], rotation: [0, 38, 0], color: "#334155", material: "metallic", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: -1 },
          { id: "arm_fr", primitive: "box", dimensions: [2.2, 0.16, 0.22], position: [1.35, 2.2, 1.15], rotation: [0, -38, 0], color: "#334155", material: "metallic", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: 1 },
          { id: "arm_rl", primitive: "box", dimensions: [2.2, 0.16, 0.22], position: [-1.35, 2.2, -1.15], rotation: [0, -38, 0], color: "#334155", material: "metallic", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: -1 },
          { id: "arm_rr", primitive: "box", dimensions: [2.2, 0.16, 0.22], position: [1.35, 2.2, -1.15], rotation: [0, 38, 0], color: "#334155", material: "metallic", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: 1 },
        ],
      },
      {
        id: "rotors",
        label: "Brushless Rotors",
        shortLabel: "Rotors",
        description: "Ducted rotor rings, electric hubs, and counter-rotating carbon blades snap in",
        startSec: 4.1,
        endSec: 6.4,
        sparkColor: "#00f0ff",
        soundKind: "cyber",
        parts: [
          { id: "hub_fl", primitive: "cylinder", dimensions: [0.24, 0.28, 0.34], position: [-2.12, 2.34, 1.78], color: "#94a3b8", material: "metallic", entryAnimation: "dropFromSky" },
          { id: "hub_fr", primitive: "cylinder", dimensions: [0.24, 0.28, 0.34], position: [2.12, 2.34, 1.78], color: "#94a3b8", material: "metallic", entryAnimation: "dropFromSky" },
          { id: "hub_rl", primitive: "cylinder", dimensions: [0.24, 0.28, 0.34], position: [-2.12, 2.34, -1.78], color: "#94a3b8", material: "metallic", entryAnimation: "dropFromSky" },
          { id: "hub_rr", primitive: "cylinder", dimensions: [0.24, 0.28, 0.34], position: [2.12, 2.34, -1.78], color: "#94a3b8", material: "metallic", entryAnimation: "dropFromSky" },
          { id: "ring_fl", primitive: "torus", dimensions: [0.76, 0.05, 20], position: [-2.12, 2.48, 1.78], rotation: [90, 0, 0], color: "#00f0ff", material: "emissive", emissiveIntensity: 2.1, entryAnimation: "spiralIn" },
          { id: "ring_fr", primitive: "torus", dimensions: [0.76, 0.05, 20], position: [2.12, 2.48, 1.78], rotation: [90, 0, 0], color: "#00f0ff", material: "emissive", emissiveIntensity: 2.1, entryAnimation: "spiralIn" },
          { id: "ring_rl", primitive: "torus", dimensions: [0.76, 0.05, 20], position: [-2.12, 2.48, -1.78], rotation: [90, 0, 0], color: "#f43f5e", material: "emissive", emissiveIntensity: 2.1, entryAnimation: "spiralIn" },
          { id: "ring_rr", primitive: "torus", dimensions: [0.76, 0.05, 20], position: [2.12, 2.48, -1.78], rotation: [90, 0, 0], color: "#f43f5e", material: "emissive", emissiveIntensity: 2.1, entryAnimation: "spiralIn" },
          { id: "blade_fl", primitive: "box", dimensions: [1.34, 0.04, 0.14], position: [-2.12, 2.52, 1.78], color: "#cbd5e1", material: "metallic", entryAnimation: "zoomSnap", spinAfterLock: { axis: "y", speed: 18 } },
          { id: "blade_fr", primitive: "box", dimensions: [1.34, 0.04, 0.14], position: [2.12, 2.52, 1.78], color: "#cbd5e1", material: "metallic", entryAnimation: "zoomSnap", spinAfterLock: { axis: "y", speed: -18 } },
          { id: "blade_rl", primitive: "box", dimensions: [1.34, 0.04, 0.14], position: [-2.12, 2.52, -1.78], color: "#cbd5e1", material: "metallic", entryAnimation: "zoomSnap", spinAfterLock: { axis: "y", speed: -18 } },
          { id: "blade_rr", primitive: "box", dimensions: [1.34, 0.04, 0.14], position: [2.12, 2.52, -1.78], color: "#cbd5e1", material: "metallic", entryAnimation: "zoomSnap", spinAfterLock: { axis: "y", speed: 18 } },
        ],
      },
      {
        id: "optics_gimbal",
        label: "Optical Gimbal",
        shortLabel: "Optics",
        description: "3-axis stabilized cinema sensor sphere and landing skids lock underneath",
        startSec: 6.4,
        endSec: 8.2,
        sparkColor: "#38bdf8",
        soundKind: "precision",
        parts: [
          { id: "gimbal_sphere", primitive: "sphere", dimensions: [0.38, 0.38, 0.38], position: [0, 1.72, 0.96], color: "#0f172a", material: "metallic", entryAnimation: "riseFromGround" },
          { id: "camera_lens", primitive: "cylinder", dimensions: [0.16, 0.16, 0.22], position: [0, 1.72, 1.28], rotation: [90, 0, 0], color: "#00f0ff", material: "glass", opacity: 0.78, entryAnimation: "zoomSnap" },
          { id: "skid_l", primitive: "box", dimensions: [0.12, 0.1, 2.2], position: [-0.88, 1.38, 0], color: "#475569", material: "metallic", entryAnimation: "riseFromGround" },
          { id: "skid_r", primitive: "box", dimensions: [0.12, 0.1, 2.2], position: [0.88, 1.38, 0], color: "#475569", material: "metallic", entryAnimation: "riseFromGround" },
          { id: "strut_l", primitive: "box", dimensions: [0.1, 0.68, 0.12], position: [-0.8, 1.74, 0], rotation: [0, 0, -14], color: "#334155", material: "metallic", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: -1 },
          { id: "strut_r", primitive: "box", dimensions: [0.1, 0.68, 0.12], position: [0.8, 1.74, 0], rotation: [0, 0, 14], color: "#334155", material: "metallic", entryAnimation: "slideFromSides", slideAxis: "x", slideSign: 1 },
        ],
      },
      {
        id: "aero_canopy",
        label: "Aero Canopy & Sensors",
        shortLabel: "Canopy",
        description: "Stealth outer canopy shell and LiDAR beacon descend to complete aircraft",
        startSec: 8.2,
        endSec: 9.8,
        sparkColor: "#00f0ff",
        soundKind: "shell",
        parts: [
          { id: "top_shell", primitive: "roundedBox", dimensions: [1.76, 0.24, 2.48], param: 0.1, position: [0, 2.66, 0.08], color: "#0f172a", material: "metallic", entryAnimation: "dropFromSky" },
          { id: "front_visor", primitive: "box", dimensions: [1.24, 0.18, 0.12], position: [0, 2.38, 1.24], color: "#00f0ff", material: "emissive", emissiveIntensity: 3.4, entryAnimation: "zoomSnap" },
        ],
      },
      {
        id: "hover_online",
        label: "Flight Online",
        shortLabel: "Hover",
        description: "All four brushless rotors spin at flight RPM in stabilized cyber-grid hover",
        startSec: 9.8,
        endSec: 12.0,
        parts: [],
      },
    ],
  },
};

export const CGI_BUILT_IN_PRESETS: CgiSceneConfig[] = [
  BUS_HIGHWAY_PRESET,
  SPORTS_CAR_PRESET,
  CARGO_TRUCK_PRESET,
  LUXURY_SMARTWATCH_PRESET,
  MODERN_VILLA_PRESET,
  SCIFI_DRONE_PRESET,
];

export function getStagesForConfig(config?: CgiSceneConfig | null): CgiAssemblyStage[] {
  if (config?.blueprint?.stages && config.blueprint.stages.length > 0) {
    return config.blueprint.stages.map((s) => ({
      id: s.id,
      label: s.label,
      shortLabel: s.shortLabel || s.label.split(" ")[0],
      startSec: s.startSec,
      endSec: s.endSec,
      description: s.description,
    }));
  }
  return CGI_ASSEMBLY_STAGES;
}

export function getStageForTime(
  timeSec: number,
  stages: CgiAssemblyStage[] = CGI_ASSEMBLY_STAGES
): CgiAssemblyStage {
  const list = stages.length > 0 ? stages : CGI_ASSEMBLY_STAGES;
  const clamped = Math.max(0, Math.min(CGI_TIMELINE_DURATION, timeSec));
  for (const stage of list) {
    if (clamped >= stage.startSec && clamped < stage.endSec) {
      return stage;
    }
  }
  return list[list.length - 1];
}

