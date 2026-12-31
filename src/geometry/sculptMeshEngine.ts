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
import {
  buildPoleFreeClosedQuadMesh,
  quadMeshToBufferGeometry,
  subdivideCatmullClark,
} from "./quadSubdivEngine";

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

  const samples = sampleGeometryPath(topGeometry, 32);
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
        } else {
          if (p0.y > yTop) yTop = p0.y;
          if (p0.y < yBot) yBot = p0.y;
          if (p1.y > yTop) yTop = p1.y;
          if (p1.y < yBot) yBot = p1.y;
          hits += 2;
        }
      }
    }
    if (hits === 1) {
      return { yCenter: (yTop + yBot) * 0.5, halfW: 0.6 };
    }
    if (hits < 2) {
      let closestDist = Infinity;
      let closestY = 0;
      for (let k = 0; k < samples.length; k++) {
        const d = Math.abs(samples[k].x - clampedX);
        if (d < closestDist) {
          closestDist = d;
          closestY = samples[k].y;
        }
      }
      return { yCenter: closestY, halfW: 0.6 };
    }
    return {
      yCenter: (yTop + yBot) * 0.5,
      halfW: Math.max(0.6, (yTop - yBot) * 0.5),
    };
  };

  return { minX, maxX, sampleAtX };
}

interface FrontProfileSampler {
  hasFront: boolean;
  sampleAtX: (x: number) => { yTop: number; yBottom: number; valid: boolean };
}

/**
 * Samples the 2D Front elevation path (frontGeometry) from view 02 so edits to
 * tip lift, bowl depth, neck rise, and handle arch/thickness propagate cleanly to 03 3D Sculpt.
 */
