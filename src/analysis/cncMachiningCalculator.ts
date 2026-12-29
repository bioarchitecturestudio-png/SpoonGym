import { CustomCncToolItem, DesignParameters, GeometryPath } from "../types/design";
import { evaluateSpoonSurfaceHeight } from "../geometry/sculptMeshEngine";
import {
  getWoodStructuralRecord,
  StructuralWoodId,
} from "../materials/woodStructuralDataset";

export type CncMachinePresetId =
  | "desktop_3018"
  | "hobby_belt"
  | "prosumer_leadscrew"
  | "industrial_vfd";

export type CncToolType =
  | "ball_nose"
  | "tapered_ball"
  | "upcut_spiral"
  | "downcut_spiral"
  | "compression"
  | "v_bit";

export interface CncMachinePreset {
  id: CncMachinePresetId;
  name: string;
  shortName: string;
  maxFeedMmMin: number;
  maxRpm: number;
  minRpm: number;
  spindleKw: number;
  rigidityFactor: number; // 0.35 (3018) .. 1.0 (industrial VFD)
  typicalStepdownMm: number;
}

export const CNC_MACHINE_PRESETS: Record<CncMachinePresetId, CncMachinePreset> = {
  desktop_3018: {
    id: "desktop_3018",
    name: "Desktop 3018 / Micro Garage",
    shortName: "3018 Micro",
    maxFeedMmMin: 1200,
    maxRpm: 12000,
    minRpm: 4000,
    spindleKw: 0.3,
    rigidityFactor: 0.38,
    typicalStepdownMm: 0.8,
  },
  hobby_belt: {
    id: "hobby_belt",
    name: "Shapeoko / X-Carve (Belt Router)",
    shortName: "Belt Router",
    maxFeedMmMin: 4500,
    maxRpm: 24000,
    minRpm: 10000,
    spindleKw: 1.0,
    rigidityFactor: 0.65,
    typicalStepdownMm: 2.0,
  },
  prosumer_leadscrew: {
    id: "prosumer_leadscrew",
    name: "Onefinity / PrintNC (Ballscrew)",
    shortName: "Ballscrew",
    maxFeedMmMin: 6000,
    maxRpm: 24000,
    minRpm: 8000,
    spindleKw: 1.5,
    rigidityFactor: 0.82,
    typicalStepdownMm: 3.0,
  },
  industrial_vfd: {
    id: "industrial_vfd",
    name: "Industrial 3-Axis VFD (2.2–4 kW)",
    shortName: "Industrial",
    maxFeedMmMin: 12000,
    maxRpm: 24000,
    minRpm: 6000,
    spindleKw: 3.0,
    rigidityFactor: 1.0,
    typicalStepdownMm: 5.0,
  },
};

export interface CncToolProfile {
  id: CncToolType;
  label: string;
  shortLabel: string;
  defaultDiameterMm: number;
  defaultFlutes: number;
  chiploadMult: number; // relative to reference upcut/downcut bit
  isFinishingBall: boolean;
  note: string;
}

export const CNC_TOOL_PROFILES: Record<CncToolType, CncToolProfile> = {
  ball_nose: {
    id: "ball_nose",
    label: "Ball Nose Endmill",
    shortLabel: "Ball Nose",
    defaultDiameterMm: 6.35,
    defaultFlutes: 2,
    chiploadMult: 0.92,
    isFinishingBall: true,
    note: "Best for smooth 3D sculpted bowls & curved handle transitions.",
  },
  tapered_ball: {
    id: "tapered_ball",
    label: "Tapered Ball Nose",
    shortLabel: "Taper Ball",
    defaultDiameterMm: 1.5,
    defaultFlutes: 2,
    chiploadMult: 0.62,
    isFinishingBall: true,
    note: "High-detail differential growth & fine parallel relief carving.",
  },
  upcut_spiral: {
    id: "upcut_spiral",
    label: "Upcut Spiral Flat",
    shortLabel: "Upcut",
    defaultDiameterMm: 6.35,
    defaultFlutes: 2,
    chiploadMult: 1.0,
    isFinishingBall: false,
    note: "Fast chip evacuation for Sequence A/B roughing pockets & slots.",
  },
  downcut_spiral: {
    id: "downcut_spiral",
    label: "Downcut Spiral Flat",
    shortLabel: "Downcut",
    defaultDiameterMm: 6.35,
    defaultFlutes: 2,
    chiploadMult: 0.95,
    isFinishingBall: false,
    note: "Zero top-surface tear-out along spoon rim silhouettes.",
  },
  compression: {
    id: "compression",
    label: "Compression Bit",
    shortLabel: "Compress",
    defaultDiameterMm: 6.35,
    defaultFlutes: 2,
    chiploadMult: 0.98,
    isFinishingBall: false,
    note: "Crisp top & bottom edges for final full-depth perimeter cutouts.",
  },
  v_bit: {
    id: "v_bit",
    label: "60° V-Groove Engraving",
    shortLabel: "V-Bit",
    defaultDiameterMm: 6.35,
    defaultFlutes: 2,
    chiploadMult: 0.52,
    isFinishingBall: false,
    note: "Razor-sharp vector incisions for carved line & glyph customization.",
  },
};

