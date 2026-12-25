import * as THREE from "three";
import { PatternVisualStyle, SurfacePatternConfig } from "../types/design";
import { PatternPolyline3D, SurfacePatternResult } from "./surfacePatternEngine";

export interface PatternPalette {
  parallel: number;
  growth: number;
  iso: number;
  backFace: number;
  stockWire: number;
  pinRing: number;
  isLightStage: boolean;
}

/**
 * Curated color pairings so carved vectors stay ultra-legible across
 * Hyper White Transparent, Frosted Quartz, X-Ray, and Dark Wood PBR stages.
 */
export function getPatternPalette(
  isLightStage: boolean,
  isXray: boolean,
  isWarmTerracotta = false
): PatternPalette {
  if (isWarmTerracotta && isLightStage) {
    return {
      parallel: 0x3b312d, // Warm architectural charcoal-umber ink
      growth: 0x9b5b47,   // Muted mineral terracotta
      iso: 0x7d6e67,      // Soft stone-taupe contour
      backFace: 0xb78e7e, // Ethereal blush-terracotta submerged line
      stockWire: 0x7d6f69,
      pinRing: 0xa4624c,
      isLightStage: true,
    };
  }
  if (isLightStage) {
    return {
      parallel: 0x0f172a, // Graphite architectural ink
      growth: 0x0284c7,   // Optical cyan-sapphire
      iso: 0x64748b,      // Precision platinum-slate
      backFace: 0x38bdf8, // Faint submerged sky vector
      stockWire: 0x475569,
      pinRing: 0x0ea5e9,
      isLightStage: true,
    };
  }
  if (isXray) {
    return {
      parallel: 0xf8fafc, // Hyper white radiograph line
      growth: 0x7dd3fc,   // Ice-cyan bio-growth trace
      iso: 0xcbd5e1,      // Silver iso contour
      backFace: 0x38bdf8, // Submerged Sequence B
      stockWire: 0x94a3b8,
      pinRing: 0xf8fafc,
      isLightStage: false,
    };
  }
  return {
    parallel: 0x38bdf8, // Crisp cyan vector
    growth: 0xf59e0b,   // Warm sculpted amber
    iso: 0xe2e8f0,      // Platinum silver contour
    backFace: 0x60a5fa,
    stockWire: 0x64748b,
    pinRing: 0x22d3ee,
    isLightStage: false,
  };
}

/**
 * Merges a collection of surface-normal-aligned 3D polylines into a single
 * triangular ridge/ribbon BufferGeometry (1 draw call per pattern kind!).
 */