function makeFrontProfileSampler(
  frontGeometry: GeometryPath | undefined
): FrontProfileSampler {
  const pts = frontGeometry?.points;
  if (!pts || pts.length < 4) {
    return {
      hasFront: false,
      sampleAtX: () => ({ yTop: 0, yBottom: 0, valid: false }),
    };
  }
  const samples = sampleGeometryPath(frontGeometry, 32);
  let minX = Infinity;
  let maxX = -Infinity;
  for (let k = 0; k < samples.length; k++) {
    if (samples[k].x < minX) minX = samples[k].x;
    if (samples[k].x > maxX) maxX = samples[k].x;
  }
  if (!isFinite(minX) || maxX - minX < 5) {
    return {
      hasFront: false,
      sampleAtX: () => ({ yTop: 0, yBottom: 0, valid: false }),
    };
  }

  return {
    hasFront: true,
    sampleAtX: (x: number) => {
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
      if (hits < 2 || !isFinite(yTop) || !isFinite(yBot)) {
        return { yTop: 0, yBottom: 0, valid: false };
      }
      return { yTop, yBottom: yBot, valid: true };
    },
  };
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
  sculpt: SculptState | undefined,
  frontSampler?: FrontProfileSampler
): SpoonCrossSection {
  const fullLength = Math.max(10, maxX - minX);
  const u = Math.max(0, Math.min(1, (x - minX) / fullLength));
  const distFromTip = x - minX;
  const sculptMod = evaluateSculptModifiers(u, sculpt);
  const boundary = sampleAtX(x);
  const halfW = Math.max(0.85, boundary.halfW * sculptMod.widthMul);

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
  let cavityDepth =
    bowlDepth * Math.max(0, Math.sin(Math.PI * Math.pow(bx, 0.72))) * rimTipFade * bowlBlend;

  // Continuous spine centerline with ergonomic swan-neck lift + handle arch
  const neckT = smoothstep((distFromTip - neckStart) / Math.max(1, neckEnd - neckStart));
  const handleSpan = Math.max(1, maxX - (minX + neckEnd));
  const hx = Math.max(0, Math.min(1, (x - (minX + neckEnd)) / handleSpan));
  const tipLift = (1 - smoothstep(Math.min(1, bx / 0.65))) * 3.0;
  let spineY =
    tipLift +
    neckRise * neckT +
    Math.sin(Math.PI * hx) * archHeight * neckT +
    sculptMod.pullY;

  let wallT = baseWallT * sculptMod.thicknessMul;
  let handleT = baseHandleT * (1 - hx * 0.16) * sculptMod.thicknessMul;

  // Synchronize elevation envelope with 02 Vector 2D Front view when supplied
  if (frontSampler?.hasFront) {
    const fSample = frontSampler.sampleAtX(x);
    if (fSample.valid) {
      const fThick = Math.max(2.0, Math.min(54, fSample.yTop - fSample.yBottom));
      const fMid = (fSample.yTop + fSample.yBottom) * 0.5;
      // Blend smoothly: handle spine & thickness follow 2D Front directly;
      // bowl rim/belly honor 2D Front top & under-curve depth
      const handleWeight = 1 - bowlBlend;
      const frontSpineTarget = fMid + sculptMod.pullY;
      spineY = spineY * bowlBlend + frontSpineTarget * handleWeight;
      handleT = handleT * (0.25 * bowlBlend) + (fThick * sculptMod.thicknessMul) * (1 - 0.25 * bowlBlend);

      const frontBowlRim = fSample.yTop + sculptMod.pullY;
      const frontBowlDepth = Math.max(0, fThick - baseWallT);
      if (bowlBlend > 0.15) {
        const syncMix = smoothstep((bowlBlend - 0.15) / 0.65) * 0.72;
        spineY = spineY * (1 - syncMix) + frontBowlRim * syncMix;
        cavityDepth = cavityDepth * (1 - syncMix) + frontBowlDepth * rimTipFade * bowlBlend * syncMix;
      }
      wallT = Math.max(2.2, wallT);
    }
  }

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
  // Smoothly regularize near sinA = 0 so the extreme lateral rims (theta = 0 / PI)
  // join upper and lower surfaces with a continuous rounded wooden edge (no pinch/crease).
  const sAbs = Math.sqrt(sinA * sinA + 0.008);
  const smoothSign = sinA / Math.hypot(sinA, 0.22);
  const upperMix = 0.5 + 0.5 * (sinA / Math.hypot(sinA, 0.14));

  const concavity = params.spoonConcavity;
  const hasCutter = Boolean(concavity?.enabled && concavity?.applyBooleanDifference);

  // Smooth handle elliptical profile
  const handleHalfT = sec.handleT * 0.5;
  const handleCrown = Math.pow(sAbs, 0.82) * handleHalfT;
  const handleY = sec.spineY + smoothSign * handleCrown;

  // Smooth spoon bowl scoop (concave upper dish + smooth rounded outer belly)
  let bowlInnerY = sec.spineY - sec.cavityDepth * Math.pow(sAbs, 1.32);
  let bowlOuterY =
    sec.spineY -
    sec.cavityDepth * Math.pow(sAbs, 1.24) -
    sec.wallT * Math.pow(sAbs, 0.68);

  if (hasCutter && concavity && sec.bowlBlend > 0.01) {
    const cutterEval = evaluateCutterAt(concavity, sec.distFromTip, lateralCoord);
    if (cutterEval.inside) {
      // Clamp cutter depth so it never pushes wildly below the outer shell
      const safeCavity = Math.max(-sec.cavityDepth * 1.15 - 2, cutterEval.zCavity);
      const safeOuter = safeCavity - sec.wallT;
      bowlInnerY = Math.min(bowlInnerY, sec.spineY + safeCavity * Math.pow(sAbs, 1.15));
      bowlOuterY = Math.min(bowlOuterY, sec.spineY + safeOuter * Math.pow(sAbs, 0.92));
    }
  }

  // Blend smoothly across upper/lower bowl rim and between bowl and handle so surfaces NEVER step or tear
  const bowlY = bowlOuterY * (1 - upperMix) + bowlInnerY * upperMix;
  const t = sec.bowlBlend;
  const lipThicknessOffset = t * sec.wallT * 0.28 * (1 - absSin) * smoothSign;

  let yOut = handleY * (1 - t) + bowlY * t + lipThicknessOffset;

  // Apply explicit Edge Fillet / Chamfer profile shaping near the lateral rim (absSin -> 0)
  const edgeProfile = params.sculptState?.remesh?.edgeProfile || "smooth";
  const edgeBevelMm = Math.max(0, Math.min(4.0, params.sculptState?.remesh?.edgeBevelMm ?? 0));
  if (edgeProfile !== "smooth" && edgeBevelMm > 0.05) {
    const rimFrac = Math.min(0.55, Math.max(0.08, edgeBevelMm / Math.max(3, sec.halfW)));
    const distFromEdge = Math.max(0, 1 - Math.min(1, Math.abs(lateralCoord - sec.yCenter) / Math.max(0.5, sec.halfW)));
    if (distFromEdge < rimFrac) {
      const k = distFromEdge / rimFrac; // 0 right on rim edge, 1 inside bevel zone
      const sign = sinA / Math.hypot(sinA, 0.18);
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
  surface: "upper" | "lower" = "upper",
  frontGeometry?: GeometryPath
): { y: number; u: number; halfW: number } {
  const { minX, maxX, sampleAtX } = makeOutlineSampler(topGeometry, params);
  const frontSampler = frontGeometry ? makeFrontProfileSampler(frontGeometry) : undefined;
  const sec = evaluateSpoonSection(x, minX, maxX, params, sampleAtX, params.sculptState, frontSampler);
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
  topGeometry?: GeometryPath,
  frontGeometry?: GeometryPath
): FastSculptMeshResult {
  const sculpt = params.sculptState || getDefaultSculptState();
  const { minX, maxX, sampleAtX } = makeOutlineSampler(topGeometry, params);
  const frontSampler = frontGeometry ? makeFrontProfileSampler(frontGeometry) : undefined;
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
  // Always build from a closed pole-free all-quad control cage refined by Catmull-Clark
  // quad subdivision (>= 1 pass; 2 passes for smooth_subdiv or high smoothPasses).
  const subdivLevels = remeshMode === "smooth_subdiv" || smoothPasses >= 3 ? 2 : 1;
  const baseX =
    subdivLevels === 2
      ? Math.max(12, Math.round(segmentsX / 4))
      : Math.max(16, Math.round(segmentsX / 2));
  const baseR =
    subdivLevels === 2
      ? snapEven(Math.max(8, Math.round(segmentsRadial / 4)), 8, 28, 2)
      : snapEven(Math.max(8, Math.round(segmentsRadial / 2)), 8, 48, 2);

  const cageVertCount = (baseX + 1) * baseR;
  const positions = new Float32Array(cageVertCount * 3);
  const uvs = new Float32Array(cageVertCount * 2);
  const colors = new Float32Array(cageVertCount * 3);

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
      const sec = evaluateSpoonSection(minX + uSample * fullLength, minX, maxX, params, sampleAtX, sculpt, frontSampler);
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
  let startEndHalfW = 2;
  let finishEndHalfW = 2;

  // Exact circumradius factor compensating half-step radial chord sag (cos(pi/baseR))
  // so the subdivided 3D silhouette aligns tightly with the 02 Vector 2D outline.
  const chordComp = 1 / Math.cos(Math.PI / baseR);

  for (let i = 0; i <= baseX; i++) {
    const localU = i === 0 ? 0 : i === baseX ? 1 : warpLocalU(i / baseX);
    const u = startT + localU * (endT - startT);
    const x = minX + u * fullLength;
    const sec = evaluateSpoonSection(x, minX, maxX, params, sampleAtX, sculpt, frontSampler);
    const cageHalfW = sec.halfW * chordComp;
    if (i === 0) startEndHalfW = cageHalfW;
    if (i === baseX) finishEndHalfW = cageHalfW;

    // Map stress scalar to cyan-amber-crimson palette
    const s = sec.stress;
    const sr = s < 0.5 ? s * 0.4 : 0.2 + (s - 0.5) * 1.6;
    const sg = s < 0.5 ? 0.65 + s * 0.5 : 0.9 - (s - 0.5) * 1.25;
    const sb = s < 0.5 ? 0.95 - s * 0.8 : 0.55 - (s - 0.5) * 0.9;

    // Half-step radial angle offset so no vertices sit on or pinch at theta = 0 / PI lateral rims
    for (let j = 0; j < baseR; j++) {
      const theta = ((j + 0.5) / baseR) * Math.PI * 2;
      const cosA = Math.cos(theta);
      const sinA = Math.sin(theta);
      const lateralCoord = sec.yCenter + cosA * cageHalfW;
      const vertY = evaluateRingPointY(sec, sinA, lateralCoord, params);
      // Periodic UV across width eliminates seam wrap streaks on welded rings
      const vPeriodic = Math.acos(Math.max(-1, Math.min(1, cosA))) / Math.PI;

      positions[ptr3] = x - midX;
      positions[ptr3 + 1] = vertY;
      positions[ptr3 + 2] = -lateralCoord;
      uvs[ptr2] = u;
      uvs[ptr2 + 1] = vPeriodic;
      colors[ptr3] = sr;
      colors[ptr3 + 1] = sg;
      colors[ptr3 + 2] = sb;
      ptr3 += 3;
      ptr2 += 2;
    }
  }

  // Optional volume-preserving Taubin Laplacian fairing on the welded control cage
  // prior to Catmull-Clark subdivision (respects crisp bevel rim preservation when enabled).
  if (smoothPasses > 0) {
    const cageFairPasses = Math.min(2, smoothPasses);
    const scratch = new Float32Array(positions.length);
    const rimMask = new Float32Array(baseR);
    for (let j = 0; j < baseR; j++) {
      if (preserveRim && edgeProfile !== "smooth") {
        const theta = ((j + 0.5) / baseR) * Math.PI * 2;
        const edgeProx = Math.pow(Math.abs(Math.cos(theta)), 4);
        rimMask[j] = 1 - 0.82 * edgeProx;
      } else {
        rimMask[j] = 1;
      }
    }
    const applyFairStep = (factor: number) => {
      scratch.set(positions);
      for (let i = 1; i < baseX; i++) {
        for (let j = 0; j < baseR; j++) {
          const w = factor * rimMask[j];
          const idx = (i * baseR + j) * 3;
          const jPrev = (j - 1 + baseR) % baseR;
          const jNext = (j + 1) % baseR;
          const n0 = ((i - 1) * baseR + j) * 3;
          const n1 = ((i + 1) * baseR + j) * 3;
          const n2 = (i * baseR + jPrev) * 3;
          const n3 = (i * baseR + jNext) * 3;
          const ax = (positions[n0] + positions[n1] + positions[n2] + positions[n3]) * 0.25;
          const ay = (positions[n0 + 1] + positions[n1 + 1] + positions[n2 + 1] + positions[n3 + 1]) * 0.25;
          const az = (positions[n0 + 2] + positions[n1 + 2] + positions[n2 + 2] + positions[n3 + 2]) * 0.25;
          scratch[idx] = positions[idx] + w * (ax - positions[idx]);
          scratch[idx + 1] = positions[idx + 1] + w * (ay - positions[idx + 1]);
          scratch[idx + 2] = positions[idx + 2] + w * (az - positions[idx + 2]);
        }
      }
      positions.set(scratch);
    };
    for (let p = 0; p < cageFairPasses; p++) {
      applyFairStep(0.36);
      applyFairStep(-0.38);
    }
  }

  // Scale rounded cap dome gently with the narrower end ring so narrow tips never fold
  const endCapBulgeMm = Math.min(1.6, Math.max(0.35, Math.min(startEndHalfW, finishEndHalfW) * 0.22));
  let qMesh = buildPoleFreeClosedQuadMesh({
    ringsX: baseX,
    radialQuads: baseR,
    positions,
    uvs,
    colors,
    endCapBulgeMm,
  });

  // Always refine with Catmull-Clark quad subdivision (subdivLevels >= 1)
  for (let lvl = 0; lvl < subdivLevels; lvl++) {
    qMesh = subdivideCatmullClark(qMesh);
  }

  const built = quadMeshToBufferGeometry(qMesh, subdivLevels);
  const geometry = built.geometry;

  // Compute world positions for interactive 3D control point gizmos
  const controlPointWorldPositions = sculpt.controlPoints.map((cp) => {
    const px = minX + cp.u * fullLength;
    const surf = evaluateSpoonSurfaceHeight(px, cp.v * 12, params, topGeometry, "upper", frontGeometry);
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
    const surf = evaluateSpoonSurfaceHeight(px, 0, params, topGeometry, "upper", frontGeometry);
    return {
      plane,
      x: px - midX,
      yCenter: surf.y + 2,
      halfW: surf.halfW + 14,
      height: Math.max(36, (params.bowlDepth || 14) * 2.2 + 16),
    };
  });

  const vertexCount = geometry.getAttribute("position").count;
  const triangleCount = built.quadCount * 2;
  const outSegmentsX = baseX * (1 << subdivLevels);
  const outSegmentsRadial = baseR * (1 << subdivLevels);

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
      edges: built.edgeCount,
      mode: remeshMode,
      segmentsX: outSegmentsX,
      segmentsRadial: outSegmentsRadial,
      smoothPasses,
      avgEdgeMm: built.avgEdgeMm,
      quadAspectScore: built.quadAspectScore,
      densityTier: classifyDensityTier(triangleCount),
    },
  };
}
