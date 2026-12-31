import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import {
  CgiBlueprintPart,
  CgiEnvironmentType,
  CgiMaterialKind,
  CgiSceneConfig,
  CgiSnapKind,
  CgiUniversalBlueprint,
  CGI_TIMELINE_DURATION,
} from "./cgiTypes";
import type { CgiSparkSystem } from "./cgiSceneBuilder";

export interface CgiUniversalPartRuntime {
  part: CgiBlueprintPart;
  mesh: THREE.Mesh;
  basePos: THREE.Vector3;
  baseRot: THREE.Euler;
  stageStart: number;
  stageEnd: number;
  delayWithinStage: number;
  sparkColor: string;
  soundKind: CgiSnapKind;
  locked: boolean;
  isShellStage: boolean;
}

export interface CgiUniversalRig {
  root: THREE.Group;
  parts: CgiUniversalPartRuntime[];
  boundsCenter: THREE.Vector3;
  boundsSize: THREE.Vector3;
  boundsRadius: number;
  turntable: boolean;
  hoverAfterAssembly: boolean;
  contactShadowMesh: THREE.Mesh | null;
  disposables: Array<{ dispose: () => void }>;
}

export interface CgiUniversalEnvironmentRig {
  group: THREE.Group;
  environmentType: CgiEnvironmentType;
  pedestalRing?: THREE.Mesh;
  gridHelper?: THREE.GridHelper;
  disposables: Array<{ dispose: () => void }>;
}

export interface CgiUniversalSnapState {
  partLocked: boolean[];
  shellSwellPlayed: boolean;
}

export function createUniversalSnapState(partCount: number): CgiUniversalSnapState {
  return {
    partLocked: new Array(partCount).fill(false),
    shellSwellPlayed: false,
  };
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeOutBack(t: number): number {
  const c1 = 1.45;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function easeDropBounce(t: number, amp = 0.055): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < 0.72) return easeInCubic(t / 0.72);
  const b = (t - 0.72) / 0.28;
  return 1 - Math.sin(b * Math.PI) * Math.exp(-b * 2.9) * amp;
}

// ---------- Procedural Textures ----------

function createWoodGrainTexture(baseHex: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.08) * 18;
    const alpha = 0.06 + (Math.sin(y * 0.23 + wave * 0.05) + 1) * 0.045;
    ctx.fillStyle = y % 4 === 0 ? `rgba(25,12,4,${alpha.toFixed(3)})` : `rgba(255,220,175,${(alpha * 0.55).toFixed(3)})`;
    ctx.fillRect(0, y, 256, 2);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDisplayScreenTexture(
  bgHex: string,
  accentHex: string,
  mainText: string,
  subText?: string
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 320);
  grad.addColorStop(0, accentHex + "44");
  grad.addColorStop(0.55, bgHex);
  grad.addColorStop(1, "#020617");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle concentric dial rings
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.45;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(256, 256, 200, 0, Math.PI * 2);
  ctx.stroke();

  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(256, 256, 178, -Math.PI * 0.5, Math.PI * 0.92);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Main display text (e.g. "10:09")
  ctx.fillStyle = "#f8fafc";
  ctx.font = "700 116px system-ui, -apple-system, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(mainText.slice(0, 10), 256, subText ? 236 : 256);

  if (subText) {
    ctx.fillStyle = accentHex;
    ctx.font = "600 32px ui-monospace, monospace";
    ctx.fillText(subText.slice(0, 22), 256, 326);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createRadialShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 124);
  grad.addColorStop(0, "rgba(0,0,0,0.62)");
  grad.addColorStop(0.6, "rgba(0,0,0,0.26)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDome(topHex: string, horizonHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      horizonColor: { value: new THREE.Color(horizonHex) },
      bottomColor: { value: new THREE.Color(horizonHex).multiplyScalar(0.5) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos + vec3(0.0, 2.0, 0.0)).y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(max(h, 0.0), 0.6))
          : mix(horizonColor, bottomColor, pow(max(-h, 0.0), 0.7));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// ---------- Dynamic Primitive Geometry Factory ----------