export interface CncCalculatorInput {
  machineId: CncMachinePresetId;
  woodId: StructuralWoodId;
  toolType: CncToolType;
  toolDiameterMm: number;
  flutes: number;
  feedMmMin: number;
  rpm: number;
  spindleKw: number;
  stepdownMm: number;
  stepoverPct: number; // 4..60% of tool diameter
  stickoutMm?: number; // exposed tool projection below collet
  shankDiameterMm?: number;
  showProgressivePath: boolean;
  pathStage: "all" | "rough" | "semi" | "finish";
}

export const DEFAULT_CNC_CALC_INPUT: CncCalculatorInput = {
  machineId: "hobby_belt",
  woodId: "wood_walnut",
  toolType: "ball_nose",
  toolDiameterMm: 6.35,
  flutes: 2,
  feedMmMin: 2400,
  rpm: 16000,
  spindleKw: 1.0,
  stepdownMm: 1.8,
  stepoverPct: 12,
  stickoutMm: 22,
  shankDiameterMm: 6.35,
  showProgressivePath: false,
  pathStage: "all",
};

export const DEFAULT_CUSTOM_CNC_TOOLS: CustomCncToolItem[] = [
  {
    id: "bit_ball_635",
    name: "1/4\" Ball Nose",
    toolType: "ball_nose",
    toolDiameterMm: 6.35,
    shankDiameterMm: 6.35,
    fluteLengthMm: 20,
    stickoutMm: 28,
    flutes: 2,
    recommendedRpm: 16000,
    recommendedFeedMmMin: 2200,
  },
  {
    id: "bit_taper_15",
    name: "1.5mm Tapered Ball",
    toolType: "tapered_ball",
    toolDiameterMm: 1.5,
    shankDiameterMm: 6.35,
    fluteLengthMm: 15,
    stickoutMm: 24,
    flutes: 2,
    recommendedRpm: 18000,
    recommendedFeedMmMin: 1600,
  },
  {
    id: "bit_upcut_635",
    name: "1/4\" Upcut Rougher",
    toolType: "upcut_spiral",
    toolDiameterMm: 6.35,
    shankDiameterMm: 6.35,
    fluteLengthMm: 22,
    stickoutMm: 26,
    flutes: 2,
    recommendedRpm: 15000,
    recommendedFeedMmMin: 2600,
  },
  {
    id: "bit_vbit_60",
    name: "60° V-Groove Bit",
    toolType: "v_bit",
    toolDiameterMm: 6.35,
    shankDiameterMm: 6.35,
    fluteLengthMm: 12,
    stickoutMm: 18,
    flutes: 2,
    recommendedRpm: 16000,
    recommendedFeedMmMin: 1400,
  },
];

export type ChipQualityStatus = "rubbing" | "optimal" | "aggressive" | "overload";

