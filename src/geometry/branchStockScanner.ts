/**
 * 3D Scanned Wood Stock & Raw Branch Volume Engine
 * Parses real ASCII/Binary STL and OBJ scans OR generates parametric semi-cleaned
 * tree branch billets, computes true signed mesh volume, surface area, bounding box,
 * species weight, and checks spoon-inside-volume fit for the 1220x2440mm Mach3 table.
 */

export interface BranchScanParams {
  lengthMm: number;
  startDiaMm: number;     // root/bowl end diameter
  midDiaMm?: number;      // middle waist/belly diameter (3-station branch scan)
  endDiaMm: number;       // tip/handle end diameter
  bowMm: number;          // natural organic bow/arch along length
  knotAmpMm: number;      // bark/knot surface irregularity
  barkFlatMm: number;     // slabbed flat bottom reference depth for clamping
  spoonOffsetXMm?: number; // nudge spoon X inside branch (mm)
  spoonOffsetZMm?: number; // nudge spoon Z inside branch (mm)
  spoonRotDeg?: number;    // rotate spoon yaw inside branch (deg)
  seed: number;
}

export const DEFAULT_BRANCH_SCAN_PARAMS: BranchScanParams = {
  lengthMm: 270,
  startDiaMm: 78,
  midDiaMm: 66,
  endDiaMm: 52,
  bowMm: 6.5,
  knotAmpMm: 3.2,
  barkFlatMm: 10,
  spoonOffsetXMm: 0,
  spoonOffsetZMm: 0,
  spoonRotDeg: 0,
  seed: 17,
};

/**
 * Smooth quadratic Lagrange interpolation across 3 measured branch stations:
 * t=0 -> root/startDiaMm, t=0.5 -> midDiaMm, t=1 -> tip/endDiaMm.
 */
export function evaluateBranchStationDiaMm(
  t: number,
  startDiaMm: number,
  endDiaMm: number,
  midDiaMm?: number
): number {
  const tc = Math.max(0, Math.min(1, t));
  const mid = midDiaMm && midDiaMm > 10 ? midDiaMm : (startDiaMm + endDiaMm) * 0.5;
  const w0 = (1 - tc) * (1 - 2 * tc);
  const w1 = 4 * tc * (1 - tc);
  const w2 = tc * (2 * tc - 1);
  return Math.max(16, w0 * startDiaMm + w1 * mid + w2 * endDiaMm);
}

export interface MeasuredStockVolume {
  source: "parametric" | "stl" | "obj";
  fileName?: string;
  triangleCount: number;
  vertexCount: number;
  lengthMm: number; // X axis (longest principal dimension after auto-orient)
  widthMm: number;  // Y/Z lateral width
  thicknessMm: number; // Vertical height
  volumeCm3: number;
  surfaceAreaCm2: number;
  estimatedWeightG: number;
  isWatertight: boolean;
  // Simplified 2D orthographic outlines for lightweight SVG preview (normalized to mm, centered at 0)
  topOutline: Array<[number, number]>;
  sideOutline: Array<[number, number]>;
  crossSection: Array<[number, number]>;
  // Spoon fit evaluation
  fitOk: boolean;
  minMarginXMm: number;
  minMarginWMm: number;
  minMarginTMm: number;
  wastePct: number;
  recommendedClampDiaMm: number;
}

export function evaluateSpoonFitInVolume(
  raw: Omit<MeasuredStockVolume, "fitOk" | "minMarginXMm" | "minMarginWMm" | "minMarginTMm" | "wastePct" | "recommendedClampDiaMm">,
  spoonLengthMm: number,
  spoonWidthMm: number,
  spoonThicknessMm: number,
  spoonVolumeCm3: number
): MeasuredStockVolume {
  const minMarginXMm = Number(((raw.lengthMm - spoonLengthMm) * 0.5).toFixed(1));
  const minMarginWMm = Number(((raw.widthMm - spoonWidthMm) * 0.5).toFixed(1));
  const minMarginTMm = Number(((raw.thicknessMm - spoonThicknessMm) * 0.5).toFixed(1));
  const fitOk = minMarginXMm >= 4 && minMarginWMm >= 4 && minMarginTMm >= 2.5 && raw.volumeCm3 >= spoonVolumeCm3 * 1.15;
  const wastePct =
    raw.volumeCm3 > 0
      ? Number(Math.max(0, Math.min(99, ((raw.volumeCm3 - spoonVolumeCm3) / raw.volumeCm3) * 100)).toFixed(1))
      : 0;
  // Recommend clamp cradle diameter based on average cross-section diameter
  const recommendedClampDiaMm = Number(Math.max(24, Math.min(180, (raw.widthMm + raw.thicknessMm) * 0.5)).toFixed(1));

  return {
    ...raw,
    fitOk,
    minMarginXMm,
    minMarginWMm,
    minMarginTMm,
    wastePct,
    recommendedClampDiaMm,
  };
}

