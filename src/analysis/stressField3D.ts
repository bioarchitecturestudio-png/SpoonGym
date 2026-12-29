import { DesignState } from "../types/design";
import {
  analyzeUtensilPressurePoints,
  PressureAnalysisResult,
  PressureStation,
} from "./pressureAnalysisEngine";
import { getWoodStructuralRecord } from "../materials/woodStructuralDataset";
import {
  evaluateHankinsonStrength,
  HankinsonGrainStrength,
} from "../geometry/grainFlow3D";

export type StressMetricMode = "von_mises" | "signed_bending" | "safety_factor";
export type StressColorRamp = "turbo" | "thermal" | "signed";
export type StressLoadPos = "bowl_tip" | "bowl_center" | "bowl_rim";

export interface StressSimulationConfig {
  metric: StressMetricMode;
  ramp: StressColorRamp;
  loadN: number;
  loadPosition: StressLoadPos;
  targetSafetyFactor: number;
  sectionT: number; // 0.05..0.95 normalized longitudinal cut station
  deflectionScale: number; // 0..25 visual exaggeration multiplier
  translucent: boolean;
  showVectors: boolean;
  showAnalyticsPanel: boolean;
  grainAngleDeg: number; // -45..+45 deg wood fiber angle relative to spoon spine
  showGrainFlow: boolean;
  woodStressOverlay?: boolean; // Layer live Hankinson bending stress directly over wood PBR render
  woodStressOpacity?: number; // 0.15..1.0 overlay blend intensity over wood surface
}

export const DEFAULT_STRESS_CONFIG: StressSimulationConfig = {
  metric: "von_mises",
  ramp: "turbo",
  loadN: 24,
  loadPosition: "bowl_center",
  targetSafetyFactor: 2.5,
  sectionT: 0.36,
  deflectionScale: 8,
  translucent: false,
  showVectors: true,
  showAnalyticsPanel: true,
  grainAngleDeg: 0,
  showGrainFlow: false,
  woodStressOverlay: false,
  woodStressOpacity: 0.72,
};

/**
 * Young's Modulus lookup delegating to WOOD_STRUCTURAL_DATASET (GPa).
 */
export function getSpeciesYoungsGpa(woodId?: string): number {
  return getWoodStructuralRecord(woodId).moeLongGpa;
}

export interface StressStationExtended extends PressureStation {
  u: number;
  areaMm2: number;
  inertiaIxxMm4: number;
  sectionModulusZMm3: number;
  shearForceN: number;
  deflectionMm: number;
  maxTensionMpa: number;
  maxCompressionMpa: number;
}

