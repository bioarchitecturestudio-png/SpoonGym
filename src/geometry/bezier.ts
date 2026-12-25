import { ControlPoint, DesignParameters, GeometryPath, Point2D, Point3D } from "../types/design";

/**
 * Evaluates a point on a cubic Bézier segment at parameter t in [0, 1]
 */
export function evaluateCubicBezier(
  p0: Point2D,
  cp0: Point2D,
  cp1: Point2D,
  p1: Point2D,
  t: number
): Point2D {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const mt3 = mt2 * mt;
  const t2 = t * t;
  const t3 = t2 * t;

  return {
    x: mt3 * p0.x + 3 * mt2 * t * cp0.x + 3 * mt * t2 * cp1.x + t3 * p1.x,
    y: mt3 * p0.y + 3 * mt2 * t * cp0.y + 3 * mt * t2 * cp1.y + t3 * p1.y,
  };
}

/**
 * Calculates tangent vector for cubic Bézier segment
 */
export function evaluateCubicTangent(
  p0: Point2D,
  cp0: Point2D,
  cp1: Point2D,
  p1: Point2D,
  t: number
): Point2D {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const t2 = t * t;

  return {
    x: 3 * mt2 * (cp0.x - p0.x) + 6 * mt * t * (cp1.x - cp0.x) + 3 * t2 * (p1.x - cp1.x),
    y: 3 * mt2 * (cp0.y - p0.y) + 6 * mt * t * (cp1.y - cp0.y) + 3 * t2 * (p1.y - cp1.y),
  };
}

/**
 * Converts a GeometryPath into a standard SVG path `d` string
 */
