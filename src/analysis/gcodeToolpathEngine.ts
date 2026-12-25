import { CncTabStyle, DesignParameters, GeometryPath } from "../types/design";
import { evaluateSpoonSurfaceHeight } from "../geometry/sculptMeshEngine";
import { CncCalculatorInput, CncCalculationResult } from "./cncMachiningCalculator";
import { getWoodStructuralRecord } from "../materials/woodStructuralDataset";

export type GcodePassType = "rough" | "semi" | "finish" | "cutout";
export type GcodeMoveKind = "rapid" | "plunge" | "cut";
export type GcodeSequence = "A" | "B";

export interface GcodePassVisibility {
  rough: boolean;
  semi: boolean;
  finish: boolean;
  cutout: boolean;
  rapids: boolean;
  spindle: boolean;
}

export const DEFAULT_GCODE_PASS_VISIBILITY: GcodePassVisibility = {
  rough: true,
  semi: true,
  finish: true,
  cutout: true,
  rapids: true,
  spindle: true,
};

export interface GcodeMove {
  index: number;
  lineNo: number;
  pass: GcodePassType;
  kind: GcodeMoveKind;
  // Three.js world-space endpoints (spoon centered at midX, Y-up)
  x0: number;
  y0: number;
  z0: number;
  x1: number;
  y1: number;
  z1: number;
  // Controller CNC coordinates in mm (G54: X along spoon length, Y width, Z up from stock top)
  cncX: number;
  cncY: number;
  cncZ: number;
  feedMmMin: number;
  distanceMm: number;
  cumDistMm: number;
  cumTimeSec: number;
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
  moves: GcodeMove[];
  passSpans: GcodePassSpan[];
  headerLines: string[];
  footerLines: string[];
  totalLines: number;
  rapidCount: number;
  plungeCount: number;
  cutCount: number;
  totalDistMm: number;
  cutDistMm: number;
  estMinutes: number;
  zMinMm: number;
  zMaxMm: number;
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
  midX: number
): GcodeProgram {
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
  const safeClearanceMm = 6;
  const safeYWorld = isSeqB ? stockBottomY - safeClearanceMm : stockTopY + safeClearanceMm;
  const safeZMm = safeClearanceMm;

  // Helper converting world-space point (wx, wy, wz) into controller CNC mm (G54)
  // G54 X=0 at handle-left stock corner, Y=0 centered, Z=0 at top face of current setup
  const toCnc = (wx: number, wy: number, wz: number) => {
    const cncX = wx + midX + padX;
    const cncY = -wz;
    const cncZ = isSeqB ? stockBottomY - wy : wy - stockTopY;
    return { cncX, cncY, cncZ };
  };

  const roughFeed = Math.max(250, Math.round(cncInput.feedMmMin * 0.92));
  const plungeFeed = Math.max(120, Math.round(cncInput.feedMmMin * 0.38));
  const semiFeed = Math.max(250, Math.round(cncInput.feedMmMin * 0.95));
  const finishFeed = Math.max(200, Math.round(cncInput.feedMmMin));
  const cutoutFeed = Math.max(220, Math.round(cncInput.feedMmMin * 0.72));

  const headerLines = [
    `( SpoonGym - Generative spoon generator 3-Axis CNC )`,
    `( Sequence: ${sequence} - ${isSeqB ? "Mirrored Back Relief" : "Top Concave Bowl"} )`,
    `( Material: ${wood.name} | Bit: ${cncInput.toolDiameterMm.toFixed(2)}mm ${cncInput.flutes}F )`,
    `( Target Chipload: ${cncResult.effectiveChiploadMm.toFixed(4)}mm | Scallop: ${cncResult.scallopHeightUm}um )`,
    `( G54 Zero: X0 Left Stock Edge, Y0 Centerline, Z0 Stock Top )`,
    `G21 ; Metric mm`,
    `G90 ; Absolute coordinates`,
    `G17 ; XY plane`,
    `G0 Z${fmt(safeZMm)}`,
    `M3 S${Math.round(cncInput.rpm)} ; Spindle CW`,
    `G4 P2.0 ; Dwell for spindle ramp`,
  ];

  const footerLines = [
    `G0 Z${fmt(safeZMm + 4)}`,
    `M5 ; Spindle stop`,
    `G0 X0.00 Y0.00`,
    `M30 ; Program end`,
  ];

  const moves: GcodeMove[] = [];
  let lineNo = headerLines.length + 1;
  let curX = -midX - padX;
  let curY = safeYWorld;
  let curZ = 0;
  let cumDistMm = 0;
  let cumTimeSec = 0;
  let rapidCount = 0;
  let plungeCount = 0;
  let cutCount = 0;
  let zMinMm = 0;
  let zMaxMm = safeZMm;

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
    const dtSec = (dist / effSpeed) * 60;
    cumDistMm += dist;
    cumTimeSec += dtSec;

    if (kind === "rapid") rapidCount++;
    else if (kind === "plunge") plungeCount++;
    else cutCount++;

    const cmd = kind === "rapid" ? "G0" : "G1";
    const feedStr = kind === "rapid" ? "" : ` F${Math.round(effSpeed)}`;
    const cmt = comment ? ` ; ${comment}` : "";
    const gcodeText = `${cmd} X${fmt(cncX)} Y${fmt(cncY)} Z${fmt(cncZ)}${feedStr}${cmt}`;

    moves.push({
      index: moves.length,
      lineNo,
      pass,
      kind,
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

  const signY = isSeqB ? -1 : 1;

  // --- PASS 1: ROUGHING Z-LEVEL PERIMETER STEPS ---
  {
    const mark = beginPass();
    const levels = 3;
    const xStart = -midX - padX * 0.65;
    const xEnd = L - midX + padX * 0.65;
    const zHalfBase = halfWMax + padZ * 0.55;

    for (let l = 0; l < levels; l++) {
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
    }
    pushMove("rough", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Retract");
    endPass("rough", "1 · Rough", mark);
  }

  // --- PASS 2: SEMI-FINISH WATERLINE SWEEP (coarse 1.8mm allowance) ---
  {
    const mark = beginPass();
    const semiRows = 6;
    const segs = 22;
    const allowance = 1.9;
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
        if (i === 0) {
          if (r === 0) {
            pushMove("semi", "rapid", wx, safeYWorld, wz, RAPID_SPEED_MM_MIN, "Semi start");
            pushMove("semi", "plunge", wx, wy, wz, plungeFeed);
          } else {
            pushMove("semi", "cut", wx, wy, wz, semiFeed);
          }
        } else {
          pushMove("semi", "cut", wx, wy, wz, semiFeed);
        }
      }
    }
    pushMove("semi", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Retract");
    endPass("semi", "2 · Semi", mark);
  }

  // --- PASS 3: FINISH PROGRESSIVE 3D ZIGZAG RASTER ---
  {
    const mark = beginPass();
    const finishRows = Math.max(10, Math.min(26, Math.round(30 - cncInput.stepoverPct * 0.45)));
    const segs = 28;
    const clearance = 0.25;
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
        if (i === 0) {
          if (r === 0) {
            pushMove("finish", "rapid", wx, safeYWorld, wz, RAPID_SPEED_MM_MIN, "Finish raster");
            pushMove("finish", "plunge", wx, wy, wz, plungeFeed);
          } else {
            pushMove("finish", "cut", wx, wy, wz, finishFeed);
          }
        } else {
          pushMove("finish", "cut", wx, wy, wz, finishFeed);
        }
      }
    }
    pushMove("finish", "rapid", curX, safeYWorld, curZ, RAPID_SPEED_MM_MIN, "Retract");
    endPass("finish", "3 · Finish", mark);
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
    // Upper silhouette rim (+lateral)
    for (let i = 0; i <= halfSegs; i++) {
      const x = (i / halfSegs) * L;
      const s = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, surfSide);
      const lat = s.halfW + Math.max(1.2, cncInput.toolDiameterMm * 0.52);
      contourPts.push({ wx: x - midX, wz: -lat, wy: yBase });
    }
    // Lower silhouette rim (-lateral, return)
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
          // 3D triangular ramp gently slopes up & down reducing Z plunge tear-out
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
    }
    endPass("cutout", "4 · Cutout", mark);
  }

  const cutDistMm = moves.reduce(
    (acc, m) => (m.kind === "cut" || m.kind === "plunge" ? acc + m.distanceMm : acc),
    0
  );

  const gcodeText = [
    ...headerLines,
    ...moves.map((m) => m.gcodeText),
    ...footerLines,
  ].join("\n");

  return {
    sequence,
    moves,
    passSpans,
    headerLines,
    footerLines,
    totalLines: headerLines.length + moves.length + footerLines.length,
    rapidCount,
    plungeCount,
    cutCount,
    totalDistMm: Number(cumDistMm.toFixed(1)),
    cutDistMm: Number(cutDistMm.toFixed(1)),
    estMinutes: Number((cumTimeSec / 60).toFixed(1)),
    zMinMm: Number(zMinMm.toFixed(2)),
    zMaxMm: Number(zMaxMm.toFixed(2)),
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
      x: -midX - padX,
      y: isSeqB ? stockBottomY : stockTopY,
      z: 0,
    },
    safeZMm,
    rpm: Math.round(cncInput.rpm),
    toolDiaMm: cncInput.toolDiameterMm,
    woodName: wood.name,
    tabs,
    gcodeText,
  };
}

/**
 * Triggers browser download of the generated metric GRBL/LinuxCNC `.nc` G-code file.
 */
export function downloadGcodeFile(program: GcodeProgram, projectName = "spoon"): void {
  const safeName = projectName.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "") || "spoon";
  const filename = `${safeName}_seq${program.sequence}_3axis.nc`;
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
