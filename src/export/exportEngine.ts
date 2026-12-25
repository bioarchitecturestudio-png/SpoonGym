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
 * Compiles complete digital manufacturing handoff ZIP package
 */
export async function generateManufacturingZip(design: DesignState): Promise<Blob> {
  const zip = new JSZip();

  const svgContent = exportDesignToSvg(design, false);
  const svgWithDimsContent = exportDesignToSvg(design, true);
  const jsonContent = JSON.stringify(design, null, 2);
  const dxfContent = exportDesignToDxf(design);

  const metadata = {
    designId: design.id,
    version: design.version,
    name: design.name,
    category: design.category,
    parameters: design.parameters,
    manufacturingMetadata: design.manufacturingMetadata,
    customerMetadata: design.customerMetadata,
    designStats: design.designStats,
    exportedAt: new Date().toISOString(),
    generator: "SpoonGym — Generative spoon generator v1.0",
  };

  const readme = `=====================================================
SPOONGYM — GENERATIVE SPOON GENERATOR PACKAGE
=====================================================
Design ID: ${design.id}
Version: v${design.version}
Product Name: ${design.name}
Category: ${design.category}
Generated Date: ${new Date().toLocaleString()}

1. PACKAGE CONTENTS:
--------------------
- /design.svg           : Clean vector geometry with 1:1 physical mm scaling
- /design_drawings.svg  : Vector geometry with engineering dimension overlays
- /design.dxf           : CNC CAM-ready DXF polyline geometry for milling/laser
- /design.json          : Complete canonical DesignState for deterministic reconstruction
- /metadata.json        : Physical parameters, bounding box, and tooling metadata

2. PHYSICAL SPECIFICATIONS:
--------------------------
- Overall Length: ${design?.parameters?.overallLength ?? 180} mm (${((design?.parameters?.overallLength ?? 180) * 0.03937).toFixed(2)} in)
- Max Bowl Width: ${design?.parameters?.maximumWidth ?? 48} mm (${((design?.parameters?.maximumWidth ?? 48) * 0.03937).toFixed(2)} in)
- Bowl Depth    : ${design?.parameters?.bowlDepth ?? 18} mm
- Handle Thickness: ${design?.parameters?.handleThickness ?? 14} mm
- Estimated Weight: ${design.manufacturingMetadata.estimatedWeightGrams} g
- Recommended Woods: ${design.manufacturingMetadata.recommendedWoodTypes.join(", ")}

3. FABRICATION GUIDELINES:
--------------------------
- Bounding Box Blank: ${design.manufacturingMetadata.boundingBox.length}mm x ${design.manufacturingMetadata.boundingBox.width}mm x ${design.manufacturingMetadata.boundingBox.depth}mm
- Recommended Tooling: 6mm / 12mm flat-end roughing mill + 6mm ball-nose contour mill
- Food-Safe Finish: Pure tung oil or organic beeswax & mineral oil dip.

All production subject to final manufacturing confirmation.
=====================================================`;

  zip.file("design.svg", svgContent);
  zip.file("design_drawings.svg", svgWithDimsContent);
  zip.file("design_cnc_double_sequence.svg", exportDoubleSequenceCncSvg(design));
  zip.file("design_cnc_double_sequence.dxf", exportDoubleSequenceCncDxf(design));
  zip.file("design.json", jsonContent);
  zip.file("design.dxf", dxfContent);
  zip.file("metadata.json", JSON.stringify(metadata, null, 2));
  zip.file("README_MANUFACTURING.txt", readme);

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

export function downloadJsonFile(design: DesignState) {
  const content = JSON.stringify(design, null, 2);
  const blob = new Blob([content], { type: "application/json;charset=utf-8" });
  triggerFileDownload(blob, `${design.id}_state.json`);
}

export async function downloadManufacturingZipPackage(design: DesignState) {
  const blob = await generateManufacturingZip(design);
  triggerFileDownload(blob, `${design.id}_manufacturing_package.zip`);
}
