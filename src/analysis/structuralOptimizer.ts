import {
  DesignParameters,
  DesignState,
  HolePerforationItem,
  SurfacePatternConfig,
} from "../types/design";
import {
  computeStressSimulation,
  StressSimulationConfig,
  StressSimulationResult,
} from "./stressField3D";
import { getWoodStructuralRecord, WoodStructuralRecord } from "../materials/woodStructuralDataset";
import { getDefaultSurfacePattern } from "../geometry/surfacePatternEngine";
import { computeSpoonFabricationMetrics } from "./spoonFabricationMetrics";

export type SpoonUseCaseId =
  | "tasting_eating"
  | "stirring_saute"
  | "risotto_slotted"
  | "serving_ladle"
  | "carving_display";

export type OptimizationStrategy =
  | "balanced"
  | "min_weight"
  | "max_stiffness"
  | "heritage_craft";

export interface SpoonUseCaseProfile {
  id: SpoonUseCaseId;
  label: string;
  shortLabel: string;
  typicalLoadN: number;
  targetSafetyFactor: number;
  recommendedThicknessMm: [number, number];
  recommendedNeckMm: [number, number];
  commonUse: string;
  historicLineage: string;
  engineeringNote: string;
  preferredPattern: SurfacePatternConfig["mode"];
  favorsHoles: boolean;
}

export const SPOON_USE_CASES: Record<SpoonUseCaseId, SpoonUseCaseProfile> = {
  tasting_eating: {
    id: "tasting_eating",
    label: "Dining / Tasting Spoon",
    shortLabel: "Dining",
    typicalLoadN: 18,
    targetSafetyFactor: 2.5,
    recommendedThicknessMm: [6.5, 11],
    recommendedNeckMm: [11, 15],
    commonUse: "Daily soups, broths, tasting courses, and warm stews with frequent mouth contact.",
    historicLineage:
      "Descends from Roman cochlearia, medieval horn spoons, and Scandinavian birch skeds shaped with slim lips and counter-balanced handles.",
    engineeringNote:
      "Low flexural loads allow slender neck sections and tapered lips; weight balance near the neck reduces wrist fatigue.",
    preferredPattern: "parallel",
    favorsHoles: false,
  },
  stirring_saute: {
    id: "stirring_saute",
    label: "Stirring / Sauté Spoon",
    shortLabel: "Stirring",
    typicalLoadN: 34,
    targetSafetyFactor: 2.8,
    recommendedThicknessMm: [11, 17],
    recommendedNeckMm: [14, 20],
    commonUse: "High-viscosity reductions, caramelizing, scraping pan corners, and heavy skillet stirring.",
    historicLineage:
      "Rooted in the European farmhouse roux spoon and French cuillère de bois—long straight-grained hardwoods chosen for heat insulation and scrape stiffness.",
    engineeringNote:
      "Viscous pan drag induces sustained bending at the neck; prioritize second moment of area (Ixx ∝ b·t³) and straight grain alignment (≤ 8°).",
    preferredPattern: "parallel",
    favorsHoles: false,
  },
  risotto_slotted: {
    id: "risotto_slotted",
    label: "Risotto / Slotted Stirrer",
    shortLabel: "Risotto",
    typicalLoadN: 30,
    targetSafetyFactor: 2.6,
    recommendedThicknessMm: [10, 15],
    recommendedNeckMm: [14, 19],
    commonUse: "Emulsifying arborio rice, draining sauces, and agitating doughs with low fluid drag.",
    historicLineage:
      "Inspired by the Venetian mestolo forato and Alpine dairy stirrers, pairing outer structural tension rims with central pressure-relief perforations.",
    engineeringNote:
      "Neutral-axis elliptical slots drop mass and hydrodynamic drag while retaining outer rim fibers that carry peak flexural tension.",
    preferredPattern: "differential_growth",
    favorsHoles: true,
  },
  serving_ladle: {
    id: "serving_ladle",
    label: "Serving / Grain Ladle",
    shortLabel: "Serving",
    typicalLoadN: 44,
    targetSafetyFactor: 3.0,
    recommendedThicknessMm: [13, 21],
    recommendedNeckMm: [16, 24],
    commonUse: "Scooping dense grains, stews, honey, and communal table service under high leverage.",
    historicLineage:
      "Echoes Nordic kåsa/burl ladles, Welsh llwy, and Korean sujeo serving traditions featuring deep throats and reinforced handle transitions.",
    engineeringNote:
      "Long lever arm amplifies neck moment M = F·d; thickening the neck exponentially raises section modulus (Z ∝ t²) with minimal bowl mass penalty.",
    preferredPattern: "contour_iso",
    favorsHoles: false,
  },
  carving_display: {
    id: "carving_display",
    label: "Sculptural / Ceremonial",
    shortLabel: "Carving",
    typicalLoadN: 15,
    targetSafetyFactor: 2.2,
    recommendedThicknessMm: [8, 14],
    recommendedNeckMm: [12, 17],
    commonUse: "Light dry-food service, ritual display, tea ceremony scoops, and artisanal craft studies.",
    historicLineage:
      "Informed by Welsh lovespoons, Japanese kibori woodwork, and African ceremonial carving featuring openwork cutouts and rhythmic flute relief.",
    engineeringNote:
      "Lower mechanical demand enables expressive neutral-axis filigree holes and organic differential-growth carving without risking fiber rupture.",
    preferredPattern: "differential_growth",
    favorsHoles: true,
  },
};