function createPrimitiveGeometry(part: CgiBlueprintPart): THREE.BufferGeometry {
  const [wRaw, hRaw, dRaw] = part.dimensions;
  const w = Math.max(0.02, Math.abs(wRaw || 1));
  const h = Math.max(0.02, Math.abs(hRaw || 1));
  const d = Math.max(0.02, Math.abs(dRaw || 1));

  switch (part.primitive) {
    case "roundedBox": {
      const maxR = Math.min(w, h, d) * 0.45;
      const radius = Math.max(0.01, Math.min(maxR, part.param ?? maxR * 0.35));
      return new RoundedBoxGeometry(w, h, d, 3, radius);
    }
    case "cylinder": {
      return new THREE.CylinderGeometry(w, h, d, 28);
    }
    case "sphere": {
      const geo = new THREE.SphereGeometry(w, 28, 22);
      if (Math.abs(h - w) > 0.01 || Math.abs(d - w) > 0.01) {
        geo.scale(1, h / w, d / w);
      }
      return geo;
    }
    case "torus": {
      const tube = Math.max(0.012, Math.min(w * 0.65, h));
      const tubularSegments = Math.max(16, Math.min(48, Math.round(d || 32)));
      return new THREE.TorusGeometry(w, tube, 16, tubularSegments);
    }
    case "cone": {
      return new THREE.ConeGeometry(w, h, 24);
    }
    case "plane": {
      return new THREE.PlaneGeometry(w, h);
    }
    case "extrudedFrame": {
      const wall = Math.max(0.04, Math.min(Math.min(w, h) * 0.42, part.param ?? Math.min(w, h) * 0.14));
      const outer = new THREE.Shape();
      const hw = w / 2;
      const hh = h / 2;
      const r = Math.min(hw, hh) * 0.22;
      outer.moveTo(-hw + r, -hh);
      outer.lineTo(hw - r, -hh);
      outer.quadraticCurveTo(hw, -hh, hw, -hh + r);
      outer.lineTo(hw, hh - r);
      outer.quadraticCurveTo(hw, hh, hw - r, hh);
      outer.lineTo(-hw + r, hh);
      outer.quadraticCurveTo(-hw, hh, -hw, hh - r);
      outer.lineTo(-hw, -hh + r);
      outer.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

      const hole = new THREE.Path();
      const ihw = Math.max(0.05, hw - wall);
      const ihh = Math.max(0.05, hh - wall);
      const ir = Math.min(ihw, ihh) * 0.18;
      hole.moveTo(-ihw + ir, -ihh);
      hole.lineTo(ihw - ir, -ihh);
      hole.quadraticCurveTo(ihw, -ihh, ihw, -ihh + ir);
      hole.lineTo(ihw, ihh - ir);
      hole.quadraticCurveTo(ihw, ihh, ihw - ir, ihh);
      hole.lineTo(-ihw + ir, ihh);
      hole.quadraticCurveTo(-ihw, ihh, -ihw, ihh - ir);
      hole.lineTo(-ihw, -ihh + ir);
      hole.quadraticCurveTo(-ihw, -ihh, -ihw + ir, -ihh);
      outer.holes.push(hole);

      const geo = new THREE.ExtrudeGeometry(outer, {
        depth: d,
        bevelEnabled: true,
        bevelThickness: Math.min(0.04, d * 0.15),
        bevelSize: Math.min(0.03, wall * 0.18),
        bevelSegments: 2,
      });
      geo.center();
      return geo;
    }
    case "box":
    default:
      return new THREE.BoxGeometry(w, h, d);
  }
}

// ---------- PBR Material Factory ----------

