import JSZip from "jszip";
import { DesignState, DimensionItem } from "../types/design";
import { geometryPathToSvgD, sampleGeometryPath } from "../geometry/bezier";
import { formatDimension } from "../dimensions/dimensionEngine";
import { evaluateAllPerforations } from "../geometry/holeGenerator";
import { sampleFilletedPolygon } from "../geometry/fillet";
import {
  exportDoubleSequenceCncSvg,
  exportDoubleSequenceCncDxf,
} from "../geometry/surfacePatternEngine";
import { buildFastSculptSpoonMesh } from "../geometry/sculptMeshEngine";
import {
  exportBufferGeometryToBinaryStl,
  exportSpoonToObj,
  exportSpoonTo3mfBlob,
} from "./mesh3DExportEngine";
import {
  DEFAULT_CNC_CALC_INPUT,
  computeCncMachining,
} from "../analysis/cncMachiningCalculator";
import {
  DEFAULT_GCODE_PRECISION_CONFIG,
  GcodeSequence,
  buildGcodeToolpathProgram,
} from "../analysis/gcodeToolpathEngine";
import { StructuralWoodId } from "../materials/woodStructuralDataset";

function resolveStructuralWoodId(renderStyle?: string): StructuralWoodId {
  const known: StructuralWoodId[] = [
    "wood_walnut",
    "wood_maple",
    "wood_cherry",
    "wood_olive",
    "wood_ash",
  ];
  return known.includes(renderStyle as StructuralWoodId)
    ? (renderStyle as StructuralWoodId)
    : "wood_walnut";
}

function buildExportGcodeProgram(design: DesignState, sequence: GcodeSequence) {
  const woodId = resolveStructuralWoodId(design.displaySettings.renderStyle);
  const cncInput = {
    ...DEFAULT_CNC_CALC_INPUT,
    woodId,
  };
  const cncResult = computeCncMachining(cncInput, design.parameters);
  const mesh = buildFastSculptSpoonMesh(
    design.parameters,
    design.topGeometry,
    design.frontGeometry
  );
  const midX = mesh.midX;
  mesh.geometry.dispose();
  return buildGcodeToolpathProgram(
    design.parameters,
    design.topGeometry,
    cncInput,
    cncResult,
    sequence,
    midX,
    {
      postProcessor: "mach3",
      finishStrategy: "raster",
      originMode: "corner",
      originCode: "G54",
      clampStyle: "corner_l",
      stockLabel: design.name,
      precision: DEFAULT_GCODE_PRECISION_CONFIG,
    }
  );
}

/**
 * Generates clean production-ready SVG
 */