export interface CncCalculationResult {
  nominalChiploadMm: number;
  effectiveChiploadMm: number; // Includes radial/axial chip-thinning correction
  chipThinningFactor: number;
  targetMinMm: number;
  targetOptimalMm: number;
  targetMaxMm: number;
  gaugePosition: number; // 0..1 normalized across safe band for UI bar
  qualityStatus: ChipQualityStatus;
  qualityLabel: string;
  advice: string;
  surfaceSpeedMMin: number;
  scallopHeightUm: number; // Finish smoothness in micrometers
  finishGrade: "Mirror" | "Fine Satin" | "Light Sanding" | "Coarse";
  mrrCm3Min: number;
  cuttingPowerKw: number;
  spindleLoadPct: number;
  toolDeflectionMm: number; // Cantilever beam deflection at cutter tip
  deflectionStatus: "ok" | "caution" | "high";
  minWallThicknessMm: number;
  thinWallStatus: "ok" | "caution" | "thin";
  stepoverMm: number;
  estMinutesSeqA: number;
  estMinutesSeqB: number;
  estTotalMinutes: number;
  recommendedFeedMmMin: number;
  recommendedRpm: number;
  recommendedStepoverPct: number;
  progressiveStages: Array<{
    stage: string;
    tool: string;
    stepdownMm: number;
    stepoverMm: number;
    feedMmMin: number;
    estMin: number;
  }>;
}

/**
 * Computes physics-based 3-axis CNC chipsize (chipload), chip-thinning compensation,
 * ball-nose scallop height, material removal rate, spindle power load, and progressive cycle times.
 */
