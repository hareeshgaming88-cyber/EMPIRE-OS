import * as THREE from "three";
import {
  CgiSceneConfig,
  CGI_TIMELINE_DURATION,
} from "./cgiTypes";

export interface CgiVehicleRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  wheels: THREE.Object3D[];
  wheelBaseYs: number[];
  wheelRadii: number[];
  wheelDropOffsets: number[];
  wheelPositions: THREE.Vector3[];
  interiorGroup: THREE.Group;
  interiorPieces: Array<{ obj: THREE.Object3D; baseY: number; delay: number; dropOffset: number }>;
  bodyShellGroup: THREE.Group;
  bodyShellBaseY: number;
  bodyShellDropOffset: number;
  headlightMaterials: THREE.MeshStandardMaterial[];
  taillightMaterials: THREE.MeshStandardMaterial[];
  paintMaterials: THREE.MeshStandardMaterial[];
  accentMaterials: THREE.MeshStandardMaterial[];
  exhaustOrigins: THREE.Vector3[];
  contactShadowMesh: THREE.Mesh;
  disposables: Array<{ dispose: () => void }>;
}

export interface CgiEnvironmentRig {
  group: THREE.Group;
  roadMaterial: THREE.MeshStandardMaterial;
  roadTexture: THREE.CanvasTexture;
  shoulderMarkers: THREE.InstancedMesh;
  speedLines: THREE.LineSegments;
  skyMesh: THREE.Mesh;
  mountainGroup: THREE.Group;
  rainPoints: THREE.Points | null;
  lampPosts: THREE.Group | null;
  disposables: Array<{ dispose: () => void }>;
}

export interface CgiSparkSystem {
  points: THREE.Points;
  emit: (origin: THREE.Vector3, count: number, colorHex?: string, intensity?: number) => void;
  update: (dt: number, roadScrollSpeed: number) => void;
  reset: () => void;
  dispose: () => void;
}

export interface CgiExhaustSystem {
  points: THREE.Points;
  update: (dt: number, origins: THREE.Vector3[], worldRoot: THREE.Object3D, activeStrength: number, roadSpeed: number) => void;
  reset: () => void;
  dispose: () => void;
}

export interface CgiTimelineSnapEvents {
  wheelSnapped: boolean[];
  interiorSnapped: boolean;
  shellStarted: boolean;
  shellSnapped: boolean;
}

export function createCgiSnapEvents(wheelCount: number): CgiTimelineSnapEvents {
  return {
    wheelSnapped: new Array(wheelCount).fill(false),
    interiorSnapped: false,
    shellStarted: false,
    shellSnapped: false,
  };
}

// ---------- Easing Helpers ----------
function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeInCubic(t: number): number {
  return t * t * t;
}

function easeOutCubic(t: number): number {
  const f = 1 - t;
  return 1 - f * f * f;
}

/**
 * Smooth heavy drop with crisp micro-bounce physics when locking into place.
 */
function easeDropWithMicroBounce(t: number, bounceAmp = 0.045): number {
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < 0.72) {
    const p = t / 0.72;
    return easeInCubic(p);
  }
  const b = (t - 0.72) / 0.28;
  // Overshoot slightly upward then settle smoothly to 1
  return 1 - Math.sin(b * Math.PI) * Math.exp(-b * 2.8) * bounceAmp;
}

// ---------- Procedural Canvas Textures ----------

