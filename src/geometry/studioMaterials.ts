import * as THREE from "three";
import { WoodFinish } from "../types/design";

interface WoodToneSpec {
  base: string;
  grainDark: string;
  grainWarm: string;
  roughMin: number;
  roughMax: number;
  clearcoat: number;
}

const WOOD_TONES: Record<string, WoodToneSpec> = {
  wood_walnut: {
    base: "#7a5234",
    grainDark: "#3e2615",
    grainWarm: "#a6764c",
    roughMin: 0.34,
    roughMax: 0.58,
    clearcoat: 0.28,
  },
  wood_maple: {
    base: "#d4b48c",
    grainDark: "#a88258",
    grainWarm: "#e8d2b2",
    roughMin: 0.36,
    roughMax: 0.56,
    clearcoat: 0.24,
  },
  wood_cherry: {
    base: "#9e4f34",
    grainDark: "#5e2614",
    grainWarm: "#c97957",
    roughMin: 0.32,
    roughMax: 0.52,
    clearcoat: 0.32,
  },
  wood_olive: {
    base: "#a68552",
    grainDark: "#4a3319",
    grainWarm: "#d1b37c",
    roughMin: 0.35,
    roughMax: 0.6,
    clearcoat: 0.26,
  },
  wood_ash: {
    base: "#c8b99e",
    grainDark: "#8f7d63",
    grainWarm: "#e2d7c3",
    roughMin: 0.42,
    roughMax: 0.66,
    clearcoat: 0.18,
  },
  wood_ebony: {
    base: "#2d2a2e",
    grainDark: "#141216",
    grainWarm: "#54473e",
    roughMin: 0.28,
    roughMax: 0.5,
    clearcoat: 0.38,
  },
  wood_beech: {
    base: "#c9a47a",
    grainDark: "#9c754d",
    grainWarm: "#dfc39f",
    roughMin: 0.4,
    roughMax: 0.62,
    clearcoat: 0.2,
  },
};

export interface ProceduralWoodTextures {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  clearcoat: number;
  dispose: () => void;
}

/**
 * Generates crisp 1024×512 organic hardwood albedo, bump, and roughness maps
 * with cathedral rings, medullary rays, and deep pore vessels synced across all PBR channels.
 */
