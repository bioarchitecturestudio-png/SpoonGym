import * as THREE from "three";
import {
  DesignParameters,
  GeometryPath,
  HandleCustomization,
} from "../types/design";
import { evaluateSpoonSurfaceHeight } from "./sculptMeshEngine";

export type EngravingRegion = "handle" | "head" | "auto";
export type EngravingSurface = "upper" | "lower";
export type VectorPresetId =
  | "none"
  | "leaf"
  | "wheat"
  | "diamond"
  | "wave"
  | "compass"
  | "custom_svg";

export interface BestCarvingPlaneResult {
  region: "handle" | "head";
  surface: EngravingSurface;
  xCenter: number; // mm from spoon tip (same coords as evaluateSpoonSurfaceHeight)
  uCenter: number; // 0..1 normalized station
  ySurface: number; // vertical surface height at center (mm)
  yCenterLat: number; // lateral centerline coordinate (mm)
  pitchDeg: number; // longitudinal slope angle in degrees
  flatLengthMm: number; // usable low-curvature engraving length (mm)
  flatWidthMm: number; // usable safe width inside edges (mm)
  slopeAbsDeg: number; // |pitchDeg|
  curvatureScore: number; // lower = flatter
  flatnessLabel: string; // e.g. "Flat · Ideal" | "Gentle Curve" | "Curved"
  normal: { x: number; y: number; z: number };
}

export interface CarvingFitAudit {
  fits: boolean;
  overflowMm: number;
  estimatedTextWidthMm: number;
  availableLengthMm: number;
  availableWidthMm: number;
  fillRatio: number;
  reason: string;
}

export const VECTOR_PRESETS: Array<{
  id: VectorPresetId;
  label: string;
}> = [
  { id: "none", label: "None" },
  { id: "leaf", label: "Botanical Leaf" },
  { id: "wheat", label: "Wheat Sprig" },
  { id: "diamond", label: "Atelier Diamond" },
  { id: "wave", label: "Contour Wave" },
  { id: "compass", label: "Grain Compass" },
];

export const DEFAULT_HANDLE_CUSTOMIZATION: HandleCustomization = {
  enabled: false,
  text: "STUDIO · 01",
  technique: "carved",
  fontId: "font_playfair",
  fontFamily: "'Playfair Display', Georgia, serif",
  fontSizeMm: 5.2,
  letterSpacingMm: 0.9,
  alignment: "center",
  verticalAlign: "center",
  zone: "mid_handle",
  offsetX: 0,
  offsetY: 0,
  rotationDeg: 0,
  carveDepthMm: 0.85,
  charFinish: "charred_black",
  isUppercase: true,
  isItalic: false,
  isBold: false,
  targetRegion: "handle",
  surfaceSide: "upper",
  autoBestPlane: true,
  contentType: "text",
  vectorPreset: "none",
  showPlaneGuide: false,
};

/**
 * Evaluates curvature, slope, and available width across the handle or head
 * to locate the best flat plane zone for CNC V-bit carving or laser engraving.
 */
