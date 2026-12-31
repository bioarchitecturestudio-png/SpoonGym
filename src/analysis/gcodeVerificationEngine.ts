import {
  GcodeLayerBand,
  GcodeMove,
  GcodeMoveKind,
  GcodeOriginMode,
  GcodePassSpan,
  GcodePassType,
  GcodePostProcessor,
  GcodeProgram,
  GcodeQualityGrade,
  GcodeSequence,
} from "./gcodeToolpathEngine";
import { CncCalculatorInput } from "./cncMachiningCalculator";
import { evaluateSpoonSurfaceHeight } from "../geometry/sculptMeshEngine";
import {
  CustomStockItem,
  DesignParameters,
  GeometryPath,
  TableClampStyle,
} from "../types/design";
import { getWoodStructuralRecord } from "../materials/woodStructuralDataset";

export type GcodeCollisionKind =
  | "clamp"
  | "screw"
  | "bowl_screw"
  | "floor"
  | "rapid_strike"
  | "gouge";
export type GcodeCollisionSeverity = "error" | "warning";

export interface StockClampBox {
  id: number;
  label: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface GcodeCollisionEvent {
  id: string;
  kind: GcodeCollisionKind;
  severity: GcodeCollisionSeverity;
  moveIndex: number;
  lineNo: number;
  x: number;
  y: number;
  z: number;
  cncZ: number;
  message: string;
}

export interface SpoonScrewIntersection {
  zoneId: number;
  zoneLabel: string;
  region: "bowl" | "neck" | "handle";
  x: number;
  z: number;
  penetrationMm: number;
}

export interface GcodeCollisionReport {
  events: GcodeCollisionEvent[];
  clampHits: number;
  screwHits: number;
  bowlScrewHits: number;
  floorHits: number;
  rapidStrikes: number;
  gouges: number;
  errorCount: number;
  warningCount: number;
  safe: boolean;
  collidingClampIds: number[];
  collidingScrewIds: number[];
  clampBoxes: StockClampBox[];
  screwZoneBoxes: StockClampBox[];
  spoonScrewIntersections: SpoonScrewIntersection[];
  minScrewClearanceMm: number | null;
}

export interface ExternalImportOptions {
  sequence: GcodeSequence;
  originMode: GcodeOriginMode;
  stockBounds: GcodeProgram["stockBounds"];
  midX: number;
  toolDiaMm: number;
  rpm?: number;
  defaultFeedMmMin?: number;
  woodName?: string;
  sourceLabel?: string;
}

const MAX_IMPORT_BYTES = 2 * 1024 * 1024;
const MAX_IMPORT_MOVES = 25000;
const RAPID_SPEED_MM_MIN = 3500;
const INCH_TO_MM = 25.4;

/**
 * Single-source-of-truth world-space AABBs for the 4 anodized CNC corner hold-down clamps.
 * Shared by both 3D clamp mesh construction and collision detection.
 */
export function getStockClampBoxes(
  bounds: GcodeProgram["stockBounds"],
  clampStyle: TableClampStyle = "corner_l"
): StockClampBox[] {
  if (clampStyle === "none" || clampStyle === "vacuum") {
    return [];
  }

  const centerX = (bounds.minX + bounds.maxX) * 0.5;
  const corners: Array<[number, number, number, string]> = [
    [bounds.minX, bounds.minZ, -1, "Front-Left"],
    [bounds.maxX, bounds.minZ, -1, "Front-Right"],
    [bounds.minX, bounds.maxZ, 1, "Back-Left"],
    [bounds.maxX, bounds.maxZ, 1, "Back-Right"],
  ];

  if (clampStyle === "low_profile") {
    return corners.map(([cx, cz, zSign], idx) => {
      const xSign = cx < centerX ? -1 : 1;
      const gx = cx + xSign * 1.5;
      const gz = cz + zSign * 1.5;
      return {
        id: idx,
        label: `Low-Profile Clamp ${idx + 1} (${corners[idx][3]})`,
        minX: gx - 5.5,
        maxX: gx + 5.5,
        minY: bounds.bottomY,
        maxY: bounds.bottomY + 4.8,
        minZ: gz - 3.2,
        maxZ: gz + 3.2,
      };
    });
  }

  const yTop = bounds.topY + 2.1;
  const footH = Math.max(8, bounds.topY - bounds.bottomY + 4);

  return corners.map(([cx, cz, zSign], idx) => {
    const xSign = cx < centerX ? -1 : 1;
    const gx = cx + xSign * 2;
    const gz = cz + zSign * 2;
    // Enclose both top bar (16 × 4.2 × 7.5) and vertical foot/bolt assembly
    const barMinX = gx + xSign * 4 - 8;
    const barMaxX = gx + xSign * 4 + 8;
    const footMinX = gx + xSign * 9.5 - 3.75;
    const footMaxX = gx + xSign * 9.5 + 3.75;
    const zCenter = gz + zSign * 1.5;

    return {
      id: idx,
      label: `Clamp ${idx + 1} (${corners[idx][3]})`,
      minX: Math.min(barMinX, footMinX),
      maxX: Math.max(barMaxX, footMaxX),
      minY: yTop - footH + 1.5,
      maxY: yTop + 4.7, // includes brass bolt head
      minZ: zCenter - 3.75,
      maxZ: zCenter + 3.75,
    };
  });
}

/**
 * Single-source-of-truth 3D AABBs for the 4 interlocking plywood L-clamp corner screw keep-out
 * zones inside the wood stock volume (matches clampScrewZones3D.ts & computeStockScrewZones).
 */
export function getCornerScrewZones3D(
  bounds: GcodeProgram["stockBounds"],
  clampConfig?: CustomStockItem["clampConfig"]
): StockClampBox[] {
  if (!clampConfig) return [];
  const L = Math.max(80, bounds.maxX - bounds.minX);
  const W = Math.max(36, bounds.maxZ - bounds.minZ);
  const inset = Math.max(8, Math.min(L * 0.25, clampConfig.screwInsetMm || 18));
  const depth = Math.max(8, Math.min(W * 0.35, clampConfig.screwDepthMm || 20));
  const zoneW = Math.min(inset + 6, L * 0.28);
  const zoneD = Math.min(Math.max(12, depth * 0.72), W * 0.34);

  const corners: Array<[number, number, string]> = [
    [-1, -1, "FL"],
    [1, -1, "FR"],
    [-1, 1, "BL"],
    [1, 1, "BR"],
  ];

  return corners.map(([sx, sz, lbl], id) => {
    const xEdge = sx < 0 ? bounds.minX : bounds.maxX;
    const zEdge = sz < 0 ? bounds.minZ : bounds.maxZ;
    const xInner = xEdge - sx * zoneW;
    const zInner = zEdge - sz * zoneD;
    return {
      id,
      label: `${lbl} L-Clamp Screw (${clampConfig.plywoodThicknessMm}mm Ply)`,
      minX: Math.min(xEdge, xInner),
      maxX: Math.max(xEdge, xInner),
      minY: bounds.bottomY,
      maxY: bounds.topY + 1.0,
      minZ: Math.min(zEdge, zInner),
      maxZ: Math.max(zEdge, zInner),
    };
  });
}

/**
 * Exact world-space bounding boxes for the 4 physical 12 mm / 18 mm interlocking plywood
 * Corner L-Clamps (base table foot + vertical stock wall + protruding bolt/screw heads),
 * matching clampScrewZones3D.ts geometry 1:1.
 */
export function getPlywoodLClampBoxes3D(
  bounds: GcodeProgram["stockBounds"],
  clampConfig?: CustomStockItem["clampConfig"]
): StockClampBox[] {
  if (!clampConfig) return [];
  const L = Math.max(80, bounds.maxX - bounds.minX);
  const W = Math.max(36, bounds.maxZ - bounds.minZ);
  const T = Math.max(12, bounds.topY - bounds.bottomY);
  const hl = L * 0.5;
  const hw = W * 0.5;
  const cxStock = (bounds.minX + bounds.maxX) * 0.5;
  const czStock = (bounds.minZ + bounds.maxZ) * 0.5;

  const inset = Math.max(8, Math.min(L * 0.25, clampConfig.screwInsetMm || 18));
  const ply = clampConfig.plywoodThicknessMm === 12 ? 12 : 18;
  const plyGeoW = Math.min(48, Math.max(26, inset * 1.9));
  const footLen = Math.min(34, Math.max(20, ply * 1.65));
  const wallH = Math.max(T + 4, 24);
  const headRadius = 2.3;

  const corners: Array<[number, number, string]> = [
    [-1, -1, "FL"],
    [1, -1, "FR"],
    [-1, 1, "BL"],
    [1, 1, "BR"],
  ];

  return corners.map(([sx, sz, lbl], id) => {
    const wallX = cxStock + sx * (hl - plyGeoW * 0.5 - 2);
    const minX = wallX - plyGeoW * 0.5;
    const maxX = wallX + plyGeoW * 0.5;

    const footCenterZ = czStock + sz * (hw + ply * 0.7 + footLen * 0.5 - 1);
    const footEdgeOuterZ = footCenterZ + sz * (footLen * 0.5);
    const wallInnerZ = czStock + sz * hw;
    const headOuterZ = czStock + sz * (hw + ply * 0.72 + headRadius);

    return {
      id,
      label: `${lbl} Plywood L-Clamp (${ply}mm)`,
      minX,
      maxX,
      minY: bounds.bottomY,
      maxY: bounds.bottomY + Math.max(wallH, ply * 0.75 + 2.0),
      minZ: Math.min(wallInnerZ, footEdgeOuterZ, headOuterZ),
      maxZ: Math.max(wallInnerZ, footEdgeOuterZ, headOuterZ),
    };
  });
}

/**
 * Checks whether the spoon bowl, neck, or handle 2D/3D geometry (including optional
 * branch nudge/rotation offsets) intersects any of the 4 corner L-clamp screw placement zones.
 */
export function checkSpoonGeometryScrewIntersections(
  bounds: GcodeProgram["stockBounds"],
  clampConfig: CustomStockItem["clampConfig"] | undefined,
  params?: DesignParameters,
  topGeometry?: GeometryPath,
  branchScan?: CustomStockItem["branchScan"]
): {
  intersections: SpoonScrewIntersection[];
  minClearanceMm: number | null;
  collidingZoneIds: number[];
} {
  const screwZones = getCornerScrewZones3D(bounds, clampConfig);
  if (screwZones.length === 0 || !params) {
    return { intersections: [], minClearanceMm: null, collidingZoneIds: [] };
  }

  const L = Math.max(80, params.overallLength || 220);
  const bowlLen = Math.max(24, params.bowlLength || L * 0.34);
  const spoonCenterX = (bounds.minX + bounds.maxX) * 0.5;
  const spoonCenterZ = (bounds.minZ + bounds.maxZ) * 0.5;
  const ox = branchScan?.spoonOffsetXMm ?? 0;
  const oz = branchScan?.spoonOffsetZMm ?? 0;
  const rotRad = ((branchScan?.spoonRotDeg ?? 0) * Math.PI) / 180;
  const cosR = Math.cos(rotRad);
  const sinR = Math.sin(rotRad);

  const intersections: SpoonScrewIntersection[] = [];
  const collidingSet = new Set<number>();
  let minClearance = Infinity;

  // Sample dense longitudinal stations covering the bowl rim, interior, neck, and handle end
  const stations = 36;
  const perZoneBest = new Map<number, SpoonScrewIntersection>();

  for (let i = 0; i <= stations; i++) {
    const t = i / stations;
    const localX = t * L;
    const s = evaluateSpoonSurfaceHeight(localX, 0, params, topGeometry, "upper");
    const halfW = Math.max(0.5, s.halfW);
    const region: "bowl" | "neck" | "handle" =
      localX <= bowlLen + 4 ? "bowl" : localX <= bowlLen + L * 0.22 ? "neck" : "handle";

    // Check left rim, center spine, and right rim (plus mid-bowl stations for bowl volume)
    const latFracs = region === "bowl" ? [-1, -0.55, 0, 0.55, 1] : [-1, 0, 1];
    for (const lf of latFracs) {
      const dxLocal = localX - L * 0.5;
      const dzLocal = -lf * halfW;
      const wx = spoonCenterX + ox + (dxLocal * cosR - dzLocal * sinR);
      const wz = spoonCenterZ + oz + (dxLocal * sinR + dzLocal * cosR);

      for (const zone of screwZones) {
        const dxOut = Math.max(zone.minX - wx, 0, wx - zone.maxX);
        const dzOut = Math.max(zone.minZ - wz, 0, wz - zone.maxZ);
        if (dxOut === 0 && dzOut === 0) {
          // Inside screw keep-out zone: compute inward penetration depth to nearest boundary
          const pen = Math.min(
            wx - zone.minX,
            zone.maxX - wx,
            wz - zone.minZ,
            zone.maxZ - wz
          );
          const signedClear = -pen;
          if (signedClear < minClearance) minClearance = signedClear;
          collidingSet.add(zone.id);
          const prev = perZoneBest.get(zone.id);
          if (!prev || pen > prev.penetrationMm || (region === "bowl" && prev.region !== "bowl")) {
            perZoneBest.set(zone.id, {
              zoneId: zone.id,
              zoneLabel: zone.label,
              region,
              x: Number(wx.toFixed(2)),
              z: Number(wz.toFixed(2)),
              penetrationMm: Number(pen.toFixed(2)),
            });
          }
        } else {
          const dist = Math.hypot(dxOut, dzOut);
          if (dist < minClearance) minClearance = dist;
        }
      }
    }
  }

  perZoneBest.forEach((hit) => intersections.push(hit));
  return {
    intersections,
    minClearanceMm: Number.isFinite(minClearance) ? Number(minClearance.toFixed(1)) : null,
    collidingZoneIds: Array.from(collidingSet),
  };
}

function pointSegDistAabbHit(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  box: StockClampBox,
  radius: number
): boolean {
  const bMinX = box.minX - radius;
  const bMaxX = box.maxX + radius;
  const bMinZ = box.minZ - radius;
  const bMaxZ = box.maxZ + radius;
  // Subdivide segment into quick samples for exact 3D capsule-vs-box check
  const dist = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
  const steps = Math.max(1, Math.min(10, Math.ceil(dist / 6)));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const px = x0 + (x1 - x0) * t;
    const py = y0 + (y1 - y0) * t;
    const pz = z0 + (z1 - z0) * t;
    if (
      px >= bMinX &&
      px <= bMaxX &&
      pz >= bMinZ &&
      pz <= bMaxZ &&
      py >= box.minY &&
      py <= box.maxY
    ) {
      return true;
    }
  }
  return false;
}