export interface StructuralOptimizerConfig {
  useCase: SpoonUseCaseId;
  strategy: OptimizationStrategy;
  weightPriorityPct: number; // 0 = pure stiffness/SF, 100 = pure lightweight efficiency
  maxWeightGrams: number; // 20..260
  maxThicknessMm: number; // 8..28
  allowPerforations: boolean;
  allowPatternRelief: boolean;
}

export const DEFAULT_OPTIMIZER_CONFIG: StructuralOptimizerConfig = {
  useCase: "stirring_saute",
  strategy: "balanced",
  weightPriorityPct: 50,
  maxWeightGrams: 110,
  maxThicknessMm: 20,
  allowPerforations: true,
  allowPatternRelief: true,
};

export interface StructuralMetricsSnapshot {
  massGrams: number;
  volumeCm3: number;
  handleThicknessMm: number;
  neckWidthMm: number;
  wallThicknessMm: number;
  peakStressMpa: number;
  minSafetyFactor: number;
  maxDeflectionMm: number;
  neckInertiaMm4: number;
  stiffnessToWeight: number; // neck Ixx / mass
  ashbyStiffnessIndex: number; // sqrt(E_GPa) / density_g_cm3
  ashbyStrengthIndex: number; // MOR^(2/3) / density_g_cm3
  holeCount: number;
  patternLabel: string;
}

export interface ParetoTradeoffPoint {
  thicknessMm: number;
  neckWidthMm: number;
  massGrams: number;
  peakStressMpa: number;
  minSafetyFactor: number;
  maxDeflectionMm: number;
  stiffnessToWeight: number;
  isCurrent?: boolean;
  isOptimal?: boolean;
}

export interface StructuralOptimizationResult {
  useCaseProfile: SpoonUseCaseProfile;
  wood: WoodStructuralRecord;
  config: StructuralOptimizerConfig;
  before: StructuralMetricsSnapshot;
  after: StructuralMetricsSnapshot;
  optimizedParams: Partial<DesignParameters>;
  optimizedSim: StressSimulationResult;
  delta: {
    massPct: number;
    stressPct: number;
    deflectionPct: number;
    safetyPct: number;
    stiffnessPerGramPct: number;
  };
  paretoPoints: ParetoTradeoffPoint[];
  insights: string[];
  holeStrategySummary: string;
  patternStrategySummary: string;
  materialEngineeringNote: string;
}

