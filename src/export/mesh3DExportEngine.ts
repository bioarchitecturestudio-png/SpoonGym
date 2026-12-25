import JSZip from "jszip";
import * as THREE from "three";
import { DesignState } from "../types/design";
import {
  exportDoubleSequenceCncDxf,
  exportDoubleSequenceCncSvg,
} from "../geometry/surfacePatternEngine";
import {
  buildGcodeToolpathProgram,
} from "../analysis/gcodeToolpathEngine";
import {
  CncCalculationResult,
  CncCalculatorInput,
} from "../analysis/cncMachiningCalculator";
import { SpoonFabricationMetrics } from "../analysis/spoonFabricationMetrics";
import { getWoodStructuralRecord } from "../materials/woodStructuralDataset";
import { evaluateHankinsonStrength } from "../geometry/grainFlow3D";

export interface ExportMeshStats {
  vertices: number;
  triangles: number;
  bboxMm: { l: number; w: number; h: number };
}

function sanitizeFileSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_|_$/g, "") || "spoon"
  );
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1200);
}

/**
 * Normalizes a BufferGeometry into safe world-axis coordinates for CAD/CAM
 * (Z-up in STL/3MF for PrusaSlicer/Fusion/VCarve compatibility: X=length, Y=width, Z=thickness/height).
 */
function mapPointToCadZUp(
  x: number,
  y: number,
  z: number,
  cadZUp: boolean
): [number, number, number] {
  if (!cadZUp) return [x, y, z];
  // Three.js (X length, Y up, Z depth) -> CAD/CAM (X length, Y width, Z up)
  return [x, -z, y];
}

export function inspectExportMeshStats(geometry: THREE.BufferGeometry): ExportMeshStats {
  const pos = geometry.getAttribute("position");
  const idx = geometry.getIndex();
  const vertices = pos ? pos.count : 0;
  const triangles = idx ? Math.floor(idx.count / 3) : Math.floor(vertices / 3);
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const bb = geometry.boundingBox;
  const l = bb ? Math.round(bb.max.x - bb.min.x) : 0;
  const h = bb ? Math.round(bb.max.y - bb.min.y) : 0;
  const w = bb ? Math.round(bb.max.z - bb.min.z) : 0;
  return { vertices, triangles, bboxMm: { l, w, h } };
}

/**
 * Exports a Three.js BufferGeometry to a strict IEEE-754 little-endian Binary STL ArrayBuffer.
 * Defaults to CAD/CAM Z-up millimeter coordinates ready for Fusion 360, VCarve, and slicers.
 */
export function exportBufferGeometryToBinaryStl(
  geometry: THREE.BufferGeometry,
  headerLabel = "SpoonGym Generative Spoon STL (mm, Z-up)",
  cadZUp = true
): ArrayBuffer {
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
  const idx = geometry.getIndex();
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);

  const buffer = new ArrayBuffer(84 + triCount * 50);
  const view = new DataView(buffer);

  // 80-byte ASCII header
  const headerBytes = new TextEncoder().encode(headerLabel.slice(0, 80));
  for (let i = 0; i < headerBytes.length; i++) {
    view.setUint8(i, headerBytes[i]);
  }
  // Triangle count
  view.setUint32(80, triCount, true);

  let offset = 84;
  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx.getX(t * 3) : t * 3;
    const i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;

    const p0 = mapPointToCadZUp(pos.getX(i0), pos.getY(i0), pos.getZ(i0), cadZUp);
    const p1 = mapPointToCadZUp(pos.getX(i1), pos.getY(i1), pos.getZ(i1), cadZUp);
    const p2 = mapPointToCadZUp(pos.getX(i2), pos.getY(i2), pos.getZ(i2), cadZUp);

    // Outward face normal via cross product
    const ux = p1[0] - p0[0];
    const uy = p1[1] - p0[1];
    const uz = p1[2] - p0[2];
    const vx = p2[0] - p0[0];
    const vy = p2[1] - p0[1];
    const vz = p2[2] - p0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    view.setFloat32(offset, nx, true);
    view.setFloat32(offset + 4, ny, true);
    view.setFloat32(offset + 8, nz, true);

    view.setFloat32(offset + 12, p0[0], true);
    view.setFloat32(offset + 16, p0[1], true);
    view.setFloat32(offset + 20, p0[2], true);

    view.setFloat32(offset + 24, p1[0], true);
    view.setFloat32(offset + 28, p1[1], true);
    view.setFloat32(offset + 32, p1[2], true);

    view.setFloat32(offset + 36, p2[0], true);
    view.setFloat32(offset + 40, p2[1], true);
    view.setFloat32(offset + 44, p2[2], true);

    view.setUint16(offset + 48, 0, true); // attribute byte count
    offset += 50;
  }

  return buffer;
}

