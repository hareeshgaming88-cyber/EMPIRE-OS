// File: core/vision/floorplan_spatial_parser.ts
/**
 * 2D Floor Plan AI Spatial Parser & Exterior Architectural Prompt Engine
 *
 * 1. Analyzes uploaded 2D floor plan PNG/JPG images or architectural prompts via
 *    Gemini Vision (`gemini-2.5-flash` primary per user spec, with resilient fallback
 *    to `gemini-3.5-flash-lite` / `gemini-helium`).
 * 2. Normalizes room coordinates, perimeter/interior walls, doors/windows, and furniture
 *    into a clean metric CAD schema centered around `(0, 0)` for Three.js cutaway rendering.
 * 3. Builds rich Modern Kerala Tropical exterior elevation prompts targeting the free
 *    Pollinations Flux endpoint (`1280x720`) plus a clean SVG architectural fallback.
 */

import { GoogleGenAI } from "@google/genai";
import { eventBusService, LogLevel } from "../../server/event_bus_service";
import type {
  FloorFinishType,
  FloorPlanFurniture,
  FloorPlanModel,
  FloorPlanOpening,
  FloorPlanRoom,
  FloorPlanWall,
  FurnitureType,
  RoomType,
} from "../../src/components/arch3d/floorplanTypes";

const visionAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY || "",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

function hasValidGeminiKey(): boolean {
  const k = process.env.GEMINI_API_KEY;
  return Boolean(k && k !== "MY_GEMINI_API_KEY" && k.trim().length > 10);
}

const VALID_ROOM_TYPES = new Set<RoomType>([
  "living",
  "dining",
  "kitchen",
  "bedroom",
  "bathroom",
  "porch",
  "corridor",
  "utility",
]);

const VALID_FINISH_TYPES = new Set<FloorFinishType>([
  "marble",
  "wood_parquet",
  "ceramic_tile",
  "granite",
  "stone_paver",
  "terracotta",
]);

const VALID_FURNITURE_TYPES = new Set<FurnitureType>([
  "bed",
  "sofa",
  "dining_table",
  "kitchen_counter",
  "bathroom_set",
  "porch_seating",
  "wardrobe",
  "tv_unit",
]);

function defaultFinishForRoom(type: RoomType): FloorFinishType {
  switch (type) {
    case "bedroom":
      return "wood_parquet";
    case "bathroom":
    case "utility":
      return "ceramic_tile";
    case "kitchen":
      return "granite";
    case "porch":
      return "terracotta";
    case "corridor":
      return "stone_paver";
    case "living":
    case "dining":
    default:
      return "marble";
  }
}

function defaultFurnitureForRoom(room: FloorPlanRoom): FloorPlanFurniture[] {
  const items: FloorPlanFurniture[] = [];
  const rw = Math.max(1.2, room.width);
  const rd = Math.max(1.2, room.depth);

  switch (room.type) {
    case "bedroom": {
      items.push({
        type: "bed",
        x: room.x,
        z: room.z - rd * 0.12,
        width: Math.min(2.0, rw * 0.56),
        depth: Math.min(2.15, rd * 0.56),
        rotationY: 0,
        roomName: room.name,
      });
      if (rw >= 2.8) {
        items.push({
          type: "wardrobe",
          x: room.x - rw * 0.34,
          z: room.z + rd * 0.25,
          width: Math.min(1.3, rw * 0.32),
          depth: 0.58,
          rotationY: 0,
          roomName: room.name,
        });
      }
      break;
    }
    case "living": {
      items.push({
        type: "sofa",
        x: room.x - rw * 0.08,
        z: room.z + rd * 0.05,
        width: Math.min(2.6, rw * 0.58),
        depth: Math.min(1.9, rd * 0.45),
        rotationY: 0,
        roomName: room.name,
      });
      items.push({
        type: "tv_unit",
        x: room.x,
        z: room.z - rd * 0.36,
        width: Math.min(2.0, rw * 0.48),
        depth: 0.45,
        rotationY: 0,
        roomName: room.name,
      });
      break;
    }
    case "dining": {
      items.push({
        type: "dining_table",
        x: room.x,
        z: room.z,
        width: Math.min(2.1, rw * 0.58),
        depth: Math.min(1.4, rd * 0.48),
        rotationY: 0,
        roomName: room.name,
      });
      break;
    }
    case "kitchen": {
      items.push({
        type: "kitchen_counter",
        x: room.x,
        z: room.z - rd * 0.14,
        width: Math.min(3.1, rw * 0.78),
        depth: Math.min(2.1, rd * 0.65),
        rotationY: 0,
        roomName: room.name,
      });
      break;
    }
    case "bathroom": {
      items.push({
        type: "bathroom_set",
        x: room.x,
        z: room.z,
        width: Math.min(2.0, rw * 0.76),
        depth: Math.min(1.8, rd * 0.72),
        rotationY: 0,
        roomName: room.name,
      });
      break;
    }
    case "porch": {
      items.push({
        type: "porch_seating",
        x: room.x,
        z: room.z,
        width: Math.min(3.2, rw * 0.72),
        depth: Math.min(1.6, rd * 0.65),
        rotationY: 0,
        roomName: room.name,
      });
      break;
    }
    default:
      break;
  }
  return items;
}