export function exportDesignToSvg(design: DesignState, includeDimensions = false): string {
  const { topGeometry, parameters, id, name, version, units, category } = design;
  const bbox = design.manufacturingMetadata.boundingBox;

  const margin = includeDimensions ? 40 : 15;
  const widthMm = bbox.length + margin * 2;
  const heightMm = bbox.width + margin * 2;

  const minX = -margin;
  const minY = -bbox.width / 2 - margin;

  const mainPathD = geometryPathToSvgD(topGeometry);

  let dimensionsSvg = "";
  if (includeDimensions && design.dimensions) {
    dimensionsSvg = design.dimensions
      .map((dim: DimensionItem) => {
        const p1 = dim.startPoint;
        const p2 = dim.endPoint;
        const midX = (p1.x + p2.x) / 2;
        const midY = (p1.y + p2.y) / 2 - 4;
        const label = formatDimension(dim.valueMm, units);

        return `
    <!-- Dimension: ${dim.label} -->
    <g class="dimension-callout" stroke="#b45309" stroke-width="0.8" fill="none">
      <line x1="${p1.x.toFixed(2)}" y1="${p1.y.toFixed(2)}" x2="${p2.x.toFixed(2)}" y2="${p2.y.toFixed(2)}" stroke-dasharray="2,2" />
      <circle cx="${p1.x.toFixed(2)}" cy="${p1.y.toFixed(2)}" r="1.5" fill="#b45309" />
      <circle cx="${p2.x.toFixed(2)}" cy="${p2.y.toFixed(2)}" r="1.5" fill="#b45309" />
      <text x="${midX.toFixed(2)}" y="${midY.toFixed(2)}" fill="#78350f" font-family="sans-serif" font-size="6" font-weight="bold" text-anchor="middle" stroke="none">${label}</text>
    </g>`;
      })
      .join("\n");
  }

  // Slots for brewery/perforated paddles if enabled
  let slotsSvg = "";
  if (parameters.hasSlots) {
    const slotCount = parameters.slotCount || 3;
    const startX = parameters.bowlLength * 0.25;
    const endX = parameters.bowlLength * 0.75;
    const step = (endX - startX) / (slotCount + 1);

    for (let i = 1; i <= slotCount; i++) {
      const slotX = startX + step * i;
      const slotH = parameters.bowlWidth * 0.38;
      slotsSvg += `
    <rect x="${(slotX - 3).toFixed(2)}" y="${(-slotH / 2).toFixed(2)}" width="6" height="${slotH.toFixed(2)}" rx="3" fill="#1c1917" stroke="#b45309" stroke-width="1" />`;
    }
  }

  // Hanging hole perforation at stick end for bakery peels and utensils
  let hangingHoleSvg = "";
  if (parameters.hasHangingHole) {
    const holeOffset = parameters.hangingHoleOffset || 22;
    const holeX = parameters.overallLength - holeOffset;
    const holeR = (parameters.hangingHoleDiameter || 12) / 2;
    hangingHoleSvg = `
    <!-- Hanging hole perforation -->
    <g id="hanging-perforation" class="cnc-cut-path">
      <circle cx="${holeX.toFixed(2)}" cy="0" r="${holeR.toFixed(2)}" fill="#1c1917" stroke="#b45309" stroke-width="1" />
      <circle cx="${holeX.toFixed(2)}" cy="0" r="${(holeR + 2).toFixed(2)}" fill="none" stroke="#78716c" stroke-width="0.5" stroke-dasharray="2,2" />
    </g>`;
  }

  // Custom Filleted Holes and Perforations (Brewing paddles, aerators, strainers)
  let customPerforationsSvg = "";
  const customPerfs = evaluateAllPerforations(parameters.customPerforations);
  if (customPerfs.length > 0) {
    customPerforationsSvg = `
    <!-- Custom Filleted Perforations -->
    <g id="custom-filleted-holes" class="cnc-cut-path">`;
    for (const inst of customPerfs) {
      customPerforationsSvg += `
      <path d="${inst.svgPath}" fill="none" stroke="#1c1917" stroke-width="1.0" />`;
    }
    customPerforationsSvg += `
    </g>`;
  }

  // Handle Inscription / Customization
  let handleCustomizationSvg = "";
  if (parameters.handleCustomization?.enabled && parameters.handleCustomization?.text) {
    const c = parameters.handleCustomization;
    const displayText = c.isUppercase ? c.text.toUpperCase() : c.text;
    const bLen = parameters.bowlLength || 80;
    const hLen = parameters.handleLength || 150;
    const baseX =
      c.zone === "upper_grip"
        ? bLen + hLen * 0.22
        : c.zone === "butt_end"
        ? bLen + hLen * 0.78
        : bLen + hLen * 0.5;
    const posX = baseX + (c.offsetX || 0);
    const posY = c.offsetY || 0;
    const rot = c.rotationDeg || 0;
    const anchor = c.alignment === "left" ? "start" : c.alignment === "right" ? "end" : "middle";

    handleCustomizationSvg = `
    <!-- Handle Inscription Customization (${c.technique}) -->
    <g id="handle-inscription" class="laser-engrave-layer" transform="translate(${posX.toFixed(2)}, ${posY.toFixed(2)}) rotate(${rot.toFixed(1)})">
      <text x="0" y="0" text-anchor="${anchor}" font-family="${c.fontFamily}" font-size="${c.fontSizeMm.toFixed(1)}px" letter-spacing="${c.letterSpacingMm.toFixed(2)}px" fill="#1c1917">${displayText}</text>
    </g>`;
  }

  return `<?xml version="1.0" encoding="UTF-8" standalone="no"?>
<!--
  SpoonGym — Generative spoon generator Export
  Design ID: ${id}
  Version: v${version}
  Name: ${name}
  Category: ${category}
  Physical Units: ${units}
  Generated: ${new Date().toISOString()}
-->
<svg xmlns="http://www.w3.org/2000/svg" 
     xmlns:xlink="http://www.w3.org/1999/xlink" 
     viewBox="${minX.toFixed(2)} ${minY.toFixed(2)} ${widthMm.toFixed(2)} ${heightMm.toFixed(2)}" 
     width="${widthMm.toFixed(2)}mm" 
     height="${heightMm.toFixed(2)}mm" 
     style="background-color: transparent;">
  <title>${name} [${id}]</title>
  <desc>SpoonGym Generative Spoon Manufacturing Geometry</desc>
  <defs>
    <linearGradient id="spoonWoodGradient" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#b45309" />
      <stop offset="50%" stop-color="#d97706" />
      <stop offset="100%" stop-color="#92400e" />
    </linearGradient>
  </defs>

  <!-- Center Datum Axis -->
  <line x1="-10" y1="0" x2="${(parameters.overallLength + 15).toFixed(2)}" y2="0" stroke="#78716c" stroke-width="0.5" stroke-dasharray="4,2" />

  <!-- Utensil Outline Geometry -->
  <g id="utensil-perimeter" class="cnc-cut-path">
    <path d="${mainPathD}" 
          fill="none" 
          stroke="#1c1917" 
          stroke-width="1.2" 
          stroke-linecap="round" 
          stroke-linejoin="round" />
  </g>
  ${slotsSvg}
  ${customPerforationsSvg}
  ${hangingHoleSvg}
  ${handleCustomizationSvg}
  ${dimensionsSvg}
</svg>`;
}

