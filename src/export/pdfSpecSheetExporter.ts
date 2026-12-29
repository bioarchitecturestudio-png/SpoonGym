import { jsPDF } from "jspdf";
import { CustomStockItem, DesignParameters, GeometryPath } from "../types/design";
import { evaluateSpoonSurfaceHeight } from "../geometry/sculptMeshEngine";
import {
  CNC_MACHINE_PRESETS,
  CNC_TOOL_PROFILES,
  CncCalculationResult,
  CncCalculatorInput,
} from "../analysis/cncMachiningCalculator";
import { SpoonFabricationMetrics } from "../analysis/spoonFabricationMetrics";
import { StressSimulationResult } from "../analysis/stressField3D";
import { WoodStructuralRecord } from "../materials/woodStructuralDataset";

export interface SpecSheetBundle {
  designName: string;
  params: DesignParameters;
  topGeometry?: GeometryPath;
  sectionT: number;
  stocks: CustomStockItem[];
  activeStock: CustomStockItem | null;
  allLocked: boolean;
  wood: WoodStructuralRecord;
  grainAngleDeg: number;
  cncInput: CncCalculatorInput;
  cncResult: CncCalculationResult | null;
  fabMetrics: SpoonFabricationMetrics;
  stressSim: StressSimulationResult | null;
}

export interface SchematicPalette {
  bg: string;
  ink: string;
  inkSoft: string;
  inkMuted: string;
  hair: string;
  accent: string;
  warn: string;
  ok: string;
  hatch: string;
  fill: string;
  stock: string;
  clamp: string;
}

export function getSchematicPalette(mode: "light" | "mineral" | "dark" | "print"): SchematicPalette {
  if (mode === "print") {
    return {
      bg: "#ffffff",
      ink: "#16202c",
      inkSoft: "#3a495c",
      inkMuted: "#64748b",
      hair: "rgba(22, 32, 44, 0.16)",
      accent: "#0b5f9e",
      warn: "#b42318",
      ok: "#0f766e",
      hatch: "rgba(22, 32, 44, 0.28)",
      fill: "rgba(22, 32, 44, 0.05)",
      stock: "rgba(71, 85, 105, 0.48)",
      clamp: "rgba(180, 120, 40, 0.65)",
    };
  }
  if (mode === "dark") {
    return {
      bg: "rgba(10, 18, 30, 0)",
      ink: "#e6eef8",
      inkSoft: "rgba(203, 224, 245, 0.8)",
      inkMuted: "rgba(148, 179, 212, 0.6)",
      hair: "rgba(125, 211, 252, 0.2)",
      accent: "#38bdf8",
      warn: "#fb7185",
      ok: "#34d399",
      hatch: "rgba(125, 211, 252, 0.36)",
      fill: "rgba(56, 189, 248, 0.1)",
      stock: "rgba(148, 163, 184, 0.42)",
      clamp: "rgba(245, 158, 11, 0.55)",
    };
  }
  if (mode === "mineral") {
    return {
      bg: "rgba(250, 246, 240, 0)",
      ink: "#261c17",
      inkSoft: "#54433a",
      inkMuted: "#7d6b61",
      hair: "rgba(48, 36, 29, 0.14)",
      accent: "#9b5b47",
      warn: "#a62b1f",
      ok: "#2f6b4e",
      hatch: "rgba(48, 36, 29, 0.28)",
      fill: "rgba(122, 82, 52, 0.07)",
      stock: "rgba(92, 74, 64, 0.4)",
      clamp: "rgba(155, 91, 71, 0.55)",
    };
  }
  return {
    bg: "rgba(255, 255, 255, 0)",
    ink: "#1c2735",
    inkSoft: "#425265",
    inkMuted: "#6c7b8c",
    hair: "rgba(30, 41, 59, 0.14)",
    accent: "#0266a8",
    warn: "#b42318",
    ok: "#0f766e",
    hatch: "rgba(28, 39, 53, 0.24)",
    fill: "rgba(28, 39, 53, 0.05)",
    stock: "rgba(71, 85, 105, 0.38)",
    clamp: "rgba(180, 115, 45, 0.55)",
  };
}

export interface OrthographicSample {
  lengthMm: number;
  bowlMaxHalfW: number;
  stockL: number;
  stockW: number;
  stockT: number;
  clampStyle: string;
  topStations: Array<{ x: number; halfW: number }>;
  sideStations: Array<{ x: number; yUpper: number; yLower: number; yRim: number }>;
  sideMinY: number;
  sideMaxY: number;
  frontPoints: Array<{ lat: number; yTop: number; yBot: number }>;
  frontHalfW: number;
  frontMinY: number;
  frontMaxY: number;
  sectionPoints: Array<{ lat: number; yTop: number; yBot: number }>;
  sectionX: number;
  sectionHalfW: number;
  sectionMinThick: number;
  sectionMaxThick: number;
  sectionDepthMm: number;
  sectionMinY: number;
  sectionMaxY: number;
}