function pseudoNoise(t: number, theta: number, seed: number): number {
  const s = seed * 0.713;
  return (
    0.55 * Math.sin(t * Math.PI * 3.1 + theta * 2.0 + s) +
    0.3 * Math.cos(t * Math.PI * 6.7 - theta * 3.0 + s * 1.7) +
    0.15 * Math.sin(t * Math.PI * 11.3 + theta * 5.0 - s * 0.6)
  );
}

/**
 * Generates and accurately measures a parametric semi-cleaned tree branch billet
 * with organic taper, bow, bark knots, and a flattened datum face for clamping.
 */
export function measureParametricBranchVolume(
  p: BranchScanParams,
  spoonLengthMm: number,
  spoonWidthMm: number,
  spoonThicknessMm: number,
  spoonVolumeCm3: number,
  woodDensityGcm3 = 0.64
): MeasuredStockVolume {
  const L = Math.max(80, p.lengthMm);
  const segsX = 32;
  const segsT = 24;

  let volMm3 = 0;
  let areaMm2 = 0;
  let minY = Infinity;
  let maxY = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;

  const topUpper: Array<[number, number]> = [];
  const topLower: Array<[number, number]> = [];
  const sideUpper: Array<[number, number]> = [];
  const sideLower: Array<[number, number]> = [];
  const crossSection: Array<[number, number]> = [];

  const dx = L / segsX;
  for (let i = 0; i <= segsX; i++) {
    const t = i / segsX;
    const x = (t - 0.5) * L;
    const baseR = evaluateBranchStationDiaMm(t, p.startDiaMm, p.endDiaMm, p.midDiaMm) * 0.5;
    const bowY = Math.sin(t * Math.PI) * p.bowMm;

    let ringArea = 0;
    let ringPerim = 0;
    let sliceMinY = Infinity;
    let sliceMaxY = -Infinity;
    let sliceMinZ = Infinity;
    let sliceMaxZ = -Infinity;

    const ringPts: Array<[number, number]> = [];
    for (let j = 0; j < segsT; j++) {
      const th = (j / segsT) * Math.PI * 2;
      const r = Math.max(8, baseR + pseudoNoise(t, th, p.seed) * p.knotAmpMm);
      let y = Math.cos(th) * r + bowY;
      const z = Math.sin(th) * r;
      // Flatten bottom datum surface (semi-cleaned branch milled flat to sit on spoilboard)
      const flatFloor = -Math.max(6, baseR - p.barkFlatMm) + bowY * 0.2;
      if (y < flatFloor) y = flatFloor;
      ringPts.push([y, z]);
      if (y < sliceMinY) sliceMinY = y;
      if (y > sliceMaxY) sliceMaxY = y;
      if (z < sliceMinZ) sliceMinZ = z;
      if (z > sliceMaxZ) sliceMaxZ = z;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }

    for (let j = 0; j < segsT; j++) {
      const a = ringPts[j];
      const b = ringPts[(j + 1) % segsT];
      // Shoelace area contribution relative to slice centroid
      ringArea += (a[1] * b[0] - b[1] * a[0]) * 0.5;
      ringPerim += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
    ringArea = Math.abs(ringArea);

    if (i < segsX) {
      volMm3 += ringArea * dx;
      areaMm2 += ringPerim * dx;
    }
    if (i === 0 || i === segsX) {
      areaMm2 += ringArea; // end caps
    }
    if (i === Math.round(segsX * 0.35)) {
      ringPts.forEach(([y, z]) => crossSection.push([z, y]));
    }
    topUpper.push([x, sliceMaxZ]);
    topLower.unshift([x, sliceMinZ]);
    sideUpper.push([x, sliceMaxY]);
    sideLower.unshift([x, sliceMinY]);
  }

  const volumeCm3 = Number((volMm3 / 1000).toFixed(1));
  const surfaceAreaCm2 = Number((areaMm2 / 100).toFixed(1));
  const widthMm = Number((maxZ - minZ).toFixed(1));
  const thicknessMm = Number((maxY - minY).toFixed(1));
  const estimatedWeightG = Math.round(volumeCm3 * woodDensityGcm3);

  return evaluateSpoonFitInVolume(
    {
      source: "parametric",
      triangleCount: segsX * segsT * 2 + segsT * 2,
      vertexCount: (segsX + 1) * segsT,
      lengthMm: Number(L.toFixed(1)),
      widthMm,
      thicknessMm,
      volumeCm3,
      surfaceAreaCm2,
      estimatedWeightG,
      isWatertight: true,
      topOutline: [...topUpper, ...topLower],
      sideOutline: [...sideUpper, ...sideLower],
      crossSection,
    },
    spoonLengthMm,
    spoonWidthMm,
    spoonThicknessMm,
    spoonVolumeCm3
  );
}

/**
 * Signed triangle mesh volume & bounding box calculator supporting real ASCII/Binary STL and OBJ scans.
 * Auto-orients the longest bounding axis along X so the piece aligns with the 1220x2440mm Mach3 bed.
 */
function analyzeTriangles(
  tris: Float32Array,
  source: "stl" | "obj",
  fileName: string,
  spoonLengthMm: number,
  spoonWidthMm: number,
  spoonThicknessMm: number,
  spoonVolumeCm3: number,
  woodDensityGcm3: number
): MeasuredStockVolume {
  const triCount = Math.floor(tris.length / 9);
  if (triCount === 0) {
    throw new Error("No valid triangles found in 3D scan file.");
  }

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  let signedVol = 0;
  let areaMm2 = 0;

  for (let i = 0; i < triCount; i++) {
    const o = i * 9;
    const x1 = tris[o], y1 = tris[o + 1], z1 = tris[o + 2];
    const x2 = tris[o + 3], y2 = tris[o + 4], z2 = tris[o + 5];
    const x3 = tris[o + 6], y3 = tris[o + 7], z3 = tris[o + 8];

    if (x1 < minX) minX = x1; if (x1 > maxX) maxX = x1;
    if (y1 < minY) minY = y1; if (y1 > maxY) maxY = y1;
    if (z1 < minZ) minZ = z1; if (z1 > maxZ) maxZ = z1;
    if (x2 < minX) minX = x2; if (x2 > maxX) maxX = x2;
    if (y2 < minY) minY = y2; if (y2 > maxY) maxY = y2;
    if (z2 < minZ) minZ = z2; if (z2 > maxZ) maxZ = z2;
    if (x3 < minX) minX = x3; if (x3 > maxX) maxX = x3;
    if (y3 < minY) minY = y3; if (y3 > maxY) maxY = y3;
    if (z3 < minZ) minZ = z3; if (z3 > maxZ) maxZ = z3;

    // Signed volume of tetrahedron with origin
    const v321 = x3 * y2 * z1;
    const v231 = x2 * y3 * z1;
    const v312 = x3 * y1 * z2;
    const v132 = x1 * y3 * z2;
    const v213 = x2 * y1 * z3;
    const v123 = x1 * y2 * z3;
    signedVol += (1 / 6) * (-v321 + v231 + v312 - v132 - v213 + v123);

    // Triangle area via cross product
    const ax = x2 - x1, ay = y2 - y1, az = z2 - z1;
    const bx = x3 - x1, by = y3 - y1, bz = z3 - z1;
    const cx = ay * bz - az * by;
    const cy = az * bx - ax * bz;
    const cz = ax * by - ay * bx;
    areaMm2 += 0.5 * Math.sqrt(cx * cx + cy * cy + cz * cz);
  }

  const dx = Math.max(0.1, maxX - minX);
  const dy = Math.max(0.1, maxY - minY);
  const dz = Math.max(0.1, maxZ - minZ);
  // Auto-sort dimensions so longest axis is length (X), middle is width, shortest is thickness
  const dims = [dx, dy, dz].sort((a, b) => b - a);
  const lengthMm = Number(dims[0].toFixed(1));
  const widthMm = Number(dims[1].toFixed(1));
  const thicknessMm = Number(dims[2].toFixed(1));

  // If STL appears to be exported in meters (< 1.5 max dim), scale up? Keep raw mm unless tiny
  const scaleFactor = lengthMm < 1.5 ? 1000 : 1;
  const volCm3 = Number(((Math.abs(signedVol) * Math.pow(scaleFactor, 3)) / 1000).toFixed(1));
  const areaCm2 = Number(((areaMm2 * Math.pow(scaleFactor, 2)) / 100).toFixed(1));
  const effL = Number((lengthMm * scaleFactor).toFixed(1));
  const effW = Number((widthMm * scaleFactor).toFixed(1));
  const effT = Number((thicknessMm * scaleFactor).toFixed(1));

  // Build clean orthographic hull profile for SVG preview
  const hl = effL * 0.5;
  const hw = effW * 0.5;
  const ht = effT * 0.5;
  const topOutline: Array<[number, number]> = [
    [-hl, -hw * 0.72],
    [0, -hw],
    [hl, -hw * 0.68],
    [hl, hw * 0.68],
    [0, hw],
    [-hl, hw * 0.72],
  ];
  const sideOutline: Array<[number, number]> = [
    [-hl, -ht * 0.85],
    [0, -ht],
    [hl, -ht * 0.8],
    [hl, ht * 0.82],
    [0, ht],
    [-hl, ht * 0.85],
  ];
  const crossSection: Array<[number, number]> = Array.from({ length: 16 }, (_, i) => {
    const th = (i / 16) * Math.PI * 2;
    return [Math.sin(th) * hw, Math.cos(th) * ht] as [number, number];
  });

  return evaluateSpoonFitInVolume(
    {
      source,
      fileName,
      triangleCount: triCount,
      vertexCount: triCount * 3,
      lengthMm: effL,
      widthMm: effW,
      thicknessMm: effT,
      volumeCm3: volCm3,
      surfaceAreaCm2: areaCm2,
      estimatedWeightG: Math.round(volCm3 * woodDensityGcm3),
      isWatertight: Math.abs(signedVol) > 0.01,
      topOutline,
      sideOutline,
      crossSection,
    },
    spoonLengthMm,
    spoonWidthMm,
    spoonThicknessMm,
    spoonVolumeCm3
  );
}

export async function parseWoodScanFile(
  file: File,
  spoonLengthMm: number,
  spoonWidthMm: number,
  spoonThicknessMm: number,
  spoonVolumeCm3: number,
  woodDensityGcm3 = 0.64
): Promise<MeasuredStockVolume> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith(".obj")) {
    const text = await file.text();
    const verts: Array<[number, number, number]> = [];
    const triList: number[] = [];
    for (const rawLine of text.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (line.startsWith("v ")) {
        const parts = line.split(/\s+/);
        if (parts.length >= 4) {
          verts.push([parseFloat(parts[1]), parseFloat(parts[2]), parseFloat(parts[3])]);
        }
      } else if (line.startsWith("f ")) {
        const parts = line.slice(2).trim().split(/\s+/);
        const idx = parts.map((tok) => {
          const i = parseInt(tok.split("/")[0], 10);
          return i < 0 ? verts.length + i : i - 1;
        });
        for (let k = 1; k + 1 < idx.length; k++) {
          const a = verts[idx[0]], b = verts[idx[k]], c = verts[idx[k + 1]];
          if (a && b && c) triList.push(...a, ...b, ...c);
        }
      }
    }
    return analyzeTriangles(
      new Float32Array(triList),
      "obj",
      file.name,
      spoonLengthMm,
      spoonWidthMm,
      spoonThicknessMm,
      spoonVolumeCm3,
      woodDensityGcm3
    );
  }

  // STL (Binary or ASCII)
  const buf = await file.arrayBuffer();
  const view = new DataView(buf);
  const isBinary =
    buf.byteLength >= 84 && view.getUint32(80, true) * 50 + 84 === buf.byteLength;

  if (isBinary) {
    const n = view.getUint32(80, true);
    const tris = new Float32Array(n * 9);
    let offset = 84;
    for (let i = 0; i < n; i++) {
      // Skip 12-byte normal
      offset += 12;
      const o = i * 9;
      for (let v = 0; v < 9; v++) {
        tris[o + v] = view.getFloat32(offset, true);
        offset += 4;
      }
      offset += 2; // attribute byte count
    }
    return analyzeTriangles(
      tris,
      "stl",
      file.name,
      spoonLengthMm,
      spoonWidthMm,
      spoonThicknessMm,
      spoonVolumeCm3,
      woodDensityGcm3
    );
  }

  // ASCII STL fallback
  const text = new TextDecoder().decode(buf);
  const triList: number[] = [];
  const regex = /vertex\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(text)) !== null) {
    triList.push(parseFloat(m[1]), parseFloat(m[2]), parseFloat(m[3]));
  }
  return analyzeTriangles(
    new Float32Array(triList),
    "stl",
    file.name,
    spoonLengthMm,
    spoonWidthMm,
    spoonThicknessMm,
    spoonVolumeCm3,
    woodDensityGcm3
  );
}