function buildMergedRibbonGeometry(
  polylines: PatternPolyline3D[],
  halfWidth: number,
  ridgeHeight: number
): THREE.BufferGeometry | null {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const tangent = new THREE.Vector3();
  const nVec = new THREE.Vector3();
  const side = new THREE.Vector3();
  let vertOffset = 0;

  for (const pl of polylines) {
    const pts = pl.points;
    const nrms = pl.normals;
    const count = pts.length;
    if (count < 2) continue;

    const ringCount = pl.closed ? count + 1 : count;

    for (let i = 0; i < ringCount; i++) {
      const idx = i % count;
      const prev = pts[(idx - 1 + count) % count];
      const curr = pts[idx];
      const next = pts[(idx + 1) % count];

      if (!pl.closed && i === 0) {
        tangent.set(next.x - curr.x, next.y - curr.y, next.z - curr.z);
      } else if (!pl.closed && i === count - 1) {
        tangent.set(curr.x - prev.x, curr.y - prev.y, curr.z - prev.z);
      } else {
        tangent.set(next.x - prev.x, next.y - prev.y, next.z - prev.z);
      }
      if (tangent.lengthSq() < 1e-8) tangent.set(1, 0, 0);
      tangent.normalize();

      const n = nrms[idx] || { x: 0, y: 1, z: 0 };
      nVec.set(n.x, n.y, n.z).normalize();

      side.crossVectors(tangent, nVec);
      if (side.lengthSq() < 1e-6) side.set(0, 0, 1);
      side.normalize();

      // 3-vertex chamfered triangular ridge: Left edge, Raised Crest, Right edge
      const lx = curr.x - side.x * halfWidth;
      const ly = curr.y - side.y * halfWidth;
      const lz = curr.z - side.z * halfWidth;

      const cx = curr.x + nVec.x * ridgeHeight;
      const cy = curr.y + nVec.y * ridgeHeight;
      const cz = curr.z + nVec.z * ridgeHeight;

      const rx = curr.x + side.x * halfWidth;
      const ry = curr.y + side.y * halfWidth;
      const rz = curr.z + side.z * halfWidth;

      positions.push(lx, ly, lz, cx, cy, cz, rx, ry, rz);

      // Tilted side normals catch specular studio highlights crisply
      const lnX = nVec.x * 0.72 - side.x * 0.68;
      const lnY = nVec.y * 0.72 - side.y * 0.68;
      const lnZ = nVec.z * 0.72 - side.z * 0.68;
      const rnX = nVec.x * 0.72 + side.x * 0.68;
      const rnY = nVec.y * 0.72 + side.y * 0.68;
      const rnZ = nVec.z * 0.72 + side.z * 0.68;

      normals.push(lnX, lnY, lnZ, nVec.x, nVec.y, nVec.z, rnX, rnY, rnZ);

      if (i > 0) {
        const prevBase = vertOffset + (i - 1) * 3;
        const currBase = vertOffset + i * 3;
        // Left bevel strip
        indices.push(prevBase, currBase, prevBase + 1);
        indices.push(prevBase + 1, currBase, currBase + 1);
        // Right bevel strip
        indices.push(prevBase + 1, currBase + 1, prevBase + 2);
        indices.push(prevBase + 2, currBase + 1, currBase + 2);
      }
    }

    vertOffset += ringCount * 3;
  }

  if (positions.length === 0) return null;

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  geo.setIndex(indices);
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Merges polylines into a single LineSegments BufferGeometry for laser wire overlays.
 */
function buildMergedLineSegmentsGeometry(
  polylines: PatternPolyline3D[]
): THREE.BufferGeometry | null {
  const verts: number[] = [];
  for (const pl of polylines) {
    const pts = pl.points;
    if (pts.length < 2) continue;
    for (let i = 1; i < pts.length; i++) {
      verts.push(pts[i - 1].x, pts[i - 1].y, pts[i - 1].z);
      verts.push(pts[i].x, pts[i].y, pts[i].z);
    }
    if (pl.closed && pts.length > 2) {
      const last = pts[pts.length - 1];
      const first = pts[0];
      verts.push(last.x, last.y, last.z);
      verts.push(first.x, first.y, first.z);
    }
  }
  if (verts.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(verts, 3));
  geo.computeBoundingSphere();
  return geo;
}

/**
 * Builds an InstancedMesh showing exact 3-axis CNC plunge/stepover cadence beads.
 */
function buildToolpathDotsInstanced(
  polylines: PatternPolyline3D[],
  radius: number,
  color: number,
  opacity: number
): THREE.InstancedMesh | null {
  const points: THREE.Vector3[] = [];
  for (const pl of polylines) {
    const step = pl.kind === "parallel" ? 2 : 1;
    for (let i = 0; i < pl.points.length; i += step) {
      const p = pl.points[i];
      points.push(new THREE.Vector3(p.x, p.y + radius * 0.45, p.z));
      if (points.length >= 2400) break;
    }
    if (points.length >= 2400) break;
  }
  if (points.length === 0) return null;

  const geo = new THREE.SphereGeometry(radius, 8, 6);
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.42,
    roughness: 0.25,
    metalness: 0.2,
    transparent: opacity < 0.99,
    opacity,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, points.length);
  const dummy = new THREE.Matrix4();
  points.forEach((pt, idx) => {
    dummy.makeTranslation(pt.x, pt.y, pt.z);
    mesh.setMatrixAt(idx, dummy);
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
  return mesh;
}

/**
 * Constructs the full 3D pattern visualization group according to the active
 * `visualStyle`, finish polarity (hyper-white light vs dark), and Sequence B toggle.
 */
export function createPatternVisualizationGroup(
  patternResult: SurfacePatternResult,
  config: SurfacePatternConfig,
  palette: PatternPalette
): THREE.Group {
  const group = new THREE.Group();
  group.name = "surface_patterns";

  const visualStyle: PatternVisualStyle = config.visualStyle || "luminous_tubes";
  const widthMm = Math.max(0.28, Math.min(1.6, config.lineWidthMm ?? 0.72));
  const carveDepth = Math.max(0.2, Math.min(2.0, config.carveDepthMm ?? 0.9));

  const byKind = {
    parallel: patternResult.polylines3D.filter((p) => p.kind === "parallel"),
    differential_growth: patternResult.polylines3D.filter((p) => p.kind === "differential_growth"),
    contour_iso: patternResult.polylines3D.filter((p) => p.kind === "contour_iso"),
  };

  const layerSpecs: Array<{
    key: keyof typeof byKind;
    color: number;
    widthScale: number;
    heightScale: number;
    opacity: number;
  }> = [
    { key: "parallel", color: palette.parallel, widthScale: 0.65, heightScale: 0.48, opacity: 0.88 },
    { key: "contour_iso", color: palette.iso, widthScale: 0.72, heightScale: 0.56, opacity: 0.84 },
    { key: "differential_growth", color: palette.growth, widthScale: 1.08, heightScale: 0.82, opacity: 0.96 },
  ];

  for (const spec of layerSpecs) {
    const polys = byKind[spec.key];
    if (polys.length === 0) continue;

    if (visualStyle === "luminous_tubes") {
      const geo = buildMergedRibbonGeometry(
        polys,
        widthMm * 0.55 * spec.widthScale,
        carveDepth * 0.52 * spec.heightScale
      );
      if (geo) {
        const mat = new THREE.MeshStandardMaterial({
          color: spec.color,
          emissive: spec.color,
          emissiveIntensity: palette.isLightStage ? 0.14 : 0.48,
          roughness: 0.24,
          metalness: 0.35,
          transparent: true,
          opacity: spec.opacity,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -2,
        });
        const mesh = new THREE.Mesh(geo, mat);
        mesh.renderOrder = 6;
        group.add(mesh);
      }
      // Subtle hairline crest for razor precision
      const lineGeo = buildMergedLineSegmentsGeometry(polys);
      if (lineGeo) {
        const lineMat = new THREE.LineBasicMaterial({
          color: palette.isLightStage ? spec.color : 0xffffff,
          transparent: true,
          opacity: palette.isLightStage ? 0.5 : 0.42,
        });
        const lines = new THREE.LineSegments(lineGeo, lineMat);
        lines.renderOrder = 7;
        group.add(lines);
      }
    } else if (visualStyle === "engraved_ribbon") {
      // Wide flat bevelled dark/contrast groove + crisp hairline lip
      const grooveGeo = buildMergedRibbonGeometry(
        polys,
        widthMm * 0.82 * spec.widthScale,
        0.16 * spec.heightScale
      );
      if (grooveGeo) {
        const mat = new THREE.MeshStandardMaterial({
          color: palette.isLightStage ? 0x0f172a : spec.color,
          roughness: 0.72,
          metalness: 0.12,
          transparent: true,
          opacity: palette.isLightStage ? 0.82 : 0.9,
          side: THREE.DoubleSide,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2,
        });
        const mesh = new THREE.Mesh(grooveGeo, mat);
        mesh.renderOrder = 6;
        group.add(mesh);
      }
    } else if (visualStyle === "laser_wire") {
      const lineGeo = buildMergedLineSegmentsGeometry(polys);
      if (lineGeo) {
        const lineMat = new THREE.LineBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: Math.min(1, spec.opacity + 0.08),
        });
        const lines = new THREE.LineSegments(lineGeo, lineMat);
        lines.renderOrder = 7;
        group.add(lines);
      }
    } else if (visualStyle === "toolpath_dots") {
      const lineGeo = buildMergedLineSegmentsGeometry(polys);
      if (lineGeo) {
        const guideMat = new THREE.LineBasicMaterial({
          color: spec.color,
          transparent: true,
          opacity: 0.32,
        });
        const guide = new THREE.LineSegments(lineGeo, guideMat);
        guide.renderOrder = 5;
        group.add(guide);
      }
      const dots = buildToolpathDotsInstanced(
        polys,
        Math.max(0.45, widthMm * 0.75 * spec.widthScale),
        spec.color,
        0.92
      );
      if (dots) {
        dots.renderOrder = 7;
        group.add(dots);
      }
    }
  }

  // Optional Sequence B mirrored underside CNC relief preview (stunning in transparent modes!)
  if (config.showSequenceB && patternResult.backPolylines3D.length > 0) {
    const backGeo = buildMergedLineSegmentsGeometry(patternResult.backPolylines3D);
    if (backGeo) {
      const backMat = new THREE.LineBasicMaterial({
        color: palette.backFace,
        transparent: true,
        opacity: palette.isLightStage ? 0.58 : 0.68,
      });
      const backLines = new THREE.LineSegments(backGeo, backMat);
      backLines.renderOrder = 4;
      group.add(backLines);
    }
  }

  return group;
}