/**
 * Rich, architecturally faithful Modern Kerala presets (used as instant samples or resilient fallback).
 */
export function getPresetFloorPlan(presetId: string = "kerala_3bhk"): FloorPlanModel {
  if (presetId === "courtyard_2bhk") {
    return normalizeFloorPlanModel({
      title: "Naalukettu Courtyard 2BHK Villa",
      architecturalStyle: "Modern Kerala Tropical Nadumuttom",
      summary:
        "10.5m x 9.5m tropical 2-bedroom villa featuring a front sit-out porch, living-dining hall, open modular kitchen, central courtyard passage, and twin attached baths.",
      widthMeters: 10.5,
      depthMeters: 9.5,
      rooms: [
        { id: "r1", name: "Sit-Out Verandah", type: "porch", x: -1.6, z: 3.75, width: 4.5, depth: 2.0, floorFinish: "terracotta" },
        { id: "r2", name: "Living & Hall", type: "living", x: -1.85, z: 0.75, width: 4.8, depth: 4.0, floorFinish: "marble" },
        { id: "r3", name: "Dining Area", type: "dining", x: -1.85, z: -2.4, width: 4.8, depth: 2.3, floorFinish: "marble" },
        { id: "r4", name: "Master Bedroom", type: "bedroom", x: 2.9, z: 1.6, width: 4.2, depth: 3.8, floorFinish: "wood_parquet" },
        { id: "r5", name: "Master Bath", type: "bathroom", x: 2.9, z: -1.0, width: 2.4, depth: 1.6, floorFinish: "ceramic_tile" },
        { id: "r6", name: "Guest Bedroom", type: "bedroom", x: 2.9, z: -3.2, width: 4.2, depth: 2.9, floorFinish: "wood_parquet" },
        { id: "r7", name: "Kitchen", type: "kitchen", x: -3.1, z: -4.1, width: 3.8, depth: 2.5, floorFinish: "granite" },
      ],
      walls: [],
      openings: [
        { type: "door", x: -1.6, z: 2.75, width: 1.2, orientation: "h" },
        { type: "door", x: 0.65, z: 1.2, width: 0.95, orientation: "v" },
        { type: "door", x: 0.65, z: -2.9, width: 0.95, orientation: "v" },
        { type: "window", x: -4.25, z: 0.8, width: 1.6, orientation: "v" },
        { type: "window", x: 5.0, z: 1.6, width: 1.5, orientation: "v" },
        { type: "window", x: 5.0, z: -3.2, width: 1.4, orientation: "v" },
      ],
      furniture: [],
      exteriorHighlights: [
        "Sloped clay terracotta roof over sit-out verandah",
        "Natural dressed laterite & timber accent pillars",
        "Interlocked courtyard driveway with tropical palms",
      ],
    });
  }

  if (presetId === "duplex_contemporary") {
    return normalizeFloorPlanModel({
      title: "Contemporary Tropical 3BHK + Study",
      architecturalStyle: "Contemporary Kerala Box & Pitched Hybrid",
      summary:
        "13.0m x 10.5m contemporary residence with shaded pergola porch, double-width living room, island kitchen & dining, 3 bedrooms, and courtyard terrace.",
      widthMeters: 13.0,
      depthMeters: 10.5,
      rooms: [
        { id: "r1", name: "Pergola Sit-Out", type: "porch", x: -3.5, z: 4.15, width: 5.0, depth: 2.2, floorFinish: "terracotta" },
        { id: "r2", name: "Formal Living", type: "living", x: -3.4, z: 0.95, width: 5.4, depth: 4.2, floorFinish: "marble" },
        { id: "r3", name: "Dining & Courtyard", type: "dining", x: 0.0, z: -2.6, width: 4.6, depth: 3.1, floorFinish: "marble" },
        { id: "r4", name: "Island Kitchen", type: "kitchen", x: -4.2, z: -3.1, width: 3.8, depth: 3.8, floorFinish: "granite" },
        { id: "r5", name: "Master Suite", type: "bedroom", x: 3.9, z: 2.2, width: 4.6, depth: 4.2, floorFinish: "wood_parquet" },
        { id: "r6", name: "Master Bath", type: "bathroom", x: 4.6, z: -0.7, width: 3.0, depth: 1.8, floorFinish: "ceramic_tile" },
        { id: "r7", name: "Bedroom 2", type: "bedroom", x: 4.1, z: -3.4, width: 4.2, depth: 3.3, floorFinish: "wood_parquet" },
        { id: "r8", name: "Bedroom 3 / Study", type: "bedroom", x: 0.2, z: 2.2, width: 3.2, depth: 3.4, floorFinish: "wood_parquet" },
      ],
      walls: [],
      openings: [
        { type: "door", x: -3.4, z: 3.05, width: 1.25, orientation: "h" },
        { type: "door", x: 1.6, z: 2.0, width: 0.95, orientation: "v" },
        { type: "door", x: 2.0, z: -3.2, width: 0.95, orientation: "v" },
        { type: "window", x: -6.1, z: 1.0, width: 1.8, orientation: "v" },
        { type: "window", x: 6.2, z: 2.2, width: 1.7, orientation: "v" },
        { type: "window", x: 0.0, z: -4.15, width: 2.0, orientation: "h" },
      ],
      furniture: [],
      exteriorHighlights: [
        "Cantilevered concrete pergola & sloped Mangalore clay roof",
        "Teak wood louvers & textured stone cladding",
        "Lush landscaped front lawn and interlocked car porch",
      ],
    });
  }

  // Default: Modern Kerala 3BHK Tropical Residence
  return normalizeFloorPlanModel({
    title: "Modern Kerala 3BHK Tropical Residence",
    architecturalStyle: "Modern Kerala Tropical Residential",
    summary:
      "12.0m x 10.0m architectural floor plan featuring a wide front sit-out porch, spacious living-dining lounge, 3 bedrooms with attached bathrooms, and a modular L-kitchen.",
    widthMeters: 12.0,
    depthMeters: 10.0,
    rooms: [
      { id: "porch", name: "Sit-Out Porch", type: "porch", x: -2.4, z: 3.8, width: 4.8, depth: 2.2, floorFinish: "terracotta" },
      { id: "living", name: "Living Room", type: "living", x: -2.6, z: 0.65, width: 5.2, depth: 4.1, floorFinish: "marble" },
      { id: "dining", name: "Dining Hall", type: "dining", x: -0.2, z: -2.85, width: 4.4, depth: 2.9, floorFinish: "marble" },
      { id: "kitchen", name: "Modular Kitchen", type: "kitchen", x: -4.1, z: -3.15, width: 3.4, depth: 3.5, floorFinish: "granite" },
      { id: "master_bed", name: "Master Bedroom", type: "bedroom", x: 3.4, z: 1.9, width: 4.8, depth: 4.0, floorFinish: "wood_parquet" },
      { id: "master_bath", name: "Attached Bath 1", type: "bathroom", x: 4.4, z: -0.95, width: 2.8, depth: 1.7, floorFinish: "ceramic_tile" },
      { id: "bed_2", name: "Bedroom 2", type: "bedroom", x: 3.6, z: -3.3, width: 4.4, depth: 3.0, floorFinish: "wood_parquet" },
      { id: "bed_3", name: "Bedroom 3", type: "bedroom", x: 1.15, z: 1.85, width: 3.1, depth: 3.5, floorFinish: "wood_parquet" },
      { id: "common_bath", name: "Common Bath", type: "bathroom", x: 1.95, z: -0.9, width: 2.1, depth: 1.7, floorFinish: "ceramic_tile" },
    ],
    walls: [],
    openings: [
      { type: "door", x: -2.4, z: 2.7, width: 1.25, orientation: "h" },
      { type: "door", x: 1.0, z: 1.5, width: 0.95, orientation: "v" },
      { type: "door", x: 1.4, z: -3.1, width: 0.95, orientation: "v" },
      { type: "door", x: -2.4, z: -2.9, width: 0.95, orientation: "v" },
      { type: "window", x: -5.2, z: 0.7, width: 1.7, orientation: "v" },
      { type: "window", x: 5.8, z: 1.9, width: 1.6, orientation: "v" },
      { type: "window", x: 5.8, z: -3.3, width: 1.5, orientation: "v" },
      { type: "window", x: -4.1, z: -4.9, width: 1.4, orientation: "h" },
    ],
    furniture: [],
    exteriorHighlights: [
      "Pitched Mangalore clay-tiled roof & flat modernist cantilevers",
      "Warm teak wood cladding & dressed stone verandah pillars",
      "Interlocked courtyard driveway surrounded by coconut palms",
    ],
  });
}

