import { DesignParameters, DesignState, GeometryPath, HolePerforationItem, Point2D, WoodFinish } from "../types/design";
import { getWoodSpecies, WOOD_SPECIES } from "../materials/woodSpecies";

export interface PressureStation {
  x: number;
  yTop: number;
  yBottom: number;
  zone: "bowl" | "neck" | "handle";
  widthMm: number;
  effectiveWidthMm: number;
  thicknessMm: number;
  momentNmm: number;
  bendingStressMpa: number;
  shearStressMpa: number;
  equivalentStressMpa: number;
  safetyFactor: number;
  stressRatio: number; // 0.0 (negligible) to 1.0+ (critical yield)
  colorHex: string;
  isCritical: boolean;
  requiredThicknessMm: number;
  hasPerforation: boolean;
}

export interface PressureSuggestion {
  id: string;
  severity: "safe" | "caution" | "danger";
  zone: "bowl" | "neck" | "handle" | "perforation";
  title: string;
  description: string;
  currentValue: string;
  recommendedValue: string;
  actionParam?: "handleThickness" | "neckWidth" | "bowlDepth";
  actionValue?: number;
}

export interface PressureAnalysisResult {
  stations: PressureStation[];
  loadN: number;
  loadPositionMm: number;
  fulcrumPositionMm: number;
  maxStressMpa: number;
  minSafetyFactor: number;
  criticalStation: PressureStation;
  overallStatus: "safe" | "caution" | "critical";
  woodSpeciesName: string;
  morMpa: number;
  targetSafetyFactor: number;
  recommendedHandleThickness: number;
  recommendedNeckWidth: number;
  suggestions: PressureSuggestion[];
  gradientStops: { offset: string; color: string }[];
}

/**
 * Approximate Modulus of Rupture (MOR in MPa) for common hardwoods
 */
export const WOOD_MOR_MPA: Record<WoodFinish, number> = {
  wood_walnut: 101, // American Black Walnut: ~101 MPa
  wood_maple: 109,  // Hard Rock Sugar Maple: ~109 MPa
  wood_cherry: 85,  // European / Black Cherry: ~85 MPa
  wood_olive: 115,  // Wild Olivewood: ~115 MPa
  wood_ash: 103,    // White Ash: ~103 MPa
  wood_oak: 99,     // White Oak: ~99 MPa
  technical: 100,   // Reference isotropic benchmark
};

/**
 * Returns a smooth color along a stress gradient:
 * Cyan (safe, low stress) -> Green -> Yellow -> Orange -> Crimson (critical)
 */
export function stressToColor(ratio: number): string {
  // Clamp ratio between 0 and 1.2
  const r = Math.max(0, Math.min(1.2, ratio));
  if (r <= 0.25) {
    // 0.0 -> 0.25: Deep Cyan to Emerald Green
    const t = r / 0.25;
    return interpolateColor("#06b6d4", "#10b981", t);
  } else if (r <= 0.55) {
    // 0.25 -> 0.55: Emerald Green to Amber Yellow
    const t = (r - 0.25) / 0.3;
    return interpolateColor("#10b981", "#eab308", t);
  } else if (r <= 0.85) {
    // 0.55 -> 0.85: Amber Yellow to Bright Orange
    const t = (r - 0.55) / 0.3;
    return interpolateColor("#eab308", "#f97316", t);
  } else {
    // 0.85 -> 1.2: Bright Orange to Deep Crimson
    const t = Math.min(1, (r - 0.85) / 0.35);
    return interpolateColor("#f97316", "#ef4444", t);
  }
}

