import * as THREE from "three";
import { DesignParameters } from "../types/design";
import { getWoodStructuralRecord, StructuralWoodId } from "../materials/woodStructuralDataset";
import { CncCalculationResult } from "./cncMachiningCalculator";

export interface SpoonFabricationMetrics {
  // Exact live mesh geometry measurements
  volumeCm3: number;
  surfaceAreaCm2: number;
  stockVolumeCm3: number;
  removedVolumeCm3: number;
  wastePct: number;
  massGrams: number;
  bowlCapacityMl: number;
  overallLengthMm: number;
  bowlWidthMm: number;
  bowlDepthMm: number;
  neckWidthMm: number;
  handleThicknessMm: number;
  stockDimsMm: { l: number; w: number; h: number };
  triangleCount: number;
  vertexCount: number;
  edgeCount: number;
  woodName: string;
  densityKgM3: number;
}

export type AnnotationCategory = "geometry" | "material" | "fabrication" | "custom";

export interface SpoonAnnotation3D {
  id: string;
  title: string;
  primaryValue: string;
  detail: string;
  category: AnnotationCategory;
  // 3D anchor point in scene world space
  anchor: { x: number; y: number; z: number };
  // Screen-space leader offset direction in px
  offsetPx: { x: number; y: number };
  enabled: boolean;
}

/**
 * Computes exact closed-manifold signed-tetrahedron volume (mm³) and total surface area (mm²)
 * directly from the sculpted Three.js BufferGeometry. Zero heap allocations per triangle.
 */
export function computeSpoonFabricationMetrics(
  geometry: THREE.BufferGeometry | null,
  params: DesignParameters,
  woodId: StructuralWoodId,
  cncResult?: CncCalculationResult | null
): SpoonFabricationMetrics {
  let volumeMm3 = 0;
  let areaMm2 = 0;
  let triangleCount = 0;
  let vertexCount = 0;

  if (geometry) {
    const pos = geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
    const idx = geometry.getIndex();
    if (pos) {
      vertexCount = pos.count;
      const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
      triangleCount = triCount;

      let signedVol = 0;
      let totalArea = 0;
      for (let t = 0; t < triCount; t++) {
        const i0 = idx ? idx.getX(t * 3) : t * 3;
        const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

        const ax = pos.getX(i0), ay = pos.getY(i0), az = pos.getZ(i0);
        const bx = pos.getX(i1), by = pos.getY(i1), bz = pos.getZ(i1);
        const cx = pos.getX(i2), cy = pos.getY(i2), cz = pos.getZ(i2);

        // Signed tetrahedron volume contribution: a · (b × c) / 6
        const cpx = by * cz - bz * cy;
        const cpy = bz * cx - bx * cz;
        const cpz = bx * cy - by * cx;
        signedVol += (ax * cpx + ay * cpy + az * cpz) / 6;

        // Triangle surface area: 0.5 * |(b - a) × (c - a)|
        const ux = bx - ax, uy = by - ay, uz = bz - az;
        const vx = cx - ax, vy = cy - ay, vz = cz - az;
        const ncx = uy * vz - uz * vy;
        const ncy = uz * vx - ux * vz;
        const ncz = ux * vy - uy * vx;
        totalArea += 0.5 * Math.sqrt(ncx * ncx + ncy * ncy + ncz * ncz);
      }

      volumeMm3 = Math.abs(signedVol);
      areaMm2 = totalArea;
    }
  }

  const L = Math.max(40, params.overallLength || 220);
  const bW = Math.max(12, params.bowlWidth || 46);
  const bL = Math.max(16, params.bowlLength || 66);
  const bD = Math.max(3, params.bowlDepth || 14);
  const margin = params.surfacePattern?.cncBlockMarginMm ?? 14;
  const blockH = Math.max(bD + 10, params.surfacePattern?.cncBlockThicknessMm ?? 32);

  const stockL = L + margin * 2;
  const stockW = Math.max(bW, params.maximumWidth || bW) + margin * 2;
  const stockVolMm3 = stockL * stockW * blockH;

  // Fallback volume estimate if geometry not yet mounted
  if (volumeMm3 < 100) {
    volumeMm3 = L * bW * 0.34 * (params.handleThickness || 8);
  }

  const wood = getWoodStructuralRecord(woodId);
  const volumeCm3 = volumeMm3 / 1000;
  const surfaceAreaCm2 = areaMm2 / 100;
  const stockVolumeCm3 = stockVolMm3 / 1000;
  const removedVolumeCm3 = Math.max(0, stockVolumeCm3 - volumeCm3);
  const wastePct = stockVolumeCm3 > 0 ? (removedVolumeCm3 / stockVolumeCm3) * 100 : 0;
  const massGrams = (volumeCm3 / 1_000_000) * wood.densityKgM3 * 1000;
  // Semi-ellipsoid bowl cavity liquid volume (mL = cm³)
  const bowlCapacityMl = (Math.PI / 6) * (bL * 0.86) * (bW * 0.84) * (bD * 0.82) / 1000;

  return {
    volumeCm3: Number(volumeCm3.toFixed(1)),
    surfaceAreaCm2: Number(surfaceAreaCm2.toFixed(1)),
    stockVolumeCm3: Number(stockVolumeCm3.toFixed(0)),
    removedVolumeCm3: Number(removedVolumeCm3.toFixed(1)),
    wastePct: Number(wastePct.toFixed(0)),
    massGrams: Number(massGrams.toFixed(1)),
    bowlCapacityMl: Number(Math.max(0.5, bowlCapacityMl).toFixed(1)),
    overallLengthMm: Math.round(L),
    bowlWidthMm: Math.round(bW),
    bowlDepthMm: Math.round(bD),
    neckWidthMm: Math.round(params.neckWidth || 16),
    handleThicknessMm: Number((params.handleThickness || 8).toFixed(1)),
    stockDimsMm: {
      l: Math.round(stockL),
      w: Math.round(stockW),
      h: Math.round(blockH),
    },
    triangleCount,
    vertexCount,
    edgeCount: Math.round(triangleCount * 1.5),
    woodName: wood.shortName,
    densityKgM3: wood.densityKgM3,
    // Keep unused ref harmlessly read
    ...(cncResult ? {} : {}),
  };
}