/**
 * Exports a sculpted spoon BufferGeometry to Wavefront OBJ with welded smooth normals,
 * UVs, and optional separate named pattern relief mesh object (`o pattern_relief`).
 */
export function exportSpoonToObj(
  geometry: THREE.BufferGeometry,
  patternReliefGeos: THREE.BufferGeometry[] = [],
  options?: { cadZUp?: boolean; objectName?: string }
): string {
  const cadZUp = options?.cadZUp ?? true;
  const objName = sanitizeFileSlug(options?.objectName || "spoon_body");

  const lines: string[] = [
    "# SpoonGym - Generative spoon generator Wavefront OBJ",
    `# Units: millimeters | Coordinate Frame: ${cadZUp ? "Z-Up (CAD/CAM)" : "Y-Up (Three.js)"}`,
    "",
  ];

  let vOffset = 1;
  let vtOffset = 1;
  let vnOffset = 1;

  const appendMesh = (geo: THREE.BufferGeometry, name: string) => {
    const pos = geo.getAttribute("position") as THREE.BufferAttribute | undefined;
    if (!pos || pos.count === 0) return;

    if (!geo.getAttribute("normal")) geo.computeVertexNormals();
    const norm = geo.getAttribute("normal") as THREE.BufferAttribute | undefined;
    const uv = geo.getAttribute("uv") as THREE.BufferAttribute | undefined;
    const idx = geo.getIndex();

    lines.push(`o ${name}`);
    for (let i = 0; i < pos.count; i++) {
      const [x, y, z] = mapPointToCadZUp(pos.getX(i), pos.getY(i), pos.getZ(i), cadZUp);
      lines.push(`v ${x.toFixed(4)} ${y.toFixed(4)} ${z.toFixed(4)}`);
    }

    if (uv) {
      for (let i = 0; i < uv.count; i++) {
        lines.push(`vt ${uv.getX(i).toFixed(5)} ${uv.getY(i).toFixed(5)}`);
      }
    }

    if (norm) {
      for (let i = 0; i < norm.count; i++) {
        const [nx, ny, nz] = mapPointToCadZUp(norm.getX(i), norm.getY(i), norm.getZ(i), cadZUp);
        lines.push(`vn ${nx.toFixed(5)} ${ny.toFixed(5)} ${nz.toFixed(5)}`);
      }
    }

    const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);
    const hasUv = Boolean(uv);
    const hasNorm = Boolean(norm);

    for (let t = 0; t < triCount; t++) {
      const a = (idx ? idx.getX(t * 3) : t * 3);
      const b = (idx ? idx.getX(t * 3 + 1) : t * 3 + 1);
      const c = (idx ? idx.getX(t * 3 + 2) : t * 3 + 2);
      const fmtRef = (vi: number) => {
        const vIdx = vOffset + vi;
        if (hasUv && hasNorm) return `${vIdx}/${vtOffset + vi}/${vnOffset + vi}`;
        if (hasNorm) return `${vIdx}//${vnOffset + vi}`;
        if (hasUv) return `${vIdx}/${vtOffset + vi}`;
        return `${vIdx}`;
      };
      lines.push(`f ${fmtRef(a)} ${fmtRef(b)} ${fmtRef(c)}`);
    }

    lines.push("");
    vOffset += pos.count;
    if (uv) vtOffset += uv.count;
    if (norm) vnOffset += norm.count;
  };

  appendMesh(geometry, objName);

  if (patternReliefGeos.length > 0) {
    patternReliefGeos.forEach((pGeo, i) => {
      appendMesh(pGeo, `pattern_relief_${i + 1}`);
    });
  }

  return lines.join("\n");
}