function interpolateColor(hex1: string, hex2: string, factor: number): string {
  const c1 = parseInt(hex1.replace("#", ""), 16);
  const c2 = parseInt(hex2.replace("#", ""), 16);

  const r1 = (c1 >> 16) & 255;
  const g1 = (c1 >> 8) & 255;
  const b1 = c1 & 255;

  const r2 = (c2 >> 16) & 255;
  const g2 = (c2 >> 8) & 255;
  const b2 = c2 & 255;

  const r = Math.round(r1 + (r2 - r1) * factor);
  const g = Math.round(g1 + (g2 - g1) * factor);
  const b = Math.round(b1 + (b2 - b1) * factor);

  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`;
}

/**
 * Finds bounding cross-sectional width (yTop, yBottom) at station x along topGeometry
 */
function sampleWidthAtX(
  topGeom: GeometryPath,
  x: number,
  params: DesignParameters
): { yTop: number; yBottom: number; width: number } {
  // If parametric points are available, interpolate along upper and lower contours
  const pts = topGeom.points || [];
  if (pts.length < 4) {
    const defaultW = x < params.bowlLength ? params.bowlWidth : params.handleWidth;
    return { yTop: defaultW / 2, yBottom: -defaultW / 2, width: defaultW };
  }

  // Separate upper contour (y >= -0.5) and lower contour (y <= 0.5)
  // Find segments that span across x
  let topY: number | null = null;
  let bottomY: number | null = null;

  for (let i = 0; i < pts.length; i++) {
    const pA = pts[i];
    const pB = pts[(i + 1) % pts.length];

    const minX = Math.min(pA.x, pB.x);
    const maxX = Math.max(pA.x, pB.x);

    if (x >= minX - 0.01 && x <= maxX + 0.01 && Math.abs(maxX - minX) > 0.001) {
      const t = (x - pA.x) / (pB.x - pA.x);
      const interpY = pA.y + t * (pB.y - pA.y);

      if (interpY >= -0.5) {
        if (topY === null || interpY > topY) topY = interpY;
      }
      if (interpY <= 0.5) {
        if (bottomY === null || interpY < bottomY) bottomY = interpY;
      }
    }
  }

  // Fallback to parametric formulas if curve interpolation did not catch this station
  if (topY === null || bottomY === null) {
    const bowlL = params.bowlLength || 70;
    const neckW = params.neckWidth || 14;
    const handleW = params.handleWidth || 18;
    const maxW = params.maximumWidth || params.bowlWidth || 48;

    let halfW = handleW / 2;
    if (x < bowlL) {
      // Parabolic bowl width profile
      const norm = Math.sin((x / bowlL) * Math.PI);
      halfW = Math.max(neckW / 2, (maxW / 2) * Math.sqrt(Math.max(0.01, norm)));
    } else if (x < bowlL + 35) {
      // Neck transition
      const t = (x - bowlL) / 35;
      halfW = (maxW / 2) * (1 - t) + (neckW / 2) * t;
    } else {
      // Handle gradual swell
      halfW = handleW / 2;
    }
    topY = halfW;
    bottomY = -halfW;
  }

  const width = Math.max(2, topY - bottomY);
  return { yTop: topY, yBottom: bottomY, width };
}

/**
 * Calculates local material thickness at station x (mm)
 */
function sampleThicknessAtX(x: number, params: DesignParameters): number {
  const {
    overallLength,
    bowlLength,
    bowlDepth,
    handleThickness,
    neckWidth,
  } = params;

  const baseHandleThick = Math.max(6, handleThickness || 14);
  const neckStart = bowlLength || 70;
  const neckEnd = neckStart + (overallLength - neckStart) * 0.22;

  if (x < neckStart) {
    // Inside bowl: thickness is hollowed out
    // Base wood thickness remaining under hollow dish:
    // Thinnest at the deep hollow, slightly thicker at bowl rim and transition
    const dishFactor = Math.sin((x / neckStart) * Math.PI);
    const hollowRelief = (bowlDepth || 14) * 0.35;
    const bowlBottomThick = Math.max(3.0, baseHandleThick * 0.65 - hollowRelief * dishFactor);
    return Math.max(3.0, bowlBottomThick);
  } else if (x < neckEnd) {
    // Neck throat: delicate pinch transition
    const t = (x - neckStart) / (neckEnd - neckStart);
    // Slight neck pinch reduction (8% - 12% thinner than main grip for ergonomic thumb rest)
    const neckThick = baseHandleThick * 0.90;
    const bowlThickAtShoulder = baseHandleThick * 0.72;
    return bowlThickAtShoulder * (1 - t) + neckThick * t;
  } else {
    // Handle: solid ergonomic profile tapering slightly toward butt
    const handleProgress = (x - neckEnd) / Math.max(1, overallLength - neckEnd);
    // Ergonomic barrel shape: thickest at grip zone, tapering gently at end
    const barrel = Math.sin(handleProgress * Math.PI) * 1.5;
    return Math.max(5.0, baseHandleThick + barrel - handleProgress * 2.0);
  }
}

/**
 * Computes cross-sectional width deduction and stress concentration due to holes/slots
 */
function evaluatePerforationsAtX(
  x: number,
  params: DesignParameters
): { widthDeductionMm: number; stressConcentrationFactor: number; hasPerforation: boolean } {
  let deduction = 0;
  let maxKt = 1.0;
  let hasPerforation = false;

  // 1. Hanging butt hole
  if (params.hasHangingHole) {
    const holeDia = params.hangingHoleDiameter || 12;
    const holeOffset = params.hangingHoleOffset || 22;
    const holeCenterX = params.overallLength - holeOffset;
    const dist = Math.abs(x - holeCenterX);
    const radius = holeDia / 2;

    if (dist < radius) {
      const chord = 2 * Math.sqrt(radius * radius - dist * dist);
      deduction += chord;
      maxKt = Math.max(maxKt, 2.3);
      hasPerforation = true;
    }
  }

  // 2. Drainage / Brewing slots in bowl
  if (params.hasSlots && params.slotCount) {
    const bowlL = params.bowlLength || 70;
    if (x > bowlL * 0.25 && x < bowlL * 0.85) {
      const slotWidth = 3.5;
      deduction += slotWidth * Math.min(3, params.slotCount);
      maxKt = Math.max(maxKt, 2.1);
      hasPerforation = true;
    }
  }

  // 3. Custom CAD filleted perforations
  if (params.customPerforations && params.customPerforations.length > 0) {
    for (const perf of params.customPerforations) {
      if (!perf.enabled) continue;
      const r = perf.radius || (Math.max(perf.width || 0, perf.height || 0) / 2) || 5;
      const perfCenterX = perf.center ? perf.center.x : 0;
      const dist = Math.abs(x - perfCenterX);
      if (dist < r) {
        const chord = 2 * Math.sqrt(r * r - dist * dist);
        deduction += chord;
        maxKt = Math.max(maxKt, 2.4);
        hasPerforation = true;
      }
    }
  }

  return {
    widthDeductionMm: deduction,
    stressConcentrationFactor: maxKt,
    hasPerforation,
  };
}

/**
 * Main analysis function: Evaluates structural pressure, bending moments,
 * stress concentrations, safety factors, and material thickness recommendations
 */
export function analyzeUtensilPressurePoints(
  design: DesignState,
  options?: {
    loadN?: number;
    loadPosition?: "bowl_tip" | "bowl_center" | "bowl_rim";
    targetSafetyFactor?: number;
  }
): PressureAnalysisResult {
  const { parameters, topGeometry, displaySettings } = design;
  const {
    overallLength = 280,
    bowlLength = 70,
    handleThickness = 14,
    neckWidth = 14,
  } = parameters;

  // Configuration options
  const loadN = options?.loadN ?? displaySettings.pressureAnalysisLoadN ?? 20; // 20 N culinary load
  const loadPosType = options?.loadPosition ?? displaySettings.pressureLoadPosition ?? "bowl_center";
  const targetSafetyFactor = options?.targetSafetyFactor ?? 2.5; // High durability food-safe wood target

  // Modulus of Rupture for active wood finish
  const woodSpecies = getWoodSpecies(displaySettings.renderStyle);
  const morMpa = WOOD_MOR_MPA[displaySettings.renderStyle] ?? 100;
  const allowableStressMpa = morMpa / targetSafetyFactor;

  // Mechanical leverage points along X (mm)
  let loadPositionMm = bowlLength * 0.45;
  if (loadPosType === "bowl_tip") {
    loadPositionMm = bowlLength * 0.12;
  } else if (loadPosType === "bowl_rim") {
    loadPositionMm = bowlLength * 0.85;
  }

  const neckStart = bowlLength;
  const neckEnd = neckStart + (overallLength - neckStart) * 0.22;
  // Forefinger / thumb fulcrum point (primary culinary grip pivot)
  const fulcrumPositionMm = neckEnd + (overallLength - neckEnd) * 0.35;
  // Palm counter-lever point
  const palmPositionMm = neckEnd + (overallLength - neckEnd) * 0.82;

  // Sample stations along utensil length
  const stationCount = 75;
  const stations: PressureStation[] = [];

  let maxStressMpa = 0;
  let minSafetyFactor = 999;
  let criticalStation: PressureStation | null = null;
  let peakRequiredThicknessMm = handleThickness;
  let recommendedNeckWidth = neckWidth;

  for (let i = 0; i <= stationCount; i++) {
    const x = (i / stationCount) * overallLength;

    // Determine anatomical zone
    let zone: "bowl" | "neck" | "handle" = "handle";
    if (x < neckStart) {
      zone = "bowl";
    } else if (x <= neckEnd) {
      zone = "neck";
    }

    // Measure geometric cross section
    const { yTop, yBottom, width } = sampleWidthAtX(topGeometry, x, parameters);
    const rawThickness = sampleThicknessAtX(x, parameters);
    const { widthDeductionMm, stressConcentrationFactor, hasPerforation } = evaluatePerforationsAtX(
      x,
      parameters
    );

    const effectiveWidth = Math.max(3.0, width - widthDeductionMm);
    const thickness = Math.max(3.0, rawThickness);

    // Cantilever Bending Moment Diagram M(x) in N*mm
    let momentNmm = 0;
    if (x < loadPositionMm) {
      // Tip forward of load point carries minimal bending moment
      momentNmm = loadN * 2.0;
    } else if (x <= fulcrumPositionMm) {
      // Linear moment buildup between load contact and forefinger fulcrum
      const leverArm = x - loadPositionMm;
      momentNmm = loadN * leverArm;
    } else if (x <= palmPositionMm) {
      // Moment decreases between forefinger and palm support
      const peakMoment = loadN * (fulcrumPositionMm - loadPositionMm);
      const remainingDistance = palmPositionMm - fulcrumPositionMm;
      const progress = (x - fulcrumPositionMm) / Math.max(1, remainingDistance);
      momentNmm = Math.max(0, peakMoment * (1 - progress));
    } else {
      // Butt end is free overhang
      momentNmm = loadN * 1.5;
    }

    // Section Modulus Z = (b * t^2) / 6 (mm^3)
    const sectionModulusMm3 = (effectiveWidth * thickness * thickness) / 6;

    // Bending Stress sigma_b = Kt * (M / Z) in MPa
    const bendingStressMpa = stressConcentrationFactor * (momentNmm / Math.max(0.1, sectionModulusMm3));

    // Shear stress tau = 1.5 * F / A
    const shearAreaMm2 = effectiveWidth * thickness;
    const shearStressMpa = (1.5 * loadN) / Math.max(1, shearAreaMm2);

    // Von Mises Equivalent Stress: sigma_eq = sqrt(sigma_b^2 + 3 * tau^2)
    const equivalentStressMpa = Math.sqrt(
      bendingStressMpa * bendingStressMpa + 3 * shearStressMpa * shearStressMpa
    );

    // Safety Factor = MOR / equivalentStress
    const safetyFactor = morMpa / Math.max(0.01, equivalentStressMpa);
    const stressRatio = equivalentStressMpa / allowableStressMpa;

    // Minimum thickness needed at this station to satisfy target safety factor
    // t_req = sqrt( (6 * Kt * M * SF_target) / (b_eff * MOR) )
    const requiredThicknessMm = Math.sqrt(
      (6 * stressConcentrationFactor * momentNmm * targetSafetyFactor) /
        Math.max(1, effectiveWidth * morMpa)
    );

    const isCritical = safetyFactor < targetSafetyFactor;

    const stationObj: PressureStation = {
      x,
      yTop,
      yBottom,
      zone,
      widthMm: Math.round(width * 10) / 10,
      effectiveWidthMm: Math.round(effectiveWidth * 10) / 10,
      thicknessMm: Math.round(thickness * 10) / 10,
      momentNmm: Math.round(momentNmm),
      bendingStressMpa: Math.round(bendingStressMpa * 10) / 10,
      shearStressMpa: Math.round(shearStressMpa * 10) / 10,
      equivalentStressMpa: Math.round(equivalentStressMpa * 10) / 10,
      safetyFactor: Math.round(safetyFactor * 10) / 10,
      stressRatio: Math.round(stressRatio * 100) / 100,
      colorHex: stressToColor(stressRatio),
      isCritical,
      requiredThicknessMm: Math.round(requiredThicknessMm * 10) / 10,
      hasPerforation,
    };

    stations.push(stationObj);

    if (equivalentStressMpa > maxStressMpa) {
      maxStressMpa = equivalentStressMpa;
    }
    if (safetyFactor < minSafetyFactor) {
      minSafetyFactor = safetyFactor;
      criticalStation = stationObj;
    }
    if (requiredThicknessMm > peakRequiredThicknessMm) {
      peakRequiredThicknessMm = requiredThicknessMm;
    }
  }

  // Safety fallback if no critical station
  if (!criticalStation) {
    criticalStation = stations[Math.floor(stations.length / 2)];
  }

  // Determine overall status
  let overallStatus: "safe" | "caution" | "critical" = "safe";
  if (minSafetyFactor < 1.4) {
    overallStatus = "critical";
  } else if (minSafetyFactor < targetSafetyFactor) {
    overallStatus = "caution";
  }

  // Intelligent Thickness Recommendation
  const recommendedHandleThickness = Math.max(
    handleThickness,
    Math.min(30, Math.ceil(peakRequiredThicknessMm * 1.1))
  );

  // If neck is too narrow causing stress spike, calculate recommended neck width
  if (criticalStation && criticalStation.zone === "neck" && criticalStation.isCritical) {
    const targetNeckW = Math.max(
      neckWidth,
      Math.ceil((criticalStation.momentNmm * targetSafetyFactor * 6) / (handleThickness * handleThickness * morMpa))
    );
    recommendedNeckWidth = Math.min(28, targetNeckW);
  }

  // Generate actionable, contextual engineering suggestions
  const suggestions: PressureSuggestion[] = [];

  if (overallStatus === "critical") {
    suggestions.push({
      id: "sug_crit_thickness",
      severity: "danger",
      zone: criticalStation.zone,
      title: `Critical Stress at ${criticalStation.zone.toUpperCase()} (SF: ${criticalStation.safetyFactor}x)`,
      description: `Peak bending stress reaches ${criticalStation.equivalentStressMpa} MPa at X=${Math.round(criticalStation.x)}mm under ${loadN}N culinary load. High risk of fiber rupture along grain.`,
      currentValue: `${criticalStation.thicknessMm} mm thickness`,
      recommendedValue: `≥ ${recommendedHandleThickness} mm thickness`,
      actionParam: "handleThickness",
      actionValue: recommendedHandleThickness,
    });
  } else if (overallStatus === "caution") {
    suggestions.push({
      id: "sug_caution_thickness",
      severity: "caution",
      zone: criticalStation.zone,
      title: `Reinforce ${criticalStation.zone.toUpperCase()} for Cyclic Fatigue`,
      description: `Safety factor is ${criticalStation.safetyFactor}x (target is ${targetSafetyFactor}x). Increasing stock thickness provides resilience against heavy sauce stirring and hot liquids.`,
      currentValue: `${handleThickness} mm thickness`,
      recommendedValue: `${recommendedHandleThickness} mm thickness`,
      actionParam: "handleThickness",
      actionValue: recommendedHandleThickness,
    });
  } else {
    suggestions.push({
      id: "sug_optimal_durability",
      severity: "safe",
      zone: "handle",
      title: `Robust Structural Profile (${minSafetyFactor.toFixed(1)}x Safety Factor)`,
      description: `Current geometry in ${woodSpecies.name} (MOR: ${morMpa} MPa) easily withstands ${loadN}N applied force with low deflection.`,
      currentValue: `${handleThickness} mm thickness`,
      recommendedValue: "Optimal",
    });
  }

  // Check neck bottleneck specifically
  const neckStation = stations.find((s) => s.zone === "neck" && s.isCritical);
  if (neckStation && neckStation !== criticalStation) {
    suggestions.push({
      id: "sug_neck_pinch",
      severity: "caution",
      zone: "neck",
      title: "Neck Throat Transition Narrowing",
      description: `The neck cross-section is absorbing concentrated shear & bending. Expanding neck width by 2-3mm will significantly reduce flexural stress.`,
      currentValue: `${neckWidth} mm width`,
      recommendedValue: `${recommendedNeckWidth} mm width`,
      actionParam: "neckWidth",
      actionValue: recommendedNeckWidth,
    });
  }

  // Check perforation / slot stress
  const holeStation = stations.find((s) => s.hasPerforation && s.stressRatio > 0.6);
  if (holeStation) {
    suggestions.push({
      id: "sug_perforation_stress",
      severity: "caution",
      zone: "perforation",
      title: "Aperture Stress Concentration (Kt ≈ 2.4)",
      description: `Perforations / slots reduce effective solid width to ${holeStation.effectiveWidthMm}mm. Maintain at least ${Math.ceil(holeStation.requiredThicknessMm)}mm thickness around cutout perimeters.`,
      currentValue: `${holeStation.thicknessMm} mm`,
      recommendedValue: `≥ ${Math.ceil(holeStation.requiredThicknessMm)} mm`,
    });
  }

  // Generate SVG linearGradient stops for seamless heatmap overlay
  const gradientStops = stations.map((st) => ({
    offset: `${((st.x / overallLength) * 100).toFixed(1)}%`,
    color: st.colorHex,
  }));

  return {
    stations,
    loadN,
    loadPositionMm: Math.round(loadPositionMm),
    fulcrumPositionMm: Math.round(fulcrumPositionMm),
    maxStressMpa: Math.round(maxStressMpa * 10) / 10,
    minSafetyFactor: Math.round(minSafetyFactor * 10) / 10,
    criticalStation,
    overallStatus,
    woodSpeciesName: woodSpecies.name,
    morMpa,
    targetSafetyFactor,
    recommendedHandleThickness,
    recommendedNeckWidth,
    suggestions,
    gradientStops,
  };
}

/**
 * Evaluates stress and safety factor at any arbitrary query point (x, y)
 * inside the spoon contour
 */
export function probePressureAtPoint(
  queryX: number,
  queryY: number,
  analysis: PressureAnalysisResult
): {
  x: number;
  y: number;
  zone: "bowl" | "neck" | "handle";
  stressMpa: number;
  safetyFactor: number;
  thicknessMm: number;
  widthMm: number;
  colorHex: string;
  statusText: string;
  recommendation?: string;
} {
  const { stations, morMpa, targetSafetyFactor } = analysis;
  if (!stations || stations.length === 0) {
    return {
      x: queryX,
      y: queryY,
      zone: "handle",
      stressMpa: 0,
      safetyFactor: 99,
      thicknessMm: 12,
      widthMm: 18,
      colorHex: "#10b981",
      statusText: "Normal",
    };
  }

  // Find closest longitudinal station
  let closestStation = stations[0];
  let minDiff = Math.abs(queryX - closestStation.x);

  for (let i = 1; i < stations.length; i++) {
    const diff = Math.abs(queryX - stations[i].x);
    if (diff < minDiff) {
      minDiff = diff;
      closestStation = stations[i];
    }
  }

  // Edge-fiber stress amplification: fibers at extreme upper/lower edges (+/- y)
  // carry higher bending strain than the neutral center axis (y = 0)
  const halfW = Math.max(1, closestStation.widthMm / 2);
  const fiberFraction = Math.min(1.0, Math.abs(queryY) / halfW);
  const fiberMultiplier = 0.85 + 0.3 * fiberFraction; // 0.85 at neutral center, 1.15 at outer perimeter

  const localStressMpa = Math.round(closestStation.equivalentStressMpa * fiberMultiplier * 10) / 10;
  const localSafetyFactor = Math.round((morMpa / Math.max(0.1, localStressMpa)) * 10) / 10;
  const localRatio = localStressMpa / (morMpa / targetSafetyFactor);
  const colorHex = stressToColor(localRatio);

  let statusText = "Safe / Optimal";
  let recommendation: string | undefined;

  if (localSafetyFactor < 1.4) {
    statusText = "Critical Stress";
    recommendation = `Increase local thickness to ≥ ${closestStation.requiredThicknessMm} mm`;
  } else if (localSafetyFactor < targetSafetyFactor) {
    statusText = "Elevated Stress";
    recommendation = `Thicken by +${Math.max(1, Math.round((closestStation.requiredThicknessMm - closestStation.thicknessMm) * 10) / 10)} mm`;
  }

  return {
    x: Math.round(queryX),
    y: Math.round(queryY),
    zone: closestStation.zone,
    stressMpa: localStressMpa,
    safetyFactor: localSafetyFactor,
    thicknessMm: closestStation.thicknessMm,
    widthMm: closestStation.widthMm,
    colorHex,
    statusText,
    recommendation,
  };
}
