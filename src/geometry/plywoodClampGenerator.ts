/**
 * Refined Parametric CNC Plywood / Wood Clamp & 4-Point Corner L-Clamp Generator
 * Primary proposal: interlocking 4-point Corner L-Clamps cut from 12 mm or 18 mm plywood
 * on a 1220 x 2440 mm Mach3 3-axis CNC router. Each L-clamp screws BOTH down into the
 * CNC table AND horizontally into the stock corner (including cylindrical bark-on branches).
 * Emits: annotated nested SVG, clean CAD SVG, 4-point screw-zone setup map SVG,
 * layered DXF, and Mach3 (.tap) G-code with mortise-first cut ordering.
 */

export type PlywoodClampKind =
  | "l_corner_4pt"
  | "flip_cradle"
  | "v_cradle"
  | "cam_holddown"
  | "fork_slot"
  | "corner_brace";

export type ClampStockForm = "slabbed" | "cylindrical_bark";

export interface PlywoodClampParams {
  kind: PlywoodClampKind;
  stockForm: ClampStockForm;    // flat/slabbed lumber vs cylindrical piece with natural bark
  branchDiameterMm: number;     // Measured semi-cleaned branch OD (used for bark jaw & cradle)
  stockLengthMm: number;        // Billet length along X (used for 4-corner screw zone map)
  stockWidthMm: number;         // Billet width along Z/Y (used for 4-corner screw zone map)
  stockThicknessMm: number;     // Billet height/thickness (used for vertical L-wall height)
  plywoodThicknessMm: number;   // 12 or 18 mm structural birch/pine plywood
  boltDiameterMm: number;       // Table bolt: M5=5.4, M6=6.5, M8=8.5, 1/4"=6.8
  slotLengthMm: number;         // Spoilboard / T-track travel slot length
  jawAngleDeg: number;          // V-jaw cradle / bark grip angle (70..120 deg)
  clampLengthMm: number;        // L-clamp horizontal table leg length
  clampWidthMm: number;         // L-clamp foot width
  wallHeightMm: number;         // Vertical stock-screw wall height (auto-sized if 0)
  screwInsetMm: number;         // Corner no-go screw entry margin along stock edges (mm)
  screwDepthMm: number;         // Screw penetration depth into stock corner (mm)
  includeGusset: boolean;       // Cut 90-degree triangular corner bracing ribs
  quantity: number;             // 4 for full corner set, 1..12
  kerfToleranceMm: number;      // Fit clearance per mortise/tenon side (0.15..0.5 mm)
  dogboneFillets: boolean;      // Dogbone relief in internal mortise & pocket corners
  includeIndexPins: boolean;    // Symmetric Ø6/Ø8 A/B flip registration dowel holes
  indexPinDiaMm: number;        // 6.0 or 8.0 mm dowel pins
  indexPinSpanMm: number;       // Center-to-center distance along X
  toolDiameterMm: number;       // 3.175, 6.0, 6.35 mm
  stepdownMm: number;           // Z depth per pass
  feedMmMin: number;
  rpm: number;
  tabCount: number;             // 2..6 holding tabs per piece
  tabWidthMm: number;
  tabHeightMm: number;
  sheetWidthMm: number;         // 1220 mm
  sheetLengthMm: number;        // 2440 mm
}

export const DEFAULT_PLYWOOD_CLAMP_PARAMS: PlywoodClampParams = {
  kind: "l_corner_4pt",
  stockForm: "slabbed",
  branchDiameterMm: 64,
  stockLengthMm: 270,
  stockWidthMm: 86,
  stockThicknessMm: 38,
  plywoodThicknessMm: 18,
  boltDiameterMm: 6.5,
  slotLengthMm: 26,
  jawAngleDeg: 90,
  clampLengthMm: 92,
  clampWidthMm: 54,
  wallHeightMm: 0, // auto-matches stockThicknessMm
  screwInsetMm: 18,
  screwDepthMm: 20,
  includeGusset: true,
  quantity: 4,
  kerfToleranceMm: 0.25,
  dogboneFillets: true,
  includeIndexPins: true,
  indexPinDiaMm: 6.0,
  indexPinSpanMm: 264,
  toolDiameterMm: 6.35,
  stepdownMm: 4.5,
  feedMmMin: 1800,
  rpm: 16000,
  tabCount: 4,
  tabWidthMm: 6,
  tabHeightMm: 2.2,
  sheetWidthMm: 1220,
  sheetLengthMm: 2440,
};

export interface PlywoodScrewRecommendation {
  plywoodMm: 12 | 18;
  mortiseWidthMm: number;
  tableScrewLabel: string;
  stockScrewLabel: string;
  pilotDrillMm: number;
  countersinkMm: number;
  maxRecommendedWallMm: number;
  guideEs: string;
  guideEn: string;
}

export function getPlywoodScrewRecommendation(
  plywoodThicknessMm: number,
  kerfToleranceMm = 0.25
): PlywoodScrewRecommendation {
  const is12 = plywoodThicknessMm <= 14.5;
  const effPly: 12 | 18 = is12 ? 12 : 18;
  const mortiseWidthMm = Number((effPly + kerfToleranceMm).toFixed(2));
  if (is12) {
    return {
      plywoodMm: 12,
      mortiseWidthMm,
      tableScrewLabel: 'M5 / #10 × 1½" (38 mm)',
      stockScrewLabel: '#8 × 1¾" (45 mm) p/ madera',
      pilotDrillMm: 3.2,
      countersinkMm: 8.0,
      maxRecommendedWallMm: 55,
      guideEn: "12 mm ply is fast & light for soft/medium stock up to 55 mm thick. Always use the 90° gusset ribs.",
      guideEs: "Triplay de 12 mm: ligero y rápido para piezas hasta 55 mm. Instala siempre las costillas de refuerzo a 90°.",
    };
  }
  return {
    plywoodMm: 18,
    mortiseWidthMm,
    tableScrewLabel: 'M6 / #10 × 2" (50 mm)',
    stockScrewLabel: '#10 × 2¼" (57 mm) p/ madera',
    pilotDrillMm: 3.8,
    countersinkMm: 9.5,
    maxRecommendedWallMm: 95,
    guideEn: "18 mm ply is recommended for hardwood & cylindrical bark branches — zero flex during roughing.",
    guideEs: "Triplay de 18 mm recomendado para maderas duras y ramas cilíndricas con corteza — rigidez máxima al desbaste.",
  };
}

export interface CornerScrewZone2D {
  id: number;
  label: string;
  x0: number;
  z0: number;
  x1: number;
  z1: number;
  screwEntryX: number;
  screwEntryZ: number;
  dirX: number;
  dirZ: number;
}

export interface StockScrewZonePlan {
  stockLengthMm: number;
  stockWidthMm: number;
  screwInsetMm: number;
  screwDepthMm: number;
  safeLengthMm: number;
  safeWidthMm: number;
  zones: CornerScrewZone2D[];
  fitsSpoon: boolean;
  marginXMm: number;
  marginWMm: number;
  setupMapSvgString: string;
}