function createAsphaltTexture(
  roadHex: string,
  stripeHex: string,
  isWet: boolean,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = roadHex;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Subtle asphalt aggregate grain
  for (let i = 0; i < 9500; i++) {
    const x = Math.random() * canvas.width;
    const y = Math.random() * canvas.height;
    const alpha = Math.random() * (isWet ? 0.14 : 0.11);
    const shade = Math.random() > 0.5 ? 255 : 0;
    ctx.fillStyle = `rgba(${shade},${shade},${shade},${alpha.toFixed(3)})`;
    const sz = Math.random() < 0.85 ? 2 : 3;
    ctx.fillRect(x, y, sz, sz);
  }

  // Subtle tire wear ruts
  ctx.fillStyle = isWet ? "rgba(0,0,0,0.22)" : "rgba(0,0,0,0.12)";
  ctx.fillRect(0, 118, canvas.width, 46);
  ctx.fillRect(0, 348, canvas.width, 46);

  if (isWet) {
    // Rainy specular longitudinal streaks
    for (let i = 0; i < 180; i++) {
      ctx.fillStyle = `rgba(120,210,255,${(0.02 + Math.random() * 0.05).toFixed(3)})`;
      ctx.fillRect(Math.random() * canvas.width, Math.random() * canvas.height, 40 + Math.random() * 90, 2);
    }
  }

  // Solid edge shoulder lines
  ctx.fillStyle = "rgba(240,244,248,0.72)";
  ctx.fillRect(0, 28, canvas.width, 10);
  ctx.fillRect(0, canvas.height - 38, canvas.width, 10);

  // Dashed center highway stripe
  ctx.fillStyle = stripeHex;
  const dashWidth = 110;
  const gap = 146;
  for (let x = 0; x < canvas.width; x += dashWidth + gap) {
    ctx.fillRect(x, canvas.height / 2 - 7, dashWidth, 14);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.repeat.set(9, 1);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(128, 64, 14, 128, 64, 118);
  grad.addColorStop(0, "rgba(0,0,0,0.68)");
  grad.addColorStop(0.55, "rgba(0,0,0,0.34)");
  grad.addColorStop(1, "rgba(0,0,0,0.0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.28, "rgba(255,220,120,0.92)");
  grad.addColorStop(0.6, "rgba(255,140,30,0.38)");
  grad.addColorStop(1, "rgba(255,80,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBusLiveryTexture(bodyHex: string, accentHex: string): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = bodyHex;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle metallic gradient band
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, "rgba(255,255,255,0.16)");
  g.addColorStop(0.5, "rgba(255,255,255,0.0)");
  g.addColorStop(1, "rgba(0,0,0,0.28)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Sweeping aero accent stripe
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(0, 178);
  ctx.bezierCurveTo(180, 174, 340, 148, 512, 118);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,0.6)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 196);
  ctx.bezierCurveTo(210, 190, 355, 168, 512, 140);
  ctx.stroke();

  // Minimalist graphic branding line
  ctx.fillStyle = "rgba(255,255,255,0.88)";
  ctx.font = "700 26px system-ui, sans-serif";
  ctx.fillText("EMPIRE EXPRESS", 42, 224);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDomeMaterial(topHex: string, horizonHex: string): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(topHex) },
      horizonColor: { value: new THREE.Color(horizonHex) },
      bottomColor: { value: new THREE.Color(horizonHex).multiplyScalar(0.55) },
      offset: { value: 4 },
      exponent: { value: 0.62 },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
        vec3 col = h >= 0.0
          ? mix(horizonColor, topColor, pow(max(h, 0.0), exponent))
          : mix(horizonColor, bottomColor, pow(max(-h, 0.0), 0.7));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

// ---------- Environment Builder ----------

export function buildCgiEnvironment(
  config: CgiSceneConfig,
  maxAnisotropy: number
): CgiEnvironmentRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const group = new THREE.Group();
  const isWet = config.lightingMood === "neon_rain" || config.lightingMood === "cyber_night";

  // Sky gradient dome
  const skyGeo = new THREE.SphereGeometry(220, 32, 20);
  const skyMat = createSkyDomeMaterial(config.skyTopHex, config.skyHorizonHex);
  const skyMesh = new THREE.Mesh(skyGeo, skyMat);
  group.add(skyMesh);
  disposables.push(skyGeo, skyMat);

  // Subtle glowing sun / moon disc aligned near key horizon
  const sunGeo = new THREE.SphereGeometry(9, 20, 20);
  const sunColor =
    config.lightingMood === "golden_hour"
      ? "#ffe2b0"
      : config.lightingMood === "daylight"
      ? "#fff9ea"
      : config.accentColor;
  const sunMat = new THREE.MeshBasicMaterial({ color: sunColor });
  const sunMesh = new THREE.Mesh(sunGeo, sunMat);
  sunMesh.position.set(110, config.lightingMood === "golden_hour" ? 28 : 48, -95);
  group.add(sunMesh);
  disposables.push(sunGeo, sunMat);

  // Terrain ground plane surrounding the highway
  const terrainGeo = new THREE.PlaneGeometry(360, 260);
  terrainGeo.rotateX(-Math.PI / 2);
  const terrainMat = new THREE.MeshStandardMaterial({
    color: config.groundHex,
    roughness: isWet ? 0.55 : 0.94,
    metalness: isWet ? 0.15 : 0.0,
  });
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.position.y = -0.025;
  terrainMesh.receiveShadow = true;
  group.add(terrainMesh);
  disposables.push(terrainGeo, terrainMat);

  // Scrolling highway asphalt surface
  const roadTexture = createAsphaltTexture(
    config.roadHex,
    config.stripeHex,
    isWet,
    maxAnisotropy
  );
  const roadGeo = new THREE.PlaneGeometry(190, 12.6);
  roadGeo.rotateX(-Math.PI / 2);
  const roadMaterial = new THREE.MeshStandardMaterial({
    map: roadTexture,
    roughness: isWet ? 0.24 : 0.78,
    metalness: isWet ? 0.35 : 0.08,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMaterial);
  roadMesh.position.y = 0;
  roadMesh.receiveShadow = true;
  group.add(roadMesh);
  disposables.push(roadTexture, roadGeo, roadMaterial);

  // Side steel guard rails
  const railGeo = new THREE.BoxGeometry(190, 0.28, 0.18);
  const railMat = new THREE.MeshStandardMaterial({
    color: "#6b7785",
    metalness: 0.72,
    roughness: 0.38,
  });
  const leftRail = new THREE.Mesh(railGeo, railMat);
  leftRail.position.set(0, 0.52, -6.55);
  const rightRail = new THREE.Mesh(railGeo, railMat);
  rightRail.position.set(0, 0.52, 6.55);
  group.add(leftRail, rightRail);
  disposables.push(railGeo, railMat);

  // Instanced roadside marker posts that scroll continuously past the vehicle
  const postCount = 38;
  const postGeo = new THREE.BoxGeometry(0.14, 0.9, 0.14);
  const postMat = new THREE.MeshStandardMaterial({
    color: isWet ? "#283548" : "#cbd5e1",
    emissive: isWet ? new THREE.Color(config.accentColor) : new THREE.Color("#f59e0b"),
    emissiveIntensity: isWet ? 1.4 : 0.35,
    metalness: 0.4,
    roughness: 0.4,
  });
  const shoulderMarkers = new THREE.InstancedMesh(postGeo, postMat, postCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < postCount; i++) {
    const side = i % 2 === 0 ? -6.6 : 6.6;
    const x = -88 + Math.floor(i / 2) * 9.5;
    dummy.position.set(x, 0.45, side);
    dummy.updateMatrix();
    shoulderMarkers.setMatrixAt(i, dummy.matrix);
  }
  shoulderMarkers.instanceMatrix.needsUpdate = true;
  group.add(shoulderMarkers);
  disposables.push(postGeo, postMat);

  // Distant mountain / desert mesa / cyberpunk skyline silhouettes
  const mountainGroup = new THREE.Group();
  const silhouetteColor = new THREE.Color(config.fogHex).multiplyScalar(isWet ? 0.5 : 0.72);
  const mtnMat = new THREE.MeshStandardMaterial({
    color: silhouetteColor,
    roughness: 0.95,
    metalness: isWet ? 0.25 : 0.0,
  });
  disposables.push(mtnMat);

  if (config.environmentPreset === "neon_boulevard") {
    // Stylized city skyline blocks along horizon
    const bGeo = new THREE.BoxGeometry(1, 1, 1);
    const winEmissiveMat = new THREE.MeshBasicMaterial({
      color: config.accentColor,
      transparent: true,
      opacity: 0.65,
    });
    const stripGeo = new THREE.BoxGeometry(1.02, 0.04, 0.1);
    disposables.push(bGeo, winEmissiveMat, stripGeo);

    for (let i = 0; i < 34; i++) {
      const h = 8 + Math.sin(i * 1.7) * 6 + (i % 5) * 3.5;
      const w = 5 + (i % 4) * 2.5;
      const d = 5 + (i % 3) * 2.2;
      const x = -110 + i * 6.8;
      const z = i % 2 === 0 ? -38 - (i % 6) * 4 : -54 - (i % 4) * 5;
      const b = new THREE.Mesh(bGeo, mtnMat);
      b.scale.set(w, h, d);
      b.position.set(x, h / 2 - 0.1, z);
      mountainGroup.add(b);

      if (i % 2 === 0) {
        const s = new THREE.Mesh(stripGeo, winEmissiveMat);
        s.scale.set(w * 0.9, 0.35, 0.2);
        s.position.set(x, h * 0.72, z + d / 2 + 0.08);
        mountainGroup.add(s);
      }
    }
  } else {
    // Desert ridges & mountain peaks
    const coneGeo = new THREE.ConeGeometry(1, 1, 6);
    disposables.push(coneGeo);
    for (let i = 0; i < 24; i++) {
      const radius = 14 + (i % 5) * 6.5;
      const height = 10 + Math.abs(Math.sin(i * 1.37)) * 22;
      const peak = new THREE.Mesh(coneGeo, mtnMat);
      peak.scale.set(radius, height, radius * 0.85);
      peak.position.set(-125 + i * 11, height * 0.42 - 0.6, -58 - (i % 4) * 14);
      peak.rotation.y = i * 0.7;
      mountainGroup.add(peak);
    }
  }
  group.add(mountainGroup);

  // Subtle roadside highway lamps in neon/night modes
  let lampPosts: THREE.Group | null = null;
  if (isWet) {
    lampPosts = new THREE.Group();
    const poleGeo = new THREE.CylinderGeometry(0.08, 0.11, 6.2, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: "#1c2430", metalness: 0.8, roughness: 0.35 });
    const bulbGeo = new THREE.BoxGeometry(1.1, 0.12, 0.28);
    const bulbMat = new THREE.MeshStandardMaterial({
      color: "#d9fbff",
      emissive: new THREE.Color(config.accentColor),
      emissiveIntensity: 3.2,
    });
    disposables.push(poleGeo, poleMat, bulbGeo, bulbMat);
    for (let i = 0; i < 10; i++) {
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(poleGeo, poleMat);
      pole.position.y = 3.1;
      const arm = new THREE.Mesh(bulbGeo, bulbMat);
      arm.position.set(0, 6.15, 0.55);
      lamp.add(pole, arm);
      lamp.position.set(-72 + i * 16, 0, -7.2);
      lampPosts.add(lamp);
    }
    group.add(lampPosts);
  }

  // Motion-streak speed lines flanking the vehicle
  const lineCount = 44;
  const linePositions = new Float32Array(lineCount * 6);
  for (let i = 0; i < lineCount; i++) {
    const x = -28 + Math.random() * 56;
    const y = 0.35 + Math.random() * 4.8;
    const side = Math.random() > 0.5 ? 1 : -1;
    const z = side * (3.2 + Math.random() * 8.5);
    const len = 2.6 + Math.random() * 4.2;
    const idx = i * 6;
    linePositions[idx] = x;
    linePositions[idx + 1] = y;
    linePositions[idx + 2] = z;
    linePositions[idx + 3] = x - len;
    linePositions[idx + 4] = y;
    linePositions[idx + 5] = z;
  }
  const speedGeo = new THREE.BufferGeometry();
  speedGeo.setAttribute("position", new THREE.BufferAttribute(linePositions, 3));
  const speedMat = new THREE.LineBasicMaterial({
    color: isWet ? config.accentColor : "#fff6e5",
    transparent: true,
    opacity: isWet ? 0.36 : 0.22,
    depthWrite: false,
  });
  const speedLines = new THREE.LineSegments(speedGeo, speedMat);
  group.add(speedLines);
  disposables.push(speedGeo, speedMat);

  // Subtle neon rain particles for neon_rain mood
  let rainPoints: THREE.Points | null = null;
  if (config.lightingMood === "neon_rain") {
    const rainCount = 420;
    const rPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount; i++) {
      rPos[i * 3] = -26 + Math.random() * 52;
      rPos[i * 3 + 1] = Math.random() * 14;
      rPos[i * 3 + 2] = -14 + Math.random() * 28;
    }
    const rGeo = new THREE.BufferGeometry();
    rGeo.setAttribute("position", new THREE.BufferAttribute(rPos, 3));
    const rMat = new THREE.PointsMaterial({
      color: "#a8e6ff",
      size: 0.14,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
    });
    rainPoints = new THREE.Points(rGeo, rMat);
    group.add(rainPoints);
    disposables.push(rGeo, rMat);
  }

  return {
    group,
    roadMaterial,
    roadTexture,
    shoulderMarkers,
    speedLines,
    skyMesh,
    mountainGroup,
    rainPoints,
    lampPosts,
    disposables,
  };
}