export interface LiveClampCollisionState {
  state: "intersect" | "near";
  clampId: number;
  label: string;
  clearanceMm: number;
}

/**
 * Fast O(4) real-time check returning whether a single active CNC move intersects
 * or passes within a 6 mm caution envelope around any workpiece clamp boundary.
 */
export function checkActiveMoveClampCollision(
  move: GcodeMove | undefined,
  stockBounds: GcodeProgram["stockBounds"],
  toolDiaMm: number,
  sequence: GcodeSequence,
  clampStyle: TableClampStyle = "corner_l",
  stickoutMm = 22,
  clampConfig?: CustomStockItem["clampConfig"]
): LiveClampCollisionState | null {
  if (!move) return null;
  const hwClamps = clampConfig
    ? getPlywoodLClampBoxes3D(stockBounds, clampConfig)
    : getStockClampBoxes(stockBounds, clampStyle);
  const boxes = [...hwClamps, ...getCornerScrewZones3D(stockBounds, clampConfig)];
  if (boxes.length === 0) return null;

  const isSeqB = sequence === "B";
  const toolR = Math.max(0.5, toolDiaMm * 0.5);
  const effStickout = Math.max(12, Math.min(80, stickoutMm));
  const colletOffset = isSeqB ? -effStickout : effStickout;

  for (const box of boxes) {
    if (
      pointSegDistAabbHit(move.x0, move.y0, move.z0, move.x1, move.y1, move.z1, box, toolR) ||
      pointSegDistAabbHit(
        move.x0,
        move.y0 + colletOffset,
        move.z0,
        move.x1,
        move.y1 + colletOffset,
        move.z1,
        box,
        6.8
      )
    ) {
      return {
        state: "intersect",
        clampId: box.id,
        label: box.label,
        clearanceMm: 0,
      };
    }
  }

  // Check 6 mm caution envelope around active move endpoint
  let closest: LiveClampCollisionState | null = null;
  let bestDist = 6.0;
  for (const box of boxes) {
    const dx = Math.max(box.minX - move.x1, 0, move.x1 - box.maxX);
    const dy = Math.max(box.minY - move.y1, 0, move.y1 - box.maxY);
    const dz = Math.max(box.minZ - move.z1, 0, move.z1 - box.maxZ);
    const dist = Math.hypot(dx, dy, dz) - toolR;
    if (dist < bestDist) {
      bestDist = dist;
      closest = {
        state: "near",
        clampId: box.id,
        label: box.label,
        clearanceMm: Math.max(0, Number(dist.toFixed(1))),
      };
    }
  }
  return closest;
}