function createPartMaterial(
  part: CgiBlueprintPart,
  accentHex: string,
  disposables: Array<{ dispose: () => void }>
): THREE.Material {
  const kind: CgiMaterialKind = part.material || "metallic";

  if (part.displayText) {
    const tex = createDisplayScreenTexture(
      part.color || "#020617",
      accentHex || "#38bdf8",
      part.displayText,
      part.displaySubtext
    );
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: new THREE.Color("#ffffff"),
      emissiveIntensity: part.emissiveIntensity ?? 1.25,
      roughness: 0.18,
      metalness: 0.1,
      side: THREE.DoubleSide,
    });
    disposables.push(tex, mat);
    return mat;
  }

  switch (kind) {
    case "glass": {
      const mat = new THREE.MeshPhysicalMaterial({
        color: part.color,
        metalness: part.metalness ?? 0.18,
        roughness: part.roughness ?? 0.06,
        transmission: 0.35,
        transparent: true,
        opacity: part.opacity ?? 0.45,
        ior: 1.5,
        side: part.primitive === "plane" ? THREE.DoubleSide : THREE.FrontSide,
      });
      disposables.push(mat);
      return mat;
    }
    case "emissive": {
      const mat = new THREE.MeshStandardMaterial({
        color: part.color,
        emissive: new THREE.Color(part.color),
        emissiveIntensity: part.emissiveIntensity ?? 2.4,
        roughness: 0.25,
        metalness: 0.2,
        side: part.primitive === "plane" ? THREE.DoubleSide : THREE.FrontSide,
      });
      disposables.push(mat);
      return mat;
    }
    case "rubber": {
      const mat = new THREE.MeshStandardMaterial({
        color: part.color,
        roughness: part.roughness ?? 0.88,
        metalness: part.metalness ?? 0.06,
      });
      disposables.push(mat);
      return mat;
    }
    case "wood": {
      const tex = createWoodGrainTexture(part.color || "#8b5a2b");
      const mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: part.roughness ?? 0.72,
        metalness: part.metalness ?? 0.04,
      });
      disposables.push(tex, mat);
      return mat;
    }
    case "matte": {
      const mat = new THREE.MeshStandardMaterial({
        color: part.color,
        roughness: part.roughness ?? 0.76,
        metalness: part.metalness ?? 0.1,
        side: part.primitive === "plane" ? THREE.DoubleSide : THREE.FrontSide,
      });
      disposables.push(mat);
      return mat;
    }
    case "metallic":
    default: {
      const mat = new THREE.MeshPhysicalMaterial({
        color: part.color,
        metalness: part.metalness ?? 0.86,
        roughness: part.roughness ?? 0.22,
        clearcoat: 0.45,
        clearcoatRoughness: 0.18,
        side: part.primitive === "plane" ? THREE.DoubleSide : THREE.FrontSide,
      });
      disposables.push(mat);
      return mat;
    }
  }
}

// ---------- Universal Blueprint Mesh Builder ----------