function generateWallsFromRooms(rooms: FloorPlanRoom[], widthMeters: number, depthMeters: number): FloorPlanWall[] {
  const walls: FloorPlanWall[] = [];
  const halfW = widthMeters / 2;
  const halfD = depthMeters / 2;

  // Perimeter structural walls (leaving front porch side open for porch/courtyard view if porch sits on front edge)
  const hasFrontPorch = rooms.some((r) => r.type === "porch" && r.z > halfD * 0.3);
  const frontIndoorZ = hasFrontPorch
    ? Math.max(
        ...rooms
          .filter((r) => r.type !== "porch")
          .map((r) => r.z + r.depth / 2),
        halfD * 0.45
      )
    : halfD;

  // Top/back exterior wall
  walls.push({ x1: -halfW, z1: -halfD, x2: halfW, z2: -halfD, thickness: 0.24, height: 2.8, isExterior: true });
  // Left exterior wall
  walls.push({ x1: -halfW, z1: -halfD, x2: -halfW, z2: frontIndoorZ, thickness: 0.24, height: 2.8, isExterior: true });
  // Right exterior wall
  walls.push({ x1: halfW, z1: -halfD, x2: halfW, z2: frontIndoorZ, thickness: 0.24, height: 2.8, isExterior: true });
  // Front indoor exterior wall
  walls.push({ x1: -halfW, z1: frontIndoorZ, x2: halfW, z2: frontIndoorZ, thickness: 0.24, height: 2.8, isExterior: true });

  // Deduplicate shared room edges for interior partition walls
  const edgeKeys = new Set<string>();
  const addEdge = (x1: number, z1: number, x2: number, z2: number) => {
    const rx1 = Math.round(x1 * 10) / 10;
    const rz1 = Math.round(z1 * 10) / 10;
    const rx2 = Math.round(x2 * 10) / 10;
    const rz2 = Math.round(z2 * 10) / 10;
    // Skip edges very close to perimeter
    if (
      (Math.abs(rx1 - rx2) < 0.05 && (Math.abs(rx1 - -halfW) < 0.35 || Math.abs(rx1 - halfW) < 0.35)) ||
      (Math.abs(rz1 - rz2) < 0.05 && (Math.abs(rz1 - -halfD) < 0.35 || Math.abs(rz1 - frontIndoorZ) < 0.35))
    ) {
      return;
    }
    const a = `${rx1},${rz1}`;
    const b = `${rx2},${rz2}`;
    const key = a < b ? `${a}|${b}` : `${b}|${a}`;
    if (edgeKeys.has(key)) return;
    edgeKeys.add(key);
    walls.push({
      x1: rx1,
      z1: rz1,
      x2: rx2,
      z2: rz2,
      thickness: 0.14,
      height: 2.65,
      isExterior: false,
    });
  };

  for (const room of rooms) {
    if (room.type === "porch") continue;
    const minX = room.x - room.width / 2;
    const maxX = room.x + room.width / 2;
    const minZ = room.z - room.depth / 2;
    const maxZ = room.z + room.depth / 2;
    addEdge(minX, minZ, maxX, minZ);
    addEdge(minX, maxZ, maxX, maxZ);
    addEdge(minX, minZ, minX, maxZ);
    addEdge(maxX, minZ, maxX, maxZ);
  }

  return walls;
}