export function computeCncMachining(
  input: CncCalculatorInput,
  params: DesignParameters
): CncCalculationResult {
  const machine = CNC_MACHINE_PRESETS[input.machineId];
  const wood = getWoodStructuralRecord(input.woodId);
  const tool = CNC_TOOL_PROFILES[input.toolType];

  const D = Math.max(0.5, Math.min(25.4, input.toolDiameterMm || tool.defaultDiameterMm));
  const R = D * 0.5;
  const flutes = Math.max(1, Math.min(4, Math.round(input.flutes || 2)));
  const rpm = Math.max(1000, Math.min(35000, input.rpm || 16000));
  const feed = Math.max(80, Math.min(18000, input.feedMmMin || 2000));
  const spindleKw = Math.max(0.15, Math.min(12, input.spindleKw || machine.spindleKw));
  const stepoverPct = Math.max(2, Math.min(80, input.stepoverPct || 12));
  const stepoverMm = (D * stepoverPct) / 100;
  const stepdownMm = Math.max(0.2, Math.min(D * 2.0, input.stepdownMm || machine.typicalStepdownMm));

  // Scale target chipsize by cutter diameter ratio relative to 6.35mm (1/4") + tool profile + machine rigidity
  const diaScale = Math.pow(D / 6.35, 0.72);
  const rigidityScale = 0.62 + 0.38 * machine.rigidityFactor;
  const targetMinMm = Number((wood.targetChiploadMm.min * diaScale * tool.chiploadMult * rigidityScale).toFixed(4));
  const targetOptimalMm = Number((wood.targetChiploadMm.optimal * diaScale * tool.chiploadMult * rigidityScale).toFixed(4));
  const targetMaxMm = Number((wood.targetChiploadMm.max * diaScale * tool.chiploadMult * rigidityScale).toFixed(4));

  // Nominal chip load per tooth: fz = F / (RPM * z)
  const nominalChiploadMm = feed / (rpm * flutes);

  // Radial chip-thinning correction when radial engagement (stepover) < radius
  const radialThinFactor =
    stepoverMm < R
      ? Math.min(2.6, D / (2 * Math.sqrt(Math.max(1e-4, stepoverMm * (D - stepoverMm)))))
      : 1.0;

  // Axial thinning approximation for ball-nose shallow finishing passes
  const axialThinFactor =
    tool.isFinishingBall && stepdownMm < R
      ? Math.min(2.2, 1 / Math.max(0.38, Math.sqrt(stepdownMm / R)))
      : 1.0;

  const chipThinningFactor = Math.max(1.0, Math.min(2.6, Math.max(radialThinFactor * 0.78, axialThinFactor * 0.65)));
  const effectiveChiploadMm = nominalChiploadMm / chipThinningFactor;

  // Surface cutting speed Vc (m/min)
  const surfaceSpeedMMin = (Math.PI * D * rpm) / 1000;

  // Ball-nose scallop cusp height: h = R - sqrt(R^2 - (stepover/2)^2) in micrometers (µm)
  const halfStep = Math.min(R * 0.99, stepoverMm * 0.5);
  const scallopHeightMm = tool.isFinishingBall
    ? R - Math.sqrt(Math.max(0, R * R - halfStep * halfStep))
    : stepoverMm * 0.04;
  const scallopHeightUm = scallopHeightMm * 1000;

  let finishGrade: CncCalculationResult["finishGrade"] = "Fine Satin";
  if (scallopHeightUm <= 16) finishGrade = "Mirror";
  else if (scallopHeightUm <= 45) finishGrade = "Fine Satin";
  else if (scallopHeightUm <= 110) finishGrade = "Light Sanding";
  else finishGrade = "Coarse";

  // Material Removal Rate (cm³/min) = feed (mm/min) * stepover (mm) * stepdown (mm) / 1000
  const mrrCm3Min = (feed * stepoverMm * stepdownMm) / 1000;
  // Cutting Power (kW) using species specific cutting energy
  const cuttingPowerKw = (mrrCm3Min * 1000 * wood.specificCuttingEnergyWsMm3) / 60000;
  const spindleLoadPct = (cuttingPowerKw / spindleKw) * 100;

  // Tool deflection estimate: cantilever beam δ = (F_t * L^3) / (3 * E * I)
  // Solid carbide E ≈ 580 GPa (580,000 N/mm²), effective diameter blends shank & core flute
  const stickoutMm = Math.max(8, Math.min(80, input.stickoutMm ?? 22));
  const effDiaMm = Math.max(
    0.5,
    Math.min(25.4, (input.shankDiameterMm ?? D) * 0.35 + D * 0.65 * 0.82)
  );
  const vcMSec = Math.max(0.5, surfaceSpeedMMin / 60);
  const cuttingForceN = Math.max(0.5, (cuttingPowerKw * 1000) / vcMSec);
  const momentI = (Math.PI * Math.pow(effDiaMm, 4)) / 64;
  const toolDeflectionMm = Math.min(
    2.5,
    (cuttingForceN * Math.pow(stickoutMm, 3)) / (3 * 580000 * Math.max(1e-4, momentI))
  );
  const deflectionStatus: CncCalculationResult["deflectionStatus"] =
    toolDeflectionMm > 0.12 ? "high" : toolDeflectionMm > 0.04 ? "caution" : "ok";

  // Thin-wall check across bowl shell, handle thickness, and neck width
  const bowlShellMm = params.spoonConcavity?.wallThickness ?? params.wallThickness ?? Math.max(2.6, (params.handleThickness || 7) * 0.52);
  const handleThkMm = Math.max(1.5, params.handleThickness || 7);
  const neckRatioWall = Math.max(2, (params.neckWidth || 12) * 0.32);
  const minWallThicknessMm = Number(Math.min(bowlShellMm, handleThkMm, neckRatioWall).toFixed(1));
  const thinWallStatus: CncCalculationResult["thinWallStatus"] =
    minWallThicknessMm < 2.2 ? "thin" : minWallThicknessMm < 3.2 ? "caution" : "ok";

  // Evaluate chipsize health & quality band
  let qualityStatus: ChipQualityStatus = "optimal";
  let qualityLabel = "Optimal Mirror Chip";
  let advice = `Clean sheared chips in ${wood.shortName}. Maintain chip evacuation and sharp carbide flutes.`;

  if (spindleLoadPct > 92 || effectiveChiploadMm > targetMaxMm * 1.25) {
    qualityStatus = "overload";
    qualityLabel = "Overload / Chatter Risk";
    advice = `Reduce feed, stepdown, or switch to a stiffer pass. Spindle load ${Math.round(spindleLoadPct)}%.`;
  } else if (effectiveChiploadMm < targetMinMm) {
    qualityStatus = "rubbing";
    qualityLabel = "Rubbing / Burn Risk";
    advice = `Chipsize too small (${wood.burnSensitivity} burn sensitivity). Increase feed or lower RPM to stop friction heating.`;
  } else if (effectiveChiploadMm > targetMaxMm) {
    qualityStatus = "aggressive";
    qualityLabel = "Aggressive / Tear-Out";
    advice = `Heavy bite risks tear-out along interlocking grain. Trim feed slightly or run a downcut finishing pass.`;
  }

  // Compute recommended sweet-spot feed & RPM for this machine + wood + cutter
  const recRpm = Math.round(
    Math.max(
      machine.minRpm,
      Math.min(machine.maxRpm, wood.burnSensitivity === "high" ? Math.min(machine.maxRpm, 15000) : Math.min(machine.maxRpm, 18000))
    ) / 500
  ) * 500;
  const rawRecFeed = targetOptimalMm * chipThinningFactor * recRpm * flutes;
  const recommendedFeedMmMin = Math.round(Math.max(250, Math.min(machine.maxFeedMmMin, rawRecFeed)) / 50) * 50;
  const recommendedStepoverPct = tool.isFinishingBall ? (D <= 3 ? 10 : 8) : 35;

  // Progressive 3-Axis Cycle Time Estimation scaled to actual spoon footprint
  const L = Math.max(80, params.overallLength || 220);
  const W = Math.max(24, params.bowlWidth || 46);
  const thicknessMm = Math.max(18, params.surfacePattern?.cncBlockThicknessMm || 32);
  const areaMm2 = L * W * 1.35;

  const roughStep = Math.max(2.0, Math.min(6, D * 0.42));
  const roughLayers = Math.max(2, Math.ceil((thicknessMm * 0.55) / Math.max(0.6, machine.typicalStepdownMm)));
  const roughPathMm = (areaMm2 / roughStep) * roughLayers;
  const roughFeed = Math.min(machine.maxFeedMmMin, recommendedFeedMmMin * 0.92);
  const roughMin = roughPathMm / Math.max(200, roughFeed);

  const semiStep = Math.max(1.2, D * 0.25);
  const semiPathMm = (areaMm2 / semiStep) * 1.4;
  const semiFeed = Math.min(machine.maxFeedMmMin, feed * 0.95);
  const semiMin = semiPathMm / Math.max(200, semiFeed);

  const finishStep = Math.max(0.25, stepoverMm);
  const finishPathMm = (areaMm2 / finishStep) * 1.15;
  const finishMin = finishPathMm / Math.max(200, feed);

  const estMinutesSeqA = Number((roughMin + semiMin + finishMin).toFixed(1));
  const estMinutesSeqB = Number(((roughMin * 0.8 + semiMin * 0.7 + finishMin * 0.75) + 1.5).toFixed(1)); // +flip/pin time
  const estTotalMinutes = Number((estMinutesSeqA + estMinutesSeqB).toFixed(1));

  // Gauge normalized 0..1 where 0.22 = targetMin, 0.52 = targetOptimal, 0.80 = targetMax
  const gaugeSpan = Math.max(1e-4, targetMaxMm * 1.35);
  const gaugePosition = Math.max(0.03, Math.min(0.97, effectiveChiploadMm / gaugeSpan));

  return {
    nominalChiploadMm,
    effectiveChiploadMm,
    chipThinningFactor,
    targetMinMm,
    targetOptimalMm,
    targetMaxMm,
    gaugePosition,
    qualityStatus,
    qualityLabel,
    advice,
    surfaceSpeedMMin: Math.round(surfaceSpeedMMin),
    scallopHeightUm: Number(scallopHeightUm.toFixed(1)),
    finishGrade,
    mrrCm3Min: Number(mrrCm3Min.toFixed(2)),
    cuttingPowerKw: Number(cuttingPowerKw.toFixed(2)),
    spindleLoadPct: Math.min(180, Math.round(spindleLoadPct)),
    toolDeflectionMm: Number(toolDeflectionMm.toFixed(3)),
    deflectionStatus,
    minWallThicknessMm,
    thinWallStatus,
    stepoverMm: Number(stepoverMm.toFixed(2)),
    estMinutesSeqA,
    estMinutesSeqB,
    estTotalMinutes,
    recommendedFeedMmMin,
    recommendedRpm: recRpm,
    recommendedStepoverPct,
    progressiveStages: [
      {
        stage: "1 · Rough",
        tool: `${D.toFixed(1)}mm Upcut`,
        stepdownMm: Number(machine.typicalStepdownMm.toFixed(1)),
        stepoverMm: Number(roughStep.toFixed(1)),
        feedMmMin: Math.round(roughFeed),
        estMin: Number(roughMin.toFixed(1)),
      },
      {
        stage: "2 · Semi",
        tool: `${D.toFixed(1)}mm Ball`,
        stepdownMm: Number((machine.typicalStepdownMm * 0.55).toFixed(1)),
        stepoverMm: Number(semiStep.toFixed(1)),
        feedMmMin: Math.round(semiFeed),
        estMin: Number(semiMin.toFixed(1)),
      },
      {
        stage: "3 · Finish",
        tool: `${D.toFixed(1)}mm ${tool.shortLabel}`,
        stepdownMm: Number(stepdownMm.toFixed(1)),
        stepoverMm: Number(stepoverMm.toFixed(2)),
        feedMmMin: Math.round(feed),
        estMin: Number(finishMin.toFixed(1)),
      },
    ],
  };
}