export function buildUniversalBlueprintRig(
  blueprint: CgiUniversalBlueprint,
  config: CgiSceneConfig
): CgiUniversalRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  const parts: CgiUniversalPartRuntime[] = [];

  const stages = blueprint.stages || [];
  const deg2rad = Math.PI / 180;

  stages.forEach((stage, stageIdx) => {
    const stageParts = stage.parts || [];
    const span = Math.max(0.25, stage.endSec - stage.startSec);
    const isShellStage = stageIdx >= stages.length - 2;
    const defaultSound: CgiSnapKind =
      stage.soundKind ||
      (blueprint.soundTheme === "studio"
        ? "precision"
        : blueprint.soundTheme === "construction"
        ? "hydraulic"
        : blueprint.soundTheme === "cyber"
        ? "cyber"
        : "shell");

    stageParts.forEach((partDef, pIdx) => {
      const geo = createPrimitiveGeometry(partDef);
      const mat = createPartMaterial(partDef, config.accentColor, disposables);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.castShadow = partDef.material !== "glass" && partDef.primitive !== "plane";
      mesh.receiveShadow = true;

      const basePos = new THREE.Vector3(
        partDef.position[0] || 0,
        partDef.position[1] || 0,
        partDef.position[2] || 0
      );
      const rx = (partDef.rotation?.[0] ?? 0) * deg2rad;
      const ry = (partDef.rotation?.[1] ?? 0) * deg2rad;
      const rz = (partDef.rotation?.[2] ?? 0) * deg2rad;
      const baseRot = new THREE.Euler(rx, ry, rz);

      mesh.position.copy(basePos);
      mesh.rotation.copy(baseRot);
      root.add(mesh);
      disposables.push(geo);

      const delayWithinStage =
        stageParts.length > 1 ? (pIdx / stageParts.length) * span * 0.36 : 0;

      parts.push({
        part: partDef,
        mesh,
        basePos,
        baseRot,
        stageStart: stage.startSec,
        stageEnd: stage.endSec,
        delayWithinStage,
        sparkColor: stage.sparkColor || config.accentColor || "#ffd166",
        soundKind: defaultSound,
        locked: false,
        isShellStage,
      });
    });
  });

  // Compute exact bounding box at fully assembled pose for automatic camera framing!
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root);
  if (box.isEmpty()) {
    box.set(new THREE.Vector3(-2, 0, -2), new THREE.Vector3(2, 3, 2));
  }
  const boundsSize = new THREE.Vector3();
  const boundsCenter = new THREE.Vector3();
  box.getSize(boundsSize);
  box.getCenter(boundsCenter);
  const sphere = new THREE.Sphere();
  box.getBoundingSphere(sphere);
  const boundsRadius = Math.max(1.2, sphere.radius);

  // Subtle grounded contact shadow scaled proportionally to subject footprint
  const shadowTex = createRadialShadowTexture();
  const shadowSize = Math.max(2.4, Math.max(boundsSize.x, boundsSize.z) * 1.45);
  const shadowGeo = new THREE.PlaneGeometry(shadowSize, shadowSize);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: blueprint.hoverAfterAssembly ? 0.42 : 0.68,
  });
  const contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadowMesh.position.set(
    boundsCenter.x,
    blueprint.environmentType === "studioPedestal" ? 0.62 : 0.02,
    boundsCenter.z
  );
  root.add(contactShadowMesh);
  disposables.push(shadowTex, shadowGeo, shadowMat);

  return {
    root,
    parts,
    boundsCenter,
    boundsSize,
    boundsRadius,
    turntable: Boolean(blueprint.turntable),
    hoverAfterAssembly: Boolean(blueprint.hoverAfterAssembly),
    contactShadowMesh,
    disposables,
  };
}

// ---------- Universal Environment Builders ----------