/**
 * Builds the optional 3D CNC Stock Block wireframe cage & 4 asymmetric registration pins
 * surrounding the spoon for double-sequence fabrication verification.
 */
export function createCncStockBlockGroup(
  patternResult: SurfacePatternResult,
  config: SurfacePatternConfig,
  palette: PatternPalette,
  centerY: number
): THREE.Group {
  const group = new THREE.Group();
  group.name = "cnc_stock_block";

  const { blockBounds, registrationPins, midX } = patternResult;
  const blockH = Math.max(18, Math.min(80, config.cncBlockThicknessMm || 32));
  const w = blockBounds.width;
  const d = blockBounds.height;

  const boxGeo = new THREE.BoxGeometry(w, blockH, d);
  const edgesGeo = new THREE.EdgesGeometry(boxGeo);
  boxGeo.dispose();

  const edgeMat = new THREE.LineBasicMaterial({
    color: palette.stockWire,
    transparent: true,
    opacity: palette.isLightStage ? 0.42 : 0.36,
  });
  const cage = new THREE.LineSegments(edgesGeo, edgeMat);
  cage.position.set(
    (blockBounds.minX + blockBounds.maxX) * 0.5 - midX,
    centerY,
    -(blockBounds.minY + blockBounds.maxY) * 0.5
  );
  group.add(cage);

  // Subtle translucent billet shell (never occludes spoon!)
  const shellGeo = new THREE.BoxGeometry(w, blockH, d);
  const shellMat = new THREE.MeshBasicMaterial({
    color: palette.isLightStage ? 0xffffff : 0x38bdf8,
    transparent: true,
    opacity: palette.isLightStage ? 0.08 : 0.035,
    depthWrite: false,
    side: THREE.FrontSide,
  });
  const shell = new THREE.Mesh(shellGeo, shellMat);
  shell.position.copy(cage.position);
  shell.renderOrder = 0;
  group.add(shell);

  // 4 Registration Index Pins piercing the stock corners
  const pinGeo = new THREE.CylinderGeometry(
    Math.max(1.2, (config.cncPinDiameterMm || 6) * 0.5),
    Math.max(1.2, (config.cncPinDiameterMm || 6) * 0.5),
    blockH + 8,
    18
  );
  const pinMat = new THREE.MeshStandardMaterial({
    color: palette.pinRing,
    emissive: palette.pinRing,
    emissiveIntensity: palette.isLightStage ? 0.15 : 0.45,
    transparent: true,
    opacity: 0.72,
    roughness: 0.25,
    metalness: 0.5,
  });

  for (const pin of registrationPins) {
    const pMesh = new THREE.Mesh(pinGeo, pinMat);
    pMesh.position.set(pin.x - midX, centerY, -pin.y);
    pMesh.renderOrder = 3;
    group.add(pMesh);
  }

  return group;
}
