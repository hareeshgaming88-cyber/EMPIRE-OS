// File: core/vision/spatial_cad_interface.ts
/**
 * Empire OS // Vision Architecture: Spatial CAD & Architectural Studio Interfaces
 * 
 * Formal interfaces for 3D model parsing, volumetric analysis,
 * parametric wireframe generation, and glTF / STEP format interchange.
 */

export interface Vector3D {
  x: number;
  y: number;
  z: number;
}

export interface BoundingBox3D {
  min: Vector3D;
  max: Vector3D;
  center: Vector3D;
  volumeM3: number;
}

export interface CadMeshDescriptor {
  meshId: string;
  name: string;
  vertexCount: number;
  triangleCount: number;
  materials: Array<{ id: string; name: string; roughness: number; metalness: number; colorHex: string }>;
  boundingBox: BoundingBox3D;
}

export interface CadSceneGraph {
  sceneId: string;
  name: string;
  nodes: Array<{
    nodeId: string;
    name: string;
    meshId?: string;
    position: Vector3D;
    rotation: Vector3D;
    scale: Vector3D;
    children?: string[];
  }>;
  meshes: Record<string, CadMeshDescriptor>;
  metadata: {
    units: "meters" | "millimeters" | "feet";
    author?: string;
    createdAt: number;
  };
}

export interface ICadSpatialService {
  parseGltf(buffer: Buffer): Promise<CadSceneGraph>;
  exportGltf(scene: CadSceneGraph): Promise<Buffer>;
  computeMeshVolume(meshId: string): Promise<number>;
  validateStructuralIntegrity(scene: CadSceneGraph): Promise<{ passed: boolean; stressPoints: Vector3D[]; warnings: string[] }>;
}