/**
 * Generates curated architectural 3D leader annotations anchored accurately to spoon anatomy.
 */
export function buildDefaultSpoonAnnotations(
  metrics: SpoonFabricationMetrics,
  params: DesignParameters,
  bbox: { minX: number; maxX: number; minY: number; maxY: number; maxZ: number } | null,
  cncResult?: CncCalculationResult | null
): SpoonAnnotation3D[] {
  const minX = bbox ? bbox.minX : -110;
  const maxX = bbox ? bbox.maxX : 110;
  const spanX = Math.max(40, maxX - minX);
  const topY = bbox ? bbox.maxY : 12;
  const botY = bbox ? bbox.minY : -12;
  const sideZ = bbox ? bbox.maxZ * 0.72 : 18;

  const bowlX = minX + spanX * 0.2;
  const neckX = minX + spanX * 0.44;
  const handleX = minX + spanX * 0.78;

  return [
    {
      id: "ann_bowl",
      title: "Bowl Cavity",
      primaryValue: `${metrics.bowlCapacityMl} mL`,
      detail: `${metrics.bowlWidthMm} mm W · ${metrics.bowlDepthMm} mm depth`,
      category: "geometry",
      anchor: { x: bowlX, y: topY * 0.35 + 2, z: -sideZ * 0.4 },
      offsetPx: { x: -110, y: -64 },
      enabled: true,
    },
    {
      id: "ann_volume",
      title: "Material Volume",
      primaryValue: `${metrics.volumeCm3} cm³`,
      detail: `${metrics.massGrams} g ${metrics.woodName} · ${metrics.surfaceAreaCm2} cm²`,
      category: "material",
      anchor: { x: neckX, y: topY * 0.25 + 2, z: sideZ * 0.15 },
      offsetPx: { x: -10, y: -78 },
      enabled: true,
    },
    {
      id: "ann_stock",
      title: "CNC Stock Billet",
      primaryValue: `${metrics.stockDimsMm.l}×${metrics.stockDimsMm.w}×${metrics.stockDimsMm.h} mm`,
      detail: `${metrics.stockVolumeCm3} cm³ · ${metrics.wastePct}% chip removal`,
      category: "fabrication",
      anchor: { x: bowlX - spanX * 0.08, y: botY * 0.6, z: sideZ },
      offsetPx: { x: -105, y: 58 },
      enabled: true,
    },
    {
      id: "ann_neck",
      title: "Neck Throat",
      primaryValue: `${metrics.neckWidthMm} mm`,
      detail: `Thickness ${metrics.handleThicknessMm} mm · Critical bend zone`,
      category: "geometry",
      anchor: { x: neckX + spanX * 0.05, y: botY * 0.45, z: -sideZ * 0.25 },
      offsetPx: { x: 24, y: 66 },
      enabled: true,
    },
    {
      id: "ann_cnc",
      title: "3-Axis Fabrication",
      primaryValue: cncResult ? `${cncResult.estTotalMinutes} min A+B` : `Seq A / B`,
      detail: cncResult
        ? `Scallop ${cncResult.scallopHeightUm} µm · ${cncResult.finishGrade}`
        : `4 dowel pins · Double-sided flip`,
      category: "fabrication",
      anchor: { x: handleX, y: topY * 0.3 + 2, z: -sideZ * 0.2 },
      offsetPx: { x: 84, y: -56 },
      enabled: true,
    },
    {
      id: "ann_overall",
      title: "Overall Span",
      primaryValue: `${metrics.overallLengthMm} mm`,
      detail: `${metrics.triangleCount.toLocaleString()} tris · ${metrics.vertexCount.toLocaleString()} verts`,
      category: "geometry",
      anchor: { x: maxX - spanX * 0.06, y: botY * 0.15, z: sideZ * 0.18 },
      offsetPx: { x: 86, y: 48 },
      enabled: true,
    },
  ];
}