export interface ProgressivePath3DLayers {
  roughLines: number[]; // flat xyz pairs for LineSegments
  semiLines: number[];
  finishLines: number[];
}

/**
 * Generates ultra-fast 3-axis progressive CNC machining toolpath geometry (rough Z-levels,
 * semi-finish waterline, and scalloped 3D finishing raster) draped directly on the spoon mesh.
 */
export function buildProgressiveCncPath3D(
  params: DesignParameters,
  topGeometry: GeometryPath | undefined,
  stepoverPct: number,
  midX: number
): ProgressivePath3DLayers {
  const roughLines: number[] = [];
  const semiLines: number[] = [];
  const finishLines: number[] = [];

  const L = Math.max(80, params.overallLength || 220);
  const halfW = (params.bowlWidth || 46) * 0.5 + 8;
  const blockH = Math.max(22, params.surfacePattern?.cncBlockThicknessMm || 32);

  // Stage 1: Roughing horizontal Z-level perimeter steps hovering over stock top
  const levels = 3;
  for (let l = 0; l < levels; l++) {
    const zY = (params.bowlDepth || 14) * 0.7 + 4 + (levels - 1 - l) * (blockH * 0.14);
    const pad = 10 + l * 3;
    const x0 = -L * 0.5 - pad;
    const x1 = L * 0.5 + pad;
    const z0 = -halfW - pad * 0.5;
    const z1 = halfW + pad * 0.5;
    roughLines.push(
      x0, zY, z0, x1, zY, z0,
      x1, zY, z0, x1, zY, z1,
      x1, zY, z1, x0, zY, z1,
      x0, zY, z1, x0, zY, z0
    );
  }

  // Stage 2: Semi-finish longitudinal waterline sweep (coarse clearance 2.2mm above surface)
  const semiRows = 7;
  for (let r = 0; r < semiRows; r++) {
    const lat = -halfW * 0.8 + (r / (semiRows - 1)) * halfW * 1.6;
    const segs = 36;
    let prevX = 0, prevY = 0, prevZ = 0;
    for (let i = 0; i <= segs; i++) {
      const x = (i / segs) * L;
      const surf = evaluateSpoonSurfaceHeight(x, lat, params, topGeometry, "upper");
      const wx = x - midX;
      const wy = surf.y + 2.4;
      const wz = -lat;
      if (i > 0) {
        semiLines.push(prevX, prevY, prevZ, wx, wy, wz);
      }
      prevX = wx; prevY = wy; prevZ = wz;
    }
  }

  // Stage 3: Fine progressive 3D raster finishing pass spaced visually by stepoverPct
  const finishRows = Math.max(12, Math.min(34, Math.round(42 - stepoverPct * 0.6)));
  for (let r = 0; r < finishRows; r++) {
    const lat = -halfW * 0.72 + (r / (finishRows - 1)) * halfW * 1.44;
    const segs = 44;
    let prevX = 0, prevY = 0, prevZ = 0;
    for (let i = 0; i <= segs; i++) {
      const x = (i / segs) * L;
      const surf = evaluateSpoonSurfaceHeight(x, lat, params, topGeometry, "upper");
      const wx = x - midX;
      const wy = surf.y + 0.65;
      const wz = -lat;
      if (i > 0) {
        finishLines.push(prevX, prevY, prevZ, wx, wy, wz);
      }
      prevX = wx; prevY = wy; prevZ = wz;
    }
  }

  return { roughLines, semiLines, finishLines };
}