export function findBestCarvingPlane(
  params: DesignParameters,
  topGeometry: GeometryPath | undefined,
  targetRegion: EngravingRegion = "handle",
  surface: EngravingSurface = "upper"
): BestCarvingPlaneResult {
  const L = Math.max(80, params.overallLength || 220);
  const bowlL = Math.min(params.bowlLength || 68, L * 0.62);
  const neckTrans = Math.min(38, L * 0.22);
  const neckEnd = bowlL + neckTrans;

  const evaluateRegion = (reg: "handle" | "head"): BestCarvingPlaneResult => {
    const startX =
      reg === "handle"
        ? Math.min(L - 22, neckEnd + 10)
        : Math.max(10, bowlL * 0.2);
    const endX =
      reg === "handle"
        ? Math.max(startX + 12, L - 16)
        : Math.max(startX + 12, bowlL * 0.82);

    const step = 3.0;
    const dx = 2.5;
    let bestScore = -Infinity;
    let best: BestCarvingPlaneResult | null = null;

    for (let x = startX; x <= endX; x += step) {
      const c = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, surface);
      const l = evaluateSpoonSurfaceHeight(x - dx, 0, params, topGeometry, surface);
      const r = evaluateSpoonSurfaceHeight(x + dx, 0, params, topGeometry, surface);
      const l2 = evaluateSpoonSurfaceHeight(x - dx * 3, 0, params, topGeometry, surface);
      const r2 = evaluateSpoonSurfaceHeight(x + dx * 3, 0, params, topGeometry, surface);

      const dydx = (r.y - l.y) / (2 * dx);
      const d2ydx2 = (r.y - 2 * c.y + l.y) / (dx * dx);
      const macroCurve = Math.abs((r2.y - 2 * c.y + l2.y) / (dx * 3 * dx * 3));
      const slopeDeg = (Math.atan(dydx) * 180) / Math.PI;
      const absSlope = Math.abs(slopeDeg);

      // Lateral crown flatness check
      const edgeOffset = Math.max(1.5, c.halfW * 0.55);
      const sideA = evaluateSpoonSurfaceHeight(x, edgeOffset, params, topGeometry, surface);
      const sideB = evaluateSpoonSurfaceHeight(x, -edgeOffset, params, topGeometry, surface);
      const lateralDelta = Math.abs((sideA.y + sideB.y) * 0.5 - c.y);

      const safeWidthMm = Math.max(6, c.halfW * 2 * (reg === "handle" ? 0.72 : 0.62));
      const curvature = Math.abs(d2ydx2) * 140 + macroCurve * 160 + lateralDelta * 1.4;

      // Prefer wide, low-slope, low-curvature zones centered away from tip/neck transitions
      const marginBias = Math.min(x - startX, endX - x) / Math.max(12, (endX - startX) * 0.35);
      const clampedMargin = Math.min(1, Math.max(0.25, marginBias));
      const widthScore = Math.min(2.2, safeWidthMm / (reg === "handle" ? 14 : 26));
      const flatnessScore = 1 / (1 + curvature * 0.55 + absSlope * 0.14);
      const totalScore = flatnessScore * 1.85 + widthScore * 0.72 + clampedMargin * 0.32;

      if (totalScore > bestScore) {
        bestScore = totalScore;

        // Measure contiguous low-curvature window length around x
        let lenLeft = 0;
        let lenRight = 0;
        const maxSpan = reg === "handle" ? Math.min(82, (endX - startX) * 0.78) : Math.min(54, (endX - startX) * 0.72);
        for (let d = 3; d <= maxSpan * 0.5; d += 3) {
          const p = evaluateSpoonSurfaceHeight(x - d, 0, params, topGeometry, surface);
          const pNext = evaluateSpoonSurfaceHeight(x - d + 3, 0, params, topGeometry, surface);
          const localSlope = Math.abs((Math.atan((pNext.y - p.y) / 3) * 180) / Math.PI);
          if (x - d >= startX - 6 && Math.abs(localSlope - absSlope) < 7.5 && p.halfW >= c.halfW * 0.72) {
            lenLeft = d;
          } else break;
        }
        for (let d = 3; d <= maxSpan * 0.5; d += 3) {
          const p = evaluateSpoonSurfaceHeight(x + d, 0, params, topGeometry, surface);
          const pPrev = evaluateSpoonSurfaceHeight(x + d - 3, 0, params, topGeometry, surface);
          const localSlope = Math.abs((Math.atan((p.y - pPrev.y) / 3) * 180) / Math.PI);
          if (x + d <= endX + 8 && Math.abs(localSlope - absSlope) < 7.5 && p.halfW >= c.halfW * 0.72) {
            lenRight = d;
          } else break;
        }

        const flatLengthMm = Math.max(20, Math.round(lenLeft + lenRight));
        const lenVec = Math.hypot(dydx, 1);
        const sign = surface === "upper" ? 1 : -1;
        const normal = {
          x: (-dydx / lenVec) * sign,
          y: (1 / lenVec) * sign,
          z: 0,
        };

        const flatnessLabel =
          curvature < 0.8 && absSlope < 4.5
            ? "Flat · Ideal"
            : curvature < 2.2 && absSlope < 10
              ? "Gentle Arc"
              : "Curved Zone";

        best = {
          region: reg,
          surface,
          xCenter: Number(x.toFixed(1)),
          uCenter: Number((x / L).toFixed(3)),
          ySurface: Number(c.y.toFixed(2)),
          yCenterLat: 0,
          pitchDeg: Number(slopeDeg.toFixed(1)),
          flatLengthMm,
          flatWidthMm: Number(safeWidthMm.toFixed(1)),
          slopeAbsDeg: Number(absSlope.toFixed(1)),
          curvatureScore: Number(curvature.toFixed(2)),
          flatnessLabel,
          normal,
        };
      }
    }

    return (
      best ?? {
        region: reg,
        surface,
        xCenter: reg === "handle" ? Number((L * 0.68).toFixed(1)) : Number((bowlL * 0.5).toFixed(1)),
        uCenter: reg === "handle" ? 0.68 : Number(((bowlL * 0.5) / L).toFixed(3)),
        ySurface: 6,
        yCenterLat: 0,
        pitchDeg: 0,
        flatLengthMm: reg === "handle" ? 56 : 34,
        flatWidthMm: reg === "handle" ? 12 : 24,
        slopeAbsDeg: 0,
        curvatureScore: 0.5,
        flatnessLabel: "Flat · Ideal",
        normal: { x: 0, y: surface === "upper" ? 1 : -1, z: 0 },
      }
    );
  };

  if (targetRegion === "handle") return evaluateRegion("handle");
  if (targetRegion === "head") return evaluateRegion("head");

  const handleBest = evaluateRegion("handle");
  const headBest = evaluateRegion("head");
  // Handle is naturally preferred for names unless the head is dramatically flatter
  const handlePenalty = handleBest.curvatureScore * 0.7 + handleBest.slopeAbsDeg * 0.08;
  const headPenalty = headBest.curvatureScore + headBest.slopeAbsDeg * 0.08;
  return handlePenalty <= headPenalty ? handleBest : headBest;
}