/**
 * Generates an Open Packaging Conventions compliant .3mf archive (ZIP) in millimeter units
 * with embedded hardwood display color for PrusaSlicer, Bambu Studio, Cura, and Fusion 360.
 */
export async function exportSpoonTo3mfBlob(
  geometry: THREE.BufferGeometry,
  woodHex = "#7a5234",
  designName = "Spoon"
): Promise<Blob> {
  const pos = geometry.getAttribute("position") as THREE.BufferAttribute;
  const idx = geometry.getIndex();
  const triCount = idx ? Math.floor(idx.count / 3) : Math.floor(pos.count / 3);

  const hexClean = /^#?[0-9a-fA-F]{6}$/.test(woodHex)
    ? `#${woodHex.replace("#", "").toUpperCase()}FF`
    : "#7A5234FF";

  const vertLines: string[] = new Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const [x, y, z] = mapPointToCadZUp(pos.getX(i), pos.getY(i), pos.getZ(i), true);
    vertLines[i] = `          <vertex x="${x.toFixed(4)}" y="${y.toFixed(4)}" z="${z.toFixed(4)}" />`;
  }

  const triLines: string[] = new Array(triCount);
  for (let t = 0; t < triCount; t++) {
    const a = idx ? idx.getX(t * 3) : t * 3;
    const b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
    const c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
    triLines[t] = `          <triangle v1="${a}" v2="${b}" v3="${c}" pid="1" p1="0" />`;
  }

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml" />
  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml" />
