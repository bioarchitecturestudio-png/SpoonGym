import {
  CncTabStyle,
  CustomStockItem,
  DesignParameters,
  GeometryPath,
  TableClampStyle,
  WorkOffsetOrigin,
} from "../types/design";
import { evaluateSpoonSurfaceHeight } from "../geometry/sculptMeshEngine";
import {
  CncCalculatorInput,
  CncCalculationResult,
  CncToolType,
  computeCncMachining,
} from "./cncMachiningCalculator";
import { getWoodStructuralRecord, StructuralWoodId } from "../materials/woodStructuralDataset";
import {
  computeHangingHoleSpec,
  generateHangingHoleCncPath,
} from "../geometry/hangingHoleEngine";
import { generateSurfacePatterns } from "../geometry/surfacePatternEngine";
import { findBestCarvingPlane } from "../geometry/engravingPlaneEngine";
import JSZip from "jszip";
import {
  buildCncTextStrokes,
  buildCncVectorPresetStrokes,
} from "../export/cncVectorFont";

export type GcodePassType = "rough" | "semi" | "finish" | "cutout" | "hole" | "carve";
export type GcodeMoveKind = "rapid" | "plunge" | "cut";
export type GcodeSequence = "A" | "B";
export type GcodePostProcessor = "grbl" | "mach3" | "masso" | "linuxcnc" | "marlin";
export type GcodeFinishStrategy = "raster" | "cross" | "contour";
export type GcodeOriginMode = "corner" | "center";
export type GcodeQualityGrade = "fine" | "optimal" | "heavy" | "risk" | "rapid";
export type GcodeOperationKey = "horizontal" | "parallel" | "drill_pocket" | "cutout";

export interface GcodeOpToolConfig {
  toolNumber: number;
  name: string;
  toolType: CncToolType;
  diameterMm: number;
  flutes: number;
  rpm: number;
  feedMmMin: number;
  plungeMmMin: number;
  stepMode: "percent" | "mm";
  stepoverPct: number;
  stepoverMm: number;
  stepdownMm: number;
  allowanceMm: number;
}

export interface GcodePrecisionConfig {
  multiToolMode: boolean;
  toleranceMm: number;
  cuspTargetUm: number;
  finishAllowanceMm: number;
  cvMode: "exact_stop" | "constant_velocity";
  cvToleranceMm: number;
  manualToolChangePause: boolean;
  // Position A / Position B same-place flip registration
  flipInPlace: boolean;
  flipAxis: "x" | "y";
  includeIndexPins: boolean;
  indexPinDiaMm: number;
  indexPinOffsetMm: number;
  parkXMm: number;
  parkYMm: number;
  parkZMm: number;
  bedWidthMm: number;  // 1220 mm (1.22 m)
  bedLengthMm: number; // 2440 mm (2.44 m)
  optimizeRapids: boolean;
  ops: Record<GcodeOperationKey, GcodeOpToolConfig>;
}

export const DEFAULT_GCODE_PRECISION_CONFIG: GcodePrecisionConfig = {
  multiToolMode: true,
  toleranceMm: 0.025,
  cuspTargetUm: 12,
  finishAllowanceMm: 0.15,
  cvMode: "constant_velocity",
  cvToleranceMm: 0.05,
  manualToolChangePause: true,
  flipInPlace: true,
  flipAxis: "x",
  includeIndexPins: true,
  indexPinDiaMm: 6.0,
  indexPinOffsetMm: 18,
  parkXMm: 0,
  parkYMm: 0,
  parkZMm: 35,
  bedWidthMm: 1220,
  bedLengthMm: 2440,
  optimizeRapids: true,
  ops: {
    horizontal: {
      toolNumber: 1,
      name: "T1 Roughing Endmill 6.35mm",
      toolType: "upcut_spiral",
      diameterMm: 6.35,
      flutes: 2,
      rpm: 15000,
      feedMmMin: 2600,
      plungeMmMin: 900,
      stepMode: "percent",
      stepoverPct: 40,
      stepoverMm: 2.54,
      stepdownMm: 2.4,
      allowanceMm: 0.8,
    },
    parallel: {
      toolNumber: 2,
      name: "T2 Ball Nose Finisher 3.175mm",
      toolType: "ball_nose",
      diameterMm: 3.175,
      flutes: 2,
      rpm: 18000,
      feedMmMin: 2100,
      plungeMmMin: 750,
      stepMode: "percent",
      stepoverPct: 8,
      stepoverMm: 0.25,
      stepdownMm: 0.8,
      allowanceMm: 0.0,
    },
    drill_pocket: {
      toolNumber: 3,
      name: "T3 Downcut / Drill 3.175mm",
      toolType: "downcut_spiral",
      diameterMm: 3.175,
      flutes: 2,
      rpm: 16000,
      feedMmMin: 1200,
      plungeMmMin: 480,
      stepMode: "mm",
      stepoverPct: 25,
      stepoverMm: 0.79,
      stepdownMm: 1.5,
      allowanceMm: 0.05,
    },
    cutout: {
      toolNumber: 4,
      name: "T4 Compression Cutout 6.35mm",
      toolType: "compression",
      diameterMm: 6.35,
      flutes: 2,
      rpm: 16500,
      feedMmMin: 1850,
      plungeMmMin: 650,
      stepMode: "mm",
      stepoverPct: 50,
      stepoverMm: 3.18,
      stepdownMm: 3.0,
      allowanceMm: 0.0,
    },
  },
};

export interface GcodeClearanceWarningEvent {
  kind: "clamp" | "screw" | "bowl_screw" | "floor" | "rapid_strike" | "gouge";
  severity: "error" | "warning";
  moveIndex: number;
  lineNo: number;
  cncZ: number;
  message: string;
}

export interface GcodeClearanceBoxSpec {
  id: number;
  label: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface GcodeClearanceWarningContext {
  clampHits: number;
  screwHits: number;
  bowlScrewHits: number;
  minScrewClearanceMm: number | null;
  collidingClampIds: number[];
  collidingScrewIds: number[];
  screwZoneBoxes?: GcodeClearanceBoxSpec[];
  events?: GcodeClearanceWarningEvent[];
}

export interface GcodeGeneratorOptions {
  postProcessor: GcodePostProcessor;
  finishStrategy: GcodeFinishStrategy;
  originMode: GcodeOriginMode;
  originCode?: WorkOffsetOrigin;
  clampStyle?: TableClampStyle;
  clampConfig?: CustomStockItem["clampConfig"];
  stockLabel?: string;
  stickoutMm?: number;
  dustCollector: boolean;
  safeClearanceMm: number;
  includeHangingHole?: boolean;
  includePatternCarve?: boolean;
  includeTextEngrave?: boolean;
  engraveDepthMm?: number;
  engraveFeedMmMin?: number;
  precision?: GcodePrecisionConfig;
}

export const DEFAULT_GCODE_GENERATOR_OPTIONS: GcodeGeneratorOptions = {
  postProcessor: "grbl",
  finishStrategy: "raster",
  originMode: "corner",
  originCode: "G54",
  clampStyle: "corner_l",
  dustCollector: true,
  safeClearanceMm: 6,
  includeHangingHole: true,
  includePatternCarve: true,
  includeTextEngrave: true,
  engraveDepthMm: 0.9,
  engraveFeedMmMin: 680,
};

export interface GcodePassVisibility {
  rough: boolean;
  semi: boolean;
  finish: boolean;
  cutout: boolean;
  hole: boolean;
  carve: boolean;
  rapids: boolean;
  spindle: boolean;
  clamps: boolean;
  flipJig?: boolean;
  zDrop: boolean;
}

export const DEFAULT_GCODE_PASS_VISIBILITY: GcodePassVisibility = {
  rough: true,
  semi: true,
  finish: true,
  cutout: true,
  hole: true,
  carve: true,
  rapids: true,
  spindle: true,
  clamps: true,
  flipJig: true,
  zDrop: true,
};

export interface GcodeLayerBand {
  index: number;
  pass: GcodePassType;
  label: string;
  zMm: number;
  worldY: number;
  startIndex: number;
  endIndex: number; // inclusive
  moveCount: number;
  cutDistMm: number;
}

export interface GcodeMove {
  index: number;
  lineNo: number;
  pass: GcodePassType;
  kind: GcodeMoveKind;
  layerIndex: number;
  // Three.js world-space endpoints (spoon centered at midX, Y-up)
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  // Controller CNC coordinates in mm (G54)
  cncX: number;
  cncY: number;
  cncZ: number;
  feedMmMin: number;
  distanceMm: number;
  cumDistMm: number;
  cumTimeSec: number;
  // Per-move machining quality metrics
  chiploadMm: number;
  scallopUm: number;
  qualityGrade: GcodeQualityGrade;
  gcodeText: string;
  extraLinesBefore?: string[];
}

export interface GcodePassSpan {
  pass: GcodePassType;
  label: string;
  startIndex: number;
  endIndex: number; // inclusive
  moveCount: number;
  cutDistMm: number;
  estMin: number;
}

export interface GcodeProgram {
  sequence: GcodeSequence;
  postProcessor: GcodePostProcessor;
  finishStrategy: GcodeFinishStrategy;
  originMode: GcodeOriginMode;
  originCode?: WorkOffsetOrigin;
  clampStyle?: TableClampStyle;
  dustCollector: boolean;
  moves: GcodeMove[];
  passSpans: GcodePassSpan[];
  layers: GcodeLayerBand[];
  headerLines: string[];
  footerLines: string[];
  totalLines: number;
  rapidCount: number;
  plungeCount: number;
  cutCount: number;
  totalDistMm: number;
  cutDistMm: number;
  rapidPct: number;
  estMinutes: number;
  zMinMm: number;
  zMaxMm: number;
  minFeedMmMin: number;
  maxFeedMmMin: number;
  avgScallopUm: number;
  warnings: string[];
  stockTopY: number;
  stockBottomY: number;
  stockBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    topY: number;
    bottomY: number;
  };
  originWorld: { x: number; y: number; z: number };
  safeZMm: number;
  rpm: number;
  toolDiaMm: number;
  stickoutMm?: number;
  woodName: string;
  tabs: GcodeProfilingTab[];
  indexPins?: {
    leftX: number;
    rightX: number;
    diaMm: number;
    offsetMm: number;
    flipAxis: "x" | "y";
    flipInPlace: boolean;
    includePins: boolean;
  };
  clearanceAudit?: GcodeClearanceWarningContext;
  gcodeText: string;
}

export interface GcodeProfilingTab {
  index: number;
  x: number;
  y: number;
  z: number;
  widthMm: number;
  heightMm: number;
  style: CncTabStyle;
  angleRad: number;
}

const RAPID_SPEED_MM_MIN = 3500;

function fmt(n: number): string {
  return n.toFixed(2);
}

/**
 * Generates a realistic, controller-clean GRBL / LinuxCNC metric 3-axis G-code program
 * and synchronized 3D move array directly over the sculpted spoon geometry for
 * Sequence A (top concave bowl) or Sequence B (flipped underside spine relief).
 */
