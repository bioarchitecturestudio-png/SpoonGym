import * as THREE from "three";
import {
  DesignParameters,
  GeometryPath,
  SculptControlPoint3D,
  SculptState,
  SubdividingPlane,
} from "../types/design";
import { sampleGeometryPath } from "./bezier";
import { evaluateCutterAt } from "./spoonConcavity";

export function getDefaultSculptState(): SculptState {
  return {
    enabled: true,
    activePlaneId: "plane_neck",
    trimStartT: 0,
    trimEndT: 1,
    planes: [
      {
        id: "plane_bowl",
        name: "P1 · BOWL",
        positionT: 0.2,
        active: true,
        cutMode: "none",
        trimWidthFactor: 1.0,
        pullPushMm: 0,
        pinchFactor: 1.0,
        thicknessScale: 1.0,
      },
      {
        id: "plane_neck",
        name: "P2 · NECK",
        positionT: 0.42,
        active: true,
        cutMode: "none",
        trimWidthFactor: 1.0,
        pullPushMm: 0,
        pinchFactor: 1.0,
        thicknessScale: 1.0,
      },
      {
        id: "plane_handle",
        name: "P3 · GRIP",
        positionT: 0.74,
        active: true,
        cutMode: "none",
        trimWidthFactor: 1.0,
        pullPushMm: 0,
        pinchFactor: 1.0,
        thicknessScale: 1.0,
      },
    ],
    controlPoints: [
      { id: "cp_tip", label: "TIP", u: 0.08, v: 0, pullY: 0, pinch: 0, radius: 0.16 },
      { id: "cp_bowl", label: "BOWL", u: 0.22, v: 0, pullY: 0, pinch: 0, radius: 0.18 },
      { id: "cp_neck", label: "NECK", u: 0.4, v: 0, pullY: 0, pinch: 0, radius: 0.14 },
      { id: "cp_grip", label: "GRIP", u: 0.68, v: 0, pullY: 0, pinch: 0, radius: 0.18 },
      { id: "cp_tail", label: "TAIL", u: 0.92, v: 0, pullY: 0, pinch: 0, radius: 0.16 },
    ],
  };
}

interface OutlineSampler {
  minX: number;
  maxX: number;
  sampleAtX: (x: number) => { yCenter: number; halfW: number };
}

function makeOutlineSampler(
  topGeometry: GeometryPath | undefined,
  params: DesignParameters
): OutlineSampler {
  const pts = topGeometry?.points;
  if (!pts || pts.length < 3) {
    const totalL = params.overallLength || 220;
    const bowlL = Math.min(params.bowlLength || 65, totalL * 0.65);
    const bowlW = params.bowlWidth || params.maximumWidth || 46;
    const handleW = params.handleWidth || 18;
    const neckW = params.neckWidth || 14;
    const taper = params.taper ?? 30;
    const buttW = handleW * (1 - (taper / 100) * 0.35);

    return {
      minX: 0,
      maxX: totalL,
      sampleAtX: (x: number) => {
        let halfW = handleW / 2;
        if (x <= bowlL) {
          const bx = Math.max(0, Math.min(1, x / Math.max(1, bowlL)));
          halfW = Math.max(neckW / 2, Math.sin(Math.PI * Math.pow(bx, 0.75)) * (bowlW / 2));
        } else if (x <= bowlL + 25) {
          const t = (x - bowlL) / 25;
          halfW = ((bowlW * 0.45) / 2) * (1 - t) + (neckW / 2) * t;
        } else {
          const hx = (x - bowlL - 25) / Math.max(1, totalL - bowlL - 25);
          halfW = (neckW / 2) * (1 - hx) + (buttW / 2) * hx;
        }
        return { yCenter: 0, halfW: Math.max(0.6, halfW) };
      },
    };
  }

  const samples = sampleGeometryPath(topGeometry, 24);
  let minX = Infinity;
  let maxX = -Infinity;
  for (let k = 0; k < samples.length; k++) {
    if (samples[k].x < minX) minX = samples[k].x;
    if (samples[k].x > maxX) maxX = samples[k].x;
  }
  if (!isFinite(minX) || maxX - minX < 5) {
    minX = 0;
    maxX = params.overallLength || 220;
  }

  const sampleAtX = (x: number) => {
    const clampedX = Math.max(minX, Math.min(maxX, x));
    let yTop = -Infinity;
    let yBot = Infinity;
    let hits = 0;
    for (let i = 0; i < samples.length; i++) {
      const p0 = samples[i];
      const p1 = samples[(i + 1) % samples.length];
      const minSx = Math.min(p0.x, p1.x);
      const maxSx = Math.max(p0.x, p1.x);
      if (clampedX >= minSx - 0.001 && clampedX <= maxSx + 0.001) {
        const dx = p1.x - p0.x;
        if (Math.abs(dx) > 1e-5) {
          const t = (clampedX - p0.x) / dx;
          if (t >= -0.001 && t <= 1.001) {
            const y = p0.y + t * (p1.y - p0.y);
            if (y > yTop) yTop = y;
            if (y < yBot) yBot = y;
            hits++;
          }
        }
      }
    }
    if (hits < 2) {
      return { yCenter: 0, halfW: 1.5 };
    }
    return {
      yCenter: (yTop + yBot) * 0.5,
      halfW: Math.max(0.6, (yTop - yBot) * 0.5),
    };
  };

  return { minX, maxX, sampleAtX };
}