/**
 * Deterministic pre-flight collision, spoilboard floor, rapid-strike, and gouge checker.
 */
export function runGcodeCollisionCheck(
  program: GcodeProgram,
  params?: DesignParameters,
  topGeometry?: GeometryPath,
  clampStyle?: TableClampStyle,
  stickoutMm?: number,
  clampConfig?: CustomStockItem["clampConfig"],
  branchScan?: CustomStockItem["branchScan"]
): GcodeCollisionReport {
  const events: GcodeCollisionEvent[] = [];
  const effectiveClampStyle = clampStyle ?? program.clampStyle ?? "corner_l";
  const clampBoxes = clampConfig
    ? getPlywoodLClampBoxes3D(program.stockBounds, clampConfig)
    : getStockClampBoxes(program.stockBounds, effectiveClampStyle);
  const screwBoxes = getCornerScrewZones3D(program.stockBounds, clampConfig);
  const collidingClamps = new Set<number>();
  const collidingScrews = new Set<number>();
  const toolR = Math.max(0.5, program.toolDiaMm * 0.5);
  const isSeqB = program.sequence === "B";
  const effStickout = Math.max(12, Math.min(80, stickoutMm ?? program.stickoutMm ?? 22));
  const surfSide: "upper" | "lower" = isSeqB ? "lower" : "upper";
  const L = params ? Math.max(80, params.overallLength || 220) : 220;
  const midX = -program.stockBounds.minX * 0.5 + program.stockBounds.maxX * 0.5 - L * 0.5;
  const spoonCenterOffset =
    (program.stockBounds.minX + program.stockBounds.maxX) * 0.5 - L * 0.5;
  const floorWorldY = isSeqB ? program.stockTopY : program.stockBottomY;
  const topWorldY = isSeqB ? program.stockBottomY : program.stockTopY;

  let clampHits = 0;
  let screwHits = 0;
  let floorHits = 0;
  let rapidStrikes = 0;
  let gouges = 0;

  // Throttle repeated adjacent events of the same kind so reports stay readable
  let lastClampAt = -20;
  let lastScrewAt = -20;
  let lastFloorAt = -20;
  let lastRapidAt = -12;
  let lastGougeAt = -16;

  for (let i = 0; i < program.moves.length; i++) {
    const m = program.moves[i];

    // 1. Corner Fixture Clamp Collision (cutter flute + ER collet envelope above tip)
    let hitClamp = false;
    for (const box of clampBoxes) {
      if (
        pointSegDistAabbHit(m.x0, m.y0, m.z0, m.x1, m.y1, m.z1, box, toolR) ||
        pointSegDistAabbHit(
          m.x0,
          m.y0 + (isSeqB ? -effStickout : effStickout),
          m.z0,
          m.x1,
          m.y1 + (isSeqB ? -effStickout : effStickout),
          m.z1,
          box,
          6.8
        )
      ) {
        collidingClamps.add(box.id);
        hitClamp = true;
        if (i - lastClampAt > 4) {
          lastClampAt = i;
          clampHits++;
          events.push({
            id: `col_clamp_${i}`,
            kind: "clamp",
            severity: "error",
            moveIndex: i,
            lineNo: m.lineNo,
            x: m.x1,
            y: m.y1,
            z: m.z1,
            cncZ: m.cncZ,
            message: `${box.label} clearance hit at N${m.lineNo * 10} (Z ${m.cncZ.toFixed(2)} mm)`,
          });
        }
        break;
      }
    }

    // 2. Spoilboard / Stock Floor Over-Cut
    const belowFloor = isSeqB ? m.y1 > floorWorldY + 0.6 : m.y1 < floorWorldY - 0.6;
    if (belowFloor && i - lastFloorAt > 5) {
      lastFloorAt = i;
      floorHits++;
      events.push({
        id: `col_floor_${i}`,
        kind: "floor",
        severity: "error",
        moveIndex: i,
        lineNo: m.lineNo,
        x: m.x1,
        y: m.y1,
        z: m.z1,
        cncZ: m.cncZ,
        message: `Spoilboard over-cut at N${m.lineNo * 10} (Z ${m.cncZ.toFixed(2)} mm)`,
      });
    }

    // 3. Low Safe-Z Rapid Strike across stock footprint
    if (m.kind === "rapid" && i > 0) {
      const horizDist = Math.hypot(m.x1 - m.x0, m.z1 - m.z0);
      const lowY = isSeqB
        ? Math.max(m.y0, m.y1) > topWorldY - 1.2
        : Math.min(m.y0, m.y1) < topWorldY + 1.2;
      const inStockXZ =
        m.x1 >= program.stockBounds.minX &&
        m.x1 <= program.stockBounds.maxX &&
        m.z1 >= program.stockBounds.minZ &&
        m.z1 <= program.stockBounds.maxZ;
      if (horizDist > 12 && lowY && inStockXZ && i - lastRapidAt > 6) {
        lastRapidAt = i;
        rapidStrikes++;
        events.push({
          id: `col_rapid_${i}`,
          kind: "rapid_strike",
          severity: "warning",
          moveIndex: i,
          lineNo: m.lineNo,
          x: m.x1,
          y: m.y1,
          z: m.z1,
          cncZ: m.cncZ,
          message: `Low G0 rapid traverse (${horizDist.toFixed(0)} mm) at Z ${m.cncZ.toFixed(2)} mm`,
        });
      }
    }

    // 4. Finished Spoon Surface Gouge Check (skip intentional cutout perimeter outside spoon rim)
    if (params && m.kind === "cut" && m.pass !== "cutout" && i - lastGougeAt > 8) {
      const localX = m.x1 - spoonCenterOffset;
      if (localX > 4 && localX < L - 4) {
        const s = evaluateSpoonSurfaceHeight(localX, -m.z1, params, topGeometry, surfSide);
        if (Math.abs(-m.z1) < s.halfW * 0.88) {
          const gougeDepth = isSeqB ? m.y1 - s.y : s.y - m.y1;
          if (gougeDepth > 0.85) {
            lastGougeAt = i;
            gouges++;
            events.push({
              id: `col_gouge_${i}`,
              kind: "gouge",
              severity: "error",
              moveIndex: i,
              lineNo: m.lineNo,
              x: m.x1,
              y: m.y1,
              z: m.z1,
              cncZ: m.cncZ,
              message: `Gouge ${gougeDepth.toFixed(2)} mm below surface at N${m.lineNo * 10}`,
            });
          }
        }
      }
    }

    // 1b. Corner L-Clamp Wood Screw Keep-Out Zone Collision (both milling cuts AND low rapid crashes!)
    if (screwBoxes.length > 0) {
      const belowScrewTop = Math.min(m.y0, m.y1) <= screwBoxes[0].maxY;
      if (m.kind !== "rapid" || belowScrewTop) {
        for (const sBox of screwBoxes) {
          if (pointSegDistAabbHit(m.x0, m.y0, m.z0, m.x1, m.y1, m.z1, sBox, toolR)) {
            collidingScrews.add(sBox.id);
            if (i - lastScrewAt > 4) {
              lastScrewAt = i;
              screwHits++;
              events.push({
                id: `col_screw_${i}`,
                kind: "screw",
                severity: "error",
                moveIndex: i,
                lineNo: m.lineNo,
                x: m.x1,
                y: m.y1,
                z: m.z1,
                cncZ: m.cncZ,
                message: `${m.kind === "rapid" ? "G0 rapid" : "Milling path"} enters ${sBox.label} screw zone at N${m.lineNo * 10}`,
              });
            }
            break;
          }
        }
      }
    }

    // Keep report compact for very large external files
    if (events.length >= 120) break;
  }
  void midX;

  // 5. Spoon Bowl & Full Spoon Geometry vs Corner L-Clamp Screw Placement Zones
  const spoonCheck = checkSpoonGeometryScrewIntersections(
    program.stockBounds,
    clampConfig,
    params,
    topGeometry,
    branchScan
  );
  let bowlScrewHits = 0;
  for (const hit of spoonCheck.intersections) {
    collidingScrews.add(hit.zoneId);
    bowlScrewHits++;
    events.push({
      id: `col_bowl_screw_${hit.zoneId}`,
      kind: "bowl_screw",
      severity: "error",
      moveIndex: 0,
      lineNo: 0,
      x: hit.x,
      y: program.stockBounds.topY + 0.5,
      z: hit.z,
      cncZ: 0,
      message: `Spoon ${hit.region} overlaps ${hit.zoneLabel} (${hit.penetrationMm.toFixed(1)} mm inside screw zone)`,
    });
  }

  const errorCount = clampHits + screwHits + bowlScrewHits + floorHits + gouges;
  const warningCount = rapidStrikes;

  return {
    events,
    clampHits,
    screwHits,
    bowlScrewHits,
    floorHits,
    rapidStrikes,
    gouges,
    errorCount,
    warningCount,
    safe: errorCount === 0 && warningCount === 0,
    collidingClampIds: Array.from(collidingClamps),
    collidingScrewIds: Array.from(collidingScrews),
    clampBoxes,
    screwZoneBoxes: screwBoxes,
    spoonScrewIntersections: spoonCheck.intersections,
    minScrewClearanceMm: spoonCheck.minClearanceMm,
  };
}