export function buildGcodeToolpathProgram(
  params: DesignParameters,
  topGeometry: GeometryPath | undefined,
  cncInput: CncCalculatorInput,
  cncResult: CncCalculationResult,
  sequence: GcodeSequence,
  midX: number,
  options?: Partial<GcodeGeneratorOptions>
): GcodeProgram {
  const opts: GcodeGeneratorOptions = {
    ...DEFAULT_GCODE_GENERATOR_OPTIONS,
    ...options,
  };
  const isSeqB = sequence === "B";
  const surfSide: "upper" | "lower" = isSeqB ? "lower" : "upper";
  const wood = getWoodStructuralRecord(cncInput.woodId);

  const prec = opts.precision;
  const useMultiTool = Boolean(prec?.multiToolMode);
  const opH = prec?.ops.horizontal;
  const opP = prec?.ops.parallel;
  const opD = prec?.ops.drill_pocket;
  const opC = prec?.ops.cutout;
  const tolMm = Math.max(0.005, Math.min(0.25, prec?.toleranceMm ?? 0.025));

  const effectiveStepoverMm = (op: GcodeOpToolConfig | undefined, fallbackDia: number, fallbackPct: number) => {
    if (!op) return (fallbackDia * fallbackPct) / 100;
    return op.stepMode === "mm"
      ? Math.max(0.08, Math.min(op.diameterMm * 0.85, op.stepoverMm))
      : Math.max(0.08, (op.diameterMm * Math.max(2, Math.min(85, op.stepoverPct))) / 100);
  };

  const roughDia = useMultiTool && opH ? opH.diameterMm : cncInput.toolDiameterMm;
  const finishDia = useMultiTool && opP ? opP.diameterMm : cncInput.toolDiameterMm;
  const holeDia = useMultiTool && opD ? opD.diameterMm : cncInput.toolDiameterMm;
  const cutoutDia = useMultiTool && opC ? opC.diameterMm : cncInput.toolDiameterMm;

  const L = Math.max(80, params.overallLength || 220);
  let spoonMinX = 0;
  let spoonMaxX = L;
  let halfWMax = Math.max(16, (params.bowlWidth || 46) * 0.5);
  if (topGeometry?.points?.length) {
    let gMinX = Infinity;
    let gMaxX = -Infinity;
    let gMaxAbsY = 0;
    for (const p of topGeometry.points) {
      if (p.x < gMinX) gMinX = p.x;
      if (p.x > gMaxX) gMaxX = p.x;
      const ay = Math.abs(p.y);
      if (ay > gMaxAbsY) gMaxAbsY = ay;
    }
    if (Number.isFinite(gMinX) && Number.isFinite(gMaxX) && gMaxX - gMinX > 20) {
      spoonMinX = Math.min(spoonMinX, gMinX);
      spoonMaxX = Math.max(spoonMaxX, gMaxX);
    }
    if (gMaxAbsY > 4) {
      halfWMax = Math.max(halfWMax, gMaxAbsY);
    }
  }
  const blockH = Math.max(22, params.surfacePattern?.cncBlockThicknessMm || 32);

  // Sample spoon surface Y and actual half-width bounds to size the stock block cleanly
  let maxSurfY = -Infinity;
  let minSurfY = Infinity;
  const probeN = 28;
  for (let i = 0; i <= probeN; i++) {
    const x = spoonMinX + (i / probeN) * (spoonMaxX - spoonMinX);
    const sTop = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, "upper");
    const sBot = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, "lower");
    if (sTop.y > maxSurfY) maxSurfY = sTop.y;
    if (sBot.y < minSurfY) minSurfY = sBot.y;
    if (sTop.halfW > halfWMax) halfWMax = sTop.halfW;
    const rim = evaluateSpoonSurfaceHeight(x, sTop.halfW * 0.92, params, topGeometry, "upper");
    if (rim.y > maxSurfY) maxSurfY = rim.y;
  }
  if (!Number.isFinite(maxSurfY)) maxSurfY = 12;
  if (!Number.isFinite(minSurfY)) minSurfY = -14;

  const pinPadX =
    prec?.flipInPlace && prec.includeIndexPins
      ? Math.max(8, prec.indexPinOffsetMm || 18) + (prec.indexPinDiaMm || 6) * 0.5 + 4
      : 0;
  const cutoutMargin = Math.max(1.2, cutoutDia * 0.55) + 3;
  const padX = Math.max(12, pinPadX, cutoutMargin + 4);
  const padZ = Math.max(10, cutoutMargin + 4);

  const stockTopY = maxSurfY + 4;
  const stockBottomY = Math.min(minSurfY - 4, stockTopY - blockH);
  const stockBounds = {
    minX: spoonMinX - midX - padX,
    maxX: spoonMaxX - midX + padX,
    minZ: -(halfWMax + padZ),
    maxZ: halfWMax + padZ,
    topY: stockTopY,
    bottomY: stockBottomY,
  };
  const safeClearanceMm = Math.max(4, Math.min(20, opts.safeClearanceMm || 6));
  const safeYWorld = isSeqB ? stockBottomY - safeClearanceMm : stockTopY + safeClearanceMm;
  const safeZMm = safeClearanceMm;

  // Helper converting world-space point (wx, wy, wz) into controller CNC mm (G54)
  const isCenterOrigin = opts.originMode === "center";
  const toCnc = (wx: number, wy: number, wz: number) => {
    const cncX = isCenterOrigin ? wx : wx - stockBounds.minX;
    const cncY = -wz;
    const cncZ = isSeqB ? stockBottomY - wy : wy - stockTopY;
    return { cncX, cncY, cncZ };
  };

  const clampToStockXZ = (wx: number, wz: number, margin = 1.5) => {
    const minX = stockBounds.minX + margin;
    const maxX = stockBounds.maxX - margin;
    const minZ = stockBounds.minZ + margin;
    const maxZ = stockBounds.maxZ - margin;
    return {
      wx: Math.max(minX, Math.min(maxX, wx)),
      wz: Math.max(minZ, Math.min(maxZ, wz)),
      clamped: wx < minX || wx > maxX || wz < minZ || wz > maxZ,
    };
  };
  const isInsideStockXZ = (wx: number, wz: number, margin = 1.5) =>
    wx >= stockBounds.minX + margin &&
    wx <= stockBounds.maxX - margin &&
    wz >= stockBounds.minZ + margin &&
    wz <= stockBounds.maxZ - margin;

  const roughFeed = Math.max(220, Math.round(useMultiTool && opH ? opH.feedMmMin : cncInput.feedMmMin * 0.92));
  const plungeFeed = Math.max(120, Math.round(useMultiTool && opH ? opH.plungeMmMin : cncInput.feedMmMin * 0.38));
  const semiFeed = Math.max(220, Math.round(useMultiTool && opP ? opP.feedMmMin * 0.92 : cncInput.feedMmMin * 0.95));
  const finishFeed = Math.max(180, Math.round(useMultiTool && opP ? opP.feedMmMin : cncInput.feedMmMin));
  const finishPlunge = Math.max(120, Math.round(useMultiTool && opP ? opP.plungeMmMin : plungeFeed));
  const holeFeedEff = Math.max(160, Math.round(useMultiTool && opD ? opD.feedMmMin : cncInput.feedMmMin * 0.56));
  const holePlungeEff = Math.max(100, Math.round(useMultiTool && opD ? opD.plungeMmMin : plungeFeed));
  const cutoutFeed = Math.max(200, Math.round(useMultiTool && opC ? opC.feedMmMin : cncInput.feedMmMin * 0.72));
  const cutoutPlunge = Math.max(120, Math.round(useMultiTool && opC ? opC.plungeMmMin : plungeFeed));
  const flutes = Math.max(1, cncInput.flutes || 2);
  const rpm = Math.max(1000, (useMultiTool && opP ? opP.rpm : cncInput.rpm) || 16000);
  const finishStepMm = effectiveStepoverMm(useMultiTool ? opP : undefined, finishDia, cncInput.stepoverPct);
  const computedScallopUm =
    finishDia > 0
      ? Math.round((Math.pow(finishStepMm, 2) / (8 * (finishDia * 0.5))) * 1000)
      : Math.max(2, cncResult.scallopHeightUm || 18);
  const baseScallopUm = Math.max(1, Math.min(250, computedScallopUm || cncResult.scallopHeightUm || 18));

  const originCode: WorkOffsetOrigin = opts.originCode ?? "G54";
  const clampStyle: TableClampStyle = opts.clampStyle ?? "corner_l";
  const originNote = isCenterOrigin
    ? `${originCode} Zero: X0 Y0 Part Center, Z0 Stock Top`
    : `${originCode} Zero: X0 Left Stock Edge, Y0 Centerline, Z0 Stock Top`;

  const bedLabel = prec ? `${prec.bedWidthMm}x${prec.bedLengthMm}mm` : "1220x2440mm";
  const commonComments = [
    `( SpoonGym - Generative spoon generator 3-Axis CNC )`,
    `( Post: ${opts.postProcessor.toUpperCase()} | Bed: ${bedLabel} | Mode: ${useMultiTool ? "MULTI-TOOL T1-T4" : "SINGLE-TOOL"} | Tol: ${tolMm.toFixed(3)}mm )`,
    `( POSITION ${sequence}: ${isSeqB ? "FLIPPED SIDE B (Back Spine)" : "PRIMARY SIDE A (Top Bowl)"} | Same-Place Flip: ${
      prec?.flipInPlace ? `ON (Axis ${prec.flipAxis.toUpperCase()}, Pins Ø${prec.indexPinDiaMm}mm)` : "OFF"
    } )`,
    ...(prec?.flipInPlace
      ? [
          isSeqB
            ? `( FLIP HINT B: Leave rear fence & fixed clamps locked. Flip 180 deg on ${prec.flipAxis.toUpperCase()}-axis onto same pins, keep ${originCode} zero! )`
            : `( FLIP HINT A: Drill centerline pins first, mill Side A leaving tabs intact. Do NOT move fixed clamps when flipping to B. )`,
        ]
      : []),
    `( Stock: ${opts.stockLabel ?? "Primary Billet"} | Clamp: ${clampStyle.toUpperCase()} | Material: ${wood.name} )`,
    `( Finish Step: ${finishStepMm.toFixed(2)}mm | Target Scallop: ${baseScallopUm}um | Target Chipload: ${cncResult.effectiveChiploadMm.toFixed(4)}mm )`,
    ...(useMultiTool && opH && opP && opD && opC
      ? [
          `( T${opH.toolNumber} Horizontal: ${opH.diameterMm.toFixed(2)}mm ${opH.toolType} ${opH.rpm}RPM F${opH.feedMmMin} )`,
          `( T${opP.toolNumber} Parallel:   ${opP.diameterMm.toFixed(2)}mm ${opP.toolType} ${opP.rpm}RPM F${opP.feedMmMin} )`,
          `( T${opD.toolNumber} Drill/Pkt:  ${opD.diameterMm.toFixed(2)}mm ${opD.toolType} ${opD.rpm}RPM F${opD.feedMmMin} )`,
          `( T${opC.toolNumber} Cutout:     ${opC.diameterMm.toFixed(2)}mm ${opC.toolType} ${opC.rpm}RPM F${opC.feedMmMin} )`,
        ]
      : [`( T1 Single Bit: ${cncInput.toolDiameterMm.toFixed(2)}mm ${flutes}F ${rpm}RPM )`]),
    `( ${originNote} )`,
  ];

  const firstToolNum = useMultiTool && opH ? opH.toolNumber : 1;
  const firstRpm = useMultiTool && opH ? opH.rpm : rpm;
  const pathBlendLine =
    prec?.cvMode === "exact_stop"
      ? `G61 (Exact Stop Mode - Sharp Corners)`
      : `G64 P${(prec?.cvToleranceMm ?? 0.05).toFixed(3)} (Constant Velocity Blending)`;

  let headerLines: string[];
  let footerLines: string[];

  if (opts.postProcessor === "mach3") {
    headerLines = [
      `%`,
      `O0100`,
      ...commonComments,
      `G21 G40 G49 G80 G90 G17 ${originCode}`,
      pathBlendLine,
      `T${firstToolNum} M6`,
      `G43 H${firstToolNum} Z${fmt(safeZMm)}`,
      `S${Math.round(firstRpm)} M3`,
      ...(opts.dustCollector ? [`M8 (Dust collector / air blast ON)`] : []),
      `G4 P2.0`,
    ];
    footerLines = [
      `G0 Z${fmt(Math.max(safeZMm + 4, prec?.parkZMm ?? 35))}`,
      ...(opts.dustCollector ? [`M9 (Dust collector OFF)`] : []),
      `M5`,
      `G0 X${fmt(prec?.parkXMm ?? 0)} Y${fmt(prec?.parkYMm ?? 0)}`,
      `M30`,
      `%`,
    ];
  } else if (opts.postProcessor === "masso") {
    headerLines = [
      ...commonComments,
      `G21`,
      `G90`,
      `${originCode}`,
      `T1 M6`,
      `M3 S${Math.round(rpm)}`,
      ...(opts.dustCollector ? [`M8 ; Dust hood / mist ON`] : []),
      `G0 Z${fmt(safeZMm)}`,
    ];
    footerLines = [
      `G0 Z${fmt(safeZMm + 6)}`,
      ...(opts.dustCollector ? [`M9 ; Dust hood OFF`] : []),
      `M5`,
      `G0 X0.00 Y0.00`,
      `M30`,
    ];
  } else if (opts.postProcessor === "linuxcnc") {
    headerLines = [
      `%`,
      ...commonComments,
      `G21 G40 G49 G80 G90 G17 ${originCode}`,
      `G64 P0.05 ; Path blending tolerance`,
      `T1 M6`,
      `S${Math.round(rpm)} M3`,
      ...(opts.dustCollector ? [`M8 ; Dust collector ON`] : []),
      `G0 Z${fmt(safeZMm)}`,
    ];
    footerLines = [
      `G0 Z${fmt(safeZMm + 5)}`,
      ...(opts.dustCollector ? [`M9 ; Dust collector OFF`] : []),
      `M5 ; Spindle stop`,
      `G0 X0.00 Y0.00`,
      `M2`,
      `%`,
    ];
  } else if (opts.postProcessor === "marlin") {
    headerLines = [
      ...commonComments.map((l) => `; ${l.replace(/^\(\s*|\s*\)$/g, "")}`),
      `G21 ; Metric mm`,
      `G90 ; Absolute positioning`,
      `${originCode} ; Work offset`,
      `G0 Z${fmt(safeZMm)} F3000`,
      `M3 S${Math.round(rpm)} ; Spindle ON`,
      ...(opts.dustCollector ? [`M8 ; Dust collector ON`] : []),
    ];
    footerLines = [
      `G0 Z${fmt(safeZMm + 5)} F3000`,
      ...(opts.dustCollector ? [`M9 ; Dust collector OFF`] : []),
      `M5 ; Spindle OFF`,
      `G0 X0.00 Y0.00 F3000`,
      `M18 ; Disable steppers`,
    ];
  } else {
    headerLines = [
      ...commonComments,
      `G21 ; Metric mm`,
      `G90 ; Absolute coordinates`,
      `G17 ; XY plane`,
      `${originCode} ; Active stock work offset`,
      `G0 Z${fmt(safeZMm)}`,
      `M3 S${Math.round(rpm)} ; Spindle CW`,
      ...(opts.dustCollector ? [`M8 ; Dust collector / air blast ON`] : []),
      `G4 P2.0 ; Dwell for spindle ramp`,
    ];
    footerLines = [
      `G0 Z${fmt(safeZMm + 4)}`,
      ...(opts.dustCollector ? [`M9 ; Dust collector OFF`] : []),
      `M5 ; Spindle stop`,
      `G0 X0.00 Y0.00`,
      `M30 ; Program end`,
    ];
  }

  const moves: GcodeMove[] = [];
  let lineNo = headerLines.length + 1;
  let curX = isCenterOrigin ? 0 : stockBounds.minX;
  let curY = safeYWorld;
  let curZ = 0;
  let cumDistMm = 0;
  let cumTimeSec = 0;
  let rapidCount = 0;
  let plungeCount = 0;
  let cutCount = 0;
  let zMinMm = 0;
  let zMaxMm = safeZMm;
  let minFeedMmMin = Infinity;
  let maxFeedMmMin = 0;
  let scallopSum = 0;
  let scallopSamples = 0;

  const evalQuality = (
    pass: GcodePassType,
    kind: GcodeMoveKind,
    feed: number
  ): { chiploadMm: number; scallopUm: number; grade: GcodeQualityGrade } => {
    if (kind === "rapid") {
      return { chiploadMm: 0, scallopUm: 0, grade: "rapid" };
    }
    const chipload = feed / (rpm * flutes);
    const minChip = wood.targetChiploadMm.min;
    const maxChip = wood.targetChiploadMm.max;

    let scallop = 0;
    if (pass === "rough") scallop = baseScallopUm * 4.5;
    else if (pass === "semi") scallop = baseScallopUm * 2.1;
    else if (pass === "finish") {
      scallop =
        opts.finishStrategy === "contour"
          ? baseScallopUm * 0.85
          : opts.finishStrategy === "cross"
          ? baseScallopUm * 0.92
          : baseScallopUm;
    } else if (pass === "hole" || pass === "carve") {
      scallop = baseScallopUm * 0.72;
    } else {
      scallop = baseScallopUm * 1.4;
    }

    let grade: GcodeQualityGrade = "optimal";
    if (kind === "plunge") {
      grade = feed > cncInput.feedMmMin * 0.55 ? "risk" : "heavy";
    } else if (pass === "carve" || pass === "hole") {
      grade = "fine";
    } else if (chipload < minChip * 0.72) {
      grade = "risk"; // burn/rub risk
    } else if (chipload > maxChip * 1.2) {
      grade = "risk"; // tear-out/deflection risk
    } else if (pass === "finish" && scallop <= 45) {
      grade = "fine";
    } else if (pass === "rough") {
      grade = "heavy";
    }
    return {
      chiploadMm: Number(chipload.toFixed(4)),
      scallopUm: Math.round(scallop),
      grade,
    };
  };

  const layers: GcodeLayerBand[] = [];
  let currentLayerIndex = 0;

  const pushMove = (
    pass: GcodePassType,
    kind: GcodeMoveKind,
    wx: number,
    wy: number,
    wz: number,
    feedMmMin: number,
    comment?: string,
    extraLinesBefore?: string[]
  ) => {
    const dx = wx - curX;
    const dy = wy - curY;
    const dz = wz - curZ;
    const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (dist < 0.005) return;

    const { cncX, cncY, cncZ } = toCnc(wx, wy, wz);
    if (cncZ < zMinMm) zMinMm = cncZ;
    if (cncZ > zMaxMm) zMaxMm = cncZ;

    const effSpeed = kind === "rapid" ? RAPID_SPEED_MM_MIN : Math.max(80, feedMmMin);
    if (kind !== "rapid") {
      if (effSpeed < minFeedMmMin) minFeedMmMin = effSpeed;
      if (effSpeed > maxFeedMmMin) maxFeedMmMin = effSpeed;
    }
    const dtSec = (dist / effSpeed) * 60;
    cumDistMm += dist;
    cumTimeSec += dtSec;

    if (kind === "rapid") rapidCount++;
    else if (kind === "plunge") plungeCount++;
    else cutCount++;

    const { chiploadMm, scallopUm, grade } = evalQuality(pass, kind, effSpeed);
    if (pass === "finish" && kind === "cut") {
      scallopSum += scallopUm;
      scallopSamples++;
    }

    const cmd = kind === "rapid" ? "G0" : "G1";
    const feedStr = kind === "rapid" ? "" : ` F${Math.round(effSpeed)}`;
    const prefix = opts.postProcessor === "mach3" ? `N${lineNo * 10} ` : "";
    const cmt = comment ? ` (${comment})` : "";
    const gcodeText =
      opts.postProcessor === "mach3" || opts.postProcessor === "linuxcnc"
        ? `${prefix}${cmd} X${fmt(cncX)} Y${fmt(cncY)} Z${fmt(cncZ)}${feedStr}${cmt}`
        : `${cmd} X${fmt(cncX)} Y${fmt(cncY)} Z${fmt(cncZ)}${feedStr}${comment ? ` ; ${comment}` : ""}`;

    moves.push({
      index: moves.length,
      lineNo,
      pass,
      kind,
      layerIndex: currentLayerIndex,
      x0: curX,
      y0: curY,
      z0: curZ,
      x1: wx,
      y1: wy,
      z1: wz,
      cncX,
      cncY,
      cncZ,
      feedMmMin: effSpeed,
      distanceMm: dist,
      cumDistMm,
      cumTimeSec,
      chiploadMm,
      scallopUm,
      qualityGrade: grade,
      gcodeText,
      ...(extraLinesBefore?.length ? { extraLinesBefore } : {}),
    });

    lineNo++;
    curX = wx;
    curY = wy;
    curZ = wz;
  };

  const passSpans: GcodePassSpan[] = [];
  const beginPass = () => ({
    startIndex: moves.length,
    startDist: cumDistMm,
    startTime: cumTimeSec,
  });
  const endPass = (
    pass: GcodePassType,
    label: string,
    mark: { startIndex: number; startDist: number; startTime: number }
  ) => {
    const endIndex = moves.length - 1;
    if (endIndex < mark.startIndex) return;
    passSpans.push({
      pass,
      label,
      startIndex: mark.startIndex,
      endIndex,
      moveCount: endIndex - mark.startIndex + 1,
      cutDistMm: Number((cumDistMm - mark.startDist).toFixed(1)),
      estMin: Number(((cumTimeSec - mark.startTime) / 60).toFixed(2)),
    });
  };

  const beginLayer = () => {
    currentLayerIndex = layers.length;
    return { startIndex: moves.length, startDist: cumDistMm };
  };
  const endLayer = (
    pass: GcodePassType,
    label: string,
    mark: { startIndex: number; startDist: number },
    fallbackWorldY: number
  ) => {
    const endIndex = moves.length - 1;
    if (endIndex < mark.startIndex) return;
    let sumY = 0;
    let sumZ = 0;
    let count = 0;
    for (let i = mark.startIndex; i <= endIndex; i++) {
      const m = moves[i];
      if (m.kind !== "rapid") {
        sumY += m.y1;
        sumZ += m.cncZ;
        count++;
      }
    }
    const worldY = count > 0 ? sumY / count : fallbackWorldY;
    const zMm = count > 0 ? sumZ / count : toCnc(0, fallbackWorldY, 0).cncZ;
    layers.push({
      index: layers.length,
      pass,
      label,
      zMm: Number(zMm.toFixed(2)),
      worldY: Number(worldY.toFixed(3)),
      startIndex: mark.startIndex,
      endIndex,
      moveCount: endIndex - mark.startIndex + 1,
      cutDistMm: Number((cumDistMm - mark.startDist).toFixed(1)),
    });
  };

  const signY = isSeqB ? -1 : 1;

  let emittedIndexPins: GcodeProgram["indexPins"] = undefined;
  const pinOffResolved = Math.max(8, prec?.indexPinOffsetMm || 18);
  const pinDiaResolved = Math.max(3, prec?.indexPinDiaMm || 6);
  const pinRResolved = pinDiaResolved * 0.5;
  const leftPinXResolved = Math.max(stockBounds.minX + pinRResolved + 2, spoonMinX - midX - pinOffResolved);
  const rightPinXResolved = Math.min(stockBounds.maxX - pinRResolved - 2, spoonMaxX - midX + pinOffResolved);
  if (prec?.flipInPlace) {
    emittedIndexPins = {
      leftX: leftPinXResolved,
      rightX: rightPinXResolved,
      diaMm: pinDiaResolved,
      offsetMm: pinOffResolved,
      flipAxis: prec.flipAxis,
      flipInPlace: true,
      includePins: Boolean(prec.includeIndexPins),
    };
  }

  const emitToolChangeComment = (
    pass: GcodePassType,
    opCfg: GcodeOpToolConfig | undefined,
    opLabel: string
  ) => {
    if (!useMultiTool || !opCfg) return;
    const parkZWorld = isSeqB ? stockBottomY - (prec?.parkZMm ?? 30) : stockTopY + (prec?.parkZMm ?? 30);
    const parkZMmVal = Math.max(safeZMm + 4, prec?.parkZMm ?? 30);
    const realTcLines: string[] =
      opts.postProcessor === "mach3" || opts.postProcessor === "linuxcnc"
        ? [
            `M5`,
            `G0 Z${fmt(parkZMmVal)}`,
            `( === TOOL CHANGE: T${opCfg.toolNumber} ${opLabel} - ${opCfg.name} === )`,
            `T${opCfg.toolNumber} M6`,
            ...(opts.postProcessor === "mach3" ? [`G43 H${opCfg.toolNumber} Z${fmt(safeZMm)}`] : []),
            `S${Math.round(opCfg.rpm)} M3`,
            ...(opts.dustCollector ? [`M8`] : []),
            ...(prec?.manualToolChangePause
              ? [`( Verify T${opCfg.toolNumber} zero Z on stock top, then press Cycle Start )`, `M0`]
              : [`G4 P2.0`]),
          ]
        : [
            `( TOOL CHANGE: T${opCfg.toolNumber} ${opLabel} - ${opCfg.name} | S${Math.round(opCfg.rpm)} )`,
            ...(prec?.manualToolChangePause ? [`M0`] : []),
          ];
    pushMove(
      pass,
      "rapid",
      curX,
      parkZWorld,
      curZ,
      RAPID_SPEED_MM_MIN,
      `T${opCfg.toolNumber} ${opLabel}`,
      realTcLines
    );
  };

  // --- OPTIONAL PASS 0: A/B CENTERLINE REGISTRATION PIN HOLES (Side A drills through into spoilboard) ---
  if (prec?.flipInPlace && prec.includeIndexPins && !isSeqB) {
    const pMark = beginPass();
    const plMark = beginLayer();
    const pinTargetY = stockBottomY - 6; // drill 6mm into spoilboard so dowel locates Side B cleanly
    const pinFeed = Math.max(140, Math.round(holePlungeEff * 0.85));
    for (const [label, px] of [
      ["Index Pin L (A/B Flip)", leftPinXResolved],
      ["Index Pin R (A/B Flip)", rightPinXResolved],
    ] as Array<[string, number]>) {
      pushMove("hole", "rapid", px, safeYWorld, 0, RAPID_SPEED_MM_MIN, label);
      pushMove("hole", "plunge", px, pinTargetY, 0, pinFeed, `Drill Ø${pinDiaResolved}mm`);
      pushMove("hole", "rapid", px, safeYWorld, 0, RAPID_SPEED_MM_MIN);
    }
    endLayer("hole", `A/B Pins Ø${pinDiaResolved}mm`, plMark, pinTargetY);
    endPass("hole", "0 · A/B Pins", pMark);
  }

  // --- PASS 1: HORIZONTAL ROUGHING Z-LEVEL PERIMETER STEPS ---
  {
    const mark = beginPass();
    const totalDepthMm = isSeqB
      ? Math.max(3, Math.abs(minSurfY - 2.6 - stockBottomY))
      : Math.max(3, stockTopY - (maxSurfY + (useMultiTool && opH ? opH.allowanceMm : 1.8)));
    const targetStepdown = useMultiTool && opH ? Math.max(0.4, opH.stepdownMm) : Math.max(0.8, cncInput.stepdownMm || 2.2);
    const levels = Math.max(2, Math.min(8, Math.ceil(totalDepthMm / targetStepdown)));
    const roughEdgeMargin = Math.max(2.0, roughDia * 0.25);
    const xStart = stockBounds.minX + roughEdgeMargin;
    const xEnd = stockBounds.maxX - roughEdgeMargin;
    const zHalfBase = Math.max(12, stockBounds.maxZ - roughEdgeMargin);
    const roughAllow = useMultiTool && opH ? Math.max(0.2, opH.allowanceMm) : 1.8;

    for (let l = 0; l < levels; l++) {
      const lMark = beginLayer();
      const frac = (l + 1) / levels;
      const targetY = isSeqB
        ? stockBottomY + (minSurfY - 2.6 - stockBottomY) * frac
        : stockTopY - (stockTopY - (maxSurfY + roughAllow)) * frac;
      const shrink = l * Math.max(1.0, effectiveStepoverMm(useMultiTool ? opH : undefined, roughDia, 35) * 0.55);
      const x0 = xStart + shrink;
      const x1 = xEnd - shrink;
      const z0 = -(zHalfBase - shrink * 0.5);
      const z1 = zHalfBase - shrink * 0.5;

      if (l === 0) {
        pushMove("rough", "rapid", x0, safeYWorld, z0, RAPID_SPEED_MM_MIN, `Horizontal Rough T${firstToolNum}`);
      } else {
        pushMove("rough", "rapid", x0, targetY + signY * 2.5, z0, RAPID_SPEED_MM_MIN);
      }
      pushMove("rough", "plunge", x0, targetY, z0, plungeFeed, `Z-level ${l + 1}/${levels}`);
      pushMove("rough", "cut", x1, targetY, z0, roughFeed);
      pushMove("rough", "cut", x1, targetY, z1, roughFeed);
      pushMove("rough", "cut", x0, targetY, z1, roughFeed);
      pushMove("rough", "cut", x0, targetY, z0, roughFeed);
      if (l === levels - 1) {
        pushMove("rough", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Retract");
      }
      endLayer("rough", `Horiz Z-${l + 1}`, lMark, targetY);
    }
    endPass("rough", useMultiTool && opH ? `1 · Horiz (T${opH.toolNumber})` : "1 · Rough", mark);
  }

  // --- PASS 2: SEMI-FINISH WATERLINE SWEEP ---
  {
    const mark = beginPass();
    const semiRows = 6;
    const rowsPerLayer = 2;
    const segs = 22;
    const allowance = 1.9;
    let lMark = beginLayer();
    let semiBand = 1;
    for (let r = 0; r < semiRows; r++) {
      const reverse = r % 2 === 1;
      const lat = -halfWMax * 0.85 + (r / (semiRows - 1)) * halfWMax * 1.7;
      for (let i = 0; i <= segs; i++) {
        const idx = reverse ? segs - i : i;
        const x = (idx / segs) * L;
        const s = evaluateSpoonSurfaceHeight(x, lat, params, topGeometry, surfSide);
        const wx = x - midX;
        const wz = -lat;
        const wy = s.y + signY * allowance;
        if (i === 0 && r === 0) {
          pushMove("semi", "rapid", wx, safeYWorld, wz, RAPID_SPEED_MM_MIN, "Semi start");
          pushMove("semi", "plunge", wx, wy, wz, plungeFeed);
        } else {
          pushMove("semi", "cut", wx, wy, wz, semiFeed);
        }
      }
      if ((r + 1) % rowsPerLayer === 0 || r === semiRows - 1) {
        if (r === semiRows - 1) {
          pushMove("semi", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Retract");
        }
        endLayer("semi", `Semi #${semiBand}`, lMark, isSeqB ? minSurfY : maxSurfY);
        semiBand++;
        if (r < semiRows - 1) lMark = beginLayer();
      }
    }
    endPass("semi", "2 · Semi", mark);
  }

  // --- PASS 3: PARALLEL / FINISH STRATEGY (RASTER / CROSS / CONTOUR) ---
  {
    const mark = beginPass();
    emitToolChangeComment("finish", opP, "Parallel Finish");
    const clearance = Math.max(0.0, prec?.finishAllowanceMm ?? 0.25);
    // Chordal resolution scales cleanly with tolerance control (smaller tolMm -> denser points)
    const tolSegScale = tolMm <= 0.015 ? 1.55 : tolMm <= 0.03 ? 1.25 : tolMm <= 0.06 ? 1.0 : 0.8;
    const finishRowDensity = Math.max(
      10,
      Math.min(48, Math.round((halfWMax * 1.65) / Math.max(0.35, finishStepMm * 3.0)))
    );

    if (opts.finishStrategy === "cross") {
      // Transverse cross-grain zigzag passes across width
      const stations = Math.max(18, Math.min(48, Math.round(finishRowDensity * 1.25)));
      const bandSize = Math.max(4, Math.ceil(stations / 5));
      const latSegs = Math.round(16 * tolSegScale);
      let lMark = beginLayer();
      let band = 1;
      for (let st = 0; st < stations; st++) {
        const x = (st / (stations - 1)) * L;
        const sCenter = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, surfSide);
        const localHalf = Math.max(6, sCenter.halfW * 0.92);
        const reverse = st % 2 === 1;
        for (let j = 0; j <= latSegs; j++) {
          const jIdx = reverse ? latSegs - j : j;
          const lat = -localHalf + (jIdx / latSegs) * localHalf * 2;
          const s = evaluateSpoonSurfaceHeight(x, lat, params, topGeometry, surfSide);
          const wx = x - midX;
          const wz = -lat;
          const wy = s.y + signY * clearance;
          if (st === 0 && j === 0) {
            pushMove("finish", "rapid", wx, safeYWorld, wz, RAPID_SPEED_MM_MIN, `Cross finish (tol ${tolMm}mm)`);
            pushMove("finish", "plunge", wx, wy, wz, finishPlunge);
          } else {
            pushMove("finish", "cut", wx, wy, wz, finishFeed);
          }
        }
        if ((st + 1) % bandSize === 0 || st === stations - 1) {
          if (st === stations - 1) {
            pushMove("finish", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Retract");
          }
          endLayer("finish", `Cross L${band}`, lMark, isSeqB ? minSurfY : maxSurfY);
          band++;
          if (st < stations - 1) lMark = beginLayer();
        }
      }
    } else if (opts.finishStrategy === "contour") {
      // Concentric RhinoCAM-style offset contour rings descending inward — each ring is its own slice!
      const rings = Math.max(6, Math.min(14, Math.round(finishRowDensity * 0.42)));
      const ringSegs = Math.round(48 * tolSegScale);
      for (let ri = 0; ri < rings; ri++) {
        const scale = 0.92 - ri * (0.8 / rings);
        if (scale < 0.12) break;
        const lMark = beginLayer();
        for (let i = 0; i <= ringSegs; i++) {
          const theta = (i / ringSegs) * Math.PI * 2;
          const u = (Math.cos(theta) * 0.5 + 0.5) * scale + 0.5 * (1 - scale);
          const x = u * L;
          const sCenter = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, surfSide);
          const lat = Math.sin(theta) * sCenter.halfW * scale * 0.94;
          const s = evaluateSpoonSurfaceHeight(x, lat, params, topGeometry, surfSide);
          const wx = x - midX;
          const wz = -lat;
          const wy = s.y + signY * clearance;
          if (i === 0 && ri === 0) {
            pushMove("finish", "rapid", wx, safeYWorld, wz, RAPID_SPEED_MM_MIN, `Contour finish (tol ${tolMm}mm)`);
            pushMove("finish", "plunge", wx, wy, wz, finishPlunge);
          } else if (i === 0) {
            pushMove("finish", "cut", wx, wy, wz, finishFeed, `Ring ${ri + 1}`);
          } else {
            pushMove("finish", "cut", wx, wy, wz, finishFeed);
          }
        }
        if (ri === rings - 1 || 0.92 - (ri + 1) * (0.8 / rings) < 0.12) {
          pushMove("finish", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Retract");
        }
        endLayer("finish", `Ring ${ri + 1}`, lMark, isSeqB ? minSurfY : maxSurfY);
      }
    } else {
      // Longitudinal 3D parallel zigzag raster driven by stepover & tolerance
      const finishRows = finishRowDensity;
      const bandSize = Math.max(3, Math.ceil(finishRows / 5));
      const segs = Math.round(30 * tolSegScale);
      let lMark = beginLayer();
      let band = 1;
      for (let r = 0; r < finishRows; r++) {
        const reverse = r % 2 === 1;
        const lat = -halfWMax * 0.78 + (r / (finishRows - 1)) * halfWMax * 1.56;
        for (let i = 0; i <= segs; i++) {
          const idx = reverse ? segs - i : i;
          const x = (idx / segs) * L;
          const s = evaluateSpoonSurfaceHeight(x, lat, params, topGeometry, surfSide);
          const wx = x - midX;
          const wz = -lat;
          const wy = s.y + signY * clearance;
          if (i === 0 && r === 0) {
            pushMove("finish", "rapid", wx, safeYWorld, wz, RAPID_SPEED_MM_MIN, `Parallel finish (step ${finishStepMm.toFixed(2)}mm)`);
            pushMove("finish", "plunge", wx, wy, wz, finishPlunge);
          } else {
            pushMove("finish", "cut", wx, wy, wz, finishFeed);
          }
        }
        if ((r + 1) % bandSize === 0 || r === finishRows - 1) {
          if (r === finishRows - 1) {
            pushMove("finish", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Retract");
          }
          endLayer("finish", `Parallel L${band}`, lMark, isSeqB ? minSurfY : maxSurfY);
          band++;
          if (r < finishRows - 1) lMark = beginLayer();
        }
      }
    }
    endPass("finish", useMultiTool && opP ? `3 · Parallel (T${opP.toolNumber})` : `3 · Finish (${opts.finishStrategy})`, mark);
  }

  // --- PASS 4: PERIMETER CUTOUT WITH CONFIGURABLE HOLDING TABS ---
  const tabs: GcodeProfilingTab[] = [];
  {
    const mark = beginPass();
    const tabCfg = params.cncTabs ?? {
      enabled: true,
      count: 4,
      widthMm: 6.5,
      heightMm: 2.8,
      style: "ramped_3d" as CncTabStyle,
      offsetShiftPct: 0,
    };
    const contourPts: Array<{ wx: number; wz: number; wy: number }> = [];
    const halfSegs = 40;
    const yBase = isSeqB ? stockTopY - 1.5 : stockBottomY + 1.5;
    const cutoutKerfOffset = Math.max(1.2, cutoutDia * 0.52);
    for (let i = 0; i <= halfSegs; i++) {
      const x = (i / halfSegs) * L;
      const s = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, surfSide);
      const lat = s.halfW + cutoutKerfOffset;
      const cl = clampToStockXZ(x - midX, -lat, 1.0);
      contourPts.push({ wx: cl.wx, wz: cl.wz, wy: yBase });
    }
    for (let i = halfSegs; i >= 0; i--) {
      const x = (i / halfSegs) * L;
      const s = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, surfSide);
      const lat = -(s.halfW + cutoutKerfOffset);
      const cl = clampToStockXZ(x - midX, -lat, 1.0);
      contourPts.push({ wx: cl.wx, wz: cl.wz, wy: yBase });
    }
    if (contourPts.length > 0) contourPts.push({ ...contourPts[0] });

    const totalPts = contourPts.length;
    const tabMap = new Map<number, { isPeak: boolean; tabIdx: number }>();

    if (tabCfg.enabled && totalPts > 8) {
      const count = Math.max(2, Math.min(8, Math.round(tabCfg.count)));
      const shiftFrac = ((tabCfg.offsetShiftPct || 0) % 100) / 100;
      const halfSpanPts = Math.max(1, Math.min(4, Math.round(tabCfg.widthMm / 6.5)));

      for (let t = 0; t < count; t++) {
        const frac = (t / count + shiftFrac + 0.08) % 1;
        const centerIdx = Math.max(2, Math.min(totalPts - 3, Math.round(frac * (totalPts - 1))));
        const pt = contourPts[centerIdx];
        const prev = contourPts[Math.max(0, centerIdx - 1)];
        const next = contourPts[Math.min(totalPts - 1, centerIdx + 1)];
        const angleRad = Math.atan2(next.wz - prev.wz, next.wx - prev.wx);
        tabs.push({
          index: t,
          x: pt.wx,
          y: pt.wy + signY * (tabCfg.heightMm * 0.5),
          z: pt.wz,
          widthMm: tabCfg.widthMm,
          heightMm: tabCfg.heightMm,
          style: tabCfg.style,
          angleRad,
        });
        tabMap.set(centerIdx, { isPeak: true, tabIdx: t });
        if (tabCfg.style === "rectangular") {
          for (let k = 1; k <= halfSpanPts; k++) {
            if (centerIdx - k > 1) tabMap.set(centerIdx - k, { isPeak: true, tabIdx: t });
            if (centerIdx + k < totalPts - 2) tabMap.set(centerIdx + k, { isPeak: true, tabIdx: t });
          }
        } else {
          for (let k = 1; k <= halfSpanPts; k++) {
            if (centerIdx - k > 1 && !tabMap.has(centerIdx - k)) {
              tabMap.set(centerIdx - k, { isPeak: false, tabIdx: t });
            }
            if (centerIdx + k < totalPts - 2 && !tabMap.has(centerIdx + k)) {
              tabMap.set(centerIdx + k, { isPeak: false, tabIdx: t });
            }
          }
        }
      }
    }

    const first = contourPts[0];
    if (first) {
      emitToolChangeComment("cutout", opC, "Perimeter Cutout");
      const cMark = beginLayer();
      pushMove("cutout", "rapid", first.wx, safeYWorld, first.wz, RAPID_SPEED_MM_MIN, `Perimeter cutout (Ø${cutoutDia.toFixed(2)}mm)`);
      pushMove("cutout", "plunge", first.wx, first.wy, first.wz, cutoutPlunge);
      for (let i = 1; i < totalPts; i++) {
        const pt = contourPts[i];
        const hit = tabMap.get(i);
        const yLift = hit
          ? hit.isPeak
            ? tabCfg.heightMm
            : tabCfg.heightMm * 0.45
          : 0;
        const yCut = pt.wy + signY * yLift;
        const cmt =
          hit?.isPeak
            ? `${tabCfg.style === "ramped_3d" ? "3D ramp" : "Holding"} tab #${hit.tabIdx + 1}`
            : undefined;
        pushMove("cutout", "cut", pt.wx, yCut, pt.wz, cutoutFeed, cmt);
      }
      pushMove("cutout", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Final retract");
      endLayer("cutout", "Cutout + Tabs", cMark, yBase);
    }
    endPass("cutout", useMultiTool && opC ? `4 · Cutout (T${opC.toolNumber})` : "4 · Cutout", mark);
  }

  // --- PASS 5: MASTER HANGING HOLE POCKETING + CHAMFER/FILLET EDGE BREAK ---
  if (opts.includeHangingHole !== false) {
    const holeSpec = computeHangingHoleSpec(params, topGeometry, midX);
    if (holeSpec.config.enabled) {
      const hMark = beginPass();
      emitToolChangeComment("hole", opD, "Drill / Pocket");
      const hlMark = beginLayer();
      const holePts = generateHangingHoleCncPath(
        holeSpec,
        holeDia,
        stockTopY,
        stockBottomY,
        safeYWorld,
        isSeqB
      );
      for (const p of holePts) {
        pushMove(
          "hole",
          p.kind,
          p.wx,
          p.wy,
          p.wz,
          p.kind === "rapid" ? RAPID_SPEED_MM_MIN : p.kind === "plunge" ? holePlungeEff : holeFeedEff,
          p.comment
        );
      }
      endLayer(
        "hole",
        `Hole · ${holeSpec.config.pocketStyle.replace("_", " ")}`,
        hlMark,
        isSeqB ? holeSpec.yBottom : holeSpec.yTop
      );
      endPass("hole", useMultiTool && opD ? `5 · Drill/Pkt (T${opD.toolNumber})` : `5 · Hole (${holeSpec.config.edgeProfile})`, hMark);
    }
  }

  // --- PASS 6: SURFACE PATTERN CARVING & BEST-PLANE TEXT/VECTOR ENGRAVING ---
  let clippedCarvePts = 0;
  {
    const carveDepth = Math.max(
      0.2,
      Math.min(
        4.0,
        opts.engraveDepthMm ?? params.handleCustomization?.carveDepthMm ?? params.surfacePattern?.carveDepthMm ?? 0.9
      )
    );
    const carveFeed = Math.max(150, Math.min(2600, opts.engraveFeedMmMin ?? 680));
    const shouldCarvePattern = Boolean(
      opts.includePatternCarve !== false && params.surfacePattern?.enabled
    );
    const hCustom = params.handleCustomization;
    const targetEngraveSide: "upper" | "lower" =
      hCustom?.surfaceSide === "lower" ? "lower" : "upper";
    const shouldEngraveText = Boolean(
      opts.includeTextEngrave !== false &&
        hCustom?.enabled &&
        targetEngraveSide === surfSide &&
        ((hCustom.contentType !== "vector" && (hCustom.text || "").trim().length > 0) ||
          (hCustom.vectorPreset && hCustom.vectorPreset !== "none"))
    );

    if (shouldCarvePattern || shouldEngraveText) {
      const cPassMark = beginPass();

      // 6a. Parametric Surface Patterns — polylines3D/backPolylines3D are ALREADY in Three.js world space
      // (x = xSpoon - midX, y = surfaceHeight, z = -lateralY)
      if (shouldCarvePattern && params.surfacePattern) {
        const pLayerMark = beginLayer();
        const patRes = generateSurfacePatterns(params, topGeometry, {
          ...params.surfacePattern,
          showSequenceB: isSeqB ? true : params.surfacePattern.showSequenceB,
        });
        const list = isSeqB ? patRes.backPolylines3D : patRes.polylines3D;
        let patPathsEmitted = 0;
        for (const poly of list) {
          if (poly.points.length < 2) continue;
          if (patPathsEmitted >= 90) break; // Keep NC programs crisp & responsive

          const stride = poly.points.length > 48 ? 2 : 1;
          const sampledPts: Array<{ wx: number; wz: number; wyCut: number; wySafe: number }> = [];
          const collectPt = (pt: { x: number; y: number; z: number }) => {
            if (!isInsideStockXZ(pt.x, pt.z, 1.5)) {
              clippedCarvePts++;
              return null;
            }
            const xSpoon = pt.x + midX;
            const lat = -pt.z;
            const sp = evaluateSpoonSurfaceHeight(xSpoon, lat, params, topGeometry, surfSide);
            if (Math.abs(lat) > Math.max(1.5, sp.halfW - 0.6)) {
              clippedCarvePts++;
              return null;
            }
            return {
              wx: pt.x,
              wz: pt.z,
              wyCut: sp.y - signY * carveDepth,
              wySafe: sp.y + signY * safeClearanceMm * 0.65,
            };
          };

          let inStroke = false;
          let lastEmitted: { wx: number; wz: number; wyCut: number; wySafe: number } | null = null;
          const flushEnd = () => {
            if (inStroke && lastEmitted) {
              pushMove("carve", "rapid", lastEmitted.wx, lastEmitted.wySafe, lastEmitted.wz, RAPID_SPEED_MM_MIN);
            }
            inStroke = false;
            lastEmitted = null;
          };

          for (let i = 0; i < poly.points.length; i += stride) {
            const p = collectPt(poly.points[i]);
            if (!p) {
              flushEnd();
              continue;
            }
            if (!inStroke) {
              pushMove(
                "carve",
                "rapid",
                p.wx,
                p.wySafe,
                p.wz,
                RAPID_SPEED_MM_MIN,
                patPathsEmitted === 0 && sampledPts.length === 0
                  ? `Pattern ${params.surfacePattern.mode}`
                  : undefined
              );
              pushMove("carve", "plunge", p.wx, p.wyCut, p.wz, Math.max(120, Math.round(plungeFeed * 0.85)));
              inStroke = true;
              sampledPts.push(p);
            } else {
              pushMove("carve", "cut", p.wx, p.wyCut, p.wz, carveFeed);
            }
            lastEmitted = p;
          }
          if (poly.closed && inStroke && sampledPts.length > 0) {
            const firstOk = sampledPts[0];
            if (lastEmitted && Math.hypot(firstOk.wx - lastEmitted.wx, firstOk.wz - lastEmitted.wz) <= 18) {
              pushMove("carve", "cut", firstOk.wx, firstOk.wyCut, firstOk.wz, carveFeed);
              lastEmitted = firstOk;
            }
          }
          flushEnd();
          if (sampledPts.length > 0) {
            patPathsEmitted++;
          }
        }
        endLayer("carve", `Pattern (${patPathsEmitted} paths)`, pLayerMark, isSeqB ? minSurfY : maxSurfY);
      }

      // 6b. Best-Plane Font & Vector Emblem V-Bit Engraving
      if (shouldEngraveText && hCustom) {
        const eLayerMark = beginLayer();
        const targetRegion = hCustom.targetRegion || "handle";
        const plane = findBestCarvingPlane(params, topGeometry, targetRegion, targetEngraveSide);
        const rotRad = ((hCustom.rotationDeg || 0) * Math.PI) / 180;
        const cosR = Math.cos(rotRad);
        const sinR = Math.sin(rotRad);

        const allStrokes: Array<Array<[number, number]>> = [];
        const hasVector =
          (hCustom.contentType === "vector" || hCustom.contentType === "both") &&
          hCustom.vectorPreset &&
          hCustom.vectorPreset !== "none";

        if (hCustom.contentType !== "vector" && (hCustom.text || "").trim().length > 0) {
          const textData = buildCncTextStrokes(
            hCustom.text,
            hCustom.fontSizeMm || 5.0,
            hCustom.letterSpacingMm ?? 0.8,
            hCustom.isUppercase !== false
          );
          const xShift = hasVector ? (hCustom.fontSizeMm || 5.0) * 0.85 : 0;
          for (const poly of textData.strokes) {
            allStrokes.push(poly.map(([sx, sy]) => [sx + xShift, sy]));
          }
        }
        if (hasVector && hCustom.vectorPreset) {
          const vecSize = Math.max(5.5, (hCustom.fontSizeMm || 5.0) * 1.45);
          const vecStrokes = buildCncVectorPresetStrokes(hCustom.vectorPreset, vecSize);
          const xShift = hCustom.contentType === "both" ? -Math.max(7, vecSize * 0.9) : 0;
          for (const poly of vecStrokes) {
            allStrokes.push(poly.map(([vx, vy]) => [vx + xShift, vy]));
          }
        }

        const offX = hCustom.offsetX || 0;
        const offZ = hCustom.offsetY || 0;
        let strokesEmitted = 0;
        for (let si = 0; si < allStrokes.length; si++) {
          const poly = allStrokes[si];
          if (poly.length < 2) continue;
          const mapPt = (lx: number, ly: number) => {
            const rx = lx * cosR - ly * sinR;
            const rz = lx * sinR + ly * cosR;
            const xSpoon = plane.xCenter + offX + rx;
            const lat = offZ + rz;
            const wx = xSpoon - midX;
            const wz = -lat;
            if (!isInsideStockXZ(wx, wz, 1.5)) {
              clippedCarvePts++;
              return null;
            }
            if (xSpoon < spoonMinX + 1.5 || xSpoon > spoonMaxX - 1.5) {
              clippedCarvePts++;
              return null;
            }
            const surf = evaluateSpoonSurfaceHeight(xSpoon, lat, params, topGeometry, surfSide);
            if (Math.abs(lat) > Math.max(1.5, surf.halfW - 0.6)) {
              clippedCarvePts++;
              return null;
            }
            return {
              wx,
              wyCut: surf.y - signY * Math.max(0.25, hCustom.carveDepthMm || carveDepth),
              wySafe: surf.y + signY * safeClearanceMm * 0.55,
              wz,
            };
          };

          let inStroke = false;
          let lastP: { wx: number; wyCut: number; wySafe: number; wz: number } | null = null;
          for (let pi = 0; pi < poly.length; pi++) {
            const p = mapPt(poly[pi][0], poly[pi][1]);
            if (!p) {
              if (inStroke && lastP) {
                pushMove("carve", "rapid", lastP.wx, lastP.wySafe, lastP.wz, RAPID_SPEED_MM_MIN);
              }
              inStroke = false;
              lastP = null;
              continue;
            }
            if (!inStroke) {
              pushMove(
                "carve",
                "rapid",
                p.wx,
                p.wySafe,
                p.wz,
                RAPID_SPEED_MM_MIN,
                strokesEmitted === 0 ? `Engrave "${(hCustom.text || hCustom.vectorPreset || "").slice(0, 18)}"` : undefined
              );
              pushMove("carve", "plunge", p.wx, p.wyCut, p.wz, Math.max(120, Math.round(plungeFeed * 0.75)));
              inStroke = true;
              strokesEmitted++;
            } else {
              pushMove("carve", "cut", p.wx, p.wyCut, p.wz, carveFeed);
            }
            lastP = p;
          }
          if (inStroke && lastP) {
            pushMove("carve", "rapid", lastP.wx, lastP.wySafe, lastP.wz, RAPID_SPEED_MM_MIN);
          }
        }
        endLayer("carve", `Engrave (${strokesEmitted} strokes)`, eLayerMark, plane.ySurface);
      }

      endPass("carve", "6 · Carve / Fonts", cPassMark);
    }
  }

  const cutDistMm = moves.reduce(
    (acc, m) => (m.kind === "cut" || m.kind === "plunge" ? acc + m.distanceMm : acc),
    0
  );
  const rapidDistMm = Math.max(0, cumDistMm - cutDistMm);
  const rapidPct = cumDistMm > 0 ? Number(((rapidDistMm / cumDistMm) * 100).toFixed(1)) : 0;
  const avgScallopUm = scallopSamples > 0 ? Math.round(scallopSum / scallopSamples) : baseScallopUm;

  // Deterministic pre-flight validation warnings + stock containment audit
  const warnings: string[] = [];
  if (tabs.length === 0) {
    warnings.push("No holding tabs active — add tabs before cutout pass.");
  }
  if (safeZMm < 5) {
    warnings.push(`Low safe Z clearance (${safeZMm} mm) — risk of striking clamps.`);
  }
  if (cncResult.qualityStatus === "rubbing") {
    warnings.push(`Low chipload (${cncResult.effectiveChiploadMm.toFixed(3)} mm) — potential burn.`);
  } else if (cncResult.qualityStatus === "overload") {
    warnings.push(`High chipload (${cncResult.effectiveChiploadMm.toFixed(3)} mm) — tear-out risk.`);
  }
  if (rapidPct > 28) {
    warnings.push(`High rapid travel (${rapidPct}%) — consider contour strategy.`);
  }
  if (clippedCarvePts > 0) {
    warnings.push(`Clipped ${clippedCarvePts} pattern/engraving point(s) to stay strictly inside spoon & stock bounds.`);
  }
  let outOfStockCount = 0;
  for (const m of moves) {
    if (m.kind === "rapid") continue;
    if (
      m.x1 < stockBounds.minX - 0.05 ||
      m.x1 > stockBounds.maxX + 0.05 ||
      m.z1 < stockBounds.minZ - 0.05 ||
      m.z1 > stockBounds.maxZ + 0.05
    ) {
      outOfStockCount++;
    }
  }
  if (outOfStockCount > 0) {
    warnings.push(`${outOfStockCount} cutting move(s) approach or exceed stock bounds — increase stock margin.`);
  }
  if (prec) {
    const maxPartX = stockBounds.maxX - stockBounds.minX;
    const maxPartY = stockBounds.maxZ - stockBounds.minZ;
    if (maxPartX > prec.bedLengthMm || maxPartY > prec.bedWidthMm) {
      warnings.push(
        `Part (${Math.round(maxPartX)}×${Math.round(maxPartY)}mm) exceeds Mach3 bed (${prec.bedWidthMm}×${prec.bedLengthMm}mm).`
      );
    }
  }

  // Lightweight built-in corner L-clamp screw keep-out audit so program.gcodeText
  // already carries accurate warning comments whenever clampConfig is provided.
  let builtInClearanceAudit: GcodeClearanceWarningContext | undefined;
  const inlineScrewWarnByMoveIdx = new Map<number, string>();
  if (opts.clampConfig) {
    const sbL = Math.max(80, stockBounds.maxX - stockBounds.minX);
    const sbW = Math.max(36, stockBounds.maxZ - stockBounds.minZ);
    const inset = Math.max(8, Math.min(sbL * 0.25, opts.clampConfig.screwInsetMm || 18));
    const depth = Math.max(8, Math.min(sbW * 0.35, opts.clampConfig.screwDepthMm || 20));
    const zoneW = Math.min(inset + 6, sbL * 0.28);
    const zoneD = Math.min(Math.max(12, depth * 0.72), sbW * 0.34);
    const cornerDefs: Array<[number, number, string]> = [
      [-1, -1, "FL"],
      [1, -1, "FR"],
      [-1, 1, "BL"],
      [1, 1, "BR"],
    ];
    const sBoxes: GcodeClearanceBoxSpec[] = cornerDefs.map(([sx, sz, lbl], id) => {
      const xEdge = sx < 0 ? stockBounds.minX : stockBounds.maxX;
      const zEdge = sz < 0 ? stockBounds.minZ : stockBounds.maxZ;
      const xInner = xEdge - sx * zoneW;
      const zInner = zEdge - sz * zoneD;
      return {
        id,
        label: `${lbl} L-Clamp Screw (${opts.clampConfig!.plywoodThicknessMm}mm Ply)`,
        minX: Math.min(xEdge, xInner),
        maxX: Math.max(xEdge, xInner),
        minY: stockBounds.bottomY,
        maxY: stockBounds.topY + 1.0,
        minZ: Math.min(zEdge, zInner),
        maxZ: Math.max(zEdge, zInner),
      };
    });
    const tR = Math.max(0.5, cncInput.toolDiameterMm * 0.5);
    const hitScrewIds = new Set<number>();
    const screwEvents: GcodeClearanceWarningEvent[] = [];
    let screwHits = 0;
    let lastHitIdx = -20;
    let minClear = Infinity;

    for (const m of moves) {
      const minY = Math.min(m.y0, m.y1);
      if (m.kind === "rapid" && minY > stockBounds.topY + 1.0) continue;
      for (const box of sBoxes) {
        const dx1 = Math.max(box.minX - m.x1, 0, m.x1 - box.maxX);
        const dz1 = Math.max(box.minZ - m.z1, 0, m.z1 - box.maxZ);
        const distXZ = Math.hypot(dx1, dz1) - tR;
        if (m.kind !== "rapid" && distXZ < minClear) minClear = distXZ;
        const xHit = Math.max(m.x0, m.x1) >= box.minX - tR && Math.min(m.x0, m.x1) <= box.maxX + tR;
        const zHit = Math.max(m.z0, m.z1) >= box.minZ - tR && Math.min(m.z0, m.z1) <= box.maxZ + tR;
        const yHit = Math.max(m.y0, m.y1) >= box.minY - tR && minY <= box.maxY + tR;
        if (xHit && zHit && yHit) {
          hitScrewIds.add(box.id);
          if (m.index - lastHitIdx > 4) {
            lastHitIdx = m.index;
            screwHits++;
            const msg = `${m.kind === "rapid" ? "G0 rapid" : "Milling path"} enters ${box.label} screw zone at N${m.lineNo * 10}`;
            screwEvents.push({
              kind: "screw",
              severity: "error",
              moveIndex: m.index,
              lineNo: m.lineNo,
              cncZ: m.cncZ,
              message: msg,
            });
            inlineScrewWarnByMoveIdx.set(m.index, msg);
          }
          break;
        }
      }
    }

    if (screwHits > 0) {
      warnings.push(
        `${screwHits} toolpath move(s) enter corner L-clamp screw zone (${Array.from(hitScrewIds)
          .map((id) => ["FL", "FR", "BL", "BR"][id] ?? `#${id + 1}`)
          .join(", ")}).`
      );
    }

    builtInClearanceAudit = {
      clampHits: 0,
      screwHits,
      bowlScrewHits: 0,
      minScrewClearanceMm: Number.isFinite(minClear) ? Number(minClear.toFixed(1)) : null,
      collidingClampIds: [],
      collidingScrewIds: Array.from(hitScrewIds),
      screwZoneBoxes: sBoxes,
      events: screwEvents,
    };
  }

  const moveBodyLines: string[] = [];
  let inlineWarnCount = 0;
  for (const m of moves) {
    if (m.extraLinesBefore?.length) {
      moveBodyLines.push(...m.extraLinesBefore);
    }
    const inlineWarn = inlineScrewWarnByMoveIdx.get(m.index);
    if (inlineWarn && inlineWarnCount < 40) {
      inlineWarnCount++;
      moveBodyLines.push(formatClearanceComment(`*** WARNING: ${inlineWarn} ***`, opts.postProcessor));
    }
    moveBodyLines.push(m.gcodeText);
  }
  const rawGcodeText = [...headerLines, ...moveBodyLines, ...footerLines].join("\n");
  const gcodeText = builtInClearanceAudit
    ? injectClearanceWarningsIntoGcode(
        rawGcodeText,
        opts.postProcessor,
        builtInClearanceAudit,
        { stockBounds, originMode: opts.originMode, skipInlineMoves: true }
      )
    : rawGcodeText;

  return {
    sequence,
    postProcessor: opts.postProcessor,
    finishStrategy: opts.finishStrategy,
    originMode: opts.originMode,
    originCode,
    clampStyle,
    dustCollector: opts.dustCollector,
    moves,
    passSpans,
    layers,
    headerLines,
    footerLines,
    totalLines: headerLines.length + moveBodyLines.length + footerLines.length,
    rapidCount,
    plungeCount,
    cutCount,
    totalDistMm: Number(cumDistMm.toFixed(1)),
    cutDistMm: Number(cutDistMm.toFixed(1)),
    rapidPct,
    estMinutes: Number((cumTimeSec / 60).toFixed(1)),
    zMinMm: Number(zMinMm.toFixed(2)),
    zMaxMm: Number(zMaxMm.toFixed(2)),
    minFeedMmMin: Number.isFinite(minFeedMmMin) ? Math.round(minFeedMmMin) : 0,
    maxFeedMmMin: Math.round(maxFeedMmMin),
    avgScallopUm,
    warnings,
    stockTopY,
    stockBottomY,
    stockBounds,
    originWorld: {
      x: isCenterOrigin ? 0 : stockBounds.minX,
      y: isSeqB ? stockBottomY : stockTopY,
      z: 0,
    },
    safeZMm,
    rpm: Math.round(rpm),
    toolDiaMm: cncInput.toolDiameterMm,
    stickoutMm: Math.max(8, Math.min(80, opts.stickoutMm ?? cncInput.stickoutMm ?? 22)),
    woodName: wood.name,
    tabs,
    ...(emittedIndexPins ? { indexPins: emittedIndexPins } : {}),
    ...(builtInClearanceAudit ? { clearanceAudit: builtInClearanceAudit } : {}),
    gcodeText,
  };
}

export function getPostProcessorExtension(post: GcodePostProcessor): string {
  switch (post) {
    case "mach3":
      return "tap";
    case "linuxcnc":
      return "ngc";
    case "marlin":
      return "gcode";
    default:
      return "nc";
  }
}

export interface BatchRampPoint {
  rpm: number;
  dwellSec: number;
  tSec: number;
}

export interface BatchOriginSection {
  originCode: WorkOffsetOrigin;
  stockId: string;
  stockName: string;
  woodName: string;
  dimensions: string;
  shiftXMm: number;
  shiftYMm: number;
  clampStyle: TableClampStyle;
  toolDiaMm: number;
  stickoutMm: number;
  rpm: number;
  dwellSec: number;
  rampSteps: BatchRampPoint[];
  estMinutes: number;
  moveCount: number;
  headerLine: string;
  pauseLine?: string;
}

export interface BatchGcodeOptions extends Partial<GcodeGeneratorOptions> {
  selectedStockIds?: string[];
  pauseBeforeFirstStock?: boolean;
  pauseBetweenOrigins?: boolean;
  spindleOffAtPause?: boolean;
  emitG10ShiftHeaders?: boolean;
  customPauseNote?: string;
  defaultDwellSec?: number;
  perStockDwellSec?: Record<string, number>;
  spindleRampEnabled?: boolean;
  spindleRampSteps?: number;
  spindleRampDurationSec?: number;
}

export interface BatchGcodeResult {
  postProcessor: GcodePostProcessor;
  sequence: GcodeSequence;
  stockCount: number;
  origins: WorkOffsetOrigin[];
  duplicateOrigins: WorkOffsetOrigin[];
  sections: BatchOriginSection[];
  estTotalMinutes: number;
  totalDwellSec: number;
  spindleRampEnabled: boolean;
  totalMoves: number;
  pauseCount: number;
  gcodeText: string;
  previewLines: string[];
}

function formatDwellLine(post: GcodePostProcessor, sec: number, comment: string): string {
  const isSemi = post === "grbl" || post === "marlin";
  const cmt = isSemi ? `; ${comment}` : `( ${comment} )`;
  if (post === "marlin") {
    return `G4 S${sec.toFixed(1)} ${cmt}`;
  }
  return `G4 P${sec.toFixed(2)} ${cmt}`;
}

function sanitizeGcodeCommentText(raw: string, maxLen = 72): string {
  return raw.replace(/[();%\r\n\x00-\x1f\x7f]/g, " ").trim().slice(0, maxLen);
}

function formatClearanceComment(text: string, post: GcodePostProcessor): string {
  const clean = sanitizeGcodeCommentText(text, 94);
  return post === "marlin" ? `; ${clean}` : `( ${clean} )`;
}

const CORNER_TAG = ["FL", "FR", "BL", "BR"] as const;

/**
 * Formats controller-safe clearance & corner L-clamp screw warning comment lines
 * ready for direct inclusion in Mach3 (.tap), GRBL, LinuxCNC, Masso, or Marlin exports.
 */
export function buildGcodeClearanceWarningLines(
  postProcessor: GcodePostProcessor,
  clearance?: GcodeClearanceWarningContext | null,
  stockCtx?: {
    stockBounds?: GcodeProgram["stockBounds"];
    originMode?: GcodeOriginMode;
  }
): string[] {
  if (!clearance) return [];
  const cmt = (msg: string) => formatClearanceComment(msg, postProcessor);
  const totalHits =
    (clearance.clampHits ?? 0) + (clearance.screwHits ?? 0) + (clearance.bowlScrewHits ?? 0);
  const lines: string[] = [cmt(`--- CLEARANCE & L-CLAMP SCREW SAFETY AUDIT ---`)];

  if (totalHits > 0) {
    lines.push(cmt(`*** WARNING: CLEARANCE VIOLATION - VERIFY CLAMPS & SCREWS BEFORE RUN ***`));
    lines.push(
      cmt(
        `*** Hits: L-Clamp ${clearance.clampHits} | Path x Screw ${clearance.screwHits} | Bowl x Screw ${clearance.bowlScrewHits} ***`
      )
    );
    if (clearance.collidingScrewIds.length > 0) {
      const lbls = clearance.collidingScrewIds
        .map((id) => CORNER_TAG[id] ?? `#${id + 1}`)
        .join(", ");
      lines.push(cmt(`*** Colliding screw corners: ${lbls} ***`));
    }
    if (clearance.collidingClampIds.length > 0) {
      const cLbls = clearance.collidingClampIds
        .map((id) => CORNER_TAG[id] ?? `#${id + 1}`)
        .join(", ");
      lines.push(cmt(`*** Colliding L-clamp bodies: ${cLbls} ***`));
    }
  } else {
    lines.push(cmt(`CLEARANCE OK: Corner L-clamps & screw zones clear`));
  }

  if (clearance.minScrewClearanceMm !== null && clearance.minScrewClearanceMm !== undefined) {
    const cl = clearance.minScrewClearanceMm;
    lines.push(
      cmt(
        cl < 0
          ? `*** Min screw clearance: ${cl.toFixed(1)} mm OVERLAP ***`
          : `Min screw clearance: +${cl.toFixed(1)} mm CLEAR`
      )
    );
  }

  if (clearance.screwZoneBoxes && clearance.screwZoneBoxes.length > 0) {
    const hitSet = new Set(clearance.collidingScrewIds);
    const ordered = [
      ...clearance.screwZoneBoxes.filter((b) => hitSet.has(b.id)),
      ...clearance.screwZoneBoxes.filter((b) => !hitSet.has(b.id)),
    ];
    const sb = stockCtx?.stockBounds;
    const isCenter = stockCtx?.originMode === "center";
    const ox = sb ? (isCenter ? (sb.minX + sb.maxX) * 0.5 : sb.minX) : 0;
    const oz = sb ? (isCenter ? (sb.minZ + sb.maxZ) * 0.5 : sb.maxZ) : 0;
    for (const b of ordered) {
      const tag = CORNER_TAG[b.id] ?? `#${b.id + 1}`;
      const status = hitSet.has(b.id) ? "HIT" : "OK";
      const x0 = (b.minX - ox).toFixed(1);
      const x1 = (b.maxX - ox).toFixed(1);
      const y0 = (-(b.maxZ - oz)).toFixed(1);
      const y1 = (-(b.minZ - oz)).toFixed(1);
      lines.push(
        cmt(`Screw Zone ${tag} [${status}]: X${x0}..${x1} Y${y0}..${y1} mm`)
      );
    }
  }

  if (clearance.screwHits > 0 || clearance.bowlScrewHits > 0) {
    lines.push(
      cmt(`AVISO ES-MX: Trayectoria o cuenco cruza tornillo. Amplia stock o reduce Zona Torn X.`)
    );
  } else if (clearance.clampHits > 0) {
    lines.push(
      cmt(`AVISO ES-MX: Fresa o boquilla se acerca a L-Clamp. Sube Safe Z o reubica prensa.`)
    );
  } else if (clearance.screwZoneBoxes && clearance.screwZoneBoxes.length > 0) {
    lines.push(
      cmt(`GUIA ES-MX: Zonas de tornillo libres. Confirma torque de 4 L-Clamps antes de cortar.`)
    );
  }

  lines.push(cmt(`--- END CLEARANCE AUDIT ---`));
  return lines;
}

