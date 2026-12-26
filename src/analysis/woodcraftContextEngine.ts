import { DesignParameters, CncProfilingTabsConfig, RemeshConfig } from "../types/design";
import { CncCalculationResult, CncCalculatorInput } from "./cncMachiningCalculator";
import { SpoonFabricationMetrics } from "./spoonFabricationMetrics";
import {
  getWoodStructuralRecord,
  StructuralWoodId,
  WOOD_STRUCTURAL_LIST,
  WoodStructuralRecord,
} from "../materials/woodStructuralDataset";
import { evaluateHankinsonStrength, HankinsonGrainStrength } from "../geometry/grainFlow3D";

export interface WorkshopEnvironmentConfig {
  relativeHumidityPct: number; // 25..80% RH
  temperatureC: number; // 10..35 °C
  seasonLabel: string;
}

export const DEFAULT_WORKSHOP_ENV: WorkshopEnvironmentConfig = {
  relativeHumidityPct: 48,
  temperatureC: 21,
  seasonLabel: "Balanced Shop",
};

export interface SmartContextAlert {
  id: string;
  severity: "optimal" | "tune" | "caution";
  title: string;
  detail: string;
  actionLabel?: string;
  actionKey?: "align_grain" | "auto_tune_cnc" | "enable_tabs" | "add_fillet" | "reset_climate";
}

export interface WoodcraftSpeciesComparison {
  id: StructuralWoodId;
  shortName: string;
  swatchHex: string;
  jankaLbf: number;
  jankaPct: number;
  morMpa: number;
  machinability: number;
  active: boolean;
}

export interface WoodcraftContextInsights {
  wood: WoodStructuralRecord;
  hankinson: HankinsonGrainStrength;
  // Climate & Seasoning (USDA Hailwood-Horrobin approximation)
  emcPct: number;
  emcDeltaFromKilnPct: number;
  seasonalMoveWidthMm: number;
  seasonalMoveThickMm: number;
  trRatio: number; // Tangential / Radial shrinkage ratio (cupping predictor)
  warpRisk: "low" | "moderate" | "elevated";
  warpRiskLabel: string;
  acclimationDays: number;
  climateNote: string;
  // Ergonomics & Craft Archetype
  archetypeName: string;
  archetypeDesc: string;
  bowlHandleRatio: number;
  balanceOffsetMm: number; // distance from neck throat toward bowl (-) or handle (+)
  balancePctFromTip: number; // 0 (bowl tip) .. 100 (handle end)
  balanceLabel: string;
  scoopEfficiencyMlPerG: number;
  // Material Utilization & Machining Context
  billetYieldPct: number;
  chipRemovalCm3: number;
  spindleLoadPct: number;
  finishSequence: string[];
  oilRecommendation: string;
  // Prioritized Smart Insights
  alerts: SmartContextAlert[];
  overallCraftScore: number; // 0..100
  speciesComparison: WoodcraftSpeciesComparison[];
}

/**
 * USDA Forest Products Lab Wood Handbook Hailwood-Horrobin single-hydrate equation
 * for Equilibrium Moisture Content (EMC %) given temperature (°C) and RH (%).
 */
export function computeWoodEmcPct(tempC: number, rhPct: number): number {
  const T = tempC * 1.8 + 32; // convert to °F for standard FPL coefficients
  const h = Math.max(0.05, Math.min(0.95, rhPct / 100));

  const W = 330 + 0.452 * T + 0.00415 * T * T;
  const k = 0.791 + 0.000463 * T - 0.000000844 * T * T;
  const k1 = 6.34 + 0.000775 * T - 0.0000935 * T * T;
  const k2 = 1.09 + 0.0284 * T - 0.0000904 * T * T;

  const kh = k * h;
  const term1 = kh / Math.max(1e-5, 1 - kh);
  const denom2 = 1 + k1 * kh + k1 * k2 * kh * kh;
  const term2 = (k1 * kh + 2 * k1 * k2 * kh * kh) / Math.max(1e-5, denom2);
  const M = (1800 / W) * (term1 + term2);
  return Number(Math.max(3, Math.min(24, M)).toFixed(1));
}