export function createProceduralWoodTextures(
  finish: WoodFinish = "wood_walnut"
): ProceduralWoodTextures {
  const spec = WOOD_TONES[finish] || WOOD_TONES.wood_walnut;
  const w = 1024;
  const h = 512;

  const colorCanvas = document.createElement("canvas");
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext("2d")!;

  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext("2d")!;

  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext("2d")!;

  // Base fill
  cCtx.fillStyle = spec.base;
  cCtx.fillRect(0, 0, w, h);

  const midRoughByte = Math.round(((spec.roughMin + spec.roughMax) * 0.5) * 255);
  rCtx.fillStyle = `rgb(${midRoughByte},${midRoughByte},${midRoughByte})`;
  rCtx.fillRect(0, 0, w, h);

  bCtx.fillStyle = "rgb(128,128,128)";
  bCtx.fillRect(0, 0, w, h);

  // Flowing cathedral grain rings + silky fiber variation along U (spoon/billet length axis)
  for (let y = 0; y < h; y += 2) {
    const ny = y / h;
    for (let x = 0; x < w; x += 4) {
      const nx = x / w;
      const cathedral =
        Math.sin(nx * Math.PI * 2 * 1.15 + Math.cos(ny * Math.PI * 2) * 0.85) * 0.16;
      const warp =
        cathedral +
        Math.sin(nx * Math.PI * 2 * 2.1 + ny * 5.2) * 0.11 +
        Math.sin(nx * Math.PI * 2 * 4.2 - ny * 11.0) * 0.04;
      const ringRaw = Math.sin((ny * 22 + warp * 10.5) * Math.PI);
      const sharpRing = Math.sign(ringRaw) * Math.pow(Math.abs(ringRaw), 0.72);
      const fiber = Math.sin(nx * 140 + ny * 320) * 0.08 + Math.sin(ny * 480 + nx * 18) * 0.05;
      const val = Math.max(0, Math.min(1, sharpRing * 0.45 + 0.5 + fiber));

      if (val < 0.44) {
        cCtx.fillStyle = spec.grainDark;
        cCtx.globalAlpha = Math.min(0.9, (0.44 - val) * 1.25);
        cCtx.fillRect(x, y, 4, 2);
      } else if (val > 0.64) {
        cCtx.fillStyle = spec.grainWarm;
        cCtx.globalAlpha = Math.min(0.85, (val - 0.64) * 1.05);
        cCtx.fillRect(x, y, 4, 2);
      }

      const bumpByte = Math.round(78 + val * 102);
      bCtx.fillStyle = `rgb(${bumpByte},${bumpByte},${bumpByte})`;
      bCtx.globalAlpha = 0.72;
      bCtx.fillRect(x, y, 4, 2);

      const roughByte = Math.round(
        (spec.roughMin + (1 - val) * (spec.roughMax - spec.roughMin)) * 255
      );
      rCtx.fillStyle = `rgb(${roughByte},${roughByte},${roughByte})`;
      rCtx.globalAlpha = 0.78;
      rCtx.fillRect(x, y, 4, 2);
    }
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;

  // Subtle medullary ray flecks for genuine quartersawn figure
  cCtx.fillStyle = spec.grainWarm;
  rCtx.fillStyle = `rgb(${Math.round(spec.roughMin * 220)},${Math.round(spec.roughMin * 220)},${Math.round(spec.roughMin * 220)})`;
  for (let i = 0; i < 160; i++) {
    const rx = (i * 227) % w;
    const ry = (i * 109) % h;
    const rw = 10 + ((i * 23) % 26);
    cCtx.globalAlpha = 0.08 + (i % 4) * 0.025;
    cCtx.fillRect(rx, ry, rw, 2);
    rCtx.globalAlpha = 0.22;
    rCtx.fillRect(rx, ry, rw, 2);
  }
  cCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;

  // Fine pore vessels written into albedo, bump (recessed), AND roughness (matte inside pore)
  cCtx.fillStyle = spec.grainDark;
  bCtx.fillStyle = "rgb(42,42,42)";
  rCtx.fillStyle = "rgb(218,218,218)";
  for (let i = 0; i < 920; i++) {
    const px = (i * 193 + (i % 7) * 19) % w;
    const py = (i * 97 + (i % 13) * 11) % h;
    const plen = 8 + ((i * 31) % 42);
    const alpha = 0.14 + (i % 5) * 0.035;
    cCtx.globalAlpha = alpha;
    cCtx.fillRect(px, py, plen, 1.2);
    bCtx.globalAlpha = alpha * 1.4;
    bCtx.fillRect(px, py, plen, 1.2);
    rCtx.globalAlpha = alpha * 1.2;
    rCtx.fillRect(px, py, plen, 1.2);
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return {
    map,
    bumpMap,
    roughnessMap,
    clearcoat: spec.clearcoat,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

export interface ProceduralSurfaceSet {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
  dispose: () => void;
}

/**
 * Generates crisp linear brushed stainless steel or anodized aluminum PBR maps.
 */
export function createBrushedMetalTextures(
  baseHex = "#cbd5e1",
  roughMin = 0.18,
  roughMax = 0.36
): ProceduralSurfaceSet {
  const size = 512;
  const cCanvas = document.createElement("canvas");
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext("2d")!;

  const bCanvas = document.createElement("canvas");
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext("2d")!;

  const rCanvas = document.createElement("canvas");
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext("2d")!;

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "rgb(128,128,128)";
  bCtx.fillRect(0, 0, size, size);
  const midR = Math.round(((roughMin + roughMax) * 0.5) * 255);
  rCtx.fillStyle = `rgb(${midR},${midR},${midR})`;
  rCtx.fillRect(0, 0, size, size);

  for (let y = 0; y < size; y++) {
    const v = Math.sin(y * 1.9) * 0.3 + Math.sin(y * 0.43) * 0.25 + ((y * 73) % 19) / 19 - 0.5;
    const toneAlpha = Math.abs(v) * 0.14;
    cCtx.fillStyle = v > 0 ? "rgba(255,255,255,1)" : "rgba(15,23,42,1)";
    cCtx.globalAlpha = toneAlpha;
    cCtx.fillRect(0, y, size, 1);

    const bByte = Math.max(40, Math.min(220, Math.round(128 + v * 65)));
    bCtx.fillStyle = `rgb(${bByte},${bByte},${bByte})`;
    bCtx.globalAlpha = 0.72;
    bCtx.fillRect(0, y, size, 1);

    const rNorm = roughMin + (0.5 - v * 0.45) * (roughMax - roughMin);
    const rByte = Math.max(20, Math.min(240, Math.round(rNorm * 255)));
    rCtx.fillStyle = `rgb(${rByte},${rByte},${rByte})`;
    rCtx.globalAlpha = 0.75;
    rCtx.fillRect(0, y, size, 1);
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;

  // Fine horizontal hairline micro-scratches
  for (let i = 0; i < 420; i++) {
    const sx = (i * 197) % size;
    const sy = (i * 89) % size;
    const len = 48 + ((i * 53) % 180);
    cCtx.fillStyle = i % 2 === 0 ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)";
    cCtx.fillRect(sx, sy, len, 1);
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = 8;

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates a diamond-knurled bump & roughness texture for machined brass thumbnuts,
 * ferrules, caliper rollers, and dowel-jig bushings.
 */
export function createKnurledBrassTextures(baseHex = "#d4a46a"): ProceduralSurfaceSet {
  const size = 256;
  const cCanvas = document.createElement("canvas");
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext("2d")!;

  const bCanvas = document.createElement("canvas");
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext("2d")!;

  const rCanvas = document.createElement("canvas");
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext("2d")!;

  cCtx.fillStyle = baseHex;
  cCtx.fillRect(0, 0, size, size);
  bCtx.fillStyle = "rgb(110,110,110)";
  bCtx.fillRect(0, 0, size, size);
  rCtx.fillStyle = "rgb(78,78,78)";
  rCtx.fillRect(0, 0, size, size);

  const step = 12;
  cCtx.strokeStyle = "rgba(62, 38, 12, 0.24)";
  bCtx.strokeStyle = "rgb(215, 215, 215)";
  rCtx.strokeStyle = "rgb(138, 138, 138)";
  cCtx.lineWidth = 2.0;
  bCtx.lineWidth = 2.4;
  rCtx.lineWidth = 2.0;

  for (let i = -size; i < size * 2; i += step) {
    cCtx.beginPath(); cCtx.moveTo(i, 0); cCtx.lineTo(i + size, size); cCtx.stroke();
    cCtx.beginPath(); cCtx.moveTo(i, size); cCtx.lineTo(i + size, 0); cCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(i, 0); bCtx.lineTo(i + size, size); bCtx.stroke();
    bCtx.beginPath(); bCtx.moveTo(i, size); bCtx.lineTo(i + size, 0); bCtx.stroke();
    rCtx.beginPath(); rCtx.moveTo(i, 0); rCtx.lineTo(i + size, size); rCtx.stroke();
    rCtx.beginPath(); rCtx.moveTo(i, size); rCtx.lineTo(i + size, 0); rCtx.stroke();
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(2, 1);
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(2, 1);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(2, 1);

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

/**
 * Generates a laser-etched metric ruler tick texture for stainless caliper beams & squares.
 */
export function createMetricScaleTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 64;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "#d1dae4";
  ctx.fillRect(0, 0, w, h);

  // Fine brushed base streaks
  for (let y = 0; y < h; y += 2) {
    ctx.fillStyle = y % 4 === 0 ? "rgba(255,255,255,0.2)" : "rgba(15,23,42,0.04)";
    ctx.fillRect(0, y, w, 1);
  }

  ctx.strokeStyle = "rgba(20, 26, 36, 0.85)";
  ctx.fillStyle = "rgba(20, 26, 36, 0.88)";
  ctx.font = "bold 11px monospace";
  ctx.textAlign = "center";

  const mmCount = 100;
  for (let i = 0; i <= mmCount; i++) {
    const x = 12 + (i / mmCount) * (w - 24);
    const isCm = i % 10 === 0;
    const isHalf = i % 5 === 0 && !isCm;
    const tickH = isCm ? 22 : isHalf ? 14 : 8;
    ctx.lineWidth = isCm ? 1.5 : 0.9;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x, h - tickH);
    ctx.stroke();
    if (isCm && i > 0 && i < mmCount) {
      ctx.fillText(String(i / 10), x, h - 26);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

/**
 * Generates a refined sci-fi studio floor stage texture featuring:
 * - Soft radial vignette blending into dark studio backdrop
 * - Calibrated concentric measurement rings & hairline crosshairs
 * - Subtle cyan precision ticks
 */
export function createStudioStageTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Soft studio spotlight disc
  const discGrad = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.48);
  discGrad.addColorStop(0, "rgba(18, 36, 56, 0.55)");
  discGrad.addColorStop(0.45, "rgba(9, 18, 32, 0.28)");
  discGrad.addColorStop(0.85, "rgba(5, 8, 15, 0.06)");
  discGrad.addColorStop(1, "rgba(5, 8, 15, 0)");
  ctx.fillStyle = discGrad;
  ctx.fillRect(0, 0, size, size);

  // Fine calibration grid clipped gently by radial alpha
  ctx.strokeStyle = "rgba(34, 211, 238, 0.09)";
  ctx.lineWidth = 1;
  const step = 32;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Concentric CAD measurement rings
  const rings = [110, 210, 315, 420];
  rings.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 1
        ? "rgba(34, 211, 238, 0.34)"
        : "rgba(34, 211, 238, 0.16)";
    ctx.lineWidth = idx === 1 ? 1.5 : 1;
    if (idx === 2) ctx.setLineDash([6, 8]);
    else ctx.setLineDash([]);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Primary X/Z axis crosshairs
  ctx.strokeStyle = "rgba(34, 211, 238, 0.24)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 440, cy);
  ctx.lineTo(cx + 440, cy);
  ctx.moveTo(cx, cy - 440);
  ctx.lineTo(cx, cy + 440);
  ctx.stroke();

  // Radial degree ticks on outer calibration ring
  for (let deg = 0; deg < 360; deg += 10) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const r0 = 315;
    const r1 = isMajor ? 330 : 322;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
    ctx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    ctx.strokeStyle = isMajor ? "rgba(34, 211, 238, 0.45)" : "rgba(34, 211, 238, 0.2)";
    ctx.lineWidth = isMajor ? 1.5 : 1;
    ctx.stroke();
  }

  // Soft outer fade mask so edges never show hard squares
  ctx.globalCompositeOperation = "destination-in";
  const maskGrad = ctx.createRadialGradient(cx, cy, size * 0.15, cx, cy, size * 0.48);
  maskGrad.addColorStop(0, "rgba(255,255,255,1)");
  maskGrad.addColorStop(0.7, "rgba(255,255,255,0.68)");
  maskGrad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = "source-over";

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates an elliptical soft contact shadow plane texture directly below the spoon.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
  grad.addColorStop(0, "rgba(0, 0, 0, 0.65)");
  grad.addColorStop(0.45, "rgba(0, 0, 0, 0.28)");
  grad.addColorStop(1, "rgba(0, 0, 0, 0)");

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1, 0.48);
  ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates an ultra-clean hyper-white sci-fi architectural stage calibration disc:
 * crisp graphite hairlines, luminous alabaster glow, and delicate ice-cyan degree ticks.
 */
export function createHyperWhiteStageTexture(): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;

  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  // Luminous alabaster radial floor disc
  const discGrad = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.48);
  discGrad.addColorStop(0, "rgba(255, 255, 255, 0.92)");
  discGrad.addColorStop(0.5, "rgba(241, 246, 251, 0.62)");
  discGrad.addColorStop(0.86, "rgba(226, 236, 245, 0.16)");
  discGrad.addColorStop(1, "rgba(244, 247, 251, 0)");
  ctx.fillStyle = discGrad;
  ctx.fillRect(0, 0, size, size);

  // Ultra-fine drafting grid
  ctx.strokeStyle = "rgba(15, 23, 42, 0.055)";
  ctx.lineWidth = 1;
  const step = 32;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Concentric precision optical rings
  const rings = [110, 210, 315, 420];
  rings.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle =
      idx === 1
        ? "rgba(14, 165, 233, 0.34)"
        : "rgba(15, 23, 42, 0.13)";
    ctx.lineWidth = idx === 1 ? 1.5 : 1;
    if (idx === 2) ctx.setLineDash([5, 9]);
    else ctx.setLineDash([]);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Primary crosshairs
  ctx.strokeStyle = "rgba(15, 23, 42, 0.16)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx - 440, cy);
  ctx.lineTo(cx + 440, cy);
  ctx.moveTo(cx, cy - 440);
  ctx.lineTo(cx, cy + 440);
  ctx.stroke();

  // Radial degree ticks on outer ring
  for (let deg = 0; deg < 360; deg += 10) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 30 === 0;
    const r0 = 315;
    const r1 = isMajor ? 330 : 322;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
    ctx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    ctx.strokeStyle = isMajor ? "rgba(2, 132, 199, 0.5)" : "rgba(15, 23, 42, 0.16)";
    ctx.lineWidth = isMajor ? 1.5 : 1;
    ctx.stroke();
  }

  // Soft outer fade mask
  ctx.globalCompositeOperation = "destination-in";
  const maskGrad = ctx.createRadialGradient(cx, cy, size * 0.16, cx, cy, size * 0.48);
  maskGrad.addColorStop(0, "rgba(255,255,255,1)");
  maskGrad.addColorStop(0.72, "rgba(255,255,255,0.65)");
  maskGrad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = maskGrad;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = "source-over";

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Soft architectural contact shadow calibrated for hyper-white / light gallery backdrops.
 */
export function createSoftLightShadowTexture(): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
  grad.addColorStop(0, "rgba(15, 23, 42, 0.22)");
  grad.addColorStop(0.45, "rgba(30, 41, 59, 0.10)");
  grad.addColorStop(1, "rgba(15, 23, 42, 0)");

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1, 0.48);
  ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Generates seamless 512×512 perforated workshop pegboard PBR maps (albedo, bump, roughness)
 * with chamfered evenly-spaced mounting holes for the toolset array table.
 */
export function createPegboardTextures(
  boardHex = "#d8c3a5",
  holeHex = "#2d241c",
  roughBase = 0.84
): ProceduralSurfaceSet {
  const size = 512;
  const cells = 16; // 16×16 crisp peg holes per tile
  const step = size / cells;
  const holeR = step * 0.16;

  const cCanvas = document.createElement("canvas");
  cCanvas.width = size;
  cCanvas.height = size;
  const cCtx = cCanvas.getContext("2d")!;

  const bCanvas = document.createElement("canvas");
  bCanvas.width = size;
  bCanvas.height = size;
  const bCtx = bCanvas.getContext("2d")!;

  const rCanvas = document.createElement("canvas");
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext("2d")!;

  // Base wood/slate board tone
  cCtx.fillStyle = boardHex;
  cCtx.fillRect(0, 0, size, size);

  // Subtle fiber/grain lines
  for (let y = 0; y < size; y += 2) {
    const tone = Math.sin(y * 0.28) * 0.5 + 0.5;
    cCtx.fillStyle = tone > 0.5 ? "rgba(255,255,255,0.035)" : "rgba(20,16,12,0.04)";
    cCtx.fillRect(0, y, size, 1.5);
  }

  bCtx.fillStyle = "rgb(196,196,196)";
  bCtx.fillRect(0, 0, size, size);

  const baseRByte = Math.round(roughBase * 255);
  rCtx.fillStyle = `rgb(${baseRByte},${baseRByte},${baseRByte})`;
  rCtx.fillRect(0, 0, size, size);

  // Chamfered peg hole array
  for (let row = 0; row < cells; row++) {
    const cy = (row + 0.5) * step;
    for (let col = 0; col < cells; col++) {
      const cx = (col + 0.5) * step;

      // Subtle bevel ring around each hole
      cCtx.fillStyle = "rgba(255,255,255,0.16)";
      cCtx.beginPath();
      cCtx.arc(cx, cy + 0.8, holeR * 1.38, 0, Math.PI * 2);
      cCtx.fill();

      // Recessed hole interior
      cCtx.fillStyle = holeHex;
      cCtx.beginPath();
      cCtx.arc(cx, cy, holeR, 0, Math.PI * 2);
      cCtx.fill();

      // Deep inner rim shadow
      cCtx.strokeStyle = "rgba(0,0,0,0.45)";
      cCtx.lineWidth = 1.2;
      cCtx.beginPath();
      cCtx.arc(cx, cy, holeR * 0.92, Math.PI * 0.9, Math.PI * 2.1);
      cCtx.stroke();

      // Bump recess
      const bGrad = bCtx.createRadialGradient(cx, cy, holeR * 0.25, cx, cy, holeR * 1.4);
      bGrad.addColorStop(0, "rgb(18,18,18)");
      bGrad.addColorStop(0.68, "rgb(48,48,48)");
      bGrad.addColorStop(1, "rgb(196,196,196)");
      bCtx.fillStyle = bGrad;
      bCtx.beginPath();
      bCtx.arc(cx, cy, holeR * 1.45, 0, Math.PI * 2);
      bCtx.fill();

      // Rougher matte interior inside hole
      rCtx.fillStyle = "rgb(245,245,245)";
      rCtx.beginPath();
      rCtx.arc(cx, cy, holeR * 1.05, 0, Math.PI * 2);
      rCtx.fill();
    }
  }

  const map = new THREE.CanvasTexture(cCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(3.2, 1.0);
  map.anisotropy = 8;

  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(3.2, 1.0);
  bumpMap.anisotropy = 8;

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(3.2, 1.0);
  roughnessMap.anisotropy = 8;

  return {
    map,
    bumpMap,
    roughnessMap,
    dispose: () => {
      map.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}

