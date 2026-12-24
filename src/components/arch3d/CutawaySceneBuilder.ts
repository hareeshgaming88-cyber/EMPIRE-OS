// File: src/components/arch3d/CutawaySceneBuilder.ts
import * as THREE from "three";
import type {
  FloorFinishType,
  FloorPlanFurniture,
  FloorPlanModel,
  FloorPlanOpening,
  FloorPlanWall,
} from "./floorplanTypes";

export type StudioViewMode = "SOLID" | "WIREFRAME" | "THERMAL";

export interface CutawayBuildOptions {
  viewMode: StudioViewMode;
  wallCutawayRatio: number;
  showRoomLabels: boolean;
  maxAnisotropy: number;
}

function makeCanvasTexture(
  drawFn: (ctx: CanvasRenderingContext2D, size: number) => void,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  size = 256
): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) drawFn(ctx, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function createFloorTexture(
  finish: FloorFinishType,
  roomW: number,
  roomD: number,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const repX = Math.max(1, Math.round(roomW * 1.1));
  const repY = Math.max(1, Math.round(roomD * 1.1));

  if (finish === "wood_parquet") {
    return makeCanvasTexture(
      (ctx, s) => {
        ctx.fillStyle = "#b88454";
        ctx.fillRect(0, 0, s, s);
        const plankH = s / 8;
        const shades = ["#a97343", "#bf8d5c", "#b17b4b", "#c69464"];
        for (let row = 0; row < 8; row++) {
          const offset = (row % 2) * (s / 4);
          for (let col = -1; col < 3; col++) {
            ctx.fillStyle = shades[(row * 3 + col + 4) % shades.length];
            ctx.fillRect(col * (s / 2) + offset + 1, row * plankH + 1, s / 2 - 2, plankH - 2);
          }
        }
      },
      repX,
      repY,
      maxAnisotropy
    );
  }

  if (finish === "ceramic_tile") {
    return makeCanvasTexture(
      (ctx, s) => {
        ctx.fillStyle = "#e2e8f0";
        ctx.fillRect(0, 0, s, s);
        const step = s / 4;
        for (let y = 0; y < 4; y++) {
          for (let x = 0; x < 4; x++) {
            ctx.fillStyle = (x + y) % 2 === 0 ? "#f1f5f9" : "#dbeafe";
            ctx.fillRect(x * step + 2, y * step + 2, step - 4, step - 4);
          }
        }
      },
      repX * 1.4,
      repY * 1.4,
      maxAnisotropy
    );
  }

  if (finish === "granite") {
    return makeCanvasTexture(
      (ctx, s) => {
        ctx.fillStyle = "#334155";
        ctx.fillRect(0, 0, s, s);
        for (let i = 0; i < 420; i++) {
          const px = (i * 73) % s;
          const py = (i * 137) % s;
          ctx.fillStyle = i % 3 === 0 ? "#64748b" : i % 2 === 0 ? "#1e293b" : "#94a3b8";
          ctx.fillRect(px, py, 3, 3);
        }
        ctx.strokeStyle = "#1e293b";
        ctx.lineWidth = 3;
        ctx.strokeRect(1, 1, s - 2, s - 2);
      },
      repX,
      repY,
      maxAnisotropy
    );
  }

  if (finish === "terracotta" || finish === "stone_paver") {
    return makeCanvasTexture(
      (ctx, s) => {
        ctx.fillStyle = finish === "terracotta" ? "#b45309" : "#78716c";
        ctx.fillRect(0, 0, s, s);
        const step = s / 4;
        for (let y = 0; y < 4; y++) {
          for (let x = 0; x < 4; x++) {
            const alt = (x + y) % 2 === 0;
            ctx.fillStyle =
              finish === "terracotta"
                ? alt
                  ? "#c2410c"
                  : "#9a3412"
                : alt
                ? "#a8a29e"
                : "#78716c";
            ctx.fillRect(x * step + 3, y * step + 3, step - 6, step - 6);
          }
        }
      },
      repX,
      repY,
      maxAnisotropy
    );
  }

  // Cream Marble (living / dining)
  return makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = "#f5efe6";
      ctx.fillRect(0, 0, s, s);
      ctx.strokeStyle = "#e2d6c5";
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, s / 2 - 2, s / 2 - 2);
      ctx.strokeRect(s / 2 + 1, 1, s / 2 - 2, s / 2 - 2);
      ctx.strokeRect(1, s / 2 + 1, s / 2 - 2, s / 2 - 2);
      ctx.strokeRect(s / 2 + 1, s / 2 + 1, s / 2 - 2, s / 2 - 2);
      ctx.strokeStyle = "rgba(180, 162, 138, 0.35)";
      ctx.beginPath();
      ctx.moveTo(0, s * 0.28);
      ctx.bezierCurveTo(s * 0.3, s * 0.42, s * 0.7, s * 0.12, s, s * 0.35);
      ctx.moveTo(0, s * 0.78);
      ctx.bezierCurveTo(s * 0.4, s * 0.62, s * 0.65, s * 0.9, s, s * 0.72);
      ctx.stroke();
    },
    repX,
    repY,
    maxAnisotropy
  );
}

function createLawnTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = "#2d5a27";
      ctx.fillRect(0, 0, s, s);
      for (let i = 0; i < 650; i++) {
        const px = (i * 97) % s;
        const py = (i * 193) % s;
        ctx.fillStyle = i % 3 === 0 ? "#3f7a36" : i % 2 === 0 ? "#244c20" : "#4b8b3b";
        ctx.fillRect(px, py, 4, 4);
      }
    },
    18,
    18,
    maxAnisotropy
  );
}

function createInterlockTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return makeCanvasTexture(
    (ctx, s) => {
      ctx.fillStyle = "#64748b";
      ctx.fillRect(0, 0, s, s);
      const step = s / 6;
      const palette = ["#94a3b8", "#cbd5e1", "#7c8ea4", "#64748b"];
      for (let y = 0; y < 6; y++) {
        const off = (y % 2) * (step * 0.5);
        for (let x = -1; x < 7; x++) {
          ctx.fillStyle = palette[(x + y + 6) % palette.length];
          ctx.fillRect(x * step + off + 2, y * step + 2, step - 4, step - 4);
        }
      }
    },
    6,
    5,
    maxAnisotropy
  );
}

function createRoomLabelSprite(name: string, areaText: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.fillStyle = "rgba(15, 23, 42, 0.86)";
    ctx.beginPath();
    ctx.roundRect(10, 14, 300, 68, 12);
    ctx.fill();
    ctx.strokeStyle = "rgba(56, 189, 248, 0.7)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = "#f8fafc";
    ctx.font = "700 22px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(name.slice(0, 22), 160, 44);

    ctx.fillStyle = "#38bdf8";
    ctx.font = "600 15px monospace";
    ctx.fillText(areaText, 160, 68);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.35, 0.7, 1);
  return sprite;
}

function materialForMode(
  color: number,
  options: {
    viewMode: StudioViewMode;
    roughness?: number;
    metalness?: number;
    map?: THREE.Texture | null;
    transparent?: boolean;
    opacity?: number;
    thermalHue?: number;
  }
): THREE.MeshStandardMaterial {
  if (options.viewMode === "WIREFRAME") {
    return new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      wireframe: true,
      roughness: 0.4,
      metalness: 0.25,
    });
  }
  if (options.viewMode === "THERMAL") {
    return new THREE.MeshStandardMaterial({
      color: options.thermalHue ?? 0xf97316,
      roughness: 0.45,
      metalness: 0.15,
      emissive: options.thermalHue ?? 0x7c2d12,
      emissiveIntensity: 0.18,
    });
  }
  return new THREE.MeshStandardMaterial({
    color,
    map: options.map || null,
    roughness: options.roughness ?? 0.65,
    metalness: options.metalness ?? 0.08,
    transparent: options.transparent ?? false,
    opacity: options.opacity ?? 1,
  });
}

