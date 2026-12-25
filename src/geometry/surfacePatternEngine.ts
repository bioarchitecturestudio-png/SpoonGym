import {
  DesignParameters,
  DesignState,
  GeometryPath,
  Point2D,
  Point3D,
  SurfacePatternConfig,
} from "../types/design";
import { sampleGeometryPath } from "./bezier";
import { evaluateSpoonSurfaceHeight } from "./sculptMeshEngine";

/**
 * Mulberry32 deterministic PRNG so every seed reproduces identical
 * procedural variants, vector relief paths, and PDF sheets.
 */
export function createSeededRng(seed: number): () => number {
  let state = (Math.floor(seed) || 1337) >>> 0;
  return () => {
    state += 0x6d2b79f5;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function getDefaultSurfacePattern(seed = 4072): SurfacePatternConfig {
  return {
    enabled: true,
    seed,
    mode: "hybrid",
    zone: "full",
    parallelSpacingMm: 3.4,
    parallelAngleDeg: 18,
    parallelWaveAmpMm: 1.4,
    parallelWaveFreq: 2.2,
    growthIterations: 22,
    growthDensity: 1.0,
    growthRepulsionMm: 2.6,
    isoRingCount: 7,
    edgeInsetMm: 2.2,
    visualStyle: "luminous_tubes",
    lineWidthMm: 0.72,
    showSequenceB: false,
    showBlockStock: false,
    cncBlockMarginMm: 14,
    cncBlockThicknessMm: 32,
    cncPinDiameterMm: 6,
    carveDepthMm: 0.9,
  };
}

export interface PatternPolyline2D {
  points: Point2D[];
  kind: "parallel" | "differential_growth" | "contour_iso";
  closed?: boolean;
}

export interface PatternPolyline3D {
  points: Point3D[];
  normals: Point3D[];
  kind: "parallel" | "differential_growth" | "contour_iso";
  closed?: boolean;
}

export interface SurfacePatternResult {
  polylines2D: PatternPolyline2D[];
  polylines3D: PatternPolyline3D[];
  backPolylines3D: PatternPolyline3D[];
  contour2D: Point2D[];
  contour3D: Point3D[];
  registrationPins: Array<{ x: number; y: number; r: number; label: string }>;
  blockBounds: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    width: number;
    height: number;
  };
  midX: number;
  stats: {
    parallelCount: number;
    growthNodeCount: number;
    isoCount: number;
    totalPathLengthMm: number;
    sequenceAEstPaths: number;
    sequenceBEstPaths: number;
  };
}

/**
 * Ray-casting point-in-polygon test against the sampled spoon outline.
 */
function pointInPolygon(x: number, y: number, poly: Point2D[]): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Fast approximate distance check to keep carved toolpaths safely inset from the spoon rim.
 */
function isPointInsideInset(x: number, y: number, poly: Point2D[], insetMm: number): boolean {
  if (!pointInPolygon(x, y, poly)) return false;
  if (insetMm <= 0.05) return true;
  const rSq = insetMm * insetMm;
  const len = poly.length;
  for (let i = 0; i < len; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % len];
    const vx = b.x - a.x;
    const vy = b.y - a.y;
    const segLenSq = vx * vx + vy * vy;
    let t = 0;
    if (segLenSq > 1e-6) {
      t = Math.max(0, Math.min(1, ((x - a.x) * vx + (y - a.y) * vy) / segLenSq));
    }
    const px = a.x + t * vx;
    const py = a.y + t * vy;
    const dx = x - px;
    const dy = y - py;
    if (dx * dx + dy * dy < rSq) return false;
  }
  return true;
}

/**
 * Returns X/Y bounds for the chosen surface pattern zone.
 */
function getZoneBounds(
  poly: Point2D[],
  zone: SurfacePatternConfig["zone"],
  bowlLength: number
): { minX: number; maxX: number; minY: number; maxY: number; midX: number; maxHalfW: number } {
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  if (!isFinite(minX)) {
    return { minX: 0, maxX: 220, minY: -24, maxY: 24, midX: 110, maxHalfW: 24 };
  }

  const totalL = maxX - minX;
  let zMinX = minX + 3.5;
  let zMaxX = maxX - 3.5;

  if (zone === "bowl") {
    zMaxX = minX + Math.min(bowlLength * 1.05, totalL * 0.62);
  } else if (zone === "handle") {
    zMinX = minX + Math.min(bowlLength + 10, totalL * 0.48);
  }

  return {
    minX: zMinX,
    maxX: zMaxX,
    minY,
    maxY,
    midX: (minX + maxX) / 2,
    maxHalfW: Math.max(8, (maxY - minY) / 2),
  };
}

/**
 * Chaikin corner-cutting subdivision for silky-smooth organic relief curves.
 */