/**
 * Estimates whether a custom text string / engraving fits comfortably inside
 * the computed flat plane zone of the handle or head.
 */
export function auditCarvingFit(
  text: string,
  customization: HandleCustomization | undefined,
  plane: BestCarvingPlaneResult
): CarvingFitAudit {
  const c = customization ?? DEFAULT_HANDLE_CUSTOMIZATION;
  const clean = (c.isUppercase ? text.toUpperCase() : text).trim();
  const hasVector = c.contentType === "vector" || (c.contentType === "both" && c.vectorPreset && c.vectorPreset !== "none");
  const fontSize = Math.max(2.2, c.fontSizeMm || 5);
  const tracking = Math.max(-0.5, c.letterSpacingMm || 0.8);

  const charCount = clean.length;
  const vectorReserve = hasVector ? Math.max(fontSize * 1.45, 7) : 0;
  const estimatedTextWidthMm =
    c.contentType === "vector"
      ? vectorReserve
      : Math.max(0, charCount * (fontSize * 0.62 + tracking) - (charCount > 0 ? tracking : 0)) +
        (c.contentType === "both" && hasVector ? vectorReserve + 2.5 : 0);

  const isVertical = Math.abs(((c.rotationDeg || 0) % 180) - 90) < 35;
  const availLen = isVertical ? plane.flatWidthMm : plane.flatLengthMm;
  const availWid = isVertical ? plane.flatLengthMm : plane.flatWidthMm;

  const overflowLen = estimatedTextWidthMm - availLen;
  const overflowWid = fontSize * 1.15 - availWid;
  const overflowMm = Math.max(overflowLen, overflowWid * 2.2);
  const fillRatio = availLen > 0 ? estimatedTextWidthMm / availLen : 1;

  if (charCount === 0 && !hasVector) {
    return {
      fits: true,
      overflowMm: 0,
      estimatedTextWidthMm: 0,
      availableLengthMm: availLen,
      availableWidthMm: availWid,
      fillRatio: 0,
      reason: "Blank · No engraving",
    };
  }
  if (overflowLen > 0.5) {
    return {
      fits: false,
      overflowMm: Number(overflowLen.toFixed(1)),
      estimatedTextWidthMm: Number(estimatedTextWidthMm.toFixed(1)),
      availableLengthMm: Number(availLen.toFixed(1)),
      availableWidthMm: Number(availWid.toFixed(1)),
      fillRatio: Number(fillRatio.toFixed(2)),
      reason: `Exceeds zone length by ${overflowLen.toFixed(1)} mm`,
    };
  }
  if (overflowWid > 0.4) {
    return {
      fits: false,
      overflowMm: Number(overflowWid.toFixed(1)),
      estimatedTextWidthMm: Number(estimatedTextWidthMm.toFixed(1)),
      availableLengthMm: Number(availLen.toFixed(1)),
      availableWidthMm: Number(availWid.toFixed(1)),
      fillRatio: Number(fillRatio.toFixed(2)),
      reason: `Font taller than safe width (${availWid.toFixed(1)} mm)`,
    };
  }
  return {
    fits: true,
    overflowMm: 0,
    estimatedTextWidthMm: Number(estimatedTextWidthMm.toFixed(1)),
    availableLengthMm: Number(availLen.toFixed(1)),
    availableWidthMm: Number(availWid.toFixed(1)),
    fillRatio: Number(fillRatio.toFixed(2)),
    reason: fillRatio > 0.85 ? "Tight fit · OK" : "Clean fit",
  };
}

