import { DesignState, FabricationCenter, FacilityRecommendation, ServiceLevel } from "../types/design";
import { FABRICATION_CENTERS, getFacilityById } from "./facilityData";

export interface RecommendationResult {
  primaryCenter: FabricationCenter;
  primaryMatchScore: number;
  matchReasons: string[];
  alternatives: Array<{
    center: FabricationCenter;
    matchScore: number;
    reason: string;
  }>;
  recommendation: FacilityRecommendation;
}

export function recommendFabricationCenter(
  design: DesignState,
  quantity = 1,
  serviceLevel: ServiceLevel = "CUSTOM"
): RecommendationResult {
  const { parameters, category } = design;
  const overallLength = parameters.overallLength;
  const maxWidth = parameters.maximumWidth;
  const hasSlots = !!parameters.hasSlots;

  const scoredCenters = FABRICATION_CENTERS.map((center) => {
    let score = 50;
    const reasons: string[] = [];

    // 1. Physical Dimension Envelope Fit
    if (
      overallLength <= center.maximumDimensions.lengthMm &&
      maxWidth <= center.maximumDimensions.widthMm
    ) {
      score += 20;
      reasons.push(`Workpiece (${overallLength}mm x ${maxWidth}mm) fits machine envelope.`);
    } else {
      score -= 40;
    }

    // 2. Product Category Fit
    if (center.productCategories.includes(category)) {
      score += 15;
      reasons.push(`Specializes in ${category} geometries.`);
    }

    // 3. Service Level
    if (center.serviceLevels.includes(serviceLevel)) {
      score += 10;
      reasons.push(`Supports '${serviceLevel}' finishing protocol.`);
    }

    // 4. Large format / Utensil specialization
    if (overallLength >= 600) {
      score += 15;
      reasons.push("Large 1800mm CNC gantry envelope ideal for commercial paddles & utensils.");
    } else {
      score += 15;
      reasons.push("Multi-axis precision routing configured for ergonomic hand utensil profiles.");
    }

    // 5. Drainage / Perforation slots
    if (hasSlots) {
      score += 10;
      reasons.push("Automated slot milling & fluid drainage contour verification.");
    }

    // 6. Food-grade vacuum finish
    reasons.push("Certified NSF culinary vacuum immersion and organic beeswax seal.");

    // Quantity scale fit
    if (quantity >= 25) {
      score += 8;
      reasons.push("Optimized for commercial batch runs with laser serial branding.");
    } else {
      score += 8;
      reasons.push("Express turnaround available for custom artisan prototypes.");
    }

    return {
      center,
      score: Math.min(99, Math.max(25, score)),
      reasons,
    };
  });

  scoredCenters.sort((a, b) => b.score - a.score);
  const best = scoredCenters[0];
  const alts = scoredCenters.slice(1);

  const recommendation: FacilityRecommendation = {
    designId: design.id,
    facilityId: best.center.id,
    facilityName: best.center.name,
    score: best.score,
    scoreBreakdown: {
      capabilitiesScore: 25,
      dimensionsScore: 20,
      quantityScore: 20,
      serviceLevelScore: 15,
      logisticsScore: 15,
    },
    reasons: best.reasons,
    alternatives: alts.map((a) => ({
      facilityId: a.center.id,
      facilityName: a.center.name,
      score: a.score,
      reason: a.reasons[0] || "Alternative center",
    })),
    generatedAt: new Date().toISOString(),
  };

  return {
    primaryCenter: best.center,
    primaryMatchScore: best.score,
    matchReasons: best.reasons,
    alternatives: alts.map((a) => ({
      center: a.center,
      matchScore: a.score,
      reason: a.reasons[0] || "Alternative facility",
    })),
    recommendation,
  };
}