function chaikinSmooth(points: Point2D[], closed: boolean, passes = 2): Point2D[] {
  let current = points;
  for (let p = 0; p < passes; p++) {
    if (current.length < 3) break;
    const next: Point2D[] = [];
    const len = closed ? current.length : current.length - 1;
    if (!closed) next.push(current[0]);
    for (let i = 0; i < len; i++) {
      const a = current[i];
      const b = current[(i + 1) % current.length];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    if (!closed) next.push(current[current.length - 1]);
    current = next;
  }
  return current;
}

/**
 * Computes fast 2D parallel line relief paths clipped cleanly to the spoon outline,
 * rim inset margin, and selected zone.
 */
function generateParallelLines2D(
  contour: Point2D[],
  params: DesignParameters,
  config: SurfacePatternConfig,
  rng: () => number
): PatternPolyline2D[] {
  const results: PatternPolyline2D[] = [];
  const bounds = getZoneBounds(contour, config.zone, params.bowlLength || 65);
  const insetMm = Math.max(0, Math.min(8, config.edgeInsetMm ?? 2.2));

  const spacing = Math.max(1.5, Math.min(14, config.parallelSpacingMm || 3.4));
  const angleRad = ((config.parallelAngleDeg || 0) * Math.PI) / 180;
  const cosA = Math.cos(angleRad);
  const sinA = Math.sin(angleRad);

  const waveAmp = Math.max(0, Math.min(8, config.parallelWaveAmpMm || 0));
  const waveFreq = Math.max(0.4, Math.min(10, config.parallelWaveFreq || 2.0));
  const phaseJitter = rng() * Math.PI * 2;

  const cx = (bounds.minX + bounds.maxX) / 2;
  const cy = (bounds.minY + bounds.maxY) / 2;
  const diag = Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.62;
  const stepAlong = Math.max(1.8, Math.min(4.2, diag / 78));

  for (let v = -diag; v <= diag; v += spacing) {
    let activeRun: Point2D[] = [];
    const linePhase = phaseJitter + v * 0.085;

    for (let u = -diag; u <= diag; u += stepAlong) {
      const wave =
        waveAmp * Math.sin((u / Math.max(16, diag)) * Math.PI * 2 * waveFreq + linePhase);
      const lx = u;
      const ly = v + wave;

      const px = cx + lx * cosA - ly * sinA;
      const py = cy + lx * sinA + ly * cosA;

      const inZone = px >= bounds.minX && px <= bounds.maxX;
      if (inZone && isPointInsideInset(px, py, contour, insetMm)) {
        activeRun.push({ x: px, y: py });
      } else {
        if (activeRun.length >= 2) {
          results.push({ points: activeRun, kind: "parallel", closed: false });
        }
        activeRun = [];
      }
    }

    if (activeRun.length >= 2) {
      results.push({ points: activeRun, kind: "parallel", closed: false });
    }
  }

  return results;
}

/**
 * Generates crisp nested topographic iso-contour rings following the true spoon silhouette,
 * with subtle harmonic seed modulation for sculptural architectural lines.
 */
function generateContourIso2D(
  contour: Point2D[],
  params: DesignParameters,
  config: SurfacePatternConfig,
  rng: () => number
): PatternPolyline2D[] {
  const results: PatternPolyline2D[] = [];
  if (contour.length < 6) return results;

  const bounds = getZoneBounds(contour, config.zone, params.bowlLength || 65);
  const insetMm = Math.max(0.4, Math.min(8, config.edgeInsetMm ?? 2.2));
  const ringCount = Math.max(2, Math.min(16, Math.round(config.isoRingCount ?? 7)));
  const waveAmp = Math.max(0, Math.min(4.5, config.parallelWaveAmpMm || 0));
  const phase = rng() * Math.PI * 2;
  const cx = (bounds.minX + bounds.maxX) * 0.5;
  const cy = (bounds.minY + bounds.maxY) * 0.5;

  // Build radial profile lookup by angle around the zone centroid
  const sampleCount = 72;
  const radii = new Float32Array(sampleCount);
  const maxReach = Math.hypot(bounds.maxX - bounds.minX, bounds.maxY - bounds.minY) * 0.72;

  for (let i = 0; i < sampleCount; i++) {
    const a = (i / sampleCount) * Math.PI * 2;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    // Binary search distance to clipped zone boundary
    let lo = 0;
    let hi = maxReach;
    for (let s = 0; s < 10; s++) {
      const mid = (lo + hi) * 0.5;
      const px = cx + dx * mid;
      const py = cy + dy * mid;
      if (px >= bounds.minX && px <= bounds.maxX && isPointInsideInset(px, py, contour, insetMm)) {
        lo = mid;
      } else {
        hi = mid;
      }
    }
    radii[i] = lo;
  }

  // Smooth the radial profile slightly so inner contours stay graceful
  const smoothedR = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    const prev = radii[(i - 1 + sampleCount) % sampleCount];
    const curr = radii[i];
    const next = radii[(i + 1) % sampleCount];
    smoothedR[i] = prev * 0.25 + curr * 0.5 + next * 0.25;
  }

  for (let rIdx = 1; rIdx <= ringCount; rIdx++) {
    const scale = 0.14 + (0.84 * rIdx) / ringCount;
    const ringPts: Point2D[] = [];
    for (let i = 0; i < sampleCount; i++) {
      const a = (i / sampleCount) * Math.PI * 2;
      const ripple =
        waveAmp * 0.35 * Math.sin(a * (3 + (rIdx % 3)) + phase + rIdx * 0.55) * scale;
      const rr = Math.max(0.5, smoothedR[i] * scale + ripple);
      const px = cx + Math.cos(a) * rr;
      const py = cy + Math.sin(a) * rr;
      if (isPointInsideInset(px, py, contour, Math.max(0.2, insetMm * 0.6))) {
        ringPts.push({ x: px, y: py });
      }
    }
    if (ringPts.length >= 12) {
      results.push({
        points: chaikinSmooth(ringPts, true, 1),
        kind: "contour_iso",
        closed: true,
      });
    }
  }

  return results;
}