const AUDIT_START_MARKER = "--- CLEARANCE & L-CLAMP SCREW SAFETY AUDIT ---";
const AUDIT_END_MARKER = "--- END CLEARANCE AUDIT ---";

/**
 * Injects header clearance audit comments (replacing any prior audit block cleanly)
 * and inline warning comments directly above colliding N-line moves in exported G-code.
 */
export function injectClearanceWarningsIntoGcode(
  rawGcode: string,
  postProcessor: GcodePostProcessor,
  clearance?: GcodeClearanceWarningContext | null,
  opts?: {
    stockBounds?: GcodeProgram["stockBounds"];
    originMode?: GcodeOriginMode;
    skipInlineMoves?: boolean;
    lineNoRemap?: Map<number, number>; // original move.lineNo -> exported N-line number (unscaled)
  }
): string {
  if (!clearance) return rawGcode;
  const auditLines = buildGcodeClearanceWarningLines(postProcessor, clearance, {
    stockBounds: opts?.stockBounds,
    originMode: opts?.originMode,
  });
  if (auditLines.length === 0) return rawGcode;

  // 1) Strip any previous audit block & inline screw/clamp warnings to stay idempotent
  const srcLines = rawGcode.split(/\r?\n/);
  const cleaned: string[] = [];
  let skippingAudit = false;
  for (const line of srcLines) {
    if (line.includes(AUDIT_START_MARKER)) {
      skippingAudit = true;
      continue;
    }
    if (skippingAudit) {
      if (line.includes(AUDIT_END_MARKER)) skippingAudit = false;
      continue;
    }
    if (
      !opts?.skipInlineMoves &&
      line.includes("*** WARNING:") &&
      (line.includes("screw zone") || line.includes("L-Clamp") || line.includes("Clamp "))
    ) {
      continue;
    }
    cleaned.push(line);
  }

  // 2) Insert audit block right before the first setup/motion code (preserving % and O#### first)
  let insertIdx = 0;
  for (let i = 0; i < Math.min(cleaned.length, 48); i++) {
    const t = cleaned[i].trim();
    if (/^(G21|G20|G90|G17|G54|G55|G56|G57|G58|G59|G61|G64|T\d+|M6|M3)\b/i.test(t)) {
      insertIdx = i;
      break;
    }
    if (t.length > 0) insertIdx = i + 1;
  }
  cleaned.splice(insertIdx, 0, ...auditLines);

  // 3) Inject inline warning comments directly above colliding N### lines
  if (!opts?.skipInlineMoves && clearance.events && clearance.events.length > 0) {
    const warnByTargetN = new Map<number, string>();
    for (const ev of clearance.events) {
      if (ev.kind !== "screw" && ev.kind !== "clamp") continue;
      if (ev.lineNo <= 0) continue;
      const mappedLineNo = opts?.lineNoRemap
        ? opts.lineNoRemap.get(ev.lineNo)
        : ev.lineNo;
      if (!mappedLineNo || mappedLineNo <= 0) continue;
      const targetN = mappedLineNo * 10;
      if (!warnByTargetN.has(targetN)) {
        warnByTargetN.set(targetN, ev.message);
      }
      if (warnByTargetN.size >= 40) break;
    }
    if (warnByTargetN.size > 0) {
      const withInline: string[] = [];
      for (const line of cleaned) {
        const m = /^N(\d+)\s/.exec(line);
        if (m) {
          const nVal = Number(m[1]);
          const msg = warnByTargetN.get(nVal);
          if (msg) {
            withInline.push(formatClearanceComment(`*** WARNING: ${msg} ***`, postProcessor));
          }
        }
        withInline.push(line);
      }
      return withInline.join("\n");
    }
  }

  return cleaned.join("\n");
}