// ---------- Shared Wheel Factory ----------

function createWheel(
  radius: number,
  width: number,
  rimColor: string,
  accentColor: string,
  disposables: Array<{ dispose: () => void }>
): THREE.Group {
  const wheel = new THREE.Group();

  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 28);
  tireGeo.rotateX(Math.PI / 2);
  const tireMat = new THREE.MeshStandardMaterial({
    color: "#1a1c20",
    roughness: 0.86,
    metalness: 0.08,
  });
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  wheel.add(tire);
  disposables.push(tireGeo, tireMat);

  // Subtle tread ring shoulders
  const sidewallGeo = new THREE.TorusGeometry(radius * 0.82, width * 0.09, 10, 24);
  const sidewallMat = new THREE.MeshStandardMaterial({
    color: "#22252b",
    roughness: 0.78,
    metalness: 0.12,
  });
  const swOuter = new THREE.Mesh(sidewallGeo, sidewallMat);
  swOuter.position.z = width * 0.44;
  const swInner = new THREE.Mesh(sidewallGeo, sidewallMat);
  swInner.position.z = -width * 0.44;
  wheel.add(swOuter, swInner);
  disposables.push(sidewallGeo, sidewallMat);

  // Polished chrome rim dish
  const rimGeo = new THREE.CylinderGeometry(radius * 0.62, radius * 0.62, width * 0.98, 22);
  rimGeo.rotateX(Math.PI / 2);
  const rimMat = new THREE.MeshStandardMaterial({
    color: rimColor,
    metalness: 0.92,
    roughness: 0.16,
  });
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheel.add(rim);
  disposables.push(rimGeo, rimMat);

  // 5-spoke chrome wheel face + glowing brake hub cap
  const spokeGeo = new THREE.BoxGeometry(radius * 0.96, radius * 0.13, width * 1.03);
  for (let i = 0; i < 5; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.z = (i * Math.PI) / 5;
    wheel.add(spoke);
  }
  disposables.push(spokeGeo);

  const hubGeo = new THREE.CylinderGeometry(radius * 0.18, radius * 0.18, width * 1.07, 16);
  hubGeo.rotateX(Math.PI / 2);
  const hubMat = new THREE.MeshStandardMaterial({
    color: accentColor,
    emissive: new THREE.Color(accentColor),
    emissiveIntensity: 0.55,
    metalness: 0.85,
    roughness: 0.22,
  });
  const hub = new THREE.Mesh(hubGeo, hubMat);
  wheel.add(hub);
  disposables.push(hubGeo, hubMat);

  return wheel;
}

// ---------- Vehicle 1: Modern Highway Coach Bus ----------