/**
 * Ultra-fast bounded 2D Differential Growth curve generator.
 * Produces organic coral/meandering carved relief paths contained strictly inside
 * the selected spoon zone (bowl, handle, or full spine).
 */
function generateDifferentialGrowth2D(
  contour: Point2D[],
  params: DesignParameters,
  config: SurfacePatternConfig,
  rng: () => number
): { polylines: PatternPolyline2D[]; nodeCount: number } {
  const bounds = getZoneBounds(contour, config.zone, params.bowlLength || 65);
  const insetMm = Math.max(0.5, Math.min(8, config.edgeInsetMm ?? 2.2));
  const iterations = Math.max(1, Math.min(60, Math.round(config.growthIterations ?? 22)));
  const density = Math.max(0.45, Math.min(2.0, config.growthDensity || 1.0));
  const growthRate = Math.max(0.4, Math.min(1.8, config.growthRate ?? 1.0));
  const expansionZone = config.growthExpansionZone || "auto";

  const spanX = Math.max(16, bounds.maxX - bounds.minX);
  const repulsionDist =
    Math.max(1.5, Math.min(9.0, config.growthRepulsionMm || 2.6)) *
    (1 / density + 0.32) *
    0.7;
  const splitThreshold = repulsionDist * (1.16 - Math.min(0.28, (growthRate - 0.8) * 0.18));
  const maxNodes = Math.round(Math.min(460, 220 + density * 120));

  // Resolve expansion zone seed center, ellipse aspect, and allowed X window
  let cx = bounds.minX + spanX * 0.48;
  let cy = 0;
  let initRx = Math.min(spanX * 0.28, 24);
  let initRy = Math.min(bounds.maxHalfW * 0.38, 12.5);
  let zoneMinX = bounds.minX + 1.2;
  let zoneMaxX = bounds.maxX - 1.2;

  if (expansionZone === "bowl_center") {
    cx = bounds.minX + Math.min((params.bowlLength || 66) * 0.5, spanX * 0.28);
    initRx = Math.min(18, (params.bowlLength || 66) * 0.25);
    initRy = Math.min(11, (params.bowlWidth || 46) * 0.26);
    zoneMaxX = bounds.minX + Math.min((params.bowlLength || 66) * 1.05, spanX * 0.58);
  } else if (expansionZone === "bowl_rim") {
    cx = bounds.minX + Math.min((params.bowlLength || 66) * 0.52, spanX * 0.28);
    initRx = Math.min(26, (params.bowlLength || 66) * 0.38);
    initRy = Math.min(16, (params.bowlWidth || 46) * 0.38);
    zoneMaxX = bounds.minX + Math.min((params.bowlLength || 66) * 1.08, spanX * 0.62);
  } else if (expansionZone === "neck_bridge") {
    cx = bounds.minX + spanX * 0.45;
    initRx = Math.min(26, spanX * 0.22);
    initRy = Math.min(5.5, (params.neckWidth || 16) * 0.32);
    zoneMinX = bounds.minX + spanX * 0.24;
    zoneMaxX = bounds.minX + spanX * 0.72;
  } else if (expansionZone === "handle_spine") {
    cx = bounds.minX + spanX * 0.72;
    initRx = Math.min(34, spanX * 0.22);
    initRy = Math.min(5.4, (params.handleWidth || 18) * 0.3);
    zoneMinX = bounds.minX + spanX * 0.46;
  } else if (config.zone === "handle") {
    cx = bounds.minX + spanX * 0.5;
  }

  const growSeedRing = (
    seedCx: number,
    seedCy: number,
    rx: number,
    ry: number,
    localMinX: number,
    localMaxX: number,
    seedCount: number,
    localMaxNodes: number
  ): Point2D[] => {
    let nodes: Point2D[] = [];
    for (let i = 0; i < seedCount; i++) {
      const a = (i / seedCount) * Math.PI * 2;
      const jitter = 0.85 + rng() * 0.3;
      const pt = {
        x: seedCx + Math.cos(a) * rx * jitter,
        y: seedCy + Math.sin(a) * ry * jitter,
      };
      if (isPointInsideInset(pt.x, pt.y, contour, insetMm)) {
        nodes.push(pt);
      } else {
        nodes.push({ x: seedCx + Math.cos(a) * rx * 0.45, y: seedCy + Math.sin(a) * ry * 0.45 });
      }
    }

    for (let iter = 0; iter < iterations; iter++) {
      const forces: Point2D[] = nodes.map(() => ({ x: 0, y: 0 }));
      const n = nodes.length;
      const repRad = repulsionDist * 1.76;
      const repSq = repRad * repRad;

      for (let i = 0; i < n; i++) {
        const a = nodes[i];
        for (let j = i + 2; j < n; j++) {
          if (i === 0 && j === n - 1) continue;
          const b = nodes[j];
          const dx = a.x - b.x;
          const dy = a.y - b.y;
          const dSq = dx * dx + dy * dy;
          if (dSq > 0.0001 && dSq < repSq) {
            const d = Math.sqrt(dSq);
            const f = ((repRad - d) / repRad) * 0.62 * growthRate;
            const fx = (dx / d) * f;
            const fy = (dy / d) * f;
            forces[i].x += fx;
            forces[i].y += fy;
            forces[j].x -= fx;
            forces[j].y -= fy;
          }
        }
      }

      for (let i = 0; i < n; i++) {
        const prev = nodes[(i - 1 + n) % n];
        const curr = nodes[i];
        const next = nodes[(i + 1) % n];
        const midX = (prev.x + next.x) * 0.5;
        const midY = (prev.y + next.y) * 0.5;

        forces[i].x += (midX - curr.x) * 0.34 + (rng() - 0.5) * 0.16 * growthRate;
        forces[i].y += (midY - curr.y) * 0.34 + (rng() - 0.5) * 0.14 * growthRate;
      }

      const maxStep = 1.6 * growthRate;
      for (let i = 0; i < n; i++) {
        const candX = nodes[i].x + Math.max(-maxStep, Math.min(maxStep, forces[i].x));
        const candY = nodes[i].y + Math.max(-maxStep, Math.min(maxStep, forces[i].y));

        const inZone = candX >= localMinX && candX <= localMaxX;
        if (inZone && isPointInsideInset(candX, candY, contour, insetMm)) {
          nodes[i].x = candX;
          nodes[i].y = candY;
        } else {
          nodes[i].x += (seedCx - nodes[i].x) * 0.06;
          nodes[i].y += (seedCy - nodes[i].y) * 0.06;
        }
      }

      if (nodes.length < localMaxNodes) {
        const nextNodes: Point2D[] = [];
        for (let i = 0; i < nodes.length; i++) {
          const a = nodes[i];
          const b = nodes[(i + 1) % nodes.length];
          nextNodes.push(a);
          const dist = Math.hypot(b.x - a.x, b.y - a.y);
          if (dist > splitThreshold && nextNodes.length < localMaxNodes) {
            nextNodes.push({
              x: (a.x + b.x) * 0.5 + (rng() - 0.5) * 0.2,
              y: (a.y + b.y) * 0.5 + (rng() - 0.5) * 0.2,
            });
          }
        }
        nodes = nextNodes;
      }
    }

    return chaikinSmooth(nodes, true, 2);
  };

  const polylines: PatternPolyline2D[] = [];
  let nodeCount = 0;

  if (expansionZone === "dual_island") {
    const bCx = bounds.minX + Math.min((params.bowlLength || 66) * 0.52, spanX * 0.26);
    const bowlRing = growSeedRing(
      bCx,
      0,
      Math.min(18, (params.bowlLength || 66) * 0.24),
      Math.min(11, (params.bowlWidth || 46) * 0.26),
      bounds.minX + 1.2,
      bounds.minX + spanX * 0.5,
      16,
      Math.round(maxNodes * 0.55)
    );
    polylines.push({ points: bowlRing, kind: "differential_growth", closed: true });
    nodeCount += bowlRing.length;

    const hCx = bounds.minX + spanX * 0.72;
    const handleRing = growSeedRing(
      hCx,
      0,
      Math.min(28, spanX * 0.16),
      Math.min(5.2, (params.handleWidth || 18) * 0.28),
      bounds.minX + spanX * 0.5,
      bounds.maxX - 1.2,
      16,
      Math.round(maxNodes * 0.45)
    );
    polylines.push({ points: handleRing, kind: "differential_growth", closed: true });
    nodeCount += handleRing.length;
  } else {
    const primary = growSeedRing(cx, cy, initRx, initRy, zoneMinX, zoneMaxX, 20, maxNodes);
    polylines.push({ points: primary, kind: "differential_growth", closed: true });
    nodeCount = primary.length;

    // Secondary harmonic island on full mode when expansionZone === "auto"
    if (expansionZone === "auto" && config.zone === "full" && params.handleLength > 70) {
      const hCenter = bounds.minX + spanX * 0.72;
      const hNodes: Point2D[] = [];
      const count = 18;
      const rx = Math.min(30, spanX * 0.16);
      const ry = Math.min(5.6, (params.handleWidth || 18) * 0.3);
      const islandPhase = rng() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        const a = (i / count) * Math.PI * 2;
        const wob = 1 + 0.26 * Math.sin(a * 4 + islandPhase) * Math.min(1.4, iterations / 22);
        const px = hCenter + Math.cos(a) * rx * wob;
        const py = Math.sin(a) * ry * wob;
        if (isPointInsideInset(px, py, contour, Math.max(0.8, insetMm * 0.85))) {
          hNodes.push({ x: px, y: py });
        }
      }
      if (hNodes.length >= 4) {
        const smoothH = chaikinSmooth(hNodes, true, 2);
        polylines.push({ points: smoothH, kind: "differential_growth", closed: true });
        nodeCount += smoothH.length;
      }
    }
  }

  return { polylines, nodeCount };
}

