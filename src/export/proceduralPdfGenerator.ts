import { jsPDF } from "jspdf";
import { DesignParameters, DesignState, SurfacePatternConfig } from "../types/design";
import { generateParametricUtensilGeometry } from "../geometry/bezier";
import {
  createSeededRng,
  generateSurfacePatterns,
  getDefaultSurfacePattern,
  SurfacePatternResult,
} from "../geometry/surfacePatternEngine";

export interface ProceduralVariant {
  id: string;
  index: number;
  label: string;
  subtitle: string;
  seed: number;
  parameters: DesignParameters;
  patternConfig: SurfacePatternConfig;
  patternResult: SurfacePatternResult;
}

const VARIANT_ARCHETYPES: Array<{
  label: string;
  subtitle: string;
  mode: SurfacePatternConfig["mode"];
  zone: SurfacePatternConfig["zone"];
}> = [
  { label: "V1 · PARALLEL FLOW", subtitle: "Fine angled contour carving", mode: "parallel", zone: "full" },
  { label: "V2 · BIO-GROWTH BOWL", subtitle: "Organic differential growth cavity", mode: "differential_growth", zone: "bowl" },
  { label: "V3 · HYBRID RIDGE", subtitle: "Parallel ribs + growth relief", mode: "hybrid", zone: "full" },
  { label: "V4 · WAVE CARVE", subtitle: "Modulated harmonic handle lines", mode: "parallel", zone: "handle" },
  { label: "V5 · CORAL SPINE", subtitle: "Dense full-span differential growth", mode: "differential_growth", zone: "full" },
  { label: "V6 · PRECISION CNC", subtitle: "Wide stepover hybrid sequence", mode: "hybrid", zone: "bowl" },
];

/**
 * Deterministically builds 6 distinct procedural spoon & carved-pattern variants
 * from the active design state + user-controlled base seed.
 */
export function generateProceduralVariants(
  design: DesignState,
  baseSeed: number
): ProceduralVariant[] {
  const basePattern = design.parameters.surfacePattern || getDefaultSurfacePattern(baseSeed);

  return VARIANT_ARCHETYPES.map((arch, idx) => {
    const variantSeed = Math.abs(Math.floor(baseSeed + idx * 7919 + 137));
    const rng = createSeededRng(variantSeed);

    const lenScale = 0.94 + rng() * 0.14;
    const widthScale = 0.92 + rng() * 0.18;
    const depthScale = 0.88 + rng() * 0.28;

    const params: DesignParameters = {
      ...design.parameters,
      overallLength: Math.round((design.parameters.overallLength || 220) * lenScale),
      bowlWidth: Math.round((design.parameters.bowlWidth || 46) * widthScale),
      bowlDepth: Math.round((design.parameters.bowlDepth || 14) * depthScale),
      neckWidth: Math.max(9, Math.round((design.parameters.neckWidth || 14) * (0.9 + rng() * 0.2))),
      curvature: Math.round(25 + rng() * 60),
    };
    params.handleLength = Math.max(40, params.overallLength - params.bowlLength);
    params.maximumWidth = Math.max(params.bowlWidth, params.handleWidth);

    const patternConfig: SurfacePatternConfig = {
      ...basePattern,
      enabled: true,
      seed: variantSeed,
      mode: arch.mode,
      zone: arch.zone,
      parallelSpacingMm: Number((2.4 + rng() * 2.8).toFixed(1)),
      parallelAngleDeg: Math.round(-40 + rng() * 80),
      parallelWaveAmpMm: Number((0.4 + rng() * 2.6).toFixed(1)),
      parallelWaveFreq: Number((1.2 + rng() * 3.2).toFixed(1)),
      growthIterations: Math.round(14 + rng() * 18),
      growthDensity: Number((0.8 + rng() * 0.55).toFixed(2)),
      growthRepulsionMm: Number((2.2 + rng() * 1.8).toFixed(1)),
    };

    params.surfacePattern = patternConfig;
    const { topGeometry } = generateParametricUtensilGeometry(params);
    const patternResult = generateSurfacePatterns(params, topGeometry, patternConfig);

    return {
      id: `var_${variantSeed}`,
      index: idx + 1,
      label: arch.label,
      subtitle: arch.subtitle,
      seed: variantSeed,
      parameters: params,
      patternConfig,
      patternResult,
    };
  });
}