export function computeStockScrewZones(
  p: PlywoodClampParams,
  spoonLengthMm: number,
  spoonWidthMm: number
): StockScrewZonePlan {
  const L = Math.max(100, p.stockLengthMm || 270);
  const W = Math.max(40, p.stockWidthMm || (p.stockForm === "cylindrical_bark" ? p.branchDiameterMm : 86));
  const inset = Math.max(8, Math.min(L * 0.25, p.screwInsetMm || 18));
  const depth = Math.max(8, Math.min(W * 0.35, p.screwDepthMm || 20));
  const hl = L * 0.5;
  const hw = W * 0.5;

  // 4 corner screw keep-out pockets (where horizontal L-clamp wood screws enter stock corners)
  const zoneW = Math.min(inset + 6, L * 0.28);
  const zoneD = Math.min(Math.max(12, depth * 0.72), W * 0.34);
  const corners: Array<[number, number, string]> = [
    [-1, -1, "FL"],
    [1, -1, "FR"],
    [-1, 1, "BL"],
    [1, 1, "BR"],
  ];

  const zones: CornerScrewZone2D[] = corners.map(([sx, sz, label], id) => {
    const xEdge = sx * hl;
    const zEdge = sz * hw;
    const xInner = xEdge - sx * zoneW;
    const zInner = zEdge - sz * zoneD;
    return {
      id,
      label,
      x0: Math.min(xEdge, xInner),
      z0: Math.min(zEdge, zInner),
      x1: Math.max(xEdge, xInner),
      z1: Math.max(zEdge, zInner),
      screwEntryX: xEdge - sx * (inset * 0.42),
      screwEntryZ: zEdge,
      dirX: 0,
      dirZ: -sz,
    };
  });

  // Safe interior carving envelope strictly inside the 4 corner screw zones along X
  const safeLengthMm = Number(Math.max(40, L - zoneW * 2 - 4).toFixed(1));
  const safeWidthMm = Number(Math.max(24, W - (p.stockForm === "cylindrical_bark" ? 12 : 8)).toFixed(1));
  const marginXMm = Number(((safeLengthMm - spoonLengthMm) * 0.5).toFixed(1));
  const marginWMm = Number(((safeWidthMm - spoonWidthMm) * 0.5).toFixed(1));
  const fitsSpoon = marginXMm >= 2 && marginWMm >= 2;

  // Build crisp top-down 4-Point Corner L-Clamp + Screw No-Go Zone setup diagram SVG
  const padX = Math.max(54, p.clampWidthMm * 0.7 + 30);
  const padZ = Math.max(46, p.clampLengthMm * 0.45 + 20);
  const vbW = L + padX * 2;
  const vbH = W + padZ * 2;
  const ply = p.plywoodThicknessMm <= 14.5 ? 12 : 18;
  const footW = Math.min(54, Math.max(30, p.clampWidthMm * 0.65));
  const footL = Math.min(48, Math.max(28, p.clampLengthMm * 0.36));

  const clampSvg = corners
    .map(([sx, sz, lbl]) => {
      const fx = sx < 0 ? -hl + 2 : hl - footW - 2;
      const fz = sz < 0 ? -hw - footL : hw;
      const wallZ = sz < 0 ? -hw - ply * 0.7 : hw;
      const screwStartZ = sz < 0 ? -hw - ply * 0.5 : hw + ply * 0.5;
      const screwTipZ = sz < 0 ? -hw + depth * 0.62 : hw - depth * 0.62;
      const sx1 = sx < 0 ? -hl + inset * 0.45 : hl - inset * 0.45;
      const sx2 = sx < 0 ? -hl + inset * 1.15 : hl - inset * 1.15;
      const tBoltX = fx + footW * 0.5;
      const tBoltZ = sz < 0 ? fz + footL * 0.42 : fz + footL * 0.58;
      return `
        <g>
          <!-- Horizontal table foot (screws to CNC spoilboard) -->
          <rect x="${fx.toFixed(1)}" y="${fz.toFixed(1)}" width="${footW.toFixed(1)}" height="${footL.toFixed(1)}" rx="3" fill="rgba(217,119,6,0.22)" stroke="#f59e0b" stroke-width="1.4" />
          <!-- Vertical plywood wall pressing against stock corner -->
          <rect x="${(fx - 1).toFixed(1)}" y="${wallZ.toFixed(1)}" width="${(footW + 2).toFixed(1)}" height="${(ply * 0.7).toFixed(1)}" rx="1.5" fill="rgba(245,158,11,0.58)" stroke="#fcd34d" stroke-width="1.1" />
          <!-- Table anchor bolt/screw -->
          <circle cx="${tBoltX.toFixed(1)}" cy="${tBoltZ.toFixed(1)}" r="4.1" fill="#0f172a" stroke="#38bdf8" stroke-width="1.5" />
          <line x1="${(tBoltX - 2.2).toFixed(1)}" y1="${tBoltZ.toFixed(1)}" x2="${(tBoltX + 2.2).toFixed(1)}" y2="${tBoltZ.toFixed(1)}" stroke="#38bdf8" stroke-width="1.1" />
          <line x1="${tBoltX.toFixed(1)}" y1="${(tBoltZ - 2.2).toFixed(1)}" x2="${tBoltX.toFixed(1)}" y2="${(tBoltZ + 2.2).toFixed(1)}" stroke="#38bdf8" stroke-width="1.1" />
          <!-- Horizontal stock-entry wood screws (red/orange shafts) -->
          <line x1="${sx1.toFixed(1)}" y1="${screwStartZ.toFixed(1)}" x2="${sx1.toFixed(1)}" y2="${screwTipZ.toFixed(1)}" stroke="#fb7185" stroke-width="2.1" stroke-dasharray="3 1.5" />
          <line x1="${sx2.toFixed(1)}" y1="${screwStartZ.toFixed(1)}" x2="${sx2.toFixed(1)}" y2="${screwTipZ.toFixed(1)}" stroke="#fb7185" stroke-width="2.1" stroke-dasharray="3 1.5" />
          <text x="${tBoltX.toFixed(1)}" y="${(sz < 0 ? fz - 4 : fz + footL + 10).toFixed(1)}" fill="#fcd34d" font-size="8.5" font-family="monospace" text-anchor="middle">${lbl} L-${ply}</text>
        </g>`;
    })
    .join("");

  const zoneSvg = zones
    .map(
      (z) =>
        `<rect x="${z.x0.toFixed(1)}" y="${z.z0.toFixed(1)}" width="${(z.x1 - z.x0).toFixed(1)}" height="${(z.z1 - z.z0).toFixed(1)}" fill="rgba(239,68,68,0.22)" stroke="#ef4444" stroke-dasharray="3 2" stroke-width="1.1" />`
    )
    .join("");

  // Stock silhouette: rectangular billet OR organic cylindrical bark branch
  const stockSvg =
    p.stockForm === "cylindrical_bark"
      ? `<path d="M${-hl},${(-hw * 0.88).toFixed(1)} Q0,${(-hw * 1.04).toFixed(1)} ${hl},${(-hw * 0.82).toFixed(1)} L${hl},${(hw * 0.82).toFixed(1)} Q0,${(hw * 1.04).toFixed(1)} ${-hl},${(hw * 0.88).toFixed(1)} Z" fill="rgba(120,76,42,0.42)" stroke="#c28b59" stroke-width="2.6" />
         <path d="M${(-hl + 4).toFixed(1)},${(-hw * 0.72).toFixed(1)} Q0,${(-hw * 0.85).toFixed(1)} ${(hl - 4).toFixed(1)},${(-hw * 0.66).toFixed(1)} L${(hl - 4).toFixed(1)},${(hw * 0.66).toFixed(1)} Q0,${(hw * 0.85).toFixed(1)} ${(-hl + 4).toFixed(1)},${(hw * 0.72).toFixed(1)} Z" fill="rgba(210,168,120,0.16)" stroke="#d6b08a" stroke-dasharray="4 3" stroke-width="0.9" />`
      : `<rect x="${-hl}" y="${-hw}" width="${L}" height="${W}" rx="2" fill="rgba(180,126,72,0.26)" stroke="#d99b52" stroke-width="1.6" />`;

  const spoonStroke = fitsSpoon ? "#38bdf8" : "#f87171";
  const spoonFill = fitsSpoon ? "rgba(56,189,248,0.18)" : "rgba(248,113,113,0.20)";

  const setupMapSvgString = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="${(-vbW * 0.5).toFixed(1)} ${(-vbH * 0.5).toFixed(1)} ${vbW.toFixed(1)} ${vbH.toFixed(1)}">
  <rect x="${(-vbW * 0.5 + 3).toFixed(1)}" y="${(-vbH * 0.5 + 3).toFixed(1)}" width="${(vbW - 6).toFixed(1)}" height="${(vbH - 6).toFixed(1)}" rx="6" fill="rgba(7,13,24,0.85)" stroke="#334155" stroke-dasharray="4 3" stroke-width="1" />
  ${stockSvg}
  ${zoneSvg}
  <!-- Safe interior carving zone (inside 4 corner screw keep-outs) -->
  <rect x="${(-safeLengthMm * 0.5).toFixed(1)}" y="${(-safeWidthMm * 0.5).toFixed(1)}" width="${safeLengthMm.toFixed(1)}" height="${safeWidthMm.toFixed(1)}" rx="3" fill="none" stroke="#34d399" stroke-dasharray="5 3" stroke-width="1.35" />
  <!-- Current spoon footprint -->
  <rect x="${(-spoonLengthMm * 0.5).toFixed(1)}" y="${(-spoonWidthMm * 0.5).toFixed(1)}" width="${spoonLengthMm.toFixed(1)}" height="${spoonWidthMm.toFixed(1)}" rx="${(spoonWidthMm * 0.42).toFixed(1)}" fill="${spoonFill}" stroke="${spoonStroke}" stroke-width="1.6" />
  ${clampSvg}
  <text x="0" y="${(-vbH * 0.5 + 14).toFixed(1)}" fill="#cbd5e1" font-size="8.5" font-family="monospace" text-anchor="middle">SAFE CARVE ZONE: ${safeLengthMm} × ${safeWidthMm} mm · ${fitsSpoon ? "SPOON CLEAR ✓" : "SCREW CONFLICT ⚠"}</text>
  <text x="0" y="${(vbH * 0.5 - 7).toFixed(1)}" fill="#94a3b8" font-size="7.6" font-family="monospace" text-anchor="middle">4× L-Clamp (${ply}mm Ply) · Blue = Table Screw · Red = Stock Corner Screw · Green = Safe Zone</text>
</svg>`;

  return {
    stockLengthMm: L,
    stockWidthMm: W,
    screwInsetMm: inset,
    screwDepthMm: depth,
    safeLengthMm,
    safeWidthMm,
    zones,
    fitsSpoon,
    marginXMm,
    marginWMm,
    setupMapSvgString,
  };
}

export interface ClampTabMarker {
  x: number;
  y: number;
}

export interface ClampProfile2D {
  outer: Array<[number, number]>;
  holes: Array<Array<[number, number]>>;       // bolt slots, mortise slots & screw pilots
  mortises: Array<Array<[number, number]>>;    // interlocking plywood mortise slots (cut first!)
  screwHoles: Array<Array<[number, number]>>;  // pilot holes for wood screws (table + stock)
  indexPins: Array<Array<[number, number]>>;   // A/B registration dowel holes
  engraveLines: Array<Array<[number, number]>>; // centerline / assembly tick marks
  tabs: ClampTabMarker[];
  widthMm: number;
  heightMm: number;
  label: string;
  partRole?: "base" | "wall" | "gusset" | "bark_cleat" | "jig";
}

export interface NestedClampLayout {
  profiles: Array<ClampProfile2D & { x: number; y: number; index: number }>;
  usedWidthMm: number;
  usedHeightMm: number;
  fitsBed: boolean;
  svgString: string;       // annotated preview SVG (with callouts & tab markers)
  svgExportString: string; // clean CAM-ready SVG without annotations
  dxfString: string;
  gcodeString: string;
  estMinutes: number;
  passes: number;
  totalTabs: number;
  pinHoleCount: number;
  boltHoleCount: number;
  screwHoleCount: number;
  mortiseCount: number;
  partCount: number;
  screwRec: PlywoodScrewRecommendation;
}

function makeRoundedSlot(cx: number, cy: number, len: number, width: number, segs = 10): Array<[number, number]> {
  const r = width * 0.5;
  const half = Math.max(0.5, len * 0.5 - r);
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= segs; i++) {
    const a = -Math.PI * 0.5 + (i / segs) * Math.PI;
    pts.push([cx + half + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  for (let i = 0; i <= segs; i++) {
    const a = Math.PI * 0.5 + (i / segs) * Math.PI;
    pts.push([cx - half + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}

function makeCircle(cx: number, cy: number, r: number, segs = 18): Array<[number, number]> {
  return Array.from({ length: segs }, (_, i) => {
    const a = (i / segs) * Math.PI * 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r] as [number, number];
  });
}

function makeRoundedRect(
  x0: number,
  y0: number,
  w: number,
  h: number,
  r: number,
  dogbone = false,
  toolR = 3.175
): Array<[number, number]> {
  if (dogbone) {
    const d = Math.max(1.2, toolR * 0.62);
    return [
      [x0 + d, y0],
      [x0 + w - d, y0],
      [x0 + w + d * 0.35, y0 - d * 0.35],
      [x0 + w, y0 + d],
      [x0 + w, y0 + h - d],
      [x0 + w + d * 0.35, y0 + h + d * 0.35],
      [x0 + w - d, y0 + h],
      [x0 + d, y0 + h],
      [x0 - d * 0.35, y0 + h + d * 0.35],
      [x0, y0 + h - d],
      [x0, y0 + d],
      [x0 - d * 0.35, y0 - d * 0.35],
    ];
  }
  const rad = Math.max(0.5, Math.min(r, w * 0.45, h * 0.45));
  const segs = 5;
  const pts: Array<[number, number]> = [];
  const corners: Array<[number, number, number]> = [
    [x0 + w - rad, y0 + rad, -Math.PI * 0.5],
    [x0 + w - rad, y0 + h - rad, 0],
    [x0 + rad, y0 + h - rad, Math.PI * 0.5],
    [x0 + rad, y0 + rad, Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= segs; i++) {
      const a = a0 + (i / segs) * (Math.PI * 0.5);
      pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]);
    }
  }
  return pts;
}

function sampleTabMarkers(outer: Array<[number, number]>, count: number): ClampTabMarker[] {
  const n = outer.length;
  if (n < 4 || count <= 0) return [];
  const c = Math.max(2, Math.min(6, Math.round(count)));
  const res: ClampTabMarker[] = [];
  for (let i = 0; i < c; i++) {
    const idx = Math.floor(((i + 0.5) / c) * n) % n;
    res.push({ x: outer[idx][0], y: outer[idx][1] });
  }
  return res;
}

/**
 * Builds the 3 interlocking CNC-cuttable plywood parts for one 4-point Corner L-Clamp:
 * 1) Base Table Leg (screws down to spoilboard/table + holds mortise slot)
 * 2) Vertical Stock-Grip Wall (tenon drops into base mortise + screws into stock corner / bark)
 * 3) Optional 90° Triangular Gusset Rib (stiffens the L-joint against hardwood roughing loads)
 */
function buildInterlockingLClampParts(p: PlywoodClampParams): ClampProfile2D[] {
  const screwRec = getPlywoodScrewRecommendation(p.plywoodThicknessMm, p.kerfToleranceMm);
  const ply = screwRec.plywoodMm;
  const mortiseW = screwRec.mortiseWidthMm;
  const toolR = Math.max(1.5, p.toolDiameterMm * 0.5);
  const boltW = Math.max(4.8, p.boltDiameterMm + p.kerfToleranceMm * 2);
  const pilotR = Math.max(1.5, screwRec.pilotDrillMm * 0.5);
  const footW = Math.max(44, Math.min(92, p.clampWidthMm));
  const footL = Math.max(66, Math.min(140, p.clampLengthMm));
  const slotLen = Math.max(boltW + 8, Math.min(footL - 36, p.slotLengthMm));
  const wallH = Math.max(
    ply + 24,
    p.wallHeightMm > 0
      ? p.wallHeightMm
      : p.stockForm === "cylindrical_bark"
      ? Math.round(Math.max(p.stockThicknessMm, p.branchDiameterMm * 0.78) + 10)
      : Math.round(Math.max(32, p.stockThicknessMm + 8))
  );
  const tenonW = Math.max(22, footW * 0.54);
  const isBark = p.stockForm === "cylindrical_bark";

  const parts: ClampProfile2D[] = [];

  // --- PART A: Horizontal Base Table Foot (screws to CNC table) ---
  const baseOuter = makeRoundedRect(0, 0, footW, footL, 5, false, toolR);
  const mortiseX = (footW - tenonW) * 0.5;
  const mortiseY = footL - ply - 10; // front edge backs the vertical stock wall
  const baseMortises: Array<Array<[number, number]>> = [
    makeRoundedRect(mortiseX, mortiseY, tenonW, mortiseW, 1.5, p.dogboneFillets, toolR),
  ];
  // Center T-track / bolt slot + 2 wood-screw table anchor holes
  const baseHoles: Array<Array<[number, number]>> = [
    makeRoundedSlot(footW * 0.5, footL * 0.34, Math.min(34, slotLen), boltW),
  ];
  const baseScrews: Array<Array<[number, number]>> = [
    makeCircle(11, footL * 0.16, pilotR),
    makeCircle(footW - 11, footL * 0.16, pilotR),
    makeCircle(11, mortiseY - 12, pilotR),
    makeCircle(footW - 11, mortiseY - 12, pilotR),
  ];
  parts.push({
    outer: baseOuter,
    holes: baseHoles,
    mortises: baseMortises,
    screwHoles: baseScrews,
    indexPins: p.includeIndexPins ? [makeCircle(footW * 0.5, mortiseY - 12, Math.max(2.0, p.indexPinDiaMm * 0.5), 16)] : [],
    engraveLines: [[[footW * 0.5, 4], [footW * 0.5, footL - 4]]],
    tabs: sampleTabMarkers(baseOuter, p.tabCount),
    widthMm: footW,
    heightMm: footL,
    label: `BASE L-${ply}`,
    partRole: "base",
  });

  // --- PART B: Vertical Stock-Screw Wall (tenon tab + horizontal wood screw holes into stock corner) ---
  const tStart = (footW - tenonW) * 0.5;
  const tEnd = tStart + tenonW;
  const tenonDepth = ply;
  const wallOuter: Array<[number, number]> = [
    [0, tenonDepth],
    [tStart, tenonDepth],
    [tStart, 0],
    [tEnd, 0],
    [tEnd, tenonDepth],
    [footW, tenonDepth],
    [footW, tenonDepth + wallH],
  ];
  if (isBark) {
    // Concave top/shoulder relief scallop + dual tangent wings to hug cylindrical bark cleanly
    const dip = Math.min(12, Math.max(4, wallH * 0.18));
    const segs = 10;
    for (let i = segs; i >= 0; i--) {
      const f = i / segs;
      const x = f * footW;
      const curve = Math.sin(f * Math.PI) * dip;
      wallOuter.push([Number(x.toFixed(2)), Number((tenonDepth + wallH - curve).toFixed(2))]);
    }
  } else {
    wallOuter.push([0, tenonDepth + wallH]);
  }

  // Horizontal stock-entry wood screw holes (2 staggered screws or 3 for bark cylinders!)
  const wallScrews: Array<Array<[number, number]>> = [];
  if (isBark) {
    // Angled/triangulated grip pattern for cylindrical pieces with natural bark
    wallScrews.push(
      makeCircle(footW * 0.24, tenonDepth + wallH * 0.42, pilotR),
      makeCircle(footW * 0.76, tenonDepth + wallH * 0.42, pilotR),
      makeCircle(footW * 0.5, tenonDepth + wallH * 0.7, pilotR)
    );
  } else {
    wallScrews.push(
      makeCircle(footW * 0.28, tenonDepth + wallH * 0.56, pilotR),
      makeCircle(footW * 0.72, tenonDepth + wallH * 0.56, pilotR)
    );
  }
  // Vertical height adjustment slot centered below screw holes for wood versatility
  const wallHoles: Array<Array<[number, number]>> = [
    makeRoundedSlot(footW * 0.5, tenonDepth + Math.max(14, wallH * 0.26), Math.min(20, footW * 0.36), Math.max(5.2, pilotR * 2.15)),
  ];
  parts.push({
    outer: wallOuter,
    holes: wallHoles,
    mortises: [],
    screwHoles: wallScrews,
    indexPins: [],
    engraveLines: [
      [[0, tenonDepth + 0.5], [footW, tenonDepth + 0.5]],
      [[footW * 0.5, tenonDepth + 4], [footW * 0.5, tenonDepth + wallH - 6]],
    ],
    tabs: sampleTabMarkers(wallOuter, Math.max(3, Math.min(4, p.tabCount))),
    widthMm: footW,
    heightMm: wallH + tenonDepth,
    label: isBark ? `WALL BARK-${ply}` : `WALL L-${ply}`,
    partRole: "wall",
  });

  // --- PART C: Optional 90° Triangular Gusset Rib (locks L-joint square!) ---
  if (p.includeGusset) {
    const gBase = Math.max(32, Math.min(62, footL * 0.52));
    const gRise = Math.max(28, Math.min(54, wallH * 0.72));
    const gussetOuter: Array<[number, number]> = [
      [0, 0],
      [gBase, 0],
      [gBase, 8],
      [10, gRise],
      [0, gRise],
    ];
    parts.push({
      outer: gussetOuter,
      holes: [],
      mortises: [],
      screwHoles: [makeCircle(12, 12, pilotR)],
      indexPins: [],
      engraveLines: [],
      tabs: sampleTabMarkers(gussetOuter, 2),
      widthMm: gBase,
      heightMm: gRise,
      label: `GUSSET-${ply}`,
      partRole: "gusset",
    });
  }

  return parts;
}

function buildBarkVCleatProfile(p: PlywoodClampParams): ClampProfile2D {
  const screwRec = getPlywoodScrewRecommendation(p.plywoodThicknessMm, p.kerfToleranceMm);
  const cradleR = Math.max(16, p.branchDiameterMm * 0.5 + p.kerfToleranceMm);
  const halfAngleRad = ((Math.max(60, Math.min(125, p.jawAngleDeg)) * 0.5) * Math.PI) / 180;
  const vDepth = Math.max(16, Math.min(cradleR * 1.05, (cradleR * 0.85) / Math.tan(halfAngleRad)));
  const span = Math.max(92, cradleR * 2 + 44);
  const halfSpan = span * 0.5;
  const h = Math.max(46, vDepth + 24);
  const mouthHalfW = Math.min(halfSpan - 18, cradleR * 0.9);
  const pilotR = Math.max(1.5, screwRec.pilotDrillMm * 0.5);

  const outer: Array<[number, number]> = [
    [-halfSpan, 0],
    [halfSpan, 0],
    [halfSpan, h],
    [mouthHalfW, h],
  ];
  const segs = 12;
  for (let i = 0; i <= segs; i++) {
    const th = (i / segs) * Math.PI;
    const x = Math.cos(th) * mouthHalfW;
    const arcY = Math.sin(th) * vDepth;
    const vY = (1 - Math.abs(Math.cos(th))) * vDepth;
    outer.push([Number(x.toFixed(2)), Number((h - (arcY * 0.4 + vY * 0.6)).toFixed(2))]);
  }
  outer.push([-mouthHalfW, h], [-halfSpan, h]);

  return {
    outer,
    holes: [],
    mortises: [],
    screwHoles: [
      makeCircle(-halfSpan + 11, 14, pilotR),
      makeCircle(halfSpan - 11, 14, pilotR),
    ],
    indexPins: [],
    engraveLines: [[[0, 2], [0, h - vDepth - 2]]],
    tabs: sampleTabMarkers(outer, 3),
    widthMm: span,
    heightMm: h,
    label: `BARK-V ${screwRec.plywoodMm}`,
    partRole: "bark_cleat",
  };
}

function buildSingleClampProfile(p: PlywoodClampParams): ClampProfile2D {
  const L = Math.max(65, p.clampLengthMm);
  const W = Math.max(40, p.clampWidthMm);
  const boltW = Math.max(4.5, p.boltDiameterMm + p.kerfToleranceMm * 2);
  const slotLen = Math.max(boltW + 6, p.slotLengthMm);
  const cradleR = Math.max(12, p.branchDiameterMm * 0.5 + p.kerfToleranceMm);
  const pinR = Math.max(2.0, (p.indexPinDiaMm + p.kerfToleranceMm) * 0.5);
  const toolR = Math.max(1.5, p.toolDiameterMm * 0.5);
  const screwRec = getPlywoodScrewRecommendation(p.plywoodThicknessMm, p.kerfToleranceMm);
  const pilotR = Math.max(1.5, screwRec.pilotDrillMm * 0.5);
  const engraveLines: Array<Array<[number, number]>> = [];
  const indexPins: Array<Array<[number, number]>> = [];

  if (p.kind === "flip_cradle") {
    const plateL = Math.max(L + 110, Math.min(480, p.indexPinSpanMm + 48));
    const plateW = Math.max(W + 38, cradleR * 2 + 58);
    const halfL = plateL * 0.5;
    const halfW = plateW * 0.5;

    const outer = makeRoundedRect(-halfL, -halfW, plateL, plateW, 10, false, toolR);
    const winL = Math.max(70, plateL - 82);
    const winW = Math.max(28, Math.min(plateW - 36, cradleR * 1.45));
    const holes: Array<Array<[number, number]>> = [
      makeRoundedRect(-winL * 0.5, -winW * 0.5, winL, winW, 6, p.dogboneFillets, toolR),
      makeRoundedSlot(-halfL + 22, -halfW + 13, Math.min(26, slotLen), boltW),
      makeRoundedSlot(halfL - 22, -halfW + 13, Math.min(26, slotLen), boltW),
      makeRoundedSlot(-halfL + 22, halfW - 13, Math.min(26, slotLen), boltW),
      makeRoundedSlot(halfL - 22, halfW - 13, Math.min(26, slotLen), boltW),
    ];

    if (p.includeIndexPins) {
      const px = Math.min(halfL - 18, Math.max(winL * 0.5 + 14, p.indexPinSpanMm * 0.5));
      indexPins.push(makeCircle(-px, 0, pinR, 20), makeCircle(px, 0, pinR, 20));
    }

    engraveLines.push(
      [[-halfL + 8, 0], [halfL - 8, 0]],
      [[0, -halfW + 5], [0, -winW * 0.5 - 3]],
      [[0, winW * 0.5 + 3], [0, halfW - 5]]
    );

    return {
      outer,
      holes,
      mortises: [],
      screwHoles: [],
      indexPins,
      engraveLines,
      tabs: sampleTabMarkers(outer, p.tabCount),
      widthMm: plateL,
      heightMm: plateW,
      label: "A/B FLIP JIG",
      partRole: "jig",
    };
  }

  if (p.kind === "v_cradle") {
    return {
      ...buildBarkVCleatProfile(p),
      label: `V-${p.jawAngleDeg}° CRADLE`,
    };
  }

  if (p.kind === "cam_holddown") {
    const rBase = Math.max(26, Math.min(58, W * 0.55));
    const outer: Array<[number, number]> = [];
    const segs = 40;
    for (let i = 0; i < segs; i++) {
      const th = (i / segs) * Math.PI * 2;
      const spiral = rBase * (0.74 + 0.36 * (i / segs));
      outer.push([Math.cos(th) * spiral, Math.sin(th) * spiral]);
    }
    const holes: Array<Array<[number, number]>> = [makeCircle(-rBase * 0.14, 0, boltW * 0.52)];
    if (p.includeIndexPins) {
      indexPins.push(makeCircle(rBase * 0.56, 0, Math.max(2.2, pinR * 0.8), 16));
    }
    engraveLines.push([[0, 0], [rBase * 0.9, 0]]);
    return {
      outer,
      holes,
      mortises: [],
      screwHoles: [],
      indexPins,
      engraveLines,
      tabs: sampleTabMarkers(outer, p.tabCount),
      widthMm: rBase * 2.3,
      heightMm: rBase * 2.3,
      label: "ECCENTRIC CAM",
    };
  }

  if (p.kind === "corner_brace") {
    const arm = Math.max(76, L * 0.85);
    const thick = Math.max(30, W * 0.54);
    const d = p.dogboneFillets ? Math.max(1.4, toolR * 0.65) : 0;
    const outer: Array<[number, number]> = p.dogboneFillets
      ? [
          [0, 0], [arm, 0], [arm, thick],
          [thick + d, thick], [thick - d * 0.3, thick + d * 0.3], [thick, thick + d],
          [thick, arm], [0, arm],
        ]
      : [[0, 0], [arm, 0], [arm, thick], [thick, thick], [thick, arm], [0, arm]];
    const holes: Array<Array<[number, number]>> = [
      makeRoundedSlot(arm * 0.66, thick * 0.5, Math.min(28, slotLen), boltW),
      makeRoundedSlot(thick * 0.5, arm * 0.66, Math.min(28, slotLen), boltW),
    ];
    const screwHoles: Array<Array<[number, number]>> = [
      makeCircle(arm - 12, thick * 0.5, pilotR),
      makeCircle(thick * 0.5, arm - 12, pilotR),
    ];
    if (p.includeIndexPins) {
      indexPins.push(makeCircle(thick * 0.5, thick * 0.5, pinR, 18));
    }
    return {
      outer,
      holes,
      mortises: [],
      screwHoles,
      indexPins,
      engraveLines,
      tabs: sampleTabMarkers(outer, p.tabCount),
      widthMm: arm,
      heightMm: arm,
      label: "DATUM L-STOP",
    };
  }

  // Stepped Fork Hold-Down Strap Clamp
  const halfL = L * 0.5;
  const halfW = W * 0.5;
  const outer: Array<[number, number]> = [
    [-halfL, -halfW * 0.62], [-halfL * 0.7, -halfW], [halfL * 0.74, -halfW],
    [halfL, -halfW * 0.44], [halfL, halfW * 0.44], [halfL * 0.74, halfW],
    [-halfL * 0.7, halfW], [-halfL, halfW * 0.62],
  ];
  const holes: Array<Array<[number, number]>> = [
    makeRoundedSlot(-halfL * 0.06, 0, Math.min(L * 0.48, Math.max(24, slotLen)), boltW),
  ];
  if (p.includeIndexPins) {
    indexPins.push(makeCircle(-halfL + 16, 0, Math.max(2.2, pinR * 0.85), 16));
  }
  engraveLines.push([[halfL * 0.52, -halfW * 0.72], [halfL * 0.52, halfW * 0.72]]);
  return {
    outer,
    holes,
    mortises: [],
    screwHoles: [],
    indexPins,
    engraveLines,
    tabs: sampleTabMarkers(outer, p.tabCount),
    widthMm: L,
    heightMm: W,
    label: "FORK STRAP",
  };
}

function boundsOf(pts: Array<[number, number]>) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const [x, y] of pts) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return { minX, maxX, minY, maxY, w: maxX - minX, h: maxY - minY };
}

function translateProfile(
  base: ClampProfile2D,
  ox: number,
  oy: number,
  index: number
): ClampProfile2D & { x: number; y: number; index: number } {
  const b = boundsOf(base.outer);
  const shift = (arr: Array<[number, number]>) =>
    arr.map(([px, py]) => [Number((px + ox).toFixed(2)), Number((py + oy).toFixed(2))] as [number, number]);
  return {
    ...base,
    index,
    x: ox,
    y: oy,
    widthMm: b.w,
    heightMm: b.h,
    outer: shift(base.outer),
    holes: base.holes.map(shift),
    mortises: base.mortises.map(shift),
    screwHoles: base.screwHoles.map(shift),
    indexPins: base.indexPins.map(shift),
    engraveLines: base.engraveLines.map(shift),
    tabs: base.tabs.map((t) => ({ x: Number((t.x + ox).toFixed(2)), y: Number((t.y + oy).toFixed(2)) })),
  };
}

export function generateNestedPlywoodClamps(p: PlywoodClampParams): NestedClampLayout {
  const screwRec = getPlywoodScrewRecommendation(p.plywoodThicknessMm, p.kerfToleranceMm);
  const gap = Math.max(14, p.toolDiameterMm * 2.4);
  const margin = 16;
  const qty = Math.max(1, Math.min(12, Math.round(p.quantity)));
  const profiles: Array<ClampProfile2D & { x: number; y: number; index: number }> = [];

  let usedWidthMm = 0;
  let usedHeightMm = 0;

  if (p.kind === "l_corner_4pt") {
    // Organized row-by-row nesting on a single 12 mm or 18 mm plywood sheet:
    // Row 1: qty × BASE Table Legs
    // Row 2: qty × WALL Stock-Screw Legs
    // Row 3: qty × GUSSET Ribs (optional) + 2× Bark Anti-Roll V-Cleats (when cylindrical_bark)
    const setParts = buildInterlockingLClampParts(p);
    const basePart = setParts[0];
    const wallPart = setParts[1];
    const gussetPart = p.includeGusset ? setParts[2] : null;
    const barkPart = p.stockForm === "cylindrical_bark" ? buildBarkVCleatProfile(p) : null;

    let curY = margin;
    let maxRowW = 0;
    let partIdx = 1;

    // Row 1: Base Feet
    const baseB = boundsOf(basePart.outer);
    for (let i = 0; i < qty; i++) {
      const ox = margin + i * (baseB.w + gap) - baseB.minX;
      const oy = curY - baseB.minY;
      profiles.push(translateProfile({ ...basePart, label: `BASE #${i + 1}` }, ox, oy, partIdx++));
    }
    maxRowW = Math.max(maxRowW, margin * 2 + qty * baseB.w + Math.max(0, qty - 1) * gap);
    curY += baseB.h + gap;

    // Row 2: Vertical Stock-Grip Walls
    const wallB = boundsOf(wallPart.outer);
    for (let i = 0; i < qty; i++) {
      const ox = margin + i * (wallB.w + gap) - wallB.minX;
      const oy = curY - wallB.minY;
      profiles.push(
        translateProfile(
          { ...wallPart, label: `${p.stockForm === "cylindrical_bark" ? "BARK" : "WALL"} #${i + 1}` },
          ox,
          oy,
          partIdx++
        )
      );
    }
    maxRowW = Math.max(maxRowW, margin * 2 + qty * wallB.w + Math.max(0, qty - 1) * gap);
    curY += wallB.h + gap;

    // Row 3: Gussets + Optional Bark V-Cleats
    if (gussetPart || barkPart) {
      let curX = margin;
      let rowH = 0;
      if (gussetPart) {
        const gB = boundsOf(gussetPart.outer);
        for (let i = 0; i < qty; i++) {
          profiles.push(translateProfile({ ...gussetPart, label: `GUS #${i + 1}` }, curX - gB.minX, curY - gB.minY, partIdx++));
          curX += gB.w + gap;
        }
        rowH = Math.max(rowH, gB.h);
      }
      if (barkPart) {
        const bkB = boundsOf(barkPart.outer);
        for (let i = 0; i < 2; i++) {
          profiles.push(translateProfile({ ...barkPart, label: `BARK-V #${i + 1}` }, curX - bkB.minX, curY - bkB.minY, partIdx++));
          curX += bkB.w + gap;
        }
        rowH = Math.max(rowH, bkB.h);
      }
      maxRowW = Math.max(maxRowW, curX - gap + margin);
      curY += rowH + gap;
    }

    usedWidthMm = Number(maxRowW.toFixed(1));
    usedHeightMm = Number((curY - gap + margin).toFixed(1));
  } else {
    const base = buildSingleClampProfile(p);
    const b = boundsOf(base.outer);
    const cols = qty === 1 ? 1 : p.kind === "flip_cradle" ? 1 : Math.max(2, Math.ceil(Math.sqrt(qty)));
    for (let idx = 0; idx < qty; idx++) {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const ox = margin + col * (b.w + gap) - b.minX;
      const oy = margin + row * (b.h + gap) - b.minY;
      profiles.push(translateProfile(base, ox, oy, idx + 1));
    }
    const rows = Math.ceil(qty / cols);
    usedWidthMm = Number((margin * 2 + cols * b.w + (cols - 1) * gap).toFixed(1));
    usedHeightMm = Number((margin * 2 + rows * b.h + (rows - 1) * gap).toFixed(1));
  }

  const fitsBed = usedWidthMm <= p.sheetLengthMm && usedHeightMm <= p.sheetWidthMm;
  const pathOf = (pts: Array<[number, number]>, close = true) =>
    pts.map((pt, i) => `${i === 0 ? "M" : "L"}${pt[0].toFixed(2)},${pt[1].toFixed(2)}`).join(" ") + (close ? " Z" : "");

  const cleanBody = profiles
    .map(
      (pr) =>
        `<g id="part-${pr.index}">` +
        `<path d="${pathOf(pr.outer)}" fill="none" stroke="#d97706" stroke-width="1.5" />` +
        pr.mortises.map((m) => `<path d="${pathOf(m)}" fill="none" stroke="#a855f7" stroke-width="1.25" />`).join("") +
        pr.holes.map((h) => `<path d="${pathOf(h)}" fill="none" stroke="#0284c7" stroke-width="1.15" />`).join("") +
        pr.screwHoles.map((s) => `<path d="${pathOf(s)}" fill="none" stroke="#f43f5e" stroke-width="1.1" />`).join("") +
        pr.indexPins.map((pin) => `<path d="${pathOf(pin)}" fill="none" stroke="#22c55e" stroke-width="1.25" />`).join("") +
        pr.engraveLines.map((ln) => `<path d="${pathOf(ln, false)}" fill="none" stroke="#94a3b8" stroke-dasharray="3 2.5" stroke-width="0.7" />`).join("") +
        `</g>`
    )
    .join("\n  ");

  const svgExportString = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${usedWidthMm}mm" height="${usedHeightMm}mm" viewBox="0 0 ${usedWidthMm} ${usedHeightMm}">
  <rect x="0.5" y="0.5" width="${usedWidthMm - 1}" height="${usedHeightMm - 1}" fill="none" stroke="#64748b" stroke-dasharray="4 3" stroke-width="0.8" />
  ${cleanBody}