export function sampleSpoonOrthographicViews(
  params: DesignParameters,
  topGeometry: GeometryPath | undefined,
  sectionT: number,
  activeStock: CustomStockItem | null
): OrthographicSample {
  const L = Math.max(80, params.overallLength || 220);
  const stockL = activeStock?.lengthMm ?? Math.round(L + 28);
  const stockW = activeStock?.widthMm ?? Math.round((params.bowlWidth || 48) + 24);
  const stockT = activeStock?.thicknessMm ?? Math.round(params.surfacePattern?.cncBlockThicknessMm || 32);
  const clampStyle = activeStock?.clampStyle ?? "corner_l";

  const topStations: Array<{ x: number; halfW: number }> = [];
  const sideStations: Array<{ x: number; yUpper: number; yLower: number; yRim: number }> = [];
  let bowlMaxHalfW = 0;
  let sideMinY = Infinity;
  let sideMaxY = -Infinity;

  const N = 48;
  for (let i = 0; i <= N; i++) {
    const x = Math.max(0.4, Math.min(L - 0.4, (i / N) * L));
    const sU = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, "upper");
    const sL = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, "lower");
    const hw = Math.max(0.5, sU.halfW);
    const sRim = evaluateSpoonSurfaceHeight(x, hw * 0.92, params, topGeometry, "upper");
    if (hw > bowlMaxHalfW) bowlMaxHalfW = hw;
    const yUp = Math.max(sU.y, sL.y);
    const yLo = Math.min(sU.y, sL.y);
    const yRim = Math.max(yUp, sRim.y);
    if (yLo < sideMinY) sideMinY = yLo;
    if (yRim > sideMaxY) sideMaxY = yRim;
    topStations.push({ x, halfW: hw });
    sideStations.push({ x, yUpper: yUp, yLower: yLo, yRim });
  }

  // Front View (end elevation envelope across the front bowl + whole spoon projection)
  const frontPoints: Array<{ lat: number; yTop: number; yBot: number }> = [];
  const frontHalfW = Math.max(8, bowlMaxHalfW);
  const FN = 36;
  let frontMinY = Infinity;
  let frontMaxY = -Infinity;
  for (let i = 0; i <= FN; i++) {
    const u = -1 + (i / FN) * 2;
    const lat = u * frontHalfW;
    let maxY = -Infinity;
    let minY = Infinity;
    for (let s = 0; s <= 16; s++) {
      const sx = (0.04 + (s / 16) * 0.9) * L;
      const hw = evaluateSpoonSurfaceHeight(sx, 0, params, topGeometry, "upper").halfW;
      if (Math.abs(lat) > hw + 0.5) continue;
      const clampedLat = Math.max(-hw, Math.min(hw, lat));
      const eU = evaluateSpoonSurfaceHeight(sx, clampedLat, params, topGeometry, "upper");
      const eL = evaluateSpoonSurfaceHeight(sx, clampedLat, params, topGeometry, "lower");
      maxY = Math.max(maxY, eU.y, eL.y);
      minY = Math.min(minY, eU.y, eL.y);
    }
    if (!Number.isFinite(maxY)) {
      maxY = 0;
      minY = 0;
    }
    if (minY < frontMinY) frontMinY = minY;
    if (maxY > frontMaxY) frontMaxY = maxY;
    frontPoints.push({ lat, yTop: maxY, yBot: minY });
  }

  // Live Cross-Section A–A at sectionT
  const clampedT = Math.max(0.03, Math.min(0.97, sectionT));
  const sectionX = clampedT * L;
  const centerTop = evaluateSpoonSurfaceHeight(sectionX, 0, params, topGeometry, "upper");
  const sectionHalfW = Math.max(3, centerTop.halfW);
  const sectionPoints: Array<{ lat: number; yTop: number; yBot: number }> = [];
  let sectionMinThick = Infinity;
  let sectionMaxThick = 0;
  let sectionMinY = Infinity;
  let sectionMaxY = -Infinity;
  const SN = 40;
  for (let i = 0; i <= SN; i++) {
    const u = -1 + (i / SN) * 2;
    const lat = u * sectionHalfW;
    const eU = evaluateSpoonSurfaceHeight(sectionX, lat, params, topGeometry, "upper");
    const eL = evaluateSpoonSurfaceHeight(sectionX, lat, params, topGeometry, "lower");
    const yTop = Math.max(eU.y, eL.y);
    const yBot = Math.min(eU.y, eL.y);
    const th = yTop - yBot;
    if (Math.abs(u) < 0.86 && th < sectionMinThick) sectionMinThick = th;
    if (th > sectionMaxThick) sectionMaxThick = th;
    if (yBot < sectionMinY) sectionMinY = yBot;
    if (yTop > sectionMaxY) sectionMaxY = yTop;
    sectionPoints.push({ lat, yTop, yBot });
  }
  const rimTop = evaluateSpoonSurfaceHeight(sectionX, sectionHalfW * 0.94, params, topGeometry, "upper");
  const sectionDepthMm = Math.max(0, rimTop.y - centerTop.y);

  return {
    lengthMm: L,
    bowlMaxHalfW,
    stockL,
    stockW,
    stockT,
    clampStyle,
    topStations,
    sideStations,
    sideMinY: Number.isFinite(sideMinY) ? sideMinY : -5,
    sideMaxY: Number.isFinite(sideMaxY) ? sideMaxY : 5,
    frontPoints,
    frontHalfW,
    frontMinY: Number.isFinite(frontMinY) ? frontMinY : -5,
    frontMaxY: Number.isFinite(frontMaxY) ? frontMaxY : 5,
    sectionPoints,
    sectionX,
    sectionHalfW,
    sectionMinThick: Number.isFinite(sectionMinThick) ? sectionMinThick : 0,
    sectionMaxThick,
    sectionDepthMm,
    sectionMinY: Number.isFinite(sectionMinY) ? sectionMinY : -5,
    sectionMaxY: Number.isFinite(sectionMaxY) ? sectionMaxY : 5,
  };
}