export function buildUniversalEnvironment(
  config: CgiSceneConfig,
  envType: CgiEnvironmentType,
  subjectRadius = 4
): CgiUniversalEnvironmentRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();

  // Sky gradient dome
  const skyGeo = new THREE.SphereGeometry(220, 32, 20);
  const skyMat = createSkyDome(config.skyTopHex, config.skyHorizonHex);
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);
  disposables.push(skyGeo, skyMat);

  if (envType === "studioPedestal") {
    // Seamless luxury obsidian studio floor + rotating brushed-slate circular pedestal
    const floorGeo = new THREE.PlaneGeometry(240, 240);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: "#090e1a",
      roughness: 0.42,
      metalness: 0.36,
    });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.receiveShadow = true;
    group.add(floor);
    disposables.push(floorGeo, floorMat);

    const pedR = Math.max(2.6, Math.min(9.0, subjectRadius * 1.15));
    const pedGeo = new THREE.CylinderGeometry(pedR, pedR * 1.08, 0.6, 56);
    const pedMat = new THREE.MeshStandardMaterial({
      color: "#111827",
      metalness: 0.65,
      roughness: 0.24,
    });
    const pedestal = new THREE.Mesh(pedGeo, pedMat);
    pedestal.position.y = 0.3;
    pedestal.receiveShadow = true;
    group.add(pedestal);
    disposables.push(pedGeo, pedMat);

    const ringGeo = new THREE.TorusGeometry(pedR * 0.99, 0.045, 14, 64);
    ringGeo.rotateX(Math.PI / 2);
    const ringMat = new THREE.MeshStandardMaterial({
      color: config.accentColor,
      emissive: new THREE.Color(config.accentColor),
      emissiveIntensity: 2.8,
    });
    const pedestalRing = new THREE.Mesh(ringGeo, ringMat);
    pedestalRing.position.y = 0.6;
    group.add(pedestalRing);
    disposables.push(ringGeo, ringMat);

    return { group, environmentType: envType, pedestalRing, disposables };
  }

  if (envType === "architecturalPlot") {
    // Landscaped sunlit architectural plot + subtle CAD grid overlay
    const lawnGeo = new THREE.PlaneGeometry(260, 260);
    lawnGeo.rotateX(-Math.PI / 2);
    const lawnMat = new THREE.MeshStandardMaterial({
      color: config.groundHex || "#4d6b45",
      roughness: 0.94,
      metalness: 0.0,
    });
    const lawn = new THREE.Mesh(lawnGeo, lawnMat);
    lawn.receiveShadow = true;
    group.add(lawn);
    disposables.push(lawnGeo, lawnMat);

    const padSize = Math.max(18, subjectRadius * 2.6);
    const gridHelper = new THREE.GridHelper(padSize, 24, "#cbd5e1", "#64748b");
    gridHelper.position.y = 0.025;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.26;
    group.add(gridHelper);
    disposables.push(gridHelper.geometry);

    // Horizon sun disc
    const sunGeo = new THREE.SphereGeometry(8, 18, 18);
    const sunMat = new THREE.MeshBasicMaterial({ color: "#ffe9be" });
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(95, 34, -95);
    group.add(sun);
    disposables.push(sunGeo, sunMat);

    // Subtle distant low hills
    const hillMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(config.fogHex).multiplyScalar(0.76),
      roughness: 0.96,
    });
    const coneGeo = new THREE.ConeGeometry(1, 1, 7);
    disposables.push(hillMat, coneGeo);
    for (let i = 0; i < 16; i++) {
      const h = 8 + (i % 4) * 5.5;
      const r = 18 + (i % 3) * 8;
      const peak = new THREE.Mesh(coneGeo, hillMat);
      peak.scale.set(r, h, r);
      const angle = (i / 16) * Math.PI * 2;
      peak.position.set(Math.cos(angle) * 95, h * 0.35 - 1, Math.sin(angle) * 95);
      group.add(peak);
    }

    return { group, environmentType: envType, gridHelper, disposables };
  }

  // cyberGrid floating stage
  const cyberFloorGeo = new THREE.PlaneGeometry(240, 240);
  cyberFloorGeo.rotateX(-Math.PI / 2);
  const cyberFloorMat = new THREE.MeshStandardMaterial({
    color: "#050914",
    metalness: 0.55,
    roughness: 0.28,
  });
  const cyberFloor = new THREE.Mesh(cyberFloorGeo, cyberFloorMat);
  cyberFloor.receiveShadow = true;
  group.add(cyberFloor);
  disposables.push(cyberFloorGeo, cyberFloorMat);

  const gridSize = Math.max(40, subjectRadius * 8);
  const gridHelper = new THREE.GridHelper(
    gridSize,
    40,
    new THREE.Color(config.accentColor || "#00f0ff"),
    new THREE.Color("#1e3a5f")
  );
  gridHelper.position.y = 0.03;
  group.add(gridHelper);
  disposables.push(gridHelper.geometry);

  const ringGeo = new THREE.TorusGeometry(Math.max(2.6, subjectRadius * 1.1), 0.04, 12, 64);
  ringGeo.rotateX(Math.PI / 2);
  const ringMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    emissive: new THREE.Color(config.accentColor),
    emissiveIntensity: 3.0,
  });
  const pedestalRing = new THREE.Mesh(ringGeo, ringMat);
  pedestalRing.position.y = 0.08;
  group.add(pedestalRing);
  disposables.push(ringGeo, ringMat);

  return { group, environmentType: envType, pedestalRing, gridHelper, disposables };
}

// ---------- Universal Timeline Animation Applicator ----------

