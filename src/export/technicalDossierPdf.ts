import { jsPDF } from "jspdf";
import { DesignState } from "../types/design";
import { StressSimulationConfig, StressSimulationResult } from "../analysis/stressField3D";
import { StructuralOptimizationResult } from "../analysis/structuralOptimizer";
import { SpoonFabricationMetrics } from "../analysis/spoonFabricationMetrics";
import { CncCalculatorInput, CncCalculationResult } from "../analysis/cncMachiningCalculator";
import { evaluateHankinsonStrength } from "../geometry/grainFlow3D";
import { sanitizePlainText } from "../utils/securitySanitizer";

export interface TechnicalDossierPdfInput {
  design: DesignState;
  stressConfig: StressSimulationConfig;
  stressSim: StressSimulationResult;
  optimization: StructuralOptimizationResult;
  fabMetrics: SpoonFabricationMetrics;
  cncInput: CncCalculatorInput;
  cncResult: CncCalculationResult;
  viewportSnapshotDataUrl?: string | null;
}

const PAGE_W = 297;
const PAGE_H = 210;

// Architectural warm drafting vellum palette
const C = {
  paper: [251, 249, 246] as [number, number, number],
  card: [255, 254, 252] as [number, number, number],
  ink: [36, 29, 26] as [number, number, number],
  muted: [112, 99, 92] as [number, number, number],
  rule: [215, 207, 199] as [number, number, number],
  ruleDark: [84, 72, 66] as [number, number, number],
  terra: [138, 82, 65] as [number, number, number],
  terraSoft: [238, 226, 220] as [number, number, number],
  emerald: [15, 118, 110] as [number, number, number],
  emeraldSoft: [218, 242, 238] as [number, number, number],
  crimson: [190, 18, 60] as [number, number, number],
  sky: [2, 132, 199] as [number, number, number],
  amber: [180, 83, 9] as [number, number, number],
};

function sanitizeSlug(raw: string): string {
  return (
    String(raw || "spoongym_design")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 48) || "spoongym_design"
  );
}

function wrapLines(doc: jsPDF, text: string, maxW: number): string[] {
  return doc.splitTextToSize(text, maxW) as string[];
}

function drawDraftingFrame(
  doc: jsPDF,
  title: string,
  subtitle: string,
  pageNum: number,
  totalPages: number,
  projectName: string
): void {
  doc.setFillColor(...C.paper);
  doc.rect(0, 0, PAGE_W, PAGE_H, "F");

  // Crisp outer drafting frame
  doc.setDrawColor(...C.ruleDark);
  doc.setLineWidth(0.35);
  doc.rect(8, 8, PAGE_W - 16, PAGE_H - 16);

  // Subtle corner crop ticks
  doc.setDrawColor(...C.terra);
  doc.setLineWidth(0.5);
  doc.line(8, 13, 13, 8);
  doc.line(PAGE_W - 13, 8, PAGE_W - 8, 13);

  // Header band
  doc.setDrawColor(...C.rule);
  doc.setLineWidth(0.25);
  doc.line(8, 23, PAGE_W - 8, 23);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C.ink);
  doc.text(title, 13, 15.5);

  doc.setFont("courier", "normal");
  doc.setFontSize(6.6);
  doc.setTextColor(...C.muted);
  doc.text(subtitle, 13, 20);

  doc.setFont("courier", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...C.terra);
  doc.text(`SPOONGYM · ${projectName.toUpperCase().slice(0, 28)}`, PAGE_W - 13, 15.5, {
    align: "right",
  });
  doc.setFont("courier", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...C.muted);
  doc.text(`SHEET 0${pageNum} / 0${totalPages}  ·  UNITS: MM / MPA / N / G`, PAGE_W - 13, 20, {
    align: "right",
  });

  // Footer band
  doc.setDrawColor(...C.rule);
  doc.line(8, PAGE_H - 15, PAGE_W - 8, PAGE_H - 15);
  doc.setFont("courier", "normal");
  doc.setFontSize(6);
  doc.setTextColor(...C.muted);
  doc.text(
    "SpoonGym — Generative spoon generator  |  Local-first open source (MIT)  |  0 API keys · 0 cloud uploads",
    13,
    PAGE_H - 10.6
  );
  doc.text(new Date().toISOString().slice(0, 16).replace("T", " ") + " UTC", PAGE_W - 13, PAGE_H - 10.6, {
    align: "right",
  });
}

function drawCard(doc: jsPDF, x: number, y: number, w: number, h: number, label?: string): void {
  doc.setFillColor(...C.card);
  doc.setDrawColor(...C.rule);
  doc.setLineWidth(0.25);
  doc.roundedRect(x, y, w, h, 1.5, 1.5, "FD");
  if (label) {
    doc.setFont("courier", "bold");
    doc.setFontSize(6.3);
    doc.setTextColor(...C.terra);
    doc.text(label.toUpperCase(), x + 3.5, y + 5);
    doc.setDrawColor(...C.rule);
    doc.setLineWidth(0.18);
    doc.line(x + 3.5, y + 6.8, x + w - 3.5, y + 6.8);
  }
}

function drawFloatingCallout(
  doc: jsPDF,
  anchorX: number,
  anchorY: number,
  boxX: number,
  boxY: number,
  title: string,
  value: string,
  detail: string,
  align: "left" | "right" = "left",
  accent: [number, number, number] = C.terra
): void {
  const bw = 50;
  const bh = 13.5;
  const bx = align === "right" ? boxX - bw : boxX;
  const elbowX = align === "right" ? bx + bw + 3 : bx - 3;
  const midY = boxY + bh * 0.5;

  // Leader line
  doc.setDrawColor(...accent);
  doc.setLineWidth(0.28);
  doc.line(anchorX, anchorY, elbowX, midY);
  doc.line(elbowX, midY, align === "right" ? bx + bw : bx, midY);

  // Anchor dot on spoon
  doc.setFillColor(...accent);
  doc.circle(anchorX, anchorY, 0.9, "F");
  doc.setDrawColor(...C.card);
  doc.setLineWidth(0.2);
  doc.circle(anchorX, anchorY, 1.25, "S");

  // Clean architectural floating callout card
  doc.setFillColor(...C.card);
  doc.setDrawColor(...C.ruleDark);
  doc.setLineWidth(0.22);
  doc.roundedRect(bx, boxY, bw, bh, 1, 1, "FD");
  doc.setFillColor(...accent);
  doc.rect(bx, boxY, 1.1, bh, "F");

  doc.setFont("courier", "bold");
  doc.setFontSize(5.5);
  doc.setTextColor(...C.muted);
  doc.text(title.toUpperCase(), bx + 2.8, boxY + 3.8);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.2);
  doc.setTextColor(...C.ink);
  doc.text(value, bx + 2.8, boxY + 8.3);

  doc.setFont("courier", "normal");
  doc.setFontSize(5.3);
  doc.setTextColor(...C.muted);
  doc.text(detail, bx + 2.8, boxY + 11.7);
}