/**
 * Generates a single combined G54–G59 batch program for selected/visible stocks,
 * embedding an Origin Shift Table header and M0 operator pause & prompt blocks between origins.
 */
export function buildBatchMultiOriginGcode(
  stocks: CustomStockItem[],
  params: DesignParameters,
  topGeometry: GeometryPath | undefined,
  baseCncInput: CncCalculatorInput,
  sequence: GcodeSequence,
  midX: number,
  options?: BatchGcodeOptions
): BatchGcodeResult {
  const opts: GcodeGeneratorOptions = {
    ...DEFAULT_GCODE_GENERATOR_OPTIONS,
    ...options,
  };
  const pauseBeforeFirst = Boolean(options?.pauseBeforeFirstStock);
  const pauseBetween = options?.pauseBetweenOrigins !== false;
  const spindleOffAtPause = options?.spindleOffAtPause !== false;
  const emitG10 = Boolean(options?.emitG10ShiftHeaders);
  const defaultDwellSec = Math.max(0, Math.min(20, options?.defaultDwellSec ?? 2.0));
  const perStockDwell = options?.perStockDwellSec ?? {};
  const spindleRampEnabled = options?.spindleRampEnabled !== false;
  const rampStepCount = Math.max(2, Math.min(5, Math.round(options?.spindleRampSteps ?? 3)));
  const rampDurationSec = Math.max(0.5, Math.min(15, options?.spindleRampDurationSec ?? 3.0));
  const customNote = options?.customPauseNote
    ? sanitizeGcodeCommentText(options.customPauseNote)
    : "";

  const filtered = options?.selectedStockIds
    ? stocks.filter((s) => options.selectedStockIds!.includes(s.id))
    : stocks.filter((s) => s.visible !== false);
  const effectiveStocks = filtered.length > 0 ? filtered : stocks.slice(0, 1);

  const isCommentSemi = opts.postProcessor === "grbl" || opts.postProcessor === "marlin";
  const cmt = (text: string) => (isCommentSemi ? `; ${text}` : `( ${text} )`);

  const originCounts = new Map<WorkOffsetOrigin, number>();
  const duplicateSet = new Set<WorkOffsetOrigin>();
  const refStock = effectiveStocks[0];
  const refX = refStock?.offsetX ?? 0;
  const refZ = refStock?.offsetZ ?? 0;

  const lines: string[] = [];
  const previewLines: string[] = [];
  const origins: WorkOffsetOrigin[] = [];
  const sectionMeta: BatchOriginSection[] = [];
  let estTotalMinutes = 0;
  let totalDwellSec = 0;
  let totalMoves = 0;
  let pauseCount = 0;

  const pushHeader = (line: string) => {
    lines.push(line);
    previewLines.push(line);
  };

  if (opts.postProcessor === "mach3") pushHeader("%");
  if (opts.postProcessor === "mach3") pushHeader("O0900");
  if (opts.postProcessor === "linuxcnc") pushHeader("%");

  pushHeader(
    cmt(
      `SpoonGym Batch Multi-Origin CNC Program (${effectiveStocks.length} stock${effectiveStocks.length === 1 ? "" : "s"})`
    )
  );
  pushHeader(
    cmt(
      `Post: ${opts.postProcessor.toUpperCase()} | Sequence: ${sequence} | Origin Shifts: ${
        emitG10 ? "G10 L2 Active" : "Manual Probe"
      } | M0 Pauses: ${pauseBetween ? "ON" : "OFF"}`
    )
  );
  pushHeader(cmt(`--- ORIGIN SHIFT TABLE (relative to ${refStock?.originCode ?? "G54"}) ---`));

  effectiveStocks.forEach((stock, idx) => {
    const code: WorkOffsetOrigin = stock.originCode ?? "G54";
    const c = (originCounts.get(code) ?? 0) + 1;
    originCounts.set(code, c);
    if (c > 1) duplicateSet.add(code);
    const dx = Number((stock.offsetX - refX).toFixed(1));
    const dy = Number((-(stock.offsetZ - refZ)).toFixed(1));
    const dims = `${stock.lengthMm}x${stock.widthMm}x${stock.thicknessMm}mm`;
    const dia = (stock.machining?.toolDiameterMm ?? baseCncInput.toolDiameterMm).toFixed(2);
    const stick = stock.machining?.stickoutMm ?? baseCncInput.stickoutMm ?? 22;
    pushHeader(
      cmt(
        `#${idx + 1} ${code} | ${sanitizeGcodeCommentText(stock.name)} | dX:${dx >= 0 ? "+" : ""}${dx} dY:${dy >= 0 ? "+" : ""}${dy} | ${dims} | ${dia}mm (S:${stick}) | ${stock.clampStyle}`
      )
    );
  });

  pushHeader(`G21`);
  pushHeader(`G90`);
  if (opts.postProcessor !== "marlin") pushHeader(`G17`);

  if (emitG10) {
    effectiveStocks.forEach((stock) => {
      const code: WorkOffsetOrigin = stock.originCode ?? "G54";
      const pIndex = Math.max(1, Math.min(6, Number(code.slice(1)) - 53));
      const dx = (stock.offsetX - refX).toFixed(2);
      const dy = (-(stock.offsetZ - refZ)).toFixed(2);
      pushHeader(`G10 L2 P${pIndex} X${dx} Y${dy} Z0.00 ${cmt(`Set ${code} shift`)}`);
    });
  }

  effectiveStocks.forEach((stock, idx) => {
    const originCode: WorkOffsetOrigin = stock.originCode ?? "G54";
    origins.push(originCode);
    const shiftXMm = Number((stock.offsetX - refX).toFixed(1));
    const shiftYMm = Number((-(stock.offsetZ - refZ)).toFixed(1));
    const dimensions = `${stock.lengthMm}x${stock.widthMm}x${stock.thicknessMm}mm`;

    const m = stock.machining;
    const stockCncInput: CncCalculatorInput = {
      ...baseCncInput,
      woodId: (stock.woodId || baseCncInput.woodId) as StructuralWoodId,
      ...(m
        ? {
            machineId: m.machineId,
            toolType: m.toolType,
            toolDiameterMm: m.toolDiameterMm,
            flutes: m.flutes,
            rpm: m.rpm,
            feedMmMin: m.feedMmMin,
            stepoverPct: m.stepoverPct,
            stickoutMm: m.stickoutMm ?? baseCncInput.stickoutMm ?? 22,
          }
        : {}),
    };
    const stockParams: DesignParameters = {
      ...params,
      surfacePattern: params.surfacePattern
        ? { ...params.surfacePattern, cncBlockThicknessMm: stock.thicknessMm }
        : params.surfacePattern,
    };
    const stockCncResult = computeCncMachining(stockCncInput, stockParams);
    const prog = buildGcodeToolpathProgram(
      stockParams,
      topGeometry,
      stockCncInput,
      stockCncResult,
      sequence,
      midX,
      {
        ...opts,
        originCode,
        clampStyle: stock.clampStyle,
        stockLabel: stock.name,
        stickoutMm: stockCncInput.stickoutMm,
        dustCollector: m?.dustCollectorOn ?? opts.dustCollector,
      }
    );

    estTotalMinutes += prog.estMinutes;
    totalMoves += prog.moves.length;

    let pauseLine: string | undefined;
    const shouldPause = (idx === 0 && pauseBeforeFirst) || (idx > 0 && pauseBetween);
    if (shouldPause) {
      pauseCount++;
      const noteSuffix = customNote ? ` | ${customNote}` : "";
      const promptText = `PAUSE: Verify ${originCode} (${sanitizeGcodeCommentText(stock.name)}) dX:${shiftXMm >= 0 ? "+" : ""}${shiftXMm} dY:${shiftYMm >= 0 ? "+" : ""}${shiftYMm} | Bit ${stockCncInput.toolDiameterMm.toFixed(2)}mm S:${stockCncInput.stickoutMm ?? 22}mm | Clamps${noteSuffix}`;
      pauseLine = `M0 ${cmt(`Operator confirm ${originCode} ready`)}`;
      lines.push(``);
      previewLines.push(``);
      const pauseBlock = [
        `G0 Z${fmt(prog.safeZMm + 8)}`,
        ...(spindleOffAtPause ? [`M5`, ...(opts.dustCollector ? [`M9`] : [])] : []),
        cmt(promptText),
        pauseLine,
      ];
      lines.push(...pauseBlock);
      previewLines.push(...pauseBlock);
    }

    const headerLine = cmt(
      `=== ORIGIN ${idx + 1}/${effectiveStocks.length}: ${originCode} | ${sanitizeGcodeCommentText(stock.name)} (${dimensions}) | SHIFT dX:${shiftXMm >= 0 ? "+" : ""}${shiftXMm} dY:${shiftYMm >= 0 ? "+" : ""}${shiftYMm} ===`
    );
    const dwellSec = Number(
      Math.max(0, Math.min(20, perStockDwell[stock.id] ?? defaultDwellSec)).toFixed(2)
    );
    const rampSteps: BatchRampPoint[] = [];
    const rampLines: string[] = [];
    if (spindleRampEnabled) {
      const stepDwell = Number((rampDurationSec / rampStepCount).toFixed(2));
      let tAccum = 0;
      for (let st = 0; st < rampStepCount; st++) {
        const frac =
          rampStepCount === 1 ? 1 : 0.35 + (st / (rampStepCount - 1)) * 0.65;
        const stepRpm = Math.round((prog.rpm * frac) / 100) * 100;
        const clampedRpm = st === rampStepCount - 1 ? prog.rpm : Math.max(1000, stepRpm);
        tAccum += stepDwell;
        rampSteps.push({ rpm: clampedRpm, dwellSec: stepDwell, tSec: Number(tAccum.toFixed(2)) });
        rampLines.push(`M3 S${clampedRpm} ${cmt(`Spindle ramp ${st + 1}/${rampStepCount}`)}`);
        if (st < rampStepCount - 1) {
          rampLines.push(formatDwellLine(opts.postProcessor, stepDwell, `Ramp step dwell`));
          totalDwellSec += stepDwell;
        }
      }
      if (dwellSec > 0) {
        rampLines.push(formatDwellLine(opts.postProcessor, dwellSec, `Settle dwell ${originCode}`));
        totalDwellSec += dwellSec;
      }
    } else {
      rampSteps.push({ rpm: prog.rpm, dwellSec, tSec: dwellSec });
      rampLines.push(`M3 S${prog.rpm}`);
      if (dwellSec > 0) {
        rampLines.push(formatDwellLine(opts.postProcessor, dwellSec, `Spindle dwell ${originCode}`));
        totalDwellSec += dwellSec;
      }
    }

    const originDwellTotal =
      (spindleRampEnabled ? (rampStepCount - 1) * (rampDurationSec / rampStepCount) : 0) + dwellSec;
    estTotalMinutes += originDwellTotal / 60;

    const metaLine = cmt(
      `Bit: ${stockCncInput.toolDiameterMm.toFixed(2)}mm ${stockCncInput.toolType} | Stickout: ${stockCncInput.stickoutMm ?? 22}mm | Clamp: ${stock.clampStyle} | Dwell: ${dwellSec}s | Est: ${prog.estMinutes} min`
    );

    sectionMeta.push({
      originCode,
      stockId: stock.id,
      stockName: stock.name,
      woodName: prog.woodName,
      dimensions,
      shiftXMm,
      shiftYMm,
      clampStyle: stock.clampStyle,
      toolDiaMm: stockCncInput.toolDiameterMm,
      stickoutMm: stockCncInput.stickoutMm ?? 22,
      rpm: prog.rpm,
      dwellSec,
      rampSteps,
      estMinutes: prog.estMinutes,
      moveCount: prog.moves.length,
      headerLine,
      pauseLine,
    });

    const originBlock = [
      ``,
      headerLine,
      metaLine,
      originCode,
      `G0 Z${fmt(prog.safeZMm + 4)}`,
      ...rampLines,
      ...(prog.dustCollector ? [`M8`] : []),
    ];
    lines.push(...originBlock, ...prog.moves.map((mv) => mv.gcodeText));
    previewLines.push(
      ...originBlock,
      ...prog.moves.slice(0, 2).map((mv) => mv.gcodeText),
      cmt(`... ${Math.max(0, prog.moves.length - 3)} toolpath moves omitted in summary preview ...`),
      ...(prog.moves.length > 2 ? [prog.moves[prog.moves.length - 1].gcodeText] : [])
    );
  });

  const endBlock = [
    ``,
    `G0 Z${fmt(Math.max(10, opts.safeClearanceMm + 6))}`,
    ...(opts.dustCollector ? [`M9`] : []),
    `M5`,
    `G0 X0.00 Y0.00`,
    opts.postProcessor === "linuxcnc" ? `M2` : opts.postProcessor === "marlin" ? `M18` : `M30`,
    ...(opts.postProcessor === "mach3" || opts.postProcessor === "linuxcnc" ? [`%`] : []),
  ];
  lines.push(...endBlock);
  previewLines.push(...endBlock);

  return {
    postProcessor: opts.postProcessor,
    sequence,
    stockCount: effectiveStocks.length,
    origins,
    duplicateOrigins: Array.from(duplicateSet),
    sections: sectionMeta,
    estTotalMinutes: Number(estTotalMinutes.toFixed(1)),
    totalDwellSec: Number(totalDwellSec.toFixed(1)),
    spindleRampEnabled,
    totalMoves,
    pauseCount,
    gcodeText: lines.join("\n"),
    previewLines,
  };
}