/**
 * Computes combined Gaussian sculpt field from subdividing planes & 3D control points.
 */
function evaluateSculptModifiers(
  u: number,
  sculpt: SculptState | undefined
): { pullY: number; widthMul: number; thicknessMul: number } {
  if (!sculpt || !sculpt.enabled) {
    return { pullY: 0, widthMul: 1, thicknessMul: 1 };
  }

  let pullY = 0;
  let widthMul = 1;
  let thicknessMul = 1;

  for (const plane of sculpt.planes) {
    if (!plane.active) continue;
    const dist = u - plane.positionT;
    const sigma = 0.12;
    const w = Math.exp(-(dist * dist) / (2 * sigma * sigma));
    pullY += plane.pullPushMm * w;
    widthMul *= 1 + (plane.pinchFactor * plane.trimWidthFactor - 1) * w;
    thicknessMul *= 1 + (plane.thicknessScale - 1) * w;
  }

  for (const cp of sculpt.controlPoints) {
    const dist = u - cp.u;
    const sigma = Math.max(0.05, cp.radius || 0.15);
    const w = Math.exp(-(dist * dist) / (2 * sigma * sigma));
    pullY += cp.pullY * w;
    if (Math.abs(cp.pinch) > 0.01) {
      widthMul *= Math.max(0.35, 1 + (cp.pinch / 18) * w);
    }
  }

  return {
    pullY,
    widthMul: Math.max(0.32, Math.min(2.1, widthMul)),
    thicknessMul: Math.max(0.45, Math.min(2.0, thicknessMul)),
  };
}

const smoothstep = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

interface SpoonCrossSection {
  x: number;
  u: number;
  distFromTip: number;
  yCenter: number;
  halfW: number;
  spineY: number;
  cavityDepth: number;
  wallT: number;
  handleT: number;
  bowlBlend: number;
  stress: number;
}

function evaluateSpoonSection(
  x: number,
  minX: number,
  maxX: number,
  params: DesignParameters,
  sampleAtX: (x: number) => { yCenter: number; halfW: number },
  sculpt: SculptState | undefined
): SpoonCrossSection {
  const fullLength = Math.max(10, maxX - minX);
  const u = Math.max(0, Math.min(1, (x - minX) / fullLength));
  const distFromTip = x - minX;
  const sculptMod = evaluateSculptModifiers(u, sculpt);
  const boundary = sampleAtX(x);
  const halfW = Math.max(0.75, boundary.halfW * sculptMod.widthMul);

  const effectiveBowlLength = Math.min(params.bowlLength || 65, fullLength * 0.62);
  const neckTransitionLength = Math.min(38, fullLength * 0.22);
  const neckStart = effectiveBowlLength * 0.86;
  const neckEnd = effectiveBowlLength + neckTransitionLength;
  const bowlDepth = params.bowlDepth || 14;
  const baseWallT = Math.max(2.6, params.wallThickness || 3.4);
  const baseHandleT = Math.max(4.0, params.handleThickness || 12);
  const curvature = params.curvature ?? 50;
  const neckRise = Math.max(4, bowlDepth * 0.26);
  const archHeight = (curvature / 100) * 9.0;

  // Continuous bowl blend: 1 inside bowl, smoothly easing to 0 across neck
  const bowlBlend = 1 - smoothstep((distFromTip - neckStart) / Math.max(1, neckEnd - neckStart));

  // Continuous cavity depth along bowl
  const bx = Math.max(0, Math.min(1, distFromTip / Math.max(1, effectiveBowlLength)));
  const rimTipFade = smoothstep(Math.min(1, bx / 0.1));
  const cavityDepth =
    bowlDepth * Math.max(0, Math.sin(Math.PI * Math.pow(bx, 0.72))) * rimTipFade * bowlBlend;

  // Continuous spine centerline with ergonomic swan-neck lift + handle arch
  const neckT = smoothstep((distFromTip - neckStart) / Math.max(1, neckEnd - neckStart));
  const handleSpan = Math.max(1, maxX - (minX + neckEnd));
  const hx = Math.max(0, Math.min(1, (x - (minX + neckEnd)) / handleSpan));
  const tipLift = (1 - smoothstep(Math.min(1, bx / 0.65))) * 3.0;
  const spineY =
    tipLift +
    neckRise * neckT +
    Math.sin(Math.PI * hx) * archHeight * neckT +
    sculptMod.pullY;

  const wallT = baseWallT * sculptMod.thicknessMul;
  const handleT = baseHandleT * (1 - hx * 0.16) * sculptMod.thicknessMul;

  // Smooth stress indicator peaking in the neck bridge
  const neckMid = (neckStart + neckEnd) * 0.5;
  const neckDist = (distFromTip - neckMid) / Math.max(10, neckTransitionLength * 0.8);
  const stress = Math.min(1, Math.max(0.14, 0.25 + 0.72 * Math.exp(-neckDist * neckDist)));

  return {
    x,
    u,
    distFromTip,
    yCenter: boundary.yCenter,
    halfW,
    spineY,
    cavityDepth,
    wallT,
    handleT,
    bowlBlend,
    stress,
  };
}