function addSegmentedWall(
  parent: THREE.Group,
  wall: FloorPlanWall,
  openings: FloorPlanOpening[],
  viewMode: StudioViewMode,
  wallCutawayRatio: number,
  floorTopY: number
) {
  const dx = wall.x2 - wall.x1;
  const dz = wall.z2 - wall.z1;
  const len = Math.hypot(dx, dz);
  if (len < 0.25) return;

  const angle = Math.atan2(dz, dx);
  const fullHeight = wall.height * Math.max(0.32, Math.min(1.0, wallCutawayRatio));
  const thickness = wall.thickness;

  // Determine if wall is mostly horizontal or vertical to match openings cleanly
  const isHoriz = Math.abs(dx) >= Math.abs(dz);
  const wallCenterX = (wall.x1 + wall.x2) / 2;
  const wallCenterZ = (wall.z1 + wall.z2) / 2;

  const matchingOpenings: Array<{ tCenter: number; halfSpan: number; opening: FloorPlanOpening }> = [];
  for (const op of openings) {
    if (isHoriz && op.orientation === "h") {
      if (Math.abs(op.z - wallCenterZ) < 0.45) {
        const minX = Math.min(wall.x1, wall.x2);
        const maxX = Math.max(wall.x1, wall.x2);
        if (op.x >= minX + 0.2 && op.x <= maxX - 0.2) {
          const distFromStart = Math.hypot(op.x - wall.x1, op.z - wall.z1);
          matchingOpenings.push({ tCenter: distFromStart, halfSpan: op.width / 2, opening: op });
        }
      }
    } else if (!isHoriz && op.orientation === "v") {
      if (Math.abs(op.x - wallCenterX) < 0.45) {
        const minZ = Math.min(wall.z1, wall.z2);
        const maxZ = Math.max(wall.z1, wall.z2);
        if (op.z >= minZ + 0.2 && op.z <= maxZ - 0.2) {
          const distFromStart = Math.hypot(op.x - wall.x1, op.z - wall.z1);
          matchingOpenings.push({ tCenter: distFromStart, halfSpan: op.width / 2, opening: op });
        }
      }
    }
  }

  matchingOpenings.sort((a, b) => a.tCenter - b.tCenter);

  const wallGroup = new THREE.Group();
  wallGroup.position.set(wall.x1, floorTopY, wall.z1);
  wallGroup.rotation.y = -angle;

  const wallMat = materialForMode(wall.isExterior ? 0xf1ede6 : 0xe7e5e0, {
    viewMode,
    roughness: 0.85,
    metalness: 0.02,
    thermalHue: wall.isExterior ? 0xef4444 : 0xf59e0b,
  });

  const frameMat = materialForMode(0x5c3a21, {
    viewMode,
    roughness: 0.55,
    metalness: 0.05,
    thermalHue: 0x38bdf8,
  });

  const glassMat = materialForMode(0x7dd3fc, {
    viewMode,
    roughness: 0.08,
    metalness: 0.15,
    transparent: true,
    opacity: 0.42,
    thermalHue: 0x06b6d4,
  });

  let cursor = 0;
  for (const m of matchingOpenings) {
    const startT = Math.max(cursor, m.tCenter - m.halfSpan);
    const endT = Math.min(len, m.tCenter + m.halfSpan);

    // Solid wall segment before opening
    if (startT - cursor > 0.08) {
      const segW = startT - cursor;
      const segMesh = new THREE.Mesh(new THREE.BoxGeometry(segW, fullHeight, thickness), wallMat);
      segMesh.position.set(cursor + segW / 2, fullHeight / 2, 0);
      segMesh.castShadow = true;
      segMesh.receiveShadow = true;
      wallGroup.add(segMesh);
    }

    const opW = Math.max(0.4, endT - startT);
    const opMid = startT + opW / 2;

    if (m.opening.type === "window") {
      // Sill below window
      const sillH = Math.min(fullHeight * 0.42, 0.85);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(opW, sillH, thickness), wallMat);
      sill.position.set(opMid, sillH / 2, 0);
      sill.castShadow = true;
      wallGroup.add(sill);

      // Glazing + teak frame
      const winTop = Math.min(fullHeight - 0.1, sillH + 1.05);
      const winH = Math.max(0.25, winTop - sillH);
      const glass = new THREE.Mesh(new THREE.BoxGeometry(opW - 0.06, winH, 0.03), glassMat);
      glass.position.set(opMid, sillH + winH / 2, 0);
      wallGroup.add(glass);

      const frameTop = new THREE.Mesh(new THREE.BoxGeometry(opW, 0.06, thickness + 0.03), frameMat);
      frameTop.position.set(opMid, sillH, 0);
      wallGroup.add(frameTop);

      // Top lintel if cutaway height exceeds window top
      if (fullHeight - winTop > 0.08) {
        const lintelH = fullHeight - winTop;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(opW, lintelH, thickness), wallMat);
        lintel.position.set(opMid, winTop + lintelH / 2, 0);
        wallGroup.add(lintel);
      }
    } else {
      // Doorway: teak jambs + slightly ajar wooden door leaf for clear architectural reading
      const doorH = Math.min(fullHeight * 0.88, 2.05);
      const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.05, doorH, thickness + 0.02), frameMat);
      jambL.position.set(startT + 0.025, doorH / 2, 0);
      wallGroup.add(jambL);

      const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.05, doorH, thickness + 0.02), frameMat);
      jambR.position.set(endT - 0.025, doorH / 2, 0);
      wallGroup.add(jambR);

      const doorLeafPivot = new THREE.Group();
      doorLeafPivot.position.set(startT + 0.05, 0, 0);
      doorLeafPivot.rotation.y = 0.55;
      const leaf = new THREE.Mesh(new THREE.BoxGeometry(opW - 0.1, doorH - 0.04, 0.045), frameMat);
      leaf.position.set((opW - 0.1) / 2, (doorH - 0.04) / 2, 0);
      leaf.castShadow = true;
      doorLeafPivot.add(leaf);
      wallGroup.add(doorLeafPivot);

      if (fullHeight - doorH > 0.1) {
        const lintelH = fullHeight - doorH;
        const lintel = new THREE.Mesh(new THREE.BoxGeometry(opW, lintelH, thickness), wallMat);
        lintel.position.set(opMid, doorH + lintelH / 2, 0);
        wallGroup.add(lintel);
      }
    }

    cursor = Math.max(cursor, endT);
  }

  // Trailing wall segment
  if (len - cursor > 0.08) {
    const remW = len - cursor;
    const remMesh = new THREE.Mesh(new THREE.BoxGeometry(remW, fullHeight, thickness), wallMat);
    remMesh.position.set(cursor + remW / 2, fullHeight / 2, 0);
    remMesh.castShadow = true;
    remMesh.receiveShadow = true;
    wallGroup.add(remMesh);
  }

  parent.add(wallGroup);
}