function estimateMassFromParams(
  params: DesignParameters,
  densityGcm3: number,
  holeAreaMm2: number
): { massGrams: number; volumeCm3: number } {
  const L = Math.max(80, params.overallLength || 220);
  const bW = Math.max(20, params.bowlWidth || 46);
  const bL = Math.max(25, params.bowlLength || 68);
  const bD = Math.max(4, params.bowlDepth || 14);
  const hL = Math.max(40, params.handleLength || L - bL);
  const hW = Math.max(10, params.handleWidth || 20);
  const hT = Math.max(4, params.handleThickness || 12);
  const nW = Math.max(8, params.neckWidth || 14);
  const wallT = Math.max(2.2, params.wallThickness || 4.5);

  // Bowl shell volume (ellipsoidal shell + slight rim bevel mass)
  const bowlShellMm3 = Math.PI * (bL * 0.5) * (bW * 0.5) * wallT * 1.12 + bD * wallT * bW * 0.16;
  // Handle tapered elliptical volume
  const avgHandleW = hW * 0.62 + nW * 0.38;
  const handleMm3 = hL * avgHandleW * hT * 0.68;
  // Subtract neutral-axis perforation volume
  const holeMm3 = Math.max(0, holeAreaMm2 * Math.min(hT, wallT * 1.55));
  const netCm3 = Math.max(4, (bowlShellMm3 + handleMm3 - holeMm3) / 1000);
  return {
    volumeCm3: Number(netCm3.toFixed(1)),
    massGrams: Number((netCm3 * densityGcm3).toFixed(1)),
  };
}

function buildOptimizedPerforations(
  params: DesignParameters,
  useCase: SpoonUseCaseProfile,
  allow: boolean
): { holes: HolePerforationItem[]; holeAreaMm2: number; summary: string } {
  if (!allow) {
    return {
      holes: params.customPerforations || [],
      holeAreaMm2: 0,
      summary: "Perforations disabled by user — solid continuous wood fiber flow retained.",
    };
  }

  const L = Math.max(100, params.overallLength || 220);
  const bL = Math.max(30, params.bowlLength || 68);
  const hW = Math.max(12, params.handleWidth || 22);
  const tailX = Math.round(L - Math.max(18, L * 0.085));
  const midHandleX = Math.round(bL + (L - bL) * 0.56);

  if (useCase.id === "risotto_slotted") {
    const slotW = Math.max(5.5, Math.min(10, (params.bowlWidth || 46) * 0.16));
    const slotH = Math.max(14, Math.min(28, bL * 0.34));
    const holes: HolePerforationItem[] = [
      {
        id: "opt_risotto_slot_center",
        name: "Neutral-Axis Relief Slot",
        shapeType: "slot",
        center: { x: Math.round(bL * 0.48), y: 0 },
        radius: slotW * 0.5,
        width: slotH,
        height: slotW,
        sides: 4,
        rotationDeg: 0,
        filletRadius: slotW * 0.48,
        pattern: "single",
        patternCount: 1,
        patternSpacing: 0,
        enabled: true,
      },
      {
        id: "opt_tail_lanyard",
        name: "Balanced Hanging Eye",
        shapeType: "circle",
        center: { x: tailX, y: 0 },
        radius: Math.max(4, Math.min(6.5, hW * 0.22)),
        width: 10,
        height: 10,
        sides: 16,
        rotationDeg: 0,
        filletRadius: 0,
        pattern: "single",
        patternCount: 1,
        patternSpacing: 0,
        enabled: true,
      },
    ];
    const area = slotW * slotH * 0.88 + Math.PI * Math.pow(holes[1].radius, 2);
    return {
      holes,
      holeAreaMm2: area,
      summary:
        "Added a filleted central bowl relief slot aligned with the neutral axis plus a low-stress tail eye to trim weight & drag without weakening tension rims.",
    };
  }

  if (useCase.id === "carving_display") {
    const r = Math.max(3.6, Math.min(5.8, hW * 0.2));
    const holes: HolePerforationItem[] = [
      {
        id: "opt_openwork_trilogy",
        name: "Neutral-Axis Openwork Triad",
        shapeType: "slot",
        center: { x: midHandleX, y: 0 },
        radius: r,
        width: r * 2.5,
        height: r * 1.4,
        sides: 4,
        rotationDeg: 0,
        filletRadius: r * 0.6,
        pattern: "linear_x",
        patternCount: 2,
        patternSpacing: Math.max(18, r * 4.4),
        enabled: true,
      },
      {
        id: "opt_tail_eye",
        name: "Ceremonial Lanyard Eye",
        shapeType: "circle",
        center: { x: tailX, y: 0 },
        radius: Math.max(4, Math.min(6, hW * 0.22)),
        width: 10,
        height: 10,
        sides: 16,
        rotationDeg: 0,
        filletRadius: 0,
        pattern: "single",
        patternCount: 1,
        patternSpacing: 0,
        enabled: true,
      },
    ];
    const area = 2 * Math.PI * (r * 1.25) * (r * 0.7) + Math.PI * Math.pow(holes[1].radius, 2);
    return {
      holes,
      holeAreaMm2: area,
      summary:
        "Placed two low-stress elliptical neutral-axis cutouts in the grip core plus a butt-end eye to maximize sculptural lightness.",
    };
  }

  // Heavy structural spoons (stirring, serving, dining): only keep low-stress butt-end hanging eye
  const eyeR = Math.max(3.5, Math.min(5.5, hW * 0.19));
  const holes: HolePerforationItem[] = [
    {
      id: "opt_low_stress_eye",
      name: "Low-Stress Tail Eye",
      shapeType: "circle",
      center: { x: tailX, y: 0 },
      radius: eyeR,
      width: eyeR * 2,
      height: eyeR * 2,
      sides: 16,
      rotationDeg: 0,
      filletRadius: 0,
      pattern: "single",
      patternCount: 1,
      patternSpacing: 0,
      enabled: true,
    },
  ];
  return {
    holes,
    holeAreaMm2: Math.PI * eyeR * eyeR,
    summary:
      "Neck and mid-handle kept 100% solid to avoid Peterson stress-concentration spikes (Kt > 2.4). Placed a single hanging eye solely in the zero-moment handle tail.",
  };
}