export function applyUniversalTimeline(
  rig: CgiUniversalRig,
  timeSec: number,
  dt: number,
  snapState: CgiUniversalSnapState | null,
  sparks: CgiSparkSystem | null,
  onSnapAudio?: (kind: CgiSnapKind, shellSwell?: boolean) => void
): { speedFactor: number; allLocked: boolean } {
  const t = Math.max(0, Math.min(CGI_TIMELINE_DURATION, timeSec));
  const dropSpan = Math.max(4.5, rig.boundsRadius * 1.85);
  let lockedCount = 0;

  for (let i = 0; i < rig.parts.length; i++) {
    const item = rig.parts[i];
    const start = item.stageStart + item.delayWithinStage;
    const dur = Math.max(0.55, Math.min(1.65, item.stageEnd - start));
    const p = clamp01((t - start) / dur);

    if (p <= 0) {
      item.mesh.visible = false;
      item.locked = false;
      continue;
    }

    item.mesh.visible = true;
    const anim = item.part.entryAnimation || "dropFromSky";
    const bx = item.basePos.x;
    const by = item.basePos.y;
    const bz = item.basePos.z;

    let rx = item.baseRot.x;
    let ry = item.baseRot.y;
    let rz = item.baseRot.z;
    let px = bx;
    let py = by;
    let pz = bz;
    let s = 1;

    if (anim === "dropFromSky") {
      const e = easeDropBounce(p, 0.06);
      py = by + dropSpan * (1 - e);
    } else if (anim === "riseFromGround") {
      const e = easeDropBounce(p, 0.05);
      py = by - dropSpan * 0.55 * (1 - e);
    } else if (anim === "slideFromSides") {
      const e = easeDropBounce(p, 0.05);
      const axis = item.part.slideAxis ?? (Math.abs(bx) >= Math.abs(bz) ? "x" : "z");
      const sign =
        item.part.slideSign ??
        (axis === "x" ? (bx >= 0 ? 1 : -1) : bz >= 0 ? 1 : -1);
      const offset = dropSpan * 0.9 * (1 - e) * sign;
      if (axis === "x") px = bx + offset;
      else pz = bz + offset;
    } else if (anim === "spiralIn") {
      const e = easeOutBack(clamp01(p));
      const inv = 1 - clamp01(p);
      const theta = inv * Math.PI * 2.2;
      const rad = dropSpan * 0.65 * inv;
      px = bx + Math.cos(theta) * rad;
      pz = bz + Math.sin(theta) * rad;
      py = by + dropSpan * 0.4 * inv;
      ry = item.baseRot.y + theta * 0.35;
      s = Math.max(0.25, Math.min(1.08, e));
    } else {
      // zoomSnap
      const e = easeOutBack(p);
      s = Math.max(0.05, e);
    }

    // Continuous spin after lock (e.g., drone rotors!)
    if (p >= 0.72 && item.part.spinAfterLock) {
      const spinTime = t - (start + dur * 0.72);
      const delta = spinTime * item.part.spinAfterLock.speed;
      if (item.part.spinAfterLock.axis === "x") rx += delta;
      else if (item.part.spinAfterLock.axis === "z") rz += delta;
      else ry += delta;
    }

    item.mesh.position.set(px, py, pz);
    item.mesh.rotation.set(rx, ry, rz);
    item.mesh.scale.setScalar(s);

    const isLocked = p >= 0.74;
    if (isLocked) lockedCount++;

    if (snapState && isLocked && !snapState.partLocked[i]) {
      snapState.partLocked[i] = true;
      item.locked = true;
      if (sparks) {
        sparks.emit(item.basePos, 18, item.sparkColor, Math.min(1.3, 0.55 + rig.boundsRadius * 0.08));
      }
      if (item.isShellStage && !snapState.shellSwellPlayed) {
        snapState.shellSwellPlayed = true;
        onSnapAudio?.(item.soundKind, true);
      } else {
        onSnapAudio?.(item.soundKind, false);
      }
    }
  }

  // Smooth showcase turntable rotation
  if (rig.turntable) {
    rig.root.rotation.y += dt * 0.38;
  } else {
    rig.root.rotation.y = 0;
  }

  // Gentle hover once all parts are assembled (e.g. drones)
  const allLocked = rig.parts.length > 0 && lockedCount >= rig.parts.length;
  if (rig.hoverAfterAssembly) {
    const hoverAmp = allLocked ? 0.22 : 0.08;
    rig.root.position.y = Math.sin(t * 2.8) * hoverAmp;
  } else {
    rig.root.position.y = 0;
  }

  const speedFactor = allLocked ? 0.85 : 0.35 + (lockedCount / Math.max(1, rig.parts.length)) * 0.45;
  return { speedFactor, allLocked };
}
