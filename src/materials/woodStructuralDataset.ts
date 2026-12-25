/**
 * Anisotropic structural engineering & CNC machinability dataset for utensil hardwoods.
 * Values reflect kiln-dried timber at ~12% moisture content (USDA Forest Products Lab
 * Wood Handbook reference benchmarks, rounded for interactive CAD/CAM calculation).
 */
export type StructuralWoodId =
  | "wood_walnut"
  | "wood_maple"
  | "wood_cherry"
  | "wood_olive"
  | "wood_ash"
  | "wood_oak"
  | "wood_beech"
  | "wood_ebony";

export interface WoodStructuralRecord {
  id: StructuralWoodId;
  name: string;
  shortName: string;
  botanicalName: string;
  swatchHex: string;
  // Physical & Elastic Coefficients
  densityKgM3: number; // ρ @ 12% MC
  jankaLbf: number;
  jankaN: number;
  moeLongGpa: number; // E_L longitudinal Young's modulus
  moeTransGpa: number; // E_T transverse modulus
  shearModulusGpa: number; // G_LR shear modulus
  poissonsRatioLR: number; // ν_LR
  // Strength Limits (MPa)
  morMpa: number; // Bending Modulus of Rupture
  compressiveParallelMpa: number; // σ_c||
  shearParallelMpa: number; // τ||
  tensionPerpMpa: number; // σ_t⊥
  specificStrength: number; // MOR / (ρ / 1000)
  // Dimensional Stability (%)
  shrinkageRadialPct: number;
  shrinkageTangentialPct: number;
  // CNC Machinability & Chipsize Targets (ref 6.35mm / 1/4" cutter)
  machinabilityRating: number; // 0..100
  burnSensitivity: "low" | "med" | "high";
  tearOutRisk: "low" | "med" | "high";
  specificCuttingEnergyWsMm3: number; // u_s for spindle power estimate
  targetChiploadMm: {
    min: number;
    optimal: number;
    max: number;
  };
  recommendedFinishGrit: string;
  foodSafetyNote: string;
}

