import * as THREE from "three";
import {
  GcodeMove,
  GcodePassType,
  GcodeProgram,
} from "../analysis/gcodeToolpathEngine";
import { CncToolType } from "../analysis/cncMachiningCalculator";
import { getWoodStructuralRecord } from "../materials/woodStructuralDataset";

export type CuttingStockStyle = "solid" | "xray" | "ghost";

export interface CuttingSimStats {
  removedVolCm3: number;
  totalStockVolCm3: number;
  remainingVolCm3: number;
  removalPct: number;
  activePass: GcodePassType;
  activePassLabel: string;
  stockDimsMm: { l: number; w: number; h: number };
}

export interface CuttingSimHandles {
  group: THREE.Group;
  stockMesh: THREE.Mesh;
  stockMat: THREE.MeshStandardMaterial;
  stockGeo: THREE.BufferGeometry;
  wireCage: THREE.LineSegments;
  wireMat: THREE.LineBasicMaterial;
  woodTexture: THREE.CanvasTexture;
  // Heightfield state (nx * nz grid spanning stockBounds)
  nx: number;
  nz: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  dx: number;
  dz: number;
  topY: number;
  bottomY: number;
  isSeqB: boolean;
  baseY: number;
  farY: number;
  heights: Float32Array;
  cutPass: Uint8Array; // 0=uncut, 1=rough, 2=semi, 3=finish, 4=cutout
  cutRecency: Float32Array; // 0..1 brightness trail under cutter
  // Geometry write-back buffers (top + 4 skirts + bottom)
  posArr: Float32Array;
  colArr: Float32Array;
  // Palette colors for vertex blending
  rawRgb: [number, number, number];
  roughRgb: [number, number, number];
  semiRgb: [number, number, number];
  finishRgb: [number, number, number];
  cutoutRgb: [number, number, number];
  holeRgb: [number, number, number];
  carveRgb: [number, number, number];
  freshRgb: [number, number, number];
  finishSheenBoost: number;
  // Incremental playback state
  appliedMoveIndex: number;
  totalStockVolMm3: number;
  cellAreaMm2: number;
  toolDiaMm: number;
  toolType: CncToolType;
  // Chip / sawdust particle pool
  chipsObj: THREE.Points;
  chipsMat: THREE.PointsMaterial;
  chipsPos: Float32Array;
  chipsVel: Float32Array;
  chipsLife: Float32Array;
  chipsCursor: number;
  chipsCount: number;
  chipsActive: boolean;
}

const PASS_CODE: Record<GcodePassType, number> = {
  rough: 1,
  semi: 2,
  finish: 3,
  cutout: 4,
  hole: 5,
  carve: 6,
};

const PASS_LABELS: Record<GcodePassType, string> = {
  rough: "1 · Rough",
  semi: "2 · Semi",
  finish: "3 · Finish",
  cutout: "4 · Cutout",
  hole: "5 · Hole",
  carve: "6 · Carve",
};

const MAX_CHIPS = 120;

function hexToLinearRgb(hex: number | string): [number, number, number] {
  const c = new THREE.Color(hex);
  return [c.r, c.g, c.b];
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function mixRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  const u = 1 - t;
  return [a[0] * u + b[0] * t, a[1] * u + b[1] * t, a[2] * u + b[2] * t];
}

/**
 * Generates a seamless procedural long-grain hardwood CanvasTexture tinted to
 * the active wood species with fine medullary pores and organic ring curves.
 */