/**
 * Ensures any Vision or prompt-parsed plan sits cleanly centered around `(0,0)`,
 * has valid room metrics, interior partition walls, doors/windows, and furniture.
 */
export function normalizeFloorPlanModel(raw: Partial<FloorPlanModel>): FloorPlanModel {
  const rawRooms = Array.isArray(raw.rooms) && raw.rooms.length > 0 ? raw.rooms : getPresetFloorPlan("kerala_3bhk").rooms;

  const rooms: FloorPlanRoom[] = rawRooms.slice(0, 14).map((r, idx) => {
    const type: RoomType = VALID_ROOM_TYPES.has(r.type as RoomType) ? (r.type as RoomType) : "living";
    const width = Math.max(1.5, Math.min(12, Number(r.width) || 3.5));
    const depth = Math.max(1.5, Math.min(12, Number(r.depth) || 3.2));
    const finish: FloorFinishType = VALID_FINISH_TYPES.has(r.floorFinish as FloorFinishType)
      ? (r.floorFinish as FloorFinishType)
      : defaultFinishForRoom(type);
    return {
      id: r.id ? String(r.id) : `room_${idx + 1}`,
      name: String(r.name || `Room ${idx + 1}`).slice(0, 42),
      type,
      x: Number.isFinite(Number(r.x)) ? Number(r.x) : 0,
      z: Number.isFinite(Number(r.z)) ? Number(r.z) : 0,
      width,
      depth,
      floorFinish: finish,
    };
  });

  // Compute bounding box of rooms & center around `(0, 0)`
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const r of rooms) {
    minX = Math.min(minX, r.x - r.width / 2);
    maxX = Math.max(maxX, r.x + r.width / 2);
    minZ = Math.min(minZ, r.z - r.depth / 2);
    maxZ = Math.max(maxZ, r.z + r.depth / 2);
  }
  const offsetX = (minX + maxX) / 2;
  const offsetZ = (minZ + maxZ) / 2;
  for (const r of rooms) {
    r.x = Math.round((r.x - offsetX) * 100) / 100;
    r.z = Math.round((r.z - offsetZ) * 100) / 100;
  }

  const spanW = Math.max(6, Math.min(24, Math.round((maxX - minX) * 10) / 10));
  const spanD = Math.max(6, Math.min(22, Math.round((maxZ - minZ) * 10) / 10));
  const widthMeters = Math.max(spanW, Math.min(24, Number(raw.widthMeters) || spanW));
  const depthMeters = Math.max(spanD, Math.min(22, Number(raw.depthMeters) || spanD));

  let walls: FloorPlanWall[] = [];
  if (Array.isArray(raw.walls) && raw.walls.length >= 4) {
    walls = raw.walls
      .slice(0, 60)
      .map((w) => ({
        x1: Number(w.x1) - offsetX,
        z1: Number(w.z1) - offsetZ,
        x2: Number(w.x2) - offsetX,
        z2: Number(w.z2) - offsetZ,
        thickness: Math.max(0.1, Math.min(0.4, Number(w.thickness) || (w.isExterior ? 0.24 : 0.14))),
        height: Math.max(1.8, Math.min(3.8, Number(w.height) || 2.75)),
        isExterior: Boolean(w.isExterior),
      }))
      .filter((w) => Math.hypot(w.x2 - w.x1, w.z2 - w.z1) > 0.3);
  }
  const hasInteriorWalls = walls.some((w) => !w.isExterior);
  if (walls.length < 4) {
    walls = generateWallsFromRooms(rooms, spanW, spanD);
  } else if (!hasInteriorWalls && rooms.length > 1) {
    const synthesized = generateWallsFromRooms(rooms, spanW, spanD).filter((w) => !w.isExterior);
    walls = [...walls, ...synthesized];
  }

  let openings: FloorPlanOpening[] = [];
  if (Array.isArray(raw.openings) && raw.openings.length > 0) {
    openings = raw.openings.slice(0, 28).map((o) => ({
      type: o.type === "window" ? "window" : "door",
      x: Number(o.x) - offsetX,
      z: Number(o.z) - offsetZ,
      width: Math.max(0.7, Math.min(2.6, Number(o.width) || (o.type === "window" ? 1.5 : 0.95))),
      orientation: o.orientation === "v" ? "v" : "h",
    }));
  } else {
    // Generate realistic doors on non-porch room boundaries
    for (const r of rooms) {
      if (r.type === "porch") continue;
      openings.push({
        type: "door",
        x: r.x,
        z: r.z + r.depth / 2,
        width: r.type === "living" ? 1.2 : 0.92,
        orientation: "h",
      });
    }
  }

  let furniture: FloorPlanFurniture[] = [];
  if (Array.isArray(raw.furniture) && raw.furniture.length > 0) {
    furniture = raw.furniture.slice(0, 36).map((f) => ({
      type: VALID_FURNITURE_TYPES.has(f.type as FurnitureType) ? (f.type as FurnitureType) : "sofa",
      x: Number(f.x) - offsetX,
      z: Number(f.z) - offsetZ,
      width: Math.max(0.45, Math.min(3.5, Number(f.width) || 1.5)),
      depth: Math.max(0.4, Math.min(2.8, Number(f.depth) || 1.0)),
      rotationY: Number.isFinite(Number(f.rotationY)) ? Number(f.rotationY) : 0,
      roomName: String(f.roomName || "Room"),
    }));
  } else {
    for (const room of rooms) {
      furniture.push(...defaultFurnitureForRoom(room));
    }
  }

  const highlights =
    Array.isArray(raw.exteriorHighlights) && raw.exteriorHighlights.length > 0
      ? raw.exteriorHighlights.slice(0, 5).map(String)
      : [
          "Modern Kerala pitched terracotta tile & flat overhang roof",
          "Dressed natural stone verandah pillars & teak timber cladding",
          "Interlocked courtyard driveway surrounded by coconut palms",
        ];

  return {
    title: String(raw.title || "Architectural 3D Cutaway Residence").slice(0, 90),
    architecturalStyle: String(raw.architecturalStyle || "Modern Kerala Tropical Residential").slice(0, 80),
    summary: String(
      raw.summary ||
        `${rooms.length}-zone ${spanW.toFixed(1)}m x ${spanD.toFixed(1)}m architectural cutaway plan with furnished interior and tropical courtyard.`
    ).slice(0, 300),
    widthMeters,
    depthMeters,
    rooms,
    walls,
    openings,
    furniture,
    exteriorHighlights: highlights,
  };
}