function buildBusAssembly(config: CgiSceneConfig): CgiVehicleRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const paintMaterials: THREE.MeshStandardMaterial[] = [];
  const accentMaterials: THREE.MeshStandardMaterial[] = [];
  const headlightMaterials: THREE.MeshStandardMaterial[] = [];
  const taillightMaterials: THREE.MeshStandardMaterial[] = [];

  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  const interiorGroup = new THREE.Group();
  const bodyShellGroup = new THREE.Group();
  root.add(chassisGroup, interiorGroup, bodyShellGroup);

  const wheelRadius = 0.58;
  const wheelWidth = 0.36;
  const axleXs = [3.05, -2.65];
  const axleZ = 1.18;

  // Materials
  const steelMat = new THREE.MeshStandardMaterial({
    color: config.chassisColor,
    metalness: 0.84,
    roughness: 0.36,
  });
  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: "#1a2028",
    metalness: 0.72,
    roughness: 0.45,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: config.interiorColor,
    roughness: 0.76,
    metalness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    emissive: new THREE.Color(config.accentColor),
    emissiveIntensity: 1.35,
    metalness: 0.4,
    roughness: 0.25,
  });
  const liveryTex = createBusLiveryTexture(config.bodyColor, config.accentColor);
  const bodyPaintMat = new THREE.MeshStandardMaterial({
    map: liveryTex,
    color: "#ffffff",
    metalness: 0.62,
    roughness: 0.22,
  });
  const bodySolidMat = new THREE.MeshStandardMaterial({
    color: config.bodyColor,
    metalness: 0.68,
    roughness: 0.2,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: config.windowTint,
    metalness: 0.2,
    roughness: 0.06,
    transmission: 0.38,
    transparent: true,
    opacity: 0.74,
    ior: 1.5,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: config.headlightColor,
    emissive: new THREE.Color(config.headlightColor),
    emissiveIntensity: 3.4,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: "#ff2a3c",
    emissive: new THREE.Color("#ff1f34"),
    emissiveIntensity: 2.8,
  });

  paintMaterials.push(bodySolidMat);
  accentMaterials.push(accentMat);
  headlightMaterials.push(headlightMat);
  taillightMaterials.push(taillightMat);
  disposables.push(
    steelMat,
    darkMetalMat,
    seatMat,
    accentMat,
    liveryTex,
    bodyPaintMat,
    bodySolidMat,
    glassMat,
    headlightMat,
    taillightMat
  );

  // ---- 1. CHASSIS FRAME (Visible from 0.0s) ----
  const railGeo = new THREE.BoxGeometry(9.2, 0.22, 0.16);
  const railL = new THREE.Mesh(railGeo, steelMat);
  railL.position.set(0, 0.64, -0.68);
  railL.castShadow = true;
  const railR = new THREE.Mesh(railGeo, steelMat);
  railR.position.set(0, 0.64, 0.68);
  railR.castShadow = true;
  chassisGroup.add(railL, railR);
  disposables.push(railGeo);

  // Cross-members
  const crossGeo = new THREE.BoxGeometry(0.22, 0.16, 1.54);
  for (let i = -4; i <= 4; i++) {
    const cm = new THREE.Mesh(crossGeo, steelMat);
    cm.position.set(i * 1.05, 0.64, 0);
    chassisGroup.add(cm);
  }
  disposables.push(crossGeo);

  // Chassis structural floor deck
  const deckGeo = new THREE.BoxGeometry(9.3, 0.1, 2.38);
  const deck = new THREE.Mesh(deckGeo, darkMetalMat);
  deck.position.set(0, 0.78, 0);
  deck.receiveShadow = true;
  deck.castShadow = true;
  chassisGroup.add(deck);
  disposables.push(deckGeo);

  // Axles & air suspension struts
  const axleGeo = new THREE.CylinderGeometry(0.085, 0.085, axleZ * 2 + 0.1, 14);
  axleGeo.rotateX(Math.PI / 2);
  const strutGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.34, 12);
  axleXs.forEach((ax) => {
    const axle = new THREE.Mesh(axleGeo, darkMetalMat);
    axle.position.set(ax, wheelRadius, 0);
    chassisGroup.add(axle);

    [-0.78, 0.78].forEach((sz) => {
      const strut = new THREE.Mesh(strutGeo, accentMat);
      strut.position.set(ax, 0.68, sz);
      chassisGroup.add(strut);
    });
  });
  disposables.push(axleGeo, strutGeo);

  // Underbody battery / diesel powerpack
  const packGeo = new THREE.BoxGeometry(2.6, 0.28, 1.55);
  const pack = new THREE.Mesh(packGeo, darkMetalMat);
  pack.position.set(0.2, 0.52, 0);
  chassisGroup.add(pack);
  disposables.push(packGeo);

  // ---- 2. WHEELS (Drop 2.0s - 4.2s) ----
  const wheels: THREE.Object3D[] = [];
  const wheelBaseYs: number[] = [];
  const wheelRadii: number[] = [];
  const wheelDropOffsets: number[] = [];
  const wheelPositions: THREE.Vector3[] = [];
  const coords: Array<[number, number]> = [
    [axleXs[0], axleZ],
    [axleXs[0], -axleZ],
    [axleXs[1], axleZ],
    [axleXs[1], -axleZ],
  ];
  coords.forEach(([x, z]) => {
    const w = createWheel(wheelRadius, wheelWidth, config.rimColor, config.accentColor, disposables);
    w.position.set(x, wheelRadius, z);
    root.add(w);
    wheels.push(w);
    wheelBaseYs.push(wheelRadius);
    wheelRadii.push(wheelRadius);
    wheelDropOffsets.push(5.2);
    wheelPositions.push(new THREE.Vector3(x, wheelRadius, z));
  });

  // ---- 3. INTERIOR (Drop 4.2s - 6.8s) ----
  const interiorPieces: Array<{ obj: THREE.Object3D; baseY: number; delay: number; dropOffset: number }> = [];
  const cushionGeo = new THREE.BoxGeometry(0.46, 0.14, 0.44);
  const backrestGeo = new THREE.BoxGeometry(0.12, 0.68, 0.44);
  const headrestGeo = new THREE.BoxGeometry(0.1, 0.16, 0.28);
  disposables.push(cushionGeo, backrestGeo, headrestGeo);

  // 7 rows of dual passenger seats
  for (let r = 0; r < 7; r++) {
    const rowGroup = new THREE.Group();
    const rx = 2.6 - r * 0.96;
    [-0.74, -0.24, 0.24, 0.74].forEach((sz, idx) => {
      if (idx === 1 || idx === 2) {
        // Leave central aisle gap
        const offset = idx === 1 ? -0.44 : 0.44;
        const c = new THREE.Mesh(cushionGeo, seatMat);
        c.position.set(rx, 0.22, offset);
        const b = new THREE.Mesh(backrestGeo, seatMat);
        b.position.set(rx - 0.2, 0.56, offset);
        const h = new THREE.Mesh(headrestGeo, accentMat);
        h.position.set(rx - 0.22, 0.96, offset);
        rowGroup.add(c, b, h);
        return;
      }
      const zPos = idx === 0 ? -0.94 : 0.94;
      const c = new THREE.Mesh(cushionGeo, seatMat);
      c.position.set(rx, 0.22, zPos);
      const b = new THREE.Mesh(backrestGeo, seatMat);
      b.position.set(rx - 0.2, 0.56, zPos);
      const h = new THREE.Mesh(headrestGeo, accentMat);
      h.position.set(rx - 0.22, 0.96, zPos);
      rowGroup.add(c, b, h);
    });
    const baseY = 0.84;
    rowGroup.position.y = baseY;
    interiorGroup.add(rowGroup);
    interiorPieces.push({ obj: rowGroup, baseY, delay: r * 0.09, dropOffset: 5.8 });
  }

  // Driver cockpit dashboard & steering wheel
  const dashGroup = new THREE.Group();
  const dashGeo = new THREE.BoxGeometry(0.95, 0.72, 2.2);
  const dash = new THREE.Mesh(dashGeo, darkMetalMat);
  dash.position.set(3.85, 0.36, 0);
  const consoleScreenGeo = new THREE.BoxGeometry(0.08, 0.22, 0.6);
  const consoleScreen = new THREE.Mesh(consoleScreenGeo, accentMat);
  consoleScreen.position.set(3.4, 0.64, 0.52);
  const wheelRingGeo = new THREE.TorusGeometry(0.22, 0.032, 10, 20);
  const steering = new THREE.Mesh(wheelRingGeo, steelMat);
  steering.position.set(3.38, 0.68, -0.58);
  steering.rotation.y = Math.PI / 2;
  steering.rotation.z = 0.35;
  dashGroup.add(dash, consoleScreen, steering);
  dashGroup.position.y = 0.84;
  interiorGroup.add(dashGroup);
  interiorPieces.push({ obj: dashGroup, baseY: 0.84, delay: 0.02, dropOffset: 6.2 });
  disposables.push(dashGeo, consoleScreenGeo, wheelRingGeo);

  // ---- 4. AERODYNAMIC BODY SHELL (Drop 6.8s - 9.5s) ----
  const bodyShellBaseY = 0;

  // Lower skirt body panels
  const lowerGeo = new THREE.BoxGeometry(9.65, 1.08, 2.52);
  const lowerSideMats = [
    bodySolidMat,
    bodySolidMat,
    bodySolidMat,
    darkMetalMat,
    bodyPaintMat,
    bodyPaintMat,
  ];
  const lowerShell = new THREE.Mesh(lowerGeo, lowerSideMats);
  lowerShell.position.set(0, 1.32, 0);
  lowerShell.castShadow = true;
  lowerShell.receiveShadow = true;
  bodyShellGroup.add(lowerShell);
  disposables.push(lowerGeo);

  // Curved aerodynamic roof cap
  const roofGeo = new THREE.BoxGeometry(9.4, 0.36, 2.48);
  const roof = new THREE.Mesh(roofGeo, bodySolidMat);
  roof.position.set(-0.08, 3.06, 0);
  roof.castShadow = true;
  bodyShellGroup.add(roof);
  disposables.push(roofGeo);

  // Roof HVAC sleek pod
  const hvacGeo = new THREE.BoxGeometry(3.4, 0.24, 1.48);
  const hvac = new THREE.Mesh(hvacGeo, darkMetalMat);
  hvac.position.set(-0.2, 3.3, 0);
  bodyShellGroup.add(hvac);
  disposables.push(hvacGeo);

  // Panoramic tinted glass wrap-around windows
  const sideGlassGeo = new THREE.BoxGeometry(9.0, 1.12, 2.44);
  const sideGlass = new THREE.Mesh(sideGlassGeo, glassMat);
  sideGlass.position.set(0.05, 2.38, 0);
  bodyShellGroup.add(sideGlass);
  disposables.push(sideGlassGeo);

  // Sleek sloped windshield
  const windGeo = new THREE.BoxGeometry(0.14, 1.32, 2.38);
  const windshield = new THREE.Mesh(windGeo, glassMat);
  windshield.position.set(4.68, 2.34, 0);
  windshield.rotation.z = 0.2;
  bodyShellGroup.add(windshield);
  disposables.push(windGeo);

  // Structural corner pillars & mullions
  const pillarGeo = new THREE.BoxGeometry(0.24, 1.24, 2.53);
  [-4.65, -2.9, -0.8, 1.35, 3.55].forEach((px) => {
    const p = new THREE.Mesh(pillarGeo, bodySolidMat);
    p.position.set(px, 2.38, 0);
    bodyShellGroup.add(p);
  });
  disposables.push(pillarGeo);

  // Glowing side accent aero LED strips
  const stripGeo = new THREE.BoxGeometry(8.9, 0.06, 2.56);
  const strip = new THREE.Mesh(stripGeo, accentMat);
  strip.position.set(0.0, 1.72, 0);
  bodyShellGroup.add(strip);
  disposables.push(stripGeo);

  // Front LED headlights
  const hlGeo = new THREE.BoxGeometry(0.14, 0.16, 0.62);
  [-0.86, 0.86].forEach((hz) => {
    const hl = new THREE.Mesh(hlGeo, headlightMat);
    hl.position.set(4.84, 1.12, hz);
    bodyShellGroup.add(hl);
  });
  disposables.push(hlGeo);

  // Rear LED taillight bar
  const tlGeo = new THREE.BoxGeometry(0.12, 0.16, 2.28);
  const tl = new THREE.Mesh(tlGeo, taillightMat);
  tl.position.set(-4.84, 1.18, 0);
  bodyShellGroup.add(tl);
  disposables.push(tlGeo);

  // Side aerodynamic wing mirrors
  const mirrorGeo = new THREE.BoxGeometry(0.24, 0.42, 0.16);
  [-1.4, 1.4].forEach((mz) => {
    const m = new THREE.Mesh(mirrorGeo, bodySolidMat);
    m.position.set(4.35, 2.15, mz);
    bodyShellGroup.add(m);
  });
  disposables.push(mirrorGeo);

  // Contact shadow decal underneath vehicle
  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(11.4, 3.8);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.72,
  });
  const contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadowMesh.position.y = 0.015;
  root.add(contactShadowMesh);
  disposables.push(shadowTex, shadowGeo, shadowMat);

  return {
    root,
    chassisGroup,
    wheels,
    wheelBaseYs,
    wheelRadii,
    wheelDropOffsets,
    wheelPositions,
    interiorGroup,
    interiorPieces,
    bodyShellGroup,
    bodyShellBaseY,
    bodyShellDropOffset: 7.4,
    headlightMaterials,
    taillightMaterials,
    paintMaterials,
    accentMaterials,
    exhaustOrigins: [new THREE.Vector3(-4.85, 0.52, -0.7), new THREE.Vector3(-4.85, 0.52, 0.7)],
    contactShadowMesh,
    disposables,
  };
}