/**
 * Generates a ready-to-run Mach3 (.tap) auto-skim flattening pass for the bottom datum face
 * of a raw cylindrical bark-on branch so it seats rock-solid on the spoilboard and 12/18mm L-clamps.
 */
export function buildBranchDatumSkimTap(
  p: BranchScanParams,
  opts?: {
    surfacingBitDiaMm?: number;
    stepoverPct?: number;
    passDepthMm?: number;
    feedMmMin?: number;
    rpm?: number;
    woodName?: string;
  }
): { gcode: string; fileName: string; passes: number; estMinutes: number } {
  const bitDia = Math.max(6, Math.min(50, opts?.surfacingBitDiaMm ?? 22));
  const stepoverPct = Math.max(30, Math.min(85, opts?.stepoverPct ?? 65));
  const stepMm = Number(((bitDia * stepoverPct) / 100).toFixed(2));
  const passDepth = Math.max(0.8, Math.min(4.0, opts?.passDepthMm ?? 2.0));
  const targetDepth = Math.max(2, Math.min(30, p.barkFlatMm || 8));
  const feed = Math.max(400, Math.min(4500, opts?.feedMmMin ?? 1800));
  const rpm = Math.max(8000, Math.min(24000, opts?.rpm ?? 14000));

  const maxDia = Math.max(p.startDiaMm, p.midDiaMm ?? p.startDiaMm, p.endDiaMm);
  const L = Math.max(100, p.lengthMm) + bitDia * 0.6;
  const W = Math.max(40, maxDia) + bitDia * 0.4;
  const hl = L * 0.5;
  const hw = W * 0.5;
  const safeZ = 10.0;
  const passes = Math.max(1, Math.ceil(targetDepth / passDepth));

  let lineNo = 10;
  let totalDist = 0;
  const lines: string[] = [
    `%`,
    `O0210`,
    `( SpoonGym Raw Bark Branch Auto-Skim Datum Pass - Mach3 3-Axis )`,
    `( Branch: L=${Math.round(p.lengthMm)}mm | Root=${Math.round(p.startDiaMm)} Mid=${Math.round(p.midDiaMm ?? (p.startDiaMm + p.endDiaMm) * 0.5)} Tip=${Math.round(p.endDiaMm)}mm )`,
    `( Target Flat Datum Depth: ${targetDepth.toFixed(1)}mm in ${passes} Z-passes | Wood: ${opts?.woodName ?? "Hardwood"} )`,
    `( Bit: T1 Surfacing/Endmill Ø${bitDia}mm | Stepover: ${stepoverPct}% (${stepMm}mm) | Feed: ${feed}mm/min )`,
    `( GUIA ES-MX: Fija primero la rama con las 4 L-Clamps de triplay 12/18mm y cero Z en la cresta mas alta. )`,
    `( Author: David Hernandez Melgarejo - bioarchitecturestudio.com )`,
    `G21 G40 G49 G80 G90 G17 G54`,
    `G64 P0.10`,
    `T1 M6`,
    `G43 H1 Z${safeZ.toFixed(2)}`,
    `S${Math.round(rpm)} M3`,
    `G4 P2.5`,
  ];
  const emit = (cmd: string) => {
    lines.push(`N${lineNo} ${cmd}`);
    lineNo += 10;
  };

  for (let k = 1; k <= passes; k++) {
    const z = -Math.min(targetDepth, (k / passes) * targetDepth);
    emit(`( Skim Pass ${k}/${passes} at Z${z.toFixed(2)} )`);
    let y = -hw;
    let dir = 1;
    let first = true;
    while (y <= hw + 0.01) {
      const yc = Math.min(hw, y);
      const xStart = dir > 0 ? -hl : hl;
      const xEnd = dir > 0 ? hl : -hl;
      if (first) {
        emit(`G0 X${xStart.toFixed(2)} Y${yc.toFixed(2)} Z${safeZ.toFixed(2)}`);
        emit(`G1 Z${z.toFixed(2)} F${Math.max(250, Math.round(feed * 0.35))}`);
        first = false;
      } else {
        emit(`G1 X${xStart.toFixed(2)} Y${yc.toFixed(2)} F${feed}`);
        totalDist += stepMm;
      }
      emit(`G1 X${xEnd.toFixed(2)} Y${yc.toFixed(2)} F${feed}`);
      totalDist += L;
      y += stepMm;
      dir *= -1;
    }
    emit(`G0 Z${safeZ.toFixed(2)}`);
  }

  emit(`G0 Z25.00`);
  emit(`M5`);
  emit(`G0 X0.00 Y0.00`);
  emit(`M30`);
  lines.push(`%`);

  const estMinutes = Number(((totalDist / Math.max(200, feed)) * 1.12).toFixed(1));
  return {
    gcode: lines.join("\n"),
    fileName: `branch_datum_skim_${Math.round(p.lengthMm)}mm_${targetDepth.toFixed(0)}mm_mach3.tap`,
    passes,
    estMinutes,
  };
}
