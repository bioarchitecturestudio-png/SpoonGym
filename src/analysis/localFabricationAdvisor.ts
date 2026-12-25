import { DesignParameters, CncProfilingTabsConfig, RemeshConfig } from "../types/design";
import { CncCalculationResult, CncCalculatorInput } from "./cncMachiningCalculator";
import { SpoonFabricationMetrics } from "./spoonFabricationMetrics";
import { getWoodStructuralRecord } from "../materials/woodStructuralDataset";
import { evaluateHankinsonStrength } from "../geometry/grainFlow3D";
import { redactPrivateFields } from "../utils/securitySanitizer";

export type AdvisorDomain =
  | "structure"
  | "tooling"
  | "tabs"
  | "topology"
  | "finish";

export type AdvisorSeverity = "optimal" | "tune" | "caution";

export interface AdvisorRecommendation {
  id: string;
  domain: AdvisorDomain;
  severity: AdvisorSeverity;
  title: string;
  detail: string;
  actionLabel?: string;
  actionKey?:
    | "enable_tabs"
    | "add_fillet"
    | "enable_topomesh"
    | "reset_grain"
    | "auto_adaptive_mesh";
}

export interface LocalAdvisorInput {
  params: DesignParameters;
  cncInput: CncCalculatorInput;
  cncResult: CncCalculationResult;
  fabMetrics: SpoonFabricationMetrics;
  grainAngleDeg: number;
  safetyFactorMin?: number;
  triangles: number;
  remesh?: RemeshConfig;
  cncTabs?: CncProfilingTabsConfig;
}

/**
 * 100% local, zero-token, zero-API-key woodcraft & 3-axis CNC expert system.
 * Evaluates geometry, anisotropic Hankinson grain runout, chipload, scallop finish,
 * holding tabs, edge fillets, and remesh topology deterministically in <1ms.
 */
export function runLocalFabricationAdvisor(
  input: LocalAdvisorInput
): AdvisorRecommendation[] {
  const {
    params,
    cncInput,
    cncResult,
    fabMetrics,
    grainAngleDeg,
    triangles,
    remesh,
    cncTabs,
  } = input;

  const wood = getWoodStructuralRecord(cncInput.woodId);
  const hank = evaluateHankinsonStrength(wood, grainAngleDeg);
  const recs: AdvisorRecommendation[] = [];

  // 1. Structure & Grain Orientation
  if (hank.riskLevel === "high") {
    recs.push({
      id: "grain_high",
      domain: "structure",
      severity: "caution",
      title: `Cross-grain runout (${grainAngleDeg}°) drops MOR to ${Math.round(hank.retentionPct)}%`,
      detail: `${wood.shortName} weakens sharply across fibers. Re-orient blank closer to 0° along the spoon spine before cutting.`,
      actionLabel: "Align 0°",
      actionKey: "reset_grain",
    });
  } else if (hank.riskLevel === "mild") {
    recs.push({
      id: "grain_mild",
      domain: "structure",
      severity: "tune",
      title: `Mild grain runout (${grainAngleDeg}°, ${Math.round(hank.retentionPct)}% MOR)`,
      detail: `Acceptable for light culinary serving; align nearer 0° for heavy stirring paddles.`,
      actionLabel: "Align 0°",
      actionKey: "reset_grain",
    });
  } else {
    recs.push({
      id: "grain_ok",
      domain: "structure",
      severity: "optimal",
      title: `Grain aligned (${hank.effMorMpa} MPa MOR · ${hank.effMoeGpa} GPa)`,
      detail: `${wood.name} runs straight along the neck bending axis for maximum shock resilience.`,
    });
  }

  // 2. CNC Chipsize & Finish Quality
  const chip = cncResult.effectiveChiploadMm;
  const opt = wood.targetChiploadMm.optimal;
  if (chip < wood.targetChiploadMm.min * 0.85) {
    recs.push({
      id: "chip_burn",
      domain: "tooling",
      severity: "caution",
      title: `Low chipload (${chip.toFixed(3)} mm) — burn risk`,
      detail: `${wood.shortName} (${wood.burnSensitivity} burn sensitivity) may scorch at ${Math.round(cncInput.rpm)} RPM. Raise feed rate or lower RPM toward ${opt.toFixed(3)} mm/tooth.`,
    });
  } else if (chip > wood.targetChiploadMm.max * 1.1) {
    recs.push({
      id: "chip_tear",
      domain: "tooling",
      severity: "caution",
      title: `High chipload (${chip.toFixed(3)} mm) — tear-out risk`,
      detail: `Risk of grain tear-out or bit deflection in ${wood.shortName}. Reduce feed or stepover for cleaner bowl walls.`,
    });
  } else {
    recs.push({
      id: "chip_ok",
      domain: "tooling",
      severity: "optimal",
      title: `Clean chipsize (${chip.toFixed(3)} mm) · ${cncResult.scallopHeightUm} µm scallop`,
      detail: `${cncInput.toolDiameterMm.toFixed(2)} mm ${cncInput.toolType.replace("_", " ")} yields a ${cncResult.finishGrade} surface grade.`,
    });
  }

  // 3. CNC Profiling Tabs & Workholding
  if (!cncTabs?.enabled) {
    recs.push({
      id: "tabs_off",
      domain: "tabs",
      severity: "caution",
      title: "Profiling holding tabs are disabled",
      detail: "Without tabs, the cutout pass can release the spoon loose into the spinning router bit. Enable 3D ramped tabs for safe 2-sequence flipping.",
      actionLabel: "Enable Tabs",
      actionKey: "enable_tabs",
    });
  } else {
    const tabArea = cncTabs.widthMm * cncTabs.heightMm;
    if (cncTabs.count < 4 && (params.overallLength || 220) > 200) {
      recs.push({
        id: "tabs_few",
        domain: "tabs",
        severity: "tune",
        title: `Only ${cncTabs.count} tabs on a ${Math.round(params.overallLength || 220)} mm blank`,
        detail: "Consider 4+ ramped 3D tabs to avoid chatter along long handle cutouts.",
      });
    } else if (tabArea < 12) {
      recs.push({
        id: "tabs_thin",
        domain: "tabs",
        severity: "tune",
        title: `Thin tabs (${cncTabs.widthMm}×${cncTabs.heightMm} mm)`,
        detail: "Small tabs snap easily during final cutout. Increase width to 6–8 mm or height to 2.8+ mm for brittle hardwoods.",
      });
    } else {
      recs.push({
        id: "tabs_ok",
        domain: "tabs",
        severity: "optimal",
        title: `${cncTabs.count} ${cncTabs.style === "ramped_3d" ? "3D ramped" : "square"} tabs (${cncTabs.widthMm}×${cncTabs.heightMm} mm)`,
        detail: "Balanced part retention with clean chisel release after Sequence B completes.",
      });
    }
  }

  // 4. Mesh Topology & Edge Fillet/Chamfer
  const bevel = remesh?.edgeBevelMm ?? 0;
  if (bevel < 0.3 && (remesh?.edgeProfile ?? "smooth") === "smooth") {
    recs.push({
      id: "edge_sharp",
      domain: "topology",
      severity: "tune",
      title: "Add rim fillet/chamfer for tactile lip comfort",
      detail: "A 1.2–2.0 mm lip fillet reduces sharp edge chipping during CNC climb-finishing and feels softer on the palate.",
      actionLabel: "Apply 1.4mm Fillet",
      actionKey: "add_fillet",
    });
  } else {
    recs.push({
      id: "edge_ok",
      domain: "topology",
      severity: "optimal",
      title: `Edge profile: ${remesh?.edgeProfile || "smooth"} (${bevel.toFixed(1)} mm)`,
      detail: "Explicit rim shaping propagates identically to 3D meshes, toolpaths, and STL/OBJ/3MF exports.",
    });
  }

  if (triangles < 5000) {
    recs.push({
      id: "mesh_coarse",
      domain: "topology",
      severity: "tune",
      title: `Low mesh density (${triangles.toLocaleString()} tris)`,
      detail: "Switch to Curvature Adaptive TopoMesh to pack smooth quads into the bowl lip and neck throat before STL export.",
      actionLabel: "Refine TopoMesh",
      actionKey: "auto_adaptive_mesh",
    });
  } else if (!remesh?.topoOverlay) {
    recs.push({
      id: "topo_tip",
      domain: "topology",
      severity: "optimal",
      title: `Watertight mesh ready (${triangles.toLocaleString()} tris)`,
      detail: "Toggle TopoMesh contour rings to inspect symmetry, rim flatness, and high-curvature transitions.",
      actionLabel: "Show Topo",
      actionKey: "enable_topomesh",
    });
  }

  // 5. Sanding, Stock Efficiency & Food-Safe Finish
  recs.push({
    id: "finish_guide",
    domain: "finish",
    severity: "optimal",
    title: `Finish: ${wood.recommendedFinishGrit}`,
    detail: `Est. ${fabMetrics.massGrams} g · ${fabMetrics.volumeCm3} cm³ (${fabMetrics.wastePct}% billet waste). ${wood.foodSafetyNote}`,
  });

  return recs;
}