/**
 * Applies a live Feed-Rate Override (FRO, 50%–150%) to any GcodeProgram without rebuilding geometry,
 * updating per-move feed rates, cumulative cycle time, chipload, scallop grade, and quality colors.
 */
export function applyFeedOverrideToProgram(
  program: GcodeProgram,
  overridePct: number,
  cncInput: CncCalculatorInput
): GcodeProgram {
  const clampedPct = Math.max(50, Math.min(150, Math.round(overridePct)));
  if (clampedPct === 100) return program;

  const factor = clampedPct / 100;
  const wood = getWoodStructuralRecord(cncInput.woodId);
  const flutes = Math.max(1, cncInput.flutes || 2);
  const rpm = Math.max(1000, program.rpm || cncInput.rpm || 16000);
  const diaScale = Math.max(0.25, Math.min(2.2, (program.toolDiaMm || 6.35) / 6.35));
  const minChip = wood.targetChiploadMm.min * diaScale;
  const maxChip = wood.targetChiploadMm.max * diaScale;

  let cumTimeSec = 0;
  let minFeed = Infinity;
  let maxFeed = 0;

  const moves: GcodeMove[] = program.moves.map((m) => {
    const isRapid = m.kind === "rapid";
    const effFeed = isRapid ? m.feedMmMin : Math.max(60, Math.round(m.feedMmMin * factor));
    if (!isRapid) {
      if (effFeed < minFeed) minFeed = effFeed;
      if (effFeed > maxFeed) maxFeed = effFeed;
    }
    const dtSec = (m.distanceMm / Math.max(1, effFeed)) * 60;
    cumTimeSec += dtSec;

    let chiploadMm = m.chiploadMm;
    let qualityGrade: GcodeQualityGrade = m.qualityGrade;
    if (!isRapid) {
      chiploadMm = Number((effFeed / (rpm * flutes)).toFixed(4));
      if (m.kind === "plunge") {
        qualityGrade = effFeed > cncInput.feedMmMin * 0.55 ? "risk" : "heavy";
      } else if (chiploadMm < minChip * 0.72 || chiploadMm > maxChip * 1.2) {
        qualityGrade = "risk";
      } else if (m.pass === "finish" && m.scallopUm <= 45) {
        qualityGrade = "fine";
      } else if (m.pass === "rough") {
        qualityGrade = "heavy";
      } else {
        qualityGrade = "optimal";
      }
    }

    return {
      ...m,
      feedMmMin: effFeed,
      cumTimeSec,
      chiploadMm,
      qualityGrade,
    };
  });

  return {
    ...program,
    moves,
    estMinutes: Number((cumTimeSec / 60).toFixed(1)),
    minFeedMmMin: Number.isFinite(minFeed) ? Math.round(minFeed) : program.minFeedMmMin,
    maxFeedMmMin: maxFeed > 0 ? Math.round(maxFeed) : program.maxFeedMmMin,
  };
}