/**
 * Generates and downloads a multi-page sci-fi technical specification PDF
 * containing the cover index and full vector plates for all selected variants.
 */
export function downloadProceduralSelectionPdf(
  design: DesignState,
  baseSeed: number,
  selectedVariants: ProceduralVariant[]
): void {
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  const pageW = 297;
  const pageH = 210;

  const drawFrame = (title: string, subtitle: string, pageNum: number, totalPages: number) => {
    doc.setFillColor(7, 10, 16);
    doc.rect(0, 0, pageW, pageH, "F");

    // Outer technical hairline border
    doc.setDrawColor(34, 211, 238);
    doc.setLineWidth(0.35);
    doc.rect(8, 8, pageW - 16, pageH - 16);

    // Subtle secondary grid ticks
    doc.setDrawColor(26, 39, 58);
    doc.setLineWidth(0.15);
    for (let x = 20; x < pageW - 10; x += 20) {
      doc.line(x, 8, x, 11);
      doc.line(x, pageH - 11, x, pageH - 8);
    }

    // Header band
    doc.setFillColor(12, 18, 28);
    doc.rect(8, 8, pageW - 16, 17, "F");
    doc.setDrawColor(34, 211, 238);
    doc.line(8, 25, pageW - 8, 25);

    doc.setFont("courier", "bold");
    doc.setFontSize(11);
    doc.setTextColor(34, 211, 238);
    doc.text(title, 14, 16);

    doc.setFont("courier", "normal");
    doc.setFontSize(7.5);
    doc.setTextColor(148, 163, 184);
    doc.text(subtitle, 14, 21.5);

    doc.setTextColor(245, 158, 11);
    doc.text(`SEED #${baseSeed}  |  PAGE ${pageNum}/${totalPages}`, pageW - 14, 16, { align: "right" });
    doc.setTextColor(148, 163, 184);
    doc.text("BIOARCHITECTURE STUDIO · OPEN SOURCE (MIT)", pageW - 14, 21.5, { align: "right" });

    // Footer
    doc.setDrawColor(30, 41, 59);
    doc.line(8, pageH - 14, pageW - 8, pageH - 14);
    doc.setFontSize(6.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`BASE DESIGN: ${design.name.toUpperCase()} (${design.id})`, 14, pageH - 10);
    doc.text("3-AXIS CNC DOUBLE-SEQUENCE VECTOR PACKAGE · UNITS: MM", pageW - 14, pageH - 10, { align: "right" });
  };

  const drawVectorPlate = (
    variant: ProceduralVariant,
    ox: number,
    oy: number,
    bw: number,
    bh: number,
    mirrored: boolean,
    label: string
  ) => {
    const { blockBounds, contour2D, polylines2D, registrationPins } = variant.patternResult;
    const scale = Math.min((bw - 12) / blockBounds.width, (bh - 16) / blockBounds.height);
    const cxBlock = (blockBounds.minX + blockBounds.maxX) / 2;
    const cyBlock = (blockBounds.minY + blockBounds.maxY) / 2;
    const cxBox = ox + bw / 2;
    const cyBox = oy + bh / 2 + 3;

    const tx = (x: number) => cxBox + (mirrored ? -(x - cxBlock) : x - cxBlock) * scale;
    const ty = (y: number) => cyBox + (y - cyBlock) * scale;

    // Plate box
    doc.setFillColor(10, 15, 24);
    doc.setDrawColor(30, 41, 59);
    doc.setLineWidth(0.25);
    doc.rect(ox, oy, bw, bh, "FD");

    doc.setFont("courier", "bold");
    doc.setFontSize(7);
    doc.setTextColor(226, 232, 240);
    doc.text(label, ox + 4, oy + 5.5);

    // Stock block outline
    doc.setDrawColor(71, 85, 105);
    doc.setLineWidth(0.2);
    doc.rect(
      tx(mirrored ? blockBounds.maxX : blockBounds.minX),
      ty(blockBounds.minY),
      blockBounds.width * scale,
      blockBounds.height * scale
    );

    // Registration pins
    doc.setDrawColor(239, 68, 68);
    doc.setLineWidth(0.25);
    for (const pin of registrationPins) {
      doc.circle(tx(pin.x), ty(pin.y), Math.max(0.8, pin.r * scale), "S");
    }

    // Surface pattern lines
    for (let pIdx = 0; pIdx < polylines2D.length; pIdx++) {
      const pl = polylines2D[pIdx];
      if (mirrored && (pl.kind !== "parallel" || pIdx % 2 !== 0)) continue;
      if (pl.kind === "parallel") {
        doc.setDrawColor(34, 211, 238);
        doc.setLineWidth(mirrored ? 0.14 : 0.18);
      } else {
        doc.setDrawColor(245, 158, 11);
        doc.setLineWidth(0.28);
      }
      for (let i = 1; i < pl.points.length; i++) {
        doc.line(
          tx(pl.points[i - 1].x),
          ty(pl.points[i - 1].y),
          tx(pl.points[i].x),
          ty(pl.points[i].y)
        );
      }
      if (pl.closed && pl.points.length > 2) {
        doc.line(
          tx(pl.points[pl.points.length - 1].x),
          ty(pl.points[pl.points.length - 1].y),
          tx(pl.points[0].x),
          ty(pl.points[0].y)
        );
      }
    }

    // Main spoon contour
    doc.setDrawColor(248, 250, 252);
    doc.setLineWidth(0.45);
    for (let i = 1; i < contour2D.length; i++) {
      doc.line(
        tx(contour2D[i - 1].x),
        ty(contour2D[i - 1].y),
        tx(contour2D[i].x),
        ty(contour2D[i].y)
      );
    }
    if (contour2D.length > 2) {
      doc.line(
        tx(contour2D[contour2D.length - 1].x),
        ty(contour2D[contour2D.length - 1].y),
        tx(contour2D[0].x),
        ty(contour2D[0].y)
      );
    }
  };

  const totalPages = 1 + selectedVariants.length;

  // PAGE 1: Cover / Variant Index Sheet
  drawFrame(
    "SPOONGYM · GENERATIVE SPOON GENERATOR DOSSIER",
    "DOUBLE-SEQUENCE 3-AXIS FABRICATION & VECTOR PATTERN SELECTION",
    1,
    totalPages
  );

  doc.setFont("courier", "bold");
  doc.setFontSize(8.5);
  doc.setTextColor(248, 250, 252);
  doc.text(`SELECTED PROCEDURAL OUTPUTS: ${selectedVariants.length}`, 14, 34);
  doc.setFont("courier", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    "Each plate includes Sequence A (top cavity & carved vector relief) and Sequence B (mirrored back contour) aligned via 4 flip registration pins.",
    14,
    39.5
  );

  // Thumbnail grid of selected variants on cover
  const cols = 3;
  const cardW = 86;
  const cardH = 68;
  const gapX = 5.5;
  const gapY = 6;
  const startX = 14;
  const startY = 46;

  selectedVariants.slice(0, 6).forEach((v, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = startX + col * (cardW + gapX);
    const y = startY + row * (cardH + gapY);
    drawVectorPlate(v, x, y, cardW, cardH - 12, false, `${v.label} · #${v.seed}`);

    doc.setFillColor(12, 18, 28);
    doc.setDrawColor(30, 41, 59);
    doc.rect(x, y + cardH - 12, cardW, 12, "FD");
    doc.setFont("courier", "normal");
    doc.setFontSize(6.5);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `L:${v.parameters.overallLength}  W:${v.parameters.bowlWidth}  D:${v.parameters.bowlDepth}mm  |  ${v.patternConfig.mode.toUpperCase()}`,
      x + 3,
      y + cardH - 5
    );
  });

  // Subsequent pages: Detailed Double-Sequence CNC Plates
  selectedVariants.forEach((v, idx) => {
    doc.addPage("a4", "landscape");
    drawFrame(
      `${v.label} · SEED ${v.seed}`,
      `${v.subtitle.toUpperCase()}  |  ZONE: ${v.patternConfig.zone.toUpperCase()}  |  CARVE DEPTH: ${v.patternConfig.carveDepthMm}MM`,
      idx + 2,
      totalPages
    );

    // Sequence A Top Plate
    drawVectorPlate(v, 14, 32, 198, 76, false, "SEQUENCE A — TOP FACE (CONTOUR + PARALLEL LINES + DIFFERENTIAL GROWTH)");
    // Sequence B Mirrored Back Plate
    drawVectorPlate(v, 14, 114, 198, 76, true, "SEQUENCE B — MIRRORED BACK FACE (FLIP STOCK AROUND Y-AXIS ON 4 PINS)");

    // Right specification column
    const rx = 218;
    doc.setFillColor(11, 16, 26);
    doc.setDrawColor(34, 211, 238);
    doc.setLineWidth(0.25);
    doc.rect(rx, 32, 65, 158, "FD");

    doc.setFont("courier", "bold");
    doc.setFontSize(8);
    doc.setTextColor(34, 211, 238);
    doc.text("SPECIFICATION MATRIX", rx + 5, 40);

    const rows: Array<[string, string]> = [
      ["VARIANT", v.label],
      ["SEED ID", `#${v.seed}`],
      ["OVERALL LEN", `${v.parameters.overallLength} mm`],
      ["BOWL WIDTH", `${v.parameters.bowlWidth} mm`],
      ["BOWL DEPTH", `${v.parameters.bowlDepth} mm`],
      ["NECK WIDTH", `${v.parameters.neckWidth} mm`],
      ["HANDLE THK", `${v.parameters.handleThickness} mm`],
      ["CURVATURE", `${v.parameters.curvature}%`],
      ["PATTERN", v.patternConfig.mode.replace("_", " ").toUpperCase()],
      ["ZONE", v.patternConfig.zone.toUpperCase()],
      ["LINE SPACING", `${v.patternConfig.parallelSpacingMm} mm`],
      ["LINE ANGLE", `${v.patternConfig.parallelAngleDeg} deg`],
      ["GROWTH ITERS", `${v.patternConfig.growthIterations}`],
      ["PARALLEL RUNS", `${v.patternResult.stats.parallelCount}`],
      ["GROWTH NODES", `${v.patternResult.stats.growthNodeCount}`],
      ["TOTAL VECTOR", `${v.patternResult.stats.totalPathLengthMm} mm`],
      ["STOCK BLOCK", `${Math.round(v.patternResult.blockBounds.width)}x${Math.round(v.patternResult.blockBounds.height)}x${v.patternConfig.cncBlockThicknessMm}`],
      ["PIN DIA", `${v.patternConfig.cncPinDiameterMm} mm`],
    ];

    doc.setFontSize(6.6);
    let cy = 49;
    rows.forEach(([k, val]) => {
      doc.setFont("courier", "normal");
      doc.setTextColor(148, 163, 184);
      doc.text(k, rx + 5, cy);
      doc.setFont("courier", "bold");
      doc.setTextColor(248, 250, 252);
      doc.text(val, rx + 60, cy, { align: "right" });
      cy += 6.2;
    });

    // Fabrication checklist
    doc.setDrawColor(30, 41, 59);
    doc.line(rx + 4, 162, rx + 61, 162);
    doc.setFont("courier", "bold");
    doc.setFontSize(7);
    doc.setTextColor(245, 158, 11);
    doc.text("3-AXIS FLIP SEQUENCE", rx + 5, 168);
    doc.setFont("courier", "normal");
    doc.setFontSize(6.1);
    doc.setTextColor(203, 213, 225);
    doc.text("1. Drill 4 registration pins", rx + 5, 174);
    doc.text("2. Mill Seq A relief & cavity", rx + 5, 178.5);
    doc.text("3. Flip stock on pins (Y-axis)", rx + 5, 183);
    doc.text("4. Mill Seq B profile & release", rx + 5, 187.5);
  });

  doc.save(`${design.id}_procedural_seed_${baseSeed}.pdf`);
}