function buildCompositeFurniture(
  item: FloorPlanFurniture,
  viewMode: StudioViewMode,
  floorTopY: number
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(item.x, floorTopY + 0.005, item.z);
  g.rotation.y = item.rotationY || 0;

  const w = Math.max(0.45, item.width);
  const d = Math.max(0.45, item.depth);

  const woodMat = materialForMode(0x7c4a28, { viewMode, roughness: 0.5, thermalHue: 0x0ea5e9 });
  const fabricMat = materialForMode(0xd6d3d1, { viewMode, roughness: 0.85, thermalHue: 0x22c55e });
  const accentFabric = materialForMode(0x0f766e, { viewMode, roughness: 0.8, thermalHue: 0x10b981 });
  const metalMat = materialForMode(0x94a3b8, { viewMode, roughness: 0.25, metalness: 0.85, thermalHue: 0x38bdf8 });
  const whiteCeramic = materialForMode(0xf8fafc, { viewMode, roughness: 0.15, metalness: 0.05, thermalHue: 0xe2e8f0 });
  const darkStone = materialForMode(0x1e293b, { viewMode, roughness: 0.3, metalness: 0.15, thermalHue: 0x334155 });

  if (item.type === "bed") {
    // Timber base
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, d), woodMat);
    base.position.y = 0.11;
    base.castShadow = true;
    g.add(base);

    // Headboard
    const headboard = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.88, 0.1), woodMat);
    headboard.position.set(0, 0.44, -d / 2 + 0.05);
    headboard.castShadow = true;
    g.add(headboard);

    // Mattress
    const mattress = new THREE.Mesh(new THREE.BoxGeometry(w - 0.1, 0.18, d - 0.12), whiteCeramic);
    mattress.position.set(0, 0.31, 0.02);
    mattress.castShadow = true;
    g.add(mattress);

    // Folded Duvet
    const duvet = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.06, d * 0.62), accentFabric);
    duvet.position.set(0, 0.41, d * 0.16);
    g.add(duvet);

    // Pillows
    const pillowW = Math.max(0.32, (w - 0.32) / 2);
    const pillowL = new THREE.Mesh(new THREE.BoxGeometry(pillowW, 0.1, 0.34), fabricMat);
    pillowL.position.set(-w * 0.23, 0.44, -d / 2 + 0.32);
    const pillowR = pillowL.clone();
    pillowR.position.x = w * 0.23;
    g.add(pillowL, pillowR);

    // Bedside tables
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), woodMat);
    sideL.position.set(-w / 2 - 0.26, 0.21, -d / 2 + 0.22);
    const sideR = sideL.clone();
    sideR.position.x = w / 2 + 0.26;
    g.add(sideL, sideR);
  } else if (item.type === "sofa") {
    const sofaD = Math.min(0.95, d * 0.48);
    // Main seat base
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.22, sofaD), woodMat);
    base.position.set(0, 0.11, -d * 0.18);
    base.castShadow = true;
    g.add(base);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(w - 0.12, 0.2, sofaD - 0.1), fabricMat);
    seat.position.set(0, 0.32, -d * 0.16);
    seat.castShadow = true;
    g.add(seat);

    const back = new THREE.Mesh(new THREE.BoxGeometry(w, 0.62, 0.16), fabricMat);
    back.position.set(0, 0.46, -d * 0.18 - sofaD / 2 + 0.08);
    back.castShadow = true;
    g.add(back);

    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, sofaD), fabricMat);
    armL.position.set(-w / 2 + 0.07, 0.35, -d * 0.18);
    const armR = armL.clone();
    armR.position.x = w / 2 - 0.07;
    g.add(armL, armR);

    // Cushion accents
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.12), accentFabric);
    cushion.position.set(-w * 0.25, 0.48, -d * 0.18 - sofaD / 2 + 0.22);
    const cushion2 = cushion.clone();
    cushion2.position.x = w * 0.25;
    g.add(cushion, cushion2);

    // Coffee table + rug
    const rug = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, 0.015, d * 0.65), accentFabric);
    rug.position.set(0, 0.008, d * 0.16);
    g.add(rug);

    const tableTop = new THREE.Mesh(new THREE.BoxGeometry(w * 0.5, 0.05, 0.58), woodMat);
    tableTop.position.set(0, 0.34, d * 0.24);
    tableTop.castShadow = true;
    const tableBase = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, 0.3, 0.44), metalMat);
    tableBase.position.set(0, 0.16, d * 0.24);
    g.add(tableTop, tableBase);
  } else if (item.type === "dining_table") {
    const top = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, 0.06, d * 0.68), woodMat);
    top.position.y = 0.74;
    top.castShadow = true;
    g.add(top);

    const legGeo = new THREE.CylinderGeometry(0.035, 0.025, 0.72, 10);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const leg = new THREE.Mesh(legGeo, woodMat);
        leg.position.set(sx * (w * 0.34), 0.36, sz * (d * 0.28));
        g.add(leg);
      }
    }

    // Centerpiece ceramic bowl
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.09, 0.09, 14), whiteCeramic);
    bowl.position.y = 0.81;
    g.add(bowl);

    // 4-6 chairs tucked cleanly around
    const chairOffsets = [
      { x: -w * 0.2, z: -d * 0.42, rot: 0 },
      { x: w * 0.2, z: -d * 0.42, rot: 0 },
      { x: -w * 0.2, z: d * 0.42, rot: Math.PI },
      { x: w * 0.2, z: d * 0.42, rot: Math.PI },
    ];
    for (const ch of chairOffsets) {
      const chair = new THREE.Group();
      chair.position.set(ch.x, 0, ch.z);
      chair.rotation.y = ch.rot;
      const cSeat = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.05, 0.4), fabricMat);
      cSeat.position.y = 0.44;
      const cBack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.42, 0.05), woodMat);
      cBack.position.set(0, 0.66, -0.18);
      const cBase = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.34), woodMat);
      cBase.position.y = 0.21;
      chair.add(cSeat, cBack, cBase);
      g.add(chair);
    }
  } else if (item.type === "kitchen_counter") {
    // Back L counter run
    const runBack = new THREE.Mesh(new THREE.BoxGeometry(w, 0.85, 0.62), woodMat);
    runBack.position.set(0, 0.425, -d * 0.28);
    runBack.castShadow = true;
    const topBack = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.05, 0.66), darkStone);
    topBack.position.set(0, 0.875, -d * 0.28);
    g.add(runBack, topBack);

    // Side L wing
    const wingD = Math.max(0.7, d * 0.62);
    const runSide = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.85, wingD), woodMat);
    runSide.position.set(-w / 2 + 0.31, 0.425, -d * 0.28 + wingD / 2);
    const topSide = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.05, wingD + 0.04), darkStone);
    topSide.position.set(-w / 2 + 0.31, 0.875, -d * 0.28 + wingD / 2);
    g.add(runSide, topSide);

    // Stainless sink & faucet
    const sink = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.04, 0.42), metalMat);
    sink.position.set(-w * 0.05, 0.91, -d * 0.28);
    const faucet = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.26, 8), metalMat);
    faucet.position.set(-w * 0.05, 1.03, -d * 0.42);
    g.add(sink, faucet);

    // Glass cooktop + burner rings
    const stove = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.03, 0.46), darkStone);
    stove.position.set(w * 0.24, 0.915, -d * 0.28);
    const burner1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.015, 12), metalMat);
    burner1.position.set(w * 0.16, 0.935, -d * 0.28);
    const burner2 = burner1.clone();
    burner2.position.x = w * 0.31;
    g.add(stove, burner1, burner2);
  } else if (item.type === "bathroom_set") {
    // Vanity + Basin
    const vanity = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.78, 0.48), woodMat);
    vanity.position.set(-w * 0.25, 0.39, -d * 0.28);
    const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.12, 14), whiteCeramic);
    basin.position.set(-w * 0.25, 0.84, -d * 0.28);
    g.add(vanity, basin);

    // Ceramic WC
    const wcTank = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.65, 0.2), whiteCeramic);
    wcTank.position.set(w * 0.26, 0.33, -d * 0.34);
    const wcBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.14, 0.38, 12), whiteCeramic);
    wcBowl.position.set(w * 0.26, 0.19, -d * 0.14);
    g.add(wcTank, wcBowl);

    // Frosted shower enclosure
    const glassMat = materialForMode(0x93c5fd, {
      viewMode,
      roughness: 0.1,
      transparent: true,
      opacity: 0.35,
      thermalHue: 0x06b6d4,
    });
    const showerWall = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.8, d * 0.48), glassMat);
    showerWall.position.set(0, 0.9, d * 0.2);
    g.add(showerWall);
  } else if (item.type === "porch_seating") {
    // Kerala charupadi / teak verandah bench
    const bench = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.42, 0.58), woodMat);
    bench.position.set(-w * 0.14, 0.21, -d * 0.15);
    bench.castShadow = true;
    const benchBack = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.46, 0.08), woodMat);
    benchBack.position.set(-w * 0.14, 0.56, -d * 0.4);
    g.add(bench, benchBack);

    // Side planter pot
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.32, 12), materialForMode(0xb45309, { viewMode }));
    pot.position.set(w * 0.34, 0.16, -d * 0.15);
    const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.26, 1), materialForMode(0x16a34a, { viewMode }));
    foliage.position.set(w * 0.34, 0.44, -d * 0.15);
    g.add(pot, foliage);
  } else if (item.type === "wardrobe") {
    const body = new THREE.Mesh(new THREE.BoxGeometry(w, 1.9, d), woodMat);
    body.position.y = 0.95;
    body.castShadow = true;
    g.add(body);
  } else {
    // TV Unit
    const consoleBox = new THREE.Mesh(new THREE.BoxGeometry(w, 0.48, d), woodMat);
    consoleBox.position.y = 0.24;
    const screen = new THREE.Mesh(new THREE.BoxGeometry(w * 0.72, 0.65, 0.05), darkStone);
    screen.position.set(0, 0.86, 0);
    g.add(consoleBox, screen);
  }

  return g;
}