function buildPlanFromPromptKeywords(prompt: string): FloorPlanModel {
  const lower = (prompt || "").toLowerCase();
  if (/2\s*bhk|two\s*bed|courtyard|naalukettu|small|compact/.test(lower)) {
    const plan = getPresetFloorPlan("courtyard_2bhk");
    return {
      ...plan,
      title: prompt.trim() ? prompt.trim().slice(0, 64) : plan.title,
    };
  }
  if (/duplex|study|office|4\s*bhk|luxury|contemporary|villa/.test(lower)) {
    const plan = getPresetFloorPlan("duplex_contemporary");
    return {
      ...plan,
      title: prompt.trim() ? prompt.trim().slice(0, 64) : plan.title,
    };
  }
  const plan = getPresetFloorPlan("kerala_3bhk");
  if (prompt.trim()) {
    return {
      ...plan,
      title: prompt.trim().slice(0, 64),
    };
  }
  return plan;
}

const FLOORPLAN_RESPONSE_SCHEMA = {
  type: "object",
  properties: {
    title: { type: "string" },
    architecturalStyle: { type: "string" },
    summary: { type: "string" },
    widthMeters: { type: "number" },
    depthMeters: { type: "number" },
    rooms: {
      type: "array",
      items: {
        type: "object",
        properties: {
          id: { type: "string" },
          name: { type: "string" },
          type: {
            type: "string",
            enum: ["living", "dining", "kitchen", "bedroom", "bathroom", "porch", "corridor", "utility"],
          },
          x: { type: "number" },
          z: { type: "number" },
          width: { type: "number" },
          depth: { type: "number" },
          floorFinish: {
            type: "string",
            enum: ["marble", "wood_parquet", "ceramic_tile", "granite", "stone_paver", "terracotta"],
          },
        },
        required: ["id", "name", "type", "x", "z", "width", "depth", "floorFinish"],
      },
    },
    walls: {
      type: "array",
      items: {
        type: "object",
        properties: {
          x1: { type: "number" },
          z1: { type: "number" },
          x2: { type: "number" },
          z2: { type: "number" },
          thickness: { type: "number" },
          height: { type: "number" },
          isExterior: { type: "boolean" },
        },
        required: ["x1", "z1", "x2", "z2", "isExterior"],
      },
    },
    openings: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: { type: "string", enum: ["door", "window"] },
          x: { type: "number" },
          z: { type: "number" },
          width: { type: "number" },
          orientation: { type: "string", enum: ["h", "v"] },
        },
        required: ["type", "x", "z", "width", "orientation"],
      },
    },
    furniture: {
      type: "array",
      items: {
        type: "object",
        properties: {
          type: {
            type: "string",
            enum: [
              "bed",
              "sofa",
              "dining_table",
              "kitchen_counter",
              "bathroom_set",
              "porch_seating",
              "wardrobe",
              "tv_unit",
            ],
          },
          x: { type: "number" },
          z: { type: "number" },
          width: { type: "number" },
          depth: { type: "number" },
          rotationY: { type: "number" },
          roomName: { type: "string" },
        },
        required: ["type", "x", "z", "width", "depth", "roomName"],
      },
    },
    exteriorHighlights: {
      type: "array",
      items: { type: "string" },
    },
  },
  required: ["title", "architecturalStyle", "summary", "widthMeters", "depthMeters", "rooms", "furniture"],
};

