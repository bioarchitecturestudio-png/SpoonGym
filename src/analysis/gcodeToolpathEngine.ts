import { CncTabStyle, DesignParameters, GeometryPath } from "../types/design";
import { evaluateSpoonSurfaceHeight } from "../geometry/sculptMeshEngine";
import { CncCalculatorInput, CncCalculationResult } from "./cncMachiningCalculator";
import { getWoodStructuralRecord } from "../materials/woodStructuralDataset";

export type GcodePassType = "rough" | "semi" | "finish" | "cutout";
export type GcodeMoveKind = "rapid" | "plunge" | "cut";
export type GcodeSequence = "A" | "B";
export type GcodePostProcessor = "grbl" | "mach3" | "masso";
export type GcodeFinishStrategy = "raster" | "cross" | "contour";
export type GcodeOriginMode = "corner" | "center";
export type GcodeQualityGrade = "fine" | "optimal" | "heavy" | "risk" | "rapid";

export interface GcodeGeneratorOptions {
  postProcessor: GcodePostProcessor;
  finishStrategy: GcodeFinishStrategy;
  originMode: GcodeOriginMode;
  dustCollector: boolean;
  safeClearanceMm: number;
}

export const DEFAULT_GCODE_GENERATOR_OPTIONS: GcodeGeneratorOptions = {
  postProcessor: "grbl",
  finishStrategy: "raster",
  originMode: "corner",
  dustCollector: true,
  safeClearanceMm: 6,
};

export interface GcodePassVisibility {
  rough: boolean;
  semi: boolean;
  finish: boolean;
  cutout: boolean;
  rapids: boolean;
  spindle: boolean;
  clamps: boolean;
  zDrop: boolean;
}