</svg>`;

  const tabDotR = Math.max(2.0, usedWidthMm * 0.0085);
  const labelFont = Math.max(6.2, Math.min(9.5, usedWidthMm * 0.019));
  const annotatedBody = profiles
    .map((pr) => {
      const pb = boundsOf(pr.outer);
      const cx = (pb.minX + pb.maxX) * 0.5;
      const cy = pb.minY - 3;
      const fillOuter =
        pr.partRole === "base"
          ? "rgba(217,119,6,0.11)"
          : pr.partRole === "wall"
          ? "rgba(56,189,248,0.09)"
          : pr.partRole === "bark_cleat"
          ? "rgba(180,112,56,0.16)"
          : "rgba(245,158,11,0.08)";
      return (
        `<g id="part-${pr.index}">` +
        `<path d="${pathOf(pr.outer)}" fill="${fillOuter}" stroke="#f59e0b" stroke-width="1.6" />` +
        pr.mortises.map((m) => `<path d="${pathOf(m)}" fill="rgba(168,85,247,0.22)" stroke="#c084fc" stroke-width="1.35" />`).join("") +
        pr.holes.map((h) => `<path d="${pathOf(h)}" fill="rgba(2,132,199,0.18)" stroke="#38bdf8" stroke-width="1.2" />`).join("") +
        pr.screwHoles.map((s) => `<path d="${pathOf(s)}" fill="rgba(244,63,94,0.28)" stroke="#fb7185" stroke-width="1.1" />`).join("") +
        pr.indexPins.map((pin) => `<path d="${pathOf(pin)}" fill="rgba(34,197,94,0.28)" stroke="#4ade80" stroke-width="1.25" />`).join("") +
        pr.engraveLines.map((ln) => `<path d="${pathOf(ln, false)}" fill="none" stroke="#94a3b8" stroke-dasharray="4 3" stroke-width="0.75" />`).join("") +
        pr.tabs.map((t) => `<circle cx="${t.x}" cy="${t.y}" r="${tabDotR.toFixed(2)}" fill="#14b8a6" stroke="#042f2e" stroke-width="0.8" />`).join("") +
        `<text x="${cx.toFixed(1)}" y="${cy.toFixed(1)}" fill="#cbd5e1" font-family="monospace" font-size="${labelFont.toFixed(1)}" text-anchor="middle">${pr.label}</text>` +
        `</g>`
      );
    })
    .join("\n  ");

  const fontSize = Math.max(7.5, Math.min(12.5, usedWidthMm * 0.025));
  const titleLabel =
    p.kind === "l_corner_4pt"
      ? `4-PT L-CLAMP KIT (${screwRec.plywoodMm}mm PLY · ${profiles.length} PCS)`
      : `${profiles[0]?.label ?? "CLAMP"} ×${qty} (${screwRec.plywoodMm}mm PLY)`;
  const svgString = `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="-12 -20 ${usedWidthMm + 24} ${usedHeightMm + 34}">
  <rect x="0" y="0" width="${usedWidthMm}" height="${usedHeightMm}" fill="rgba(15,23,42,0.52)" stroke="#475569" stroke-dasharray="5 3" stroke-width="1" />
  ${annotatedBody}
  <text x="${(usedWidthMm * 0.5).toFixed(1)}" y="-6" fill="#e2e8f0" font-family="monospace" font-size="${fontSize.toFixed(1)}" text-anchor="middle">${usedWidthMm} × ${usedHeightMm} mm · ${titleLabel}</text>
  <text x="${(usedWidthMm * 0.5).toFixed(1)}" y="${(usedHeightMm + fontSize + 2).toFixed(1)}" fill="#94a3b8" font-family="monospace" font-size="${(fontSize * 0.78).toFixed(1)}" text-anchor="middle">Mortise: ${screwRec.mortiseWidthMm}mm · Pilot Ø${screwRec.pilotDrillMm}mm · ${p.stockForm === "cylindrical_bark" ? `Bark Ø${p.branchDiameterMm}mm` : "Flat Stock"} · ${p.dogboneFillets ? "Dogbone ON" : "Std"}</text>