export interface AutoFitResult {
  fontSizeMm: number;
  letterSpacingMm: number;
  changed: boolean;
  fit: CarvingFitAudit;
}

/**
 * Resolves overflowing inscriptions on the best flat plane zone by:
 * 1) Shrinking fontSizeMm first (down to 2.6 mm)
 * 2) Tightening letterSpacingMm (down to -0.2 mm) if still overflowing
 */
export function autoFitCarvingToPlane(
  text: string,
  customization: HandleCustomization | undefined,
  plane: BestCarvingPlaneResult
): AutoFitResult {
  const base: HandleCustomization = {
    ...DEFAULT_HANDLE_CUSTOMIZATION,
    ...(customization ?? {}),
  };
  const initialFit = auditCarvingFit(text, base, plane);
  if (initialFit.fits) {
    return {
      fontSizeMm: base.fontSizeMm,
      letterSpacingMm: base.letterSpacingMm,
      changed: false,
      fit: initialFit,
    };
  }

  let fontSizeMm = Math.max(2.6, base.fontSizeMm || 5.2);
  let letterSpacingMm = base.letterSpacingMm ?? 0.9;

  // Pass 1: Shrink fontSizeMm first in 0.2 mm increments
  while (fontSizeMm > 2.6) {
    const candidate = { ...base, fontSizeMm, letterSpacingMm };
    const check = auditCarvingFit(text, candidate, plane);
    if (check.fits) {
      return {
        fontSizeMm: Number(fontSizeMm.toFixed(1)),
        letterSpacingMm: Number(letterSpacingMm.toFixed(2)),
        changed: true,
        fit: check,
      };
    }
    fontSizeMm = Math.max(2.6, fontSizeMm - 0.2);
  }

  // Pass 2: Tighten letterSpacingMm down to -0.2 mm
  while (letterSpacingMm > -0.2) {
    const candidate = { ...base, fontSizeMm, letterSpacingMm };
    const check = auditCarvingFit(text, candidate, plane);
    if (check.fits) {
      return {
        fontSizeMm: Number(fontSizeMm.toFixed(1)),
        letterSpacingMm: Number(letterSpacingMm.toFixed(2)),
        changed: true,
        fit: check,
      };
    }
    letterSpacingMm = Math.max(-0.2, letterSpacingMm - 0.1);
  }

  const finalFit = auditCarvingFit(text, { ...base, fontSizeMm, letterSpacingMm }, plane);
  return {
    fontSizeMm: Number(fontSizeMm.toFixed(1)),
    letterSpacingMm: Number(letterSpacingMm.toFixed(2)),
    changed:
      Math.abs(fontSizeMm - (base.fontSizeMm || 5.2)) > 0.01 ||
      Math.abs(letterSpacingMm - (base.letterSpacingMm ?? 0.9)) > 0.01,
    fit: finalFit,
  };
}

/**
 * Draws a crisp built-in architectural/botanical vector emblem onto a 2D canvas context.
 */