/**
 * Estimates unit surface normal at (x, lateralY) via fast central finite differences.
 */
function sampleSurfacePointAndNormal(
  x: number,
  lateralY: number,
  params: DesignParameters,
  topGeometry: GeometryPath | undefined,
  surface: "upper" | "lower",
  midX: number,
  liftMm: number
): { pt: Point3D; normal: Point3D } {
  const eps = 0.65;
  const hC = evaluateSpoonSurfaceHeight(x, lateralY, params, topGeometry, surface).y;
  const hPx = evaluateSpoonSurfaceHeight(x + eps, lateralY, params, topGeometry, surface).y;
  const hMx = evaluateSpoonSurfaceHeight(x - eps, lateralY, params, topGeometry, surface).y;
  const hPy = evaluateSpoonSurfaceHeight(x, lateralY + eps, params, topGeometry, surface).y;
  const hMy = evaluateSpoonSurfaceHeight(x, lateralY - eps, params, topGeometry, surface).y;

  // World frame: X = x - midX, Y = height, Z = -lateralY
  const tx = 2 * eps;
  const tyX = hPx - hMx;
  const dz = -2 * eps;
  const tyZ = hPy - hMy;

  // Cross product (tangentZ x tangentX) pointing outward (+Y for upper, -Y for lower)
  const ux = tx;
  const uy = tyX;
  const uz = 0;

  const vx = 0;
  const vy = tyZ;
  const vz = dz;

  let nx = vy * uz - vz * uy;
  let ny = vz * ux - vx * uz;
  let nz = vx * uy - vy * ux;

  const sign = surface === "upper" ? 1 : -1;
  if (ny * sign < 0) {
    nx = -nx;
    ny = -ny;
    nz = -nz;
  }

  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;

  return {
    pt: {
      x: x - midX + nx * liftMm,
      y: hC + ny * liftMm,
      z: -lateralY + nz * liftMm,
    },
    normal: { x: nx, y: ny, z: nz },
  };
}