/**
 * Generates industry standard AutoCAD DXF (R12/2000 ASCII) for CNC Milling & Laser Cutters
 */
export function exportDesignToDxf(design: DesignState): string {
  const points = sampleGeometryPath(design.topGeometry, 24);

  let entities = "0\nSECTION\n2\nENTITIES\n";

  // Polyline entity
  entities += "0\nPOLYLINE\n8\nCUT_GEOMETRY\n66\n1\n70\n1\n";

  for (const pt of points) {
    entities += `0\nVERTEX\n8\nCUT_GEOMETRY\n10\n${pt.x.toFixed(4)}\n20\n${pt.y.toFixed(4)}\n30\n0.0\n`;
  }

  entities += "0\nSEQEND\n";

  // Hanging hole circle entity in DXF
  if (design.parameters.hasHangingHole) {
    const holeOffset = design.parameters.hangingHoleOffset || 22;
    const holeX = design.parameters.overallLength - holeOffset;
    const holeR = (design.parameters.hangingHoleDiameter || 12) / 2;
    entities += `0\nCIRCLE\n8\nCUT_GEOMETRY\n10\n${holeX.toFixed(4)}\n20\n0.0\n30\n0.0\n40\n${holeR.toFixed(4)}\n`;
  }

  // Custom filleted holes in DXF
  const customPerfs = evaluateAllPerforations(design.parameters.customPerforations);
  for (const inst of customPerfs) {
    const pts = sampleFilletedPolygon(inst.rawVertices, inst.filletRadius, 8, true);
    if (pts.length >= 3) {
      entities += "0\nPOLYLINE\n8\nCUT_GEOMETRY\n66\n1\n70\n1\n";
      for (const pt of pts) {
        entities += `0\nVERTEX\n8\nCUT_GEOMETRY\n10\n${pt.x.toFixed(4)}\n20\n${pt.y.toFixed(4)}\n30\n0.0\n`;
      }
      entities += "0\nSEQEND\n";
    }
  }

  // Handle Inscription Text in DXF
  if (design.parameters.handleCustomization?.enabled && design.parameters.handleCustomization?.text) {
    const c = design.parameters.handleCustomization;
    const displayText = c.isUppercase ? c.text.toUpperCase() : c.text;
    const bLen = design.parameters.bowlLength || 80;
    const hLen = design.parameters.handleLength || 150;
    const baseX =
      c.zone === "upper_grip"
        ? bLen + hLen * 0.22
        : c.zone === "butt_end"
        ? bLen + hLen * 0.78
        : bLen + hLen * 0.5;
    const posX = baseX + (c.offsetX || 0);
    const posY = c.offsetY || 0;
    const rot = c.rotationDeg || 0;

    entities += `0\nTEXT\n8\nENGRAVE_TEXT\n10\n${posX.toFixed(4)}\n20\n${posY.toFixed(4)}\n30\n0.0\n40\n${c.fontSizeMm.toFixed(4)}\n1\n${displayText}\n50\n${rot.toFixed(4)}\n`;
  }

  entities += "0\nENDSEC\n0\nEOF\n";

  const header = `0\nSECTION\n2\nHEADER\n9\n$ACADVER\n1\nAC1009\n9\n$INSUNITS\n70\n4\n0\nENDSEC\n`;
  const tables = `0\nSECTION\n2\nTABLES\n0\nTABLE\n2\nLAYER\n70\n2\n0\nLAYER\n2\nCUT_GEOMETRY\n70\n0\n62\n7\n6\nCONTINUOUS\n0\nLAYER\n2\nENGRAVE_TEXT\n70\n0\n62\n1\n6\nCONTINUOUS\n0\nENDTAB\n0\nENDSEC\n`;

  return header + tables + entities;
}