function createProceduralWoodGrainTexture(
  woodHex: string,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");

  if (ctx) {
    const base = new THREE.Color(woodHex);
    const r0 = Math.round(base.r * 255);
    const g0 = Math.round(base.g * 255);
    const b0 = Math.round(base.b * 255);
    // Use near-neutral alabaster base modulated subtly by wood tone so vertex colors pop cleanly
    const nr = Math.round(215 * 0.68 + r0 * 0.32);
    const ng = Math.round(205 * 0.68 + g0 * 0.32);
    const nb = Math.round(194 * 0.68 + b0 * 0.32);
    ctx.fillStyle = `rgb(${nr},${ng},${nb})`;
    ctx.fillRect(0, 0, size, size);

    // Subtle organic growth ring bands running along X (spoon grain direction)
    for (let y = 0; y < size; y++) {
      const yn = y / size;
      const ringA = Math.sin(yn * Math.PI * 14) * 0.5 + 0.5;
      const ringB = Math.sin(yn * Math.PI * 38 + 1.2) * 0.5 + 0.5;
      const grain = ringA * 0.65 + ringB * 0.35;
      const shade = 0.84 + grain * 0.16;
      ctx.fillStyle = `rgba(${Math.round(nr * shade)},${Math.round(
        ng * shade
      )},${Math.round(nb * shade)},0.58)`;
      ctx.fillRect(0, y, size, 1);
    }

    // Fine cathedral waviness overlays
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 28; i++) {
      const yBase = (i / 28) * size;
      const alpha = 0.06 + (i % 3) * 0.03;
      ctx.strokeStyle =
        i % 2 === 0
          ? `rgba(42,26,16,${alpha})`
          : `rgba(255,244,230,${alpha * 0.7})`;
      ctx.beginPath();
      for (let x = 0; x <= size; x += 8) {
        const wave =
          Math.sin((x / size) * Math.PI * 2 + i * 0.7) * 3.8 +
          Math.cos((x / size) * Math.PI * 4 - i * 0.4) * 1.4;
        if (x === 0) ctx.moveTo(x, yBase + wave);
        else ctx.lineTo(x, yBase + wave);
      }
      ctx.stroke();
    }

    // Tiny longitudinal vessel pores for tactile macro woodcraft feel
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };
    ctx.fillStyle = "rgba(35,20,10,0.09)";
    for (let p = 0; p < 380; p++) {
      const px = rand() * size;
      const py = rand() * size;
      const len = 4 + rand() * 14;
      ctx.fillRect(px, py, len, 0.9);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2.2, 1.2);
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds a high-resolution closed heightfield stock billet mesh + wireframe cage
 * + chip particle burst system for animated 3-axis subtractive wood removal preview.
 */