export interface StressSimulationResult {
  base: PressureAnalysisResult;
  stations: StressStationExtended[];
  youngsGpa: number;
  maxDeflectionMm: number;
  maxMomentNmm: number;
  peakSignedMpa: number;
  peakVonMisesMpa: number;
  allowableMpa: number;
  grainStrength: HankinsonGrainStrength;
  sampleAtU: (u: number) => StressStationExtended;
  activeSection: StressStationExtended;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpRGB(
  c0: [number, number, number],
  c1: [number, number, number],
  t: number
): [number, number, number] {
  const k = clamp(t, 0, 1);
  return [lerp(c0[0], c1[0], k), lerp(c0[1], c1[1], k), lerp(c0[2], c1[2], k)];
}

/**
 * Multi-stop RGB LUT evaluator returning linear-ready [0..1] RGB triplets.
 */
export function evaluateStressRampRGB(
  valueNorm: number,
  ramp: StressColorRamp
): [number, number, number] {
  const t = clamp(valueNorm, 0, 1);

  if (ramp === "signed") {
    // 0.0 = Compression (Indigo/Cyan), 0.5 = Neutral (Pearl White), 1.0 = Tension (Amber/Crimson)
    const stops: Array<{ p: number; c: [number, number, number] }> = [
      { p: 0.0, c: [0.11, 0.24, 0.85] },
      { p: 0.28, c: [0.06, 0.72, 0.88] },
      { p: 0.5, c: [0.95, 0.97, 0.99] },
      { p: 0.72, c: [0.97, 0.62, 0.07] },
      { p: 1.0, c: [0.90, 0.14, 0.20] },
    ];
    for (let i = 0; i < stops.length - 1; i++) {
      if (t <= stops[i + 1].p) {
        return lerpRGB(
          stops[i].c,
          stops[i + 1].c,
          (t - stops[i].p) / (stops[i + 1].p - stops[i].p)
        );
      }
    }
    return stops[stops.length - 1].c;
  }

  if (ramp === "thermal") {
    // Crisp high-contrast scientific thermal palette for hyper-white & dark backdrops
    const stops: Array<{ p: number; c: [number, number, number] }> = [
      { p: 0.0, c: [0.89, 0.94, 0.99] },
      { p: 0.22, c: [0.18, 0.74, 0.94] },
      { p: 0.48, c: [0.14, 0.76, 0.48] },
      { p: 0.74, c: [0.98, 0.64, 0.08] },
      { p: 1.0, c: [0.88, 0.12, 0.22] },
    ];
    for (let i = 0; i < stops.length - 1; i++) {
      if (t <= stops[i + 1].p) {
        return lerpRGB(
          stops[i].c,
          stops[i + 1].c,
          (t - stops[i].p) / (stops[i + 1].p - stops[i].p)
        );
      }
    }
    return stops[stops.length - 1].c;
  }

  // Default "turbo": high-legibility FEA simulation spectrum
  const stops: Array<{ p: number; c: [number, number, number] }> = [
    { p: 0.0, c: [0.15, 0.28, 0.76] },
    { p: 0.24, c: [0.04, 0.74, 0.86] },
    { p: 0.5, c: [0.18, 0.82, 0.44] },
    { p: 0.74, c: [0.98, 0.72, 0.08] },
    { p: 0.9, c: [0.96, 0.34, 0.10] },
    { p: 1.0, c: [0.82, 0.07, 0.18] },
  ];
  for (let i = 0; i < stops.length - 1; i++) {
    if (t <= stops[i + 1].p) {
      return lerpRGB(
        stops[i].c,
        stops[i + 1].c,
        (t - stops[i].p) / (stops[i + 1].p - stops[i].p)
      );
    }
  }
  return stops[stops.length - 1].c;
}

export function getStressRampCssGradient(ramp: StressColorRamp): string {
  const pts = [0, 0.25, 0.5, 0.75, 1];
  const css = pts.map((p) => {
    const [r, g, b] = evaluateStressRampRGB(p, ramp);
    return `rgb(${Math.round(r * 255)}, ${Math.round(g * 255)}, ${Math.round(b * 255)}) ${Math.round(p * 100)}%`;
  });
  return `linear-gradient(90deg, ${css.join(", ")})`;
}

/**
 * Computes full Euler-Bernoulli stress analytics, second moment of area I_xx,
 * section modulus Z, shear force V(x), deflection curve δ(x), and section sampler.
 */
export function computeStressSimulation(
  design: DesignState,
  config: StressSimulationConfig
): StressSimulationResult {
  const base = analyzeUtensilPressurePoints(design, {
    loadN: config.loadN,
    loadPosition: config.loadPosition,
    targetSafetyFactor: config.targetSafetyFactor,
  });

  const finishKey = design.displaySettings.renderStyle || "wood_walnut";
  const wood = getWoodStructuralRecord(finishKey);
  const grainStrength = evaluateHankinsonStrength(wood, config.grainAngleDeg || 0);
  const youngsGpa = grainStrength.effMoeGpa;
  const E_mpa = youngsGpa * 1000; // N/mm^2
  const L = Math.max(10, design.parameters.overallLength || 220);

  const n = base.stations.length;
  const dx = L / Math.max(1, n - 1);
  const morRatio = grainStrength.effMorMpa / Math.max(1, wood.morMpa);
  const allowableMpa = (base.morMpa * morRatio) / Math.max(1, config.targetSafetyFactor);

  // First pass: section properties and curvature kappa = M / (E * I)
  const kappas: number[] = new Array(n).fill(0);
  const rawStations: StressStationExtended[] = base.stations.map((st, idx) => {
    const u = idx / Math.max(1, n - 1);
    const b = Math.max(3, st.effectiveWidthMm);
    const t = Math.max(3, st.thicknessMm);
    const areaMm2 = b * t;
    const inertiaIxxMm4 = (b * t * t * t) / 12;
    const sectionModulusZMm3 = (b * t * t) / 6;
    const shearForceN =
      st.x < base.loadPositionMm
        ? 0
        : st.x <= base.fulcrumPositionMm
        ? config.loadN
        : -config.loadN *
          ((base.fulcrumPositionMm - base.loadPositionMm) /
            Math.max(12, L * 0.85 - base.fulcrumPositionMm));

    kappas[idx] = st.momentNmm / Math.max(1, E_mpa * inertiaIxxMm4);

    return {
      ...st,
      u,
      areaMm2: Math.round(areaMm2),
      inertiaIxxMm4: Math.round(inertiaIxxMm4),
      sectionModulusZMm3: Math.round(sectionModulusZMm3 * 10) / 10,
      shearForceN: Math.round(shearForceN * 10) / 10,
      deflectionMm: 0,
      safetyFactor: Number((st.safetyFactor * morRatio).toFixed(2)),
      maxTensionMpa: st.bendingStressMpa,
      maxCompressionMpa: -st.bendingStressMpa,
    };
  });

  // Double-integrate curvature anchored with zero deflection at forefinger fulcrum
  // (simple pinned cantilever deflection approximation scaled physically in mm)
  let fulcrumIdx = 0;
  let bestDist = Infinity;
  rawStations.forEach((st, idx) => {
    const d = Math.abs(st.x - base.fulcrumPositionMm);
    if (d < bestDist) {
      bestDist = d;
      fulcrumIdx = idx;
    }
  });

  const slope: number[] = new Array(n).fill(0);
  for (let i = fulcrumIdx - 1; i >= 0; i--) {
    slope[i] = slope[i + 1] - 0.5 * (kappas[i] + kappas[i + 1]) * dx;
  }
  for (let i = fulcrumIdx + 1; i < n; i++) {
    slope[i] = slope[i - 1] + 0.5 * (kappas[i] + kappas[i - 1]) * dx;
  }

  const defl: number[] = new Array(n).fill(0);
  for (let i = fulcrumIdx - 1; i >= 0; i--) {
    defl[i] = defl[i + 1] - 0.5 * (slope[i] + slope[i + 1]) * dx;
  }
  for (let i = fulcrumIdx + 1; i < n; i++) {
    defl[i] = defl[i - 1] + 0.5 * (slope[i] + slope[i - 1]) * dx;
  }

  // Flip sign so downward culinary bowl load deflects downward (-Y in 3D)
  const tipSign = defl[0] > 0 ? -1 : 1;
  let maxDeflectionMm = 0;
  let maxMomentNmm = 0;
  let peakVonMisesMpa = 0;
  let peakSignedMpa = 0;

  rawStations.forEach((st, idx) => {
    const dMm = defl[idx] * tipSign;
    st.deflectionMm = Number(dMm.toFixed(2));
    if (Math.abs(dMm) > maxDeflectionMm) maxDeflectionMm = Math.abs(dMm);
    if (st.momentNmm > maxMomentNmm) maxMomentNmm = st.momentNmm;
    if (st.equivalentStressMpa > peakVonMisesMpa) peakVonMisesMpa = st.equivalentStressMpa;
    if (st.bendingStressMpa > peakSignedMpa) peakSignedMpa = st.bendingStressMpa;
  });

  // Safe visual normalization anchor (at least 10 MPa so tiny loads stay realistic)
  const peakSafeSigned = Math.max(8, peakSignedMpa);
  const peakSafeVM = Math.max(8, peakVonMisesMpa);

  const sampleAtU = (uRaw: number): StressStationExtended => {
    const u = clamp(uRaw, 0, 1);
    const f = u * (n - 1);
    const i0 = Math.floor(f);
    const i1 = Math.min(n - 1, i0 + 1);
    const a = f - i0;
    const s0 = rawStations[i0];
    const s1 = rawStations[i1];
    return {
      ...s0,
      u,
      x: lerp(s0.x, s1.x, a),
      yTop: lerp(s0.yTop, s1.yTop, a),
      yBottom: lerp(s0.yBottom, s1.yBottom, a),
      widthMm: lerp(s0.widthMm, s1.widthMm, a),
      effectiveWidthMm: lerp(s0.effectiveWidthMm, s1.effectiveWidthMm, a),
      thicknessMm: lerp(s0.thicknessMm, s1.thicknessMm, a),
      momentNmm: lerp(s0.momentNmm, s1.momentNmm, a),
      bendingStressMpa: lerp(s0.bendingStressMpa, s1.bendingStressMpa, a),
      shearStressMpa: lerp(s0.shearStressMpa, s1.shearStressMpa, a),
      equivalentStressMpa: lerp(s0.equivalentStressMpa, s1.equivalentStressMpa, a),
      safetyFactor: lerp(s0.safetyFactor, s1.safetyFactor, a),
      stressRatio: lerp(s0.stressRatio, s1.stressRatio, a),
      requiredThicknessMm: lerp(s0.requiredThicknessMm, s1.requiredThicknessMm, a),
      areaMm2: lerp(s0.areaMm2, s1.areaMm2, a),
      inertiaIxxMm4: lerp(s0.inertiaIxxMm4, s1.inertiaIxxMm4, a),
      sectionModulusZMm3: lerp(s0.sectionModulusZMm3, s1.sectionModulusZMm3, a),
      shearForceN: lerp(s0.shearForceN, s1.shearForceN, a),
      deflectionMm: lerp(s0.deflectionMm, s1.deflectionMm, a),
      maxTensionMpa: lerp(s0.maxTensionMpa, s1.maxTensionMpa, a),
      maxCompressionMpa: lerp(s0.maxCompressionMpa, s1.maxCompressionMpa, a),
    };
  };

  return {
    base,
    stations: rawStations,
    youngsGpa,
    maxDeflectionMm: Number(maxDeflectionMm.toFixed(2)),
    maxMomentNmm,
    peakSignedMpa: Number(peakSafeSigned.toFixed(1)),
    peakVonMisesMpa: Number(peakSafeVM.toFixed(1)),
    allowableMpa: Number(allowableMpa.toFixed(1)),
    grainStrength,
    sampleAtU,
    activeSection: sampleAtU(config.sectionT),
  };
}