function evaluateRingPointY(
  sec: SpoonCrossSection,
  sinA: number,
  lateralCoord: number,
  params: DesignParameters
): number {
  const absSin = Math.abs(sinA);
  const concavity = params.spoonConcavity;
  const hasCutter = Boolean(concavity?.enabled && concavity?.applyBooleanDifference);

  // Smooth handle elliptical profile
  const handleHalfT = sec.handleT * 0.5;
  const handleCrown = Math.pow(absSin, 0.82) * handleHalfT;
  const handleY = sec.spineY + (sinA >= 0 ? handleCrown : -handleCrown);

  // Smooth spoon bowl scoop (concave upper dish + smooth rounded outer belly)
  let bowlInnerY = sec.spineY - sec.cavityDepth * Math.pow(absSin, 1.32);
  let bowlOuterY =
    sec.spineY -
    sec.cavityDepth * Math.pow(absSin, 1.24) -
    sec.wallT * Math.pow(absSin, 0.68);

  if (hasCutter && concavity && sec.bowlBlend > 0.01) {
    const cutterEval = evaluateCutterAt(concavity, sec.distFromTip, lateralCoord);
    if (cutterEval.inside) {
      // Clamp cutter depth so it never pushes wildly below the outer shell
      const safeCavity = Math.max(-sec.cavityDepth * 1.15 - 2, cutterEval.zCavity);
      const safeOuter = safeCavity - sec.wallT;
      bowlInnerY = Math.min(bowlInnerY, sec.spineY + safeCavity * Math.pow(absSin, 1.15));
      bowlOuterY = Math.min(bowlOuterY, sec.spineY + safeOuter * Math.pow(absSin, 0.92));
    }
  }

  // Blend smoothly between bowl and handle so upper/lower surfaces NEVER step or tear
  const bowlY = sinA >= 0 ? bowlInnerY : bowlOuterY;
  const t = sec.bowlBlend;
  // Slightly keep rim thickness rounded at sinA ~ 0 so the bowl lip reads as physical carved wood
  const lipThicknessOffset =
    t * sec.wallT * 0.25 * (1 - absSin) * (sinA >= 0 ? 1 : -1);

  let yOut = handleY * (1 - t) + bowlY * t + lipThicknessOffset;

  // Apply explicit Edge Fillet / Chamfer profile shaping near the lateral rim (absSin -> 0)
  const edgeProfile = params.sculptState?.remesh?.edgeProfile || "smooth";
  const edgeBevelMm = Math.max(0, Math.min(4.0, params.sculptState?.remesh?.edgeBevelMm ?? 0));
  if (edgeProfile !== "smooth" && edgeBevelMm > 0.05) {
    const rimFrac = Math.min(0.55, Math.max(0.08, edgeBevelMm / Math.max(3, sec.halfW)));
    const distFromEdge = Math.max(0, 1 - Math.min(1, Math.abs(lateralCoord - sec.yCenter) / Math.max(0.5, sec.halfW)));
    if (distFromEdge < rimFrac) {
      const k = distFromEdge / rimFrac; // 0 right on rim edge, 1 inside bevel zone
      const sign = sinA >= 0 ? 1 : -1;
      const centerLipY = sec.spineY - t * sec.cavityDepth * 0.12;
      if (edgeProfile === "chamfer") {
        // Crisp linear 45-degree architectural chamfer facet
        const bevelFactor = 0.28 + 0.72 * k;
        yOut = centerLipY + (yOut - centerLipY) * bevelFactor - sign * (1 - k) * edgeBevelMm * 0.16 * (1 - t * 0.6);
      } else {
        // Smooth quarter-round CNC roundover fillet
        const arc = Math.sqrt(Math.max(0, 1 - (1 - k) * (1 - k)));
        const bevelFactor = 0.2 + 0.8 * arc;
        yOut = centerLipY + (yOut - centerLipY) * bevelFactor;
      }
    }
  }

  return yOut;
}