/**
 * Compiles complete digital manufacturing handoff ZIP package organized by pipeline stage:
 * - 01_Stock_And_Fixtures/
 * - 02_Vector_Diagrams/ (includes BOTH diagrams: dimensioned technical drawing & double-seq CNC)
 * - 03_3D_Mesh_STL/ (binary Z-up .stl + .obj + .3mf from pole-free Catmull-Clark quads)
 * - 04_GCode/ (Mach3 Seq A & Seq B .tap with corner L-clamp screw collision warning comments)
 * - 05_Documentation/ (Mach3 PDF shop sheet, design JSON, metadata, and manufacturing README)
 */
export async function generateManufacturingZip(design: DesignState): Promise<Blob> {
  const zip = new JSZip();

  const svgContent = exportDesignToSvg(design, false);
  const svgWithDimsContent = exportDesignToSvg(design, true);
  const doubleSeqSvg = exportDoubleSequenceCncSvg(design);
  const doubleSeqDxf = exportDoubleSequenceCncDxf(design);
  const jsonContent = JSON.stringify(design, null, 2);
  const dxfContent = exportDesignToDxf(design);

  // Build pole-free Catmull-Clark quad mesh synced to 02 Top & Front vectors
  const meshResult = buildFastSculptSpoonMesh(
    design.parameters,
    design.topGeometry,
    design.frontGeometry
  );
  const stlBuffer = exportBufferGeometryToBinaryStl(
    meshResult.geometry,
    `SpoonGym ${design.id} Quad Subdiv (mm, Z-up)`,
    true
  );
  const objText = exportSpoonToObj(meshResult.geometry, [], {
    cadZUp: true,
    objectName: design.name,
  });
  let threeMfBlob: Blob | null = null;
  try {
    threeMfBlob = await exportSpoonTo3mfBlob(meshResult.geometry, "#7a5234", design.name);
  } catch {
    threeMfBlob = null;
  }
  const meshStats = meshResult.meshStats;
  meshResult.geometry.dispose();

  // Build Mach3 Seq A & Seq B G-code programs with built-in corner L-clamp screw checks
  const progA = buildExportGcodeProgram(design, "A");
  const progB = buildExportGcodeProgram(design, "B");

  // Lazy-load PDF generator so main bundle stays fast
  let pdfBlob: Blob | null = null;
  try {
    const { buildMach3ShopSheetPdfBlob } = await import("./mach3ShopSheetPdf");
    pdfBlob = buildMach3ShopSheetPdfBlob(progA, DEFAULT_GCODE_PRECISION_CONFIG, design.name);
  } catch {
    pdfBlob = null;
  }

  const fixtureSpec = {
    designId: design.id,
    stockBoundingBoxMm: design.manufacturingMetadata.boundingBox,
    surfacePatternMode: design.parameters.surfacePattern?.mode ?? "hybrid",
    surfacePatternSeed: design.parameters.surfacePattern?.seed ?? 4072,
    plywoodClampOptionsMm: [12, 18],
    clampStyle: "corner_l_4_point",
    meshTopology: {
      builder: "Catmull-Clark Pole-Free Quad Subdivision",
      vertices: meshStats.vertices,
      triangles: meshStats.triangles,
      edges: meshStats.edges,
      segmentsX: meshStats.segmentsX,
      segmentsRadial: meshStats.segmentsRadial,
    },
    seqAClampWarnings: progA.warnings,
    seqAEstMinutes: Number(progA.estMinutes.toFixed(1)),
  };

  const metadata = {
    designId: design.id,
    version: design.version,
    name: design.name,
    category: design.category,
    parameters: design.parameters,
    manufacturingMetadata: design.manufacturingMetadata,
    customerMetadata: design.customerMetadata,
    designStats: design.designStats,
    meshStats,
    exportedAt: new Date().toISOString(),
    generator: "SpoonGym — Parametric Woodcraft & Mach3 CNC Studio",
  };

  const readme = `=====================================================
SPOONGYM — COMPLETE PROCESS MANUFACTURING PACKAGE
=====================================================
Design ID: ${design.id}
Version: v${design.version}
Product Name: ${design.name}
Category: ${design.category}
Pattern Mode: ${(design.parameters.surfacePattern?.mode ?? "hybrid").toUpperCase()} (Lines-only; Seed #${design.parameters.surfacePattern?.seed ?? 4072})
Generated Date: ${new Date().toLocaleString()}

1. PIPELINE-ORGANIZED CONTENTS:
-------------------------------
01_Stock_And_Fixtures/
  - fixture_metadata.json          : Stock billet bounds, 12/18 mm plywood corner L-clamp spec & quad mesh stats

02_Vector_Diagrams/
  - 01_design_drawings.svg         : Diagram 1 — Dimensioned technical drawing (mm)
  - 02_double_sequence_cnc.svg     : Diagram 2 — Double-sequence CNC flip (Seq A/B + pins + lines)
  - design_vector.svg              : Clean 1:1 Bézier silhouette for laser/CAM
  - design.dxf                     : Single-layer AutoCAD R12 DXF outline
  - design_cnc_double_sequence.dxf : Layered R12 DXF (STOCK_BLOCK, REG_PINS, SEQ_A_CUT, SEQ_A_PARALLEL, SEQ_A_CONTOUR_ISO, SEQ_B_CUT)

03_3D_Mesh_STL/
  - spoon_quad_subdiv_zup.stl      : Binary IEEE-754 STL (mm, Z-up), pole-free Catmull-Clark quad subdivision
  - spoon_quad_subdiv.obj          : Wavefront OBJ (mm, Z-up)${threeMfBlob ? "\n  - spoon_quad_subdiv.3mf          : 3MF CAD/CAM archive (mm, Z-up)" : ""}

04_GCode/
  - seqA_mach3.tap                 : Mach3 Sequence A (top face cavity & lines) with L-clamp screw collision comments
  - seqB_mach3.tap                 : Mach3 Sequence B (flipped underside relief) with L-clamp screw collision comments

05_Documentation/
  - design_state.json              : Canonical DesignState for deterministic reload${pdfBlob ? "\n  - mach3_shop_sheet.pdf           : Printable 1-page Letter Mach3 shop traveler (ENG/ESP-MX)" : ""}
  - metadata.json                  : Physical parameters, bounding box, mesh & tooling metadata
  - README_MANUFACTURING.txt       : This process reference

2. PHYSICAL & MESH SPECIFICATIONS:
----------------------------------
- Overall Length : ${design?.parameters?.overallLength ?? 220} mm (${((design?.parameters?.overallLength ?? 220) * 0.03937).toFixed(2)} in)
- Max Bowl Width : ${design?.parameters?.maximumWidth ?? 48} mm (${((design?.parameters?.maximumWidth ?? 48) * 0.03937).toFixed(2)} in)
- Bowl Depth     : ${design?.parameters?.bowlDepth ?? 14} mm
- Handle Thick.  : ${design?.parameters?.handleThickness ?? 12} mm
- Est. Weight    : ${design.manufacturingMetadata.estimatedWeightGrams} g
- Quad Subdiv    : ${meshStats.segmentsX}x${meshStats.segmentsRadial} (${meshStats.vertices} verts / ${meshStats.triangles} tris, max valence 4)
- 02<->03 Sync   : Top & Front 2D Bézier paths sampled identically (32 pts/seg) into 3D sculpt

3. MACH3 WORKSHOP SAFETY (ESPAÑOL DE MÉXICO):
---------------------------------------------
- Verifica que los 4 tornillos de las prensas en L (triplay 12 o 18 mm) queden fuera de la ruta de corte.
- Revisa los comentarios de advertencia al inicio de seqA_mach3.tap y seqB_mach3.tap antes de presionar Cycle Start.
- Para ramas naturales con corteza, realiza primero la pasada de planeado (auto-skim) antes del desbaste.

All production subject to final workshop verification.
=====================================================`;

  zip.file("01_Stock_And_Fixtures/fixture_metadata.json", JSON.stringify(fixtureSpec, null, 2));

  zip.file("02_Vector_Diagrams/01_design_drawings.svg", svgWithDimsContent);
  zip.file("02_Vector_Diagrams/02_double_sequence_cnc.svg", doubleSeqSvg);
  zip.file("02_Vector_Diagrams/design_vector.svg", svgContent);
  zip.file("02_Vector_Diagrams/design.dxf", dxfContent);
  zip.file("02_Vector_Diagrams/design_cnc_double_sequence.dxf", doubleSeqDxf);

  zip.file("03_3D_Mesh_STL/spoon_quad_subdiv_zup.stl", stlBuffer);
  zip.file("03_3D_Mesh_STL/spoon_quad_subdiv.obj", objText);
  if (threeMfBlob) {
    zip.file("03_3D_Mesh_STL/spoon_quad_subdiv.3mf", threeMfBlob);
  }

  zip.file("04_GCode/seqA_mach3.tap", progA.gcodeText);
  zip.file("04_GCode/seqB_mach3.tap", progB.gcodeText);

  zip.file("05_Documentation/design_state.json", jsonContent);
  zip.file("05_Documentation/metadata.json", JSON.stringify(metadata, null, 2));
  zip.file("05_Documentation/README_MANUFACTURING.txt", readme);
  if (pdfBlob) {
    zip.file("05_Documentation/mach3_shop_sheet.pdf", pdfBlob);
  }

  return await zip.generateAsync({ type: "blob" });
}

