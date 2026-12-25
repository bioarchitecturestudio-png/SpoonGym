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
 * Generates crisp, organic hardwood albedo, bump, and roughness maps
 * procedurally on HTML5 Canvas (zero external asset requests).
 */
export function createProceduralWoodTextures(
  finish: WoodFinish = "wood_walnut"
): ProceduralWoodTextures {
  const spec = WOOD_TONES[finish] || WOOD_TONES.wood_walnut;
  const w = 512;
  const h = 256;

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

  // Flowing longitudinal grain rings along U (spoon length axis)
  for (let y = 0; y < h; y += 2) {
    const ny = y / h;
    for (let x = 0; x < w; x += 4) {
      const nx = x / w;
      const warp =
        Math.sin(nx * Math.PI * 2 * 1.6 + ny * 4.5) * 0.14 +
        Math.sin(nx * Math.PI * 2 * 3.4 - ny * 9.0) * 0.05;
      const ring = Math.sin((ny * 18 + warp * 9.5) * Math.PI);
      const fiber = Math.sin(nx * 90 + ny * 210) * 0.12;
      const val = Math.max(0, Math.min(1, ring * 0.5 + 0.5 + fiber));

      if (val < 0.42) {
        cCtx.fillStyle = spec.grainDark;
        cCtx.globalAlpha = (0.42 - val) * 1.1;
        cCtx.fillRect(x, y, 4, 2);
      } else if (val > 0.68) {
        cCtx.fillStyle = spec.grainWarm;
        cCtx.globalAlpha = (val - 0.68) * 0.95;
        cCtx.fillRect(x, y, 4, 2);
      }

      const bumpByte = Math.round(92 + val * 84);
      bCtx.fillStyle = `rgb(${bumpByte},${bumpByte},${bumpByte})`;
      bCtx.globalAlpha = 0.65;
      bCtx.fillRect(x, y, 4, 2);

      const roughByte = Math.round(
        (spec.roughMin + (1 - val) * (spec.roughMax - spec.roughMin)) * 255
      );
      rCtx.fillStyle = `rgb(${roughByte},${roughByte},${roughByte})`;
      rCtx.globalAlpha = 0.7;
      rCtx.fillRect(x, y, 4, 2);
    }
  }
  cCtx.globalAlpha = 1;
  bCtx.globalAlpha = 1;
  rCtx.globalAlpha = 1;

  // Fine pore streaks for tactile realism
  cCtx.fillStyle = spec.grainDark;
  for (let i = 0; i < 420; i++) {
    const px = ((i * 137) % w);
    const py = ((i * 73) % h);
    const plen = 8 + ((i * 19) % 28);
    cCtx.globalAlpha = 0.12 + ((i % 5) * 0.03);
    cCtx.fillRect(px, py, plen, 1);
  }
  cCtx.globalAlpha = 1;

  const map = new THREE.CanvasTexture(colorCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = 4;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;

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