/**
 * Generates and downloads a 4-page architectural technical PDF engineering dossier
 * containing floating annotated views, bending/Pareto graphs, structural optimization
 * comparison, materials engineering, documented historic uses, and CNC setup specs.
 */
export function downloadTechnicalDossierPdf(input: TechnicalDossierPdfInput): void {
  const {
    design,
    stressConfig,
    stressSim,
    optimization,
    fabMetrics,
    cncInput,
    cncResult,
    viewportSnapshotDataUrl,
  } = input;

  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const totalPages = 4;
  const projectName = sanitizePlainText(design.name || "Untitled Spoon", 48);
  const p = design.parameters;
  const L = Math.max(80, p.overallLength || 220);
  const bW = Math.max(20, p.bowlWidth || 46);
  const bL = Math.max(25, p.bowlLength || 68);
  const bD = Math.max(4, p.bowlDepth || 14);
  const nW = Math.max(8, p.neckWidth || 14);
  const hW = Math.max(10, p.handleWidth || 20);
  const hT = Math.max(4, p.handleThickness || 12);
  const wood = optimization.wood;
  const opt = optimization;
  const remesh = p.sculptState?.remesh;
  const tabs = p.cncTabs;

  // =========================================================================
  // PAGE 1 — EXECUTIVE ANNOTATED HERO VIEW & FLOATING FABRICATION CALLOUTS
  // =========================================================================
  drawDraftingFrame(
    doc,
    "STRUCTURAL & FABRICATION DOSSIER",
    `${opt.useCaseProfile.label.toUpperCase()}  ·  ${wood.name.toUpperCase()} (${wood.botanicalName})  ·  STRATEGY: ${opt.config.strategy.replace("_", " ").toUpperCase()}`,
    1,
    totalPages,
    projectName
  );

  // Subtle architectural grid behind hero zone
  const hzX = 68;
  const hzY = 30;
  const hzW = 161;
  const hzH = 122;
  drawCard(doc, hzX, hzY, hzW, hzH);
  doc.setDrawColor(238, 232, 226);
  doc.setLineWidth(0.14);
  for (let gx = hzX + 10; gx < hzX + hzW; gx += 10) {
    doc.line(gx, hzY + 1, gx, hzY + hzH - 1);
  }
  for (let gy = hzY + 10; gy < hzY + hzH; gy += 10) {
    doc.line(hzX + 1, gy, hzX + hzW - 1, gy);
  }

  // Embed live 3D snapshot inside hero frame (or fallback clean vector silhouette)
  let usedSnapshot = false;
  if (viewportSnapshotDataUrl && viewportSnapshotDataUrl.startsWith("data:image/")) {
    try {
      doc.addImage(viewportSnapshotDataUrl, "PNG", hzX + 3, hzY + 3, hzW - 6, hzH - 6, undefined, "FAST");
      usedSnapshot = true;
    } catch {
      usedSnapshot = false;
    }
  }
  if (!usedSnapshot) {
    // Clean stylized mineral silhouette fallback centered in hero frame
    const cx = hzX + hzW / 2;
    const cy = hzY + hzH / 2;
    const sc = Math.min((hzW - 24) / L, (hzH - 36) / bW);
    const sx = (mm: number) => cx - (L * sc) / 2 + mm * sc;
    doc.setFillColor(...C.terraSoft);
    doc.setDrawColor(...C.ink);
    doc.setLineWidth(0.5);
    doc.ellipse(sx(bL * 0.45), cy, (bL * 0.5) * sc, (bW * 0.5) * sc, "FD");
    doc.line(sx(bL * 0.85), cy - (nW * 0.5) * sc, sx(L * 0.94), cy - (hW * 0.42) * sc);
    doc.line(sx(bL * 0.85), cy + (nW * 0.5) * sc, sx(L * 0.94), cy + (hW * 0.42) * sc);
    doc.setFont("courier", "italic");
    doc.setFontSize(6.5);
    doc.setTextColor(...C.muted);
    doc.text("Vector Blueprint Preview", cx, hzY + hzH - 6, { align: "center" });
  }

  // Small caption bar inside bottom of hero frame
  doc.setFillColor(251, 249, 246);
  doc.rect(hzX + 4, hzY + hzH - 10, hzW - 8, 6.5, "F");
  doc.setFont("courier", "bold");
  doc.setFontSize(5.8);
  doc.setTextColor(...C.ink);
  doc.text(
    `HERO VIEW · ${usedSnapshot ? "LIVE 3D RENDER" : "ORTHO PREVIEW"} · GRAIN ${stressConfig.grainAngleDeg >= 0 ? "+" : ""}${Math.round(stressConfig.grainAngleDeg)}° · LOAD ${stressConfig.loadN} N @ ${stressConfig.loadPosition.replace("_", " ").toUpperCase()}`,
    hzX + hzW / 2,
    hzY + hzH - 5.8,
    { align: "center" }
  );

  // Floating Leader Annotations — LEFT FLANK
  drawFloatingCallout(
    doc,
    hzX + 34,
    hzY + 50,
    13,
    30,
    "Overall Envelope",
    `${Math.round(L)} × ${Math.round(bW)} × ${Math.round(bD + hT * 0.6)} mm`,
    `Bowl L ${Math.round(bL)} · Depth ${bD.toFixed(1)} mm`,
    "left",
    C.terra
  );
  drawFloatingCallout(
    doc,
    hzX + 56,
    hzY + 62,
    13,
    49,
    "Neck Section (Critical)",
    `${nW.toFixed(1)} × ${hT.toFixed(1)} mm`,
    `Inertia Ixx ${opt.before.neckInertiaMm4} → ${opt.after.neckInertiaMm4} mm⁴`,
    "left",
    C.crimson
  );
  drawFloatingCallout(
    doc,
    hzX + 44,
    hzY + 75,
    13,
    68,
    "Peak Bending Stress",
    `${stressSim.peakVonMisesMpa.toFixed(1)} MPa`,
    `Allowable ${stressSim.allowableMpa} MPa · Defl δ ${stressSim.maxDeflectionMm.toFixed(2)} mm`,
    "left",
    opt.before.minSafetyFactor >= stressConfig.targetSafetyFactor ? C.emerald : C.crimson
  );
  drawFloatingCallout(
    doc,
    hzX + 48,
    hzY + 86,
    13,
    87,
    "Safety Factor",
    `${opt.before.minSafetyFactor.toFixed(2)}× → ${opt.after.minSafetyFactor.toFixed(2)}×`,
    `Target ≥ ${stressConfig.targetSafetyFactor.toFixed(1)}× (${opt.delta.safetyPct >= 0 ? "+" : ""}${opt.delta.safetyPct}%)`,
    "left",
    opt.after.minSafetyFactor >= stressConfig.targetSafetyFactor ? C.emerald : C.amber
  );
  drawFloatingCallout(
    doc,
    hzX + 60,
    hzY + 99,
    13,
    106,
    "Holes & Relief Strategy",
    `${opt.after.holeCount} cutout(s) · ${opt.after.patternLabel}`,
    `Rim edge: ${remesh?.edgeProfile || "smooth"} ${(remesh?.edgeBevelMm ?? 0).toFixed(1)} mm`,
    "left",
    C.sky
  );
  drawFloatingCallout(
    doc,
    hzX + 70,
    hzY + 111,
    13,
    125,
    "CNC Holding Tabs",
    tabs?.enabled ? `${tabs.count} tabs · ${tabs.style === "ramped_3d" ? "3D Ramp" : "Square"}` : "Disabled",
    tabs?.enabled ? `W ${tabs.widthMm} mm · H ${tabs.heightMm} mm` : "Vacuum / fixture hold",
    "left",
    C.terra
  );

  // Floating Leader Annotations — RIGHT FLANK
  drawFloatingCallout(
    doc,
    hzX + hzW - 38,
    hzY + 46,
    PAGE_W - 13,
    30,
    "Volume & Bowl Capacity",
    `${fabMetrics.volumeCm3} cm³ · ${fabMetrics.bowlCapacityMl} mL`,
    `Surface Area ${fabMetrics.surfaceAreaCm2} cm²`,
    "right",
    C.terra
  );
  drawFloatingCallout(
    doc,
    hzX + hzW - 44,
    hzY + 58,
    PAGE_W - 13,
    49,
    "Mass & Waste Efficiency",
    `${opt.before.massGrams} g → ${opt.after.massGrams} g`,
    `Stock waste ${fabMetrics.wastePct}% (${opt.delta.massPct >= 0 ? "+" : ""}${opt.delta.massPct}%)`,
    "right",
    C.emerald
  );
  drawFloatingCallout(
    doc,
    hzX + hzW - 48,
    hzY + 72,
    PAGE_W - 13,
    68,
    "Wood & Grain Angle",
    `${wood.shortName} · ${stressConfig.grainAngleDeg >= 0 ? "+" : ""}${Math.round(stressConfig.grainAngleDeg)}°`,
    `MOR ${stressSim.grainStrength.effMorMpa} MPa (${Math.round(stressSim.grainStrength.retentionPct)}% ret.)`,
    "right",
    C.amber
  );
  drawFloatingCallout(
    doc,
    hzX + hzW - 42,
    hzY + 86,
    PAGE_W - 13,
    87,
    "Ashby Material Indices",
    `√E/ρ ${opt.after.ashbyStiffnessIndex}  |  σ^(2/3)/ρ ${opt.after.ashbyStrengthIndex}`,
    `Density ${wood.densityKgM3} kg/m³ · Janka ${wood.jankaLbf} lbf`,
    "right",
    C.sky
  );
  drawFloatingCallout(
    doc,
    hzX + hzW - 34,
    hzY + 98,
    PAGE_W - 13,
    106,
    "CNC Billet & Cycle Est.",
    `${fabMetrics.stockDimsMm.l}×${fabMetrics.stockDimsMm.w}×${fabMetrics.stockDimsMm.h} mm`,
    `${cncResult.estTotalMinutes.toFixed(1)} min total · Scallop ${cncResult.scallopHeightUm} µm`,
    "right",
    C.terra
  );
  drawFloatingCallout(
    doc,
    hzX + hzW - 30,
    hzY + 111,
    PAGE_W - 13,
    125,
    "TopoMesh Resolution",
    `${remesh?.segmentsX || 96}×${remesh?.segmentsRadial || 44} (${remesh?.mode || "uniform"})`,
    `Fairing ${remesh?.smoothPasses ?? 0}× · Rim lock ${remesh?.preserveRim !== false ? "ON" : "OFF"}`,
    "right",
    C.ruleDark
  );

  // Bottom Executive Summary Strip
  const kpiY = 158;
  const kpiH = 31;
  drawCard(doc, 13, kpiY, 271, kpiH, "Executive Optimization Insights & Design Strategy");

  const kpiCols = [
    { label: "WEIGHT Δ", value: `${opt.delta.massPct >= 0 ? "+" : ""}${opt.delta.massPct}%`, sub: `${opt.before.massGrams}→${opt.after.massGrams} g` },
    { label: "STRESS Δ", value: `${opt.delta.stressPct >= 0 ? "+" : ""}${opt.delta.stressPct}%`, sub: `${opt.before.peakStressMpa}→${opt.after.peakStressMpa} MPa` },
    { label: "SAFETY FACTOR", value: `${opt.after.minSafetyFactor.toFixed(2)}×`, sub: `target ${stressConfig.targetSafetyFactor.toFixed(1)}×` },
    { label: "STIFFNESS / G", value: `${opt.delta.stiffnessPerGramPct >= 0 ? "+" : ""}${opt.delta.stiffnessPerGramPct}%`, sub: `${opt.after.stiffnessToWeight} mm⁴/g` },
  ];
  kpiCols.forEach((k, i) => {
    const x = 17 + i * 40;
    doc.setFont("courier", "bold");
    doc.setFontSize(5.5);
    doc.setTextColor(...C.muted);
    doc.text(k.label, x, kpiY + 13);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(...C.ink);
    doc.text(k.value, x, kpiY + 20.5);
    doc.setFont("courier", "normal");
    doc.setFontSize(5.6);
    doc.setTextColor(...C.terra);
    doc.text(k.sub, x, kpiY + 25.5);
  });

  doc.setDrawColor(...C.rule);
  doc.line(176, kpiY + 9, 176, kpiY + kpiH - 3);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.4);
  doc.setTextColor(...C.ink);
  const insightLines = wrapLines(doc, opt.insights.slice(0, 3).join("  •  "), 102);
  doc.text(insightLines.slice(0, 4), 180, kpiY + 12.5);

  // =========================================================================
  // PAGE 2 — ORTHOGRAPHIC MULTI-VIEW BLUEPRINTS & CROSS-SECTIONS
  // =========================================================================
  doc.addPage();
  drawDraftingFrame(
    doc,
    "ORTHOGRAPHIC BLUEPRINTS & DEFLECTED PROFILE",
    "TOP PLAN (XY) WITH CNC REGISTRATION PINS  ·  SIDE ELEVATION (XZ) WITH ELASTIC BENDING CURVE  ·  CROSS-SECTIONS",
    2,
    totalPages,
    projectName
  );

  // Card A: Top Plan View (XY)
  drawCard(doc, 13, 29, 180, 96, "Top Plan View (XY) — Stock Billet, Dowel Pins & Perforation Layout");
  const tpX = 103;
  const tpY = 78;
  const stockL = fabMetrics.stockDimsMm.l;
  const stockW = fabMetrics.stockDimsMm.w;
  const tpScale = Math.min(148 / Math.max(L, stockL), 58 / Math.max(bW, stockW));
  const mapTopX = (xMm: number) => tpX - (L * tpScale) / 2 + xMm * tpScale;
  const mapTopY = (yMm: number) => tpY + yMm * tpScale;

  // CNC Stock Billet dashed rectangle
  const bilX0 = tpX - (stockL * tpScale) / 2;
  const bilY0 = tpY - (stockW * tpScale) / 2;
  doc.setDrawColor(...C.terra);
  doc.setLineWidth(0.28);
  doc.setLineDashPattern([2, 1.5], 0);
  doc.rect(bilX0, bilY0, stockL * tpScale, stockW * tpScale);
  doc.setLineDashPattern([], 0);

  // 4 Asymmetric Registration Pins
  const pins = [
    { x: bilX0 + 4, y: bilY0 + 4, label: "PIN-1" },
    { x: bilX0 + stockL * tpScale - 4, y: bilY0 + 4, label: "PIN-2" },
    { x: bilX0 + 4, y: bilY0 + stockW * tpScale - 4, label: "PIN-3" },
    { x: bilX0 + stockL * tpScale - 11, y: bilY0 + stockW * tpScale - 4, label: "PIN-4" },
  ];
  pins.forEach((pin) => {
    doc.setFillColor(...C.terra);
    doc.circle(pin.x, pin.y, 1.1, "F");
    doc.setFont("courier", "bold");
    doc.setFontSize(4.8);
    doc.setTextColor(...C.terra);
    doc.text(pin.label, pin.x + 1.8, pin.y + 1.4);
  });

  // Spoon Top Outline from stressSim stations
  const topPts = stressSim.stations;
  doc.setDrawColor(...C.ink);
  doc.setFillColor(242, 236, 230);
  doc.setLineWidth(0.45);
  const topPath: Array<[number, number]> = [];
  topPts.forEach((st) => topPath.push([mapTopX(st.x), mapTopY(-st.widthMm / 2)]));
  for (let i = topPts.length - 1; i >= 0; i--) {
    topPath.push([mapTopX(topPts[i].x), mapTopY(topPts[i].widthMm / 2)]);
  }
  if (topPath.length > 3) {
    doc.moveTo(topPath[0][0], topPath[0][1]);
    for (let i = 1; i < topPath.length; i++) doc.lineTo(topPath[i][0], topPath[i][1]);
    doc.close();
    doc.fillStroke();
  }

  // Centerline axis
  doc.setDrawColor(...C.muted);
  doc.setLineWidth(0.18);
  doc.setLineDashPattern([1.6, 1.2], 0);
  doc.line(bilX0 - 3, tpY, bilX0 + stockL * tpScale + 3, tpY);
  doc.setLineDashPattern([], 0);

  // Proposed / active perforations rendered in plan view
  const activeHoles = (opt.optimizedParams.customPerforations || p.customPerforations || []).filter(
    (h) => h.enabled
  );
  activeHoles.forEach((h) => {
    const count = h.pattern === "linear_x" ? Math.max(1, h.patternCount || 1) : 1;
    for (let k = 0; k < count; k++) {
      const offset = count > 1 ? (k - (count - 1) / 2) * (h.patternSpacing || 16) : 0;
      const hx = mapTopX(h.center.x + offset);
      const hy = mapTopY(h.center.y);
      doc.setFillColor(...C.paper);
      doc.setDrawColor(...C.sky);
      doc.setLineWidth(0.32);
      if (h.shapeType === "slot" || h.shapeType === "rectangle") {
        doc.ellipse(hx, hy, (h.width * 0.5) * tpScale, (h.height * 0.5) * tpScale, "FD");
      } else {
        doc.circle(hx, hy, Math.max(0.8, h.radius * tpScale), "FD");
      }
    }
  });

  // Holding tab markers around outline
  if (tabs?.enabled) {
    const tCount = Math.max(2, Math.min(8, tabs.count || 4));
    for (let ti = 0; ti < tCount; ti++) {
      const idx = Math.floor(((ti + 0.5) / tCount) * (topPts.length - 1));
      const st = topPts[idx];
      const side = ti % 2 === 0 ? -1 : 1;
      const tx = mapTopX(st.x);
      const ty = mapTopY((side * st.widthMm) / 2);
      doc.setFillColor(...C.amber);
      doc.rect(tx - 1.4, ty - 0.8, 2.8, 1.6, "F");
    }
  }

  // Overall dimension line below stock
  const dimY = bilY0 + stockW * tpScale + 9;
  doc.setDrawColor(...C.ink);
  doc.setLineWidth(0.2);
  doc.line(mapTopX(0), dimY, mapTopX(L), dimY);
  doc.line(mapTopX(0), dimY - 1.5, mapTopX(0), dimY + 1.5);
  doc.line(mapTopX(L), dimY - 1.5, mapTopX(L), dimY + 1.5);
  doc.setFont("courier", "bold");
  doc.setFontSize(6.2);
  doc.setTextColor(...C.ink);
  doc.text(`OVERALL LENGTH ${Math.round(L)} mm  (STOCK ${stockL}×${stockW} mm)`, tpX, dimY + 3.5, {
    align: "center",
  });

  // Legend
  doc.setFont("courier", "normal");
  doc.setFontSize(5.4);
  doc.setTextColor(...C.muted);
  doc.text("Blue = Neutral-Axis Cutouts   |   Amber = CNC Holding Tabs   |   Terracotta = Stock & Flip Dowel Pins", 18, 121);

  // Card B: Cross-Section Bowtie Panel (Right of Top Plan)
  drawCard(doc, 198, 29, 86, 96, "Critical Cross-Section & Stress Bowtie");
  const sec = stressSim.activeSection;
  const scx = 241;
  const scy = 66;
  const sMaxW = 54;
  const sMaxH = 22;
  const swDraw = Math.max(16, Math.min(sMaxW, sec.effectiveWidthMm * 1.15));
  const shDraw = Math.max(6, Math.min(sMaxH, sec.thicknessMm * 1.45));

  // Cross section outline
  doc.setFillColor(...C.terraSoft);
  doc.setDrawColor(...C.ink);
  doc.setLineWidth(0.42);
  doc.ellipse(scx, scy, swDraw * 0.5, shDraw * 0.5, "FD");
  // Neutral Axis
  doc.setDrawColor(...C.muted);
  doc.setLineDashPattern([1.5, 1.2], 0);
  doc.line(scx - 36, scy, scx + 36, scy);
  doc.setLineDashPattern([], 0);
  doc.setFont("courier", "bold");
  doc.setFontSize(5.2);
  doc.setTextColor(...C.muted);
  doc.text("NA", scx - 37, scy - 1);

  // Tension / Compression Bowtie below section
  const bowX = scx;
  const bowY = 98;
  const bowH = 14;
  const bowW = Math.min(26, Math.max(9, (sec.bendingStressMpa / Math.max(12, stressSim.allowableMpa * 1.4)) * 22));
  doc.setFillColor(254, 226, 226);
  doc.setDrawColor(...C.crimson);
  doc.setLineWidth(0.3);
  doc.triangle(bowX, bowY, bowX + bowW, bowY - bowH, bowX, bowY - bowH, "FD");
  doc.setFillColor(224, 242, 254);
  doc.setDrawColor(...C.sky);
  doc.triangle(bowX, bowY, bowX - bowW, bowY + bowH, bowX, bowY + bowH, "FD");

  doc.setFont("courier", "bold");
  doc.setFontSize(5.4);
  doc.setTextColor(...C.crimson);
  doc.text(`+σ Tension ${sec.maxTensionMpa.toFixed(1)} MPa`, bowX + 3, bowY - bowH + 3.5);
  doc.setTextColor(...C.sky);
  doc.text(`-σ Comp ${Math.abs(sec.maxCompressionMpa).toFixed(1)} MPa`, bowX - 3, bowY + bowH - 1.5, {
    align: "right",
  });
  doc.setTextColor(...C.ink);
  doc.setFontSize(5.6);
  doc.text(
    `x=${sec.x.toFixed(0)}mm (${sec.zone}) · b=${sec.effectiveWidthMm.toFixed(1)} × t=${sec.thicknessMm.toFixed(1)}mm · Z=${sec.sectionModulusZMm3.toFixed(0)}mm³`,
    scx,
    120,
    { align: "center" }
  );

  // Card C: Side Elevation Profile (XZ) with Deflected Elastic Bending Curve
  drawCard(doc, 13, 130, 271, 59, "Side Elevation (XZ) — Undeformed Spine vs. Exaggerated Elastic Bending Curve");
  const seX0 = 30;
  const seW = 236;
  const seYBase = 160;
  const seScaleX = seW / L;
  const seScaleY = 1.45;
  const deflExag = Math.max(4, Math.min(18, stressConfig.deflectionScale || 8)) * 0.45;

  // Axis reference
  doc.setDrawColor(...C.rule);
  doc.setLineWidth(0.2);
  doc.line(seX0, seYBase, seX0 + seW, seYBase);

  // Undeformed side envelope
  doc.setDrawColor(...C.ink);
  doc.setLineWidth(0.45);
  doc.moveTo(seX0 + topPts[0].x * seScaleX, seYBase - topPts[0].yTop * seScaleY);
  for (let i = 1; i < topPts.length; i++) {
    doc.lineTo(seX0 + topPts[i].x * seScaleX, seYBase - topPts[i].yTop * seScaleY);
  }
  doc.stroke();
  doc.setDrawColor(...C.muted);
  doc.setLineWidth(0.32);
  doc.moveTo(seX0 + topPts[0].x * seScaleX, seYBase - topPts[0].yBottom * seScaleY);
  for (let i = 1; i < topPts.length; i++) {
    doc.lineTo(seX0 + topPts[i].x * seScaleX, seYBase - topPts[i].yBottom * seScaleY);
  }
  doc.stroke();

  // Deflected elastic curve (dashed terracotta)
  doc.setDrawColor(...C.crimson);
  doc.setLineWidth(0.42);
  doc.setLineDashPattern([2.2, 1.4], 0);
  doc.moveTo(
    seX0 + topPts[0].x * seScaleX,
    seYBase - (topPts[0].yTop + topPts[0].deflectionMm * deflExag * 0.35) * seScaleY
  );
  for (let i = 1; i < topPts.length; i++) {
    const midY = (topPts[i].yTop + topPts[i].yBottom) * 0.5;
    doc.lineTo(
      seX0 + topPts[i].x * seScaleX,
      seYBase - (midY + topPts[i].deflectionMm * deflExag * 0.35) * seScaleY
    );
  }
  doc.stroke();
  doc.setLineDashPattern([], 0);

  // Load Vector Arrow
  const loadX = seX0 + stressSim.base.loadPositionMm * seScaleX;
  doc.setDrawColor(...C.crimson);
  doc.setLineWidth(0.5);
  doc.line(loadX, 140, loadX, 152);
  doc.triangle(loadX, 154, loadX - 1.5, 150.5, loadX + 1.5, 150.5, "F");
  doc.setFont("courier", "bold");
  doc.setFontSize(5.8);
  doc.setTextColor(...C.crimson);
  doc.text(`LOAD F = ${stressConfig.loadN} N`, loadX + 3, 143);

  // Fulcrum triangle marker
  const fulcX = seX0 + stressSim.base.fulcrumPositionMm * seScaleX;
  doc.setFillColor(...C.emerald);
  doc.triangle(fulcX, seYBase + 6, fulcX - 2.6, seYBase + 11, fulcX + 2.6, seYBase + 11, "F");
  doc.setFont("courier", "bold");
  doc.setFontSize(5.4);
  doc.setTextColor(...C.emerald);
  doc.text("FULCRUM", fulcX, seYBase + 15.5, { align: "center" });

  doc.setFont("courier", "normal");
  doc.setFontSize(5.5);
  doc.setTextColor(...C.muted);
  doc.text(
    `Peak elastic deflection δ_max = ${stressSim.maxDeflectionMm.toFixed(2)} mm (shown visually amplified)  ·  Optimized δ_max = ${opt.after.maxDeflectionMm.toFixed(2)} mm`,
    seX0,
    184.5
  );

  // =========================================================================
  // PAGE 3 — BENDING GRAPHS & THICKNESS VS WEIGHT OPTIMIZATION
  // =========================================================================
  doc.addPage();
  drawDraftingFrame(
    doc,
    "BENDING SIMULATION & THICKNESS-VS-WEIGHT OPTIMIZATION",
    "EULER-BERNOULLI σ(x) / M(x) CURVES  ·  BEFORE VS AFTER DEFLECTION  ·  PARETO TRADE-OFF CURVE",
    3,
    totalPages,
    projectName
  );

  // Chart 1: Longitudinal Stress σ(x) & Bending Moment M(x)
  drawCard(doc, 13, 29, 132, 74, "Longitudinal Stress σ(x) & Bending Moment M(x)");
  const g1x = 24;
  const g1y = 42;
  const g1w = 114;
  const g1h = 50;
  const sMax = Math.max(stressSim.allowableMpa * 1.25, stressSim.peakVonMisesMpa * 1.1, 14);
  const mMax = Math.max(stressSim.maxMomentNmm * 1.1, 100);
  doc.setDrawColor(...C.ruleDark);
  doc.setLineWidth(0.25);
  doc.line(g1x, g1y, g1x, g1y + g1h);
  doc.line(g1x, g1y + g1h, g1x + g1w, g1y + g1h);
  // Allowable dashed line
  const aY = g1y + g1h * (1 - Math.min(1, stressSim.allowableMpa / sMax));
  doc.setDrawColor(...C.crimson);
  doc.setLineDashPattern([1.8, 1.3], 0);
  doc.line(g1x, aY, g1x + g1w, aY);
  doc.setLineDashPattern([], 0);
  doc.setFont("courier", "bold");
  doc.setFontSize(5);
  doc.setTextColor(...C.crimson);
  doc.text(`Allow ${stressSim.allowableMpa} MPa`, g1x + g1w - 1, aY - 1.2, { align: "right" });
  // Moment dashed sky
  doc.setDrawColor(...C.sky);
  doc.setLineWidth(0.35);
  doc.setLineDashPattern([1.5, 1.2], 0);
  doc.moveTo(g1x, g1y + g1h * (1 - Math.min(1, topPts[0].momentNmm / mMax)));
  for (let i = 1; i < topPts.length; i++) {
    doc.lineTo(
      g1x + topPts[i].u * g1w,
      g1y + g1h * (1 - Math.min(1, topPts[i].momentNmm / mMax))
    );
  }
  doc.stroke();
  doc.setLineDashPattern([], 0);
  // Baseline Stress solid ink
  doc.setDrawColor(...C.ink);
  doc.setLineWidth(0.5);
  doc.moveTo(g1x, g1y + g1h * (1 - Math.min(1, topPts[0].equivalentStressMpa / sMax)));
  for (let i = 1; i < topPts.length; i++) {
    doc.lineTo(
      g1x + topPts[i].u * g1w,
      g1y + g1h * (1 - Math.min(1, topPts[i].equivalentStressMpa / sMax))
    );
  }
  doc.stroke();
  // Optimized Stress solid emerald
  const optPts = opt.optimizedSim.stations;
  doc.setDrawColor(...C.emerald);
  doc.setLineWidth(0.45);
  doc.moveTo(g1x, g1y + g1h * (1 - Math.min(1, optPts[0].equivalentStressMpa / sMax)));
  for (let i = 1; i < optPts.length; i++) {
    doc.lineTo(
      g1x + optPts[i].u * g1w,
      g1y + g1h * (1 - Math.min(1, optPts[i].equivalentStressMpa / sMax))
    );
  }
  doc.stroke();
  doc.setFont("courier", "normal");
  doc.setFontSize(5);
  doc.setTextColor(...C.muted);
  doc.text("Bowl", g1x, g1y + g1h + 4);
  doc.text("Neck", g1x + g1w * 0.48, g1y + g1h + 4, { align: "center" });
  doc.text("Handle Tail", g1x + g1w, g1y + g1h + 4, { align: "right" });
  doc.text("Ink: Current σ  ·  Green: Optimized σ  ·  Blue Dash: M(x)", g1x, g1y + g1h + 8.5);

  // Chart 2: Thickness vs Weight Pareto Trade-Off Curve
  drawCard(doc, 152, 29, 132, 74, "Thickness vs. Weight & Safety Factor Pareto Curve");
  const pPoints = opt.paretoPoints;
  const g2x = 164;
  const g2y = 42;
  const g2w = 112;
  const g2h = 50;
  const minMass = Math.min(...pPoints.map((pt) => pt.massGrams)) * 0.9;
  const maxMass = Math.max(...pPoints.map((pt) => pt.massGrams)) * 1.08;
  const maxSf = Math.max(...pPoints.map((pt) => pt.minSafetyFactor), stressConfig.targetSafetyFactor * 1.25, 3);
  doc.setDrawColor(...C.ruleDark);
  doc.setLineWidth(0.25);
  doc.line(g2x, g2y, g2x, g2y + g2h);
  doc.line(g2x, g2y + g2h, g2x + g2w, g2y + g2h);
  const mapPX = (m: number) => g2x + ((m - minMass) / Math.max(1, maxMass - minMass)) * g2w;
  const mapPY = (sf: number) => g2y + g2h * (1 - Math.min(1, sf / maxSf));

  // Target SF horizontal line
  const tsfY = mapPY(stressConfig.targetSafetyFactor);
  doc.setDrawColor(...C.amber);
  doc.setLineDashPattern([1.6, 1.3], 0);
  doc.line(g2x, tsfY, g2x + g2w, tsfY);
  doc.setLineDashPattern([], 0);
  doc.setFont("courier", "bold");
  doc.setFontSize(4.9);
  doc.setTextColor(...C.amber);
  doc.text(`Target SF ${stressConfig.targetSafetyFactor.toFixed(1)}×`, g2x + 2, tsfY - 1.2);

  // Pareto polyline
  doc.setDrawColor(...C.terra);
  doc.setLineWidth(0.45);
  if (pPoints.length > 1) {
    doc.moveTo(mapPX(pPoints[0].massGrams), mapPY(pPoints[0].minSafetyFactor));
    for (let i = 1; i < pPoints.length; i++) {
      doc.lineTo(mapPX(pPoints[i].massGrams), mapPY(pPoints[i].minSafetyFactor));
    }
    doc.stroke();
  }
  pPoints.forEach((pt) => {
    const px = mapPX(pt.massGrams);
    const py = mapPY(pt.minSafetyFactor);
    if (pt.isOptimal) {
      doc.setFillColor(...C.emerald);
      doc.circle(px, py, 2.0, "F");
      doc.setFont("courier", "bold");
      doc.setFontSize(5);
      doc.setTextColor(...C.emerald);
      doc.text(`OPT ${pt.thicknessMm}mm`, px, py - 2.8, { align: "center" });
    } else if (pt.isCurrent) {
      doc.setFillColor(...C.crimson);
      doc.circle(px, py, 1.6, "F");
      doc.setFont("courier", "bold");
      doc.setFontSize(4.7);
      doc.setTextColor(...C.crimson);
      doc.text("CUR", px, py + 4.2, { align: "center" });
    } else {
      doc.setFillColor(...C.ink);
      doc.circle(px, py, 0.9, "F");
    }
  });
  doc.setFont("courier", "normal");
  doc.setFontSize(5);
  doc.setTextColor(...C.muted);
  doc.text(`${minMass.toFixed(0)} g`, g2x, g2y + g2h + 4);
  doc.text(`${maxMass.toFixed(0)} g`, g2x + g2w, g2y + g2h + 4, { align: "right" });
  doc.text("Mass (g) →  vs  Min Safety Factor (×)", g2x + g2w / 2, g2y + g2h + 8.5, { align: "center" });

  // Bottom Row: Before vs After Comparison Table + Strategy Explanation
  drawCard(doc, 13, 108, 160, 81, "Before vs. After Structural Optimization Matrix");
  const rows: Array<[string, string, string, string]> = [
    ["Metric", "Current", "Optimized", "Delta"],
    ["Mass (g)", `${opt.before.massGrams}`, `${opt.after.massGrams}`, `${opt.delta.massPct >= 0 ? "+" : ""}${opt.delta.massPct}%`],
    ["Volume (cm³)", `${opt.before.volumeCm3}`, `${opt.after.volumeCm3}`, "—"],
    ["Handle Thickness (mm)", `${opt.before.handleThicknessMm}`, `${opt.after.handleThicknessMm}`, `${(opt.after.handleThicknessMm - opt.before.handleThicknessMm).toFixed(1)} mm`],
    ["Neck Width (mm)", `${opt.before.neckWidthMm}`, `${opt.after.neckWidthMm}`, `${(opt.after.neckWidthMm - opt.before.neckWidthMm).toFixed(1)} mm`],
    ["Wall Thickness (mm)", `${opt.before.wallThicknessMm}`, `${opt.after.wallThicknessMm}`, `${(opt.after.wallThicknessMm - opt.before.wallThicknessMm).toFixed(1)} mm`],
    ["Peak Von Mises (MPa)", `${opt.before.peakStressMpa}`, `${opt.after.peakStressMpa}`, `${opt.delta.stressPct >= 0 ? "+" : ""}${opt.delta.stressPct}%`],
    ["Min Safety Factor", `${opt.before.minSafetyFactor.toFixed(2)}×`, `${opt.after.minSafetyFactor.toFixed(2)}×`, `${opt.delta.safetyPct >= 0 ? "+" : ""}${opt.delta.safetyPct}%`],
    ["Max Deflection δ (mm)", `${opt.before.maxDeflectionMm.toFixed(2)}`, `${opt.after.maxDeflectionMm.toFixed(2)}`, `${opt.delta.deflectionPct >= 0 ? "+" : ""}${opt.delta.deflectionPct}%`],
    ["Neck Inertia Ixx (mm⁴)", `${opt.before.neckInertiaMm4}`, `${opt.after.neckInertiaMm4}`, "—"],
    ["Stiffness / Weight (mm⁴/g)", `${opt.before.stiffnessToWeight}`, `${opt.after.stiffnessToWeight}`, `${opt.delta.stiffnessPerGramPct >= 0 ? "+" : ""}${opt.delta.stiffnessPerGramPct}%`],
  ];
  const colXs = [18, 86, 117, 146];
  rows.forEach((r, idx) => {
    const ry = 122 + idx * 5.8;
    if (idx === 0) {
      doc.setFillColor(...C.terraSoft);
      doc.rect(16, ry - 4, 154, 5.4, "F");
      doc.setFont("courier", "bold");
      doc.setFontSize(6);
      doc.setTextColor(...C.ink);
    } else {
      if (idx % 2 === 0) {
        doc.setFillColor(248, 245, 241);
        doc.rect(16, ry - 4, 154, 5.4, "F");
      }
      doc.setFont("courier", "normal");
      doc.setFontSize(5.9);
      doc.setTextColor(...C.ink);
    }
    doc.text(r[0], colXs[0], ry);
    doc.text(r[1], colXs[1], ry);
    doc.setFont("courier", idx === 0 ? "bold" : "bold");
    doc.text(r[2], colXs[2], ry);
    doc.text(r[3], colXs[3], ry);
  });

  // Right bottom card: Holes & Pattern Structural Rationale
  drawCard(doc, 178, 108, 106, 81, "Holes, Pattern & Strategy Rationale");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(...C.terra);
  doc.text("Perforation & Weight Strategy", 182, 121);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...C.ink);
  doc.text(wrapLines(doc, opt.holeStrategySummary, 98), 182, 125.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(...C.terra);
  doc.text("Surface Relief & Fiber Strategy", 182, 146);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...C.ink);
  doc.text(wrapLines(doc, opt.patternStrategySummary, 98), 182, 150.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.2);
  doc.setTextColor(...C.emerald);
  doc.text("Key Structural Notes", 182, 168);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.2);
  doc.setTextColor(...C.muted);
  doc.text(wrapLines(doc, opt.insights.join(" "), 98), 182, 172.5);

  // =========================================================================
  // PAGE 4 — MATERIALS ENGINEERING, HISTORIC USES & CNC FABRICATION SETUP
  // =========================================================================
  doc.addPage();
  drawDraftingFrame(
    doc,
    "MATERIALS ENGINEERING, HISTORIC LINEAGE & CNC SETUP",
    "USDA WOOD HANDBOOK PROPERTIES  ·  HANKINSON GRAIN-ANGLE CURVE  ·  DOCUMENTED TYPOLOGY  ·  3-AXIS FABRICATION",
    4,
    totalPages,
    projectName
  );

  // Top Left: Materials Engineering Card
  drawCard(doc, 13, 29, 132, 78, `Materials Engineering — ${wood.name} (${wood.botanicalName})`);
  const matRows = [
    ["Density / Janka", `${wood.densityKgM3} kg/m³  ·  ${wood.jankaLbf} lbf`],
    ["Elastic Modulus E_L", `${wood.moeLongGpa} GPa (eff. ${stressSim.youngsGpa} GPa)`],
    ["Shear Modulus G_LR", `${wood.shearModulusGpa} GPa`],
    ["Bending MOR", `${wood.morMpa} MPa (eff. ${stressSim.grainStrength.effMorMpa} MPa)`],
    ["Compression ∥ / Shear ∥", `${wood.compressiveParallelMpa} MPa  ·  ${wood.shearParallelMpa} MPa`],
    ["Ashby Specific Stiffness", `√E/ρ = ${opt.after.ashbyStiffnessIndex}`],
    ["Ashby Specific Strength", `MOR^(2/3)/ρ = ${opt.after.ashbyStrengthIndex}`],
    ["Burn / Tear-Out Risk", `${wood.burnSensitivity} / ${wood.tearOutRisk}`],
    ["Finish Grit", wood.recommendedFinishGrit],
  ];
  matRows.forEach((mr, i) => {
    const ry = 42 + i * 6.2;
    doc.setFont("courier", "normal");
    doc.setFontSize(5.9);
    doc.setTextColor(...C.muted);
    doc.text(mr[0], 18, ry);
    doc.setFont("courier", "bold");
    doc.setTextColor(...C.ink);
    doc.text(mr[1], 70, ry);
  });
  doc.setFont("helvetica", "italic");
  doc.setFontSize(5.8);
  doc.setTextColor(...C.muted);
  doc.text(wrapLines(doc, wood.foodSafetyNote, 122), 18, 100);

  // Top Right: Hankinson Grain-Angle Retention Curve (-45° .. +45°)
  drawCard(doc, 152, 29, 132, 78, "Hankinson Grain-Angle Bending Strength Curve");
  const gx = 165;
  const gy = 43;
  const gw = 109;
  const gh = 46;
  doc.setDrawColor(...C.ruleDark);
  doc.setLineWidth(0.25);
  doc.line(gx, gy, gx, gy + gh);
  doc.line(gx, gy + gh, gx + gw, gy + gh);

  doc.setDrawColor(...C.terra);
  doc.setLineWidth(0.5);
  for (let a = -45; a <= 45; a += 3) {
    const h = evaluateHankinsonStrength(wood, a);
    const px = gx + ((a + 45) / 90) * gw;
    const py = gy + gh * (1 - Math.min(1, h.retentionPct / 100));
    if (a === -45) doc.moveTo(px, py);
    else doc.lineTo(px, py);
  }
  doc.stroke();

  // Active grain angle dot
  const curA = Math.max(-45, Math.min(45, stressConfig.grainAngleDeg || 0));
  const curH = evaluateHankinsonStrength(wood, curA);
  const cxA = gx + ((curA + 45) / 90) * gw;
  const cyA = gy + gh * (1 - Math.min(1, curH.retentionPct / 100));
  doc.setFillColor(...(curH.riskLevel === "high" ? C.crimson : curH.riskLevel === "mild" ? C.amber : C.emerald));
  doc.circle(cxA, cyA, 1.8, "F");
  doc.setFont("courier", "bold");
  doc.setFontSize(5.4);
  doc.setTextColor(...C.ink);
  doc.text(`${curA >= 0 ? "+" : ""}${Math.round(curA)}° (${Math.round(curH.retentionPct)}%)`, cxA, Math.max(gy + 4, cyA - 2.6), { align: "center" });

  doc.setFont("courier", "normal");
  doc.setFontSize(5.1);
  doc.setTextColor(...C.muted);
  doc.text("-45°", gx, gy + gh + 4);
  doc.text("0° (Ideal Straight Grain)", gx + gw / 2, gy + gh + 4, { align: "center" });
  doc.text("+45°", gx + gw, gy + gh + 4, { align: "right" });
  doc.text(
    wrapLines(doc, `Active Grain Status: ${curH.riskLabel}. Effective MOR = ${curH.effMorMpa} MPa.`, 118),
    160,
    101
  );

  // Bottom Left: Common Use & Documented Historic Uses
  drawCard(doc, 13, 112, 132, 77, `Use Case & Historic Lineage — ${opt.useCaseProfile.label}`);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(...C.terra);
  doc.text("Common Culinary Use", 18, 124.5);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.4);
  doc.setTextColor(...C.ink);
  doc.text(wrapLines(doc, opt.useCaseProfile.commonUse, 122), 18, 129);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(...C.terra);
  doc.text("Documented Historic Lineage", 18, 145);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.4);
  doc.setTextColor(...C.ink);
  doc.text(wrapLines(doc, opt.useCaseProfile.historicLineage, 122), 18, 149.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(6.8);
  doc.setTextColor(...C.emerald);
  doc.text("Engineering Guidance", 18, 168);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.2);
  doc.setTextColor(...C.muted);
  doc.text(wrapLines(doc, opt.useCaseProfile.engineeringNote, 122), 18, 172.5);

  // Bottom Right: 3-Axis CNC Fabrication Setup Card
  drawCard(doc, 152, 112, 132, 77, "3-Axis Double-Sequence CNC Setup Sheet");
  const cncRows = [
    ["Machine Profile", cncInput.machineId.replace(/_/g, " ").toUpperCase()],
    ["Tooling", `${cncInput.toolType} · Ø${cncInput.toolDiameterMm.toFixed(2)} mm · ${cncInput.flutes}F`],
    ["RPM / Feed Rate", `${Math.round(cncInput.rpm)} RPM  ·  ${Math.round(cncInput.feedMmMin)} mm/min`],
    ["Stepover / Stepdown", `${cncInput.stepoverPct}%  ·  ${cncInput.stepdownMm.toFixed(2)} mm`],
    ["Eff. Chipload f_z", `${cncResult.effectiveChiploadMm.toFixed(4)} mm/tooth`],
    ["Scallop Finish", `${cncResult.scallopHeightUm} µm (${cncResult.finishGrade})`],
    ["Est. Cycle Time", `${cncResult.estTotalMinutes.toFixed(1)} min (Seq A + B w/ flip)`],
    ["Stock Billet", `${fabMetrics.stockDimsMm.l} × ${fabMetrics.stockDimsMm.w} × ${fabMetrics.stockDimsMm.h} mm`],
    ["Profiling Tabs", tabs?.enabled ? `${tabs.count} ${tabs.style} (${tabs.widthMm}×${tabs.heightMm}mm)` : "Off (fixture)"],
  ];
  cncRows.forEach((cr, i) => {
    const ry = 125 + i * 6.1;
    doc.setFont("courier", "normal");
    doc.setFontSize(5.8);
    doc.setTextColor(...C.muted);
    doc.text(cr[0], 157, ry);
    doc.setFont("courier", "bold");
    doc.setTextColor(...C.ink);
    doc.text(cr[1], 208, ry);
  });

  doc.setFont("courier", "normal");
  doc.setFontSize(5.3);
  doc.setTextColor(...C.terra);
  doc.text("Verify G54 Z0 top, dry-run clearance, and PIN-1..4 flip alignment before spindle start.", 157, 184);

  const fileName = `spoongym_technical_dossier_${sanitizeSlug(projectName)}.pdf`;
  doc.save(fileName);
}