/**
 * Triggers client-side browser file download
 */
export function triggerFileDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadSvgFile(design: DesignState, withDimensions = false) {
  const content = exportDesignToSvg(design, withDimensions);
  const blob = new Blob([content], { type: "image/svg+xml;charset=utf-8" });
  triggerFileDownload(blob, `${design.id}_${withDimensions ? "drawings" : "vector"}.svg`);
}

export function downloadDxfFile(design: DesignState) {
  const content = exportDesignToDxf(design);
  const blob = new Blob([content], { type: "application/dxf;charset=utf-8" });
  triggerFileDownload(blob, `${design.id}_cnc.dxf`);
}

export function downloadCncDoubleSequenceSvg(design: DesignState) {
  const content = exportDoubleSequenceCncSvg(design);
  const blob = new Blob([content], { type: "image/svg+xml;charset=utf-8" });
  triggerFileDownload(blob, `${design.id}_cnc_double_seq_seed_${design.parameters.surfacePattern?.seed ?? 4072}.svg`);
}

export function downloadCncDoubleSequenceDxf(design: DesignState) {
  const content = exportDoubleSequenceCncDxf(design);
  const blob = new Blob([content], { type: "application/dxf;charset=utf-8" });
  triggerFileDownload(blob, `${design.id}_cnc_double_seq_seed_${design.parameters.surfacePattern?.seed ?? 4072}.dxf`);
}

