import { DesignParameters, DesignStats, ManufacturingMetadata, ServiceLevel, WoodFinish } from "../types/design";
import { getWoodSpecies } from "../materials/woodSpecies";

export function computeDesignStats(
  params: DesignParameters,
  renderStyle: WoodFinish = "wood_walnut"
): {
  stats: DesignStats;
  manufacturing: ManufacturingMetadata;
} {
  const {
    overallLength,
    maximumWidth,
    bowlLength,
    bowlWidth,
    bowlDepth,
    handleLength,
    handleWidth,
    handleThickness,
    neckWidth,
    curvature,
    hasSlots,
    slotCount,
  } = params;

  const species = getWoodSpecies(renderStyle);

  // 1. Capacity calculation: Paraboloid/ellipsoidal bowl volume in ml (cm3)
  // Approximate formula: V = (PI / 6) * L * W * D * 0.75
  const bowlW = bowlWidth || maximumWidth;
  const rawVolCm3 = (Math.PI / 6) * (bowlLength / 10) * (bowlW / 10) * (bowlDepth / 10) * 0.78;
  const capacityMl = Math.max(2, Math.round(rawVolCm3));
  // Capacity rating 1 - 100 (mapped against typical culinary spoons: 5ml teaspoon -> 150ml ladle)
  const capacityRating = Math.min(100, Math.max(5, Math.round((capacityMl / 140) * 100)));

  // 2. Reach calculation in cm
  const reachCm = Math.round(overallLength / 10);
  // Reach rating 1 - 100 (mapped against 20cm table spoon to 120cm industrial paddle)
  const reachRating = Math.min(100, Math.max(10, Math.round((overallLength / 1200) * 100)));

  // 3. Robustness Rating (Neck strength vs lever length & Material Elasticity/Hardness)
  // Structural stress is proportional to (lever length) / (neck width * handle thickness^2)
  const neckSectionModulus = (neckWidth * Math.pow(handleThickness || 12, 1.5)) / 100;
  const leverRatio = (overallLength - bowlLength) / (neckWidth || 10);
  const materialStrengthFactor = (species.elasticityGpa / 11.5) * Math.sqrt(species.jankaHardnessLbf / 1000);
  const rawRobustness = Math.round(
    Math.min(100, Math.max(15, (neckSectionModulus / (leverRatio * 0.3)) * 60 * materialStrengthFactor))
  );
  const robustnessRating = Math.min(100, Math.max(20, rawRobustness));

  // 4. Depth rating
  const depthMm = bowlDepth;
  const depthRating = Math.min(100, Math.max(5, Math.round((bowlDepth / 50) * 100)));

  // 5. Complexity rating (Milling toolpath index & Wood Machinability)
  let complexity = 35 + curvature * 0.3 + (bowlDepth > 20 ? 15 : 5);
  if (hasSlots) complexity += (slotCount || 3) * 8;
  if (species.jankaHardnessLbf > 2000) complexity += 6; // Extra pass for dense woods like Olivewood
  const complexityRating = Math.min(95, Math.max(20, Math.round(complexity)));

  // Estimated wood block volume and weight dynamically scaled by selected species density
  const roughBboxVolCm3 = (overallLength / 10) * (maximumWidth / 10) * ((handleThickness + bowlDepth) / 10);
  const netSolidVolCm3 = Math.round(roughBboxVolCm3 * 0.32);
  const estimatedWeightGrams = Math.round(netSolidVolCm3 * species.densityGcm3);

  // Recommended service level
  let recommendedServiceLevel: ServiceLevel = "CUSTOM";
  if (overallLength > 800) {
    recommendedServiceLevel = "INDUSTRIAL";
  } else if (overallLength > 400 || capacityMl > 60) {
    recommendedServiceLevel = "PROFESSIONAL";
  } else {
    recommendedServiceLevel = "SMALL SERIES";
  }

  // Recommended wood types based on usage
  const recommendedWoodTypes = [
    "American Black Walnut",
    "Hard Rock Maple",
    "European Cherry",
    "Wild Olivewood",
  ];
  if (overallLength > 600) {
    recommendedWoodTypes.push("White Ash", "White Oak");
  } else if (bowlDepth > 25) {
    recommendedWoodTypes.push("Parota");
  }

  // Feasibility checks
  const feasibilityNotes: string[] = [];
  let isFeasible = true;

  if (neckWidth < 8 && overallLength > 300) {
    feasibilityNotes.push("Neck width is narrow relative to length; recommend thickening neck to prevent deflection.");
  }
  if (handleThickness < 8 && overallLength > 400) {
    feasibilityNotes.push("Handle thickness is under 8mm for a long utensil; recommend minimum 12mm.");
  }
  if (bowlDepth > 50) {
    feasibilityNotes.push("Deep dish (>50mm) requires deep 3D ball-nose milling or lathe turning setup.");
  }
  if (overallLength > 1500) {
    feasibilityNotes.push("Length exceeds standard 1.5m CNC bed; requires specialized large-format gantry routing.");
  }

  if (feasibilityNotes.length === 0) {
    feasibilityNotes.push(
      `Validated for 3-axis / 5-axis CNC carving in ${species.name} with ${species.recommendedFinish}.`
    );
  }

  return {
    stats: {
      capacityMl,
      capacityRating,
      reachCm,
      reachRating,
      robustnessRating,
      depthMm,
      depthRating,
      complexityRating,
    },
    manufacturing: {
      recommendedServiceLevel,
      estimatedVolumeCm3: netSolidVolCm3,
      estimatedWeightGrams,
      recommendedWoodTypes,
      boundingBox: {
        minX: 0,
        maxX: overallLength,
        minY: -maximumWidth / 2,
        maxY: maximumWidth / 2,
        minZ: -bowlDepth,
        maxZ: Math.max(15, handleThickness),
        width: maximumWidth,
        length: overallLength,
        depth: bowlDepth + handleThickness,
      },
      isFeasible,
      feasibilityNotes,
    },
  };
}