export interface AutoAvoidResult {
  program: GcodeProgram;
  adjustedMoves: number;
  safeZMm: number;
  reroutedClamps: number;
}

/**
 * One-click Auto-Avoid clamps and safe retract fix: lifts moves that intersect or pass
 * inside expanded workpiece clamp envelopes up to a guaranteed safe clearance plane,
 * updates CNC Z coordinates, cumulative distance/time, and regenerated G-code text.
 */
export function autoAvoidClampCollisions(
  program: GcodeProgram,
  clampStyle?: TableClampStyle,
  stickoutMm?: number
): AutoAvoidResult {
  const effectiveClampStyle = clampStyle ?? program.clampStyle ?? "corner_l";
  const boxes = getStockClampBoxes(program.stockBounds, effectiveClampStyle);
  if (boxes.length === 0 || program.moves.length === 0) {
    return { program, adjustedMoves: 0, safeZMm: program.safeZMm, reroutedClamps: 0 };
  }

  const isSeqB = program.sequence === "B";
  const toolR = Math.max(0.5, program.toolDiaMm * 0.5);
  const effStickout = Math.max(12, Math.min(80, stickoutMm ?? program.stickoutMm ?? 22));
  const padClearMm = 5.5;
  const maxClampY = Math.max(...boxes.map((b) => b.maxY));
  const minClampY = Math.min(...boxes.map((b) => b.minY));
  const safeWorldY = isSeqB
    ? Math.min(program.stockBottomY - Math.max(program.safeZMm, 8), minClampY - padClearMm)
    : Math.max(program.stockTopY + Math.max(program.safeZMm, 8), maxClampY + padClearMm);
  const newSafeZMm = Number(
    (isSeqB ? program.stockBottomY - safeWorldY : safeWorldY - program.stockTopY).toFixed(2)
  );

  const reroutedClampIds = new Set<number>();
  let adjustedMoves = 0;
  let cumDistMm = 0;
  let cumTimeSec = 0;
  let zMaxMm = Math.max(program.zMaxMm, newSafeZMm);
  let prevX = program.moves[0].x0;
  let prevY = program.moves[0].y0;
  let prevZ = program.moves[0].z0;

  const isMoveHittingClamp = (
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number
  ): number[] => {
    const hits: number[] = [];
    for (const box of boxes) {
      const hitTip = pointSegDistAabbHit(x0, y0, z0, x1, y1, z1, box, toolR + 1.0);
      const hitCollet = pointSegDistAabbHit(
        x0,
        y0 + (isSeqB ? -effStickout : effStickout),
        z0,
        x1,
        y1 + (isSeqB ? -effStickout : effStickout),
        z1,
        box,
        7.8
      );
      if (hitTip || hitCollet) hits.push(box.id);
    }
    return hits;
  };

  const nextMoves: GcodeMove[] = program.moves.map((m) => {
    let nx1 = m.x1;
    let ny1 = m.y1;
    let nz1 = m.z1;
    let changed = false;

    const hits = isMoveHittingClamp(prevX, prevY, prevZ, nx1, ny1, nz1);
    if (hits.length > 0) {
      hits.forEach((id) => reroutedClampIds.add(id));
      ny1 = safeWorldY;
      changed = true;
    } else if (m.kind === "rapid") {
      // Also raise low rapid traverses above clamp plane
      const isLow = isSeqB ? ny1 > safeWorldY + 0.1 : ny1 < safeWorldY - 0.1;
      if (isLow) {
        ny1 = safeWorldY;
        changed = true;
      }
    }

    const cncZ = Number((isSeqB ? program.stockBottomY - ny1 : ny1 - program.stockTopY).toFixed(2));
    if (cncZ > zMaxMm) zMaxMm = cncZ;

    const dist = Math.hypot(nx1 - prevX, ny1 - prevY, nz1 - prevZ);
    cumDistMm += dist;
    cumTimeSec += (dist / Math.max(1, m.feedMmMin)) * 60;

    let gcodeText = m.gcodeText;
    if (changed) {
      adjustedMoves++;
      if (/Z-?\d*\.?\d+/.test(gcodeText)) {
        gcodeText = gcodeText.replace(/Z-?\d*\.?\d+/, `Z${cncZ.toFixed(2)}`);
      }
    }

    const out: GcodeMove = {
      ...m,
      x0: prevX,
      y0: prevY,
      z0: prevZ,
      x1: nx1,
      y1: ny1,
      z1: nz1,
      cncZ,
      distanceMm: dist,
      cumDistMm,
      cumTimeSec,
      gcodeText,
    };
    prevX = nx1;
    prevY = ny1;
    prevZ = nz1;
    return out;
  });

  const warningMsg =
    adjustedMoves > 0
      ? `Auto-Avoid raised ${adjustedMoves} move${adjustedMoves === 1 ? "" : "s"} to safe Z ${newSafeZMm.toFixed(1)} mm.`
      : `Safe Z clearance verified at ${newSafeZMm.toFixed(1)} mm.`;

  const warnings = [
    ...program.warnings.filter((w) => !w.startsWith("Auto-Avoid") && !w.startsWith("Low safe Z")),
    warningMsg,
  ];

  const gcodeText = [
    ...program.headerLines,
    ...nextMoves.map((mv) => mv.gcodeText),
    ...program.footerLines,
  ].join("\n");

  return {
    program: {
      ...program,
      moves: nextMoves,
      safeZMm: newSafeZMm,
      zMaxMm: Number(zMaxMm.toFixed(2)),
      totalDistMm: Number(cumDistMm.toFixed(1)),
      estMinutes: Number((cumTimeSec / 60).toFixed(1)),
      warnings,
      gcodeText,
    },
    adjustedMoves,
    safeZMm: newSafeZMm,
    reroutedClamps: reroutedClampIds.size,
  };
}