/**
 * Triggers browser download of the generated metric G-code file formatted for the active controller.
 */
export function downloadGcodeFile(
  program: GcodeProgram,
  projectName = "spoon",
  clearance?: GcodeClearanceWarningContext | null
): void {
  const safeName =
    projectName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "spoon";
  const ext = getPostProcessorExtension(program.postProcessor);
  const filename = `${safeName}_seq${program.sequence}_${program.postProcessor}_${program.finishStrategy}.${ext}`;
  const effClearance = clearance ?? program.clearanceAudit ?? null;
  const outputText = effClearance
    ? injectClearanceWarningsIntoGcode(program.gcodeText, program.postProcessor, effClearance, {
        stockBounds: program.stockBounds,
        originMode: program.originMode,
      })
    : program.gcodeText;
  const blob = new Blob([outputText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Triggers browser download of a combined multi-origin G54-G59 batch program.
 */
export function downloadBatchGcodeFile(batch: BatchGcodeResult, projectName = "spoon"): void {
  const safeName =
    projectName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "spoon";
  const ext = getPostProcessorExtension(batch.postProcessor);
  const originTag = batch.origins.length > 1 ? `${batch.origins[0]}-${batch.origins[batch.origins.length - 1]}` : batch.origins[0] ?? "G54";
  const filename = `${safeName}_batch_${originTag}_seq${batch.sequence}_${batch.postProcessor}.${ext}`;
  const blob = new Blob([batch.gcodeText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Exports a companion Mach3 3-axis (1.22 x 2.44 m) tool-change checklist, tolerance report,
 * and CV/Exact-Stop operator script matching the active G-code program.
 */
export function buildMach3SetupScript(
  program: GcodeProgram,
  precision: GcodePrecisionConfig,
  projectName = "spoon",
  lang: "en" | "es" = "en",
  clearance?: GcodeClearanceWarningContext | null
): string {
  const isEs = lang === "es";
  const effClearance = clearance ?? program.clearanceAudit ?? null;
  const lines: string[] = [
    `================================================================`,
    `SPOONGYM — ${isEs ? "HOJA DE PREPARACIÓN MACH3 3 EJES" : "MACH3 3-AXIS SETUP & TOOL SCRIPT"}`,
    `${isEs ? "Proyecto" : "Project"}: ${projectName} | ${isEs ? "Secuencia" : "Sequence"}: ${program.sequence} | Post: ${program.postProcessor.toUpperCase()}`,
    `${isEs ? "Cama CNC" : "CNC Bed"}: ${precision.bedWidthMm} × ${precision.bedLengthMm} mm (1.22 × 2.44 m)`,
    `${isEs ? "Autor" : "Author"}: David Hernández Melgarejo · bioarchitecturestudio.com`,
    `================================================================`,
    ``,
    `[1] ${isEs ? "TOLERANCIAS Y CONTROL DE MOVIMIENTO" : "TOLERANCES & MOTION CONTROL"}`,
    `- ${isEs ? "Tolerancia cordal" : "Chordal tolerance"}: ${precision.toleranceMm.toFixed(3)} mm`,
    `- ${isEs ? "Cresta objetivo (scallop)" : "Target cusp / scallop"}: ${program.avgScallopUm} µm`,
    `- ${isEs ? "Sobremetal acabado" : "Finish stock-to-leave"}: ${precision.finishAllowanceMm.toFixed(2)} mm`,
    `- ${isEs ? "Modo de trayectoria" : "Path blending mode"}: ${
      precision.cvMode === "exact_stop"
        ? "G61 (Exact Stop)"
        : `G64 P${precision.cvToleranceMm.toFixed(3)} (Constant Velocity)`
    }`,
    `- ${isEs ? "Tiempo estimado" : "Estimated cycle time"}: ${program.estMinutes} min (${program.totalLines} ${isEs ? "líneas" : "lines"})`,
    `- ${isEs ? "Rango Z" : "Z travel range"}: ${program.zMinMm} .. ${program.zMaxMm} mm`,
    ``,
    `[2] ${isEs ? "LISTA DE HERRAMIENTAS" : "TOOLING LIST"} (${precision.multiToolMode ? "MULTI-TOOL T1–T4" : "SINGLE-TOOL T1"})`,
  ];

  const ops: Array<{ key: GcodeOperationKey; en: string; es: string }> = [
    { key: "horizontal", en: "Horizontal Roughing", es: "Desbaste Horizontal" },
    { key: "parallel", en: "Parallel Finishing", es: "Acabado Paralelo" },
    { key: "drill_pocket", en: "Drill / Pocketing", es: "Barrenado / Cajera" },
    { key: "cutout", en: "Perimeter Cutout", es: "Corte Perimetral" },
  ];

  ops.forEach((o) => {
    const cfg = precision.ops[o.key];
    const stepStr =
      cfg.stepMode === "mm"
        ? `${cfg.stepoverMm.toFixed(2)} mm (${Math.round((cfg.stepoverMm / Math.max(0.1, cfg.diameterMm)) * 100)}%)`
        : `${cfg.stepoverPct}% (${((cfg.diameterMm * cfg.stepoverPct) / 100).toFixed(2)} mm)`;
    lines.push(
      `  T${cfg.toolNumber} · ${isEs ? o.es : o.en}: ${cfg.name} | Ø${cfg.diameterMm.toFixed(2)}mm ${cfg.flutes}F | ${cfg.rpm} RPM | F${cfg.feedMmMin} | Plunge ${cfg.plungeMmMin} | Step ${stepStr} | Z-step ${cfg.stepdownMm.toFixed(2)}mm`
    );
  });

  lines.push(
    ``,
    `[3] ${isEs ? "CONFIGURACIÓN RECOMENDADA EN MACH3" : "RECOMMENDED MACH3 SETTINGS"}`,
    `- Config -> General Config -> Motion Mode: ${precision.cvMode === "exact_stop" ? "Exact Stop" : "Constant Velocity (CV)"}`,
    `- LookAhead: 200 lines | Stop CV on angles > 45 deg`,
    `- Tool Change: ${precision.manualToolChangePause ? "Stop Spindle, Wait for Cycle Start (M0)" : "Auto ATC (T# M6)"}`,
    `- Safe Park: X${precision.parkXMm} Y${precision.parkYMm} Z${precision.parkZMm} mm`,
    `- ${isEs ? "Verificar origen" : "Zero verification"}: ${program.originCode ?? "G54"} (${program.originMode})`,
    `- ${isEs ? "Prensas / sujeción" : "Workholding clamps"}: ${program.clampStyle ?? "corner_l"}`,
    ``,
    `[4] ${isEs ? "SECUENCIA PREVIA AL CORTE" : "PRE-FLIGHT CHECKLIST"}`,
    `[ ] ${isEs ? "Confirmar material y prensas fuera de la trayectoria Z" : "Verify stock & clamps clear of Z/spindle path"}`,
    `[ ] ${isEs ? "Cero XY en esquina/centro y Z en cara superior (G54)" : "Zero XY datum and Z top surface (G54)"}`,
    `[ ] ${isEs ? "Revisar torque de boquilla y extracción de polvo" : "Check collet torque and dust extraction"}`,
    `[ ] ${isEs ? "Ejecutar simulación en aire a +15mm antes del primer corte" : "Dry-run in air at Z+15mm before cutting"}`,
    ``
  );

  if (effClearance) {
    lines.push(
      `[5] ${isEs ? "AUDITORÍA DE HOLGURA L-CLAMP / TORNILLOS" : "L-CLAMP & SCREW CLEARANCE AUDIT"}:`
    );
    const totalHits = effClearance.clampHits + effClearance.screwHits + effClearance.bowlScrewHits;
    if (totalHits > 0) {
      lines.push(
        `  ⚠ L-Clamp hits: ${effClearance.clampHits} | Path×Screw: ${effClearance.screwHits} | Bowl×Screw: ${effClearance.bowlScrewHits}`
      );
      if (effClearance.collidingScrewIds.length > 0) {
        lines.push(
          `  ⚠ ${isEs ? "Esquinas en colisión" : "Colliding corners"}: ${effClearance.collidingScrewIds
            .map((id) => CORNER_TAG[id] ?? `#${id + 1}`)
            .join(", ")}`
        );
      }
    } else {
      lines.push(
        `  ✓ ${isEs ? "Todas las L-Clamps y zonas de tornillos libres." : "All L-clamps & screw zones clear."}`
      );
    }
    if (effClearance.minScrewClearanceMm !== null) {
      lines.push(
        `  - ${isEs ? "Holgura mínima a tornillo" : "Min screw clearance"}: ${
          effClearance.minScrewClearanceMm >= 0 ? "+" : ""
        }${effClearance.minScrewClearanceMm.toFixed(1)} mm`
      );
    }
    lines.push(``);
  }

  if (program.warnings.length > 0) {
    lines.push(`[!] ${isEs ? "ADVERTENCIAS ACTIVAS" : "ACTIVE WARNINGS"}:`);
    program.warnings.forEach((w) => lines.push(`  - ${w}`));
  }

  return lines.join("\n");
}

export function downloadMach3SetupScript(
  program: GcodeProgram,
  precision: GcodePrecisionConfig,
  projectName = "spoon",
  lang: "en" | "es" = "en",
  clearance?: GcodeClearanceWarningContext | null
): void {
  const safeName =
    projectName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "spoon";
  const text = buildMach3SetupScript(program, precision, projectName, lang, clearance);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${safeName}_mach3_setup_seq${program.sequence}.txt`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface Mach3SplitToolFile {
  id: string;
  filename: string;
  labelEn: string;
  labelEs: string;
  toolNumber: number | null;
  toolName: string;
  toolDiaMm: number;
  passKey: string;
  moveCount: number;
  estMin: number;
  content: string;
}

/**
 * Slices a generated GcodeProgram into standalone, controller-safe per-tool Mach3 .tap files
 * (each with its own % header, G21/G54/G64, T# M6, G43 H#, S# M3, safe park, M30, %).
 * Perfect for manual-toolchange 1.22 x 2.44 m Mach3 routers.
 */
export function buildMach3SplitToolFiles(
  program: GcodeProgram,
  precision: GcodePrecisionConfig,
  projectName = "spoon",
  clearance?: GcodeClearanceWarningContext | null
): Mach3SplitToolFile[] {
  const effClearance = clearance ?? program.clearanceAudit ?? null;
  const safeName =
    projectName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "spoon";
  const ext = program.postProcessor === "mach3" ? "tap" : getPostProcessorExtension(program.postProcessor);
  const seqTag = `Side${program.sequence}`;
  const originCode = program.originCode ?? "G54";
  const safeZ = Math.max(5, program.safeZMm);
  const parkZ = Math.max(safeZ + 4, precision.parkZMm || 35);
  const parkX = precision.parkXMm || 0;
  const parkY = precision.parkYMm || 0;
  const cvLine =
    precision.cvMode === "exact_stop"
      ? `G61 (Exact Stop Mode)`
      : `G64 P${precision.cvToleranceMm.toFixed(3)} (Constant Velocity Blending)`;

  // Separate Pass 0 A/B index pins from Pass 5 hanging hole
  const pinSpan = program.passSpans.find((s) => s.label.startsWith("0 · A/B Pins"));
  const pinRangeStart = pinSpan ? pinSpan.startIndex : -1;
  const pinRangeEnd = pinSpan ? pinSpan.endIndex : -1;

  const isPinMove = (idx: number) => pinSpan !== undefined && idx >= pinRangeStart && idx <= pinRangeEnd;

  const buckets: Array<{
    id: string;
    orderTag: string;
    progNum: string;
    labelEn: string;
    labelEs: string;
    passKey: string;
    opCfg: GcodeOpToolConfig | null;
    moves: GcodeMove[];
  }> = [
    {
      id: "pins",
      orderTag: "00_AB_Index_Pins",
      progNum: "O0100",
      labelEn: "00 · A/B Index Pins",
      labelEs: "00 · Pernos Guía A/B",
      passKey: "pins",
      opCfg: precision.ops.drill_pocket,
      moves: program.moves.filter((m) => isPinMove(m.index)),
    },
    {
      id: "horizontal",
      orderTag: `01_T${precision.multiToolMode ? precision.ops.horizontal.toolNumber : 1}_Horizontal_Rough`,
      progNum: "O0101",
      labelEn: "01 · Horizontal Rough",
      labelEs: "01 · Desbaste Horizontal",
      passKey: "rough",
      opCfg: precision.ops.horizontal,
      moves: program.moves.filter((m) => m.pass === "rough"),
    },
    {
      id: "parallel",
      orderTag: `02_T${precision.multiToolMode ? precision.ops.parallel.toolNumber : 1}_Parallel_Finish`,
      progNum: "O0102",
      labelEn: "02 · Semi + Parallel Finish",
      labelEs: "02 · Semi + Acabado Paralelo",
      passKey: "finish",
      opCfg: precision.ops.parallel,
      moves: program.moves.filter((m) => m.pass === "semi" || m.pass === "finish"),
    },
    {
      id: "drill_pocket",
      orderTag: `03_T${precision.multiToolMode ? precision.ops.drill_pocket.toolNumber : 1}_Drill_Pocket`,
      progNum: "O0103",
      labelEn: "03 · Drill / Hanging Hole",
      labelEs: "03 · Barreno / Cajera",
      passKey: "hole",
      opCfg: precision.ops.drill_pocket,
      moves: program.moves.filter((m) => m.pass === "hole" && !isPinMove(m.index)),
    },
    {
      id: "cutout",
      orderTag: `04_T${precision.multiToolMode ? precision.ops.cutout.toolNumber : 1}_Cutout_Tabs`,
      progNum: "O0104",
      labelEn: "04 · Perimeter Cutout + Tabs",
      labelEs: "04 · Corte Perimetral + Pestañas",
      passKey: "cutout",
      opCfg: precision.ops.cutout,
      moves: program.moves.filter((m) => m.pass === "cutout"),
    },
    {
      id: "carve",
      orderTag: `05_T${precision.multiToolMode ? precision.ops.parallel.toolNumber : 1}_Carve_Engrave`,
      progNum: "O0105",
      labelEn: "05 · Pattern / Text Engraving",
      labelEs: "05 · Grabado / Patrón",
      passKey: "carve",
      opCfg: precision.ops.parallel,
      moves: program.moves.filter((m) => m.pass === "carve"),
    },
  ];

  const files: Mach3SplitToolFile[] = [];
  for (const b of buckets) {
    if (b.moves.length === 0) continue;
    const tNum = precision.multiToolMode && b.opCfg ? b.opCfg.toolNumber : 1;
    const tDia = precision.multiToolMode && b.opCfg ? b.opCfg.diameterMm : program.toolDiaMm;
    const tRpm = precision.multiToolMode && b.opCfg ? b.opCfg.rpm : program.rpm;
    const tName = precision.multiToolMode && b.opCfg ? b.opCfg.name : `T1 Single Bit ${program.toolDiaMm.toFixed(2)}mm`;

    let totalSec = 0;
    for (const m of b.moves) {
      totalSec += (m.distanceMm / Math.max(80, m.feedMmMin)) * 60;
    }
    const estMin = Number((totalSec / 60).toFixed(2));

    const header = [
      `%`,
      b.progNum,
      `( SpoonGym - Standalone Mach3 Tool File )`,
      `( Project: ${projectName} | Position ${program.sequence} | Operation: ${b.labelEn} )`,
      `( Tool: T${tNum} ${tName} | Dia ${tDia.toFixed(2)}mm | ${tRpm} RPM )`,
      `( Tol: ${precision.toleranceMm.toFixed(3)}mm | Bed: ${precision.bedWidthMm}x${precision.bedLengthMm}mm | ${originCode} )`,
      ...(program.indexPins?.flipInPlace
        ? [
            program.sequence === "B"
              ? `( FLIP HINT B: Keep rear fence locked, flip 180 deg on ${program.indexPins.flipAxis.toUpperCase()}-axis onto Ø${program.indexPins.diaMm}mm pins! )`
              : `( FLIP HINT A: Keep rear fence locked after pins so Side B drops straight into same G54 position! )`,
          ]
        : []),
      `G21 G40 G49 G80 G90 G17 ${originCode}`,
      cvLine,
      `T${tNum} M6`,
      `G43 H${tNum} Z${fmt(safeZ)}`,
      `S${Math.round(tRpm)} M3`,
      ...(program.dustCollector ? [`M8 (Dust collector ON)`] : []),
      `G4 P2.0`,
      `G0 Z${fmt(safeZ)}`,
    ];

    // Strip any embedded master tool-change blocks, remap N-lines, and track inline warnings
    const lineNoRemap = new Map<number, number>();
    const moveIndexSet = new Set<number>();
    const body = b.moves.map((m, idx) => {
      lineNoRemap.set(m.lineNo, idx + 1);
      moveIndexSet.add(m.index);
      const stripped = m.gcodeText.replace(/^N\d+\s+/, "");
      return `N${(idx + 1) * 10} ${stripped}`;
    });

    const footer = [
      `G0 Z${fmt(parkZ)}`,
      ...(program.dustCollector ? [`M9 (Dust collector OFF)`] : []),
      `M5`,
      `G0 X${fmt(parkX)} Y${fmt(parkY)}`,
      `M30`,
      `%`,
    ];

    const rawSplitContent = [...header, ...body, ...footer].join("\n");
    let finalSplitContent = rawSplitContent;
    if (effClearance) {
      const bucketEvents = (effClearance.events ?? []).filter(
        (ev) =>
          (ev.kind === "screw" || ev.kind === "clamp") && moveIndexSet.has(ev.moveIndex)
      );
      const bucketClampHits = bucketEvents.filter((e) => e.kind === "clamp").length;
      const bucketScrewHits = bucketEvents.filter((e) => e.kind === "screw").length;
      const bucketScrewIds = new Set<number>();
      if (effClearance.bowlScrewHits > 0) {
        for (const ev of effClearance.events ?? []) {
          if (ev.kind === "bowl_screw") {
            const cornerIdx = CORNER_TAG.findIndex((tag) => ev.message.includes(` ${tag} `));
            if (cornerIdx >= 0) bucketScrewIds.add(cornerIdx);
          }
        }
        if (bucketScrewIds.size === 0) {
          effClearance.collidingScrewIds.forEach((id) => bucketScrewIds.add(id));
        }
      }
      for (const ev of bucketEvents) {
        if (ev.kind === "screw") {
          const cornerIdx = CORNER_TAG.findIndex((tag) => ev.message.includes(` ${tag} `));
          if (cornerIdx >= 0) bucketScrewIds.add(cornerIdx);
        }
      }
      const bucketClampIds = new Set<number>();
      for (const ev of bucketEvents) {
        if (ev.kind === "clamp") {
          const cornerIdx = CORNER_TAG.findIndex((tag) => ev.message.includes(`${tag} `));
          if (cornerIdx >= 0) bucketClampIds.add(cornerIdx);
        }
      }
      const scopedClearance: GcodeClearanceWarningContext = {
        ...effClearance,
        clampHits: bucketClampHits,
        screwHits: bucketScrewHits,
        collidingClampIds: Array.from(bucketClampIds),
        collidingScrewIds: Array.from(bucketScrewIds),
        events: bucketEvents,
      };
      finalSplitContent = injectClearanceWarningsIntoGcode(
        rawSplitContent,
        program.postProcessor,
        scopedClearance,
        {
          stockBounds: program.stockBounds,
          originMode: program.originMode,
          lineNoRemap,
        }
      );
    }

    files.push({
      id: b.id,
      filename: `${safeName}_${b.orderTag}_${seqTag}.${ext}`,
      labelEn: b.labelEn,
      labelEs: b.labelEs,
      toolNumber: tNum,
      toolName: tName,
      toolDiaMm: tDia,
      passKey: b.passKey,
      moveCount: b.moves.length,
      estMin,
      content: finalSplitContent,
    });
  }

  return files;
}

export function downloadMach3SplitFile(file: Mach3SplitToolFile): void {
  const blob = new Blob([file.content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Downloads a complete Mach3 shop ZIP pack containing:
 * - 00_MASTER_COMBINED_Side{A|B}.tap (with real T# M6 / G43 / M0 tool changes)
 * - 01_Per_Tool_TAP/*.tap (individual standalone file per tool/operation)
 * - 02_Mach3_Setup_Checklist.txt (operator setup & A/B flip checklist)
 */
export async function downloadMach3ShopPackZip(
  program: GcodeProgram,
  precision: GcodePrecisionConfig,
  projectName = "spoon",
  lang: "en" | "es" = "en",
  clearance?: GcodeClearanceWarningContext | null
): Promise<{ fileCount: number; zipName: string }> {
  const safeName =
    projectName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "spoon";
  const ext = program.postProcessor === "mach3" ? "tap" : getPostProcessorExtension(program.postProcessor);
  const zip = new JSZip();
  const effClearance = clearance ?? program.clearanceAudit ?? null;

  const masterName = `00_${safeName}_MASTER_COMBINED_Side${program.sequence}.${ext}`;
  const masterContent = effClearance
    ? injectClearanceWarningsIntoGcode(program.gcodeText, program.postProcessor, effClearance, {
        stockBounds: program.stockBounds,
        originMode: program.originMode,
      })
    : program.gcodeText;
  zip.file(masterName, masterContent);

  const splitFiles = buildMach3SplitToolFiles(program, precision, projectName, effClearance);
  const folder = zip.folder("01_Per_Tool_TAP");
  if (folder) {
    for (const f of splitFiles) {
      folder.file(f.filename, f.content);
    }
  }

  const setupText = buildMach3SetupScript(program, precision, projectName, lang, effClearance);
  zip.file(`02_${safeName}_Mach3_Setup_Side${program.sequence}.txt`, setupText);

  let pdfAdded = 0;
  try {
    const { buildMach3ShopSheetPdfBlob } = await import("../export/mach3ShopSheetPdf");
    const pdfBlob = buildMach3ShopSheetPdfBlob(program, precision, projectName);
    zip.file(`02_${safeName}_Mach3_ShopSheet_Side${program.sequence}.pdf`, pdfBlob);
    pdfAdded = 1;
  } catch {
    // Keep ZIP export resilient if PDF generation fails
  }

  const blob = await zip.generateAsync({ type: "blob" });
  const zipName = `${safeName}_Mach3_Pack_Side${program.sequence}.zip`;
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = zipName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);

  return { fileCount: splitFiles.length + 2 + pdfAdded, zipName };
}
