import * as THREE from "three";
import { DesignParameters, GeometryPath } from "../types/design";
import { evaluateSpoonSurfaceHeight } from "./sculptMeshEngine";
import { WoodStructuralRecord } from "../materials/woodStructuralDataset";

export interface HankinsonGrainStrength {
  angleDeg: number;
  effMoeGpa: number;
  effMorMpa: number;
  retentionPct: number;
  moeRetentionPct: number;
  riskLevel: "optimal" | "mild" | "high";
  riskLabel: string;
}

/**
 * Computes anisotropic wood elastic modulus E(θ) and bending MOR(θ) at grain runout
 * angle θ (degrees relative to longitudinal spoon spine) using Hankinson's equation.
 */
export function evaluateHankinsonStrength(
  wood: WoodStructuralRecord,
  grainAngleDeg: number
): HankinsonGrainStrength {
  const clamped = Math.max(-45, Math.min(45, grainAngleDeg));
  const rad = (Math.abs(clamped) * Math.PI) / 180;
  const s = Math.sin(rad);
  const c = Math.cos(rad);
  const s2 = s * s;
  const c2 = c * c;

  const E_L = wood.moeLongGpa;
  const E_T = wood.moeTransGpa;
  const effMoeGpa = (E_L * E_T) / Math.max(1e-5, E_L * s2 + E_T * c2);

  // Use perpendicular tensile/bending threshold (slightly softened vs parallel MOR)
  const morPar = wood.morMpa;
  const morPerp = Math.max(wood.tensionPerpMpa * 2.2, wood.morMpa * 0.14);
  const effMorMpa = (morPar * morPerp) / Math.max(1e-5, morPar * s2 + morPerp * c2);

  const retentionPct = Math.max(10, Math.min(100, (effMorMpa / morPar) * 100));
  const moeRetentionPct = Math.max(10, Math.min(100, (effMoeGpa / E_L) * 100));

  let riskLevel: "optimal" | "mild" | "high" = "optimal";
  let riskLabel = "Straight Grain";
  if (Math.abs(clamped) > 18 || retentionPct < 62) {
    riskLevel = "high";
    riskLabel = "Cross-Grain Risk";
  } else if (Math.abs(clamped) > 6 || retentionPct < 88) {
    riskLevel = "mild";
    riskLabel = "Mild Runout";
  }

  return {
    angleDeg: clamped,
    effMoeGpa: Number(effMoeGpa.toFixed(2)),
    effMorMpa: Number(effMorMpa.toFixed(1)),
    retentionPct: Number(retentionPct.toFixed(1)),
    moeRetentionPct: Number(moeRetentionPct.toFixed(1)),
    riskLevel,
    riskLabel,
  };
}

/**
 * Generates crisp 3D wood grain fiber lines oriented at grainAngleDeg draped across
 * the upper sculpted spoon surface, color-shifting subtly when cross-grain runout weakens the neck.
 */
export function createGrainFlowOverlayGroup(
  params: DesignParameters,
  topGeometry: GeometryPath | undefined,
  midX: number,
  grainAngleDeg: number,
  wood: WoodStructuralRecord,
  isLightStage: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = "grain_flow_overlay";

  const L = Math.max(60, params.overallLength || 220);
  const halfWMax = Math.max(16, (params.bowlWidth || 46) * 0.55);
  const rad = (grainAngleDeg * Math.PI) / 180;
  const dirX = Math.cos(rad);
  const dirZ = Math.sin(rad);
  // Perpendicular direction to tile parallel grain lines across the billet
  const perpX = -dirZ;
  const perpZ = dirX;

  const hank = evaluateHankinsonStrength(wood, grainAngleDeg);
  let fiberHex = new THREE.Color(wood.swatchHex).getHex();
  if (hank.riskLevel === "high") {
    fiberHex = isLightStage ? 0xb91c1c : 0xfb7185;
  } else if (hank.riskLevel === "mild") {
    fiberHex = isLightStage ? 0xb45309 : 0xfbbf24;
  } else if (!isLightStage) {
    fiberHex = new THREE.Color(wood.swatchHex).lerp(new THREE.Color(0xfde68a), 0.45).getHex();
  }

  const lineMat = new THREE.LineBasicMaterial({
    color: fiberHex,
    transparent: true,
    opacity: hank.riskLevel === "optimal" ? (isLightStage ? 0.46 : 0.48) : 0.72,
    depthWrite: false,
  });

  const coords: number[] = [];
  const lineCount = 19;
  const spanPerp = L * 0.65 + halfWMax * 2;
  const spanAlong = L * 0.75;
  const sampleStep = 3.2;
  const steps = Math.ceil((spanAlong * 2) / sampleStep);
  const centerX = L * 0.5;

  for (let i = 0; i < lineCount; i++) {
    const off = ((i / (lineCount - 1)) - 0.5) * spanPerp;
    const baseX = centerX + perpX * off;
    const baseLat = perpZ * off;

    let prevValid = false;
    let px = 0;
    let py = 0;
    let pz = 0;

    for (let s = 0; s <= steps; s++) {
      const t = -spanAlong + (s / steps) * (spanAlong * 2);
      const sx = baseX + dirX * t;
      const lat = baseLat + dirZ * t;
      if (sx < 1.5 || sx > L - 1.5) {
        prevValid = false;
        continue;
      }

      const surf = evaluateSpoonSurfaceHeight(sx, lat, params, topGeometry, "upper");
      if (Math.abs(lat) > surf.halfW * 0.94) {
        prevValid = false;
        continue;
      }

      const wx = sx - midX;
      const wy = surf.y + 0.55;
      const wz = -lat;

      if (prevValid) {
        coords.push(px, py, pz, wx, wy, wz);
      }
      px = wx;
      py = wy;
      pz = wz;
      prevValid = true;
    }
  }

  if (coords.length > 0) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
    const segs = new THREE.LineSegments(geo, lineMat);
    segs.renderOrder = 7;
    group.add(segs);
  } else {
    lineMat.dispose();
  }

  return group;
}