</svg>`;

  // --- Layered DXF Export (R12 compatible) ---
  const dxfLines: string[] = ["0", "SECTION", "2", "ENTITIES"];
  const emitDxfPoly = (pts: Array<[number, number]>, layer: string, closed = true) => {
    dxfLines.push("0", "POLYLINE", "8", layer, "66", "1", "70", closed ? "1" : "0");
    for (const [x, y] of pts) {
      dxfLines.push("0", "VERTEX", "8", layer, "10", x.toFixed(3), "20", y.toFixed(3), "30", "0.0");
    }
    dxfLines.push("0", "SEQEND");
  };
  profiles.forEach((pr) => {
    emitDxfPoly(pr.outer, pr.partRole === "bark_cleat" ? "BARK_CRADLE" : "OUTER_CUT", true);
    pr.mortises.forEach((m) => emitDxfPoly(m, "MORTISE_SLOTS", true));
    pr.holes.forEach((h) => emitDxfPoly(h, "BOLT_SLOTS", true));
    pr.screwHoles.forEach((s) =>
      emitDxfPoly(s, pr.partRole === "wall" ? "STOCK_SCREWS" : "TABLE_SCREWS", true)
    );
    pr.indexPins.forEach((pin) => emitDxfPoly(pin, "INDEX_PINS_AB", true));
    pr.engraveLines.forEach((ln) => emitDxfPoly(ln, "CENTERLINES", false));
  });
  dxfLines.push("0", "ENDSEC", "0", "EOF");
  const dxfString = dxfLines.join("\n");

  // --- Mach3 3-Axis Metric G-Code (.tap) ---
  const passes = Math.max(1, Math.ceil((screwRec.plywoodMm + 0.3) / Math.max(0.8, p.stepdownMm)));
  const safeZ = 6.0;
  const plungeF = Math.max(200, Math.round(p.feedMmMin * 0.35));
  let lineNo = 10;
  let totalDist = 0;
  const gLines: string[] = [
    `%`,
    `O0200`,
    `( SpoonGym 4-Point Plywood L-Clamp Generator - ${p.kind.toUpperCase()} | ${profiles.length} pcs )`,
    `( Plywood: ${screwRec.plywoodMm}mm | Mortise Slot: ${screwRec.mortiseWidthMm}mm | Stock Mode: ${p.stockForm.toUpperCase()} )`,
    `( Table Screw: ${screwRec.tableScrewLabel} | Stock Screw: ${screwRec.stockScrewLabel} )`,
    `( Tool: T1 Ø${p.toolDiameterMm}mm | Tabs: ${p.tabCount}x ${p.tabWidthMm}x${p.tabHeightMm}mm | Sheet: ${usedWidthMm}x${usedHeightMm}mm )`,
    `( Bed Limit: ${p.sheetWidthMm}x${p.sheetLengthMm}mm | Author: David Hernandez Melgarejo - bioarchitecturestudio.com )`,
    `G21 G40 G49 G80 G90 G17 G54`,
    `G64 P0.05`,
    `T1 M6`,
    `G43 H1 Z${safeZ.toFixed(2)}`,
    `S${Math.round(p.rpm)} M3`,
    `G4 P2.0`,
  ];
  const emit = (txt: string) => {
    gLines.push(`N${lineNo} ${txt}`);
    lineNo += 10;
  };
  const cutLoop = (pts: Array<[number, number]>, zCut: number, withTabs: boolean) => {
    if (pts.length < 3) return;
    emit(`G0 X${pts[0][0].toFixed(2)} Y${pts[0][1].toFixed(2)} Z${safeZ.toFixed(2)}`);
    emit(`G1 Z${zCut.toFixed(2)} F${plungeF}`);
    const tabStep = Math.max(1, Math.floor(pts.length / Math.max(1, p.tabCount)));
    for (let i = 1; i <= pts.length; i++) {
      const a = pts[i - 1];
      const pt = pts[i % pts.length];
      totalDist += Math.hypot(pt[0] - a[0], pt[1] - a[1]);
      const isTab = withTabs && p.tabHeightMm > 0 && p.tabCount > 0 && i % tabStep === 0;
      const zEff = isTab ? Math.min(zCut + p.tabHeightMm, -0.5) : zCut;
      emit(`G1 X${pt[0].toFixed(2)} Y${pt[1].toFixed(2)} Z${zEff.toFixed(2)} F${Math.round(p.feedMmMin)}`);
    }
    emit(`G0 Z${safeZ.toFixed(2)}`);
  };

  profiles.forEach((pr) => {
    emit(`( Part #${pr.index}: ${pr.label} )`);
    if (pr.mortises.length > 0) {
      emit(`( Mortise Slots - ${screwRec.mortiseWidthMm}mm interlocking joint )`);
      pr.mortises.forEach((m) => {
        for (let k = 1; k <= passes; k++) {
          const z = -Math.min(screwRec.plywoodMm + 0.3, (k / passes) * (screwRec.plywoodMm + 0.3));
          cutLoop(m, z, false);
        }
      });
    }
    if (pr.screwHoles.length > 0) {
      emit(`( Wood Screw Pilot Holes Ø${screwRec.pilotDrillMm}mm )`);
      pr.screwHoles.forEach((s) => {
        for (let k = 1; k <= passes; k++) {
          const z = -Math.min(screwRec.plywoodMm + 0.3, (k / passes) * (screwRec.plywoodMm + 0.3));
          cutLoop(s, z, false);
        }
      });
    }
    if (pr.indexPins.length > 0) {
      emit(`( A/B Registration Dowel Pins )`);
      pr.indexPins.forEach((pin) => {
        for (let k = 1; k <= passes; k++) {
          const z = -Math.min(screwRec.plywoodMm + 0.3, (k / passes) * (screwRec.plywoodMm + 0.3));
          cutLoop(pin, z, false);
        }
      });
    }
    if (pr.holes.length > 0) {
      emit(`( Bolt Slots & Inner Pockets )`);
      pr.holes.forEach((hole) => {
        for (let k = 1; k <= passes; k++) {
          const z = -Math.min(screwRec.plywoodMm + 0.3, (k / passes) * (screwRec.plywoodMm + 0.3));
          cutLoop(hole, z, false);
        }
      });
    }
    emit(`( Outer Profile + Holding Tabs )`);
    for (let k = 1; k <= passes; k++) {
      const z = -Math.min(screwRec.plywoodMm + 0.3, (k / passes) * (screwRec.plywoodMm + 0.3));
      cutLoop(pr.outer, z, k === passes);
    }
  });

  emit(`G0 Z25.00`);
  emit(`M5`);
  emit(`G0 X0.00 Y0.00`);
  emit(`M30`);
  gLines.push(`%`);

  const estMinutes = Number(((totalDist / Math.max(150, p.feedMmMin)) * 1.18).toFixed(1));
  const pinHoleCount = profiles.reduce((s, pr) => s + pr.indexPins.length, 0);
  const boltHoleCount = profiles.reduce((s, pr) => s + pr.holes.length, 0);
  const screwHoleCount = profiles.reduce((s, pr) => s + pr.screwHoles.length, 0);
  const mortiseCount = profiles.reduce((s, pr) => s + pr.mortises.length, 0);
  const totalTabs = profiles.reduce((s, pr) => s + pr.tabs.length, 0);

  return {
    profiles,
    usedWidthMm,
    usedHeightMm,
    fitsBed,
    svgString,
    svgExportString,
    dxfString,
    gcodeString: gLines.join("\n"),
    estMinutes,
    passes,
    totalTabs,
    pinHoleCount,
    boltHoleCount,
    screwHoleCount,
    mortiseCount,
    partCount: profiles.length,
    screwRec,
  };
}

export function downloadTextFile(content: string, filename: string, mime = "text/plain;charset=utf-8"): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
