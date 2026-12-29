import * as THREE from "three";
import { ResolvedStageTheme } from "./virtualWoodcraftStage";

export interface SmartTableDisplayData {
  spoonName: string;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  bowlDepthMm: number;
  volumeCm3: number;
  weightG: number;
  woodName: string;
  jankaLbf: number;
  grainAngleDeg: number;
  emcPct: number;
  holeEnabled: boolean;
  holeSummary: string;
  holeDetail: string;
  patternSummary: string;
  engravingText: string;
  toolLabel: string;
  toolSpec: string;
  rpmFeed: string;
  chipLoadMm: number;
  chipLoadBadge: string;
  clampLabel: string;
  clampHitCount: number;
}

export interface SmartTableDisplayHandles {
  mesh: THREE.Mesh;
  material: THREE.MeshBasicMaterial;
  texture: THREE.CanvasTexture;
  canvas: HTMLCanvasElement;
  dispose: () => void;
}

const CANVAS_W = 2048;
const CANVAS_H = 264;

function drawSmartTableCanvas(
  canvas: HTMLCanvasElement,
  data: SmartTableDisplayData,
  theme: ResolvedStageTheme
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

  const pal =
    theme === "night_shop"
      ? {
          bg: "rgba(9, 16, 28, 0.86)",
          border: "rgba(218, 162, 86, 0.45)",
          hair: "rgba(148, 163, 184, 0.22)",
          header: "#e3aa5c",
          label: "rgba(148, 163, 184, 0.88)",
          value: "#f1f5f9",
          accent: "#38bdf8",
          ok: "#34d399",
          warn: "#fbbf24",
          bad: "#f87171",
        }
      : theme === "atelier"
      ? {
          bg: "rgba(244, 237, 228, 0.86)",
          border: "rgba(89, 64, 48, 0.38)",
          hair: "rgba(89, 64, 48, 0.18)",
          header: "#8a4b2f",
          label: "rgba(92, 74, 62, 0.82)",
          value: "#2b211c",
          accent: "#0f766e",
          ok: "#047857",
          warn: "#b45309",
          bad: "#b91c1c",
        }
      : {
          bg: "rgba(238, 243, 249, 0.88)",
          border: "rgba(30, 58, 95, 0.32)",
          hair: "rgba(30, 58, 95, 0.18)",
          header: "#1d4ed8",
          label: "rgba(51, 65, 85, 0.82)",
          value: "#0f172a",
          accent: "#0284c7",
          ok: "#047857",
          warn: "#b45309",
          bad: "#b91c1c",
        };

  // Rounded architectural inlaid plaque frame
  const r = 18;
  const pad = 10;
  ctx.beginPath();
  ctx.roundRect(pad, pad, CANVAS_W - pad * 2, CANVAS_H - pad * 2, r);
  ctx.fillStyle = pal.bg;
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = pal.border;
  ctx.stroke();

  // Subtle corner registration ticks
  const tick = 22;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 3;
  const corners: Array<[number, number, number, number]> = [
    [pad + 12, pad + 12, 1, 1],
    [CANVAS_W - pad - 12, pad + 12, -1, 1],
    [pad + 12, CANVAS_H - pad - 12, 1, -1],
    [CANVAS_W - pad - 12, CANVAS_H - pad - 12, -1, -1],
  ];
  for (const [cx, cy, dx, dy] of corners) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + dy * tick);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx + dx * tick, cy);
    ctx.stroke();
  }

  // Top micro-rule header line
  ctx.fillStyle = pal.header;
  ctx.font = "700 18px 'JetBrains Mono', ui-monospace, monospace";
  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillText(`SMART TABLE · LIVE SPEC  —  ${data.spoonName.toUpperCase()}`, 44, 42);

  ctx.textAlign = "right";
  const statusColor =
    data.clampHitCount > 0 || data.chipLoadBadge === "OVERLOAD" || data.chipLoadBadge === "BURN RISK"
      ? pal.bad
      : data.chipLoadBadge === "OPTIMAL"
      ? pal.ok
      : pal.warn;
  ctx.fillStyle = statusColor;
  ctx.fillText(
    data.clampHitCount > 0
      ? `ALERT: CLAMP HIT ×${data.clampHitCount}  ·  CL ${data.chipLoadMm.toFixed(3)} mm/t`
      : `CL ${data.chipLoadMm.toFixed(3)} mm/t · ${data.chipLoadBadge}  ·  ${data.clampLabel.toUpperCase()}`,
    CANVAS_W - 44,
    42
  );

  // Horizontal divider under title
  ctx.strokeStyle = pal.hair;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(40, 64);
  ctx.lineTo(CANVAS_W - 40, 64);
  ctx.stroke();

  // 5 equal telemetry columns
  const cols = [
    {
      kicker: "01 · GEOMETRY",
      primary: `${Math.round(data.lengthMm)} × ${Math.round(data.widthMm)} × ${data.thicknessMm.toFixed(1)} mm`,
      sub: `Bowl ${data.bowlDepthMm.toFixed(1)}mm · ${data.volumeCm3.toFixed(1)} cm³ · ${Math.round(data.weightG)} g`,
    },
    {
      kicker: "02 · TIMBER",
      primary: data.woodName.slice(0, 18).toUpperCase(),
      sub: `Janka ${data.jankaLbf} lbf · Grain ${data.grainAngleDeg}° · ${data.emcPct}% EMC`,
    },
    {
      kicker: "03 · PERFORATION",
      primary: data.holeEnabled ? data.holeSummary.toUpperCase() : "NO HANGING HOLE",
      sub: data.holeEnabled ? data.holeDetail : "Click spoon tip or Hole menu to add",
    },
    {
      kicker: "04 · CARVE & TEXT",
      primary: data.engravingText ? `"${data.engravingText.slice(0, 18)}"` : data.patternSummary.toUpperCase(),
      sub: data.engravingText ? data.patternSummary : "No custom text · Click Engrave",
    },
    {
      kicker: "05 · ACTIVE TOOLBOX",
      primary: `${data.toolLabel} · ${data.toolSpec}`,
      sub: data.rpmFeed,
    },
  ];

  const usableW = CANVAS_W - 80;
  const colW = usableW / cols.length;

  cols.forEach((col, i) => {
    const x0 = 40 + i * colW;
    if (i > 0) {
      ctx.strokeStyle = pal.hair;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, 82);
      ctx.lineTo(x0, CANVAS_H - 30);
      ctx.stroke();
    }
    const tx = x0 + 18;
    ctx.textAlign = "left";

    ctx.fillStyle = pal.header;
    ctx.font = "700 16px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(col.kicker, tx, 102);

    ctx.fillStyle = pal.value;
    ctx.font = "700 26px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(col.primary, tx, 152, colW - 32);

    ctx.fillStyle = pal.label;
    ctx.font = "500 18px 'JetBrains Mono', ui-monospace, monospace";
    ctx.fillText(col.sub, tx, 200, colW - 32);
  });
}