// ---------- Vehicle 2: Cyber Sports Car ----------

function buildSportsCarAssembly(config: CgiSceneConfig): CgiVehicleRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  const interiorGroup = new THREE.Group();
  const bodyShellGroup = new THREE.Group();
  root.add(chassisGroup, interiorGroup, bodyShellGroup);

  const wheelRadius = 0.42;
  const wheelWidth = 0.32;
  const axleXs = [1.55, -1.55];
  const axleZ = 1.02;

  const steelMat = new THREE.MeshStandardMaterial({
    color: config.chassisColor,
    metalness: 0.86,
    roughness: 0.3,
  });
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: config.bodyColor,
    metalness: 0.82,
    roughness: 0.14,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    emissive: new THREE.Color(config.accentColor),
    emissiveIntensity: 2.2,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: config.interiorColor,
    roughness: 0.65,
    metalness: 0.12,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: config.windowTint,
    metalness: 0.25,
    roughness: 0.05,
    transmission: 0.34,
    transparent: true,
    opacity: 0.78,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: config.headlightColor,
    emissive: new THREE.Color(config.headlightColor),
    emissiveIntensity: 3.8,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: "#ff1f4a",
    emissive: new THREE.Color("#ff1f4a"),
    emissiveIntensity: 3.4,
  });
  disposables.push(steelMat, bodyMat, accentMat, seatMat, glassMat, headlightMat, taillightMat);

  // Carbon monocoque chassis
  const panGeo = new THREE.BoxGeometry(4.5, 0.16, 1.88);
  const pan = new THREE.Mesh(panGeo, steelMat);
  pan.position.y = 0.36;
  pan.castShadow = true;
  chassisGroup.add(pan);
  disposables.push(panGeo);

  const railGeo = new THREE.BoxGeometry(4.2, 0.14, 0.18);
  [-0.74, 0.74].forEach((z) => {
    const r = new THREE.Mesh(railGeo, steelMat);
    r.position.set(0, 0.44, z);
    chassisGroup.add(r);
  });
  disposables.push(railGeo);

  const axleGeo = new THREE.CylinderGeometry(0.06, 0.06, axleZ * 2, 12);
  axleGeo.rotateX(Math.PI / 2);
  axleXs.forEach((ax) => {
    const a = new THREE.Mesh(axleGeo, steelMat);
    a.position.set(ax, wheelRadius, 0);
    chassisGroup.add(a);
  });
  disposables.push(axleGeo);

  // Wheels
  const wheels: THREE.Object3D[] = [];
  const wheelBaseYs: number[] = [];
  const wheelRadii: number[] = [];
  const wheelDropOffsets: number[] = [];
  const wheelPositions: THREE.Vector3[] = [];
  [
    [axleXs[0], axleZ],
    [axleXs[0], -axleZ],
    [axleXs[1], axleZ],
    [axleXs[1], -axleZ],
  ].forEach(([x, z]) => {
    const w = createWheel(wheelRadius, wheelWidth, config.rimColor, config.accentColor, disposables);
    w.position.set(x, wheelRadius, z);
    root.add(w);
    wheels.push(w);
    wheelBaseYs.push(wheelRadius);
    wheelRadii.push(wheelRadius);
    wheelDropOffsets.push(4.6);
    wheelPositions.push(new THREE.Vector3(x, wheelRadius, z));
  });

  // Interior bucket seats + futuristic cockpit
  const interiorPieces: Array<{ obj: THREE.Object3D; baseY: number; delay: number; dropOffset: number }> = [];
  const bucketGeo = new THREE.BoxGeometry(0.62, 0.2, 0.56);
  const backGeo = new THREE.BoxGeometry(0.16, 0.68, 0.52);
  [-0.46, 0.46].forEach((z, idx) => {
    const seat = new THREE.Group();
    const b = new THREE.Mesh(bucketGeo, seatMat);
    const bk = new THREE.Mesh(backGeo, seatMat);
    bk.position.set(-0.24, 0.36, 0);
    bk.rotation.z = 0.28;
    seat.add(b, bk);
    seat.position.set(-0.18, 0.5, z);
    interiorGroup.add(seat);
    interiorPieces.push({ obj: seat, baseY: 0.5, delay: idx * 0.14, dropOffset: 5.0 });
  });
  const dashGeo = new THREE.BoxGeometry(0.62, 0.4, 1.56);
  const dash = new THREE.Mesh(dashGeo, steelMat);
  dash.position.set(0.75, 0.66, 0);
  interiorGroup.add(dash);
  interiorPieces.push({ obj: dash, baseY: 0.66, delay: 0.25, dropOffset: 5.4 });
  disposables.push(bucketGeo, backGeo, dashGeo);

  // Sleek low-slung wedge body shell
  const mainBodyGeo = new THREE.BoxGeometry(4.76, 0.56, 2.08);
  const mainBody = new THREE.Mesh(mainBodyGeo, bodyMat);
  mainBody.position.set(0, 0.68, 0);
  mainBody.castShadow = true;
  bodyShellGroup.add(mainBody);
  disposables.push(mainBodyGeo);

  const noseGeo = new THREE.BoxGeometry(1.4, 0.34, 1.98);
  const nose = new THREE.Mesh(noseGeo, bodyMat);
  nose.position.set(1.9, 0.58, 0);
  nose.rotation.z = -0.18;
  bodyShellGroup.add(nose);
  disposables.push(noseGeo);

  const canopyGeo = new THREE.BoxGeometry(2.15, 0.5, 1.66);
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.position.set(-0.15, 1.12, 0);
  bodyShellGroup.add(canopy);
  disposables.push(canopyGeo);

  const wingGeo = new THREE.BoxGeometry(0.42, 0.08, 2.18);
  const wing = new THREE.Mesh(wingGeo, accentMat);
  wing.position.set(-2.22, 1.24, 0);
  bodyShellGroup.add(wing);
  const strutGeo = new THREE.BoxGeometry(0.18, 0.38, 0.08);
  [-0.65, 0.65].forEach((z) => {
    const s = new THREE.Mesh(strutGeo, steelMat);
    s.position.set(-2.16, 1.05, z);
    bodyShellGroup.add(s);
  });
  disposables.push(wingGeo, strutGeo);

  // Razor LED light bars
  const hlGeo = new THREE.BoxGeometry(0.1, 0.08, 1.72);
  const hl = new THREE.Mesh(hlGeo, headlightMat);
  hl.position.set(2.55, 0.54, 0);
  const tl = new THREE.Mesh(hlGeo, taillightMat);
  tl.position.set(-2.4, 0.78, 0);
  bodyShellGroup.add(hl, tl);
  disposables.push(hlGeo);

  // Side neon diffuser strips
  const skirtGeo = new THREE.BoxGeometry(3.8, 0.05, 2.12);
  const skirt = new THREE.Mesh(skirtGeo, accentMat);
  skirt.position.set(0, 0.42, 0);
  bodyShellGroup.add(skirt);
  disposables.push(skirtGeo);

  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(6.4, 3.2);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.76,
  });
  const contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadowMesh.position.y = 0.015;
  root.add(contactShadowMesh);
  disposables.push(shadowTex, shadowGeo, shadowMat);

  return {
    root,
    chassisGroup,
    wheels,
    wheelBaseYs,
    wheelRadii,
    wheelDropOffsets,
    wheelPositions,
    interiorGroup,
    interiorPieces,
    bodyShellGroup,
    bodyShellBaseY: 0,
    bodyShellDropOffset: 6.2,
    headlightMaterials: [headlightMat],
    taillightMaterials: [taillightMat],
    paintMaterials: [bodyMat],
    accentMaterials: [accentMat],
    exhaustOrigins: [new THREE.Vector3(-2.42, 0.42, -0.45), new THREE.Vector3(-2.42, 0.42, 0.45)],
    contactShadowMesh,
    disposables,
  };
}

