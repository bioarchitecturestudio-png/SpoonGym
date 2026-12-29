import JSZip from "jszip";
import { GeometryPath } from "../types/design";
import { BatchSpoonItem } from "../types/batch";
import {
  auditCarvingFit,
  findBestCarvingPlane,
} from "../geometry/engravingPlaneEngine";
import { evaluateSpoonSurfaceHeight } from "../geometry/sculptMeshEngine";
import {
  GcodePostProcessor,
  getPostProcessorExtension,
} from "../analysis/gcodeToolpathEngine";

export interface BatchQueueGcodeOptions {
  postProcessor: GcodePostProcessor;
  safeZMm: number;
  engravingDepthMm: number;
  feedMmMin: number;
  plungeMmMin: number;
  rpm: number;
  dwellSec: number;
  pauseBetweenSpoons: boolean;
  spindleOffAtPause: boolean;
  pauseNote: string;
  dustCollector: boolean;
}

function sanitizeFileSlug(raw: string): string {
  return (
    raw
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 28) || "spoon"
  );
}

function escapeXml(raw: string): string {
  return raw
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function getPauseCommand(post: GcodePostProcessor, note: string): string[] {
  const cleanNote = note.replace(/[()]/g, "").trim() || "Swap blank on G54 stock";
  if (post === "marlin") return [`M0 ${cleanNote}`];
  return [`M0 (${cleanNote})`];
}

/**
 * Generates clean engraving/carving G-code for a single batch spoon item
 * anchored on the centered G54 lab stock datum (origin = spoon center).
 */
export function buildSingleItemEngraveGcode(
  item: BatchSpoonItem,
  topGeometry: GeometryPath | undefined,
  options: BatchQueueGcodeOptions
): string {
  const L = Math.max(80, item.parameters.overallLength || 220);
  const midX = L * 0.5;
  const hc = item.parameters.handleCustomization;
  const plane = findBestCarvingPlane(
    item.parameters,
    topGeometry,
    item.region,
    item.surface
  );
  const fit = auditCarvingFit(item.inscription, hc, plane);
  const displayText = hc?.isUppercase ? item.inscription.toUpperCase() : item.inscription;
  const fontSize = hc?.fontSizeMm ?? 5.2;
  const tracking = hc?.letterSpacingMm ?? 0.9;
  const estWidth = Math.max(6, fit.estimatedTextWidthMm || displayText.length * fontSize * 0.6);

  const cx = plane.xCenter - midX + (hc?.offsetX ?? 0);
  const cy = hc?.offsetY ?? 0;
  const zTop = plane.ySurface;
  const cutZ = Number(
    (
      item.technique === "laser_marked"
        ? zTop
        : zTop - Math.max(0.15, Math.min(3.0, hc?.carveDepthMm ?? options.engravingDepthMm))
    ).toFixed(3)
  );
  const safeZ = Number((Math.max(zTop, 0) + Math.max(5, options.safeZMm)).toFixed(3));
  const xStart = Number((cx - estWidth * 0.5).toFixed(3));
  const xEnd = Number((cx + estWidth * 0.5).toFixed(3));
  const yTopLine = Number((cy - fontSize * 0.45).toFixed(3));
  const yBotLine = Number((cy + fontSize * 0.45).toFixed(3));

  const lines: string[] = [
    `(SpoonGym Batch Item #${item.orderIndex}: ${item.sku} - ${displayText})`,
    `(Branch: ${item.branchName} | Origin Node: ${item.originNodeLabel})`,
    `(Wood: ${item.woodId.replace("wood_", "")} | Zone: ${item.region} ${item.surface} | Method: ${item.technique})`,
    `(Best Plane: X=${plane.xCenter.toFixed(1)}mm | Flat=${plane.flatLengthMm}x${plane.flatWidthMm}mm | Slope=${plane.slopeAbsDeg.toFixed(1)}deg)`,
    `(Typography: ${fontSize.toFixed(1)}mm height | ${tracking.toFixed(2)}mm track | Fit=${fit.fits ? "OK" : "OVERFLOW"})`,
    `(Vector Preset: ${item.vectorPreset ?? "none"} | G54 Centered Lab Billet)`,
    `G90 G21 G17 G54`,
    `G0 Z${safeZ.toFixed(3)}`,
  ];

  if (options.dustCollector && item.technique !== "laser_marked") {
    lines.push(`M8 (Dust collector ON)`);
  }

  if (item.technique === "laser_marked") {
    lines.push(`M4 S0 (Laser dynamic power mode)`);
    lines.push(`G0 X${xStart.toFixed(3)} Y${yTopLine.toFixed(3)} Z${zTop.toFixed(3)}`);
    // Raster baseline engraving pass across the calculated flat plane zone
    const passStep = Math.max(0.4, fontSize * 0.22);
    const passes = Math.max(2, Math.round((yBotLine - yTopLine) / passStep));
    for (let i = 0; i <= passes; i++) {
      const py = Number((yTopLine + (i / passes) * (yBotLine - yTopLine)).toFixed(3));
      const fromX = i % 2 === 0 ? xStart : xEnd;
      const toX = i % 2 === 0 ? xEnd : xStart;
      lines.push(`G0 X${fromX.toFixed(3)} Y${py.toFixed(3)}`);
      lines.push(`G1 X${toX.toFixed(3)} Y${py.toFixed(3)} S820 F${Math.round(options.feedMmMin)}`);
    }
    lines.push(`M5 (Laser OFF)`);
  } else {
    // V-bit / engraving toolpath across character slots inside best flat plane
    lines.push(`M3 S${Math.round(options.rpm)}`);
    if (options.dwellSec > 0) lines.push(`G4 P${options.dwellSec.toFixed(1)}`);

    const chars = Array.from(displayText);
    const charSlot = chars.length > 0 ? estWidth / chars.length : estWidth;
    // Light perimeter bounding scribe check pass (commented reference)
    lines.push(`(Character envelope: X${xStart.toFixed(2)}..${xEnd.toFixed(2)} Y${yTopLine.toFixed(2)}..${yBotLine.toFixed(2)})`);
    for (let i = 0; i < chars.length; i++) {
      if (chars[i] === " ") continue;
      const cX0 = Number((xStart + i * charSlot + charSlot * 0.14).toFixed(3));
      const cX1 = Number((xStart + (i + 1) * charSlot - charSlot * 0.14).toFixed(3));
      const cYm = Number(cy.toFixed(3));
      const zSurf = evaluateSpoonSurfaceHeight(
        cX0 + midX,
        cYm,
        item.parameters,
        topGeometry,
        item.surface
      ).y;
      const localCutZ = Number((zSurf - Math.max(0.15, Math.min(3.0, hc?.carveDepthMm ?? options.engravingDepthMm))).toFixed(3));
      lines.push(`(Glyph '${chars[i]}')`);
      lines.push(`G0 X${cX0.toFixed(3)} Y${yTopLine.toFixed(3)} Z${safeZ.toFixed(3)}`);
      lines.push(`G1 Z${localCutZ.toFixed(3)} F${Math.round(options.plungeMmMin)}`);
      lines.push(`G1 X${cX1.toFixed(3)} Y${yTopLine.toFixed(3)} F${Math.round(options.feedMmMin)}`);
      lines.push(`G1 X${cX1.toFixed(3)} Y${yBotLine.toFixed(3)}`);
      lines.push(`G1 X${cX0.toFixed(3)} Y${yBotLine.toFixed(3)}`);
      lines.push(`G0 Z${safeZ.toFixed(3)}`);
    }
    lines.push(`M5`);
  }

  if (options.dustCollector && item.technique !== "laser_marked") {
    lines.push(`M9 (Dust collector OFF)`);
  }
  lines.push(`G0 X0.000 Y0.000 Z${safeZ.toFixed(3)}`);
  lines.push(`M30`);
  return lines.join("\n");
}

/**
 * Generates a single sequenced multi-spoon .nc program for the centered G54 stock lab,
 * inserting M0 blank-swap pauses between every ordered spoon in the queue.
 */
export function buildSequencedBatchQueueGcode(
  batchName: string,
  items: BatchSpoonItem[],
  topGeometry: GeometryPath | undefined,
  options: BatchQueueGcodeOptions
): {
  code: string;
  lineCount: number;
  estimatedMinutes: number;
  ext: string;
} {
  const ext = getPostProcessorExtension(options.postProcessor);
  const header: string[] = [
    `(========================================================)`,
    `(SpoonGym Ordered Queue G-Code · ${batchName})`,
    `(Single-Stock G54 Lab Workflow | Total Spoons: ${items.length})`,
    `(Post-Processor: ${options.postProcessor.toUpperCase()})`,
    `(========================================================)`,
    `G90 G21 G17 G54`,
    "",
  ];

  const blocks: string[] = [];
  items.forEach((item, idx) => {
    if (idx > 0 && options.pauseBetweenSpoons) {
      if (options.spindleOffAtPause) blocks.push(`M5`);
      blocks.push(
        ...getPauseCommand(
          options.postProcessor,
          `Load #${item.orderIndex} ${item.sku} (${item.inscription}) · ${options.pauseNote}`
        )
      );
      blocks.push("");
    }
    const single = buildSingleItemEngraveGcode(item, topGeometry, options)
      .replace(/\nM30$/, "")
      .replace(/^G90 G21 G17 G54\n/, "");
    blocks.push(single, "");
  });

  const footer = [`M5`, `M9`, `G0 Z${(22 + options.safeZMm).toFixed(3)}`, `M30`];
  const fullCode = [...header, ...blocks, ...footer].join("\n");
  const estimatedMinutes = Number(
    (
      items.reduce((acc, it) => acc + Math.max(0.45, it.inscription.length * 0.08 + 0.35), 0) +
      (options.pauseBetweenSpoons ? Math.max(0, items.length - 1) * 0.5 : 0)
    ).toFixed(1)
  );

  return {
    code: fullCode,
    lineCount: fullCode.split("\n").length,
    estimatedMinutes,
    ext,
  };
}

/**
 * Generates a crisp 1:1 millimeter-scaled SVG CAD drawing for a single batch spoon
 * containing outer silhouette edge, bowl cavity, centerline, best-plane box, and inscription.
 */
export function buildSingleItemSvg(
  item: BatchSpoonItem,
  topGeometry: GeometryPath | undefined
): string {
  const L = Math.max(80, item.parameters.overallLength || 220);
  const pad = 12;
  const steps = 60;
  let maxHalfW = 10;
  const pts: Array<{ x: number; hw: number }> = [];
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * L;
    const hw = Math.max(0.8, evaluateSpoonSurfaceHeight(x, 0, item.parameters, topGeometry, "upper").halfW);
    if (hw > maxHalfW) maxHalfW = hw;
    pts.push({ x, hw });
  }

  const totalW = L + pad * 2;
  const totalH = maxHalfW * 2 + pad * 2 + 16;
  const cy = pad + maxHalfW;

  const upper = pts.map((p) => `${(pad + p.x).toFixed(2)},${(cy - p.hw).toFixed(2)}`);
  const lower = [...pts].reverse().map((p) => `${(pad + p.x).toFixed(2)},${(cy + p.hw).toFixed(2)}`);
  const outerPath = `M ${upper.join(" L ")} L ${lower.join(" L ")} Z`;

  const bowlL = Math.min(item.parameters.bowlLength || 68, L * 0.6);
  const bUpper: string[] = [];
  const bLower: string[] = [];
  for (let i = 0; i <= 24; i++) {
    const x = bowlL * 0.08 + (i / 24) * (bowlL * 0.8);
    const hw = evaluateSpoonSurfaceHeight(x, 0, item.parameters, topGeometry, "upper").halfW * 0.72;
    bUpper.push(`${(pad + x).toFixed(2)},${(cy - hw).toFixed(2)}`);
    bLower.unshift(`${(pad + x).toFixed(2)},${(cy + hw).toFixed(2)}`);
  }
  const bowlPath = `M ${bUpper.join(" L ")} L ${bLower.join(" L ")} Z`;

  const plane = findBestCarvingPlane(item.parameters, topGeometry, item.region, item.surface);
  const hc = item.parameters.handleCustomization;
  const display = escapeXml(hc?.isUppercase ? item.inscription.toUpperCase() : item.inscription);
  const fontSize = hc?.fontSizeMm ?? 5.2;
  const letterSpacing = hc?.letterSpacingMm ?? 0.9;
  const boxX = pad + plane.xCenter - plane.flatLengthMm * 0.5;
  const boxY = cy - plane.flatWidthMm * 0.5;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${totalW.toFixed(1)}mm" height="${totalH.toFixed(1)}mm" viewBox="0 0 ${totalW.toFixed(2)} ${totalH.toFixed(2)}">
  <title>${escapeXml(item.sku)} - ${display}</title>
  <g id="centerline" stroke="#94a3b8" stroke-width="0.25" stroke-dasharray="3,2,0.8,2" fill="none">
    <line x1="${(pad - 4).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(pad + L + 4).toFixed(2)}" y2="${cy.toFixed(2)}" />
  </g>
  <g id="outer_cut" stroke="#18181b" stroke-width="0.5" fill="none">
    <path d="${outerPath}" />
  </g>
  <g id="bowl_contour" stroke="#475569" stroke-width="0.25" fill="none">
    <path d="${bowlPath}" />
  </g>
  <g id="best_plane_zone" stroke="#0369a1" stroke-width="0.25" stroke-dasharray="1.8,1.2" fill="none">
    <rect x="${boxX.toFixed(2)}" y="${boxY.toFixed(2)}" width="${plane.flatLengthMm.toFixed(2)}" height="${plane.flatWidthMm.toFixed(2)}" />
  </g>
  <g id="engraving_text" fill="#18181b">
    <text x="${(pad + plane.xCenter).toFixed(2)}" y="${cy.toFixed(2)}" font-family="Georgia, serif" font-size="${fontSize.toFixed(2)}" letter-spacing="${letterSpacing.toFixed(2)}" text-anchor="middle" dominant-baseline="central">${display}</text>
  </g>
  <text x="${pad}" y="${(totalH - 4).toFixed(2)}" font-family="monospace" font-size="3.2" fill="#52525b">${escapeXml(item.sku)} · ${display} · ${item.region} · ${item.technique} · ${escapeXml(item.woodId.replace("wood_", ""))}</text>
</svg>`;
}

/**
 * Bundles every ordered spoon's engraving G-code (.nc), 1:1 CAD SVG (.svg),
 * manifest CSV, and G54 single-stock lab README into a single downloadable ZIP.
 */
export async function exportBatchProductionZip(
  batchName: string,
  items: BatchSpoonItem[],
  topGeometry: GeometryPath | undefined,
  options: BatchQueueGcodeOptions
): Promise<void> {
  const zip = new JSZip();
  const ext = getPostProcessorExtension(options.postProcessor);
  const gcodeFolder = zip.folder("gcode");
  const svgFolder = zip.folder("svg");

  const manifestRows = [
    "Order,SKU,Inscription,Zone,Surface,Technique,Wood,FontSize_mm,Track_mm,FitStatus,GcodeFile,SvgFile",
  ];

  for (const item of items) {
    const slug = `${String(item.orderIndex).padStart(3, "0")}_${sanitizeFileSlug(item.sku)}_${sanitizeFileSlug(item.inscription)}`;
    const gcodeFile = `${slug}${ext}`;
    const svgFile = `${slug}.svg`;

    const plane = findBestCarvingPlane(item.parameters, topGeometry, item.region, item.surface);
    const fit = auditCarvingFit(item.inscription, item.parameters.handleCustomization, plane);

    const gcode = buildSingleItemEngraveGcode(item, topGeometry, options);
    const svg = buildSingleItemSvg(item, topGeometry);

    gcodeFolder?.file(gcodeFile, gcode);
    svgFolder?.file(svgFile, svg);

    const esc = (v: string | number) => {
      const s = String(v);
      return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    manifestRows.push(
      [
        item.orderIndex,
        item.sku,
        item.inscription,
        item.region,
        item.surface,
        item.technique,
        item.woodId,
        (item.parameters.handleCustomization?.fontSizeMm ?? 5.2).toFixed(1),
        (item.parameters.handleCustomization?.letterSpacingMm ?? 0.9).toFixed(2),
        fit.fits ? "OK" : "OVERFLOW",
        `gcode/${gcodeFile}`,
        `svg/${svgFile}`,
      ]
        .map(esc)
        .join(",")
    );
  }

  zip.file("manifest.csv", manifestRows.join("\n"));
  zip.file(
    "README.txt",
    [
      `SpoonGym Batch Production Package · ${batchName}`,
      `Total Spoons: ${items.length}`,
      `Post-Processor: ${options.postProcessor.toUpperCase()}`,
      `Work Offset: Single Centered Lab Stock (G54)`,
      ``,
      `Folder Contents:`,
      `  manifest.csv   Ordered production schedule with typography & fit status`,
      `  gcode/         Per-spoon engraving/carving programs (${ext})`,
      `  svg/           1:1 mm-scaled CAD silhouette + engraving layer files`,
      ``,
      `Setup Checklist:`,
      `  1. Zero X0 Y0 at the center of the G54 billet before running #001.`,
      `  2. Probe Z0 on the spoon top surface inside the target plane zone.`,
      `  3. Confirm clamps are clear and locked before starting spindle.`,
    ].join("\n")
  );

  const blob = await zip.generateAsync({ type: "blob" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `spoongym-${sanitizeFileSlug(batchName)}-${items.length}-pack.zip`;
  a.click();
  URL.revokeObjectURL(url);
}
