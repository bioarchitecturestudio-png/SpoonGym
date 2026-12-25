import { Point2D } from "../types/design";

/**
 * Geometric helper for calculating distance between two 2D points
 */
export function distance2D(p1: Point2D, p2: Point2D): number {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return Math.sqrt(dx * dx + dy * dy);
}

/**
 * Normalizes a 2D vector
 */
export function normalize2D(v: Point2D): Point2D {
  const len = Math.sqrt(v.x * v.x + v.y * v.y);
  if (len < 1e-6) return { x: 0, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

/**
 * Generates a regular polygon centered at a given point
 * @param center Center point (x, y)
 * @param sides Number of vertices (3 = triangle, 4 = diamond/square, 5 = pentagon, 6 = hexagon, etc.)
 * @param radius Circumscribed radius in mm
 * @param rotationDeg Rotation angle in degrees
 */
export function generateRegularPolygon(
  center: Point2D,
  sides: number,
  radius: number,
  rotationDeg = 0
): Point2D[] {
  const safeSides = Math.max(3, Math.round(sides));
  const points: Point2D[] = [];
  const rotRad = (rotationDeg * Math.PI) / 180;
  const step = (2 * Math.PI) / safeSides;

  for (let i = 0; i < safeSides; i++) {
    const angle = rotRad + i * step;
    points.push({
      x: center.x + radius * Math.cos(angle),
      y: center.y + radius * Math.sin(angle),
    });
  }

  return points;
}

/**
 * Generates a rectangular polygon centered at a given point
 */
export function generateCenteredRectangle(
  center: Point2D,
  width: number,
  height: number,
  rotationDeg = 0
): Point2D[] {
  const halfW = width / 2;
  const halfH = height / 2;
  const rawPts: Point2D[] = [
    { x: -halfW, y: -halfH },
    { x: halfW, y: -halfH },
    { x: halfW, y: halfH },
    { x: -halfW, y: halfH },
  ];

  const rotRad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rotRad);
  const sin = Math.sin(rotRad);

  return rawPts.map((p) => ({
    x: center.x + p.x * cos - p.y * sin,
    y: center.y + p.x * sin + p.y * cos,
  }));
}

/**
 * Generates an elongated slot / stadium shape as a polygon (to which fillet can be applied)
 */
export function generateSlotPolygon(
  center: Point2D,
  length: number,
  width: number,
  rotationDeg = 0
): Point2D[] {
  return generateCenteredRectangle(center, length, width, rotationDeg);
}

/**
 * Vertex corner fillet definition
 */
export interface FilletCorner {
  vertexIndex: number;
  originalVertex: Point2D;
  tangentIn: Point2D;
  tangentOut: Point2D;
  control1: Point2D;
  control2: Point2D;
  radius: number;
}

/**
 * Applies 2D CAD Fillet algorithm to polyline/polygon vertices.
 * For each vertex B flanked by A and C:
 * Calculates tangent points T1 on BA and T2 on BC at distance d = R / tan(theta / 2),
 * and generates a smooth cubic Bézier arc between T1 and T2.
 */
export function calculatePolygonFillets(
  vertices: Point2D[],
  filletRadius: number,
  perVertexFillets?: Record<number, number>,
  closed = true
): {
  corners: FilletCorner[];
  svgPath: string;
} {
  const n = vertices.length;
  if (n < 3) {
    // Degenerate polyline - just line segments
    if (n === 0) return { corners: [], svgPath: "" };
    let d = `M ${vertices[0].x.toFixed(2)} ${vertices[0].y.toFixed(2)}`;
    for (let i = 1; i < n; i++) {
      d += ` L ${vertices[i].x.toFixed(2)} ${vertices[i].y.toFixed(2)}`;
    }
    if (closed) d += " Z";
    return { corners: [], svgPath: d };
  }

  const corners: FilletCorner[] = [];

  for (let i = 0; i < n; i++) {
    if (!closed && (i === 0 || i === n - 1)) {
      continue;
    }

    const prevIdx = (i - 1 + n) % n;
    const nextIdx = (i + 1) % n;

    const A = vertices[prevIdx];
    const B = vertices[i];
    const C = vertices[nextIdx];

    const vIn = { x: A.x - B.x, y: A.y - B.y };
    const vOut = { x: C.x - B.x, y: C.y - B.y };

    const lenIn = Math.sqrt(vIn.x * vIn.x + vIn.y * vIn.y);
    const lenOut = Math.sqrt(vOut.x * vOut.x + vOut.y * vOut.y);

    if (lenIn < 1e-4 || lenOut < 1e-4) {
      continue;
    }

    const uIn = { x: vIn.x / lenIn, y: vIn.y / lenIn };
    const uOut = { x: vOut.x / lenOut, y: vOut.y / lenOut };

    // Interior angle between incoming and outgoing vectors
    const dot = Math.max(-0.9999, Math.min(0.9999, uIn.x * uOut.x + uIn.y * uOut.y));
    const angle = Math.acos(dot); // interior angle theta in [0, pi]
    const halfAngle = angle / 2;

    if (halfAngle < 1e-3 || Math.abs(halfAngle - Math.PI / 2) < 1e-4 && filletRadius <= 0) {
      continue;
    }

    const requestedRadius =
      perVertexFillets && typeof perVertexFillets[i] === "number"
        ? perVertexFillets[i]
        : filletRadius;

    if (requestedRadius <= 0.01) {
      continue;
    }

    // Tangent distance from vertex B to tangent points on BA and BC
    // d = R / tan(halfAngle)
    const tanHalf = Math.tan(halfAngle);
    let d = tanHalf > 1e-4 ? requestedRadius / tanHalf : 0;

    // Constrain d so adjacent fillets don't overlap edges
    const maxD = Math.min(lenIn, lenOut) * 0.48;
    if (d > maxD) {
      d = maxD;
    }

    const effectiveRadius = d * tanHalf;

    const T1 = { x: B.x + uIn.x * d, y: B.y + uIn.y * d };
    const T2 = { x: B.x + uOut.x * d, y: B.y + uOut.y * d };

    // Circular arc approximation via cubic Bézier
    // For arc angle alpha = Math.PI - angle, standard factor is:
    const arcAngle = Math.PI - angle;
    const k = (4 / 3) * Math.tan(arcAngle / 4);

    // Control point vectors tangent to edges at T1 and T2
    const cp1 = { x: T1.x - uIn.x * (k * effectiveRadius), y: T1.y - uIn.y * (k * effectiveRadius) };
    const cp2 = { x: T2.x - uOut.x * (k * effectiveRadius), y: T2.y - uOut.y * (k * effectiveRadius) };

    corners.push({
      vertexIndex: i,
      originalVertex: B,
      tangentIn: T1,
      tangentOut: T2,
      control1: cp1,
      control2: cp2,
      radius: effectiveRadius,
    });
  }

  // Construct continuous SVG path using lines between fillets and cubic Béziers across corners
  const cornerMap = new Map<number, FilletCorner>();
  for (const c of corners) {
    cornerMap.set(c.vertexIndex, c);
  }

  let d = "";
  if (closed) {
    const firstCorner = cornerMap.get(0);
    const startPoint = firstCorner ? firstCorner.tangentOut : vertices[0];
    d = `M ${startPoint.x.toFixed(2)} ${startPoint.y.toFixed(2)}`;

    for (let i = 0; i < n; i++) {
      const nextIdx = (i + 1) % n;
      const nextCorner = cornerMap.get(nextIdx);

      if (nextCorner) {
        // Line to next corner tangentIn
        d += ` L ${nextCorner.tangentIn.x.toFixed(2)} ${nextCorner.tangentIn.y.toFixed(2)}`;
        // Cubic Bézier curve around corner to next corner tangentOut
        d += ` C ${nextCorner.control1.x.toFixed(2)} ${nextCorner.control1.y.toFixed(2)}, ${nextCorner.control2.x.toFixed(2)} ${nextCorner.control2.y.toFixed(2)}, ${nextCorner.tangentOut.x.toFixed(2)} ${nextCorner.tangentOut.y.toFixed(2)}`;
      } else {
        d += ` L ${vertices[nextIdx].x.toFixed(2)} ${vertices[nextIdx].y.toFixed(2)}`;
      }
    }
    d += " Z";
  } else {
    // Open polyline
    d = `M ${vertices[0].x.toFixed(2)} ${vertices[0].y.toFixed(2)}`;
    for (let i = 1; i < n; i++) {
      const corner = cornerMap.get(i);
      if (corner && i < n - 1) {
        d += ` L ${corner.tangentIn.x.toFixed(2)} ${corner.tangentIn.y.toFixed(2)}`;
        d += ` C ${corner.control1.x.toFixed(2)} ${corner.control1.y.toFixed(2)}, ${corner.control2.x.toFixed(2)} ${corner.control2.y.toFixed(2)}, ${corner.tangentOut.x.toFixed(2)} ${corner.tangentOut.y.toFixed(2)}`;
      } else {
        d += ` L ${vertices[i].x.toFixed(2)} ${vertices[i].y.toFixed(2)}`;
      }
    }
  }

  return { corners, svgPath: d };
}

/**
 * Samples filleted polygon path into discrete 2D points for CAM/DXF export or collision checking
 */
export function sampleFilletedPolygon(
  vertices: Point2D[],
  filletRadius: number,
  samplesPerCorner = 8,
  closed = true
): Point2D[] {
  const { corners } = calculatePolygonFillets(vertices, filletRadius, undefined, closed);
  const cornerMap = new Map<number, FilletCorner>();
  for (const c of corners) cornerMap.set(c.vertexIndex, c);

  const result: Point2D[] = [];
  const n = vertices.length;

  for (let i = 0; i < n; i++) {
    const corner = cornerMap.get(i);
    if (corner) {
      // Sample cubic bezier from tangentIn to tangentOut
      for (let s = 0; s <= samplesPerCorner; s++) {
        const t = s / samplesPerCorner;
        const mt = 1 - t;
        const mt2 = mt * mt;
        const mt3 = mt2 * mt;
        const t2 = t * t;
        const t3 = t2 * t;

        const x =
          mt3 * corner.tangentIn.x +
          3 * mt2 * t * corner.control1.x +
          3 * mt * t2 * corner.control2.x +
          t3 * corner.tangentOut.x;
        const y =
          mt3 * corner.tangentIn.y +
          3 * mt2 * t * corner.control1.y +
          3 * mt * t2 * corner.control2.y +
          t3 * corner.tangentOut.y;
        result.push({ x, y });
      }
    } else {
      result.push(vertices[i]);
    }
  }

  return result;
}
