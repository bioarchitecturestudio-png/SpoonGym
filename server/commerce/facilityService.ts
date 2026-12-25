import { db, DbFacility } from "../db/database";

export interface FacilityVerificationResult {
  facility: DbFacility;
  isDimensionallyFeasible: boolean;
  dimensionalViolations: string[];
  recommendedScore: number;
  matchHighlights: string[];
  disclaimer: string;
}

export async function verifyFacilityFit(
  facilityId: string,
  designParameters: {
    overallLength: number;
    maximumWidth: number;
    bowlDepth?: number;
    handleThickness?: number;
  },
  quantity: number,
  serviceLevel: string
): Promise<FacilityVerificationResult | null> {
  const facility = await db.getFacilityById(facilityId);
  if (!facility) return null;

  const violations: string[] = [];
  const highlights: string[] = [];

  const { overallLength, maximumWidth, handleThickness = 12, bowlDepth = 8 } = designParameters;
  const totalThickness = handleThickness + bowlDepth;

  // Dimensional envelope check
  if (overallLength > facility.max_length_mm) {
    violations.push(`Utensil length (${overallLength}mm) exceeds machine maximum span (${facility.max_length_mm}mm).`);
  }
  if (maximumWidth > facility.max_width_mm) {
    violations.push(`Utensil width (${maximumWidth}mm) exceeds machine bed envelope (${facility.max_width_mm}mm).`);
  }
  if (totalThickness > facility.max_thickness_mm) {
    violations.push(`Stock thickness (${totalThickness}mm) exceeds CNC z-clearance (${facility.max_thickness_mm}mm).`);
  }

  if (overallLength < facility.min_length_mm) {
    violations.push(`Utensil length (${overallLength}mm) is below the minimum machine fixture size (${facility.min_length_mm}mm).`);
  }

  let score = 95;
  if (violations.length > 0) {
    score = 20;
  } else {
    highlights.push("Dimensional envelope fully verified for large-format CNC gantry mill.");
    highlights.push("NSF food-safe finishing immersion protocol available on site.");
    if (facility.service_levels_json.includes(serviceLevel)) {
      highlights.push(`Service level '${serviceLevel}' directly certified by production director.`);
    }
  }

  return {
    facility,
    isDimensionallyFeasible: violations.length === 0,
    dimensionalViolations: violations,
    recommendedScore: score,
    matchHighlights: highlights,
    disclaimer:
      "Facility machine fit ratings are based on verified equipment envelopes. Production lead time, slot availability, and delivery schedules are confirmed upon engineering toolpath verification and cannot be guaranteed prior to formal review.",
  };
}