/**
 * Generates both 2D CNC vectors AND 3D curved-surface projected polylines with normals
 * driven deterministically by the seed inside `config`.
 */
export function generateSurfacePatterns(
  params: DesignParameters,
  topGeometry?: GeometryPath,
  overrideConfig?: Partial<SurfacePatternConfig>
): SurfacePatternResult {
  const config: SurfacePatternConfig = {
    ...getDefaultSurfacePattern(params.surfacePattern?.seed ?? 4072),
    ...(params.surfacePattern || {}),
    ...(overrideConfig || {}),
  };

  const contour2D = topGeometry?.points?.length
    ? sampleGeometryPath(topGeometry, 20)
    : sampleDefaultContour(params);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const p of contour2D) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  if (!isFinite(minX)) {
    minX = 0;
    maxX = params.overallLength || 220;
    minY = -(params.bowlWidth || 48) / 2;
    maxY = (params.bowlWidth || 48) / 2;
  }
  const midX = (minX + maxX) / 2;
  const margin = config.cncBlockMarginMm || 14;
  const pinR = (config.cncPinDiameterMm || 6) / 2;

  const blockBounds = {
    minX: minX - margin,
    maxX: maxX + margin,
    minY: minY - margin,
    maxY: maxY + margin,
    width: maxX - minX + margin * 2,
    height: maxY - minY + margin * 2,
  };

  // 4 asymmetric CNC flip registration pin holes for exact Sequence A <-> Sequence B indexing
  const registrationPins = [
    { x: blockBounds.minX + pinR + 4, y: blockBounds.minY + pinR + 4, r: pinR, label: "PIN-1" },
    { x: blockBounds.maxX - pinR - 4, y: blockBounds.minY + pinR + 4, r: pinR, label: "PIN-2" },
    { x: blockBounds.maxX - pinR - 4, y: blockBounds.maxY - pinR - 4, r: pinR, label: "PIN-3" },
    { x: blockBounds.minX + pinR + 4, y: blockBounds.maxY - pinR - 4, r: pinR, label: "PIN-4" },
  ];

  const rng = createSeededRng(config.seed);
  const polylines2D: PatternPolyline2D[] = [];
  let parallelCount = 0;
  let growthNodeCount = 0;
  let isoCount = 0;

  if (config.enabled && config.mode !== "none") {
    if (config.mode === "parallel" || config.mode === "hybrid") {
      const parallelLines = generateParallelLines2D(contour2D, params, config, rng);
      polylines2D.push(...parallelLines);
      parallelCount = parallelLines.length;
    }

    if (config.mode === "contour_iso" || config.mode === "hybrid") {
      const isoRings = generateContourIso2D(contour2D, params, config, rng);
      // In hybrid mode, blend a subtle outer subset of iso rings so it complements without clutter
      const selected =
        config.mode === "hybrid"
          ? isoRings.filter((_, idx) => idx === isoRings.length - 1 || idx === Math.floor(isoRings.length * 0.5))
          : isoRings;
      polylines2D.push(...selected);
      isoCount = selected.length;
    }

    if (config.mode === "differential_growth" || config.mode === "hybrid") {
      const growth = generateDifferentialGrowth2D(contour2D, params, config, rng);
      polylines2D.push(...growth.polylines);
      growthNodeCount = growth.nodeCount;
    }
  }

  // Project 2D paths directly onto the curved 3D spoon upper surface with surface normals
  const surfaceLift = 0.24;
  const polylines3D: PatternPolyline3D[] = polylines2D.map((pl) => {
    const pts3D: Point3D[] = [];
    const normals: Point3D[] = [];
    for (const pt of pl.points) {
      const res = sampleSurfacePointAndNormal(
        pt.x,
        pt.y,
        params,
        topGeometry,
        "upper",
        midX,
        surfaceLift
      );
      pts3D.push(res.pt);
      normals.push(res.normal);
    }
    return {
      points: pts3D,
      normals,
      kind: pl.kind,
      closed: pl.closed,
    };
  });

  // Sequence B lower-surface projection (used in transparent X-Ray / stock preview)
  const backPolylines3D: PatternPolyline3D[] = [];
  if (config.showSequenceB) {
    const backSubset = polylines2D.filter(
      (pl, idx) => pl.kind !== "parallel" || idx % 2 === 0
    );
    for (const pl of backSubset) {
      const pts3D: Point3D[] = [];
      const normals: Point3D[] = [];
      for (const pt of pl.points) {
        const res = sampleSurfacePointAndNormal(
          pt.x,
          pt.y,
          params,
          topGeometry,
          "lower",
          midX,
          0.26
        );
        pts3D.push(res.pt);
        normals.push(res.normal);
      }
      backPolylines3D.push({
        points: pts3D,
        normals,
        kind: pl.kind,
        closed: pl.closed,
      });
    }
  }

  // Rim contour projected to 3D for crisp silhouette tracing
  const contour3D: Point3D[] = contour2D.map((pt) => {
    const evalSurf = evaluateSpoonSurfaceHeight(pt.x, pt.y, params, topGeometry, "upper");
    return { x: pt.x - midX, y: evalSurf.y, z: -pt.y };
  });

  // Compute total path length
  let totalPathLengthMm = 0;
  for (const pl of polylines2D) {
    for (let i = 1; i < pl.points.length; i++) {
      totalPathLengthMm += Math.hypot(
        pl.points[i].x - pl.points[i - 1].x,
        pl.points[i].y - pl.points[i - 1].y
      );
    }
    if (pl.closed && pl.points.length > 2) {
      totalPathLengthMm += Math.hypot(
        pl.points[0].x - pl.points[pl.points.length - 1].x,
        pl.points[0].y - pl.points[pl.points.length - 1].y
      );
    }
  }

  return {
    polylines2D,
    polylines3D,
    backPolylines3D,
    contour2D,
    contour3D,
    registrationPins,
    blockBounds,
    midX,
    stats: {
      parallelCount,
      growthNodeCount,
      isoCount,
      totalPathLengthMm: Math.round(totalPathLengthMm),
      sequenceAEstPaths: polylines2D.length + registrationPins.length + 1,
      sequenceBEstPaths:
        registrationPins.length + 1 + Math.max(2, Math.floor(parallelCount * 0.45)),
    },
  };
}