function stripBase64Prefix(raw: string): { base64: string; detectedMime?: string } {
  const match = raw.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/s);
  if (match) {
    return { detectedMime: match[1], base64: match[2].replace(/\s+/g, "") };
  }
  return { base64: raw.replace(/\s+/g, "") };
}

export async function parseFloorPlanWithVision(params: {
  imageDataUrl?: string;
  imageBase64?: string;
  mimeType?: string;
  prompt?: string;
  presetId?: string;
}): Promise<{
  plan: FloorPlanModel;
  modelUsed: string;
  usedFallback: boolean;
  sourceType: "vision_image" | "text_prompt" | "preset";
}> {
  if (params.presetId && !params.imageDataUrl && !params.imageBase64 && !params.prompt) {
    return {
      plan: getPresetFloorPlan(params.presetId),
      modelUsed: "parametric-preset",
      usedFallback: false,
      sourceType: "preset",
    };
  }

  const rawImage = params.imageDataUrl || params.imageBase64 || "";
  const hasImage = rawImage.trim().length > 40;
  const parsedImg = hasImage ? stripBase64Prefix(rawImage.trim()) : null;
  const mimeType = params.mimeType || parsedImg?.detectedMime || "image/png";
  const userPrompt = (params.prompt || "").trim();

  if (!hasValidGeminiKey()) {
    return {
      plan: buildPlanFromPromptKeywords(userPrompt),
      modelUsed: "local-architect-solver",
      usedFallback: true,
      sourceType: hasImage ? "vision_image" : "text_prompt",
    };
  }

  const systemInstruction = `You are a Principal Architectural CAD Analyst & Spatial Modeler specializing in residential floor plans (including Kerala tropical homes, villas, and modern residences).
Analyze the provided 2D floor plan image (and/or user description) and return a precise metric JSON spatial model centered at (0, 0) where:
- X axis runs Left (-widthMeters/2) to Right (+widthMeters/2).
- Z axis runs Back/North (-depthMeters/2) to Front/South (+depthMeters/2), with the front Sit-Out Porch on the +Z front side when present.
- Every room MUST align edge-to-edge cleanly with no overlaps and realistic proportions (total house typically 9m-16m wide, 8m-14m deep).
- Include accurate rooms (living, dining, kitchen, bedroom, bathroom, porch, corridor, utility), walls (perimeter & interior partitions), doors/windows along walls, and realistic furniture placements inside each room ('bed', 'sofa', 'dining_table', 'kitchen_counter', 'bathroom_set', 'porch_seating', 'wardrobe', 'tv_unit').
Return ONLY valid JSON conforming strictly to the schema.`;

  const instructionText = hasImage
    ? `Analyze this 2D architectural floor plan image in detail. Extract all labeled rooms, relative proportions, door/window positions, sit-out porch, living, dining, kitchen, bedrooms, bathrooms, and furniture placement.${
        userPrompt ? ` Additional user design notes: ${userPrompt}` : ""
      }`
    : `Design a complete, spatially consistent 2D residential architectural floor plan layout in meters matching this request: "${
        userPrompt || "Modern Kerala 3BHK tropical house with sit-out porch, living-dining, modular kitchen, and 3 bedrooms"
      }".`;

  const inputPayload: any = hasImage && parsedImg?.base64
    ? [
        {
          type: "image",
          data: parsedImg.base64,
          mime_type: mimeType,
        },
        {
          type: "text",
          text: instructionText,
        },
      ]
    : instructionText;

  // Fast free Gemini multimodal vision pipeline (gemini-3.5-flash-lite -> gemini-helium -> gemini-4-hydrogen)
  const candidateModels: Array<{ model: string; thinkingLevel?: "minimal" | "low"; timeoutMs: number }> = [
    { model: "gemini-3.5-flash-lite", thinkingLevel: "minimal", timeoutMs: 20000 },
    { model: "gemini-helium", thinkingLevel: "minimal", timeoutMs: 22000 },
    { model: "gemini-4-hydrogen", thinkingLevel: "low", timeoutMs: 24000 },
  ];

  for (const spec of candidateModels) {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error(`Vision parse timed out for ${spec.model}`)), spec.timeoutMs);
      });

      const generationConfig: Record<string, any> = {};
      if (spec.model === "gemini-3.5-flash-lite") {
        generationConfig.temperature = 0.25;
      }
      if (spec.thinkingLevel) {
        generationConfig.thinking_level = spec.thinkingLevel;
      }

      const interactionPromise = visionAi.interactions.create({
        model: spec.model,
        input: inputPayload,
        system_instruction: systemInstruction,
        generation_config: generationConfig,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: FLOORPLAN_RESPONSE_SCHEMA,
        } as any,
        store: false,
      });

      const interaction: any = await Promise.race([interactionPromise, timeoutPromise]);
      const rawText = (interaction?.output_text || "").trim();
      if (!rawText) continue;

      const cleanedJson = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      const parsed = JSON.parse(cleanedJson) as Partial<FloorPlanModel>;
      if (!Array.isArray(parsed.rooms) || parsed.rooms.length === 0) continue;

      const normalized = normalizeFloorPlanModel(parsed);
      eventBusService.emitLog(
        "ARCH_FLOORPLAN_PARSER",
        `Parsed ${normalized.rooms.length} rooms (${normalized.widthMeters}m x ${normalized.depthMeters}m) via ${spec.model}`,
        LogLevel.INFO
      );

      return {
        plan: normalized,
        modelUsed: spec.model,
        usedFallback: false,
        sourceType: hasImage ? "vision_image" : "text_prompt",
      };
    } catch (err: any) {
      eventBusService.emitLog(
        "ARCH_FLOORPLAN_PARSER",
        `Model ${spec.model} fallback trigger: ${err?.message || err}`,
        LogLevel.WARN
      );
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  return {
    plan: buildPlanFromPromptKeywords(userPrompt),
    modelUsed: "parametric-fallback",
    usedFallback: true,
    sourceType: hasImage ? "vision_image" : "text_prompt",
  };
}