</Types>`;

  const relsXml = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" />
</Relationships>`;

  const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
  <metadata name="Title">${designName.replace(/[<>&"]/g, "")}</metadata>
  <metadata name="Application">SpoonGym — Generative spoon generator</metadata>
  <resources>
    <basematerials id="1">
      <base name="Hardwood" displaycolor="${hexClean}" />
    </basematerials>
    <object id="2" type="model">
      <mesh>
        <vertices>
${vertLines.join("\n")}
        </vertices>
        <triangles>
${triLines.join("\n")}
        </triangles>
      </mesh>
    </object>
  </resources>
  <build>
    <item objectid="2" />
  </build>
</model>`;

  const zip = new JSZip();
  zip.file("[Content_Types].xml", contentTypesXml);
  zip.file("_rels/.rels", relsXml);
  zip.file("3D/3dmodel.model", modelXml);

  return zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
}

export function downloadBinaryStl(
  geometry: THREE.BufferGeometry,
  designName: string
): void {
  const buf = exportBufferGeometryToBinaryStl(geometry, `${designName} - SpoonGym`);
  const blob = new Blob([buf], { type: "model/stl" });
  triggerBlobDownload(blob, `${sanitizeFileSlug(designName)}_3d_mm.stl`);
}

export function downloadObjFile(
  geometry: THREE.BufferGeometry,
  designName: string,
  patternReliefGeos: THREE.BufferGeometry[] = []
): void {
  const objText = exportSpoonToObj(geometry, patternReliefGeos, {
    cadZUp: true,
    objectName: designName,
  });
  const blob = new Blob([objText], { type: "text/plain;charset=utf-8" });
  triggerBlobDownload(
    blob,
    `${sanitizeFileSlug(designName)}${patternReliefGeos.length > 0 ? "_relief" : ""}.obj`
  );
}

export async function download3mfFile(
  geometry: THREE.BufferGeometry,
  woodHex: string,
  designName: string
): Promise<void> {
  const blob = await exportSpoonTo3mfBlob(geometry, woodHex, designName);
  triggerBlobDownload(blob, `${sanitizeFileSlug(designName)}_3d.3mf`);
}

export interface ShopPackExportArgs {
  design: DesignState;
  geometry: THREE.BufferGeometry;
  patternReliefGeos: THREE.BufferGeometry[];
  cncInput: CncCalculatorInput;
  cncResult: CncCalculationResult;
  fabMetrics: SpoonFabricationMetrics;
  grainAngleDeg: number;
  midX: number;
}

/**
 * Generates and downloads a complete single-click CNC Shop Pack (.zip) containing:
 * Binary STL, OBJ (with optional pattern relief), 3MF, Seq A & Seq B .nc G-code,
 * double-sequence SVG & R12 DXF sheets, and a full fabrication setup sheet.
 */
export async function downloadCncShopPackZip(args: ShopPackExportArgs): Promise<void> {
  const {
    design,
    geometry,
    patternReliefGeos,
    cncInput,
    cncResult,
    fabMetrics,
    grainAngleDeg,
    midX,
  } = args;
  const slug = sanitizeFileSlug(design.name || "spoon");
  const wood = getWoodStructuralRecord(cncInput.woodId);
  const hank = evaluateHankinsonStrength(wood, grainAngleDeg);

  const zip = new JSZip();

  // 1. Watertight 3D CAD/CAM meshes
  const stlBuf = exportBufferGeometryToBinaryStl(geometry, `${design.name} - Shop Pack STL`);
  zip.file(`${slug}_3d_mm.stl`, stlBuf);

  const objText = exportSpoonToObj(geometry, patternReliefGeos, {
    cadZUp: true,
    objectName: slug,
  });
  zip.file(`${slug}${patternReliefGeos.length > 0 ? "_relief" : ""}.obj`, objText);

  const mfBlob = await exportSpoonTo3mfBlob(geometry, wood.swatchHex, design.name || "Spoon");
  zip.file(`${slug}_3d.3mf`, mfBlob);

  // 2. Double-Sequence GRBL / LinuxCNC metric .nc toolpaths
  const seqA = buildGcodeToolpathProgram(
    design.parameters,
    design.topGeometry,
    cncInput,
    cncResult,
    "A",
    midX
  );
  const seqB = buildGcodeToolpathProgram(
    design.parameters,
    design.topGeometry,
    cncInput,
    cncResult,
    "B",
    midX
  );
  zip.file(`gcode/${slug}_seqA_top_bowl.nc`, seqA.gcodeText);
  zip.file(`gcode/${slug}_seqB_back_relief.nc`, seqB.gcodeText);

  // 3. Double-Sequence 2D Vector CNC Sheets
  zip.file(`vectors/${slug}_double_seq.svg`, exportDoubleSequenceCncSvg(design));
  zip.file(`vectors/${slug}_double_seq.dxf`, exportDoubleSequenceCncDxf(design));

  // 4. Production Setup & Engineering Summary Sheet
  const meshStats = inspectExportMeshStats(geometry);
  const setupSheet = [
    "================================================================",
    "SPOONGYM — GENERATIVE SPOON GENERATOR 3-AXIS CNC PACK",
    "================================================================",
    `Project:          ${design.name || "Spoon"}`,
    `Generated:        ${new Date().toISOString()}`,
    `Coordinate Frame: Millimeters, Z-Up (G54 X0 Left, Y0 Center, Z0 Stock Top)`,
    "",
    "1. PART & STOCK METRICS",
    "-----------------------",
    `Overall Span:     ${meshStats.bboxMm.l} x ${meshStats.bboxMm.w} x ${meshStats.bboxMm.h} mm`,
    `Part Volume:      ${fabMetrics.volumeCm3} cm3`,
    `Surface Area:     ${fabMetrics.surfaceAreaCm2} cm2`,
    `Estimated Mass:   ${fabMetrics.massGrams} g (${wood.name})`,
    `Stock Billet:     ${Math.round(seqA.stockBounds.maxX - seqA.stockBounds.minX)} x ${Math.round(seqA.stockBounds.maxZ - seqA.stockBounds.minZ)} x ${Math.round(Math.abs(seqA.stockBounds.topY - seqA.stockBounds.bottomY))} mm`,
    `Stock Waste:      ${fabMetrics.wastePct}%`,
    `Mesh Topology:    ${meshStats.triangles.toLocaleString()} triangles / ${meshStats.vertices.toLocaleString()} vertices`,
    "",
    "2. WOOD SPECIES & GRAIN-ANGLE STRENGTH (HANKINSON)",
    "--------------------------------------------------",
    `Species:          ${wood.name} (${wood.botanicalName})`,
    `Density / Janka:  ${wood.densityKgM3} kg/m3 | ${wood.jankaLbf} lbf`,
    `Grain Angle:      ${grainAngleDeg >= 0 ? "+" : ""}${grainAngleDeg.toFixed(1)} deg (${hank.riskLabel})`,
    `Effective E(th):  ${hank.effMoeGpa.toFixed(2)} GPa (base ${wood.moeLongGpa} GPa)`,
    `Effective MOR:    ${hank.effMorMpa.toFixed(1)} MPa (${hank.retentionPct.toFixed(0)}% retained)`,
    `Finish Grit:      ${wood.recommendedFinishGrit}`,
    `Food-Safe Note:   ${wood.foodSafetyNote}`,
    "",
    "3. CNC MACHINING & CHIPSIZE PARAMETERS",
    "--------------------------------------",
    `Tool Profile:     ${cncInput.toolType} | ${cncInput.toolDiameterMm.toFixed(2)} mm | ${cncInput.flutes} flutes`,
    `Spindle Speed:    ${Math.round(cncInput.rpm)} RPM`,
    `Feed Rate:        ${Math.round(cncInput.feedMmMin)} mm/min`,
    `Stepover / DoC:   ${cncInput.stepoverPct}% / ${cncInput.stepdownMm.toFixed(2)} mm`,
    `Eff. Chipload:    ${cncResult.effectiveChiploadMm.toFixed(4)} mm/tooth`,
    `Scallop Finish:   ${cncResult.scallopHeightUm} um (${cncResult.finishGrade})`,
    `Seq A Est Time:   ${seqA.estMinutes} min (${seqA.totalLines} lines)`,
    `Seq B Est Time:   ${seqB.estMinutes} min (${seqB.totalLines} lines)`,
    "",
    "4. PACKAGE CONTENTS",
    "-------------------",
    `- ${slug}_3d_mm.stl                    Binary STL (CAM & 3D print)`,
    `- ${slug}${patternReliefGeos.length > 0 ? "_relief" : ""}.obj                   Wavefront OBJ w/ welded normals`,
    `- ${slug}_3d.3mf                       3MF package w/ hardwood color`,
    `- gcode/${slug}_seqA_top_bowl.nc       Seq A Top Bowl 3-Axis G-Code`,
    `- gcode/${slug}_seqB_back_relief.nc    Seq B Flipped Back 3-Axis G-Code`,
    `- vectors/${slug}_double_seq.svg       Double-Sequence CNC Vector SVG`,
    `- vectors/${slug}_double_seq.dxf       Double-Sequence R12 DXF`,
    "",
    "Always dry-run Z clearance and verify spoilboard dowel pin alignment",
    "before running live spindle cuts. Open Source MIT — SpoonGym.",
  ].join("\n");

  zip.file("SETUP_SHEET.txt", setupSheet);

  const blob = await zip.generateAsync({
    type: "blob",
    compression: "DEFLATE",
    compressionOptions: { level: 6 },
  });
  triggerBlobDownload(blob, `${slug}_cnc_shop_pack.zip`);
}