/**
 * Generates a ultra-compact (~180 tokens), PII-redacted JSON + Markdown brief
 * ready to paste into any local/open-source AI agent (Ollama, LM Studio, CLI agent)
 * with zero API key required inside the app.
 */
export function buildCompactRedactedAgentBrief(input: LocalAdvisorInput): string {
  const wood = getWoodStructuralRecord(input.cncInput.woodId);
  const hank = evaluateHankinsonStrength(wood, input.grainAngleDeg);
  const payload = redactPrivateFields({
    app: "SpoonGym",
    units: "mm",
    part: {
      len: Math.round(input.params.overallLength || 220),
      bowlW: Math.round(input.params.bowlWidth || 46),
      bowlD: Math.round(input.params.bowlDepth || 14),
      handleT: Math.round(input.params.handleThickness || 12),
      volCm3: input.fabMetrics.volumeCm3,
      massG: input.fabMetrics.massGrams,
      wastePct: input.fabMetrics.wastePct,
    },
    wood: {
      species: wood.shortName,
      morMpa: hank.effMorMpa,
      moeGpa: hank.effMoeGpa,
      grainDeg: input.grainAngleDeg,
    },
    cam: {
      tool: `${input.cncInput.toolType}:${input.cncInput.toolDiameterMm}mm/${input.cncInput.flutes}F`,
      rpm: Math.round(input.cncInput.rpm),
      feedMmMin: Math.round(input.cncInput.feedMmMin),
      chipMm: Number(input.cncResult.effectiveChiploadMm.toFixed(4)),
      scallopUm: input.cncResult.scallopHeightUm,
      tabs: input.cncTabs?.enabled
        ? `${input.cncTabs.count}x ${input.cncTabs.style} ${input.cncTabs.widthMm}x${input.cncTabs.heightMm}mm`
        : "OFF",
    },
    mesh: {
      tris: input.triangles,
      mode: input.remesh?.mode || "uniform",
      edge: `${input.remesh?.edgeProfile || "smooth"}:${(input.remesh?.edgeBevelMm ?? 0).toFixed(1)}mm`,
    },
  });

  return [
    "# Local Woodcraft CNC Brief (Zero-PII)",
    JSON.stringify(payload),
    "Ask: Suggest concise improvements for strength, tear-out prevention, tab placement, and finish grit.",
  ].join("\n");
}