export function downloadSculptStlFile(design: DesignState) {
  const mesh = buildFastSculptSpoonMesh(
    design.parameters,
    design.topGeometry,
    design.frontGeometry
  );
  const buf = exportBufferGeometryToBinaryStl(
    mesh.geometry,
    `SpoonGym ${design.id} Quad Subdiv (mm, Z-up)`,
    true
  );
  mesh.geometry.dispose();
  triggerFileDownload(
    new Blob([buf], { type: "application/octet-stream" }),
    `${design.id}_quad_subdiv_zup.stl`
  );
}

export function downloadSculptObjFile(design: DesignState) {
  const mesh = buildFastSculptSpoonMesh(
    design.parameters,
    design.topGeometry,
    design.frontGeometry
  );
  const objText = exportSpoonToObj(mesh.geometry, [], {
    cadZUp: true,
    objectName: design.name,
  });
  mesh.geometry.dispose();
  triggerFileDownload(
    new Blob([objText], { type: "text/plain;charset=utf-8" }),
    `${design.id}_quad_subdiv.obj`
  );
}

export async function downloadSculpt3mfFile(design: DesignState) {
  const mesh = buildFastSculptSpoonMesh(
    design.parameters,
    design.topGeometry,
    design.frontGeometry
  );
  const blob = await exportSpoonTo3mfBlob(mesh.geometry, "#7a5234", design.name);
  mesh.geometry.dispose();
  triggerFileDownload(blob, `${design.id}_quad_subdiv.3mf`);
}

export function downloadGcodeTapFile(design: DesignState, sequence: GcodeSequence) {
  const prog = buildExportGcodeProgram(design, sequence);
  triggerFileDownload(
    new Blob([prog.gcodeText], { type: "text/plain;charset=utf-8" }),
    `${design.id}_seq${sequence}_mach3.tap`
  );
}

export async function downloadMach3ShopSheetForDesign(design: DesignState) {
  const prog = buildExportGcodeProgram(design, "A");
  const { downloadMach3ShopSheetPdf } = await import("./mach3ShopSheetPdf");
  downloadMach3ShopSheetPdf(prog, DEFAULT_GCODE_PRECISION_CONFIG, design.name);
}

export function downloadJsonFile(design: DesignState) {
  const content = JSON.stringify(design, null, 2);
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  triggerFileDownload(blob, `${design.id}_state.json`);
}

export async function downloadManufacturingZipPackage(design: DesignState) {
  const blob = await generateManufacturingZip(design);
  triggerFileDownload(blob, `${design.id}_manufacturing_package.zip`);
}