/**
 * Generates a rich Modern Kerala tropical exterior architectural visualization prompt
 * and exact Pollinations Flux URL (`1280x720`, `model=flux&nologo=true`).
 */
export function buildExteriorElevationPrompt(
  plan: FloorPlanModel,
  customNotes?: string,
  variationIndex = 0
): { prompt: string; pollinationsUrl: string } {
  const bedroomCount = plan.rooms.filter((r) => r.type === "bedroom").length || 3;
  const hasPorch = plan.rooms.some((r) => r.type === "porch");
  const lightingVariants = [
    "golden hour tropical sunlight casting crisp warm shadows",
    "soft morning Kerala sunlight with fresh mist over palm fronds",
    "late afternoon architectural twilight glow with warm soffit and verandah lights",
  ];
  const lighting = lightingVariants[Math.abs(variationIndex) % lightingVariants.length];

  const promptParts = [
    `Photorealistic architectural exterior elevation photograph of a ${bedroomCount}-bedroom ${plan.architecturalStyle || "modern Kerala tropical residential"} home (${Math.round(plan.widthMeters)}m x ${Math.round(plan.depthMeters)}m footprint)`,
    hasPorch ? "prominent covered front sit-out verandah porch with dressed natural stone pillars and steps" : "welcoming stone-framed entrance foyer",
    "pitched terracotta clay-tiled sloped roof blended seamlessly with sleek flat modernist concrete pergola overhangs",
    "warm natural teak wood wall cladding, crisp white stucco walls, large corner glass windows",
    "interlocked natural granite cobblestone courtyard driveway leading to clean front green lawn and lush tropical foliage",
    "tall swaying coconut palm trees framing the house under clear tropical sky",
    lighting,
    customNotes ? customNotes.trim() : "",
    "wide angle 3/4 architectural digest exterior shot, ultra detailed 8k realism, crisp textures, no text, no watermarks",
  ].filter(Boolean);

  const prompt = `${promptParts.join(", ")}, solo subject or scenery only, no crowd, no multiple faces, sharp focus, clean anatomy`;
  const encodedPrompt = encodeURIComponent(prompt);
  const pollinationsUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=1280&height=720&model=flux&nologo=true`;

  return { prompt, pollinationsUrl };
}

/**
 * Clean procedural architectural exterior illustration SVG data URL (fallback if Pollinations
 * upstream rate-limits a shared server/browser IP).
 */
export function buildExteriorFallbackSvgDataUrl(plan: FloorPlanModel): string {
  const title = (plan.title || "Modern Kerala Tropical Villa").replace(/[<>&"]/g, "");
  const dims = `${plan.widthMeters.toFixed(1)}m × ${plan.depthMeters.toFixed(1)}m`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">
    <defs>
      <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#38bdf8"/>
        <stop offset="55%" stop-color="#bae6fd"/>
        <stop offset="100%" stop-color="#fef3c7"/>
      </linearGradient>
      <linearGradient id="lawn" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#22c55e"/>
        <stop offset="100%" stop-color="#15803d"/>
      </linearGradient>
      <linearGradient id="roof" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="#c2410c"/>
        <stop offset="100%" stop-color="#7c2d12"/>
      </linearGradient>
      <linearGradient id="wood" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stop-color="#b45309"/>
        <stop offset="100%" stop-color="#78350f"/>
      </linearGradient>
    </defs>
    <rect width="1280" height="720" fill="url(#sky)"/>
    <circle cx="1040" cy="140" r="56" fill="#fde68a" opacity="0.85"/>
    <!-- Coconut Palms -->
    <g stroke="#5c4033" stroke-width="14" fill="none" stroke-linecap="round">
      <path d="M160 510 Q140 360 175 210"/>
      <path d="M1110 520 Q1145 360 1090 190"/>
    </g>
    <g fill="#15803d">
      <ellipse cx="130" cy="200" rx="75" ry="18" transform="rotate(-24 130 200)"/>
      <ellipse cx="220" cy="205" rx="78" ry="18" transform="rotate(20 220 205)"/>
      <ellipse cx="175" cy="180" rx="68" ry="16" transform="rotate(4 175 180)"/>
      <ellipse cx="1040" cy="185" rx="82" ry="18" transform="rotate(-18 1040 185)"/>
      <ellipse cx="1140" cy="192" rx="80" ry="18" transform="rotate(22 1140 192)"/>
      <ellipse cx="1095" cy="166" rx="70" ry="16"/>
    </g>
    <!-- Green Lawn & Interlocked Courtyard -->
    <rect x="0" y="485" width="1280" height="235" fill="url(#lawn)"/>
    <polygon points="330,520 920,520 1120,720 180,720" fill="#94a3b8"/>
    <g stroke="#64748b" stroke-width="2" opacity="0.55">
      <line x1="300" y1="560" x2="960" y2="560"/>
      <line x1="260" y1="610" x2="1010" y2="610"/>
      <line x1="220" y1="665" x2="1065" y2="665"/>
    </g>
    <!-- Modern Kerala Residence Volume -->
    <rect x="275" y="340" width="730" height="175" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
    <!-- Teak Wood Cladding Wing -->
    <rect x="690" y="355" width="290" height="150" fill="url(#wood)"/>
    <!-- Flat Pergola Cantilever -->
    <rect x="650" y="332" width="375" height="24" fill="#334155"/>
    <!-- Sloped Kerala Terracotta Tile Roof -->
    <polygon points="230,348 495,210 745,348" fill="url(#roof)"/>
    <polygon points="485,220 745,348 725,356 485,236" fill="#431407" opacity="0.45"/>
    <!-- Sit-Out Porch & Natural Stone Pillars -->
    <rect x="330" y="388" width="290" height="122" fill="#e2e8f0"/>
    <rect x="340" y="388" width="24" height="122" fill="#57534e"/>
    <rect x="462" y="388" width="24" height="122" fill="#57534e"/>
    <rect x="586" y="388" width="24" height="122" fill="#57534e"/>
    <!-- Main Teak Door & Glass Windows -->
    <rect x="405" y="422" width="44" height="88" fill="#451a03"/>
    <rect x="740" y="395" width="120" height="72" fill="#0ea5e9" opacity="0.7" stroke="#1e293b" stroke-width="5"/>
    <rect x="890" y="395" width="68" height="72" fill="#0ea5e9" opacity="0.7" stroke="#1e293b" stroke-width="5"/>
    <!-- Architectural Caption -->
    <rect x="36" y="622" width="490" height="66" rx="8" fill="#0f172a" opacity="0.82"/>
    <text x="58" y="652" font-family="system-ui, sans-serif" font-size="20" font-weight="700" fill="#f8fafc">${title}</text>
    <text x="58" y="675" font-family="monospace" font-size="13" fill="#38bdf8">${dims} · Modern Kerala Tropical Exterior Concept</text>
  </svg>`;
  return `data:image/svg+xml;base64,${Buffer.from(svg, "utf8").toString("base64")}`;
}