/**
 * Evaluates spoon height Y at any 2D (x, lateralY) position for instant pattern projection.
 */
export function evaluateSpoonSurfaceHeight(
  x: number,
  lateralY: number,
  params: DesignParameters,
  topGeometry?: GeometryPath,
  surface: "upper" | "lower" = "upper"
): { y: number; u: number; halfW: number } {
  const { minX, maxX, sampleAtX } = makeOutlineSampler(topGeometry, params);
  const sec = evaluateSpoonSection(x, minX, maxX, params, sampleAtX, params.sculptState);
  const relY = Math.max(-1, Math.min(1, (lateralY - sec.yCenter) / sec.halfW));
  const sinMag = Math.sqrt(Math.max(0, 1 - relY * relY));
  const sinA = surface === "upper" ? sinMag : -sinMag;
  const y = evaluateRingPointY(sec, sinA, lateralY, params);
  return { y, u: sec.u, halfW: sec.halfW };
}

export interface FastSculptMeshResult {
  geometry: THREE.BufferGeometry;
  midX: number;
  minX: number;
  maxX: number;
  totalLength: number;
  effectiveStartT: number;
  effectiveEndT: number;
  controlPointWorldPositions: Array<{
    cp: SculptControlPoint3D;
    x: number;
    y: number;
    z: number;
  }>;
  planeSlices: Array<{
    plane: SubdividingPlane;
    x: number;
    yCenter: number;
    halfW: number;
    height: number;
  }>;
  meshStats: {
    vertices: number;
    triangles: number;
    edges: number;
    mode: "uniform" | "adaptive" | "smooth_subdiv";
    segmentsX: number;
    segmentsRadial: number;
    smoothPasses: number;
    avgEdgeMm: number;
    quadAspectScore: number;
    densityTier: "Draft" | "Low" | "Std" | "High" | "Ultra";
  };
}

export const MESH_DENSITY_BOUNDS = {
  minX: 24,
  maxX: 240,
  minRadial: 12,
  maxRadial: 96,
  minSmooth: 0,
  maxSmooth: 6,
} as const;

export function classifyDensityTier(
  triangles: number
): "Draft" | "Low" | "Std" | "High" | "Ultra" {
  if (triangles < 2400) return "Draft";
  if (triangles < 5600) return "Low";
  if (triangles < 12000) return "Std";
  if (triangles < 24000) return "High";
  return "Ultra";
}

function snapEven(val: number, min: number, max: number, step = 2): number {
  const clamped = Math.max(min, Math.min(max, val));
  return Math.max(min, Math.min(max, Math.round(clamped / step) * step));
}

/**
 * Proportionally scales longitudinal and radial mesh segments while keeping balanced quad flow.
 */
export function computeDensityStep(
  cur: { segmentsX: number; segmentsRadial: number },
  direction: "increase" | "decrease"
): { segmentsX: number; segmentsRadial: number } {
  const factor = direction === "increase" ? 1.32 : 0.75;
  let nextX = snapEven(cur.segmentsX * factor, MESH_DENSITY_BOUNDS.minX, MESH_DENSITY_BOUNDS.maxX, 4);
  let nextR = snapEven(
    cur.segmentsRadial * factor,
    MESH_DENSITY_BOUNDS.minRadial,
    MESH_DENSITY_BOUNDS.maxRadial,
    2
  );
  // Guarantee noticeable movement on every click until hitting hard bounds
  if (direction === "increase") {
    if (nextX === cur.segmentsX && cur.segmentsX < MESH_DENSITY_BOUNDS.maxX) {
      nextX = Math.min(MESH_DENSITY_BOUNDS.maxX, cur.segmentsX + 4);
    }
    if (nextR === cur.segmentsRadial && cur.segmentsRadial < MESH_DENSITY_BOUNDS.maxRadial) {
      nextR = Math.min(MESH_DENSITY_BOUNDS.maxRadial, cur.segmentsRadial + 2);
    }
  } else {
    if (nextX === cur.segmentsX && cur.segmentsX > MESH_DENSITY_BOUNDS.minX) {
      nextX = Math.max(MESH_DENSITY_BOUNDS.minX, cur.segmentsX - 4);
    }
    if (nextR === cur.segmentsRadial && cur.segmentsRadial > MESH_DENSITY_BOUNDS.minRadial) {
      nextR = Math.max(MESH_DENSITY_BOUNDS.minRadial, cur.segmentsRadial - 2);
    }
  }
  return { segmentsX: nextX, segmentsRadial: nextR };
}