function sampleDefaultContour(params: DesignParameters): Point2D[] {
  const L = params.overallLength || 220;
  const bowlL = Math.min(params.bowlLength || 65, L * 0.6);
  const bHalfW = (params.bowlWidth || 46) / 2;
  const hHalfW = (params.handleWidth || 18) / 2;
  const nHalfW = (params.neckWidth || 14) / 2;
  const top: Point2D[] = [];
  const bottom: Point2D[] = [];

  for (let i = 0; i <= 32; i++) {
    const t = i / 32;
    const x = t * L;
    let hw = hHalfW;
    if (x <= bowlL) {
      const bx = x / Math.max(1, bowlL);
      hw = Math.max(nHalfW, Math.sin(Math.PI * Math.pow(bx, 0.75)) * bHalfW);
    } else if (x <= bowlL + 24) {
      const nt = (x - bowlL) / 24;
      hw = bHalfW * 0.42 * (1 - nt) + nHalfW * nt;
    } else {
      const ht = (x - bowlL - 24) / Math.max(1, L - bowlL - 24);
      hw = nHalfW * (1 - ht) + hHalfW * ht;
    }
    top.push({ x, y: hw });
    bottom.unshift({ x, y: -hw });
  }
  return [...top, ...bottom];
}

export function polylineToSvgD(points: Point2D[], closed = false): string {
  if (points.length === 0) return "";
  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i].x.toFixed(2)} ${points[i].y.toFixed(2)}`;
  }
  if (closed) d += " Z";
  return d;
}

/**
 * Generates a double-sequence 3-axis CNC vector SVG containing:
 * - Sequence A (Top Face): Stock Block, Index Registration Pins, Spoon Rim Contour, Parallel Finish Lines, Contour Iso Rings, Differential Growth Relief
 * - Sequence B (Mirrored Back Face): Stock Block, Mirrored Pins, Outer Perimeter Cut, Spine Parallel Relief
 */
export function exportDoubleSequenceCncSvg(design: DesignState): string {
  const result = generateSurfacePatterns(design.parameters, design.topGeometry);
  const { blockBounds, contour2D, polylines2D, registrationPins } = result;
  const seed = design.parameters.surfacePattern?.seed ?? 4072;
  const gap = 24;
  const sheetW = blockBounds.width + 24;
  const sheetH = blockBounds.height * 2 + gap + 48;

  const offsetX = -blockBounds.minX + 12;
  const seqAOffsetY = -blockBounds.minY + 22;
  const seqBOffsetY = seqAOffsetY + blockBounds.height + gap;

  const contourD = polylineToSvgD(contour2D, true);
  const parallelPaths = polylines2D
    .filter((p) => p.kind === "parallel")
    .map(
      (p) =>
        `<path d="${polylineToSvgD(p.points, false)}" fill="none" stroke="#0891b2" stroke-width="0.35" />`
    )
    .join("\n      ");

  const isoPaths = polylines2D
    .filter((p) => p.kind === "contour_iso")
    .map(
      (p) =>
        `<path d="${polylineToSvgD(p.points, p.closed)}" fill="none" stroke="#6366f1" stroke-width="0.4" />`
    )
    .join("\n      ");

  const growthPaths = polylines2D
    .filter((p) => p.kind === "differential_growth")
    .map(
      (p) =>
        `<path d="${polylineToSvgD(p.points, p.closed)}" fill="none" stroke="#d97706" stroke-width="0.55" />`
    )
    .join("\n      ");

  const pinsSvg = registrationPins
    .map(
      (pin) =>
        `<circle cx="${pin.x.toFixed(2)}" cy="${pin.y.toFixed(2)}" r="${pin.r.toFixed(2)}" fill="none" stroke="#dc2626" stroke-width="0.5" />`
    )
    .join("\n      ");

  const centerX = (blockBounds.minX + blockBounds.maxX) / 2;
  const mirrorContour = contour2D.map((p) => ({ x: 2 * centerX - p.x, y: p.y }));
  const mirrorContourD = polylineToSvgD(mirrorContour, true);
  const backPinsSvg = registrationPins
    .map(
      (pin) =>
        `<circle cx="${(2 * centerX - pin.x).toFixed(2)}" cy="${pin.y.toFixed(2)}" r="${pin.r.toFixed(2)}" fill="none" stroke="#dc2626" stroke-width="0.5" />`
    )
    .join("\n      ");

  const backParallel = polylines2D
    .filter((p, idx) => p.kind === "parallel" && idx % 2 === 0)
    .map((p) => {
      const mirrored = p.points.map((pt) => ({ x: 2 * centerX - pt.x, y: pt.y }));
      return `<path d="${polylineToSvgD(mirrored, false)}" fill="none" stroke="#0284c7" stroke-width="0.3" stroke-dasharray="2,1" />`;
    })
    .join("\n      ");

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!--
  BIOARCHITECTURE STUDIO — 3-AXIS CNC DOUBLE-SEQUENCE VECTOR FILE
  Design: ${design.name} [${design.id}]
  Procedural Seed: ${seed}
  Block Size: ${blockBounds.width.toFixed(1)} x ${blockBounds.height.toFixed(1)} x ${(design.parameters.surfacePattern?.cncBlockThicknessMm || 32).toFixed(1)} mm
-->
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${sheetW.toFixed(2)} ${sheetH.toFixed(2)}" width="${sheetW.toFixed(2)}mm" height="${sheetH.toFixed(2)}mm">
  <rect x="0" y="0" width="${sheetW.toFixed(2)}" height="${sheetH.toFixed(2)}" fill="#ffffff" />
  <text x="12" y="14" font-family="monospace" font-size="6" fill="#0f172a">SEQ A — TOP FACE (CAVITY + CARVED PATTERN) | SEED ${seed} | ${design.id}</text>
  <g id="sequence-a-top" transform="translate(${offsetX.toFixed(2)}, ${seqAOffsetY.toFixed(2)})">
    <rect x="${blockBounds.minX.toFixed(2)}" y="${blockBounds.minY.toFixed(2)}" width="${blockBounds.width.toFixed(2)}" height="${blockBounds.height.toFixed(2)}" fill="none" stroke="#94a3b8" stroke-width="0.4" stroke-dasharray="3,2" />
    <g id="seq-a-registration-pins">
      ${pinsSvg}
    </g>
    <g id="seq-a-parallel-lines">
      ${parallelPaths}
    </g>
    <g id="seq-a-contour-iso">
      ${isoPaths}
    </g>
    <g id="seq-a-differential-growth">
      ${growthPaths}
    </g>
    <g id="seq-a-outer-contour">
      <path d="${contourD}" fill="none" stroke="#0f172a" stroke-width="0.8" />
    </g>
  </g>

  <text x="12" y="${(seqBOffsetY + blockBounds.minY - 8).toFixed(2)}" font-family="monospace" font-size="6" fill="#0f172a">SEQ B — MIRRORED BACK FACE (FLIP AROUND Y-AXIS USING REGISTRATION PINS)</text>
  <g id="sequence-b-bottom" transform="translate(${offsetX.toFixed(2)}, ${seqBOffsetY.toFixed(2)})">
    <rect x="${blockBounds.minX.toFixed(2)}" y="${blockBounds.minY.toFixed(2)}" width="${blockBounds.width.toFixed(2)}" height="${blockBounds.height.toFixed(2)}" fill="none" stroke="#94a3b8" stroke-width="0.4" stroke-dasharray="3,2" />
    <g id="seq-b-registration-pins">
      ${backPinsSvg}
    </g>
    <g id="seq-b-back-relief">
      ${backParallel}
    </g>
    <g id="seq-b-outer-cut">
      <path d="${mirrorContourD}" fill="none" stroke="#0f172a" stroke-width="0.8" />
    </g>
  </g>
</svg>`;
}