function drawArrow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  ang: number,
  size: number,
  color: string
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-size, -size * 0.36);
  ctx.lineTo(-size, size * 0.36);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

const MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace";

export function drawTopViewSchematic(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sample: OrthographicSample,
  grainAngleDeg: number,
  pal: SchematicPalette,
  labelScale = 1
): void {
  if (pal.bg && !pal.bg.endsWith(", 0)")) {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  const padX = 24 * labelScale;
  const padTop = 22 * labelScale;
  const padBot = 24 * labelScale;
  const worldW = Math.max(sample.stockL, sample.lengthMm) + 18;
  const worldH = Math.max(sample.stockW, sample.bowlMaxHalfW * 2) + 16;
  const s = Math.min((w - padX * 2) / worldW, (h - padTop - padBot) / worldH);
  const cx = w * 0.5;
  const cy = padTop + (h - padTop - padBot) * 0.5;
  const toX = (x: number) => cx + (x - sample.lengthMm * 0.5) * s;
  const toY = (z: number) => cy + z * s;

  // Title tag
  ctx.font = `700 ${9 * labelScale}px ${MONO}`;
  ctx.fillStyle = pal.inkMuted;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("TOP · PLAN", 8 * labelScale, 6 * labelScale);

  // Stock dashed rectangle
  const sx = cx - sample.stockL * 0.5 * s;
  const sy = cy - sample.stockW * 0.5 * s;
  ctx.save();
  ctx.strokeStyle = pal.stock;
  ctx.lineWidth = 1.0 * labelScale;
  ctx.setLineDash([4 * labelScale, 3 * labelScale]);
  ctx.strokeRect(sx, sy, sample.stockL * s, sample.stockW * s);
  ctx.restore();

  // Clamp footprints if enabled
  if (sample.clampStyle !== "none") {
    ctx.save();
    ctx.strokeStyle = pal.clamp;
    ctx.fillStyle = pal.clamp;
    ctx.globalAlpha = 0.25;
    const cw = 12 * s;
    const ch = 6 * s;
    const pts: Array<[number, number]> = [
      [sx + 8 * s, sy - ch * 0.3],
      [sx + sample.stockL * s - 8 * s - cw, sy - ch * 0.3],
      [sx + 8 * s, sy + sample.stockW * s - ch * 0.7],
      [sx + sample.stockL * s - 8 * s - cw, sy + sample.stockW * s - ch * 0.7],
    ];
    for (const [cxp, cyp] of pts) {
      ctx.fillRect(cxp, cyp, cw, ch);
      ctx.globalAlpha = 0.75;
      ctx.lineWidth = 0.8 * labelScale;
      ctx.strokeRect(cxp, cyp, cw, ch);
      ctx.globalAlpha = 0.25;
    }
    ctx.restore();
  }

  // Grain angle subtle dashed guide lines
  if (Math.abs(grainAngleDeg) > 0.5 || true) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(sx, sy, sample.stockL * s, sample.stockW * s);
    ctx.clip();
    const rad = (grainAngleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    ctx.strokeStyle = pal.hair;
    ctx.lineWidth = 0.75 * labelScale;
    for (let d = -worldW; d <= worldW; d += 18) {
      const gx = cx + -sin * d * s;
      const gy = cy + cos * d * s;
      const len = worldW * s;
      ctx.beginPath();
      ctx.moveTo(gx - cos * len, gy - sin * len);
      ctx.lineTo(gx + cos * len, gy + sin * len);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Centerline CL
  ctx.save();
  ctx.strokeStyle = pal.hair;
  ctx.lineWidth = 0.9 * labelScale;
  ctx.setLineDash([7 * labelScale, 3 * labelScale, 1.5 * labelScale, 3 * labelScale]);
  ctx.beginPath();
  ctx.moveTo(sx - 6 * labelScale, cy);
  ctx.lineTo(sx + sample.stockL * s + 6 * labelScale, cy);
  ctx.stroke();
  ctx.restore();

  // Spoon Top Outline
  ctx.beginPath();
  sample.topStations.forEach((st, i) => {
    const px = toX(st.x);
    const py = toY(-st.halfW);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  for (let i = sample.topStations.length - 1; i >= 0; i--) {
    const st = sample.topStations[i];
    ctx.lineTo(toX(st.x), toY(st.halfW));
  }
  ctx.closePath();
  ctx.fillStyle = pal.fill;
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.5 * labelScale;
  ctx.stroke();

  // Cut Section Line A–A
  const cutX = toX(sample.sectionX);
  ctx.save();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.2 * labelScale;
  ctx.setLineDash([5 * labelScale, 2.5 * labelScale]);
  ctx.beginPath();
  ctx.moveTo(cutX, sy - 6 * labelScale);
  ctx.lineTo(cutX, sy + sample.stockW * s + 6 * labelScale);
  ctx.stroke();
  ctx.restore();
  ctx.font = `700 ${8 * labelScale}px ${MONO}`;
  ctx.fillStyle = pal.accent;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText("A", cutX, sy - 7 * labelScale);

  // Dimension: Overall Length L
  const dimY = h - 10 * labelScale;
  const x0 = toX(0);
  const x1 = toX(sample.lengthMm);
  ctx.strokeStyle = pal.inkSoft;
  ctx.lineWidth = 0.8 * labelScale;
  ctx.beginPath();
  ctx.moveTo(x0, dimY);
  ctx.lineTo(x1, dimY);
  ctx.stroke();
  drawArrow(ctx, x0, dimY, Math.PI, 4.5 * labelScale, pal.inkSoft);
  drawArrow(ctx, x1, dimY, 0, 4.5 * labelScale, pal.inkSoft);
  ctx.font = `600 ${8.5 * labelScale}px ${MONO}`;
  ctx.fillStyle = pal.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(`L ${sample.lengthMm.toFixed(0)} · W ${(sample.bowlMaxHalfW * 2).toFixed(0)}`, cx, dimY - 2 * labelScale);
}

export function drawSideViewSchematic(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sample: OrthographicSample,
  pal: SchematicPalette,
  labelScale = 1
): void {
  if (pal.bg && !pal.bg.endsWith(", 0)")) {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  const padX = 24 * labelScale;
  const padTop = 22 * labelScale;
  const padBot = 24 * labelScale;
  const worldW = Math.max(sample.stockL, sample.lengthMm) + 18;
  const worldH = Math.max(sample.stockT, sample.sideMaxY - sample.sideMinY) + 16;
  const s = Math.min((w - padX * 2) / worldW, (h - padTop - padBot) / worldH);
  const cx = w * 0.5;
  const cy = padTop + (h - padTop - padBot) * 0.52;
  const toX = (x: number) => cx + (x - sample.lengthMm * 0.5) * s;
  const toY = (y: number) => cy - y * s;

  ctx.font = `700 ${9 * labelScale}px ${MONO}`;
  ctx.fillStyle = pal.inkMuted;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("SIDE · ELEVATION", 8 * labelScale, 6 * labelScale);

  // Stock side dashed box
  const sx = cx - sample.stockL * 0.5 * s;
  const sy = toY(sample.stockT * 0.5);
  ctx.save();
  ctx.strokeStyle = pal.stock;
  ctx.lineWidth = 1.0 * labelScale;
  ctx.setLineDash([4 * labelScale, 3 * labelScale]);
  ctx.strokeRect(sx, sy, sample.stockL * s, sample.stockT * s);
  ctx.restore();

  // Outer rim silhouette (dashed behind cavity dip)
  ctx.save();
  ctx.strokeStyle = pal.inkMuted;
  ctx.lineWidth = 0.9 * labelScale;
  ctx.setLineDash([3 * labelScale, 2 * labelScale]);
  ctx.beginPath();
  sample.sideStations.forEach((st, i) => {
    const px = toX(st.x);
    const py = toY(st.yRim);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();
  ctx.restore();

  // Centerline longitudinal slice fill
  ctx.beginPath();
  sample.sideStations.forEach((st, i) => {
    const px = toX(st.x);
    const py = toY(st.yUpper);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  for (let i = sample.sideStations.length - 1; i >= 0; i--) {
    const st = sample.sideStations[i];
    ctx.lineTo(toX(st.x), toY(st.yLower));
  }
  ctx.closePath();
  ctx.fillStyle = pal.fill;
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.5 * labelScale;
  ctx.stroke();

  // Cut Section Marker A–A
  const cutX = toX(sample.sectionX);
  ctx.save();
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.2 * labelScale;
  ctx.setLineDash([5 * labelScale, 2.5 * labelScale]);
  ctx.beginPath();
  ctx.moveTo(cutX, sy - 6 * labelScale);
  ctx.lineTo(cutX, sy + sample.stockT * s + 6 * labelScale);
  ctx.stroke();
  ctx.restore();

  ctx.font = `600 ${8.5 * labelScale}px ${MONO}`;
  ctx.fillStyle = pal.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(
    `H ${(sample.sideMaxY - sample.sideMinY).toFixed(1)} · BLANK ${sample.stockT}`,
    cx,
    h - 10 * labelScale
  );
}

export function drawFrontViewSchematic(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sample: OrthographicSample,
  pal: SchematicPalette,
  labelScale = 1
): void {
  if (pal.bg && !pal.bg.endsWith(", 0)")) {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  const padX = 24 * labelScale;
  const padTop = 22 * labelScale;
  const padBot = 24 * labelScale;
  const worldW = Math.max(sample.stockW, sample.frontHalfW * 2) + 14;
  const worldH = Math.max(sample.stockT, sample.frontMaxY - sample.frontMinY) + 14;
  const s = Math.min((w - padX * 2) / worldW, (h - padTop - padBot) / worldH);
  const cx = w * 0.5;
  const cy = padTop + (h - padTop - padBot) * 0.52;
  const toX = (lat: number) => cx + lat * s;
  const toY = (y: number) => cy - y * s;

  ctx.font = `700 ${9 * labelScale}px ${MONO}`;
  ctx.fillStyle = pal.inkMuted;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("FRONT · END", 8 * labelScale, 6 * labelScale);

  // Stock end dashed rect
  ctx.save();
  ctx.strokeStyle = pal.stock;
  ctx.lineWidth = 1.0 * labelScale;
  ctx.setLineDash([4 * labelScale, 3 * labelScale]);
  ctx.strokeRect(
    cx - sample.stockW * 0.5 * s,
    toY(sample.stockT * 0.5),
    sample.stockW * s,
    sample.stockT * s
  );
  ctx.restore();

  // Projected centerline
  ctx.save();
  ctx.strokeStyle = pal.hair;
  ctx.lineWidth = 0.8 * labelScale;
  ctx.setLineDash([6 * labelScale, 3 * labelScale, 1.5 * labelScale, 3 * labelScale]);
  ctx.beginPath();
  ctx.moveTo(cx, padTop);
  ctx.lineTo(cx, h - padBot + 4 * labelScale);
  ctx.stroke();
  ctx.restore();

  // Front envelope silhouette
  ctx.beginPath();
  sample.frontPoints.forEach((pt, i) => {
    const px = toX(pt.lat);
    const py = toY(pt.yTop);
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  for (let i = sample.frontPoints.length - 1; i >= 0; i--) {
    const pt = sample.frontPoints[i];
    ctx.lineTo(toX(pt.lat), toY(pt.yBot));
  }
  ctx.closePath();
  ctx.fillStyle = pal.fill;
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 1.5 * labelScale;
  ctx.stroke();

  ctx.font = `600 ${8.5 * labelScale}px ${MONO}`;
  ctx.fillStyle = pal.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.fillText(
    `W ${(sample.frontHalfW * 2).toFixed(1)} · H ${(sample.frontMaxY - sample.frontMinY).toFixed(1)}`,
    cx,
    h - 10 * labelScale
  );
}

export function drawSectionViewSchematic(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  sample: OrthographicSample,
  sectionT: number,
  pal: SchematicPalette,
  labelScale = 1
): void {
  if (pal.bg && !pal.bg.endsWith(", 0)")) {
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.clearRect(0, 0, w, h);
  }

  const padX = 24 * labelScale;
  const padTop = 22 * labelScale;
  const padBot = 24 * labelScale;
  const worldW = Math.max(sample.stockW, sample.sectionHalfW * 2) + 14;
  const worldH = Math.max(sample.stockT, sample.sectionMaxY - sample.sectionMinY) + 14;
  const s = Math.min((w - padX * 2) / worldW, (h - padTop - padBot) / worldH);
  const cx = w * 0.5;
  const cy = padTop + (h - padTop - padBot) * 0.52;
  const toX = (lat: number) => cx + lat * s;
  const toY = (y: number) => cy - y * s;

  ctx.font = `700 ${9 * labelScale}px ${MONO}`;
  ctx.fillStyle = pal.accent;
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText(`SEC A–A · ${Math.round(sectionT * 100)}%`, 8 * labelScale, 6 * labelScale);

  // Ghost stock cross-section
  ctx.save();
  ctx.strokeStyle = pal.stock;
  ctx.lineWidth = 1.0 * labelScale;
  ctx.setLineDash([4 * labelScale, 3 * labelScale]);
  ctx.strokeRect(
    cx - sample.stockW * 0.5 * s,
    toY(sample.stockT * 0.5),
    sample.stockW * s,
    sample.stockT * s
  );
  ctx.restore();

  const trace = () => {
    ctx.beginPath();
    sample.sectionPoints.forEach((pt, i) => {
      const px = toX(pt.lat);
      const py = toY(pt.yTop);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    for (let i = sample.sectionPoints.length - 1; i >= 0; i--) {
      const pt = sample.sectionPoints[i];
      ctx.lineTo(toX(pt.lat), toY(pt.yBot));
    }
    ctx.closePath();
  };

  // Clipped 45° ANSI straight parallel hatch
  ctx.save();
  trace();
  ctx.fillStyle = pal.fill;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = pal.hatch;
  ctx.lineWidth = 0.9 * labelScale;
  const step = 6 * labelScale;
  for (let d = -w - h; d < w + h; d += step) {
    ctx.beginPath();
    ctx.moveTo(d, h);
    ctx.lineTo(d + h, 0);
    ctx.stroke();
  }
  ctx.restore();

  trace();
  const isThin = sample.sectionMinThick < 2.2;
  ctx.strokeStyle = isThin ? pal.warn : pal.ink;
  ctx.lineWidth = 1.7 * labelScale;
  ctx.stroke();

  ctx.font = `600 ${8.5 * labelScale}px ${MONO}`;
  ctx.fillStyle = isThin ? pal.warn : pal.ink;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  const depthTag = sample.sectionDepthMm > 0.4 ? ` · d ${sample.sectionDepthMm.toFixed(1)}` : "";
  ctx.fillText(
    `W ${(sample.sectionHalfW * 2).toFixed(1)} · t ${sample.sectionMinThick.toFixed(1)}${depthTag}`,
    cx,
    h - 10 * labelScale
  );
}

/**
 * Generates and downloads a single landscape A4 architectural CAD drawing sheet PDF
 * containing all 4 live orthographic/section schematic views (Top, Side, Front, Section A–A)
 * plus complete Material, Hankinson Strength, CNC Fabrication, and Stock/Clamp Setup tables.
 */
export function exportSpecSheetPdf(bundle: SpecSheetBundle): string {
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const PW = 297;
  const PH = 210;
  const M = 10;

  const sample = sampleSpoonOrthographicViews(
    bundle.params,
    bundle.topGeometry,
    bundle.sectionT,
    bundle.activeStock
  );
  const pal = getSchematicPalette("print");

  // White cotton drafting sheet border
  doc.setFillColor(255, 255, 255);
  doc.rect(0, 0, PW, PH, "F");
  doc.setDrawColor(22, 32, 44);
  doc.setLineWidth(0.45);
  doc.rect(M, M, PW - M * 2, PH - M * 2);
  doc.setLineWidth(0.18);
  doc.setDrawColor(100, 116, 139);
  doc.rect(M + 1.5, M + 1.5, PW - (M + 1.5) * 2, PH - (M + 1.5) * 2);

  // Header strip
  const hdrY = M + 13;
  doc.setFillColor(11, 95, 158);
  doc.rect(M + 5, M + 4.5, 1.4, 6.2, "F");
  doc.setFont("courier", "bold");
  doc.setFontSize(12);
  doc.setTextColor(22, 32, 44);
  doc.text("SPOONGYM  ·  FABRICATION & CAD SPECIFICATION SHEET", M + 9, M + 9.2);

  const originCode = bundle.activeStock?.originCode ?? "G54";
  const dateStr = new Date().toISOString().slice(0, 10);
  doc.setFont("courier", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `${bundle.wood.name.toUpperCase()} (${bundle.wood.botanicalName})  ·  ORIGIN ${originCode}  ·  ${
      bundle.allLocked ? "CLAMPS LOCKED" : "CLAMPS UNLOCKED"
    }  ·  ${dateStr}`,
    PW - M - 5,
    M + 9,
    { align: "right" }
  );

  doc.setDrawColor(180, 192, 206);
  doc.setLineWidth(0.2);
  doc.line(M + 4, hdrY, PW - M - 4, hdrY);

  // Render crisp 3× resolution schematic canvases onto the left 2×2 drawing zone
  const renderCanvas = (
    draw: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void,
    cw: number,
    ch: number
  ): string => {
    const c = document.createElement("canvas");
    c.width = cw;
    c.height = ch;
    const ctx = c.getContext("2d")!;
    draw(ctx, cw, ch);
    return c.toDataURL("image/png");
  };

  const gridX = M + 4;
  const gridY = hdrY + 3.5;
  const cellW = 92;
  const cellH = 62;
  const gap = 3.5;

  const views: Array<{
    col: number;
    row: number;
    url: string;
  }> = [
    {
      col: 0,
      row: 0,
      url: renderCanvas(
        (ctx, cw, ch) => drawTopViewSchematic(ctx, cw, ch, sample, bundle.grainAngleDeg, pal, 2.2),
        920,
        620
      ),
    },
    {
      col: 1,
      row: 0,
      url: renderCanvas(
        (ctx, cw, ch) => drawSideViewSchematic(ctx, cw, ch, sample, pal, 2.2),
        920,
        620
      ),
    },
    {
      col: 0,
      row: 1,
      url: renderCanvas(
        (ctx, cw, ch) => drawFrontViewSchematic(ctx, cw, ch, sample, pal, 2.2),
        920,
        620
      ),
    },
    {
      col: 1,
      row: 1,
      url: renderCanvas(
        (ctx, cw, ch) => drawSectionViewSchematic(ctx, cw, ch, sample, bundle.sectionT, pal, 2.2),
        920,
        620
      ),
    },
  ];

  for (const v of views) {
    const vx = gridX + v.col * (cellW + gap);
    const vy = gridY + v.row * (cellH + gap);
    doc.setDrawColor(196, 205, 216);
    doc.setLineWidth(0.2);
    doc.rect(vx, vy, cellW, cellH);
    doc.addImage(v.url, "PNG", vx + 0.5, vy + 0.5, cellW - 1, cellH - 1);
  }

  // Right Specification Column
  const specX = gridX + cellW * 2 + gap + 5;
  const specW = PW - M - 4 - specX;

  const drawHeading = (title: string, y: number) => {
    doc.setFont("courier", "bold");
    doc.setFontSize(8);
    doc.setTextColor(11, 95, 158);
    doc.text(title, specX, y);
    doc.setDrawColor(22, 32, 44);
    doc.setLineWidth(0.3);
    doc.line(specX, y + 1.4, specX + specW, y + 1.4);
  };

  const drawRow = (label: string, val: string, y: number) => {
    doc.setFont("courier", "normal");
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    doc.text(label, specX, y);
    doc.setFont("courier", "bold");
    doc.setTextColor(22, 32, 44);
    doc.text(val, specX + specW, y, { align: "right" });
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.12);
    doc.line(specX, y + 1.6, specX + specW, y + 1.6);
  };

  const grainRet = bundle.stressSim?.grainStrength.retentionPct ?? 100;
  const effMor = bundle.stressSim?.grainStrength.effMorMpa ?? bundle.wood.morMpa;
  const peakStress = bundle.stressSim?.peakVonMisesMpa ?? 0;
  const sf = peakStress > 0.05 ? effMor / peakStress : 99;

  let ry = gridY + 4;
  drawHeading("MATERIAL  ·  HANKINSON ANISOTROPIC", ry);
  ry += 5.5;
  drawRow("Species", bundle.wood.shortName, ry); ry += 5;
  drawRow("Density (12% MC)", `${bundle.wood.densityKgM3} kg/m³`, ry); ry += 5;
  drawRow("Janka Hardness", `${bundle.wood.jankaLbf} lbf`, ry); ry += 5;
  drawRow("Long. Modulus E_L", `${bundle.wood.moeLongGpa.toFixed(1)} GPa`, ry); ry += 5;
  drawRow("Grain Angle", `${bundle.grainAngleDeg >= 0 ? "+" : ""}${bundle.grainAngleDeg.toFixed(0)}°`, ry); ry += 5;
  drawRow("Effective MOR", `${effMor.toFixed(1)} MPa (${Math.round(grainRet)}%)`, ry); ry += 5;
  drawRow("Peak Bending Stress", `${peakStress.toFixed(1)} MPa`, ry); ry += 5;
  drawRow("Safety Factor", sf >= 50 ? "50+×" : `${sf.toFixed(2)}×`, ry); ry += 5;
  drawRow("Finish Grit", bundle.wood.recommendedFinishGrit, ry); ry += 8;

  const toolProfile = CNC_TOOL_PROFILES[bundle.cncInput.toolType];
  const machine = CNC_MACHINE_PRESETS[bundle.cncInput.machineId];
  const stickout =
    bundle.activeStock?.machining?.stickoutMm ?? bundle.cncInput.stickoutMm ?? 22;

  drawHeading("FABRICATION  ·  3-AXIS CNC", ry);
  ry += 5.5;
  drawRow("Machine Class", machine.shortName, ry); ry += 5;
  drawRow("Work Offset", originCode, ry); ry += 5;
  drawRow("Blank (L×W×T)", `${sample.stockL}×${sample.stockW}×${sample.stockT} mm`, ry); ry += 5;
  drawRow("Clamp Style", sample.clampStyle.replace("_", " ").toUpperCase(), ry); ry += 5;
  drawRow("Cutter", `Ø${bundle.cncInput.toolDiameterMm.toFixed(2)} ${toolProfile.shortLabel}`, ry); ry += 5;
  drawRow("Flutes / Stickout", `${bundle.cncInput.flutes}F · ${stickout} mm`, ry); ry += 5;
  drawRow("Spindle / Feed", `${bundle.cncInput.rpm.toLocaleString()} RPM · ${bundle.cncInput.feedMmMin} mm/m`, ry); ry += 5;
  drawRow(
    "Stepover / Scallop",
    `${bundle.cncInput.stepoverPct}% · ${bundle.cncResult ? `${bundle.cncResult.scallopHeightUm.toFixed(1)} µm` : "—"}`,
    ry
  ); ry += 5;
  drawRow(
    "Est. Cycle Time",
    bundle.cncResult ? `${bundle.cncResult.estTotalMinutes.toFixed(1)} min` : "—",
    ry
  ); ry += 5;
  drawRow(
    "Tool Deflection",
    bundle.cncResult ? `${bundle.cncResult.toolDeflectionMm.toFixed(3)} mm` : "—",
    ry
  ); ry += 5;
  drawRow(
    "Mass / Volume",
    `${bundle.fabMetrics.massGrams.toFixed(0)} g · ${bundle.fabMetrics.volumeCm3.toFixed(1)} cm³`,
    ry
  );

  // Bottom Stock & Clamp Setup Schedule Table (spans full width below 2×2 views)
  const tblY = gridY + cellH * 2 + gap + 6;
  const tblW = PW - (M + 4) * 2;
  doc.setFont("courier", "bold");
  doc.setFontSize(8);
  doc.setTextColor(11, 95, 158);
  doc.text("STOCK & CLAMP FIXTURE SCHEDULE (G54–G59)", gridX, tblY);
  doc.setDrawColor(22, 32, 44);
  doc.setLineWidth(0.3);
  doc.line(gridX, tblY + 1.4, gridX + tblW, tblY + 1.4);

  let sy = tblY + 5.5;
  doc.setFontSize(6.8);
  doc.setTextColor(71, 85, 105);
  const cols = [0, 18, 66, 104, 148, 190, 232];
  doc.text("ORIGIN", gridX + cols[0], sy);
  doc.text("NAME", gridX + cols[1], sy);
  doc.text("SPECIES", gridX + cols[2], sy);
  doc.text("BLANK L×W×T", gridX + cols[3], sy);
  doc.text("OFFSET X / Z / ROT", gridX + cols[4], sy);
  doc.text("CLAMP", gridX + cols[5], sy);
  doc.text("LOCK", gridX + cols[6], sy);
  sy += 1.4;
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.15);
  doc.line(gridX, sy, gridX + tblW, sy);
  sy += 4;

  doc.setFont("courier", "normal");
  doc.setTextColor(22, 32, 44);
  const listed = bundle.stocks.slice(0, 6);
  for (const st of listed) {
    const isLk = Boolean(st.locked || bundle.allLocked);
    doc.text(`${st.originCode ?? "G54"}${st.isActive ? "*" : ""}`, gridX + cols[0], sy);
    doc.text(st.name.slice(0, 22), gridX + cols[1], sy);
    doc.text(st.woodId.replace("wood_", "").toUpperCase(), gridX + cols[2], sy);
    doc.text(`${st.lengthMm}×${st.widthMm}×${st.thicknessMm} mm`, gridX + cols[3], sy);
    doc.text(`${st.offsetX} / ${st.offsetZ} mm · ${st.rotationDeg}°`, gridX + cols[4], sy);
    doc.text(st.clampStyle.replace("_", " ").toUpperCase(), gridX + cols[5], sy);
    doc.text(isLk ? "LOCKED" : "FREE", gridX + cols[6], sy);
    sy += 4.5;
  }

  // Footer
  doc.setFont("courier", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(100, 116, 139);
  doc.text(
    `ISO-2768-M · UNITS: MM / MPa / MIN · DESIGN: ${bundle.designName} · SECTION A–A AT X=${sample.sectionX.toFixed(1)} MM (${Math.round(bundle.sectionT * 100)}%)`,
    M + 4,
    PH - M - 3
  );
  doc.text("SPOONGYM LIVE CAD/CAM EXPORT", PW - M - 4, PH - M - 3, { align: "right" });

  const safeWood = bundle.wood.shortName.toLowerCase().replace(/[^a-z0-9]+/g, "_");
  const filename = `SpoonGym_SpecSheet_${originCode}_${safeWood}.pdf`;
  doc.save(filename);
  return filename;
}