export function createSmartTableDisplay(
  data: SmartTableDisplayData,
  theme: ResolvedStageTheme,
  maxAnisotropy = 4
): SmartTableDisplayHandles {
  const canvas = document.createElement("canvas");
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  drawSmartTableCanvas(canvas, data, theme);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;

  const geo = new THREE.PlaneGeometry(390, 50);
  geo.rotateX(-Math.PI / 2);

  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -3,
    polygonOffsetUnits: -3,
  });

  const mesh = new THREE.Mesh(geo, material);
  mesh.name = "smart_table_live_display";
  // Flush on the front apron zone of the drafting table, clearly below the spoon shadow
  mesh.position.set(0, 0.42, 134);
  mesh.renderOrder = 3;
  mesh.userData = {
    smartTagType: "smart_plaque",
    entityKey: "smart_plaque",
    label: "Smart Table Data Plaque",
    actionHint: "Click to open full Spec Sheet",
  };

  return {
    mesh,
    material,
    texture,
    canvas,
    dispose: () => {
      geo.dispose();
      material.dispose();
      texture.dispose();
    },
  };
}

export function updateSmartTableDisplay(
  handles: SmartTableDisplayHandles,
  data: SmartTableDisplayData,
  theme: ResolvedStageTheme
): void {
  drawSmartTableCanvas(handles.canvas, data, theme);
  handles.texture.needsUpdate = true;
}