function buildCoconutPalm(x: number, z: number, height: number, lean: number, viewMode: StudioViewMode): THREE.Group {
  const palm = new THREE.Group();
  palm.position.set(x, 0, z);

  const trunkMat = materialForMode(0x6b4f35, { viewMode, roughness: 0.9, thermalHue: 0xf59e0b });
  const frondMat = materialForMode(0x15803d, { viewMode, roughness: 0.65, thermalHue: 0x22c55e });

  const segments = 6;
  let curX = 0;
  let curY = 0;
  const segH = height / segments;
  for (let i = 0; i < segments; i++) {
    const rBot = 0.22 - i * 0.018;
    const rTop = 0.2 - i * 0.018;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, segH + 0.05, 8), trunkMat);
    curX += lean * (i * 0.06);
    curY += segH * 0.5;
    seg.position.set(curX, curY, 0);
    seg.rotation.z = -lean * (0.04 + i * 0.02);
    seg.castShadow = true;
    palm.add(seg);
    curY += segH * 0.5;
  }

  const crown = new THREE.Group();
  crown.position.set(curX, curY, 0);
  for (let f = 0; f < 7; f++) {
    const frondPivot = new THREE.Group();
    frondPivot.rotation.y = (f / 7) * Math.PI * 2;
    const frondBlade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 2.3, 5), frondMat);
    frondBlade.rotation.z = Math.PI * 0.58;
    frondBlade.rotation.y = 0.1;
    frondBlade.scale.set(0.35, 1, 1.35);
    frondBlade.position.set(1.05, -0.15, 0);
    frondBlade.castShadow = true;
    frondPivot.add(frondBlade);
    crown.add(frondPivot);
  }
  palm.add(crown);
  return palm;
}