/**
 * Computes an isotropic, curvature-adaptive refined topology preset tuned to spoon proportions.
 */
export function computeRefinedTopologyConfig(
  cur: {
    segmentsX: number;
    segmentsRadial: number;
    smoothPasses: number;
    curvatureBias?: number;
  },
  params: DesignParameters
): {
  mode: "adaptive";
  segmentsX: number;
  segmentsRadial: number;
  smoothPasses: number;
  curvatureBias: number;
  preserveRim: true;
} {
  const lengthMm = Math.max(80, params.overallLength || 220);
  const avgCircumMm = Math.max(24, (params.maximumWidth || 45) * 1.45);
  const idealRatio = Math.max(1.8, Math.min(3.4, lengthMm / avgCircumMm));

  // Target crisp isotropic refinement without exploding triangle count
  const targetRadial = snapEven(
    Math.max(48, cur.segmentsRadial * 1.2),
    MESH_DENSITY_BOUNDS.minRadial,
    80,
    2
  );
  const targetX = snapEven(
    Math.max(cur.segmentsX, Math.round(targetRadial * idealRatio)),
    MESH_DENSITY_BOUNDS.minX,
    220,
    4
  );

  return {
    mode: "adaptive",
    segmentsX: targetX,
    segmentsRadial: targetRadial,
    smoothPasses: Math.max(2, Math.min(4, (cur.smoothPasses || 0) >= 2 ? cur.smoothPasses : 2)),
    curvatureBias: Math.max(0.72, Math.min(1.0, (cur.curvatureBias ?? 0.6) + 0.12)),
    preserveRim: true,
  };
}

/**
 * Ultra-fast manifold parametric BufferGeometry builder (<4ms) supporting:
 * - Real-time Subdividing Planes (cut, trim, pull/push, pinch)
 * - Direct 3D Control Points (pull/push Y, pinch width)
 * - Continuous C1 bowl-neck-handle loft with true outward winding & welded seam normals
 */