function buildOptimizedPattern(
  params: DesignParameters,
  useCase: SpoonUseCaseProfile,
  allow: boolean
): { pattern: SurfacePatternConfig; summary: string } {
  const base = params.surfacePattern || getDefaultSurfacePattern(42);
  if (!allow) {
    return {
      pattern: base,
      summary: "Surface relief pattern left unchanged per user preference.",
    };
  }

  if (useCase.preferredPattern === "parallel") {
    return {
      pattern: {
        ...base,
        enabled: true,
        mode: "parallel",
        zone: "handle",
        parallelAngleDeg: 0, // Aligned strictly along longitudinal bending fibers
        parallelSpacingMm: 3.4,
        parallelWaveAmpMm: 0.45,
        carveDepthMm: Math.min(1.0, Math.max(0.45, base.carveDepthMm || 0.7)),
        edgeInsetMm: Math.max(3.2, base.edgeInsetMm || 3.2),
        visualStyle: "engraved_ribbon",
      },
      summary:
        "Shallow 0° grain-aligned parallel fluting on the grip improves slip-free torque without cutting across load-bearing fibers.",
    };
  }

  if (useCase.preferredPattern === "contour_iso") {
    return {
      pattern: {
        ...base,
        enabled: true,
        mode: "contour_iso",
        zone: "handle",
        isoRingCount: 8,
        carveDepthMm: 0.65,
        edgeInsetMm: 3.5,
        visualStyle: "engraved_ribbon",
      },
      summary:
        "Concentric shallow iso-contour grip rings add tactile purchase along the serving handle while preserving full outer bending thickness.",
    };
  }

  return {
    pattern: {
      ...base,
      enabled: true,
      mode: "differential_growth",
      zone: useCase.id === "risotto_slotted" ? "handle" : "full",
      growthDensity: 0.95,
      growthIterations: 22,
      carveDepthMm: 0.7,
      edgeInsetMm: 3.2,
      visualStyle: "engraved_ribbon",
    },
    summary:
      "Shallow organic relief channels distribute micro-stress evenly along curved surfaces while adding tactile grip and visual craft.",
  };
}

function getMinSafetyFactor(sim: StressSimulationResult): number {
  let minSf = 99;
  for (const st of sim.stations) {
    if (st.safetyFactor > 0 && st.safetyFactor < minSf) minSf = st.safetyFactor;
  }
  return Number((minSf === 99 ? 0 : minSf).toFixed(2));
}

function getNeckInertia(sim: StressSimulationResult): number {
  let best = sim.stations[0];
  let maxM = -1;
  for (const st of sim.stations) {
    if (st.momentNmm > maxM) {
      maxM = st.momentNmm;
      best = st;
    }
  }
  return Math.round(best?.inertiaIxxMm4 || 0);
}

/**
 * Computes a full deterministic Thickness-vs-Weight + Holes/Pattern Structural Optimization
 * tied directly to live Euler-Bernoulli bending stress, Hankinson grain angle, material dataset,
 * common use, and documented historical spoon craft typologies.
 */