export function buildArchitecturalCutawayGroup(
  plan: FloorPlanModel,
  options: CutawayBuildOptions
): { group: THREE.Group; disposables: Array<{ dispose: () => void }> } {
  const disposables: Array<{ dispose: () => void }> = [];
  const trackTex = (tex: THREE.Texture) => {
    disposables.push(tex);
    return tex;
  };

  const root = new THREE.Group();
  root.name = "architectural_cutaway_root";

  const { viewMode, wallCutawayRatio, showRoomLabels, maxAnisotropy } = options;

  // 1. Exterior Tropical Green Lawn + Interlocked Courtyard Driveway
  const siteW = Math.max(26, plan.widthMeters + 14);
  const siteD = Math.max(24, plan.depthMeters + 14);
  const lawnTex = trackTex(createLawnTexture(maxAnisotropy));
  const lawn = new THREE.Mesh(
    new THREE.BoxGeometry(siteW, 0.08, siteD),
    materialForMode(0x3a6b35, { viewMode, map: lawnTex, roughness: 0.92, thermalHue: 0x064e3b })
  );
  lawn.position.set(0, -0.04, 0);
  lawn.receiveShadow = true;
  root.add(lawn);

  // Interlocked courtyard walkway in front (+Z)
  const interlockTex = trackTex(createInterlockTexture(maxAnisotropy));
  const courtyardD = 5.4;
  const courtyardW = Math.max(6.5, plan.widthMeters * 0.72);
  const courtyard = new THREE.Mesh(
    new THREE.BoxGeometry(courtyardW, 0.03, courtyardD),
    materialForMode(0x94a3b8, { viewMode, map: interlockTex, roughness: 0.85, thermalHue: 0x334155 })
  );
  courtyard.position.set(0, 0.015, plan.depthMeters / 2 + courtyardD / 2 + 0.1);
  courtyard.receiveShadow = true;
  root.add(courtyard);

  // 2. Foundation Plinth Slab
  const plinthTopY = 0.22;
  const plinth = new THREE.Mesh(
    new THREE.BoxGeometry(plan.widthMeters + 0.6, plinthTopY, plan.depthMeters + 0.6),
    materialForMode(0x64748b, { viewMode, roughness: 0.88, thermalHue: 0x475569 })
  );
  plinth.position.set(0, plinthTopY / 2, 0);
  plinth.castShadow = true;
  plinth.receiveShadow = true;
  root.add(plinth);

  // 3. Per-Room Textured Floor Slabs (separated cleanly above plinth to prevent Z-fighting)
  const roomFloorTopY = plinthTopY + 0.03;
  for (const room of plan.rooms) {
    const floorTex = trackTex(createFloorTexture(room.floorFinish, room.width, room.depth, maxAnisotropy));
    const floorMesh = new THREE.Mesh(
      new THREE.BoxGeometry(Math.max(0.4, room.width - 0.04), 0.03, Math.max(0.4, room.depth - 0.04)),
      materialForMode(0xffffff, {
        viewMode,
        map: floorTex,
        roughness: room.floorFinish === "marble" ? 0.25 : 0.62,
        thermalHue: room.type === "kitchen" ? 0xea580c : room.type === "bedroom" ? 0x0284c7 : 0x0d9488,
      })
    );
    floorMesh.position.set(room.x, plinthTopY + 0.015, room.z);
    floorMesh.receiveShadow = true;
    root.add(floorMesh);

    if (room.type === "porch") {
      // Dressed natural stone columns at porch corners
      const pillarMat = materialForMode(0x57534e, { viewMode, roughness: 0.8, thermalHue: 0x94a3b8 });
      const pH = 2.6 * Math.max(0.35, wallCutawayRatio);
      for (const px of [room.x - room.width / 2 + 0.22, room.x + room.width / 2 - 0.22]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, pH, 0.28), pillarMat);
        pillar.position.set(px, roomFloorTopY + pH / 2, room.z + room.depth / 2 - 0.22);
        pillar.castShadow = true;
        root.add(pillar);
      }

      // Porch steps down to courtyard
      const step1 = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(2.6, room.width * 0.55), 0.11, 0.45),
        materialForMode(0x94a3b8, { viewMode, roughness: 0.75 })
      );
      step1.position.set(room.x, 0.055, room.z + room.depth / 2 + 0.45);
      const step2 = new THREE.Mesh(
        new THREE.BoxGeometry(Math.min(2.6, room.width * 0.55), 0.16, 0.35),
        materialForMode(0x94a3b8, { viewMode, roughness: 0.75 })
      );
      step2.position.set(room.x, 0.08, room.z + room.depth / 2 + 0.22);
      root.add(step1, step2);
    }

    if (showRoomLabels) {
      const areaM2 = (room.width * room.depth).toFixed(1);
      const label = createRoomLabelSprite(room.name, `${room.width.toFixed(1)}m × ${room.depth.toFixed(1)}m (${areaM2}m²)`);
      label.position.set(room.x, roomFloorTopY + 2.15 * Math.max(0.4, wallCutawayRatio), room.z);
      disposables.push(label.material);
      if (label.material.map) disposables.push(label.material.map);
      root.add(label);
    }
  }

  // 4. Extruded Cutaway Walls with Doors & Windows
  for (const wall of plan.walls) {
    addSegmentedWall(root, wall, plan.openings, viewMode, wallCutawayRatio, roomFloorTopY);
  }

  // 5. Composite Multi-Part Interior Furniture
  for (const item of plan.furniture) {
    root.add(buildCompositeFurniture(item, viewMode, roomFloorTopY));
  }

  // 6. Flanking Kerala Coconut Palms & Shrubs
  const halfW = plan.widthMeters / 2;
  const halfD = plan.depthMeters / 2;
  root.add(buildCoconutPalm(-halfW - 2.6, halfD + 1.8, 5.2, 0.35, viewMode));
  root.add(buildCoconutPalm(halfW + 2.8, halfD + 2.1, 5.6, -0.3, viewMode));
  root.add(buildCoconutPalm(-halfW - 3.2, -halfD + 0.8, 4.7, 0.22, viewMode));

  return { group: root, disposables };
}

export function disposeArchitecturalGroup(
  obj: THREE.Object3D | null,
  extraDisposables: Array<{ dispose: () => void }> = []
) {
  for (const item of extraDisposables) {
    try {
      item.dispose();
    } catch {
      /* noop */
    }
  }
  if (!obj) return;
  obj.traverse((child: any) => {
    if (child.geometry && typeof child.geometry.dispose === "function") {
      child.geometry.dispose();
    }
    const mats = Array.isArray(child.material) ? child.material : child.material ? [child.material] : [];
    for (const mat of mats) {
      if (mat.map && typeof mat.map.dispose === "function") {
        mat.map.dispose();
      }
      if (typeof mat.dispose === "function") {
        mat.dispose();
      }
    }
  });
}