function classifySpoonArchetype(params: DesignParameters, capacityMl: number): {
  name: string;
  desc: string;
} {
  const L = params.overallLength || 220;
  const bW = params.bowlWidth || 46;
  const bD = params.bowlDepth || 14;
  const depthRatio = bD / Math.max(10, bW);

  if (depthRatio >= 0.42 && capacityMl >= 26) {
    return {
      name: "Deep Ladle",
      desc: "High-volume cavity suited for broths, stocks, and table pouring.",
    };
  }
  if (L >= 295) {
    return {
      name: "Cooking Paddle",
      desc: "Long leverage reach keeps hands clear of stovetop heat and heavy reduction.",
    };
  }
  if (L <= 175 && capacityMl <= 12) {
    return {
      name: "Tasting / Spice Spoon",
      desc: "Compact nimble balance ideal for dry goods, salt cellars, and plating.",
    };
  }
  if (bW >= 58) {
    return {
      name: "Serving Spoon",
      desc: "Broad scoop face supports grains, roasted dishes, and communal service.",
    };
  }
  return {
    name: "Everyday Eating / Utility",
    desc: "Classic ergonomic taper balancing mouth clearance with neck stiffness.",
  };
}

function deriveSeasonLabel(rhPct: number): string {
  if (rhPct < 36) return "Dry Winter / Kiln";
  if (rhPct < 56) return "Balanced Shop";
  if (rhPct < 68) return "Humid Summer";
  return "Coastal / Damp";
}

function buildFinishSequence(wood: WoodStructuralRecord): string[] {
  if (wood.densityKgM3 >= 900) {
    return ["180 grit blend", "320 grit refine", "600 grit burnish", "Carnauba / wax buff"];
  }
  if (wood.densityKgM3 >= 740) {
    return ["150 grit carve clean", "240 grit smooth", "400 grit raise & knock", "Oil + beeswax"];
  }
  return ["150 grit blend", "220 grit damp raise", "320–400 grit satin", "Polymerizing food oil"];
}