function sanitizeComment(raw: string): string {
  return raw.replace(/[\x00-\x1f\x7f<>]/g, "").trim().slice(0, 80);
}

/**
 * Parses an external Mach3 (.tap), GRBL (.nc/.gcode), or LinuxCNC text program into a
 * synchronized GcodeProgram with arc linearization (G2/G3), G20/G21 unit handling,
 * G90/G91 mode tracking, and automatic Z-level layer grouping.
 */
export function parseExternalGcodeFile(
  rawText: string,
  options: ExternalImportOptions
): GcodeProgram {
  if (rawText.length > MAX_IMPORT_BYTES) {
    throw new Error("G-code file exceeds 2 MB safety limit.");
  }

  const lines = rawText.split(/\r?\n/);
  const isSeqB = options.sequence === "B";
  const isCenterOrigin = options.originMode === "center";
  const { stockBounds, midX } = options;
  const padX = Math.max(8, Math.abs(-midX - stockBounds.minX));
  const stockTopY = stockBounds.topY;
  const stockBottomY = stockBounds.bottomY;

  const toWorld = (cncX: number, cncY: number, cncZ: number) => ({
    wx: isCenterOrigin ? cncX : cncX - (midX + padX),
    wy: isSeqB ? stockBottomY - cncZ : stockTopY + cncZ,
    wz: -cncY,
  });

  // Detect dialect automatically from file contents
  let postProcessor: GcodePostProcessor = "grbl";
  if (/\bG64\b|\bM2\b/i.test(rawText)) postProcessor = "linuxcnc";
  else if (/\bM18\b|\bM84\b|\bM104\b/i.test(rawText)) postProcessor = "marlin";
  else if (/\bO\d{3,5}\b|\bG43\b|\bN\d+\s+G/i.test(rawText)) postProcessor = "mach3";
  else if (/\bG54\b.*T\d+\s*M6/i.test(rawText)) postProcessor = "masso";

  // Modal CNC state
  let unitScale = 1; // 1 for G21 mm, 25.4 for G20 inch
  let isAbsolute = true;
  let motionMode: 0 | 1 | 2 | 3 = 0;
  let curX = 0;
  let curY = 0;
  let curZ = 6;
  let curFeed = Math.max(120, options.defaultFeedMmMin || 900);
  let curRpm = Math.max(1000, options.rpm || 16000);
  let rapidCount = 0;
  let plungeCount = 0;
  let cutCount = 0;
  let cumDistMm = 0;
  let cumTimeSec = 0;
  let zMinMm = Infinity;
  let zMaxMm = -Infinity;
  let minFeed = Infinity;
  let maxFeed = 0;

  const moves: GcodeMove[] = [];
  const headerLines: string[] = [];
  const footerLines: string[] = [];
  const rawComments: string[] = [];

  const pushSegment = (
    kind: GcodeMoveKind,
    nx: number,
    ny: number,
    nz: number,
    lineNo: number,
    displayLine: string
  ) => {
    if (moves.length >= MAX_IMPORT_MOVES) return;
    const p0 = toWorld(curX, curY, curZ);
    const p1 = toWorld(nx, ny, nz);
    const dist = Math.hypot(nx - curX, ny - curY, nz - curZ);
    if (dist < 0.005) {
      curX = nx;
      curY = ny;
      curZ = nz;
      return;
    }

    if (nz < zMinMm) zMinMm = nz;
    if (nz > zMaxMm) zMaxMm = nz;

    const effFeed = kind === "rapid" ? RAPID_SPEED_MM_MIN : Math.max(60, curFeed);
    if (kind !== "rapid") {
      if (effFeed < minFeed) minFeed = effFeed;
      if (effFeed > maxFeed) maxFeed = effFeed;
    }
    cumDistMm += dist;
    cumTimeSec += (dist / effFeed) * 60;

    if (kind === "rapid") rapidCount++;
    else if (kind === "plunge") plungeCount++;
    else cutCount++;

    // Classify pass heuristically by Z depth relative to stock thickness
    const stockDepth = Math.max(8, stockTopY - stockBottomY);
    let pass: GcodePassType = "finish";
    if (nz < -(stockDepth * 0.82)) pass = "cutout";
    else if (nz > -(stockDepth * 0.32)) pass = "rough";
    else if (nz > -(stockDepth * 0.6)) pass = "semi";

    const chipload = kind === "rapid" ? 0 : Number((effFeed / (curRpm * 2)).toFixed(4));
    const qualityGrade: GcodeQualityGrade =
      kind === "rapid"
        ? "rapid"
        : kind === "plunge"
        ? "heavy"
        : chipload < 0.02 || chipload > 0.28
        ? "risk"
        : pass === "finish"
        ? "fine"
        : "optimal";

    moves.push({
      index: moves.length,
      lineNo,
      pass,
      kind,
      layerIndex: 0,
      x0: p0.wx,
      y0: p0.wy,
      z0: p0.wz,
      x1: p1.wx,
      y1: p1.wy,
      z1: p1.wz,
      cncX: nx,
      cncY: ny,
      cncZ: nz,
      feedMmMin: effFeed,
      distanceMm: dist,
      cumDistMm,
      cumTimeSec,
      chiploadMm: chipload,
      scallopUm: pass === "finish" ? 18 : 42,
      qualityGrade,
      gcodeText: displayLine,
    });

    curX = nx;
    curY = ny;
    curZ = nz;
  };

  for (let i = 0; i < lines.length; i++) {
    const lineNo = i + 1;
    const raw = lines[i].trim();
    if (!raw) continue;

    // Extract comments safely
    const parenMatch = raw.match(/\(([^)]*)\)/);
    if (parenMatch) rawComments.push(sanitizeComment(parenMatch[1]));
    const clean = raw
      .replace(/\([^)]*\)/g, "")
      .replace(/;.*$/, "")
      .trim();

    if (!clean || clean === "%" || /^O\d+/i.test(clean)) {
      if (moves.length === 0) headerLines.push(raw.slice(0, 100));
      else footerLines.push(raw.slice(0, 100));
      continue;
    }

    // Parse word tokens (letter + signed float)
    const tokens = new Map<string, number>();
    const gCodes: number[] = [];
    const wordRe = /([A-Z])\s*(-?\d*\.?\d+)/gi;
    let match: RegExpExecArray | null;
    while ((match = wordRe.exec(clean)) !== null) {
      const letter = match[1].toUpperCase();
      const val = parseFloat(match[2]);
      if (!Number.isFinite(val)) continue;
      if (letter === "G") gCodes.push(Math.round(val));
      else tokens.set(letter, val);
    }

    for (const g of gCodes) {
      if (g === 20) unitScale = INCH_TO_MM;
      else if (g === 21) unitScale = 1;
      else if (g === 90) isAbsolute = true;
      else if (g === 91) isAbsolute = false;
      else if (g === 0 || g === 1 || g === 2 || g === 3) motionMode = g;
    }

    if (tokens.has("F")) curFeed = Math.max(20, tokens.get("F")! * unitScale);
    if (tokens.has("S")) curRpm = Math.max(500, tokens.get("S")!);

    const hasXYZ = tokens.has("X") || tokens.has("Y") || tokens.has("Z");
    if (!hasXYZ) {
      if (moves.length === 0) headerLines.push(raw.slice(0, 100));
      else footerLines.push(raw.slice(0, 100));
      continue;
    }

    const tx = tokens.has("X")
      ? (isAbsolute ? 0 : curX) + tokens.get("X")! * unitScale
      : curX;
    const ty = tokens.has("Y")
      ? (isAbsolute ? 0 : curY) + tokens.get("Y")! * unitScale
      : curY;
    const tz = tokens.has("Z")
      ? (isAbsolute ? 0 : curZ) + tokens.get("Z")! * unitScale
      : curZ;

    const displayLine = raw.slice(0, 120);

    if (motionMode === 0) {
      pushSegment("rapid", tx, ty, tz, lineNo, displayLine);
    } else if (motionMode === 1) {
      const horiz = Math.hypot(tx - curX, ty - curY);
      const kind: GcodeMoveKind = tz < curZ - 0.15 && horiz < 0.5 ? "plunge" : "cut";
      pushSegment(kind, tx, ty, tz, lineNo, displayLine);
    } else {
      // Linearize G2 (CW) / G3 (CCW) arcs using I/J offsets
      const cx = curX + (tokens.get("I") || 0) * unitScale;
      const cy = curY + (tokens.get("J") || 0) * unitScale;
      const r0 = Math.hypot(curX - cx, curY - cy);
      if (r0 < 0.01) {
        pushSegment("cut", tx, ty, tz, lineNo, displayLine);
      } else {
        const a0 = Math.atan2(curY - cy, curX - cx);
        let a1 = Math.atan2(ty - cy, tx - cx);
        const cw = motionMode === 2;
        let sweep = cw ? a0 - a1 : a1 - a0;
        if (sweep <= 0.001) sweep += Math.PI * 2;
        const arcSegs = Math.max(4, Math.min(28, Math.ceil((sweep * r0) / 3)));
        for (let s = 1; s <= arcSegs; s++) {
          const t = s / arcSegs;
          const ang = cw ? a0 - sweep * t : a0 + sweep * t;
          const ax = cx + Math.cos(ang) * r0;
          const ay = cy + Math.sin(ang) * r0;
          const az = curZ + (tz - curZ) * (1 / (arcSegs - s + 1));
          pushSegment("cut", ax, ay, az, lineNo, displayLine);
        }
      }
    }
  }

  if (moves.length === 0) {
    throw new Error("No valid G0/G1/G2/G3 motion commands found in file.");
  }

  // Group imported moves automatically into Z-level layer bands (2.5 mm depth buckets)
  const layers: GcodeLayerBand[] = [];
  let curBandStart = 0;
  let curBandBucket = Math.round(moves[0].cncZ / 2.5);
  let curBandDist = 0;

  const flushLayer = (endIdx: number) => {
    if (endIdx < curBandStart) return;
    let sumY = 0;
    let sumZ = 0;
    let cnt = 0;
    for (let k = curBandStart; k <= endIdx; k++) {
      if (moves[k].kind !== "rapid") {
        sumY += moves[k].y1;
        sumZ += moves[k].cncZ;
        cnt++;
      }
      moves[k].layerIndex = layers.length;
    }
    const avgZ = cnt > 0 ? sumZ / cnt : moves[curBandStart].cncZ;
    const avgY = cnt > 0 ? sumY / cnt : moves[curBandStart].y1;
    const pass = moves[Math.min(endIdx, curBandStart + Math.floor((endIdx - curBandStart) / 2))].pass;
    layers.push({
      index: layers.length,
      pass,
      label: `Slice Z${layers.length + 1}`,
      zMm: Number(avgZ.toFixed(2)),
      worldY: Number(avgY.toFixed(3)),
      startIndex: curBandStart,
      endIndex: endIdx,
      moveCount: endIdx - curBandStart + 1,
      cutDistMm: Number(curBandDist.toFixed(1)),
    });
  };

  for (let i = 0; i < moves.length; i++) {
    const m = moves[i];
    const bucket = Math.round(m.cncZ / 2.5);
    if (m.kind !== "rapid" && bucket !== curBandBucket && i - curBandStart >= 4) {
      flushLayer(i - 1);
      curBandStart = i;
      curBandBucket = bucket;
      curBandDist = 0;
    }
    curBandDist += m.distanceMm;
  }
  flushLayer(moves.length - 1);

  // Build pass spans matching imported passes
  const passSpans: GcodePassSpan[] = [];
  for (const p of ["rough", "semi", "finish", "cutout"] as GcodePassType[]) {
    const firstIdx = moves.findIndex((m) => m.pass === p);
    if (firstIdx < 0) continue;
    let lastIdx = firstIdx;
    let count = 0;
    let dist = 0;
    let sec = 0;
    for (let i = 0; i < moves.length; i++) {
      if (moves[i].pass === p) {
        lastIdx = i;
        count++;
        dist += moves[i].distanceMm;
        sec += (moves[i].distanceMm / Math.max(1, moves[i].feedMmMin)) * 60;
      }
    }
    passSpans.push({
      pass: p,
      label: p === "cutout" ? "Cutout" : p[0].toUpperCase() + p.slice(1),
      startIndex: firstIdx,
      endIndex: lastIdx,
      moveCount: count,
      cutDistMm: Number(dist.toFixed(1)),
      estMin: Number((sec / 60).toFixed(2)),
    });
  }

  const cutDistMm = moves.reduce(
    (acc, m) => (m.kind !== "rapid" ? acc + m.distanceMm : acc),
    0
  );
  const rapidPct =
    cumDistMm > 0 ? Number((((cumDistMm - cutDistMm) / cumDistMm) * 100).toFixed(1)) : 0;

  const warnings: string[] = [];
  if (rawText.includes("G20")) {
    warnings.push("Converted imported inch coordinates (G20) to metric mm.");
  }
  if (moves.length >= MAX_IMPORT_MOVES) {
    warnings.push(`Preview capped at ${MAX_IMPORT_MOVES.toLocaleString()} moves.`);
  }

  return {
    sequence: options.sequence,
    postProcessor,
    finishStrategy: "raster",
    originMode: options.originMode,
    dustCollector: /\bM8\b/i.test(rawText),
    moves,
    passSpans,
    layers,
    headerLines,
    footerLines,
    totalLines: lines.length,
    rapidCount,
    plungeCount,
    cutCount,
    totalDistMm: Number(cumDistMm.toFixed(1)),
    cutDistMm: Number(cutDistMm.toFixed(1)),
    rapidPct,
    estMinutes: Number((cumTimeSec / 60).toFixed(1)),
    zMinMm: Number.isFinite(zMinMm) ? Number(zMinMm.toFixed(2)) : 0,
    zMaxMm: Number.isFinite(zMaxMm) ? Number(zMaxMm.toFixed(2)) : 0,
    minFeedMmMin: Number.isFinite(minFeed) ? Math.round(minFeed) : 0,
    maxFeedMmMin: Math.round(maxFeed),
    avgScallopUm: 22,
    warnings,
    stockTopY,
    stockBottomY,
    stockBounds,
    originWorld: {
      x: isCenterOrigin ? 0 : -midX - padX,
      y: isSeqB ? stockBottomY : stockTopY,
      z: 0,
    },
    safeZMm: Math.max(4, Number.isFinite(zMaxMm) ? zMaxMm : 6),
    rpm: Math.round(curRpm),
    toolDiaMm: options.toolDiaMm,
    woodName: options.sourceLabel || options.woodName || "Imported G-Code",
    tabs: [],
    gcodeText: rawText.slice(0, MAX_IMPORT_BYTES),
  };
}