export const DEFAULT_GCODE_PASS_VISIBILITY: GcodePassVisibility = {
  rough: true,
  semi: true,
  finish: true,
  cutout: true,
  rapids: true,
  spindle: true,
  clamps: true,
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
  woodName: string;
  tabs: GcodeProfilingTab[];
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

  const L = Math.max(80, params.overallLength || 220);
  const halfWMax = Math.max(16, (params.bowlWidth || 46) * 0.5);
  const blockH = Math.max(22, params.surfacePattern?.cncBlockThicknessMm || 32);
  const padX = 12;
  const padZ = 10;

  // Sample spoon surface Y bounds to place the stock block cleanly
  let maxSurfY = -Infinity;
  let minSurfY = Infinity;
  const probeN = 28;
  for (let i = 0; i <= probeN; i++) {
    const x = (i / probeN) * L;
    const sTop = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, "upper");
    const sBot = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, "lower");
    if (sTop.y > maxSurfY) maxSurfY = sTop.y;
    if (sBot.y < minSurfY) minSurfY = sBot.y;
    const rim = evaluateSpoonSurfaceHeight(x, sTop.halfW * 0.92, params, topGeometry, "upper");
    if (rim.y > maxSurfY) maxSurfY = rim.y;
  }
  if (!Number.isFinite(maxSurfY)) maxSurfY = 12;
  if (!Number.isFinite(minSurfY)) minSurfY = -14;

  const stockTopY = maxSurfY + 4;
  const stockBottomY = Math.min(minSurfY - 4, stockTopY - blockH);
  const safeClearanceMm = Math.max(4, Math.min(20, opts.safeClearanceMm || 6));
  const safeYWorld = isSeqB ? stockBottomY - safeClearanceMm : stockTopY + safeClearanceMm;
  const safeZMm = safeClearanceMm;

  // Helper converting world-space point (wx, wy, wz) into controller CNC mm (G54)
  const isCenterOrigin = opts.originMode === "center";
  const toCnc = (wx: number, wy: number, wz: number) => {
    const cncX = isCenterOrigin ? wx : wx + midX + padX;
    const cncY = -wz;
    const cncZ = isSeqB ? stockBottomY - wy : wy - stockTopY;
    return { cncX, cncY, cncZ };
  };

  const roughFeed = Math.max(250, Math.round(cncInput.feedMmMin * 0.92));
  const plungeFeed = Math.max(120, Math.round(cncInput.feedMmMin * 0.38));
  const semiFeed = Math.max(250, Math.round(cncInput.feedMmMin * 0.95));
  const finishFeed = Math.max(200, Math.round(cncInput.feedMmMin));
  const cutoutFeed = Math.max(220, Math.round(cncInput.feedMmMin * 0.72));
  const flutes = Math.max(1, cncInput.flutes || 2);
  const rpm = Math.max(1000, cncInput.rpm || 16000);
  const baseScallopUm = Math.max(2, cncResult.scallopHeightUm || 18);

  const originNote = isCenterOrigin
    ? "G54 Zero: X0 Y0 Part Center, Z0 Stock Top"
    : "G54 Zero: X0 Left Stock Edge, Y0 Centerline, Z0 Stock Top";

  const commonComments = [
    `( SpoonGym - Generative spoon generator 3-Axis CNC )`,
    `( Post: ${opts.postProcessor.toUpperCase()} | Strategy: ${opts.finishStrategy.toUpperCase()} | Seq: ${sequence} - ${isSeqB ? "Mirrored Back Relief" : "Top Concave Bowl"} )`,
    `( Material: ${wood.name} | Bit: ${cncInput.toolDiameterMm.toFixed(2)}mm ${flutes}F )`,
    `( Target Chipload: ${cncResult.effectiveChiploadMm.toFixed(4)}mm | Scallop: ${baseScallopUm}um )`,
    `( ${originNote} )`,
  ];

  let headerLines: string[];
  let footerLines: string[];

  if (opts.postProcessor === "mach3") {
    headerLines = [
      `%`,
      `O0100`,
      ...commonComments,
      `G21 G40 G49 G80 G90 G17`,
      `T1 M6`,
      `G43 H1 Z${fmt(safeZMm)}`,
      `S${Math.round(rpm)} M3`,
      ...(opts.dustCollector ? [`M8 ; Dust collector / air blast ON`] : []),
      `G4 P2.0`,
    ];
    footerLines = [
      `G0 Z${fmt(safeZMm + 4)}`,
      ...(opts.dustCollector ? [`M9 ; Dust collector OFF`] : []),
      `M5`,
      `G0 X0.00 Y0.00`,
      `M30`,
      `%`,
    ];
  } else if (opts.postProcessor === "masso") {
    headerLines = [
      ...commonComments,
      `G21`,
      `G90`,
      `G54`,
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
  } else {
    headerLines = [
      ...commonComments,
      `G21 ; Metric mm`,
      `G90 ; Absolute coordinates`,
      `G17 ; XY plane`,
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
  let curX = isCenterOrigin ? 0 : -midX - padX;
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
    } else {
      scallop = baseScallopUm * 1.4;
    }

    let grade: GcodeQualityGrade = "optimal";
    if (kind === "plunge") {
      grade = feed > cncInput.feedMmMin * 0.55 ? "risk" : "heavy";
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
    comment?: string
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
      opts.postProcessor === "mach3"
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

  // --- PASS 1: ROUGHING Z-LEVEL PERIMETER STEPS ---
  {
    const mark = beginPass();
    const levels = 3;
    const xStart = -midX - padX * 0.65;
    const xEnd = L - midX + padX * 0.65;
    const zHalfBase = halfWMax + padZ * 0.55;

    for (let l = 0; l < levels; l++) {
      const lMark = beginLayer();
      const frac = (l + 1) / levels;
      const targetY = isSeqB
        ? stockBottomY + (minSurfY - 2.6 - stockBottomY) * frac
        : stockTopY - (stockTopY - (maxSurfY + 1.8)) * frac;
      const shrink = l * 2.2;
      const x0 = xStart + shrink;
      const x1 = xEnd - shrink;
      const z0 = -(zHalfBase - shrink * 0.6);
      const z1 = zHalfBase - shrink * 0.6;

      if (l === 0) {
        pushMove("rough", "rapid", x0, safeYWorld, z0, RAPID_SPEED_MM_MIN, "Rough start");
      } else {
        pushMove("rough", "rapid", x0, targetY + signY * 2.5, z0, RAPID_SPEED_MM_MIN);
      }
      pushMove("rough", "plunge", x0, targetY, z0, plungeFeed, `Z-level ${l + 1}`);
      pushMove("rough", "cut", x1, targetY, z0, roughFeed);
      pushMove("rough", "cut", x1, targetY, z1, roughFeed);
      pushMove("rough", "cut", x0, targetY, z1, roughFeed);
      pushMove("rough", "cut", x0, targetY, z0, roughFeed);
      if (l === levels - 1) {
        pushMove("rough", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Retract");
      }
      endLayer("rough", `Rough Z-${l + 1}`, lMark, targetY);
    }
    endPass("rough", "1 · Rough", mark);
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

  // --- PASS 3: FINISH STRATEGY (RASTER / CROSS / CONTOUR) ---
  {
    const mark = beginPass();
    const clearance = 0.25;

    if (opts.finishStrategy === "cross") {
      // Transverse cross-grain zigzag passes across width
      const stations = Math.max(18, Math.min(34, Math.round(38 - cncInput.stepoverPct * 0.4)));
      const bandSize = Math.max(4, Math.ceil(stations / 4));
      const latSegs = 14;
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
            pushMove("finish", "rapid", wx, safeYWorld, wz, RAPID_SPEED_MM_MIN, "Cross finish");
            pushMove("finish", "plunge", wx, wy, wz, plungeFeed);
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
      const rings = 7;
      const ringSegs = 44;
      for (let ri = 0; ri < rings; ri++) {
        const scale = 0.92 - ri * 0.115;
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
            pushMove("finish", "rapid", wx, safeYWorld, wz, RAPID_SPEED_MM_MIN, "Contour finish");
            pushMove("finish", "plunge", wx, wy, wz, plungeFeed);
          } else if (i === 0) {
            pushMove("finish", "cut", wx, wy, wz, finishFeed, `Ring ${ri + 1}`);
          } else {
            pushMove("finish", "cut", wx, wy, wz, finishFeed);
          }
        }
        if (ri === rings - 1 || 0.92 - (ri + 1) * 0.115 < 0.12) {
          pushMove("finish", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Retract");
        }
        endLayer("finish", `Ring ${ri + 1}`, lMark, isSeqB ? minSurfY : maxSurfY);
      }
    } else {
      // Default longitudinal 3D zigzag raster grouped into crisp trace bands
      const finishRows = Math.max(10, Math.min(26, Math.round(30 - cncInput.stepoverPct * 0.45)));
      const bandSize = Math.max(3, Math.ceil(finishRows / 4));
      const segs = 28;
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
            pushMove("finish", "rapid", wx, safeYWorld, wz, RAPID_SPEED_MM_MIN, "Finish raster");
            pushMove("finish", "plunge", wx, wy, wz, plungeFeed);
          } else {
            pushMove("finish", "cut", wx, wy, wz, finishFeed);
          }
        }
        if ((r + 1) % bandSize === 0 || r === finishRows - 1) {
          if (r === finishRows - 1) {
            pushMove("finish", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Retract");
          }
          endLayer("finish", `Raster L${band}`, lMark, isSeqB ? minSurfY : maxSurfY);
          band++;
          if (r < finishRows - 1) lMark = beginLayer();
        }
      }
    }
    endPass("finish", `3 · Finish (${opts.finishStrategy})`, mark);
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
    for (let i = 0; i <= halfSegs; i++) {
      const x = (i / halfSegs) * L;
      const s = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, surfSide);
      const lat = s.halfW + Math.max(1.2, cncInput.toolDiameterMm * 0.52);
      contourPts.push({ wx: x - midX, wz: -lat, wy: yBase });
    }
    for (let i = halfSegs; i >= 0; i--) {
      const x = (i / halfSegs) * L;
      const s = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, surfSide);
      const lat = -(s.halfW + Math.max(1.2, cncInput.toolDiameterMm * 0.52));
      contourPts.push({ wx: x - midX, wz: -lat, wy: yBase });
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
      const cMark = beginLayer();
      pushMove("cutout", "rapid", first.wx, safeYWorld, first.wz, RAPID_SPEED_MM_MIN, "Perimeter cutout");
      pushMove("cutout", "plunge", first.wx, first.wy, first.wz, plungeFeed);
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
    endPass("cutout", "4 · Cutout", mark);
  }

  const cutDistMm = moves.reduce(
    (acc, m) => (m.kind === "cut" || m.kind === "plunge" ? acc + m.distanceMm : acc),
    0
  );
  const rapidDistMm = Math.max(0, cumDistMm - cutDistMm);
  const rapidPct = cumDistMm > 0 ? Number(((rapidDistMm / cumDistMm) * 100).toFixed(1)) : 0;
  const avgScallopUm = scallopSamples > 0 ? Math.round(scallopSum / scallopSamples) : baseScallopUm;

  // Deterministic pre-flight validation warnings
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

  const gcodeText = [
    ...headerLines,
    ...moves.map((m) => m.gcodeText),
    ...footerLines,
  ].join("\n");

  return {
    sequence,
    postProcessor: opts.postProcessor,
    finishStrategy: opts.finishStrategy,
    originMode: opts.originMode,
    dustCollector: opts.dustCollector,
    moves,
    passSpans,
    layers,
    headerLines,
    footerLines,
    totalLines: headerLines.length + moves.length + footerLines.length,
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
    stockBounds: {
      minX: -midX - padX * 0.85,
      maxX: L - midX + padX * 0.85,
      minZ: -(halfWMax + padZ * 0.8),
      maxZ: halfWMax + padZ * 0.8,
      topY: stockTopY,
      bottomY: stockBottomY,
    },
    originWorld: {
      x: isCenterOrigin ? 0 : -midX - padX,
      y: isSeqB ? stockBottomY : stockTopY,
      z: 0,
    },
    safeZMm,
    rpm: Math.round(rpm),
    toolDiaMm: cncInput.toolDiameterMm,
    woodName: wood.name,
    tabs,
    gcodeText,
  };
}

/**
 * Triggers browser download of the generated metric G-code file formatted for the active controller.
 */
export function downloadGcodeFile(program: GcodeProgram, projectName = "spoon"): void {
  const safeName =
    projectName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "spoon";
  const ext = program.postProcessor === "mach3" ? "tap" : "nc";
  const filename = `${safeName}_seq${program.sequence}_${program.postProcessor}_${program.finishStrategy}.${ext}`;
  const blob = new Blob([program.gcodeText], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