export function createCuttingSim3DGroup(
  program: GcodeProgram,
  woodId: string,
  toolType: CncToolType,
  stockStyle: CuttingStockStyle,
  isLightStage: boolean,
  isWarmMineral: boolean,
  maxAnisotropy = 4
): CuttingSimHandles {
  const wood = getWoodStructuralRecord(woodId);
  const { minX, maxX, minZ, maxZ, topY, bottomY } = program.stockBounds;
  const isSeqB = program.sequence === "B";

  const nx = 96;
  const nz = 40;
  const dx = (maxX - minX) / (nx - 1);
  const dz = (maxZ - minZ) / (nz - 1);

  const baseY = isSeqB ? bottomY : topY;
  const farY = isSeqB ? topY : bottomY;

  const cellCount = nx * nz;
  const heights = new Float32Array(cellCount);
  const cutPass = new Uint8Array(cellCount);
  const cutRecency = new Float32Array(cellCount);
  heights.fill(baseY);

  // Vertex layout:
  // 1. Top carved grid: nx * nz
  // 2. 4 skirt walls (duplicated verts for crisp hard side edges):
  //    - Front (+Z): 2 * nx
  //    - Back (-Z): 2 * nx
  //    - Left (-X): 2 * nz
  //    - Right (+X): 2 * nz
  // 3. Bottom flat face: 4 vertices
  const topVertCount = nx * nz;
  const skirtFrontStart = topVertCount;
  const skirtBackStart = skirtFrontStart + 2 * nx;
  const skirtLeftStart = skirtBackStart + 2 * nx;
  const skirtRightStart = skirtLeftStart + 2 * nz;
  const bottomStart = skirtRightStart + 2 * nz;
  const totalVerts = bottomStart + 4;

  const posArr = new Float32Array(totalVerts * 3);
  const colArr = new Float32Array(totalVerts * 3);
  const uvArr = new Float32Array(totalVerts * 2);
  const indices: number[] = [];

  // Initialize carved surface grid coords & UVs
  for (let iz = 0; iz < nz; iz++) {
    const vz = minZ + iz * dz;
    const vUv = iz / (nz - 1);
    for (let ix = 0; ix < nx; ix++) {
      const idx = iz * nx + ix;
      const vx = minX + ix * dx;
      const uUv = ix / (nx - 1);
      posArr[idx * 3] = vx;
      posArr[idx * 3 + 1] = baseY;
      posArr[idx * 3 + 2] = vz;
      uvArr[idx * 2] = uUv;
      uvArr[idx * 2 + 1] = vUv;
    }
  }

  // Carved surface triangle indices (outward normal points +Y for Seq A, -Y for Seq B)
  for (let iz = 0; iz < nz - 1; iz++) {
    for (let ix = 0; ix < nx - 1; ix++) {
      const a = iz * nx + ix;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      if (isSeqB) {
        indices.push(a, b, c, b, d, c);
      } else {
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  // Helper for skirt wall vertices + quads
  const initSkirtRow = (
    startVert: number,
    count: number,
    getXZ: (k: number) => [number, number],
    flipWinding: boolean
  ) => {
    for (let k = 0; k < count; k++) {
      const [sx, sz] = getXZ(k);
      const vTop = startVert + k * 2;
      const vBot = vTop + 1;
      posArr[vTop * 3] = sx;
      posArr[vTop * 3 + 1] = baseY;
      posArr[vTop * 3 + 2] = sz;
      posArr[vBot * 3] = sx;
      posArr[vBot * 3 + 1] = farY;
      posArr[vBot * 3 + 2] = sz;
      const u = k / Math.max(1, count - 1);
      uvArr[vTop * 2] = u;
      uvArr[vTop * 2 + 1] = 1;
      uvArr[vBot * 2] = u;
      uvArr[vBot * 2 + 1] = 0;
    }
    for (let k = 0; k < count - 1; k++) {
      const t0 = startVert + k * 2;
      const b0 = t0 + 1;
      const t1 = t0 + 2;
      const b1 = t0 + 3;
      const invert = isSeqB ? !flipWinding : flipWinding;
      if (invert) {
        indices.push(t0, t1, b0, t1, b1, b0);
      } else {
        indices.push(t0, b0, t1, t1, b0, b1);
      }
    }
  };

  initSkirtRow(skirtFrontStart, nx, (ix) => [minX + ix * dx, maxZ], false);
  initSkirtRow(skirtBackStart, nx, (ix) => [minX + ix * dx, minZ], true);
  initSkirtRow(skirtLeftStart, nz, (iz) => [minX, minZ + iz * dz], false);
  initSkirtRow(skirtRightStart, nz, (iz) => [maxX, minZ + iz * dz], true);

  // Far cap (bottom of billet on Seq A, top of billet on Seq B)
  const capCorners: [number, number][] = [
    [minX, minZ],
    [maxX, minZ],
    [minX, maxZ],
    [maxX, maxZ],
  ];
  for (let i = 0; i < 4; i++) {
    const v = bottomStart + i;
    posArr[v * 3] = capCorners[i][0];
    posArr[v * 3 + 1] = farY;
    posArr[v * 3 + 2] = capCorners[i][1];
    uvArr[v * 2] = i % 2;
    uvArr[v * 2 + 1] = i >= 2 ? 1 : 0;
  }
  if (isSeqB) {
    indices.push(
      bottomStart,
      bottomStart + 2,
      bottomStart + 1,
      bottomStart + 1,
      bottomStart + 2,
      bottomStart + 3
    );
  } else {
    indices.push(
      bottomStart,
      bottomStart + 1,
      bottomStart + 2,
      bottomStart + 1,
      bottomStart + 3,
      bottomStart + 2
    );
  }

  const stockGeo = new THREE.BufferGeometry();
  stockGeo.setAttribute("position", new THREE.BufferAttribute(posArr, 3));
  stockGeo.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
  stockGeo.setAttribute("uv", new THREE.BufferAttribute(uvArr, 2));
  stockGeo.setIndex(indices);

  // Build harmonized hardwood color palette distinguishing rough vs mirror-finish surface quality
  const baseRgb = hexToLinearRgb(wood.swatchHex);
  const scallopUm = Math.max(2, program.avgScallopUm || 24);
  const finishSheenBoost = Math.max(0.28, Math.min(0.86, 1.0 - scallopUm / 95));
  const rawRgb = mixRgb(baseRgb, [0.42, 0.36, 0.32], isWarmMineral ? 0.28 : 0.16);
  const roughRgb = mixRgb(baseRgb, [0.76, 0.48, 0.22], 0.42); // Coarser warm matte roughing steps
  const semiRgb = mixRgb(baseRgb, [0.85, 0.68, 0.46], 0.46);  // Intermediate semi-finish
  const finishRgb = mixRgb(baseRgb, [0.98, 0.94, 0.86], finishSheenBoost * 0.72); // Bright burnished mirror finish
  const cutoutRgb = mixRgb(baseRgb, [0.18, 0.14, 0.12], 0.42);
  const holeRgb = mixRgb(baseRgb, [0.12, 0.22, 0.24], 0.45);
  const carveRgb = mixRgb(baseRgb, [0.09, 0.06, 0.04], 0.72); // Deep crisp V-carve contrast
  const freshRgb = mixRgb(finishRgb, [1.0, 0.96, 0.84], 0.72);

  const woodTexture = createProceduralWoodGrainTexture(
    wood.swatchHex,
    maxAnisotropy
  );

  const stockMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: woodTexture,
    vertexColors: true,
    roughness: 0.76,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const group = new THREE.Group();
  group.name = "cnc_cutting_simulation";

  const stockMesh = new THREE.Mesh(stockGeo, stockMat);
  stockMesh.name = "cnc_stock_billet";
  stockMesh.castShadow = true;
  stockMesh.receiveShadow = true;
  stockMesh.renderOrder = 2;
  group.add(stockMesh);

  // Wireframe bounding cage referencing original raw uncut billet
  const cagePts = [
    // Bottom rect
    minX, bottomY, minZ, maxX, bottomY, minZ,
    maxX, bottomY, minZ, maxX, bottomY, maxZ,
    maxX, bottomY, maxZ, minX, bottomY, maxZ,
    minX, bottomY, maxZ, minX, bottomY, minZ,
    // Top rect
    minX, topY, minZ, maxX, topY, minZ,
    maxX, topY, minZ, maxX, topY, maxZ,
    maxX, topY, maxZ, minX, topY, maxZ,
    minX, topY, maxZ, minX, topY, minZ,
    // Verticals
    minX, bottomY, minZ, minX, topY, minZ,
    maxX, bottomY, minZ, maxX, topY, minZ,
    maxX, bottomY, maxZ, maxX, topY, maxZ,
    minX, bottomY, maxZ, minX, topY, maxZ,
  ];
  const cageGeo = new THREE.BufferGeometry();
  cageGeo.setAttribute("position", new THREE.Float32BufferAttribute(cagePts, 3));
  const wireMat = new THREE.LineBasicMaterial({
    color: isLightStage ? (isWarmMineral ? 0x6b564e : 0x475569) : 0xcbd5e1,
    transparent: true,
    opacity: isLightStage ? 0.34 : 0.28,
    depthWrite: false,
  });
  const wireCage = new THREE.LineSegments(cageGeo, wireMat);
  wireCage.name = "cnc_stock_wire_cage";
  wireCage.renderOrder = 4;
  group.add(wireCage);

  // Wood chip / sawdust burst particle pool (zero GC during playback)
  const chipsPos = new Float32Array(MAX_CHIPS * 3);
  const chipsVel = new Float32Array(MAX_CHIPS * 3);
  const chipsLife = new Float32Array(MAX_CHIPS);
  for (let i = 0; i < MAX_CHIPS; i++) {
    chipsPos[i * 3 + 1] = -9999; // parked off-screen when dead
  }
  const chipsGeo = new THREE.BufferGeometry();
  chipsGeo.setAttribute("position", new THREE.BufferAttribute(chipsPos, 3));
  const chipsMat = new THREE.PointsMaterial({
    color: new THREE.Color(wood.swatchHex).lerp(new THREE.Color(0xf8ede0), 0.45),
    size: 2.3,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  });
  const chipsObj = new THREE.Points(chipsGeo, chipsMat);
  chipsObj.name = "cnc_wood_chips";
  chipsObj.frustumCulled = false;
  chipsObj.renderOrder = 16;
  group.add(chipsObj);

  const cellAreaMm2 = dx * dz;
  const totalStockVolMm3 = Math.max(
    1,
    (maxX - minX) * (maxZ - minZ) * Math.abs(topY - bottomY)
  );

  const handles: CuttingSimHandles = {
    group,
    stockMesh,
    stockMat,
    stockGeo,
    wireCage,
    wireMat,
    woodTexture,
    nx,
    nz,
    minX,
    maxX,
    minZ,
    maxZ,
    dx,
    dz,
    topY,
    bottomY,
    isSeqB,
    baseY,
    farY,
    heights,
    cutPass,
    cutRecency,
    posArr,
    colArr,
    rawRgb,
    roughRgb,
    semiRgb,
    finishRgb,
    cutoutRgb,
    holeRgb,
    carveRgb,
    freshRgb,
    finishSheenBoost,
    appliedMoveIndex: -1,
    totalStockVolMm3,
    cellAreaMm2,
    toolDiaMm: program.toolDiaMm,
    toolType,
    chipsObj,
    chipsMat,
    chipsPos,
    chipsVel,
    chipsLife,
    chipsCursor: 0,
    chipsCount: MAX_CHIPS,
    chipsActive: false,
  };

  applyCuttingStockStyle(handles, stockStyle, isLightStage, isWarmMineral);
  syncGeometryFromHeightfield(handles);
  return handles;
}

export function applyCuttingStockStyle(
  handles: CuttingSimHandles,
  stockStyle: CuttingStockStyle,
  isLightStage: boolean,
  isWarmMineral: boolean
): void {
  const mat = handles.stockMat;
  if (stockStyle === "solid") {
    mat.transparent = false;
    mat.opacity = 1.0;
    mat.depthWrite = true;
    handles.stockMesh.renderOrder = 1;
    handles.wireMat.opacity = isLightStage ? 0.28 : 0.22;
  } else if (stockStyle === "xray") {
    mat.transparent = true;
    mat.opacity = 0.78;
    mat.depthWrite = true;
    handles.stockMesh.renderOrder = 2;
    handles.wireMat.opacity = isLightStage ? 0.36 : 0.3;
  } else {
    mat.transparent = true;
    mat.opacity = 0.32;
    mat.depthWrite = false;
    handles.stockMesh.renderOrder = 2;
    handles.wireMat.opacity = isLightStage ? 0.44 : 0.36;
  }
  handles.wireMat.color.setHex(
    isLightStage ? (isWarmMineral ? 0x6b564e : 0x475569) : 0xcbd5e1
  );
  mat.needsUpdate = true;
}

function carvePoint(
  h: CuttingSimHandles,
  wx: number,
  wy: number,
  wz: number,
  effRadius: number,
  passCode: number,
  recencyStamp: number
): void {
  const r2 = effRadius * effRadius;
  const ixMin = Math.max(0, Math.floor((wx - effRadius - h.minX) / h.dx));
  const ixMax = Math.min(h.nx - 1, Math.ceil((wx + effRadius - h.minX) / h.dx));
  const izMin = Math.max(0, Math.floor((wz - effRadius - h.minZ) / h.dz));
  const izMax = Math.min(h.nz - 1, Math.ceil((wz + effRadius - h.minZ) / h.dz));

  if (ixMin > ixMax || izMin > izMax) return;

  const isBall = h.toolType === "ball_nose" || h.toolType === "tapered_ball";
  const isVbit = h.toolType === "v_bit";
  const isSeqB = h.isSeqB;
  const sign = isSeqB ? -1 : 1;

  for (let iz = izMin; iz <= izMax; iz++) {
    const cz = h.minZ + iz * h.dz;
    const dzv = cz - wz;
    const dz2 = dzv * dzv;
    const rowOff = iz * h.nx;

    for (let ix = ixMin; ix <= ixMax; ix++) {
      const cx = h.minX + ix * h.dx;
      const dxv = cx - wx;
      const d2 = dxv * dxv + dz2;
      if (d2 > r2) continue;

      let profileRise = 0;
      if (isBall) {
        profileRise = effRadius - Math.sqrt(Math.max(0, r2 - d2));
      } else if (isVbit) {
        profileRise = Math.sqrt(d2) * 0.85;
      }

      const cutY = wy + sign * profileRise;
      const clampedY = isSeqB
        ? Math.min(h.topY - 0.1, Math.max(h.bottomY, cutY))
        : Math.max(h.bottomY + 0.1, Math.min(h.topY, cutY));

      const cell = rowOff + ix;
      const cur = h.heights[cell];
      const removes = isSeqB ? clampedY > cur : clampedY < cur;
      if (removes) {
        h.heights[cell] = clampedY;
        h.cutPass[cell] = passCode;
        if (recencyStamp > 0) h.cutRecency[cell] = recencyStamp;
      } else if (recencyStamp > 0 && h.cutPass[cell] > 0 && d2 < r2 * 0.55) {
        if (recencyStamp > h.cutRecency[cell]) h.cutRecency[cell] = recencyStamp * 0.6;
      }
    }
  }
}

function carveMoveSegment(
  h: CuttingSimHandles,
  m: GcodeMove,
  recencyStamp: number
): void {
  if (m.kind === "rapid") return;

  const baseR = Math.max(2.6, h.toolDiaMm * 0.5);
  // Rough and semi slightly widen effective kerf to match real pocket stepover clearance
  const effR =
    m.pass === "rough"
      ? baseR * 1.45
      : m.pass === "semi"
      ? baseR * 1.25
      : m.pass === "cutout"
      ? baseR * 1.05
      : m.pass === "hole"
      ? baseR * 0.92
      : m.pass === "carve"
      ? Math.max(0.8, baseR * 0.48)
      : baseR * 1.1;

  const passCode = PASS_CODE[m.pass];
  const stepSize = Math.max(1.2, effR * 0.55);
  const steps = Math.max(1, Math.ceil(m.distanceMm / stepSize));

  for (let s = 0; s <= steps; s++) {
    const t = steps === 0 ? 1 : s / steps;
    const wx = m.x0 + (m.x1 - m.x0) * t;
    const wy = m.y0 + (m.y1 - m.y0) * t;
    const wz = m.z0 + (m.z1 - m.z0) * t;
    carvePoint(h, wx, wy, wz, effR, passCode, recencyStamp);
  }
}

function syncGeometryFromHeightfield(h: CuttingSimHandles): number {
  const { nx, nz, heights, cutPass, cutRecency, posArr, colArr } = h;
  const topVertCount = nx * nz;
  const skirtFrontStart = topVertCount;
  const skirtBackStart = skirtFrontStart + 2 * nx;
  const skirtLeftStart = skirtBackStart + 2 * nx;
  const skirtRightStart = skirtLeftStart + 2 * nz;
  const bottomStart = skirtRightStart + 2 * nz;

  let removedSumHeight = 0;

  for (let i = 0; i < topVertCount; i++) {
    const hy = heights[i];
    posArr[i * 3 + 1] = hy;
    removedSumHeight += Math.abs(h.baseY - hy);

    const p = cutPass[i];
    let rgb = h.rawRgb;
    if (p === 1) rgb = h.roughRgb;
    else if (p === 2) rgb = h.semiRgb;
    else if (p === 3) rgb = h.finishRgb;
    else if (p === 4) rgb = h.cutoutRgb;
    else if (p === 5) rgb = h.holeRgb;
    else if (p === 6) rgb = h.carveRgb;

    // Subtle 4-neighbor heightfield ambient occlusion & ridge highlight for crisp carving readability
    const ix = i % nx;
    const iz = (i - ix) / nx;
    const hL = heights[iz * nx + Math.max(0, ix - 1)];
    const hR = heights[iz * nx + Math.min(nx - 1, ix + 1)];
    const hD = heights[Math.max(0, iz - 1) * nx + ix];
    const hU = heights[Math.min(nz - 1, iz + 1) * nx + ix];
    const avgN = (hL + hR + hD + hU) * 0.25;
    const laplacian = (hy - avgN) * (h.isSeqB ? -1 : 1);
    // Roughing exaggerates micro-step shadow texture; mirror finish smooths it out cleanly
    const roughGrain = p === 1 ? ((ix + iz) % 2 === 0 ? 0.92 : 1.06) : p === 3 ? 1.0 + h.finishSheenBoost * 0.08 : 1.0;
    const aoStrength = p === 3 ? 0.065 : p === 1 ? 0.14 : 0.095;
    const aoMul = Math.max(0.74, Math.min(1.18, (1.0 + laplacian * aoStrength) * roughGrain));
    rgb = [
      Math.min(1, rgb[0] * aoMul),
      Math.min(1, rgb[1] * aoMul),
      Math.min(1, rgb[2] * aoMul),
    ];

    const rec = cutRecency[i];
    if (rec > 0.02) {
      rgb = mixRgb(rgb, h.freshRgb, rec * 0.65);
    }

    colArr[i * 3] = rgb[0];
    colArr[i * 3 + 1] = rgb[1];
    colArr[i * 3 + 2] = rgb[2];
  }

  // Update dynamic skirt top edges & side shading
  const sideShadeTop = mixRgb(h.rawRgb, [0.22, 0.16, 0.12], 0.18);
  const sideShadeBot = mixRgb(h.rawRgb, [0.14, 0.1, 0.08], 0.34);

  const syncSkirt = (
    startVert: number,
    count: number,
    getCell: (k: number) => number
  ) => {
    for (let k = 0; k < count; k++) {
      const cell = getCell(k);
      const hy = heights[cell];
      const vTop = startVert + k * 2;
      const vBot = vTop + 1;
      posArr[vTop * 3 + 1] = hy;

      const isCut = cutPass[cell] > 0;
      const topRgb = isCut ? h.roughRgb : sideShadeTop;
      colArr[vTop * 3] = topRgb[0];
      colArr[vTop * 3 + 1] = topRgb[1];
      colArr[vTop * 3 + 2] = topRgb[2];
      colArr[vBot * 3] = sideShadeBot[0];
      colArr[vBot * 3 + 1] = sideShadeBot[1];
      colArr[vBot * 3 + 2] = sideShadeBot[2];
    }
  };

  syncSkirt(skirtFrontStart, nx, (ix) => (nz - 1) * nx + ix);
  syncSkirt(skirtBackStart, nx, (ix) => ix);
  syncSkirt(skirtLeftStart, nz, (iz) => iz * nx);
  syncSkirt(skirtRightStart, nz, (iz) => iz * nx + (nx - 1));

  for (let i = 0; i < 4; i++) {
    const v = bottomStart + i;
    colArr[v * 3] = sideShadeBot[0];
    colArr[v * 3 + 1] = sideShadeBot[1];
    colArr[v * 3 + 2] = sideShadeBot[2];
  }

  const posAttr = h.stockGeo.getAttribute("position") as THREE.BufferAttribute;
  const colAttr = h.stockGeo.getAttribute("color") as THREE.BufferAttribute;
  posAttr.needsUpdate = true;
  colAttr.needsUpdate = true;
  h.stockGeo.computeVertexNormals();
  h.stockGeo.computeBoundingSphere();

  return removedSumHeight * h.cellAreaMm2;
}

function emitWoodChips(
  h: CuttingSimHandles,
  wx: number,
  wy: number,
  wz: number,
  count: number
): void {
  const sign = h.isSeqB ? -1 : 1;
  for (let i = 0; i < count; i++) {
    const slot = h.chipsCursor;
    h.chipsCursor = (h.chipsCursor + 1) % h.chipsCount;
    const angle = (slot * 2.39996 + i * 1.1) % (Math.PI * 2);
    const speed = 28 + ((slot * 17) % 45);
    h.chipsPos[slot * 3] = wx + Math.cos(angle) * 2.1;
    h.chipsPos[slot * 3 + 1] = wy + sign * 1.2;
    h.chipsPos[slot * 3 + 2] = wz + Math.sin(angle) * 2.1;
    h.chipsVel[slot * 3] = Math.cos(angle) * speed;
    h.chipsVel[slot * 3 + 1] = sign * (38 + ((slot * 29) % 52));
    h.chipsVel[slot * 3 + 2] = Math.sin(angle) * speed;
    h.chipsLife[slot] = 0.42 + ((slot * 13) % 35) * 0.01;
  }
  (h.chipsObj.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate =
    true;
  h.chipsActive = true;
}

/**
 * Advances flying wood chips using simple ballistic gravity (zero GC).
 * Returns true while any chip particle remains alive.
 */
export function stepCuttingSimChips(
  h: CuttingSimHandles,
  dt: number
): boolean {
  if (!h.chipsActive) return false;
  const gravity = h.isSeqB ? 240 : -240;
  let aliveCount = 0;

  for (let i = 0; i < h.chipsCount; i++) {
    const life = h.chipsLife[i];
    if (life <= 0) continue;
    const nextLife = life - dt;
    h.chipsLife[i] = nextLife;
    if (nextLife <= 0) {
      h.chipsPos[i * 3 + 1] = -9999;
      continue;
    }
    aliveCount++;
    h.chipsVel[i * 3 + 1] += gravity * dt;
    h.chipsPos[i * 3] += h.chipsVel[i * 3] * dt;
    h.chipsPos[i * 3 + 1] += h.chipsVel[i * 3 + 1] * dt;
    h.chipsPos[i * 3 + 2] += h.chipsVel[i * 3 + 2] * dt;
  }

  (h.chipsObj.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate =
    true;
  h.chipsActive = aliveCount > 0;
  return h.chipsActive;
}

/**
 * Incrementally applies or deterministically replays G-code moves onto the stock billet
 * up to targetIndex, returning exact volumetric wood removal telemetry.
 */
export function updateCuttingSimProgress(
  h: CuttingSimHandles,
  program: GcodeProgram,
  targetIndex: number,
  showChips: boolean,
  isPlaying: boolean
): CuttingSimStats {
  const total = program.moves.length;
  const clamped = total > 0 ? Math.max(0, Math.min(total - 1, Math.round(targetIndex))) : -1;

  // Decay fresh cutter glow smoothly across updates
  if (clamped !== h.appliedMoveIndex) {
    for (let i = 0; i < h.cutRecency.length; i++) {
      h.cutRecency[i] *= 0.86;
    }
  }

  if (clamped < h.appliedMoveIndex) {
    // Scrubbed backwards or reset: clear heightfield & replay deterministically
    h.heights.fill(h.baseY);
    h.cutPass.fill(0);
    h.cutRecency.fill(0);
    for (let i = 0; i <= clamped; i++) {
      const m = program.moves[i];
      const recency = i > clamped - 14 ? (i - (clamped - 14)) / 14 : 0;
      carveMoveSegment(h, m, recency);
    }
    h.appliedMoveIndex = clamped;
  } else if (clamped > h.appliedMoveIndex) {
    const start = h.appliedMoveIndex + 1;
    const span = clamped - start + 1;
    for (let i = start; i <= clamped; i++) {
      const m = program.moves[i];
      const recency = span <= 1 ? 1.0 : (i - start + 1) / span;
      carveMoveSegment(h, m, recency);
    }
    h.appliedMoveIndex = clamped;

    // Emit dynamic sawdust chip spray when actively cutting during playback
    const activeMove = program.moves[clamped];
    if (
      showChips &&
      isPlaying &&
      activeMove &&
      (activeMove.kind === "cut" || activeMove.kind === "plunge")
    ) {
      emitWoodChips(
        h,
        activeMove.x1,
        activeMove.y1,
        activeMove.z1,
        activeMove.kind === "plunge" ? 6 : 4
      );
    }
  }

  h.chipsObj.visible = showChips;
  if (!showChips && h.chipsActive) {
    h.chipsLife.fill(0);
    for (let i = 0; i < h.chipsCount; i++) h.chipsPos[i * 3 + 1] = -9999;
    (h.chipsObj.geometry.getAttribute("position") as THREE.BufferAttribute).needsUpdate =
      true;
    h.chipsActive = false;
  }

  const removedVolMm3 = syncGeometryFromHeightfield(h);
  const clampedRemovedMm3 = Math.min(h.totalStockVolMm3, removedVolMm3);
  const removedVolCm3 = clampedRemovedMm3 / 1000;
  const totalStockVolCm3 = h.totalStockVolMm3 / 1000;
  const remainingVolCm3 = Math.max(0, totalStockVolCm3 - removedVolCm3);
  const removalPct = clamp01(clampedRemovedMm3 / h.totalStockVolMm3) * 100;

  const activeMove = clamped >= 0 ? program.moves[clamped] : undefined;
  const activePass: GcodePassType = activeMove?.pass ?? "rough";

  return {
    removedVolCm3: Number(removedVolCm3.toFixed(1)),
    totalStockVolCm3: Number(totalStockVolCm3.toFixed(1)),
    remainingVolCm3: Number(remainingVolCm3.toFixed(1)),
    removalPct: Number(removalPct.toFixed(1)),
    activePass,
    activePassLabel: PASS_LABELS[activePass],
    stockDimsMm: {
      l: Math.round(h.maxX - h.minX),
      w: Math.round(h.maxZ - h.minZ),
      h: Math.round(Math.abs(h.topY - h.bottomY)),
    },
  };
}

export function disposeCuttingSimHandles(h: CuttingSimHandles): void {
  h.stockGeo.dispose();
  h.stockMat.dispose();
  h.wireCage.geometry.dispose();
  h.wireMat.dispose();
  h.chipsObj.geometry.dispose();
  h.chipsMat.dispose();
  h.woodTexture.dispose();
}
