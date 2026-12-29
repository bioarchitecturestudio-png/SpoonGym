import { CncCalculatorInput } from "./cncMachiningCalculator";
import { getWoodStructuralRecord } from "../materials/woodStructuralDataset";
import { WOOD_SPECIES } from "../materials/woodSpecies";
import { WoodFinish } from "../types/design";

export type ChipLoadStatus = "optimal" | "burn_risk" | "overload" | "chatter";

export interface WoodFeedSafetyReport {
  woodName: string;
  jankaLbf: number;
  hardnessTier: "Soft" | "Medium" | "Hard" | "Dense";
  chipLoadMm: number;
  minIdealMm: number;
  maxIdealMm: number;
  targetChipLoadMm: number;
  surfaceSpeedMMin: number;
  status: ChipLoadStatus;
  badgeLabel: string;
  advice: string;
  recommendedFeedMmMin: number;
  recommendedRpm: number;
  clampHitCount: number;
  clampStatus: "clear" | "warn" | "collision";
  overallReady: boolean;
}

/**
 * Computes real-time CNC wood chip load, surface cutting speed, and species-aware
 * feed/RPM safety guidance with one-click Auto-Tune targets.
 */
export function computeWoodFeedSafety(
  cncInput: CncCalculatorInput,
  clampHitCount: number,
  collisionErrorCount: number
): WoodFeedSafetyReport {
  const toolDia = Math.max(0.8, cncInput.toolDiameterMm || 3.175);
  const flutes = Math.max(1, Math.round(cncInput.flutes || 2));
  const rpm = Math.max(1000, cncInput.rpm || 16000);
  const feed = Math.max(50, cncInput.feedMmMin || 1200);

  // Resolve Janka hardness from structural dataset or WOOD_SPECIES fallback
  const structural = getWoodStructuralRecord(cncInput.woodId);
  const speciesKey = (cncInput.woodId as WoodFinish) in WOOD_SPECIES
    ? (cncInput.woodId as WoodFinish)
    : "wood_walnut";
  const species = WOOD_SPECIES[speciesKey];
  const woodName = structural?.name || species.shortName;
  const jankaLbf = species.jankaHardnessLbf || 1000;

  let hardnessTier: "Soft" | "Medium" | "Hard" | "Dense" = "Medium";
  let hardnessFactor = 1.0;
  if (jankaLbf < 750) {
    hardnessTier = "Soft";
    hardnessFactor = 1.24;
  } else if (jankaLbf < 1150) {
    hardnessTier = "Medium";
    hardnessFactor = 1.0;
  } else if (jankaLbf < 1650) {
    hardnessTier = "Hard";
    hardnessFactor = 0.84;
  } else {
    hardnessTier = "Dense";
    hardnessFactor = 0.68;
  }

  // Empirical wood router target chip load scales linearly with bit diameter (capped gently for micro-bits)
  // For a 3.175mm (1/8") end mill in medium hardwood -> ~0.045 mm/tooth (0.0018")
  const baseTarget = Math.min(0.18, Math.max(0.018, toolDia * 0.0145));
  const targetChipLoadMm = Number((baseTarget * hardnessFactor).toFixed(4));
  const minIdealMm = Number((targetChipLoadMm * 0.62).toFixed(4));
  const maxIdealMm = Number((targetChipLoadMm * 1.42).toFixed(4));

  const chipLoadMm = Number((feed / (rpm * flutes)).toFixed(4));
  const surfaceSpeedMMin = Number(((Math.PI * toolDia * rpm) / 1000).toFixed(1));

  // Ideal RPM tuned to keep surface speed calm (avoids scorching dense hardwoods)
  const idealRpmRaw =
    hardnessTier === "Dense"
      ? 14000
      : hardnessTier === "Hard"
      ? 16000
      : hardnessTier === "Medium"
      ? 17500
      : 19000;
  const recommendedRpm = Math.round(Math.max(8000, Math.min(24000, idealRpmRaw)) / 500) * 500;
  const recommendedFeedMmMin = Math.round((targetChipLoadMm * recommendedRpm * flutes) / 25) * 25;

  let status: ChipLoadStatus = "optimal";
  let badgeLabel = "OPTIMAL";
  let advice = `Clean chip evacuation for ${woodName} (${hardnessTier}).`;

  if (chipLoadMm < minIdealMm * 0.72) {
    status = "burn_risk";
    badgeLabel = "BURN RISK";
    advice = `Chip load too light (${chipLoadMm.toFixed(3)} mm/t) — raises bit friction & scorch risk on ${woodName}. Increase feed or drop RPM.`;
  } else if (chipLoadMm > maxIdealMm * 1.25) {
    status = "overload";
    badgeLabel = "OVERLOAD";
    advice = `Chip load high (${chipLoadMm.toFixed(3)} mm/t) — risk of tear-out or snapped Ø${toolDia.toFixed(2)}mm bit. Lower feed or raise RPM.`;
  } else if (chipLoadMm > maxIdealMm || chipLoadMm < minIdealMm) {
    status = "chatter";
    badgeLabel = chipLoadMm > maxIdealMm ? "HEAVY" : "LIGHT";
    advice =
      chipLoadMm > maxIdealMm
        ? `Slightly aggressive for ${woodName} (${hardnessTier}). Auto-tune smooths finish & spindle load.`
        : `Slightly fine for ${woodName} (${hardnessTier}). Raising feed reduces rubbing heat.`;
  }

  const clampStatus: "clear" | "warn" | "collision" =
    clampHitCount > 0 ? "collision" : collisionErrorCount > 0 ? "warn" : "clear";

  return {
    woodName,
    jankaLbf,
    hardnessTier,
    chipLoadMm,
    minIdealMm,
    maxIdealMm,
    targetChipLoadMm,
    surfaceSpeedMMin,
    status,
    badgeLabel,
    advice,
    recommendedFeedMmMin,
    recommendedRpm,
    clampHitCount,
    clampStatus,
    overallReady: clampStatus === "clear" && status === "optimal",
  };
}
