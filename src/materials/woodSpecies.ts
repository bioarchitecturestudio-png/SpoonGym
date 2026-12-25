import { WoodFinish } from "../types/design";

export interface WoodSpecies {
  id: WoodFinish;
  name: string;
  shortName: string;
  botanicalName: string;
  densityGcm3: number; // g/cm³
  jankaHardnessLbf: number; // lbf (Pound-force)
  elasticityGpa: number; // Modulus of Elasticity in GPa
  grainType: string;
  description: string;
  culinaryHighlights: string;
  recommendedFinish: string;
  foodSafetyScore: number; // 1-100
  swatchHex: string;
  gradientStops: {
    base: string;
    stop1: string;
    stop2: string;
    stop3: string;
    highlight: string;
    edge: string;
    cavity: string;
  };
  strokeColor: string;
}

export const WOOD_SPECIES: Record<WoodFinish, WoodSpecies> = {
  wood_walnut: {
    id: "wood_walnut",
    name: "American Black Walnut",
    shortName: "Walnut",
    botanicalName: "Juglans nigra",
    densityGcm3: 0.65,
    jankaHardnessLbf: 1010,
    elasticityGpa: 11.5,
    grainType: "Semi-ring porous, flowing chocolate grain",
    description: "Deep espresso and rich mocha hues with warm caramel undertones. Develops a lustrous patina over time.",
    culinaryHighlights: "Heirloom serving pieces, slow reductions, hearty stews, non-scratch for enameled cast iron.",
    recommendedFinish: "Cold-pressed organic walnut oil & beeswax buff",
    foodSafetyScore: 98,
    swatchHex: "#542a12",
    gradientStops: {
      base: "#3b1704",
      stop1: "#542a12",
      stop2: "#78350f",
      stop3: "#92400e",
      highlight: "#b45309",
      edge: "#1f0c02",
      cavity: "#291104",
    },
    strokeColor: "#d97706",
  },
  wood_maple: {
    id: "wood_maple",
    name: "Hard Rock Sugar Maple",
    shortName: "Maple",
    botanicalName: "Acer saccharum",
    densityGcm3: 0.71,
    jankaHardnessLbf: 1450,
    elasticityGpa: 12.6,
    grainType: "Closed diffuse-porous, ultra-tight fine grain",
    description: "Warm golden blonde and creamy honey tones. The gold standard for commercial butcher blocks and chef utensils.",
    culinaryHighlights: "Extreme impact resistance, non-flavor-absorbing, resists bacterial harbor, heavy roux stirring.",
    recommendedFinish: "Food-grade USP mineral oil & pure carnauba wax",
    foodSafetyScore: 100,
    swatchHex: "#c88e42",
    gradientStops: {
      base: "#854d0e",
      stop1: "#a16207",
      stop2: "#ca8a04",
      stop3: "#d97706",
      highlight: "#f59e0b",
      edge: "#5c3407",
      cavity: "#713f12",
    },
    strokeColor: "#fbbf24",
  },
  wood_cherry: {
    id: "wood_cherry",
    name: "European Sweet Cherry",
    shortName: "Cherry",
    botanicalName: "Prunus avium",
    densityGcm3: 0.58,
    jankaHardnessLbf: 950,
    elasticityGpa: 10.3,
    grainType: "Fine closed grain with satiny natural luster",
    description: "Warm amber-rose transitioning to deep reddish cinnamon with exposure to sunlight and cooking oils.",
    culinaryHighlights: "Lightweight and agile in the hand, silky smooth touch, ideal for delicate sauces and pastry craft.",
    recommendedFinish: "Organic raw flaxseed oil & food-grade citrus buff",
    foodSafetyScore: 97,
    swatchHex: "#943818",
    gradientStops: {
      base: "#581c0c",
      stop1: "#7c2d12",
      stop2: "#9a3412",
      stop3: "#c2410c",
      highlight: "#ea580c",
      edge: "#3c1106",
      cavity: "#431407",
    },
    strokeColor: "#f97316",
  },
  wood_olive: {
    id: "wood_olive",
    name: "Wild Mediterranean Olivewood",
    shortName: "Olivewood",
    botanicalName: "Olea europaea",
    densityGcm3: 0.88,
    jankaHardnessLbf: 2710,
    elasticityGpa: 15.2,
    grainType: "Dense interlocking marble figure, high natural oils",
    description: "Golden honey backdrop with dramatic swirling espresso and charcoal grain ribbons. Naturally antimicrobial.",
    culinaryHighlights: "Ultra-heavy solid feel, naturally water-repellent, exceptional for tasting spoons, charcuterie, and dry spices.",
    recommendedFinish: "Cold-pressed extra virgin olive oil & propolis wax",
    foodSafetyScore: 99,
    swatchHex: "#7b5c1e",
    gradientStops: {
      base: "#2b1c09",
      stop1: "#573d11",
      stop2: "#855813",
      stop3: "#a16207",
      highlight: "#ca8a04",
      edge: "#1e1305",
      cavity: "#38240a",
    },
    strokeColor: "#eab308",
  },
  wood_ash: {
    id: "wood_ash",
    name: "American White Ash",
    shortName: "White Ash",
    botanicalName: "Fraxinus americana",
    densityGcm3: 0.67,
    jankaHardnessLbf: 1320,
    elasticityGpa: 12.0,
    grainType: "Coarse straight cathedral grain, high shock resilience",
    description: "Pale straw to light golden wheat tone. Renowned in tool handles and baseball bats for flexural shock absorption.",
    culinaryHighlights: "Exceptional spring-back lever strength for long brewery mash paddles, carnitas cauldrons, and heavy doughs.",
    recommendedFinish: "Pure polymerized tung oil & beeswax polish",
    foodSafetyScore: 96,
    swatchHex: "#a88e63",
    gradientStops: {
      base: "#54442a",
      stop1: "#79623d",
      stop2: "#a28555",
      stop3: "#c0a371",
      highlight: "#dcc293",
      edge: "#382d1c",
      cavity: "#4c3d26",
    },
    strokeColor: "#e2d1a6",
  },
  wood_oak: {
    id: "wood_oak",
    name: "American White Oak",
    shortName: "White Oak",
    botanicalName: "Quercus alba",
    densityGcm3: 0.75,
    jankaHardnessLbf: 1360,
    elasticityGpa: 12.3,
    grainType: "Tyloses-sealed pores with distinctive medullary ray flecks",
    description: "Classic biscuit tan with prominent silver ray figure. Naturally impermeable to moisture and acidic liquids.",
    culinaryHighlights: "Tannin-rich rot resistance, stands up to acidic marinades, fermentations, barbecue basting, and outdoor fires.",
    recommendedFinish: "Food-safe raw linseed oil & unrefined beeswax",
    foodSafetyScore: 97,
    swatchHex: "#8f6b43",
    gradientStops: {
      base: "#46321b",
      stop1: "#664929",
      stop2: "#8d673c",
      stop3: "#b08552",
      highlight: "#caa16f",
      edge: "#2e2010",
      cavity: "#3d2b17",
    },
    strokeColor: "#d4a974",
  },
  technical: {
    id: "technical",
    name: "Technical Blueprint CAD",
    shortName: "Blueprint",
    botanicalName: "ISO 2768-m CNC Toolpath",
    densityGcm3: 0.70,
    jankaHardnessLbf: 1200,
    elasticityGpa: 12.0,
    grainType: "Monochrome CAD vector path geometry",
    description: "High-contrast vector mode displaying pure CNC milling boundary paths, centerline symmetry, and Bézier curves.",
    culinaryHighlights: "Toolpath verification, CNC CAM programming, laser cutting vectors.",
    recommendedFinish: "Raw machine contour ready for CAM toolpathing",
    foodSafetyScore: 100,
    swatchHex: "#ff4d00",
    gradientStops: {
      base: "rgba(255, 77, 0, 0.08)",
      stop1: "rgba(255, 77, 0, 0.14)",
      stop2: "rgba(255, 77, 0, 0.22)",
      stop3: "rgba(255, 77, 0, 0.18)",
      highlight: "rgba(255, 77, 0, 0.35)",
      edge: "rgba(255, 77, 0, 0.4)",
      cavity: "rgba(0, 0, 0, 0.6)",
    },
    strokeColor: "#ff4d00",
  },
};

export const WOOD_SPECIES_LIST = Object.values(WOOD_SPECIES);
export const WOOD_SPECIES_MAP = WOOD_SPECIES;

export function getWoodSpecies(id: WoodFinish): WoodSpecies {
  return WOOD_SPECIES[id] || WOOD_SPECIES.wood_walnut;
}