export function drawVectorPresetOnCanvas(
  ctx: CanvasRenderingContext2D,
  preset: VectorPresetId,
  cx: number,
  cy: number,
  size: number,
  strokeColor: string,
  lineWidth: number
): void {
  if (preset === "none" || preset === "custom_svg") return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = strokeColor;
  ctx.fillStyle = strokeColor;
  ctx.lineWidth = Math.max(1.2, lineWidth);
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  const s = size * 0.46;

  switch (preset) {
    case "leaf": {
      ctx.beginPath();
      ctx.moveTo(-s * 1.15, 0);
      ctx.quadraticCurveTo(0, -s * 0.9, s * 1.15, 0);
      ctx.quadraticCurveTo(0, s * 0.9, -s * 1.15, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 1.15, 0);
      ctx.lineTo(s * 1.05, 0);
      ctx.stroke();
      for (const tx of [-0.45, 0, 0.45]) {
        ctx.beginPath();
        ctx.moveTo(s * tx, 0);
        ctx.lineTo(s * (tx + 0.25), -s * 0.34);
        ctx.moveTo(s * tx, 0);
        ctx.lineTo(s * (tx + 0.25), s * 0.34);
        ctx.stroke();
      }
      break;
    }
    case "wheat": {
      ctx.beginPath();
      ctx.moveTo(-s * 1.25, 0);
      ctx.lineTo(s * 1.25, 0);
      ctx.stroke();
      for (const tx of [-0.8, -0.35, 0.1, 0.55]) {
        ctx.beginPath();
        ctx.ellipse(s * tx, -s * 0.32, s * 0.24, s * 0.11, -0.45, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(s * tx, s * 0.32, s * 0.24, s * 0.11, 0.45, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case "diamond": {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.85);
      ctx.lineTo(s * 1.15, 0);
      ctx.lineTo(0, s * 0.85);
      ctx.lineTo(-s * 1.15, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.42);
      ctx.lineTo(s * 0.58, 0);
      ctx.lineTo(0, s * 0.42);
      ctx.lineTo(-s * 0.58, 0);
      ctx.closePath();
      ctx.stroke();
      break;
    }
    case "wave": {
      for (const dy of [-s * 0.34, 0, s * 0.34]) {
        ctx.beginPath();
        for (let i = -12; i <= 12; i++) {
          const px = (i / 12) * s * 1.25;
          const py = dy + Math.sin((i / 12) * Math.PI * 2) * s * 0.18;
          if (i === -12) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      }
      break;
    }
    case "compass": {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.05);
      ctx.lineTo(0, s * 1.05);
      ctx.moveTo(-s * 1.05, 0);
      ctx.lineTo(s * 1.05, 0);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.6);
      ctx.lineTo(s * 0.18, 0);
      ctx.lineTo(0, s * 0.6);
      ctx.lineTo(-s * 0.18, 0);
      ctx.closePath();
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function getFinishColor(finish: HandleCustomization["charFinish"], technique: HandleCustomization["technique"]): {
  main: string;
  bevel: string;
} {
  if (technique === "laser_marked") {
    switch (finish) {
      case "amber_toast":
        return { main: "rgba(92, 48, 22, 0.90)", bevel: "rgba(148, 86, 44, 0.45)" };
      case "gold_inlay":
        return { main: "rgba(198, 152, 68, 0.95)", bevel: "rgba(255, 228, 168, 0.55)" };
      case "deep_carbon":
        return { main: "rgba(10, 10, 12, 0.96)", bevel: "rgba(40, 32, 26, 0.5)" };
      default:
        return { main: "rgba(28, 18, 12, 0.94)", bevel: "rgba(62, 42, 28, 0.45)" };
    }
  }
  // Carved groove look
  switch (finish) {
    case "gold_inlay":
      return { main: "rgba(212, 166, 74, 0.96)", bevel: "rgba(86, 56, 20, 0.65)" };
    case "raw_chisel":
      return { main: "rgba(182, 150, 118, 0.88)", bevel: "rgba(24, 16, 10, 0.65)" };
    case "amber_toast":
      return { main: "rgba(74, 38, 18, 0.92)", bevel: "rgba(235, 206, 174, 0.48)" };
    default:
      return { main: "rgba(20, 12, 8, 0.94)", bevel: "rgba(242, 224, 202, 0.42)" };
  }
}

/**
 * Generates a high-res surface-conforming 3D decal patch containing carved text
 * and/or vector artwork projected onto the exact best-plane zone of the spoon.
 */
export function buildEngraving3DGroup(
  customization: HandleCustomization | undefined,
  params: DesignParameters,
  topGeometry: GeometryPath | undefined,
  spoonMidX: number,
  isLightStage: boolean,
  onAsyncTextureReady?: () => void
): THREE.Group | null {
  if (!customization || !customization.enabled) return null;

  const targetRegion: EngravingRegion = customization.targetRegion ?? "handle";
  const surface: EngravingSurface = customization.surfaceSide ?? "upper";
  const plane = findBestCarvingPlane(params, topGeometry, targetRegion, surface);

  const group = new THREE.Group();
  group.name = "spoon_engraving_group";

  const patchLen = Math.max(22, plane.flatLengthMm * 1.06);
  const patchWid = Math.max(8, plane.flatWidthMm * 1.12);
  const centerX =
    (customization.autoBestPlane !== false ? plane.xCenter : plane.xCenter) +
    (customization.offsetX || 0);
  const centerZ = customization.offsetY || 0;

  // Optional crisp CAD plane-zone guide frame (helps align text/vector visually)
  if (customization.showPlaneGuide) {
    const segs = 24;
    const pts: THREE.Vector3[] = [];
    const halfL = plane.flatLengthMm * 0.5;
    const halfW = plane.flatWidthMm * 0.5;
    const lift = surface === "upper" ? 0.55 : -0.55;
    const addEdge = (x0: number, z0: number, x1: number, z1: number) => {
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const px = centerX + x0 + (x1 - x0) * t;
        const pz = centerZ + z0 + (z1 - z0) * t;
        const sy = evaluateSpoonSurfaceHeight(px, pz, params, topGeometry, surface).y;
        pts.push(new THREE.Vector3(px - spoonMidX, sy + lift, pz));
      }
    };
    addEdge(-halfL, -halfW, halfL, -halfW);
    addEdge(halfL, -halfW, halfL, halfW);
    addEdge(halfL, halfW, -halfL, halfW);
    addEdge(-halfL, halfW, -halfL, -halfW);

    const guideGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const guideMat = new THREE.LineBasicMaterial({
      color: isLightStage ? 0x0369a1 : 0x38bdf8,
      transparent: true,
      opacity: 0.85,
      depthTest: false,
    });
    const guideLine = new THREE.Line(guideGeo, guideMat);
    guideLine.renderOrder = 11;
    group.add(guideLine);

    // Center datum normal indicator
    const cSy = evaluateSpoonSurfaceHeight(centerX, centerZ, params, topGeometry, surface).y;
    const nLen = 14;
    const normGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(centerX - spoonMidX, cSy + lift, centerZ),
      new THREE.Vector3(
        centerX - spoonMidX + plane.normal.x * nLen,
        cSy + lift + plane.normal.y * nLen,
        centerZ
      ),
    ]);
    const normLine = new THREE.Line(
      normGeo,
      new THREE.LineBasicMaterial({
        color: isLightStage ? 0x9b5b47 : 0xf59e0b,
        transparent: true,
        opacity: 0.9,
        depthTest: false,
      })
    );
    normLine.renderOrder = 12;
    group.add(normLine);
  }

  // Render high-res canvas texture with text and/or vector mark
  const cw = 1024;
  const ch = 288;
  const canvas = document.createElement("canvas");
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext("2d");
  if (!ctx) return group;

  ctx.clearRect(0, 0, cw, ch);

  const colors = getFinishColor(customization.charFinish, customization.technique);
  const contentType = customization.contentType ?? "text";
  const showText = contentType === "text" || contentType === "both";
  const showVector =
    (contentType === "vector" || contentType === "both") &&
    customization.vectorPreset &&
    customization.vectorPreset !== "none";

  const pxPerMmX = cw / patchLen;
  const pxPerMmY = ch / patchWid;
  const pxScale = Math.min(pxPerMmX, pxPerMmY);

  ctx.save();
  ctx.translate(cw * 0.5, ch * 0.5);
  ctx.rotate(((customization.rotationDeg || 0) * Math.PI) / 180);

  const rawText = customization.isUppercase
    ? (customization.text || "").toUpperCase()
    : customization.text || "";
  const hasText = showText && rawText.trim().length > 0;

  if (showVector && customization.vectorPreset && customization.vectorPreset !== "custom_svg") {
    const vecSize = Math.min(ch * 0.62, Math.max(46, (customization.fontSizeMm || 5.2) * pxScale * 1.9));
    const vx = hasText ? -cw * 0.28 : 0;
    if (customization.technique === "carved") {
      drawVectorPresetOnCanvas(ctx, customization.vectorPreset, vx + 1.5, 1.5, vecSize, colors.bevel, 3.2);
    }
    drawVectorPresetOnCanvas(ctx, customization.vectorPreset, vx, 0, vecSize, colors.main, 3.0);
  }

  if (hasText) {
    const fontSizePx = Math.max(18, Math.min(ch * 0.72, (customization.fontSizeMm || 5.2) * pxScale * 1.32));
    const weight = customization.isBold ? "700" : "600";
    const style = customization.isItalic ? "italic" : "normal";
    ctx.font = `${style} ${weight} ${fontSizePx}px ${customization.fontFamily || "Georgia, serif"}`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "center";

    const trackingPx = (customization.letterSpacingMm || 0.9) * pxScale * 0.85;
    const drawTrackedText = (text: string, ox: number, oy: number, fill: string) => {
      ctx.fillStyle = fill;
      if (Math.abs(trackingPx) < 0.5) {
        ctx.fillText(text, ox, oy);
        return;
      }
      const chars = Array.from(text);
      const widths = chars.map((chStr) => ctx.measureText(chStr).width);
      const total = widths.reduce((a, b) => a + b, 0) + trackingPx * Math.max(0, chars.length - 1);
      let cursor = ox - total * 0.5;
      for (let i = 0; i < chars.length; i++) {
        ctx.fillText(chars[i], cursor + widths[i] * 0.5, oy);
        cursor += widths[i] + trackingPx;
      }
    };

    const tx = showVector ? cw * 0.08 : 0;
    if (customization.technique === "carved") {
      // Subtle relief bevel highlight + crisp dark groove
      drawTrackedText(rawText, tx + 1.4, 1.8, colors.bevel);
      drawTrackedText(rawText, tx - 0.8, -0.8, "rgba(0,0,0,0.28)");
    }
    drawTrackedText(rawText, tx, 0, colors.main);
  }
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;

  // Render uploaded custom SVG logo asynchronously onto the surface patch
  if (
    showVector &&
    customization.vectorPreset === "custom_svg" &&
    customization.customSvgDataUrl &&
    customization.customSvgDataUrl.startsWith("data:image/svg+xml")
  ) {
    const img = new Image();
    img.onload = () => {
      const targetSize = Math.min(ch * 0.68, Math.max(54, (customization.fontSizeMm || 5.2) * pxScale * 2.1));
      const aspect = img.naturalWidth > 0 && img.naturalHeight > 0 ? img.naturalWidth / img.naturalHeight : 1;
      const drawW = aspect >= 1 ? targetSize : targetSize * aspect;
      const drawH = aspect >= 1 ? targetSize / aspect : targetSize;
      const vx = hasText ? cw * 0.22 : cw * 0.5;
      ctx.save();
      ctx.translate(vx, ch * 0.5);
      ctx.rotate(((customization.rotationDeg || 0) * Math.PI) / 180);
      ctx.globalAlpha = 0.9;
      ctx.drawImage(img, -drawW * 0.5, -drawH * 0.5, drawW, drawH);
      ctx.restore();
      tex.needsUpdate = true;
      onAsyncTextureReady?.();
    };
    img.src = customization.customSvgDataUrl;
  }

  // Build surface-conforming curved patch mesh (zero floating, zero Z-fighting)
  const segX = 28;
  const segZ = 10;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const normalOffset = surface === "upper" ? 0.28 : -0.28;

  for (let iz = 0; iz <= segZ; iz++) {
    const vz = iz / segZ; // 0..1 across width
    const localZ = centerZ + (vz - 0.5) * patchWid;
    for (let ix = 0; ix <= segX; ix++) {
      const ux = ix / segX; // 0..1 along length
      const localX = centerX + (ux - 0.5) * patchLen;
      const surf = evaluateSpoonSurfaceHeight(localX, localZ, params, topGeometry, surface);
      // Slight fade clamps near extreme lateral edges
      const clampedZ = Math.max(-surf.halfW * 0.94, Math.min(surf.halfW * 0.94, localZ));
      const y = evaluateSpoonSurfaceHeight(localX, clampedZ, params, topGeometry, surface).y;

      positions.push(localX - spoonMidX, y + normalOffset, clampedZ);
      uvs.push(ux, surface === "upper" ? 1 - vz : vz);
    }
  }

  for (let iz = 0; iz < segZ; iz++) {
    for (let ix = 0; ix < segX; ix++) {
      const a = iz * (segX + 1) + ix;
      const b = a + 1;
      const c = a + (segX + 1);
      const d = c + 1;
      if (surface === "upper") {
        indices.push(a, c, b, b, c, d);
      } else {
        indices.push(a, b, c, b, d, c);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mat = new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const decalMesh = new THREE.Mesh(geo, mat);
  decalMesh.name = "spoon_engraving_decal";
  decalMesh.renderOrder = 8;
  group.add(decalMesh);

  return group;
}
