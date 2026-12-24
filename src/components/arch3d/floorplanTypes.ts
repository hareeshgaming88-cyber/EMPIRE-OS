// File: src/components/arch3d/floorplanTypes.ts

export type RoomType =
  | "living"
  | "dining"
  | "kitchen"
  | "bedroom"
  | "bathroom"
  | "porch"
  | "corridor"
  | "utility";

export type FloorFinishType =
  | "marble"
  | "wood_parquet"
  | "ceramic_tile"
  | "granite"
  | "stone_paver"
  | "terracotta";

export type FurnitureType =
  | "bed"
  | "sofa"
  | "dining_table"
  | "kitchen_counter"
  | "bathroom_set"
  | "porch_seating"
  | "wardrobe"
  | "tv_unit";

export interface FloorPlanRoom {
  id: string;
  name: string;
  type: RoomType;
  /** Center X in meters relative to plan origin */
  x: number;
  /** Center Z in meters relative to plan origin */
  z: number;
  width: number;
  depth: number;
  floorFinish: FloorFinishType;
}

export interface FloorPlanWall {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  thickness: number;
  height: number;
  isExterior: boolean;
}

export interface FloorPlanOpening {
  type: "door" | "window";
  x: number;
  z: number;
  width: number;
  orientation: "h" | "v";
}

export interface FloorPlanFurniture {
  type: FurnitureType;
  x: number;
  z: number;
  width: number;
  depth: number;
  rotationY: number;
  roomName: string;
}

export interface FloorPlanModel {
  title: string;
  architecturalStyle: string;
  summary: string;
  widthMeters: number;
  depthMeters: number;
  rooms: FloorPlanRoom[];
  walls: FloorPlanWall[];
  openings: FloorPlanOpening[];
  furniture: FloorPlanFurniture[];
  exteriorHighlights: string[];
}

export interface FloorPlanParseResponse {
  success: boolean;
  plan: FloorPlanModel;
  modelUsed: string;
  usedFallback: boolean;
  sourceType: "vision_image" | "text_prompt" | "preset";
  error?: string;
}

export interface ExteriorElevationResponse {
  success: boolean;
  prompt: string;
  pollinationsUrl: string;
  imageUrl: string;
  fallbackSvgDataUrl: string;
  width: number;
  height: number;
  cachedOnServer: boolean;
  error?: string;
}