export function computeStructuralOptimization(
  design: DesignState,
  stressConfig: StressSimulationConfig,
  optConfig: StructuralOptimizerConfig
): StructuralOptimizationResult {
  const useCaseProfile = SPOON_USE_CASES[optConfig.useCase];
  const wood = getWoodStructuralRecord(design.displaySettings.renderStyle || "wood_walnut");
  const densityGcm3 = Math.max(0.35, wood.densityKgM3 / 1000);
  const ashbyStiffnessIndex = Number(
    (Math.sqrt(wood.moeLongGpa) / densityGcm3).toFixed(2)
  );
  const ashbyStrengthIndex = Number(
    (Math.pow(wood.morMpa, 2 / 3) / densityGcm3).toFixed(2)
  );

  // Baseline evaluation using current geometry
  const baseSim = computeStressSimulation(design, stressConfig);
  const rawStyle = design.displaySettings.renderStyle;
  const activeWoodId = rawStyle && rawStyle !== "technical" ? rawStyle : "wood_walnut";
  const baseFab = computeSpoonFabricationMetrics(
    null,
    design.parameters,
    activeWoodId,
    null
  );
  const baseMass = Math.max(5, baseFab.massGrams);
  const baseNeckI = getNeckInertia(baseSim);
  const baseMinSf = getMinSafetyFactor(baseSim);

  const before: StructuralMetricsSnapshot = {
    massGrams: Number(baseMass.toFixed(1)),
    volumeCm3: baseFab.volumeCm3,
    handleThicknessMm: Number((design.parameters.handleThickness || 12).toFixed(1)),
    neckWidthMm: Number((design.parameters.neckWidth || 14).toFixed(1)),
    wallThicknessMm: Number((design.parameters.wallThickness || 4.5).toFixed(1)),
    peakStressMpa: baseSim.peakVonMisesMpa,
    minSafetyFactor: baseMinSf,
    maxDeflectionMm: baseSim.maxDeflectionMm,
    neckInertiaMm4: baseNeckI,
    stiffnessToWeight: Number((baseNeckI / Math.max(1, baseMass)).toFixed(1)),
    ashbyStiffnessIndex,
    ashbyStrengthIndex,
    holeCount: (design.parameters.customPerforations || []).filter((h) => h.enabled).length,
    patternLabel: design.parameters.surfacePattern?.enabled
      ? design.parameters.surfacePattern.mode.replace("_", " ")
      : "none",
  };

  // Build proposed holes & surface pattern strategy
  const holePlan = buildOptimizedPerforations(
    design.parameters,
    useCaseProfile,
    optConfig.allowPerforations
  );
  const patternPlan = buildOptimizedPattern(
    design.parameters,
    useCaseProfile,
    optConfig.allowPatternRelief
  );

  // Weight priority & strategy biases
  const wBias =
    optConfig.strategy === "min_weight"
      ? 0.85
      : optConfig.strategy === "max_stiffness"
      ? 0.15
      : optConfig.strategy === "heritage_craft"
      ? 0.55
      : optConfig.weightPriorityPct / 100;

  const targetSf = Math.max(
    useCaseProfile.targetSafetyFactor * 0.85,
    stressConfig.targetSafetyFactor
  );
  const maxThick = Math.max(8, Math.min(28, optConfig.maxThicknessMm));
  const minThick = Math.max(5.5, useCaseProfile.recommendedThicknessMm[0] - 1.5);

  const curThick = design.parameters.handleThickness || 12;
  const curNeck = design.parameters.neckWidth || 14;
  const curWall = design.parameters.wallThickness || 4.5;

  const thickSamples = [
    minThick,
    minThick + (maxThick - minThick) * 0.16,
    minThick + (maxThick - minThick) * 0.32,
    minThick + (maxThick - minThick) * 0.48,
    minThick + (maxThick - minThick) * 0.64,
    minThick + (maxThick - minThick) * 0.8,
    maxThick,
    Math.min(maxThick, Math.max(minThick, curThick)),
  ];
  const uniqueThicks = Array.from(
    new Set(thickSamples.map((v) => Number(Math.max(5, Math.min(28, v)).toFixed(1))))
  ).sort((a, b) => a - b);

  // Deterministic grid search over thickness & neck width
  let bestScore = -Infinity;
  let bestCandidate: {
    params: DesignParameters;
    sim: StressSimulationResult;
    massGrams: number;
    volumeCm3: number;
    neckI: number;
    minSf: number;
  } | null = null;

  const paretoPoints: ParetoTradeoffPoint[] = [];

  for (const t of uniqueThicks) {
    const neckCandidates = [
      Math.max(10, Math.min(26, Number((useCaseProfile.recommendedNeckMm[0] + (t - minThick) * 0.25).toFixed(1)))),
      Math.max(10, Math.min(28, Number((Math.max(curNeck, useCaseProfile.recommendedNeckMm[0]) + 1.5).toFixed(1)))),
      Math.max(10, Math.min(28, Number((useCaseProfile.recommendedNeckMm[1]).toFixed(1)))),
    ];

    let bestForT: ParetoTradeoffPoint | null = null;

    for (const nW of neckCandidates) {
      const wallT = Number(
        Math.max(2.6, Math.min(7.5, curWall * 0.35 + (t * 0.26) + (useCaseProfile.id === "serving_ladle" ? 0.5 : 0))).toFixed(1)
      );

      const candParams: DesignParameters = {
        ...design.parameters,
        handleThickness: t,
        neckWidth: nW,
        wallThickness: wallT,
        hasSlots: useCaseProfile.id === "risotto_slotted" && optConfig.allowPerforations,
        slotCount: useCaseProfile.id === "risotto_slotted" && optConfig.allowPerforations ? 3 : 0,
        customPerforations: holePlan.holes,
        surfacePattern: patternPlan.pattern,
      };

      const candDesign: DesignState = {
        ...design,
        parameters: candParams,
      };
      const sim = computeStressSimulation(candDesign, stressConfig);
      const est = estimateMassFromParams(candParams, densityGcm3, holePlan.holeAreaMm2);
      const minSf = getMinSafetyFactor(sim);
      const neckI = getNeckInertia(sim);
      const stiffPerG = neckI / Math.max(1, est.massGrams);

      // Multi-objective structural fitness score
      const meetsSf = minSf >= targetSf;
      const meetsMass = est.massGrams <= optConfig.maxWeightGrams;
      const sfScore = Math.min(2.2, minSf / Math.max(0.5, targetSf)) * (1.25 - wBias * 0.55);
      const massScore =
        Math.max(-1.0, (optConfig.maxWeightGrams - est.massGrams) / Math.max(25, optConfig.maxWeightGrams)) *
        (0.55 + wBias * 1.15);
      const effScore = (stiffPerG / Math.max(1, before.stiffnessToWeight)) * 0.55;
      const deflPenalty = Math.min(1.5, sim.maxDeflectionMm / 12) * (0.65 - wBias * 0.25);
      const sfPenalty = meetsSf ? 0 : (targetSf - minSf) * 2.2;
      const massPenalty = meetsMass ? 0 : ((est.massGrams - optConfig.maxWeightGrams) / 25) * 1.1;

      const score = sfScore + massScore + effScore - deflPenalty - sfPenalty - massPenalty;

      if (!bestForT || minSf > bestForT.minSafetyFactor) {
        bestForT = {
          thicknessMm: t,
          neckWidthMm: nW,
          massGrams: est.massGrams,
          peakStressMpa: sim.peakVonMisesMpa,
          minSafetyFactor: minSf,
          maxDeflectionMm: sim.maxDeflectionMm,
          stiffnessToWeight: Number(stiffPerG.toFixed(1)),
        };
      }

      if (score > bestScore) {
        bestScore = score;
        bestCandidate = {
          params: candParams,
          sim,
          massGrams: est.massGrams,
          volumeCm3: est.volumeCm3,
          neckI,
          minSf,
        };
      }
    }

    if (bestForT) {
      bestForT.isCurrent = Math.abs(bestForT.thicknessMm - curThick) < 0.8;
      paretoPoints.push(bestForT);
    }
  }

  const chosen = bestCandidate!;
  // Tag nearest Pareto point as optimal
  let bestDist = Infinity;
  let optIdx = 0;
  paretoPoints.forEach((p, idx) => {
    const d = Math.abs(p.thicknessMm - (chosen.params.handleThickness || 12));
    if (d < bestDist) {
      bestDist = d;
      optIdx = idx;
    }
  });
  if (paretoPoints[optIdx]) paretoPoints[optIdx].isOptimal = true;

  const after: StructuralMetricsSnapshot = {
    massGrams: chosen.massGrams,
    volumeCm3: chosen.volumeCm3,
    handleThicknessMm: chosen.params.handleThickness || 12,
    neckWidthMm: chosen.params.neckWidth || 14,
    wallThicknessMm: chosen.params.wallThickness || 4.5,
    peakStressMpa: chosen.sim.peakVonMisesMpa,
    minSafetyFactor: chosen.minSf,
    maxDeflectionMm: chosen.sim.maxDeflectionMm,
    neckInertiaMm4: chosen.neckI,
    stiffnessToWeight: Number((chosen.neckI / Math.max(1, chosen.massGrams)).toFixed(1)),
    ashbyStiffnessIndex,
    ashbyStrengthIndex,
    holeCount: holePlan.holes.filter((h) => h.enabled).length,
    patternLabel: patternPlan.pattern.enabled
      ? patternPlan.pattern.mode.replace("_", " ")
      : "none",
  };

  const pct = (a: number, b: number) => (b > 0.01 ? Number((((a - b) / b) * 100).toFixed(1)) : 0);

  const delta = {
    massPct: pct(after.massGrams, before.massGrams),
    stressPct: pct(after.peakStressMpa, before.peakStressMpa),
    deflectionPct: pct(after.maxDeflectionMm, before.maxDeflectionMm),
    safetyPct: pct(after.minSafetyFactor, before.minSafetyFactor),
    stiffnessPerGramPct: pct(after.stiffnessToWeight, before.stiffnessToWeight),
  };

  const insights: string[] = [];
  if (Math.abs(after.handleThicknessMm - before.handleThicknessMm) >= 0.4) {
    insights.push(
      `Shift handle thickness ${before.handleThicknessMm} → ${after.handleThicknessMm} mm to exploit cubic bending rigidity (Ixx ∝ t³).`
    );
  }
  if (Math.abs(after.neckWidthMm - before.neckWidthMm) >= 0.5) {
    insights.push(
      `Tune neck width ${before.neckWidthMm} → ${after.neckWidthMm} mm to distribute peak shear and cantilever moment smoothly.`
    );
  }
  if (after.minSafetyFactor >= targetSf) {
    insights.push(
      `Meets ${targetSf.toFixed(1)}× safety factor target (${after.minSafetyFactor.toFixed(2)}×) in ${wood.shortName} under ${stressConfig.loadN} N load.`
    );
  } else {
    insights.push(
      `SF ${after.minSafetyFactor.toFixed(2)}× stays below ${targetSf.toFixed(1)}× target — raise thickness cap or switch to a denser hardwood (Ash, Maple, Olivewood).`
    );
  }
  if (Math.abs(stressConfig.grainAngleDeg) > 10) {
    insights.push(
      `Straighten grain runout from ${stressConfig.grainAngleDeg}° toward 0° to recover ${(100 - chosen.sim.grainStrength.retentionPct).toFixed(0)}% lost bending MOR.`
    );
  }

  const materialEngineeringNote = `${wood.name} (${wood.botanicalName}): Ashby specific stiffness √E/ρ = ${ashbyStiffnessIndex}, specific strength MOR^(2/3)/ρ = ${ashbyStrengthIndex}. ${wood.foodSafetyNote} Recommended sanding sequence: ${wood.recommendedFinishGrit}.`;

  return {
    useCaseProfile,
    wood,
    config: optConfig,
    before,
    after,
    optimizedParams: {
      handleThickness: chosen.params.handleThickness,
      neckWidth: chosen.params.neckWidth,
      wallThickness: chosen.params.wallThickness,
      hasSlots: chosen.params.hasSlots,
      slotCount: chosen.params.slotCount,
      customPerforations: chosen.params.customPerforations,
      surfacePattern: chosen.params.surfacePattern,
    },
    optimizedSim: chosen.sim,
    delta,
    paretoPoints,
    insights,
    holeStrategySummary: holePlan.summary,
    patternStrategySummary: patternPlan.summary,
    materialEngineeringNote,
  };
}
