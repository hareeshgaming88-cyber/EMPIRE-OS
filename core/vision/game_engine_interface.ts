// File: core/vision/game_engine_interface.ts
/**
 * Empire OS // Vision Architecture: Physics & Game Canvas ECS Interfaces
 * 
 * Formal interfaces for Entity-Component-System (ECS) architecture,
 * spatial partitioning, rigid-body physics simulation, and frame dispatch.
 */

export interface Vector2D {
  x: number;
  y: number;
}

export interface EntityComponent {
  type: string;
  [key: string]: any;
}

export interface PhysicsRigidBody extends EntityComponent {
  type: "RIGID_BODY";
  mass: number;
  velocity: Vector2D;
  acceleration: Vector2D;
  friction: number;
  restitution: number;
  isStatic: boolean;
}

export interface Collider2D extends EntityComponent {
  type: "COLLIDER";
  shape: "circle" | "box" | "polygon";
  radius?: number;
  width?: number;
  height?: number;
  vertices?: Vector2D[];
}

export interface GameEntity {
  id: string;
  name: string;
  layer: number;
  position: Vector2D;
  rotation: number;
  scale: Vector2D;
  components: Map<string, EntityComponent>;
  active: boolean;
}

export interface IGameEngineRuntime {
  createEntity(name: string, position: Vector2D): GameEntity;
  destroyEntity(id: string): boolean;
  stepSimulation(deltaSeconds: number): void;
  queryEntitiesInRadius(center: Vector2D, radius: number): GameEntity[];
  registerSystem(name: string, priority: number, updateFn: (entities: GameEntity[], dt: number) => void): void;
}