// ---------- Vehicle 3: Heavy Cargo Truck ----------

function buildCargoTruckAssembly(config: CgiSceneConfig): CgiVehicleRig {
  const disposables: Array<{ dispose: () => void }> = [];
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  const interiorGroup = new THREE.Group();
  const bodyShellGroup = new THREE.Group();
  root.add(chassisGroup, interiorGroup, bodyShellGroup);

  const wheelRadius = 0.62;
  const wheelWidth = 0.42;
  const axleXs = [3.35, -1.8, -3.25];
  const axleZ = 1.2;

  const steelMat = new THREE.MeshStandardMaterial({
    color: config.chassisColor,
    metalness: 0.85,
    roughness: 0.42,
  });
  const cabMat = new THREE.MeshStandardMaterial({
    color: config.bodyColor,
    metalness: 0.56,
    roughness: 0.28,
  });
  const cargoMat = new THREE.MeshStandardMaterial({
    color: "#e2e8f0",
    metalness: 0.32,
    roughness: 0.45,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    emissive: new THREE.Color(config.accentColor),
    emissiveIntensity: 0.9,
  });
  const seatMat = new THREE.MeshStandardMaterial({
    color: config.interiorColor,
    roughness: 0.82,
  });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: config.windowTint,
    roughness: 0.08,
    metalness: 0.2,
    transparent: true,
    opacity: 0.78,
  });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: config.headlightColor,
    emissive: new THREE.Color(config.headlightColor),
    emissiveIntensity: 3.2,
  });
  const taillightMat = new THREE.MeshStandardMaterial({
    color: "#ff2a2a",
    emissive: new THREE.Color("#ff2a2a"),
    emissiveIntensity: 2.6,
  });
  disposables.push(steelMat, cabMat, cargoMat, accentMat, seatMat, glassMat, headlightMat, taillightMat);

  // Heavy-duty ladder frame
  const railGeo = new THREE.BoxGeometry(9.6, 0.28, 0.2);
  [-0.65, 0.65].forEach((z) => {
    const r = new THREE.Mesh(railGeo, steelMat);
    r.position.set(0, 0.72, z);
    r.castShadow = true;
    chassisGroup.add(r);
  });
  disposables.push(railGeo);

  const bedGeo = new THREE.BoxGeometry(9.6, 0.14, 2.4);
  const bed = new THREE.Mesh(bedGeo, steelMat);
  bed.position.set(0, 0.9, 0);
  chassisGroup.add(bed);
  disposables.push(bedGeo);

  const axleGeo = new THREE.CylinderGeometry(0.11, 0.11, axleZ * 2 + 0.1, 14);
  axleGeo.rotateX(Math.PI / 2);
  axleXs.forEach((ax) => {
    const a = new THREE.Mesh(axleGeo, steelMat);
    a.position.set(ax, wheelRadius, 0);
    chassisGroup.add(a);
  });
  disposables.push(axleGeo);

  // 6 heavy wheels
  const wheels: THREE.Object3D[] = [];
  const wheelBaseYs: number[] = [];
  const wheelRadii: number[] = [];
  const wheelDropOffsets: number[] = [];
  const wheelPositions: THREE.Vector3[] = [];
  axleXs.forEach((x) => {
    [axleZ, -axleZ].forEach((z) => {
      const w = createWheel(wheelRadius, wheelWidth, config.rimColor, config.accentColor, disposables);
      w.position.set(x, wheelRadius, z);
      root.add(w);
      wheels.push(w);
      wheelBaseYs.push(wheelRadius);
      wheelRadii.push(wheelRadius);
      wheelDropOffsets.push(5.4);
      wheelPositions.push(new THREE.Vector3(x, wheelRadius, z));
    });
  });

  // Interior cab seats & cargo pallet rack
  const interiorPieces: Array<{ obj: THREE.Object3D; baseY: number; delay: number; dropOffset: number }> = [];
  const seatGeo = new THREE.BoxGeometry(0.55, 0.85, 0.55);
  [-0.58, 0.58].forEach((z, idx) => {
    const s = new THREE.Mesh(seatGeo, seatMat);
    s.position.set(3.25, 1.4, z);
    interiorGroup.add(s);
    interiorPieces.push({ obj: s, baseY: 1.4, delay: idx * 0.12, dropOffset: 5.5 });
  });
  disposables.push(seatGeo);

  const crateGeo = new THREE.BoxGeometry(1.85, 1.5, 1.9);
  [-3.1, -0.8, 1.2].forEach((x, idx) => {
    const crate = new THREE.Mesh(crateGeo, idx === 1 ? accentMat : steelMat);
    crate.position.set(x, 1.72, 0);
    interiorGroup.add(crate);
    interiorPieces.push({ obj: crate, baseY: 1.72, delay: 0.2 + idx * 0.15, dropOffset: 6.2 });
  });
  disposables.push(crateGeo);

  // Armored truck cab + reinforced ribbed cargo container shell
  const cabGeo = new THREE.BoxGeometry(2.65, 2.38, 2.48);
  const cab = new THREE.Mesh(cabGeo, cabMat);
  cab.position.set(3.45, 2.18, 0);
  cab.castShadow = true;
  bodyShellGroup.add(cab);
  disposables.push(cabGeo);

  const windGeo = new THREE.BoxGeometry(0.14, 0.96, 2.28);
  const ws = new THREE.Mesh(windGeo, glassMat);
  ws.position.set(4.76, 2.55, 0);
  bodyShellGroup.add(ws);
  disposables.push(windGeo);

  const containerGeo = new THREE.BoxGeometry(6.75, 2.75, 2.56);
  const container = new THREE.Mesh(containerGeo, cargoMat);
  container.position.set(-1.55, 2.36, 0);
  container.castShadow = true;
  bodyShellGroup.add(container);
  disposables.push(containerGeo);

  const ribGeo = new THREE.BoxGeometry(0.18, 2.8, 2.64);
  for (let i = -3; i <= 3; i++) {
    const rib = new THREE.Mesh(ribGeo, cabMat);
    rib.position.set(-1.55 + i * 0.96, 2.36, 0);
    bodyShellGroup.add(rib);
  }
  disposables.push(ribGeo);

  const hlGeo = new THREE.BoxGeometry(0.14, 0.2, 0.62);
  [-0.82, 0.82].forEach((z) => {
    const h = new THREE.Mesh(hlGeo, headlightMat);
    h.position.set(4.78, 1.24, z);
    bodyShellGroup.add(h);
  });
  const tlGeo = new THREE.BoxGeometry(0.12, 0.22, 2.28);
  const tl = new THREE.Mesh(tlGeo, taillightMat);
  tl.position.set(-4.94, 1.22, 0);
  bodyShellGroup.add(tl);
  disposables.push(hlGeo, tlGeo);

  const shadowTex = createContactShadowTexture();
  const shadowGeo = new THREE.PlaneGeometry(11.6, 4.0);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.78,
  });
  const contactShadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadowMesh.position.y = 0.015;
  root.add(contactShadowMesh);
  disposables.push(shadowTex, shadowGeo, shadowMat);

  return {
    root,
    chassisGroup,
    wheels,
    wheelBaseYs,
    wheelRadii,
    wheelDropOffsets,
    wheelPositions,
    interiorGroup,
    interiorPieces,
    bodyShellGroup,
    bodyShellBaseY: 0,
    bodyShellDropOffset: 7.8,
    headlightMaterials: [headlightMat],
    taillightMaterials: [taillightMat],
    paintMaterials: [cabMat],
    accentMaterials: [accentMat],
    exhaustOrigins: [new THREE.Vector3(2.2, 3.35, -1.18), new THREE.Vector3(2.2, 3.35, 1.18)],
    contactShadowMesh,
    disposables,
  };
}