export const WOOD_STRUCTURAL_DATASET: Record<StructuralWoodId, WoodStructuralRecord> = {
  wood_walnut: {
    id: "wood_walnut",
    name: "American Black Walnut",
    shortName: "Walnut",
    botanicalName: "Juglans nigra",
    swatchHex: "#7a5234",
    densityKgM3: 650,
    jankaLbf: 1010,
    jankaN: 4490,
    moeLongGpa: 11.6,
    moeTransGpa: 0.77,
    shearModulusGpa: 0.85,
    poissonsRatioLR: 0.49,
    morMpa: 101,
    compressiveParallelMpa: 52.3,
    shearParallelMpa: 9.4,
    tensionPerpMpa: 4.8,
    specificStrength: 155,
    shrinkageRadialPct: 5.5,
    shrinkageTangentialPct: 7.8,
    machinabilityRating: 92,
    burnSensitivity: "low",
    tearOutRisk: "low",
    specificCuttingEnergyWsMm3: 0.042,
    targetChiploadMm: { min: 0.055, optimal: 0.11, max: 0.19 },
    recommendedFinishGrit: "320–400 grit + walnut oil",
    foodSafetyNote: "Closed semi-ring porous; seal with cold-pressed walnut oil & beeswax.",
  },
  wood_maple: {
    id: "wood_maple",
    name: "Hard Rock Sugar Maple",
    shortName: "Maple",
    botanicalName: "Acer saccharum",
    swatchHex: "#d4b48c",
    densityKgM3: 710,
    jankaLbf: 1450,
    jankaN: 6450,
    moeLongGpa: 12.6,
    moeTransGpa: 0.92,
    shearModulusGpa: 0.94,
    poissonsRatioLR: 0.42,
    morMpa: 109,
    compressiveParallelMpa: 54.0,
    shearParallelMpa: 16.1,
    tensionPerpMpa: 6.2,
    specificStrength: 154,
    shrinkageRadialPct: 4.8,
    shrinkageTangentialPct: 9.9,
    machinabilityRating: 78,
    burnSensitivity: "high",
    tearOutRisk: "med",
    specificCuttingEnergyWsMm3: 0.055,
    targetChiploadMm: { min: 0.06, optimal: 0.125, max: 0.2 },
    recommendedFinishGrit: "320–600 grit + mineral oil",
    foodSafetyNote: "Commercial food-contact gold standard; high burn sensitivity requires brisk chip evacuation.",
  },
  wood_cherry: {
    id: "wood_cherry",
    name: "Black / Sweet Cherry",
    shortName: "Cherry",
    botanicalName: "Prunus serotina",
    swatchHex: "#9e4f34",
    densityKgM3: 580,
    jankaLbf: 950,
    jankaN: 4230,
    moeLongGpa: 10.3,
    moeTransGpa: 0.72,
    shearModulusGpa: 0.79,
    poissonsRatioLR: 0.39,
    morMpa: 85,
    compressiveParallelMpa: 49.0,
    shearParallelMpa: 11.7,
    tensionPerpMpa: 3.9,
    specificStrength: 147,
    shrinkageRadialPct: 3.7,
    shrinkageTangentialPct: 7.1,
    machinabilityRating: 86,
    burnSensitivity: "high",
    tearOutRisk: "low",
    specificCuttingEnergyWsMm3: 0.039,
    targetChiploadMm: { min: 0.065, optimal: 0.13, max: 0.22 },
    recommendedFinishGrit: "400 grit + flaxseed oil",
    foodSafetyNote: "Silky fine grain; avoid dwelling cutters in bowl corners to prevent scorch marks.",
  },
  wood_olive: {
    id: "wood_olive",
    name: "Mediterranean Olivewood",
    shortName: "Olivewood",
    botanicalName: "Olea europaea",
    swatchHex: "#a68552",
    densityKgM3: 880,
    jankaLbf: 2710,
    jankaN: 12050,
    moeLongGpa: 14.8,
    moeTransGpa: 1.38,
    shearModulusGpa: 1.18,
    poissonsRatioLR: 0.44,
    morMpa: 115,
    compressiveParallelMpa: 64.5,
    shearParallelMpa: 15.6,
    tensionPerpMpa: 5.8,
    specificStrength: 131,
    shrinkageRadialPct: 4.5,
    shrinkageTangentialPct: 8.6,
    machinabilityRating: 66,
    burnSensitivity: "med",
    tearOutRisk: "high",
    specificCuttingEnergyWsMm3: 0.068,
    targetChiploadMm: { min: 0.04, optimal: 0.085, max: 0.14 },
    recommendedFinishGrit: "400–800 grit + olive/beeswax",
    foodSafetyNote: "Interlocking grain; climb-finish or shallow ball-nose stepovers minimize tear-out.",
  },
  wood_ash: {
    id: "wood_ash",
    name: "American White Ash",
    shortName: "White Ash",
    botanicalName: "Fraxinus americana",
    swatchHex: "#c8b99e",
    densityKgM3: 670,
    jankaLbf: 1320,
    jankaN: 5870,
    moeLongGpa: 12.0,
    moeTransGpa: 0.88,
    shearModulusGpa: 0.89,
    poissonsRatioLR: 0.37,
    morMpa: 103,
    compressiveParallelMpa: 51.1,
    shearParallelMpa: 13.2,
    tensionPerpMpa: 6.5,
    specificStrength: 154,
    shrinkageRadialPct: 4.9,
    shrinkageTangentialPct: 7.8,
    machinabilityRating: 84,
    burnSensitivity: "low",
    tearOutRisk: "med",
    specificCuttingEnergyWsMm3: 0.048,
    targetChiploadMm: { min: 0.055, optimal: 0.115, max: 0.19 },
    recommendedFinishGrit: "280–320 grit + tung oil",
    foodSafetyNote: "Exceptional shock resilience for long paddles and brewery stirrers.",
  },
  wood_oak: {
    id: "wood_oak",
    name: "American White Oak",
    shortName: "White Oak",
    botanicalName: "Quercus alba",
    swatchHex: "#8f6b43",
    densityKgM3: 750,
    jankaLbf: 1360,
    jankaN: 6050,
    moeLongGpa: 12.3,
    moeTransGpa: 0.91,
    shearModulusGpa: 0.88,
    poissonsRatioLR: 0.37,
    morMpa: 99,
    compressiveParallelMpa: 51.3,
    shearParallelMpa: 13.8,
    tensionPerpMpa: 5.5,
    specificStrength: 132,
    shrinkageRadialPct: 5.6,
    shrinkageTangentialPct: 10.5,
    machinabilityRating: 80,
    burnSensitivity: "med",
    tearOutRisk: "med",
    specificCuttingEnergyWsMm3: 0.053,
    targetChiploadMm: { min: 0.05, optimal: 0.105, max: 0.175 },
    recommendedFinishGrit: "320 grit + raw linseed wax",
    foodSafetyNote: "Tyloses-sealed vessels resist acidic liquids and moisture ingress.",
  },
  wood_beech: {
    id: "wood_beech",
    name: "European Beech",
    shortName: "Beech",
    botanicalName: "Fagus sylvatica",
    swatchHex: "#c9a47a",
    densityKgM3: 720,
    jankaLbf: 1450,
    jankaN: 6460,
    moeLongGpa: 11.9,
    moeTransGpa: 0.89,
    shearModulusGpa: 0.92,
    poissonsRatioLR: 0.45,
    morMpa: 104,
    compressiveParallelMpa: 53.0,
    shearParallelMpa: 14.0,
    tensionPerpMpa: 6.1,
    specificStrength: 144,
    shrinkageRadialPct: 5.8,
    shrinkageTangentialPct: 11.8,
    machinabilityRating: 82,
    burnSensitivity: "med",
    tearOutRisk: "low",
    specificCuttingEnergyWsMm3: 0.052,
    targetChiploadMm: { min: 0.055, optimal: 0.115, max: 0.185 },
    recommendedFinishGrit: "320–400 grit + mineral oil",
    foodSafetyNote: "Classic European bakery/culinary standard; uniform tight flecks machine crisply.",
  },
  wood_ebony: {
    id: "wood_ebony",
    name: "Gaboon / African Ebony",
    shortName: "Ebony",
    botanicalName: "Diospyros crassiflora",
    swatchHex: "#2d2a2e",
    densityKgM3: 1050,
    jankaLbf: 3080,
    jankaN: 13700,
    moeLongGpa: 16.9,
    moeTransGpa: 1.72,
    shearModulusGpa: 1.48,
    poissonsRatioLR: 0.41,
    morMpa: 158,
    compressiveParallelMpa: 79.0,
    shearParallelMpa: 17.1,
    tensionPerpMpa: 6.9,
    specificStrength: 150,
    shrinkageRadialPct: 6.4,
    shrinkageTangentialPct: 9.2,
    machinabilityRating: 52,
    burnSensitivity: "high",
    tearOutRisk: "high",
    specificCuttingEnergyWsMm3: 0.088,
    targetChiploadMm: { min: 0.025, optimal: 0.055, max: 0.095 },
    recommendedFinishGrit: "600–1200 grit + carnauba buff",
    foodSafetyNote: "Ultra-dense glasslike finish; requires carbide tooling and dust extraction.",
  },
};

export const WOOD_STRUCTURAL_LIST: WoodStructuralRecord[] = Object.values(
  WOOD_STRUCTURAL_DATASET
);

export function getWoodStructuralRecord(id?: string): WoodStructuralRecord {
  if (id && id in WOOD_STRUCTURAL_DATASET) {
    return WOOD_STRUCTURAL_DATASET[id as StructuralWoodId];
  }
  return WOOD_STRUCTURAL_DATASET.wood_walnut;
}