export function geometryPathToSvgD(path: GeometryPath): string {
  if (!path.points || path.points.length === 0) return "";

  const pts = path.points;
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;

  for (let i = 0; i < pts.length; i++) {
    const current = pts[i];
    const nextIndex = (i + 1) % pts.length;
    if (!path.closed && i === pts.length - 1) break;

    const next = pts[nextIndex];

    const cp1x = current.x + current.handleOut.x;
    const cp1y = current.y + current.handleOut.y;
    const cp2x = next.x + next.handleIn.x;
    const cp2y = next.y + next.handleIn.y;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${next.x.toFixed(2)} ${next.y.toFixed(2)}`;
  }

  if (path.closed) {
    d += " Z";
  }

  return d;
}

/**
 * Discretizes a GeometryPath into a series of polyline points (e.g. for collision, stats, DXF)
 */
export function sampleGeometryPath(path: GeometryPath, samplesPerSegment = 16): Point2D[] {
  const result: Point2D[] = [];
  const pts = path.points;
  if (pts.length === 0) return result;

  const count = path.closed ? pts.length : pts.length - 1;

  for (let i = 0; i < count; i++) {
    const current = pts[i];
    const nextIndex = (i + 1) % pts.length;
    const next = pts[nextIndex];

    const p0 = { x: current.x, y: current.y };
    const cp0 = { x: current.x + current.handleOut.x, y: current.y + current.handleOut.y };
    const cp1 = { x: next.x + next.handleIn.x, y: next.y + next.handleIn.y };
    const p1 = { x: next.x, y: next.y };

    for (let s = 0; s < samplesPerSegment; s++) {
      const t = s / samplesPerSegment;
      result.push(evaluateCubicBezier(p0, cp0, cp1, p1, t));
    }
  }

  if (!path.closed && pts.length > 0) {
    result.push({ x: pts[pts.length - 1].x, y: pts[pts.length - 1].y });
  }

  return result;
}

/**
 * Computes the 2D bounding box of a GeometryPath
 */
export function calculatePathBoundingBox(path: GeometryPath): {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  width: number;
  length: number;
} {
  const samples = sampleGeometryPath(path, 12);
  if (samples.length === 0) {
    return { minX: 0, maxX: 0, minY: 0, maxY: 0, width: 0, length: 0 };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;

  for (const p of samples) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }

  return {
    minX,
    maxX,
    minY,
    maxY,
    width: Math.max(0, maxY - minY),
    length: Math.max(0, maxX - minX),
  };
}

/**
 * Generates canonical Top-View and Front-View GeometryPaths from parametric constraints
 */
export function generateParametricUtensilGeometry(params: DesignParameters): {
  topGeometry: GeometryPath;
  frontGeometry: GeometryPath;
} {
  const {
    overallLength,
    maximumWidth,
    bowlLength,
    bowlWidth,
    bowlDepth,
    handleLength,
    handleWidth,
    handleThickness,
    neckWidth,
    curvature,
    taper,
    bladeShape,
  } = params;

  // Coordinate frame:
  // Origin (0, 0) is centered at the Bowl / Blade Tip.
  // Utensil extends along +X axis from x = 0 (tip) to x = overallLength (butt/pommel).
  // Y axis is lateral (symmetric across Y = 0 center line).
  // Z axis is vertical depth / thickness (front elevation).

  const halfBowlW = (bowlWidth || maximumWidth) / 2;
  const halfNeckW = neckWidth / 2;
  const halfHandleW = handleWidth / 2;
  const buttWidthFactor = 1 - (taper / 100) * 0.4;
  const halfButtW = halfHandleW * buttWidthFactor;

  const bowlL = Math.min(bowlLength, overallLength * 0.7);
  const neckStart = bowlL;
  const neckEnd = Math.min(overallLength * 0.45, bowlL + Math.max(30, overallLength * 0.04));
  const handleEnd = overallLength;

  // Curvature factor: controls the swell and curvature of handles & bowls
  const curveFactor = 0.5 + (curvature / 100) * 0.5;

  let topPoints: ControlPoint[];

  if (bladeShape === "rectangular") {
    // ----------------------------------------------------
    // RECTANGULAR BLADE (Pala alla Romana / Ciabatta Peel)
    // ----------------------------------------------------
    topPoints = [
      // Tip Apex (Crowned entry nose)
      {
        id: "pt_tip",
        x: 0,
        y: 0,
        z: 0,
        handleIn: { x: 0, y: -halfBowlW * 0.8 },
        handleOut: { x: 0, y: halfBowlW * 0.8 },
        smooth: true,
        locked: false,
        componentType: "bowl",
      },
      // Front Corner Top
      {
        id: "pt_corner_top",
        x: bowlL * 0.08,
        y: halfBowlW * 0.96,
        z: 0,
        handleIn: { x: -bowlL * 0.04, y: 0 },
        handleOut: { x: bowlL * 0.25, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_corner_bottom",
      },
      // Blade Mid Top Flank
      {
        id: "pt_bowl_top",
        x: bowlL * 0.55,
        y: halfBowlW,
        z: 0,
        handleIn: { x: -bowlL * 0.2, y: 0 },
        handleOut: { x: bowlL * 0.2, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_bowl_bottom",
      },
      // Shoulder Transition Top
      {
        id: "pt_bowl_shoulder_top",
        x: neckStart * 0.92,
        y: halfBowlW * 0.85,
        z: 0,
        handleIn: { x: -neckStart * 0.12, y: halfBowlW * 0.05 },
        handleOut: { x: (neckEnd - neckStart) * 0.45, y: -halfBowlW * 0.35 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_bowl_shoulder_bottom",
      },
      // Neck Pinch Top
      {
        id: "pt_neck_top",
        x: neckEnd,
        y: halfNeckW,
        z: 0,
        handleIn: { x: -(neckEnd - neckStart) * 0.4, y: 0 },
        handleOut: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_neck_bottom",
      },
      // Handle Grip Mid Top
      {
        id: "pt_handle_mid_top",
        x: neckEnd + (handleEnd - neckEnd) * 0.55,
        y: halfHandleW,
        z: 0,
        handleIn: { x: -(handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_mid_bottom",
      },
      // Handle Butt Top
      {
        id: "pt_handle_butt_top",
        x: handleEnd,
        y: halfButtW,
        z: 0,
        handleIn: { x: -(handleEnd - neckEnd) * 0.1, y: 0 },
        handleOut: { x: 4, y: -halfButtW * 0.3 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_butt_bottom",
      },
      // Handle Butt Apex
      {
        id: "pt_handle_butt_end",
        x: handleEnd + 6,
        y: 0,
        z: 0,
        handleIn: { x: 0, y: halfButtW * 0.5 },
        handleOut: { x: 0, y: -halfButtW * 0.5 },
        smooth: true,
        locked: false,
        componentType: "handle",
      },
      // Handle Butt Bottom
      {
        id: "pt_handle_butt_bottom",
        x: handleEnd,
        y: -halfButtW,
        z: 0,
        handleIn: { x: 4, y: halfButtW * 0.3 },
        handleOut: { x: -(handleEnd - neckEnd) * 0.1, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_butt_top",
      },
      // Handle Mid Bottom
      {
        id: "pt_handle_mid_bottom",
        x: neckEnd + (handleEnd - neckEnd) * 0.55,
        y: -halfHandleW,
        z: 0,
        handleIn: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: -(handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_mid_top",
      },
      // Neck Pinch Bottom
      {
        id: "pt_neck_bottom",
        x: neckEnd,
        y: -halfNeckW,
        z: 0,
        handleIn: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: -(neckEnd - neckStart) * 0.4, y: 0 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_neck_top",
      },
      // Shoulder Transition Bottom
      {
        id: "pt_bowl_shoulder_bottom",
        x: neckStart * 0.92,
        y: -halfBowlW * 0.85,
        z: 0,
        handleIn: { x: (neckEnd - neckStart) * 0.45, y: halfBowlW * 0.35 },
        handleOut: { x: -neckStart * 0.12, y: -halfBowlW * 0.05 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_bowl_shoulder_top",
      },
      // Blade Mid Bottom Flank
      {
        id: "pt_bowl_bottom",
        x: bowlL * 0.55,
        y: -halfBowlW,
        z: 0,
        handleIn: { x: bowlL * 0.2, y: 0 },
        handleOut: { x: -bowlL * 0.2, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_bowl_top",
      },
      // Front Corner Bottom
      {
        id: "pt_corner_bottom",
        x: bowlL * 0.08,
        y: -halfBowlW * 0.96,
        z: 0,
        handleIn: { x: bowlL * 0.25, y: 0 },
        handleOut: { x: -bowlL * 0.04, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_corner_top",
      },
    ];
  } else if (bladeShape === "round_boule") {
    // ----------------------------------------------------
    // ROUND BOULE & MICHE PEEL (Circular Arch)
    // ----------------------------------------------------
    topPoints = [
      // Tip Apex
      {
        id: "pt_tip",
        x: 0,
        y: 0,
        z: 0,
        handleIn: { x: 0, y: -halfBowlW * 0.95 },
        handleOut: { x: 0, y: halfBowlW * 0.95 },
        smooth: true,
        locked: false,
        componentType: "bowl",
      },
      // Bowl Top Flank
      {
        id: "pt_bowl_top",
        x: bowlL * 0.48,
        y: halfBowlW,
        z: 0,
        handleIn: { x: -bowlL * 0.26, y: 0 },
        handleOut: { x: bowlL * 0.28, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_bowl_bottom",
      },
      // Shoulder Transition Top
      {
        id: "pt_bowl_shoulder_top",
        x: neckStart * 0.88,
        y: halfBowlW * 0.72,
        z: 0,
        handleIn: { x: -neckStart * 0.15, y: halfBowlW * 0.1 },
        handleOut: { x: (neckEnd - neckStart) * 0.42, y: -halfBowlW * 0.25 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_bowl_shoulder_bottom",
      },
      // Neck Pinch Top
      {
        id: "pt_neck_top",
        x: neckEnd,
        y: halfNeckW,
        z: 0,
        handleIn: { x: -(neckEnd - neckStart) * 0.4, y: 0 },
        handleOut: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_neck_bottom",
      },
      // Handle Grip Mid Top
      {
        id: "pt_handle_mid_top",
        x: neckEnd + (handleEnd - neckEnd) * 0.55,
        y: halfHandleW,
        z: 0,
        handleIn: { x: -(handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_mid_bottom",
      },
      // Handle Butt Top
      {
        id: "pt_handle_butt_top",
        x: handleEnd,
        y: halfButtW,
        z: 0,
        handleIn: { x: -(handleEnd - neckEnd) * 0.1, y: 0 },
        handleOut: { x: 4, y: -halfButtW * 0.3 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_butt_bottom",
      },
      // Handle Butt Apex
      {
        id: "pt_handle_butt_end",
        x: handleEnd + 6,
        y: 0,
        z: 0,
        handleIn: { x: 0, y: halfButtW * 0.5 },
        handleOut: { x: 0, y: -halfButtW * 0.5 },
        smooth: true,
        locked: false,
        componentType: "handle",
      },
      // Handle Butt Bottom
      {
        id: "pt_handle_butt_bottom",
        x: handleEnd,
        y: -halfButtW,
        z: 0,
        handleIn: { x: 4, y: halfButtW * 0.3 },
        handleOut: { x: -(handleEnd - neckEnd) * 0.1, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_butt_top",
      },
      // Handle Mid Bottom
      {
        id: "pt_handle_mid_bottom",
        x: neckEnd + (handleEnd - neckEnd) * 0.55,
        y: -halfHandleW,
        z: 0,
        handleIn: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: -(handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_mid_top",
      },
      // Neck Pinch Bottom
      {
        id: "pt_neck_bottom",
        x: neckEnd,
        y: -halfNeckW,
        z: 0,
        handleIn: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: -(neckEnd - neckStart) * 0.4, y: 0 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_neck_top",
      },
      // Shoulder Transition Bottom
      {
        id: "pt_bowl_shoulder_bottom",
        x: neckStart * 0.88,
        y: -halfBowlW * 0.72,
        z: 0,
        handleIn: { x: (neckEnd - neckStart) * 0.42, y: halfBowlW * 0.25 },
        handleOut: { x: -neckStart * 0.15, y: -halfBowlW * 0.1 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_bowl_shoulder_top",
      },
      // Bowl Bottom Flank
      {
        id: "pt_bowl_bottom",
        x: bowlL * 0.48,
        y: -halfBowlW,
        z: 0,
        handleIn: { x: bowlL * 0.28, y: 0 },
        handleOut: { x: -bowlL * 0.26, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_bowl_top",
      },
    ];
  } else if (bladeShape === "long_loader") {
    // ----------------------------------------------------
    // LONG MULTI-BREAD LOADER PEEL (Parallel Flanks)
    // ----------------------------------------------------
    topPoints = [
      // Tip Apex
      {
        id: "pt_tip",
        x: 0,
        y: 0,
        z: 0,
        handleIn: { x: 0, y: -halfBowlW * 0.75 },
        handleOut: { x: 0, y: halfBowlW * 0.75 },
        smooth: true,
        locked: false,
        componentType: "bowl",
      },
      // Front Entry Shoulder Top
      {
        id: "pt_entry_top",
        x: bowlL * 0.12,
        y: halfBowlW * 0.98,
        z: 0,
        handleIn: { x: -bowlL * 0.06, y: 0 },
        handleOut: { x: bowlL * 0.25, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_entry_bottom",
      },
      // Blade Main Flank Top
      {
        id: "pt_bowl_top",
        x: bowlL * 0.6,
        y: halfBowlW,
        z: 0,
        handleIn: { x: -bowlL * 0.2, y: 0 },
        handleOut: { x: bowlL * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_bowl_bottom",
      },
      // Shoulder Transition Top
      {
        id: "pt_bowl_shoulder_top",
        x: neckStart * 0.94,
        y: halfBowlW * 0.88,
        z: 0,
        handleIn: { x: -neckStart * 0.1, y: halfBowlW * 0.05 },
        handleOut: { x: (neckEnd - neckStart) * 0.45, y: -halfBowlW * 0.3 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_bowl_shoulder_bottom",
      },
      // Neck Pinch Top
      {
        id: "pt_neck_top",
        x: neckEnd,
        y: halfNeckW,
        z: 0,
        handleIn: { x: -(neckEnd - neckStart) * 0.4, y: 0 },
        handleOut: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_neck_bottom",
      },
      // Handle Grip Mid Top
      {
        id: "pt_handle_mid_top",
        x: neckEnd + (handleEnd - neckEnd) * 0.55,
        y: halfHandleW,
        z: 0,
        handleIn: { x: -(handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_mid_bottom",
      },
      // Handle Butt Top
      {
        id: "pt_handle_butt_top",
        x: handleEnd,
        y: halfButtW,
        z: 0,
        handleIn: { x: -(handleEnd - neckEnd) * 0.1, y: 0 },
        handleOut: { x: 4, y: -halfButtW * 0.3 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_butt_bottom",
      },
      // Handle Butt Apex
      {
        id: "pt_handle_butt_end",
        x: handleEnd + 6,
        y: 0,
        z: 0,
        handleIn: { x: 0, y: halfButtW * 0.5 },
        handleOut: { x: 0, y: -halfButtW * 0.5 },
        smooth: true,
        locked: false,
        componentType: "handle",
      },
      // Handle Butt Bottom
      {
        id: "pt_handle_butt_bottom",
        x: handleEnd,
        y: -halfButtW,
        z: 0,
        handleIn: { x: 4, y: halfButtW * 0.3 },
        handleOut: { x: -(handleEnd - neckEnd) * 0.1, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_butt_top",
      },
      // Handle Mid Bottom
      {
        id: "pt_handle_mid_bottom",
        x: neckEnd + (handleEnd - neckEnd) * 0.55,
        y: -halfHandleW,
        z: 0,
        handleIn: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: -(handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_mid_top",
      },
      // Neck Pinch Bottom
      {
        id: "pt_neck_bottom",
        x: neckEnd,
        y: -halfNeckW,
        z: 0,
        handleIn: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: -(neckEnd - neckStart) * 0.4, y: 0 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_neck_top",
      },
      // Shoulder Transition Bottom
      {
        id: "pt_bowl_shoulder_bottom",
        x: neckStart * 0.94,
        y: -halfBowlW * 0.88,
        z: 0,
        handleIn: { x: (neckEnd - neckStart) * 0.45, y: halfBowlW * 0.3 },
        handleOut: { x: -neckStart * 0.1, y: -halfBowlW * 0.05 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_bowl_shoulder_top",
      },
      // Blade Main Flank Bottom
      {
        id: "pt_bowl_bottom",
        x: bowlL * 0.6,
        y: -halfBowlW,
        z: 0,
        handleIn: { x: bowlL * 0.18, y: 0 },
        handleOut: { x: -bowlL * 0.2, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_bowl_top",
      },
      // Front Entry Shoulder Bottom
      {
        id: "pt_entry_bottom",
        x: bowlL * 0.12,
        y: -halfBowlW * 0.98,
        z: 0,
        handleIn: { x: -bowlL * 0.06, y: 0 },
        handleOut: { x: -bowlL * 0.25, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_entry_top",
      },
    ];
  } else {
    // ----------------------------------------------------
    // ORGANIC TEARDROP / OVAL (Batards, Sourdough & Classic Spoons)
    // ----------------------------------------------------
    topPoints = [
      // 0: Tip Apex
      {
        id: "pt_tip",
        x: 0,
        y: 0,
        z: 0,
        handleIn: { x: 0, y: -halfBowlW * 0.55 * curveFactor },
        handleOut: { x: 0, y: halfBowlW * 0.55 * curveFactor },
        smooth: true,
        locked: false,
        componentType: "bowl",
      },
      // 1: Bowl Top Flank
      {
        id: "pt_bowl_top",
        x: bowlL * 0.45,
        y: halfBowlW,
        z: 0,
        handleIn: { x: -bowlL * 0.22, y: 0 },
        handleOut: { x: bowlL * 0.25, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_bowl_bottom",
      },
      // 2: Bowl Shoulder Transition
      {
        id: "pt_bowl_shoulder_top",
        x: neckStart * 0.9,
        y: halfBowlW * 0.75,
        z: 0,
        handleIn: { x: -neckStart * 0.15, y: halfBowlW * 0.1 },
        handleOut: { x: (neckEnd - neckStart) * 0.4, y: -halfBowlW * 0.2 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_bowl_shoulder_bottom",
      },
      // 3: Neck Pinch Top
      {
        id: "pt_neck_top",
        x: neckEnd,
        y: halfNeckW,
        z: 0,
        handleIn: { x: -(neckEnd - neckStart) * 0.4, y: 0 },
        handleOut: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_neck_bottom",
      },
      // 4: Handle Grip Mid Top
      {
        id: "pt_handle_mid_top",
        x: neckEnd + (handleEnd - neckEnd) * 0.55,
        y: halfHandleW,
        z: 0,
        handleIn: { x: -(handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_mid_bottom",
      },
      // 5: Handle Pommel Top
      {
        id: "pt_handle_butt_top",
        x: handleEnd,
        y: halfButtW,
        z: 0,
        handleIn: { x: -(handleEnd - neckEnd) * 0.1, y: 0 },
        handleOut: { x: 4, y: -halfButtW * 0.3 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_butt_bottom",
      },
      // 6: Handle Pommel End Cap
      {
        id: "pt_handle_butt_end",
        x: handleEnd + 6,
        y: 0,
        z: 0,
        handleIn: { x: 0, y: halfButtW * 0.5 },
        handleOut: { x: 0, y: -halfButtW * 0.5 },
        smooth: true,
        locked: false,
        componentType: "handle",
      },
      // 7: Handle Pommel Bottom
      {
        id: "pt_handle_butt_bottom",
        x: handleEnd,
        y: -halfButtW,
        z: 0,
        handleIn: { x: 4, y: halfButtW * 0.3 },
        handleOut: { x: -(handleEnd - neckEnd) * 0.1, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_butt_top",
      },
      // 8: Handle Grip Mid Bottom
      {
        id: "pt_handle_mid_bottom",
        x: neckEnd + (handleEnd - neckEnd) * 0.55,
        y: -halfHandleW,
        z: 0,
        handleIn: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: -(handleEnd - neckEnd) * 0.18, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
        mirrorId: "pt_handle_mid_top",
      },
      // 9: Neck Pinch Bottom
      {
        id: "pt_neck_bottom",
        x: neckEnd,
        y: -halfNeckW,
        z: 0,
        handleIn: { x: (handleEnd - neckEnd) * 0.18, y: 0 },
        handleOut: { x: -(neckEnd - neckStart) * 0.4, y: 0 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_neck_top",
      },
      // 10: Bowl Shoulder Bottom
      {
        id: "pt_bowl_shoulder_bottom",
        x: neckStart * 0.9,
        y: -halfBowlW * 0.75,
        z: 0,
        handleIn: { x: (neckEnd - neckStart) * 0.4, y: halfBowlW * 0.2 },
        handleOut: { x: -neckStart * 0.15, y: -halfBowlW * 0.1 },
        smooth: true,
        locked: false,
        componentType: "neck",
        mirrorId: "pt_bowl_shoulder_top",
      },
      // 11: Bowl Bottom Flank
      {
        id: "pt_bowl_bottom",
        x: bowlL * 0.45,
        y: -halfBowlW,
        z: 0,
        handleIn: { x: bowlL * 0.25, y: 0 },
        handleOut: { x: -bowlL * 0.22, y: 0 },
        smooth: true,
        locked: false,
        componentType: "bowl",
        mirrorId: "pt_bowl_top",
      },
    ];
  }

  // FRONT VIEW (Elevation Profile)
  // Shows depth, bowl bottom curve, chisel bevel for peels, neck rise, and handle thickness
  const isPeel = bowlDepth <= 4 || overallLength > 600;
  const rimRise = isPeel ? 1 : 4;
  const neckRise = isPeel ? 2 : Math.max(8, bowlDepth * 0.4);
  const handleThick = handleThickness || 16;
  const effectiveBowlDepth = isPeel ? Math.min(bowlDepth, 3) : bowlDepth;

  const frontPoints: ControlPoint[] = [
    // Tip rim
    {
      id: "f_tip",
      x: 0,
      y: rimRise,
      z: 0,
      handleIn: { x: 0, y: 0 },
      handleOut: { x: bowlL * 0.25, y: -effectiveBowlDepth * 0.4 },
      smooth: true,
      locked: false,
      componentType: "bowl",
    },
    // Bowl lowest dish point
    {
      id: "f_bowl_bottom",
      x: bowlL * 0.48,
      y: -effectiveBowlDepth,
      z: 0,
      handleIn: { x: -bowlL * 0.2, y: 0 },
      handleOut: { x: bowlL * 0.25, y: 0 },
      smooth: true,
      locked: false,
      componentType: "bowl",
    },
    // Neck transition elevation
    {
      id: "f_neck",
      x: neckEnd,
      y: neckRise,
      z: 0,
      handleIn: { x: -20, y: -neckRise * 0.5 },
      handleOut: { x: 30, y: 2 },
      smooth: true,
      locked: false,
      componentType: "neck",
    },
    // Handle mid elevation
    {
      id: "f_handle_mid",
      x: neckEnd + (handleEnd - neckEnd) * 0.5,
      y: neckRise + (isPeel ? 1 : 4),
      z: 0,
      handleIn: { x: -40, y: 0 },
      handleOut: { x: 40, y: 0 },
      smooth: true,
      locked: false,
      componentType: "handle",
    },
    // Handle butt top
    {
      id: "f_butt_top",
      x: handleEnd,
      y: neckRise + (isPeel ? 1 : 2),
      z: 0,
      handleIn: { x: -30, y: 0 },
      handleOut: { x: 0, y: -handleThick * 0.5 },
      smooth: true,
      locked: false,
      componentType: "handle",
    },
    // Handle butt bottom (for thickness)
    {
      id: "f_butt_bottom",
      x: handleEnd,
      y: neckRise + (isPeel ? 1 : 2) - handleThick,
      z: 0,
      handleIn: { x: 0, y: -handleThick * 0.5 },
      handleOut: { x: -30, y: 0 },
      smooth: true,
      locked: false,
      componentType: "handle",
    },
    // Handle mid bottom
    {
      id: "f_handle_mid_bottom",
      x: neckEnd + (handleEnd - neckEnd) * 0.5,
      y: neckRise + (isPeel ? 1 : 4) - handleThick,
      z: 0,
      handleIn: { x: 40, y: 0 },
      handleOut: { x: -40, y: 0 },
      smooth: true,
      locked: false,
      componentType: "handle",
    },
    // Neck bottom
    {
      id: "f_neck_bottom",
      x: neckEnd,
      y: neckRise - (isPeel ? handleThick * 0.9 : handleThick * 0.85),
      z: 0,
      handleIn: { x: 30, y: 0 },
      handleOut: { x: -20, y: 0 },
      smooth: true,
      locked: false,
      componentType: "neck",
    },
    // Bowl bottom under surface
    {
      id: "f_bowl_under",
      x: bowlL * 0.35,
      y: -effectiveBowlDepth - (isPeel ? 4 : 5),
      z: 0,
      handleIn: { x: bowlL * 0.2, y: 0 },
      handleOut: { x: -bowlL * 0.15, y: (isPeel ? 2 : 4) },
      smooth: true,
      locked: false,
      componentType: "bowl",
    },
  ];

  return {
    topGeometry: {
      points: topPoints,
      closed: true,
    },
    frontGeometry: {
      points: frontPoints,
      closed: true,
    },
  };
}

/**
 * Synchronizes symmetry across Y=0 when a control point is moved
 */
export function applySymmetryToPoint(
  points: ControlPoint[],
  activePointId: string,
  newX: number,
  newY: number,
  newHandleIn?: Point2D,
  newHandleOut?: Point2D
): ControlPoint[] {
  const activePt = points.find((p) => p.id === activePointId);
  if (!activePt) return points;

  return points.map((p) => {
    if (p.id === activePointId) {
      return {
        ...p,
        x: newX,
        y: newY,
        handleIn: newHandleIn || p.handleIn,
        handleOut: newHandleOut || p.handleOut,
      };
    }

    // Mirror point on opposite side of Y=0
    if (activePt.mirrorId && p.id === activePt.mirrorId) {
      return {
        ...p,
        x: newX,
        y: -newY,
        handleIn: newHandleIn ? { x: newHandleIn.x, y: -newHandleIn.y } : p.handleIn,
        handleOut: newHandleOut ? { x: newHandleOut.x, y: -newHandleOut.y } : p.handleOut,
      };
    }

    // If point is on symmetry axis (like tip or butt end cap), keep Y locked at 0
    if (!activePt.mirrorId && (activePt.id === "pt_tip" || activePt.id === "pt_handle_butt_end") && p.id === activePointId) {
      return {
        ...p,
        x: newX,
        y: 0,
        handleIn: newHandleIn || p.handleIn,
        handleOut: newHandleOut || p.handleOut,
      };
    }

    return p;
  });
}

/**
 * Generates an SVG path string for the polyline preview (polygon cage)
 */
export function geometryPathToPolylineSvgD(path: GeometryPath, samplesPerSegment = 8): string {
  const sampled = sampleGeometryPath(path, samplesPerSegment);
  if (sampled.length === 0) return "";
  let d = `M ${sampled[0].x.toFixed(2)} ${sampled[0].y.toFixed(2)}`;
  for (let i = 1; i < sampled.length; i++) {
    d += ` L ${sampled[i].x.toFixed(2)} ${sampled[i].y.toFixed(2)}`;
  }
  if (path.closed) {
    d += " Z";
  }
  return d;
}

/**
 * Returns discrete polyline segment info for detailed CAD preview & diagnostics
 */
export interface PolylineSegmentNode {
  index: number;
  p1: Point2D;
  p2: Point2D;
  lengthMm: number;
  midpoint: Point2D;
}

export function getPolylineSegments(path: GeometryPath, samplesPerSegment = 6): PolylineSegmentNode[] {
  const sampled = sampleGeometryPath(path, samplesPerSegment);
  if (sampled.length < 2) return [];

  const segments: PolylineSegmentNode[] = [];
  for (let i = 0; i < sampled.length - 1; i++) {
    const p1 = sampled[i];
    const p2 = sampled[i + 1];
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const lengthMm = Math.hypot(dx, dy);
    segments.push({
      index: i,
      p1,
      p2,
      lengthMm,
      midpoint: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
    });
  }

  if (path.closed && sampled.length > 2) {
    const p1 = sampled[sampled.length - 1];
    const p2 = sampled[0];
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const lengthMm = Math.hypot(dx, dy);
    segments.push({
      index: segments.length,
      p1,
      p2,
      lengthMm,
      midpoint: { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 },
    });
  }

  return segments;
}

/**
 * Smooth Curves Modifier: Harmonizes handle tangents across all control points
 * using Catmull-Rom or Laplacian tension relaxation
 */
export function smoothCurvesModifier(
  path: GeometryPath,
  smoothingFactor = 0.5,
  method: "catmull" | "laplacian" | "symmetrize" = "catmull"
): GeometryPath {
  const pts = path.points;
  if (pts.length < 3) return path;

  const newPoints = pts.map((pt, i) => {
    // Keep fixed anchor points or on-axis tip points stable if needed
    const prev = pts[(i - 1 + pts.length) % pts.length];
    const next = pts[(i + 1) % pts.length];

    if (method === "catmull") {
      // Catmull-Rom tangent: vector from prev to next scaled by tension
      const tangentX = (next.x - prev.x) * (0.25 * smoothingFactor);
      const tangentY = (next.y - prev.y) * (0.25 * smoothingFactor);

      // Symmetrize handle in and out
      return {
        ...pt,
        handleIn: { x: -tangentX, y: -tangentY },
        handleOut: { x: tangentX, y: tangentY },
      };
    } else if (method === "laplacian") {
      // Smooth position slightly towards average of neighbors while maintaining handles
      const avgX = (prev.x + next.x) / 2;
      const avgY = (prev.y + next.y) / 2;
      const blend = smoothingFactor * 0.35;
      const smoothX = pt.x * (1 - blend) + avgX * blend;
      const smoothY = pt.y * (1 - blend) + avgY * blend;

      return {
        ...pt,
        x: smoothX,
        y: smoothY,
      };
    } else {
      // Symmetrize handles
      const inLen = Math.hypot(pt.handleIn.x, pt.handleIn.y);
      const outLen = Math.hypot(pt.handleOut.x, pt.handleOut.y);
      const avgLen = (inLen + outLen) / 2;

      if (outLen > 0.001) {
        const normOutX = pt.handleOut.x / outLen;
        const normOutY = pt.handleOut.y / outLen;
        return {
          ...pt,
          handleOut: { x: normOutX * avgLen, y: normOutY * avgLen },
          handleIn: { x: -normOutX * avgLen, y: -normOutY * avgLen },
        };
      }
      return pt;
    }
  });

  return {
    ...path,
    points: newPoints,
  };
}

/**
 * Aligns tangents for a single control point (Smooth, Symmetric, Sharp, Horizontal, Vertical)
 */
export function alignPointTangents(
  point: ControlPoint,
  mode: "continuous" | "symmetric" | "sharp" | "horizontal" | "vertical"
): ControlPoint {
  if (mode === "sharp") {
    return {
      ...point,
      handleIn: { x: 0, y: 0 },
      handleOut: { x: 0, y: 0 },
    };
  }

  if (mode === "horizontal") {
    return {
      ...point,
      handleIn: { x: point.handleIn.x, y: 0 },
      handleOut: { x: point.handleOut.x, y: 0 },
    };
  }

  if (mode === "vertical") {
    return {
      ...point,
      handleIn: { x: 0, y: point.handleIn.y },
      handleOut: { x: 0, y: point.handleOut.y },
    };
  }

  const outLen = Math.hypot(point.handleOut.x, point.handleOut.y);
  const inLen = Math.hypot(point.handleIn.x, point.handleIn.y);

  if (mode === "symmetric") {
    const targetLen = (outLen + inLen) / 2 || 15;
    if (outLen > 0.01) {
      const dirX = point.handleOut.x / outLen;
      const dirY = point.handleOut.y / outLen;
      return {
        ...point,
        handleOut: { x: dirX * targetLen, y: dirY * targetLen },
        handleIn: { x: -dirX * targetLen, y: -dirY * targetLen },
      };
    } else if (inLen > 0.01) {
      const dirX = -point.handleIn.x / inLen;
      const dirY = -point.handleIn.y / inLen;
      return {
        ...point,
        handleOut: { x: dirX * targetLen, y: dirY * targetLen },
        handleIn: { x: -dirX * targetLen, y: -dirY * targetLen },
      };
    }
  }

  if (mode === "continuous") {
    // Keep length of in handle, but mirror angle of out handle
    if (outLen > 0.01) {
      const dirX = point.handleOut.x / outLen;
      const dirY = point.handleOut.y / outLen;
      const currentInLen = inLen || outLen;
      return {
        ...point,
        handleIn: { x: -dirX * currentInLen, y: -dirY * currentInLen },
      };
    }
  }

  return point;
}