export function computeWoodcraftContextInsights(input: {
  params: DesignParameters;
  cncInput: CncCalculatorInput;
  cncResult: CncCalculationResult;
  fabMetrics: SpoonFabricationMetrics;
  grainAngleDeg: number;
  workshopEnv: WorkshopEnvironmentConfig;
  remesh?: RemeshConfig;
  cncTabs?: CncProfilingTabsConfig;
}): WoodcraftContextInsights {
  const { params, cncInput, cncResult, fabMetrics, grainAngleDeg, workshopEnv, remesh, cncTabs } =
    input;

  const wood = getWoodStructuralRecord(cncInput.woodId);
  const hankinson = evaluateHankinsonStrength(wood, grainAngleDeg);

  // 1. Climate & Dimensional Movement (relative to 12% kiln-dried reference stock)
  const emcPct = computeWoodEmcPct(workshopEnv.temperatureC, workshopEnv.relativeHumidityPct);
  const emcDeltaFromKilnPct = Number((emcPct - 12).toFixed(1));
  // Fiber saturation point ~28% MC; linear shrinkage coeff ≈ fullShrink% / 28
  const tangCoeff = wood.shrinkageTangentialPct / 100 / 28;
  const radCoeff = wood.shrinkageRadialPct / 100 / 28;

  const bowlW = Math.max(12, params.bowlWidth || 46);
  const handleT = Math.max(4, params.handleThickness || 10);
  const seasonalMoveWidthMm = Number(
    (bowlW * tangCoeff * Math.abs(emcDeltaFromKilnPct)).toFixed(2)
  );
  const seasonalMoveThickMm = Number(
    (handleT * radCoeff * Math.abs(emcDeltaFromKilnPct)).toFixed(2)
  );

  const trRatio = Number(
    (wood.shrinkageTangentialPct / Math.max(0.5, wood.shrinkageRadialPct)).toFixed(2)
  );
  const warpRisk: "low" | "moderate" | "elevated" =
    trRatio >= 1.95 || Math.abs(emcDeltaFromKilnPct) >= 4.2
      ? "elevated"
      : trRatio >= 1.65 || Math.abs(emcDeltaFromKilnPct) >= 2.6
      ? "moderate"
      : "low";
  const warpRiskLabel =
    warpRisk === "elevated"
      ? "Elevated Cupping Risk"
      : warpRisk === "moderate"
      ? "Moderate Movement"
      : "Dimensionally Stable";

  const acclimationDays = Math.max(
    1,
    Math.round(Math.abs(emcDeltaFromKilnPct) * (wood.densityKgM3 / 620) * 2.1 + 1)
  );

  const seasonLabel = deriveSeasonLabel(workshopEnv.relativeHumidityPct);
  const climateNote =
    Math.abs(emcDeltaFromKilnPct) < 1.2
      ? `${seasonLabel}: blank matches 12% kiln baseline closely; minimal post-carve springback.`
      : emcDeltaFromKilnPct < 0
      ? `${seasonLabel}: blank will lose ${Math.abs(emcDeltaFromKilnPct).toFixed(1)}% MC; expect ~${seasonalMoveWidthMm} mm narrowing across the bowl.`
      : `${seasonLabel}: blank will gain ${emcDeltaFromKilnPct.toFixed(1)}% MC; expect ~${seasonalMoveWidthMm} mm tangential swelling across the bowl.`;

  // 2. Ergonomics & Balance Centroid
  const L = Math.max(60, params.overallLength || 220);
  const bL = Math.max(20, Math.min(L * 0.6, params.bowlLength || L * 0.3));
  const hL = Math.max(30, L - bL);
  const bowlHandleRatio = Number((bL / hL).toFixed(2));

  // Weighted centroid estimate along length (0 = bowl tip, L = handle butt)
  const bowlMassProxy = bL * bowlW * Math.max(4, (params.bowlDepth || 14) * 0.52);
  const handleMassProxy = hL * Math.max(8, params.handleWidth || 16) * handleT;
  const totalProxy = Math.max(1, bowlMassProxy + handleMassProxy);
  const comX = (bowlMassProxy * (bL * 0.48) + handleMassProxy * (bL + hL * 0.46)) / totalProxy;
  const neckX = bL;
  const balanceOffsetMm = Number((comX - neckX).toFixed(1));
  const balancePctFromTip = Number(Math.max(10, Math.min(90, (comX / L) * 100)).toFixed(1));
  const balanceLabel =
    Math.abs(balanceOffsetMm) <= 18
      ? "Neutral Pivot"
      : balanceOffsetMm < 0
      ? "Bowl-Forward"
      : "Handle-Weighted";

  const scoopEfficiencyMlPerG = Number(
    (fabMetrics.bowlCapacityMl / Math.max(1, fabMetrics.massGrams)).toFixed(2)
  );
  const archetype = classifySpoonArchetype(params, fabMetrics.bowlCapacityMl);

  // 3. Yield & Machining Context
  const billetYieldPct = Number(Math.max(1, 100 - fabMetrics.wastePct).toFixed(0));
  const chipRemovalCm3 = fabMetrics.removedVolumeCm3;
  const spindleLoadPct = Number(
    Math.min(100, Math.max(4, cncResult.spindleLoadPct)).toFixed(0)
  );

  // 4. Prioritized Smart Alerts (actionable, zero noise)
  const alerts: SmartContextAlert[] = [];

  if (hankinson.riskLevel === "high") {
    alerts.push({
      id: "ctx_grain",
      severity: "caution",
      title: `Cross-grain weakens neck to ${Math.round(hankinson.retentionPct)}% MOR`,
      detail: `${grainAngleDeg}° grain runout sharply reduces bending strength in ${wood.shortName}.`,
      actionLabel: "Align 0°",
      actionKey: "align_grain",
    });
  }

  if (cncResult.qualityStatus !== "optimal") {
    alerts.push({
      id: "ctx_chip",
      severity: cncResult.qualityStatus === "overload" ? "caution" : "tune",
      title:
        cncResult.qualityStatus === "rubbing"
          ? "Chip load too light — burn risk"
          : "Chip load high — tear-out risk",
      detail: `Effective ${cncResult.effectiveChiploadMm.toFixed(3)} mm/tooth on ${wood.shortName} (${wood.burnSensitivity} burn sensitivity).`,
      actionLabel: "Auto-Tune CNC",
      actionKey: "auto_tune_cnc",
    });
  }

  if (!cncTabs?.enabled) {
    alerts.push({
      id: "ctx_tabs",
      severity: "tune",
      title: "No holding tabs defined",
      detail: "Add 3D ramped tabs before Sequence B cutout to prevent part release.",
      actionLabel: "Enable Tabs",
      actionKey: "enable_tabs",
    });
  }

  if (warpRisk === "elevated") {
    alerts.push({
      id: "ctx_climate",
      severity: "tune",
      title: `${warpRiskLabel} (T/R ${trRatio})`,
      detail: `Let ${wood.shortName} acclimate ~${acclimationDays} days or rough-carve 2 mm proud before finish pass.`,
      actionLabel: "Reset 48% RH",
      actionKey: "reset_climate",
    });
  }

  const bevelMm = remesh?.edgeBevelMm ?? 0;
  if (bevelMm < 0.3 && (remesh?.edgeProfile ?? "smooth") === "smooth") {
    alerts.push({
      id: "ctx_fillet",
      severity: "tune",
      title: "Sharp lip edge profile",
      detail: "A 1.4 mm rim fillet softens lip feel and curbs climb-cut splintering.",
      actionLabel: "Add 1.4mm Fillet",
      actionKey: "add_fillet",
    });
  }

  if (alerts.length === 0) {
    alerts.push({
      id: "ctx_all_good",
      severity: "optimal",
      title: "Blank, grain & CAM are aligned",
      detail: `${wood.shortName} at ${emcPct}% EMC with straight grain and ${cncResult.finishGrade} surface finish.`,
    });
  }

  // Overall Craft Readiness Score (weighted heuristic)
  let score = 100;
  if (hankinson.riskLevel === "high") score -= 24;
  else if (hankinson.riskLevel === "mild") score -= 8;
  if (cncResult.qualityStatus === "overload") score -= 18;
  else if (cncResult.qualityStatus === "rubbing") score -= 12;
  if (!cncTabs?.enabled) score -= 10;
  if (warpRisk === "elevated") score -= 10;
  else if (warpRisk === "moderate") score -= 4;
  if (bevelMm < 0.3 && (remesh?.edgeProfile ?? "smooth") === "smooth") score -= 4;
  const overallCraftScore = Math.max(25, Math.min(100, Math.round(score)));

  // Species comparison sorted by Janka hardness
  const maxJanka = Math.max(...WOOD_STRUCTURAL_LIST.map((w) => w.jankaLbf));
  const speciesComparison: WoodcraftSpeciesComparison[] = [...WOOD_STRUCTURAL_LIST]
    .sort((a, b) => b.jankaLbf - a.jankaLbf)
    .map((w) => ({
      id: w.id,
      shortName: w.shortName,
      swatchHex: w.swatchHex,
      jankaLbf: w.jankaLbf,
      jankaPct: Math.round((w.jankaLbf / maxJanka) * 100),
      morMpa: w.morMpa,
      machinability: w.machinabilityRating,
      active: w.id === wood.id,
    }));

  return {
    wood,
    hankinson,
    emcPct,
    emcDeltaFromKilnPct,
    seasonalMoveWidthMm,
    seasonalMoveThickMm,
    trRatio,
    warpRisk,
    warpRiskLabel,
    acclimationDays,
    climateNote,
    archetypeName: archetype.name,
    archetypeDesc: archetype.desc,
    bowlHandleRatio,
    balanceOffsetMm,
    balancePctFromTip,
    balanceLabel,
    scoopEfficiencyMlPerG,
    billetYieldPct,
    chipRemovalCm3,
    spindleLoadPct,
    finishSequence: buildFinishSequence(wood),
    oilRecommendation: wood.recommendedFinishGrit,
    alerts: alerts.slice(0, 4),
    overallCraftScore,
    speciesComparison,
  };
}