/**
 * Generates layered R12 ASCII DXF containing double-sequence CNC vector paths.
 */
export function exportDoubleSequenceCncDxf(design: DesignState): string {
  const result = generateSurfacePatterns(design.parameters, design.topGeometry);
  const { blockBounds, contour2D, polylines2D, registrationPins } = result;
  const centerX = (blockBounds.minX + blockBounds.maxX) / 2;
  const seqBYShift = -(blockBounds.height + 24);

  let entities = "0\nSECTION\n2\nENTITIES\n";

  const addPoly = (layer: string, pts: Point2D[], closed: boolean, yShift = 0) => {
    if (pts.length < 2) return;
    entities += `0\nPOLYLINE\n8\n${layer}\n66\n1\n70\n${closed ? 1 : 0}\n`;
    for (const p of pts) {
      entities += `0\nVERTEX\n8\n${layer}\n10\n${p.x.toFixed(4)}\n20\n${(p.y + yShift).toFixed(4)}\n30\n0.0\n`;
    }
    entities += "0\nSEQEND\n";
  };

  addPoly(
    "STOCK_BLOCK",
    [
      { x: blockBounds.minX, y: blockBounds.minY },
      { x: blockBounds.maxX, y: blockBounds.minY },
      { x: blockBounds.maxX, y: blockBounds.maxY },
      { x: blockBounds.minX, y: blockBounds.maxY },
    ],
    true
  );

  for (const pin of registrationPins) {
    entities += `0\nCIRCLE\n8\nREG_PINS\n10\n${pin.x.toFixed(4)}\n20\n${pin.y.toFixed(4)}\n30\n0.0\n40\n${pin.r.toFixed(4)}\n`;
  }

  addPoly("SEQ_A_CUT", contour2D, true);

  for (const pl of polylines2D) {
    const layer =
      pl.kind === "parallel"
        ? "SEQ_A_PARALLEL"
        : pl.kind === "contour_iso"
        ? "SEQ_A_CONTOUR_ISO"
        : "SEQ_A_DIFF_GROWTH";
    addPoly(layer, pl.points, Boolean(pl.closed));
  }

  addPoly(
    "STOCK_BLOCK",
    [
      { x: blockBounds.minX, y: blockBounds.minY },
      { x: blockBounds.maxX, y: blockBounds.minY },
      { x: blockBounds.maxX, y: blockBounds.maxY },
      { x: blockBounds.minX, y: blockBounds.maxY },
    ],
    true,
    seqBYShift
  );
  for (const pin of registrationPins) {
    entities += `0\nCIRCLE\n8\nREG_PINS\n10\n${(2 * centerX - pin.x).toFixed(4)}\n20\n${(pin.y + seqBYShift).toFixed(4)}\n30\n0.0\n40\n${pin.r.toFixed(4)}\n`;
  }
  const mirrorContour = contour2D.map((p) => ({ x: 2 * centerX - p.x, y: p.y }));
  addPoly("SEQ_B_CUT", mirrorContour, true, seqBYShift);

  entities += "0\nENDSEC\n0\nEOF\n";

  const header = `0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n`;
  const tables =
    `0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n7\n` +
    `0\nLAYER\n2\nSTOCK_BLOCK\n70\n0\n62\n8\n6\nCONTINUOUS\n` +
    `0\nLAYER\n2\nREG_PINS\n70\n0\n62\n1\n6\nCONTINUOUS\n` +
    `0\nLAYER\n2\nSEQ_A_CUT\n70\n0\n62\n7\n6\nCONTINUOUS\n` +
    `0\nLAYER\n2\nSEQ_A_PARALLEL\n70\n0\n62\n4\n6\nCONTINUOUS\n` +
    `0\nLAYER\n2\nSEQ_A_CONTOUR_ISO\n70\n0\n62\n6\n6\nCONTINUOUS\n` +
    `0\nLAYER\n2\nSEQ_A_DIFF_GROWTH\n70\n0\n62\n2\n6\nCONTINUOUS\n` +
    `0\nLAYER\n2\nSEQ_B_CUT\n70\n0\n62\n5\n6\nCONTINUOUS\n` +
    `0\nENDTAB\n0\nENDSEC\n`;

  return header + tables + entities;
}