export function buildFastSculptSpoonMesh(
  params: DesignParameters,
  topGeometry?: GeometryPath
): FastSculptMeshResult {
  const sculpt = params.sculptState || getDefaultSculptState();
  const { minX, maxX, sampleAtX } = makeOutlineSampler(topGeometry, params);
  const fullLength = Math.max(10, maxX - minX);
  const midX = (minX + maxX) / 2;

  // Apply plane-driven trim/cut bounds
  let startT = Math.max(0, Math.min(0.45, sculpt.trimStartT || 0));
  let endT = Math.max(0.55, Math.min(1.0, sculpt.trimEndT ?? 1));
  for (const plane of sculpt.planes) {
    if (!plane.active) continue;
    if (plane.cutMode === "cut_before") startT = Math.max(startT, Math.min(0.85, plane.positionT));
    if (plane.cutMode === "cut_after") endT = Math.min(endT, Math.max(0.15, plane.positionT));
  }
  if (endT - startT < 0.08) {
    endT = Math.min(1, startT + 0.08);
  }

  const remesh = sculpt.remesh;
  const remeshMode = remesh?.mode || "uniform";
  const segmentsX = Math.max(
    MESH_DENSITY_BOUNDS.minX,
    Math.min(MESH_DENSITY_BOUNDS.maxX, Math.round(remesh?.segmentsX || 96))
  );
  const segmentsRadial = Math.max(
    MESH_DENSITY_BOUNDS.minRadial,
    Math.min(MESH_DENSITY_BOUNDS.maxRadial, Math.round(remesh?.segmentsRadial || 44))
  );
  const smoothPasses = Math.max(
    MESH_DENSITY_BOUNDS.minSmooth,
    Math.min(
      MESH_DENSITY_BOUNDS.maxSmooth,
      Math.round(remesh?.smoothPasses ?? (remeshMode === "smooth_subdiv" ? 2 : 0))
    )
  );
  const curvatureBias = Math.max(0, Math.min(1, remesh?.curvatureBias ?? 0.68));
  const preserveRim = remesh?.preserveRim ?? true;
  const edgeProfile = remesh?.edgeProfile || "smooth";
  const stride = segmentsRadial + 1;
  const vertexCount = (segmentsX + 1) * stride + 2; // +2 for end caps
  const positions = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const colors = new Float32Array(vertexCount * 3);
  const indices: number[] = [];

  // True curvature-adaptive longitudinal station CDF: packs dense rings around the bowl tip,
  // deep concavity rim, and neck throat while relaxing sparse rings along the flatter handle.
  let cdfTable: Float32Array | null = null;
  if (remeshMode === "adaptive" && curvatureBias > 0.01) {
    const N = 64;
    const widths = new Float32Array(N + 1);
    const spineYs = new Float32Array(N + 1);
    const cavities = new Float32Array(N + 1);
    for (let k = 0; k <= N; k++) {
      const localT = k / N;
      const uSample = startT + localT * (endT - startT);
      const sec = evaluateSpoonSection(minX + uSample * fullLength, minX, maxX, params, sampleAtX, sculpt);
      widths[k] = sec.halfW;
      spineYs[k] = sec.spineY;
      cavities[k] = sec.cavityDepth * sec.bowlBlend;
    }
    const weights = new Float32Array(N + 1);
    let maxCurv = 0.001;
    const rawCurv = new Float32Array(N + 1);
    for (let k = 1; k < N; k++) {
      const d2w = Math.abs(widths[k - 1] - 2 * widths[k] + widths[k + 1]);
      const d2y = Math.abs(spineYs[k - 1] - 2 * spineYs[k] + spineYs[k + 1]);
      const d2c = Math.abs(cavities[k - 1] - 2 * cavities[k] + cavities[k + 1]);
      const cVal = d2w * 1.3 + d2y * 1.0 + d2c * 1.8;
      rawCurv[k] = cVal;
      if (cVal > maxCurv) maxCurv = cVal;
    }
    rawCurv[0] = rawCurv[1] * 0.85;
    rawCurv[N] = rawCurv[N - 1] * 0.65;
    let accum = 0;
    cdfTable = new Float32Array(N + 1);
    for (let k = 0; k <= N; k++) {
      // Smooth local weight with subtle baseline floor so handle stays crisp too
      const normC = Math.min(1, rawCurv[k] / maxCurv);
      weights[k] = 1.0 + curvatureBias * 2.6 * Math.sqrt(normC);
      if (k > 0) accum += 0.5 * (weights[k - 1] + weights[k]);
      cdfTable[k] = accum;
    }
    const total = Math.max(1e-6, cdfTable[N]);
    for (let k = 0; k <= N; k++) cdfTable[k] /= total;
  }

  const warpLocalU = (t: number): number => {
    if (!cdfTable) return t;
    const N = cdfTable.length - 1;
    // Invert monotone CDF with binary search
    let lo = 0;
    let hi = N;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (cdfTable[mid] < t) lo = mid;
      else hi = mid;
    }
    const c0 = cdfTable[lo];
    const c1 = cdfTable[hi];
    const span = Math.max(1e-6, c1 - c0);
    const frac = Math.max(0, Math.min(1, (t - c0) / span));
    return (lo + frac) / N;
  };

  let ptr3 = 0;
  let ptr2 = 0;

  for (let i = 0; i <= segmentsX; i++) {
    const localU = i === 0 ? 0 : i === segmentsX ? 1 : warpLocalU(i / segmentsX);
    const u = startT + localU * (endT - startT);
    const x = minX + u * fullLength;
    const sec = evaluateSpoonSection(x, minX, maxX, params, sampleAtX, sculpt);

    // Map stress scalar to cyan-amber-crimson palette
    const s = sec.stress;
    const sr = s < 0.5 ? s * 0.4 : 0.2 + (s - 0.5) * 1.6;
    const sg = s < 0.5 ? 0.65 + s * 0.5 : 0.9 - (s - 0.5) * 1.25;
    const sb = s < 0.5 ? 0.95 - s * 0.8 : 0.55 - (s - 0.5) * 0.9;

    for (let j = 0; j <= segmentsRadial; j++) {
      const v = j / segmentsRadial;
      const theta = v * Math.PI * 2;
      const cosA = Math.cos(theta);
      const sinA = Math.sin(theta);
      const lateralCoord = sec.yCenter + cosA * sec.halfW;
      const vertY = evaluateRingPointY(sec, sinA, lateralCoord, params);

      positions[ptr3] = x - midX;
      positions[ptr3 + 1] = vertY;
      positions[ptr3 + 2] = -lateralCoord;
      uvs[ptr2] = u;
      uvs[ptr2 + 1] = v;
      colors[ptr3] = sr;
      colors[ptr3 + 1] = sg;
      colors[ptr3 + 2] = sb;
      ptr3 += 3;
      ptr2 += 2;
    }
  }

  // TRUE outward CCW winding:
  // At top (theta = PI/2): (b - a) = (+X), (d - a) = (+Z), so (d - a) x (b - a) = (+Y) outward!
  for (let i = 0; i < segmentsX; i++) {
    for (let j = 0; j < segmentsRadial; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b, b, d, c);
    }
  }

  // Cap start (-X normal) and end (+X normal) cross sections with outward winding
  const capStartIdx = (segmentsX + 1) * stride;
  const capEndIdx = capStartIdx + 1;
  let sx = 0, sy = 0, sz = 0;
  let ex = 0, ey = 0, ez = 0;
  for (let j = 0; j < segmentsRadial; j++) {
    sx += positions[j * 3];
    sy += positions[j * 3 + 1];
    sz += positions[j * 3 + 2];
    const eBase = (segmentsX * stride + j) * 3;
    ex += positions[eBase];
    ey += positions[eBase + 1];
    ez += positions[eBase + 2];
  }
  positions[capStartIdx * 3] = sx / segmentsRadial;
  positions[capStartIdx * 3 + 1] = sy / segmentsRadial;
  positions[capStartIdx * 3 + 2] = sz / segmentsRadial;
  positions[capEndIdx * 3] = ex / segmentsRadial;
  positions[capEndIdx * 3 + 1] = ey / segmentsRadial;
  positions[capEndIdx * 3 + 2] = ez / segmentsRadial;
  colors[capStartIdx * 3] = 0.13; colors[capStartIdx * 3 + 1] = 0.83; colors[capStartIdx * 3 + 2] = 0.93;
  colors[capEndIdx * 3] = 0.13; colors[capEndIdx * 3 + 1] = 0.83; colors[capEndIdx * 3 + 2] = 0.93;

  for (let j = 0; j < segmentsRadial; j++) {
    indices.push(capStartIdx, j + 1, j);
    const base = segmentsX * stride;
    indices.push(capEndIdx, base + j, base + j + 1);
  }

  // Optional volume-preserving Taubin Laplacian fairing (λ = 0.42, µ = -0.44)
  // with optional rim-bevel preservation so chamfer/fillet profiles stay crisp.
  if (smoothPasses > 0) {
    const scratch = new Float32Array(positions.length);
    const rimMask = new Float32Array(segmentsRadial);
    for (let j = 0; j < segmentsRadial; j++) {
      if (preserveRim && edgeProfile !== "smooth") {
        const theta = (j / segmentsRadial) * Math.PI * 2;
        // Attenuate smoothing right near lateral rims (cos ≈ ±1) to lock bevel sharpness
        const edgeProx = Math.pow(Math.abs(Math.cos(theta)), 4);
        rimMask[j] = 1 - 0.82 * edgeProx;
      } else {
        rimMask[j] = 1;
      }
    }
    const applyFairStep = (factor: number) => {
      scratch.set(positions);
      for (let i = 1; i < segmentsX; i++) {
        for (let j = 0; j < segmentsRadial; j++) {
          const w = factor * rimMask[j];
          const idx = (i * stride + j) * 3;
          const jPrev = (j - 1 + segmentsRadial) % segmentsRadial;
          const jNext = (j + 1) % segmentsRadial;
          const n0 = ((i - 1) * stride + j) * 3;
          const n1 = ((i + 1) * stride + j) * 3;
          const n2 = (i * stride + jPrev) * 3;
          const n3 = (i * stride + jNext) * 3;
          const ax = (positions[n0] + positions[n1] + positions[n2] + positions[n3]) * 0.25;
          const ay = (positions[n0 + 1] + positions[n1 + 1] + positions[n2 + 1] + positions[n3 + 1]) * 0.25;
          const az = (positions[n0 + 2] + positions[n1 + 2] + positions[n2 + 2] + positions[n3 + 2]) * 0.25;
          scratch[idx] = positions[idx] + w * (ax - positions[idx]);
          scratch[idx + 1] = positions[idx + 1] + w * (ay - positions[idx + 1]);
          scratch[idx + 2] = positions[idx + 2] + w * (az - positions[idx + 2]);
        }
        // Keep seam vertex welded identically to j = 0
        const s0 = (i * stride) * 3;
        const sN = (i * stride + segmentsRadial) * 3;
        scratch[sN] = scratch[s0];
        scratch[sN + 1] = scratch[s0 + 1];
        scratch[sN + 2] = scratch[s0 + 2];
      }
      positions.set(scratch);
    };
    for (let p = 0; p < smoothPasses; p++) {
      applyFairStep(0.42);
      applyFairStep(-0.44);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // Weld UV seam normals (j = 0 and j = segmentsRadial) so the rim edge has zero shading crease
  const normAttr = geometry.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i <= segmentsX; i++) {
    const idx0 = i * stride;
    const idxN = i * stride + segmentsRadial;
    const nx = normAttr.getX(idx0) + normAttr.getX(idxN);
    const ny = normAttr.getY(idx0) + normAttr.getY(idxN);
    const nz = normAttr.getZ(idx0) + normAttr.getZ(idxN);
    const len = Math.hypot(nx, ny, nz) || 1;
    normAttr.setXYZ(idx0, nx / len, ny / len, nz / len);
    normAttr.setXYZ(idxN, nx / len, ny / len, nz / len);
  }
  normAttr.needsUpdate = true;
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();

  // Compute world positions for interactive 3D control point gizmos
  const controlPointWorldPositions = sculpt.controlPoints.map((cp) => {
    const px = minX + cp.u * fullLength;
    const surf = evaluateSpoonSurfaceHeight(px, cp.v * 12, params, topGeometry, "upper");
    return {
      cp,
      x: px - midX,
      y: surf.y + 5.5,
      z: -cp.v * 12,
    };
  });

  // Compute subdividing plane geometry specs
  const planeSlices = sculpt.planes.map((plane) => {
    const px = minX + plane.positionT * fullLength;
    const surf = evaluateSpoonSurfaceHeight(px, 0, params, topGeometry, "upper");
    return {
      plane,
      x: px - midX,
      yCenter: surf.y + 2,
      halfW: surf.halfW + 14,
      height: Math.max(36, (params.bowlDepth || 14) * 2.2 + 16),
    };
  });

  // Tag structured quad topology grid so TopoMesh overlay can render pure quad flow (no diagonal clutter)
  geometry.userData.topoGrid = { segmentsX, segmentsRadial };

  // Compute live quad-flow aspect score (0..100%) and mean edge length (mm)
  let edgeLenSum = 0;
  let aspectSum = 0;
  let sampleCount = 0;
  const xStep = Math.max(1, Math.floor(segmentsX / 24));
  const rStep = Math.max(1, Math.floor(segmentsRadial / 14));
  for (let i = 0; i < segmentsX; i += xStep) {
    for (let j = 0; j < segmentsRadial; j += rStep) {
      const a = (i * stride + j) * 3;
      const b = ((i + 1) * stride + j) * 3;
      const d = (i * stride + (j + 1)) * 3;
      const du = Math.hypot(
        positions[b] - positions[a],
        positions[b + 1] - positions[a + 1],
        positions[b + 2] - positions[a + 2]
      );
      const dv = Math.hypot(
        positions[d] - positions[a],
        positions[d + 1] - positions[a + 1],
        positions[d + 2] - positions[a + 2]
      );
      if (du > 1e-4 && dv > 1e-4) {
        edgeLenSum += 0.5 * (du + dv);
        aspectSum += Math.min(du, dv) / Math.max(du, dv);
        sampleCount++;
      }
    }
  }
  const avgEdgeMm = sampleCount > 0 ? Number((edgeLenSum / sampleCount).toFixed(2)) : 0;
  const quadAspectScore = sampleCount > 0 ? Math.round((aspectSum / sampleCount) * 100) : 0;
  const triangleCount = Math.floor(indices.length / 3);

  return {
    geometry,
    midX,
    minX,
    maxX,
    totalLength: fullLength,
    effectiveStartT: startT,
    effectiveEndT: endT,
    controlPointWorldPositions,
    planeSlices,
    meshStats: {
      vertices: vertexCount,
      triangles: triangleCount,
      edges: Math.round(indices.length / 2),
      mode: remeshMode,
      segmentsX,
      segmentsRadial,
      smoothPasses,
      avgEdgeMm,
      quadAspectScore,
      densityTier: classifyDensityTier(triangleCount),
    },
  };
}