export function buildVehicleAssembly(config: CgiSceneConfig): CgiVehicleRig {
  if (config.vehicleType === "sports_car") return buildSportsCarAssembly(config);
  if (config.vehicleType === "cargo_truck") return buildCargoTruckAssembly(config);
  return buildBusAssembly(config);
}

// ---------- Golden Welding / Mechanical Spark Pool ----------

export function createCgiSparkSystem(maxParticles = 320): CgiSparkSystem {
  const positions = new Float32Array(maxParticles * 3);
  const colors = new Float32Array(maxParticles * 3);
  const velocities = new Float32Array(maxParticles * 3);
  const lifetimes = new Float32Array(maxParticles);
  const maxLifetimes = new Float32Array(maxParticles);

  for (let i = 0; i < maxParticles; i++) {
    positions[i * 3 + 1] = -999;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

  const tex = createGlowSpriteTexture();
  const mat = new THREE.PointsMaterial({
    size: 0.34,
    map: tex,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  let cursor = 0;
  const tempColor = new THREE.Color();

  const emit = (
    origin: THREE.Vector3,
    count: number,
    colorHex = "#ffcb4d",
    intensity = 1.0
  ) => {
    tempColor.set(colorHex);
    for (let i = 0; i < count; i++) {
      const idx = cursor % maxParticles;
      cursor++;

      positions[idx * 3] = origin.x + (Math.random() - 0.5) * 0.35;
      positions[idx * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.18;
      positions[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.35;

      const angle = Math.random() * Math.PI * 2;
      const speed = (2.2 + Math.random() * 5.2) * intensity;
      velocities[idx * 3] = Math.cos(angle) * speed - 1.5;
      velocities[idx * 3 + 1] = 2.0 + Math.random() * 4.5 * intensity;
      velocities[idx * 3 + 2] = Math.sin(angle) * speed;

      lifetimes[idx] = 0.001;
      maxLifetimes[idx] = 0.35 + Math.random() * 0.45;

      colors[idx * 3] = tempColor.r;
      colors[idx * 3 + 1] = tempColor.g;
      colors[idx * 3 + 2] = tempColor.b;
    }
    geo.attributes.position.needsUpdate = true;
    geo.attributes.color.needsUpdate = true;
  };

  const update = (dt: number, roadScrollSpeed: number) => {
    let dirty = false;
    for (let i = 0; i < maxParticles; i++) {
      if (lifetimes[i] <= 0) continue;
      lifetimes[i] += dt;
      if (lifetimes[i] >= maxLifetimes[i]) {
        lifetimes[i] = 0;
        positions[i * 3 + 1] = -999;
        dirty = true;
        continue;
      }
      const p = i * 3;
      velocities[p + 1] -= 13.5 * dt; // Gravity
      positions[p] += (velocities[p] - roadScrollSpeed * 0.42) * dt;
      positions[p + 1] += velocities[p + 1] * dt;
      positions[p + 2] += velocities[p + 2] * dt;
      if (positions[p + 1] < 0.04) {
        positions[p + 1] = 0.04;
        velocities[p + 1] = Math.abs(velocities[p + 1]) * 0.36;
        velocities[p] *= 0.65;
        velocities[p + 2] *= 0.65;
      }
      dirty = true;
    }
    if (dirty) {
      geo.attributes.position.needsUpdate = true;
    }
  };

  const reset = () => {
    for (let i = 0; i < maxParticles; i++) {
      lifetimes[i] = 0;
      positions[i * 3 + 1] = -999;
    }
    geo.attributes.position.needsUpdate = true;
  };

  const dispose = () => {
    geo.dispose();
    mat.dispose();
    tex.dispose();
  };

  return { points, emit, update, reset, dispose };
}

// ---------- Subtle Exhaust / Aerodynamic Trail Pool ----------

export function createCgiExhaustSystem(maxParticles = 140): CgiExhaustSystem {
  const positions = new Float32Array(maxParticles * 3);
  const velocities = new Float32Array(maxParticles * 3);
  const ages = new Float32Array(maxParticles);
  const maxAges = new Float32Array(maxParticles);

  for (let i = 0; i < maxParticles; i++) {
    positions[i * 3 + 1] = -999;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));

  const tex = createGlowSpriteTexture();
  const mat = new THREE.PointsMaterial({
    size: 0.46,
    color: "#dbeafe",
    map: tex,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  let cursor = 0;
  let spawnAccum = 0;

  const update = (
    dt: number,
    origins: THREE.Vector3[],
    _worldRoot: THREE.Object3D,
    activeStrength: number,
    roadSpeed: number
  ) => {
    if (activeStrength > 0.05 && origins.length > 0) {
      spawnAccum += dt * 42 * activeStrength;
      while (spawnAccum >= 1) {
        spawnAccum -= 1;
        const origin = origins[cursor % origins.length];
        const idx = cursor % maxParticles;
        cursor++;
        positions[idx * 3] = origin.x + (Math.random() - 0.5) * 0.2;
        positions[idx * 3 + 1] = origin.y + (Math.random() - 0.5) * 0.14;
        positions[idx * 3 + 2] = origin.z + (Math.random() - 0.5) * 0.2;
        velocities[idx * 3] = -roadSpeed * (0.45 + Math.random() * 0.25);
        velocities[idx * 3 + 1] = 0.25 + Math.random() * 0.45;
        velocities[idx * 3 + 2] = (Math.random() - 0.5) * 0.5;
        ages[idx] = 0.001;
        maxAges[idx] = 0.5 + Math.random() * 0.45;
      }
    }

    for (let i = 0; i < maxParticles; i++) {
      if (ages[i] <= 0) continue;
      ages[i] += dt;
      if (ages[i] >= maxAges[i]) {
        ages[i] = 0;
        positions[i * 3 + 1] = -999;
        continue;
      }
      const p = i * 3;
      positions[p] += velocities[p] * dt;
      positions[p + 1] += velocities[p + 1] * dt;
      positions[p + 2] += velocities[p + 2] * dt;
    }
    geo.attributes.position.needsUpdate = true;
  };

  const reset = () => {
    for (let i = 0; i < maxParticles; i++) {
      ages[i] = 0;
      positions[i * 3 + 1] = -999;
    }
    geo.attributes.position.needsUpdate = true;
  };

  const dispose = () => {
    geo.dispose();
    mat.dispose();
    tex.dispose();
  };

  return { points, update, reset, dispose };
}

// ---------- 12-Second Master Assembly Timeline Applicator ----------

export interface CgiTimelineResult {
  speedFactor: number;
  roadSpeed: number;
  exhaustStrength: number;
}

export function applyAssemblyTimeline(
  rig: CgiVehicleRig,
  timeSec: number,
  snapEvents: CgiTimelineSnapEvents | null,
  sparks: CgiSparkSystem | null,
  onSnapAudio?: (kind: "wheel" | "interior" | "shell", shellSwell?: boolean) => void
): CgiTimelineResult {
  const t = Math.max(0, Math.min(CGI_TIMELINE_DURATION, timeSec));

  // Highway speed smoothly ramps up across assembly and surges after 9.5s
  const cruiseRamp = clamp01((t - 9.0) / 1.8);
  const speedFactor = 0.52 + 0.14 * clamp01(t / 4.2) + 0.58 * easeOutCubic(cruiseRamp);
  const roadSpeed = 14.5 * speedFactor;

  // Subtle realistic road suspension breathing on chassis
  const roadBounce =
    Math.sin(t * 14.0) * 0.012 + Math.sin(t * 27.0) * 0.006;
  rig.chassisGroup.position.y = roadBounce;

  // 1. WHEELS (2.0s - 4.2s)
  const wCount = rig.wheels.length;
  const wheelSpan = 2.2;
  const perWheelDur = 0.78;
  for (let i = 0; i < wCount; i++) {
    const start = 2.0 + (i / Math.max(1, wCount - 1)) * (wheelSpan - perWheelDur);
    const localP = clamp01((t - start) / perWheelDur);
    const w = rig.wheels[i];
    if (localP <= 0) {
      w.visible = false;
      w.position.y = rig.wheelBaseYs[i] + rig.wheelDropOffsets[i];
    } else {
      w.visible = true;
      const eased = easeDropWithMicroBounce(localP, 0.065);
      w.position.y = rig.wheelBaseYs[i] + rig.wheelDropOffsets[i] * (1 - eased);
      // Spin at matched highway ground speed once near/at axle
      if (localP > 0.72) {
        const spinTime = t - (start + perWheelDur * 0.72);
        w.rotation.z = -(spinTime * roadSpeed) / Math.max(0.25, rig.wheelRadii[i]);
      } else {
        w.rotation.z = 0;
      }

      if (snapEvents && localP >= 0.73 && !snapEvents.wheelSnapped[i]) {
        snapEvents.wheelSnapped[i] = true;
        if (sparks) {
          sparks.emit(rig.wheelPositions[i], 38, "#ffd166", 1.15);
        }
        onSnapAudio?.("wheel");
      }
    }
  }

  // 2. INTERIOR (4.2s - 6.8s)
  let anyInteriorLocked = false;
  for (let i = 0; i < rig.interiorPieces.length; i++) {
    const piece = rig.interiorPieces[i];
    const start = 4.2 + piece.delay;
    const dur = 1.45;
    const localP = clamp01((t - start) / dur);
    if (localP <= 0) {
      piece.obj.visible = false;
      piece.obj.position.y = piece.baseY + piece.dropOffset;
    } else {
      piece.obj.visible = true;
      const eased = easeDropWithMicroBounce(localP, 0.05);
      piece.obj.position.y = piece.baseY + piece.dropOffset * (1 - eased) + roadBounce;
      if (localP >= 0.74) anyInteriorLocked = true;
    }
  }
  if (snapEvents && anyInteriorLocked && !snapEvents.interiorSnapped) {
    snapEvents.interiorSnapped = true;
    if (sparks) {
      sparks.emit(new THREE.Vector3(1.2, 1.05, 0), 42, "#38f3ff", 1.0);
      sparks.emit(new THREE.Vector3(-1.6, 1.05, 0), 36, "#ffd166", 0.95);
    }
    onSnapAudio?.("interior");
  }

  // 3. BODY SHELL (6.8s - 9.5s)
  const shellP = clamp01((t - 6.8) / 2.7);
  if (shellP <= 0) {
    rig.bodyShellGroup.visible = false;
    rig.bodyShellGroup.position.y = rig.bodyShellBaseY + rig.bodyShellDropOffset;
  } else {
    rig.bodyShellGroup.visible = true;
    const eased = easeDropWithMicroBounce(shellP, 0.032);
    rig.bodyShellGroup.position.y =
      rig.bodyShellBaseY + rig.bodyShellDropOffset * (1 - eased) + roadBounce;

    if (snapEvents && shellP > 0.02 && !snapEvents.shellStarted) {
      snapEvents.shellStarted = true;
      onSnapAudio?.("shell", true);
    }

    if (snapEvents && shellP >= 0.74 && !snapEvents.shellSnapped) {
      snapEvents.shellSnapped = true;
      if (sparks) {
        sparks.emit(new THREE.Vector3(3.4, 0.92, 1.2), 45, "#ffd166", 1.25);
        sparks.emit(new THREE.Vector3(3.4, 0.92, -1.2), 45, "#ffd166", 1.25);
        sparks.emit(new THREE.Vector3(-2.6, 0.92, 1.2), 45, "#00f0ff", 1.2);
        sparks.emit(new THREE.Vector3(-2.6, 0.92, -1.2), 45, "#00f0ff", 1.2);
      }
      onSnapAudio?.("shell", false);
    }
  }

  // Headlight glow ramp once body shell is near lock
  const lightIntensity = shellP >= 0.7 ? 2.4 + cruiseRamp * 2.2 : 0.8;
  rig.headlightMaterials.forEach((m) => {
    m.emissiveIntensity = lightIntensity;
  });

  // Subtle chassis compression rebound on wheel/shell snap
  const contactMat = rig.contactShadowMesh.material as THREE.MeshBasicMaterial;
  contactMat.opacity = 0.42 + 0.34 * clamp01(shellP + (t > 2.0 ? 0.35 : 0));

  // Exhaust trails engage smoothly during & after final body shell lock
  const exhaustStrength = t >= 9.0 ? 0.65 + cruiseRamp * 0.55 : t >= 4.2 ? 0.16 : 0.0;

  return { speedFactor, roadSpeed, exhaustStrength };
}
