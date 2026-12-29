import * as THREE from "three";
import {
  GcodeMove,
  GcodePassType,
  GcodePassVisibility,
  GcodeProgram,
} from "../analysis/gcodeToolpathEngine";
import { CncToolType } from "../analysis/cncMachiningCalculator";
import {
  GcodeCollisionReport,
  getStockClampBoxes,
} from "../analysis/gcodeVerificationEngine";

export type GcodeColorMode = "pass" | "quality" | "feed" | "depth";

export interface GcodeLayerTraceOptions {
  enabled: boolean;
  activeLayer: number;
  isolateLayer: boolean;
  showSlicePlane: boolean;
}

export interface GcodePreviewLayerHandle {
  lineObj: THREE.LineSegments;
  ghostObj: THREE.LineSegments;
  moveIndices: number[]; // maps segment idx -> program move index
  baseOpacity: number;
}

export interface GcodePreviewHandles {
  group: THREE.Group;
  passLayers: Record<GcodePassType, GcodePreviewLayerHandle>;
  rapidLayer: GcodePreviewLayerHandle;
  plungeLayer: GcodePreviewLayerHandle;
  spindleGroup: THREE.Group;
  cutHaloMesh: THREE.Mesh;
  cutHaloMat: THREE.MeshBasicMaterial;
  datumGroup: THREE.Group;
  clampsGroup: THREE.Group;
  clampMats: THREE.MeshStandardMaterial[];
  baseClampColor: number;
  collisionGroup: THREE.Group;
  zDropLine: THREE.Line;
  zDropMat: THREE.LineBasicMaterial;
  // Layer-by-layer Mach3 trace simulation visuals
  layerTraceLine: THREE.LineSegments;
  layerGhostLine: THREE.LineSegments;
  layerPlaneGroup: THREE.Group;
  layerPlaneMat: THREE.MeshBasicMaterial;
  layerPlaneEdgeMat: THREE.LineBasicMaterial;
  loadedLayerIndex: number;
  loadedLayerMoveCount: number;
  isSeqB: boolean;
}

export interface GcodePalette {
  rough: number;
  semi: number;
  finish: number;
  cutout: number;
  hole: number;
  carve: number;
  rapid: number;
  plunge: number;
  ghost: number;
  spindleBody: number;
  collet: number;
  bit: number;
  haloCut: number;
  haloPlunge: number;
  haloRapid: number;
}

export function getGcodePalette(
  isLightStage: boolean,
  isWarmMineral: boolean
): GcodePalette {
  if (isWarmMineral && isLightStage) {
    return {
      rough: 0xc27b3a,
      semi: 0x5c7c8d,
      finish: 0x3b312d,
      cutout: 0x4f7a65,
      hole: 0x0d9488,
      carve: 0xb45309,
      rapid: 0xb97a6c,
      plunge: 0xa16207,
      ghost: 0x8f7f78,
      spindleBody: 0x574c47,
      collet: 0x2f2926,
      bit: 0xd6cfc9,
      haloCut: 0x9b5b47,
      haloPlunge: 0xd97706,
      haloRapid: 0xb97a6c,
    };
  }
  if (isLightStage) {
    return {
      rough: 0xd97706,
      semi: 0x0284c7,
      finish: 0x0f172a,
      cutout: 0x059669,
      hole: 0x0891b2,
      carve: 0x9333ea,
      rapid: 0xe11d48,
      plunge: 0xb45309,
      ghost: 0x64748b,
      spindleBody: 0x475569,
      collet: 0x1e293b,
      bit: 0xcbd5e1,
      haloCut: 0x0284c7,
      haloPlunge: 0xd97706,
      haloRapid: 0xe11d48,
    };
  }
  return {
    rough: 0xf59e0b,
    semi: 0x38bdf8,
    finish: 0xf8fafc,
    cutout: 0x34d399,
    hole: 0x2dd4bf,
    carve: 0xe879f9,
    rapid: 0xfb7185,
    plunge: 0xfbbf24,
    ghost: 0x94a3b8,
    spindleBody: 0x94a3b8,
    collet: 0x334155,
    bit: 0xe2e8f0,
    haloCut: 0x38bdf8,
    haloPlunge: 0xf59e0b,
    haloRapid: 0xfb7185,
  };
}

const _tmpCol = new THREE.Color();

function getMoveColorRgb(
  m: GcodeMove,
  colorMode: GcodeColorMode,
  fallbackHex: number,
  program: GcodeProgram
): [number, number, number] {
  if (colorMode === "pass") {
    _tmpCol.setHex(fallbackHex);
    return [_tmpCol.r, _tmpCol.g, _tmpCol.b];
  }
  if (colorMode === "quality") {
    if (m.qualityGrade === "fine") _tmpCol.setHex(0x10b981);
    else if (m.qualityGrade === "optimal") _tmpCol.setHex(0x0284c7);
    else if (m.qualityGrade === "heavy") _tmpCol.setHex(0xf59e0b);
    else if (m.qualityGrade === "risk") _tmpCol.setHex(0xef4444);
    else _tmpCol.setHex(0x94a3b8);
    return [_tmpCol.r, _tmpCol.g, _tmpCol.b];
  }
  if (colorMode === "feed") {
    if (m.kind === "rapid") {
      _tmpCol.setHex(0xe879f9);
      return [_tmpCol.r, _tmpCol.g, _tmpCol.b];
    }
    const span = Math.max(100, program.maxFeedMmMin - program.minFeedMmMin);
    const t = Math.max(0, Math.min(1, (m.feedMmMin - program.minFeedMmMin) / span));
    _tmpCol.setHSL(0.62 - t * 0.54, 0.85, 0.52);
    return [_tmpCol.r, _tmpCol.g, _tmpCol.b];
  }
  // depth mode: shallow (cyan) -> deep concavity (amber/rose)
  const zSpan = Math.max(1, program.zMaxMm - program.zMinMm);
  const t = Math.max(0, Math.min(1, (m.cncZ - program.zMinMm) / zSpan));
  _tmpCol.setHSL(0.03 + t * 0.58, 0.82, 0.52);
  return [_tmpCol.r, _tmpCol.g, _tmpCol.b];
}

function buildLayerHandle(
  name: string,
  coords: number[],
  colors: number[],
  moveIndices: number[],
  useVertexColors: boolean,
  color: number,
  opacity: number,
  ghostColor: number,
  ghostOpacity: number,
  renderOrder: number
): GcodePreviewLayerHandle {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
  if (useVertexColors && colors.length === coords.length) {
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  }
  geo.setDrawRange(0, 0);

  const mat = new THREE.LineBasicMaterial({
    color: useVertexColors ? 0xffffff : color,
    vertexColors: useVertexColors,
    transparent: true,
    opacity,
    depthWrite: false,
  });

  const lineObj = new THREE.LineSegments(geo, mat);
  lineObj.name = name;
  lineObj.renderOrder = renderOrder;

  const ghostMat = new THREE.LineBasicMaterial({
    color: ghostColor,
    transparent: true,
    opacity: ghostOpacity,
    depthWrite: false,
  });
  const ghostGeo = new THREE.BufferGeometry();
  ghostGeo.setAttribute("position", geo.getAttribute("position"));
  ghostGeo.setDrawRange(0, coords.length / 3);

  const ghostObj = new THREE.LineSegments(ghostGeo, ghostMat);
  ghostObj.name = `${name}_ghost`;
  ghostObj.renderOrder = renderOrder - 1;

  return { lineObj, ghostObj, moveIndices, baseOpacity: opacity };
}

/**
 * Binary-search how many segments in a monotonically sorted moveIndices array
 * have index <= activeIndex. O(log n) for zero-stutter 60fps playback.
 */
function countSegmentsUpTo(moveIndices: number[], activeIndex: number): number {
  let lo = 0;
  let hi = moveIndices.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (moveIndices[mid] <= activeIndex) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/**
 * Builds 4 low-profile anodized CNC corner hold-down L-clamps around the stock perimeter.
 */
function createStockFixtureClamps(
  bounds: GcodeProgram["stockBounds"],
  isLightStage: boolean,
  isWarmMineral: boolean
): { clamps: THREE.Group; clampMats: THREE.MeshStandardMaterial[]; baseClampColor: number } {
  const clamps = new THREE.Group();
  clamps.name = "gcode_fixture_clamps";

  const baseClampColor = isWarmMineral ? 0x4b413c : isLightStage ? 0x334155 : 0x64748b;
  const boltMat = new THREE.MeshStandardMaterial({
    color: 0xd4a46a,
    roughness: 0.28,
    metalness: 0.88,
  });

  const barGeo = new THREE.BoxGeometry(16, 4.2, 7.5);
  const footGeo = new THREE.BoxGeometry(7.5, Math.max(8, bounds.topY - bounds.bottomY + 4), 7.5);
  const boltGeo = new THREE.CylinderGeometry(2.1, 2.1, 3.2, 12);

  const corners: Array<[number, number, number]> = [
    [bounds.minX, bounds.minZ, -1],
    [bounds.maxX, bounds.minZ, -1],
    [bounds.minX, bounds.maxZ, 1],
    [bounds.maxX, bounds.maxZ, 1],
  ];

  const clampMats: THREE.MeshStandardMaterial[] = [];
  const yTop = bounds.topY + 2.1;
  const footH = Math.max(8, bounds.topY - bounds.bottomY + 4);
  for (let i = 0; i < corners.length; i++) {
    const [cx, cz, zSign] = corners[i];
    const xSign = cx < (bounds.minX + bounds.maxX) * 0.5 ? -1 : 1;
    const mat = new THREE.MeshStandardMaterial({
      color: baseClampColor,
      roughness: 0.36,
      metalness: 0.78,
    });
    clampMats.push(mat);

    const grp = new THREE.Group();
    grp.name = `gcode_clamp_${i}`;
    grp.position.set(cx + xSign * 2, yTop, cz + zSign * 2);

    const bar = new THREE.Mesh(barGeo, mat);
    bar.position.set(xSign * 4, 0, zSign * 1.5);
    grp.add(bar);

    const foot = new THREE.Mesh(footGeo, mat);
    foot.position.set(xSign * 9.5, -footH * 0.5 + 1.5, zSign * 1.5);
    grp.add(foot);

    const bolt = new THREE.Mesh(boltGeo, boltMat);
    bolt.position.set(xSign * 9.5, 3.1, zSign * 1.5);
    grp.add(bolt);

    clamps.add(grp);
  }
  return { clamps, clampMats, baseClampColor };
}

/**
 * Builds the complete interactive 3-axis G-code preview overlay with quality colorization,
 * multi-part spindle head, Z-drop depth hairline, G54 datum crosshair, and fixture clamps.
 */
export function createGcodePreview3DGroup(
  program: GcodeProgram,
  toolType: CncToolType,
  isLightStage: boolean,
  isWarmMineral: boolean,
  colorMode: GcodeColorMode = "pass"
): GcodePreviewHandles {
  const palette = getGcodePalette(isLightStage, isWarmMineral);
  const useVertexColors = colorMode !== "pass";
  const group = new THREE.Group();
  group.name = "gcode_preview_overlay";

  const buckets: Record<
    GcodePassType | "rapid" | "plunge",
    { coords: number[]; colors: number[]; moveIndices: number[] }
  > = {
    rough: { coords: [], colors: [], moveIndices: [] },
    semi: { coords: [], colors: [], moveIndices: [] },
    finish: { coords: [], colors: [], moveIndices: [] },
    cutout: { coords: [], colors: [], moveIndices: [] },
    hole: { coords: [], colors: [], moveIndices: [] },
    carve: { coords: [], colors: [], moveIndices: [] },
    rapid: { coords: [], colors: [], moveIndices: [] },
    plunge: { coords: [], colors: [], moveIndices: [] },
  };

  for (const m of program.moves) {
    const key =
      m.kind === "rapid" ? "rapid" : m.kind === "plunge" ? "plunge" : m.pass;
    const target = buckets[key];
    const [r, g, b] = getMoveColorRgb(m, colorMode, palette[key], program);
    target.coords.push(m.x0, m.y0, m.z0, m.x1, m.y1, m.z1);
    target.colors.push(r, g, b, r, g, b);
    target.moveIndices.push(m.index);
  }

  const passLayers: Record<GcodePassType, GcodePreviewLayerHandle> = {
    rough: buildLayerHandle(
      "gcode_rough",
      buckets.rough.coords,
      buckets.rough.colors,
      buckets.rough.moveIndices,
      useVertexColors,
      palette.rough,
      isLightStage ? 0.82 : 0.78,
      palette.ghost,
      isLightStage ? 0.14 : 0.1,
      6
    ),
    semi: buildLayerHandle(
      "gcode_semi",
      buckets.semi.coords,
      buckets.semi.colors,
      buckets.semi.moveIndices,
      useVertexColors,
      palette.semi,
      isLightStage ? 0.86 : 0.82,
      palette.ghost,
      isLightStage ? 0.14 : 0.1,
      7
    ),
    finish: buildLayerHandle(
      "gcode_finish",
      buckets.finish.coords,
      buckets.finish.colors,
      buckets.finish.moveIndices,
      useVertexColors,
      palette.finish,
      isLightStage ? 0.94 : 0.9,
      palette.ghost,
      isLightStage ? 0.12 : 0.08,
      8
    ),
    cutout: buildLayerHandle(
      "gcode_cutout",
      buckets.cutout.coords,
      buckets.cutout.colors,
      buckets.cutout.moveIndices,
      useVertexColors,
      palette.cutout,
      isLightStage ? 0.9 : 0.86,
      palette.ghost,
      isLightStage ? 0.14 : 0.1,
      9
    ),
    hole: buildLayerHandle(
      "gcode_hole",
      buckets.hole.coords,
      buckets.hole.colors,
      buckets.hole.moveIndices,
      useVertexColors,
      palette.hole,
      isLightStage ? 0.94 : 0.92,
      palette.ghost,
      isLightStage ? 0.16 : 0.12,
      10
    ),
    carve: buildLayerHandle(
      "gcode_carve",
      buckets.carve.coords,
      buckets.carve.colors,
      buckets.carve.moveIndices,
      useVertexColors,
      palette.carve,
      isLightStage ? 0.96 : 0.94,
      palette.ghost,
      isLightStage ? 0.16 : 0.12,
      11
    ),
  };

  const rapidLayer = buildLayerHandle(
    "gcode_rapids",
    buckets.rapid.coords,
    buckets.rapid.colors,
    buckets.rapid.moveIndices,
    useVertexColors,
    palette.rapid,
    isLightStage ? 0.42 : 0.36,
    palette.rapid,
    isLightStage ? 0.08 : 0.06,
    5
  );

  const plungeLayer = buildLayerHandle(
    "gcode_plunges",
    buckets.plunge.coords,
    buckets.plunge.colors,
    buckets.plunge.moveIndices,
    useVertexColors,
    palette.plunge,
    0.76,
    palette.ghost,
    0.08,
    5
  );

  (Object.values(passLayers) as GcodePreviewLayerHandle[]).forEach((h) => {
    group.add(h.ghostObj);
    group.add(h.lineObj);
  });
  group.add(rapidLayer.ghostObj, rapidLayer.lineObj);
  group.add(plungeLayer.ghostObj, plungeLayer.lineObj);

  // --- Multi-Part Procedural CNC Spindle & Router Bit Assembly ---
  // Origin (0,0,0) = exact cutting tip point
  const isSeqB = program.sequence === "B";
  const spindleGroup = new THREE.Group();
  spindleGroup.name = "gcode_spindle_head";
  if (isSeqB) {
    spindleGroup.rotation.z = Math.PI; // Approach from underside on flipped visual preview
  }

  const bitR = Math.max(1.2, Math.min(6, program.toolDiaMm * 0.5));
  const shankMat = new THREE.MeshPhysicalMaterial({
    color: palette.bit,
    metalness: 0.9,
    roughness: 0.22,
    clearcoat: 0.4,
    transparent: true,
    opacity: 0.9,
  });
  const colletMat = new THREE.MeshPhysicalMaterial({
    color: palette.collet,
    metalness: 0.72,
    roughness: 0.34,
    transparent: true,
    opacity: 0.88,
  });
  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: palette.spindleBody,
    metalness: 0.55,
    roughness: 0.42,
    transparent: true,
    opacity: 0.74,
  });

  // 1) Cutter tip (ball nose hemisphere, V-bit cone, or flat flute tip)
  if (toolType === "v_bit") {
    const tipGeo = new THREE.ConeGeometry(bitR * 1.15, bitR * 2.2, 20);
    tipGeo.rotateX(Math.PI);
    tipGeo.translate(0, bitR * 1.1, 0);
    const tipMesh = new THREE.Mesh(tipGeo, shankMat);
    tipMesh.renderOrder = 14;
    spindleGroup.add(tipMesh);
  } else {
    const tipGeo =
      toolType === "ball_nose" || toolType === "tapered_ball"
        ? new THREE.SphereGeometry(bitR, 18, 12)
        : new THREE.CylinderGeometry(bitR, bitR, bitR * 1.2, 18);
    tipGeo.translate(0, toolType === "ball_nose" || toolType === "tapered_ball" ? bitR : bitR * 0.6, 0);
    const tipMesh = new THREE.Mesh(tipGeo, shankMat);
    tipMesh.renderOrder = 14;
    spindleGroup.add(tipMesh);
  }

  // 2) Flute shank
  const fluteH = 22;
  const fluteGeo = new THREE.CylinderGeometry(bitR, bitR * (toolType === "tapered_ball" ? 0.8 : 1), fluteH, 16);
  fluteGeo.translate(0, fluteH * 0.5 + bitR * 0.8, 0);
  const fluteMesh = new THREE.Mesh(fluteGeo, shankMat);
  fluteMesh.renderOrder = 14;
  spindleGroup.add(fluteMesh);

  // 3) ER Collet nut (hex chamfered collar)
  const colletGeo = new THREE.CylinderGeometry(6.8, 5.2, 7.5, 6);
  colletGeo.translate(0, fluteH + bitR + 3.7, 0);
  const colletMesh = new THREE.Mesh(colletGeo, colletMat);
  colletMesh.renderOrder = 14;
  spindleGroup.add(colletMesh);

  // 4) Tapered spindle nose
  const noseGeo = new THREE.CylinderGeometry(9.5, 6.6, 10, 20);
  noseGeo.translate(0, fluteH + bitR + 12.2, 0);
  const noseMesh = new THREE.Mesh(noseGeo, bodyMat);
  noseMesh.renderOrder = 14;
  spindleGroup.add(noseMesh);

  // 5) Upper housing ring (minimal translucent outline read)
  const bodyGeo = new THREE.CylinderGeometry(11, 9.6, 14, 20);
  bodyGeo.translate(0, fluteH + bitR + 24.2, 0);
  const bodyMesh = new THREE.Mesh(bodyGeo, bodyMat);
  bodyMesh.renderOrder = 14;
  spindleGroup.add(bodyMesh);

  // 6) Crisp contact point halo ring right at tip
  const haloGeo = new THREE.RingGeometry(bitR * 1.15, bitR * 1.95, 28);
  haloGeo.rotateX(-Math.PI / 2);
  const cutHaloMat = new THREE.MeshBasicMaterial({
    color: palette.haloCut,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const cutHaloMesh = new THREE.Mesh(haloGeo, cutHaloMat);
  cutHaloMesh.position.y = 0.25;
  cutHaloMesh.renderOrder = 15;
  spindleGroup.add(cutHaloMesh);

  group.add(spindleGroup);

  // --- G54 Work Origin Datum Crosshair ---
  const datumGroup = new THREE.Group();
  datumGroup.name = "gcode_g54_datum";
  const ox = program.originWorld.x;
  const oy = program.originWorld.y;
  const oz = program.originWorld.z;
  datumGroup.position.set(ox, oy, oz);

  const axisLen = 14;
  const addAxis = (to: THREE.Vector3, colorHex: number) => {
    const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), to]);
    const m = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.85 });
    const l = new THREE.Line(g, m);
    l.renderOrder = 12;
    datumGroup.add(l);
  };
  addAxis(new THREE.Vector3(axisLen, 0, 0), 0xef4444); // +X
  addAxis(new THREE.Vector3(0, 0, -axisLen), 0x22c55e); // +Y (CNC)
  addAxis(new THREE.Vector3(0, isSeqB ? -axisLen : axisLen, 0), 0x3b82f6); // +Z (CNC)

  const ringG = new THREE.RingGeometry(2.2, 2.9, 24);
  ringG.rotateX(-Math.PI / 2);
  const ringM = new THREE.MeshBasicMaterial({
    color: isWarmMineral ? 0x603c32 : isLightStage ? 0x0f172a : 0xf8fafc,
    transparent: true,
    opacity: 0.65,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const originRing = new THREE.Mesh(ringG, ringM);
  originRing.renderOrder = 12;
  datumGroup.add(originRing);
  group.add(datumGroup);

  // --- 3D CNC Profiling Holding Tab Bridges (Rectangular or 3D Ramped) ---
  if (program.tabs && program.tabs.length > 0) {
    const tabGroup = new THREE.Group();
    tabGroup.name = "gcode_profiling_tabs";
    const tabMat = new THREE.MeshStandardMaterial({
      color: isWarmMineral ? 0x4f7a65 : 0x10b981,
      roughness: 0.48,
      metalness: 0.12,
      transparent: true,
      opacity: 0.72,
    });
    const tabEdgeMat = new THREE.LineBasicMaterial({
      color: isWarmMineral ? 0x2f4b3e : 0x059669,
      transparent: true,
      opacity: 0.9,
    });
    for (const tab of program.tabs) {
      const w = Math.max(3, tab.widthMm);
      const h = Math.max(1.5, tab.heightMm);
      const depth = Math.max(3.6, program.toolDiaMm * 1.15);
      const geo =
        tab.style === "ramped_3d"
          ? new THREE.CylinderGeometry(depth * 0.42, depth * 0.55, w, 3)
          : new THREE.BoxGeometry(w, h, depth);
      if (tab.style === "ramped_3d") {
        geo.rotateZ(Math.PI / 2);
        geo.scale(1, Math.max(0.55, h / depth), 1);
      }
      const mesh = new THREE.Mesh(geo, tabMat);
      mesh.position.set(tab.x, tab.y, tab.z);
      mesh.rotation.y = -tab.angleRad;
      mesh.renderOrder = 11;
      tabGroup.add(mesh);

      const eGeo = new THREE.EdgesGeometry(geo);
      const eLine = new THREE.LineSegments(eGeo, tabEdgeMat);
      eLine.position.copy(mesh.position);
      eLine.rotation.copy(mesh.rotation);
      eLine.renderOrder = 12;
      tabGroup.add(eLine);
    }
    group.add(tabGroup);
  }

  // --- Anodized Corner Hold-Down Fixture Clamps ---
  const { clamps: clampsGroup, clampMats, baseClampColor } = createStockFixtureClamps(
    program.stockBounds,
    isLightStage,
    isWarmMineral
  );
  group.add(clampsGroup);

  // --- Collision & Gouge Warning Beacons Container ---
  const collisionGroup = new THREE.Group();
  collisionGroup.name = "gcode_collision_beacons";
  group.add(collisionGroup);

  // --- Live Vertical Z-Drop Depth Hairline (cutter tip to stock reference plane) ---
  const zDropGeo = new THREE.BufferGeometry();
  zDropGeo.setAttribute(
    "position",
    new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3)
  );
  const zDropMat = new THREE.LineBasicMaterial({
    color: palette.haloCut,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  });
  const zDropLine = new THREE.Line(zDropGeo, zDropMat);
  zDropLine.name = "gcode_z_drop_hairline";
  zDropLine.renderOrder = 13;
  zDropLine.visible = false;
  group.add(zDropLine);

  // --- Layer-by-Layer Mach3 Trace Line Buffers (zero-GC pre-allocated) ---
  let maxLayerMoves = 1;
  for (const lay of program.layers) {
    if (lay.moveCount > maxLayerMoves) maxLayerMoves = lay.moveCount;
  }
  const layerPosArray = new Float32Array(maxLayerMoves * 6);
  const layerPosAttr = new THREE.BufferAttribute(layerPosArray, 3);
  layerPosAttr.setUsage(THREE.DynamicDrawUsage);

  const layerTraceColor = isWarmMineral ? 0x0f766e : isLightStage ? 0x059669 : 0x10b981;
  const layerTraceGeo = new THREE.BufferGeometry();
  layerTraceGeo.setAttribute("position", layerPosAttr);
  layerTraceGeo.setDrawRange(0, 0);
  const layerTraceMat = new THREE.LineBasicMaterial({
    color: layerTraceColor,
    transparent: true,
    opacity: 0.98,
    depthWrite: false,
  });
  const layerTraceLine = new THREE.LineSegments(layerTraceGeo, layerTraceMat);
  layerTraceLine.name = "gcode_layer_trace_active";
  layerTraceLine.renderOrder = 11;
  layerTraceLine.visible = false;
  group.add(layerTraceLine);

  const layerGhostGeo = new THREE.BufferGeometry();
  layerGhostGeo.setAttribute("position", layerPosAttr);
  layerGhostGeo.setDrawRange(0, 0);
  const layerGhostMat = new THREE.LineBasicMaterial({
    color: isLightStage ? 0x0d9488 : 0x34d399,
    transparent: true,
    opacity: 0.3,
    depthWrite: false,
  });
  const layerGhostLine = new THREE.LineSegments(layerGhostGeo, layerGhostMat);
  layerGhostLine.name = "gcode_layer_trace_ghost";
  layerGhostLine.renderOrder = 10;
  layerGhostLine.visible = false;
  group.add(layerGhostLine);

  // --- Horizontal Translucent Z-Slice Plane across the wood stock ---
  const b = program.stockBounds;
  const planeW = Math.max(20, b.maxX - b.minX + 12);
  const planeD = Math.max(20, b.maxZ - b.minZ + 12);
  const layerPlaneGroup = new THREE.Group();
  layerPlaneGroup.name = "gcode_layer_slice_plane";
  layerPlaneGroup.position.set((b.minX + b.maxX) * 0.5, b.topY, (b.minZ + b.maxZ) * 0.5);
  layerPlaneGroup.visible = false;

  const sliceGeo = new THREE.PlaneGeometry(planeW, planeD);
  sliceGeo.rotateX(-Math.PI / 2);
  const layerPlaneMat = new THREE.MeshBasicMaterial({
    color: layerTraceColor,
    transparent: true,
    opacity: isLightStage ? 0.08 : 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sliceMesh = new THREE.Mesh(sliceGeo, layerPlaneMat);
  sliceMesh.renderOrder = 9;
  layerPlaneGroup.add(sliceMesh);

  const sliceEdgesGeo = new THREE.EdgesGeometry(sliceGeo);
  const layerPlaneEdgeMat = new THREE.LineBasicMaterial({
    color: layerTraceColor,
    transparent: true,
    opacity: isLightStage ? 0.58 : 0.72,
    depthWrite: false,
  });
  const sliceEdges = new THREE.LineSegments(sliceEdgesGeo, layerPlaneEdgeMat);
  sliceEdges.renderOrder = 10;
  layerPlaneGroup.add(sliceEdges);

  // Subtle corner calibration crosshairs on the slice plane
  const tickLen = 7;
  const hw = planeW * 0.5;
  const hd = planeD * 0.5;
  const tickPts: number[] = [];
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * hw;
      const cz = sz * hd;
      tickPts.push(cx, 0, cz, cx - sx * tickLen, 0, cz);
      tickPts.push(cx, 0, cz, cx, 0, cz - sz * tickLen);
    }
  }
  const tickGeo = new THREE.BufferGeometry();
  tickGeo.setAttribute("position", new THREE.Float32BufferAttribute(tickPts, 3));
  const tickLines = new THREE.LineSegments(tickGeo, layerPlaneEdgeMat);
  tickLines.renderOrder = 11;
  layerPlaneGroup.add(tickLines);
  group.add(layerPlaneGroup);

  return {
    group,
    passLayers,
    rapidLayer,
    plungeLayer,
    spindleGroup,
    cutHaloMesh,
    cutHaloMat,
    datumGroup,
    clampsGroup,
    clampMats,
    baseClampColor,
    collisionGroup,
    zDropLine,
    zDropMat,
    layerTraceLine,
    layerGhostLine,
    layerPlaneGroup,
    layerPlaneMat,
    layerPlaneEdgeMat,
    loadedLayerIndex: -1,
    loadedLayerMoveCount: 0,
    isSeqB,
  };
}

/**
 * Rebuilds lightweight 3D collision & warning beacons and tints colliding fixture clamps crimson.
 */
export function syncGcodeCollisionMarkers(
  handles: GcodePreviewHandles,
  report: GcodeCollisionReport | null,
  showMarkers: boolean,
  program?: GcodeProgram | null
): void {
  const cg = handles.collisionGroup;
  const oldGeos = new Set<THREE.BufferGeometry>();
  const oldMats = new Set<THREE.Material>();
  while (cg.children.length > 0) {
    const ch = cg.children[0];
    ch.traverse((o) => {
      const g = (o as THREE.Mesh).geometry;
      if (g) oldGeos.add(g);
      const m = (o as THREE.Mesh).material;
      if (Array.isArray(m)) m.forEach((mm) => oldMats.add(mm));
      else if (m) oldMats.add(m);
    });
    cg.remove(ch);
  }
  oldGeos.forEach((g) => g.dispose());
  oldMats.forEach((m) => m.dispose());

  // Reset clamp tinting first
  handles.clampMats.forEach((mat) => {
    mat.color.setHex(handles.baseClampColor);
    mat.emissive.setHex(0x000000);
    mat.emissiveIntensity = 0;
  });

  if (!report) {
    cg.visible = false;
    return;
  }

  // Highlight colliding clamps immediately
  for (const cid of report.collidingClampIds) {
    const mat = handles.clampMats[cid];
    if (mat) {
      mat.color.setHex(0xdc2626);
      mat.emissive.setHex(0x7f1d1d);
      mat.emissiveIntensity = 0.55;
    }
  }

  cg.visible = showMarkers && report.events.length > 0;
  if (!cg.visible) return;

  const diamondGeo = new THREE.OctahedronGeometry(2.6, 0);
  const ringGeo = new THREE.RingGeometry(3.3, 4.4, 20);
  ringGeo.rotateX(-Math.PI / 2);

  const errMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const warnMat = new THREE.MeshBasicMaterial({
    color: 0xf59e0b,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const cap = Math.min(report.events.length, 48);
  for (let i = 0; i < cap; i++) {
    const ev = report.events[i];
    const mat = ev.severity === "error" ? errMat : warnMat;
    const beacon = new THREE.Mesh(diamondGeo, mat);
    beacon.position.set(ev.x, ev.y, ev.z);
    beacon.renderOrder = 16;
    cg.add(beacon);

    const ring = new THREE.Mesh(ringGeo, mat);
    ring.position.set(ev.x, ev.y + 0.3, ev.z);
    ring.renderOrder = 15;
    cg.add(ring);
  }

  // Render exact red keep-out boundary cages around intersected clamp boxes
  if (program && report.collidingClampIds.length > 0) {
    const boxes = getStockClampBoxes(program.stockBounds, program.clampStyle ?? "corner_l");
    const hitSet = new Set(report.collidingClampIds);
    const zoneMat = new THREE.MeshBasicMaterial({
      color: 0xef4444,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
    });
    const edgeMat = new THREE.LineBasicMaterial({
      color: 0xff4d4d,
      transparent: true,
      opacity: 0.9,
    });
    for (const box of boxes) {
      if (!hitSet.has(box.id)) continue;
      const sx = box.maxX - box.minX;
      const sy = box.maxY - box.minY;
      const sz = box.maxZ - box.minZ;
      const cx = (box.minX + box.maxX) * 0.5;
      const cy = (box.minY + box.maxY) * 0.5;
      const cz = (box.minZ + box.maxZ) * 0.5;
      const geo = new THREE.BoxGeometry(sx, sy, sz);
      const fill = new THREE.Mesh(geo, zoneMat);
      fill.position.set(cx, cy, cz);
      fill.renderOrder = 14;
      cg.add(fill);
      const wire = new THREE.LineSegments(new THREE.EdgesGeometry(geo), edgeMat);
      wire.position.set(cx, cy, cz);
      wire.renderOrder = 15;
      cg.add(wire);
    }
  }
}

/**
 * O(log n) zero-GC update of G-code preview progress, pass filters, fixture clamps, Z-drop hairline, layer-by-layer Mach3 trace, and spindle pose.
 */
export function updateGcodePreviewProgress(
  handles: GcodePreviewHandles,
  program: GcodeProgram,
  activeIndex: number,
  visibility: GcodePassVisibility,
  isLightStage: boolean,
  isWarmMineral: boolean,
  layerTrace?: GcodeLayerTraceOptions
): GcodeMove | null {
  const palette = getGcodePalette(isLightStage, isWarmMineral);
  const totalMoves = program.moves.length;
  if (totalMoves === 0) return null;

  const clampedIdx = Math.max(0, Math.min(totalMoves - 1, Math.round(activeIndex)));
  const useLayerTrace = Boolean(layerTrace?.enabled && program.layers.length > 0);
  const activeLayerObj = useLayerTrace
    ? program.layers[
        Math.max(0, Math.min(program.layers.length - 1, layerTrace!.activeLayer))
      ]
    : null;

  const passKeys: GcodePassType[] = ["rough", "semi", "finish", "cutout", "hole", "carve"];
  const isolate = Boolean(useLayerTrace && layerTrace?.isolateLayer);
  const baseCutoffIdx =
    useLayerTrace && activeLayerObj ? Math.max(-1, activeLayerObj.startIndex - 1) : clampedIdx;

  for (const key of passKeys) {
    const h = handles.passLayers[key];
    const isVis = isolate ? false : visibility[key];
    h.lineObj.visible = isVis;
    h.ghostObj.visible = useLayerTrace ? false : isVis;
    const mat = h.lineObj.material as THREE.LineBasicMaterial;
    mat.opacity = useLayerTrace ? Math.min(h.baseOpacity, 0.28) : h.baseOpacity;
    if (isVis) {
      const segs =
        baseCutoffIdx < 0 ? 0 : countSegmentsUpTo(h.moveIndices, Math.min(clampedIdx, baseCutoffIdx));
      h.lineObj.geometry.setDrawRange(0, segs * 2);
    }
  }

  // Rapids & plunges
  const showRapids = isolate ? false : visibility.rapids;
  handles.rapidLayer.lineObj.visible = showRapids;
  handles.rapidLayer.ghostObj.visible = useLayerTrace ? false : showRapids;
  const rapidMat = handles.rapidLayer.lineObj.material as THREE.LineBasicMaterial;
  rapidMat.opacity = useLayerTrace ? 0.16 : handles.rapidLayer.baseOpacity;
  if (showRapids) {
    const segs =
      baseCutoffIdx < 0
        ? 0
        : countSegmentsUpTo(handles.rapidLayer.moveIndices, Math.min(clampedIdx, baseCutoffIdx));
    handles.rapidLayer.lineObj.geometry.setDrawRange(0, segs * 2);
  }

  const anyCutVis =
    !isolate &&
    (visibility.rough ||
      visibility.semi ||
      visibility.finish ||
      visibility.cutout ||
      visibility.hole ||
      visibility.carve);
  handles.plungeLayer.lineObj.visible = anyCutVis;
  handles.plungeLayer.ghostObj.visible = useLayerTrace ? false : anyCutVis;
  const plungeMat = handles.plungeLayer.lineObj.material as THREE.LineBasicMaterial;
  plungeMat.opacity = useLayerTrace ? 0.24 : handles.plungeLayer.baseOpacity;
  if (anyCutVis) {
    const segs =
      baseCutoffIdx < 0
        ? 0
        : countSegmentsUpTo(handles.plungeLayer.moveIndices, Math.min(clampedIdx, baseCutoffIdx));
    handles.plungeLayer.lineObj.geometry.setDrawRange(0, segs * 2);
  }

  // Active Layer-by-Layer Mach3 Trace & Horizontal Z-Slice Plane
  if (useLayerTrace && activeLayerObj) {
    if (handles.loadedLayerIndex !== activeLayerObj.index) {
      const posAttr = handles.layerTraceLine.geometry.getAttribute(
        "position"
      ) as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      let writeIdx = 0;
      for (let i = activeLayerObj.startIndex; i <= activeLayerObj.endIndex; i++) {
        const m = program.moves[i];
        if (!m) break;
        arr[writeIdx++] = m.x0;
        arr[writeIdx++] = m.y0;
        arr[writeIdx++] = m.z0;
        arr[writeIdx++] = m.x1;
        arr[writeIdx++] = m.y1;
        arr[writeIdx++] = m.z1;
      }
      posAttr.needsUpdate = true;
      handles.loadedLayerIndex = activeLayerObj.index;
      handles.loadedLayerMoveCount = writeIdx / 6;
    }

    const totalInLayer = handles.loadedLayerMoveCount;
    const tracedInLayer =
      clampedIdx < activeLayerObj.startIndex
        ? 0
        : clampedIdx >= activeLayerObj.endIndex
        ? totalInLayer
        : Math.min(totalInLayer, clampedIdx - activeLayerObj.startIndex + 1);

    handles.layerGhostLine.visible = true;
    handles.layerGhostLine.geometry.setDrawRange(0, totalInLayer * 2);
    handles.layerTraceLine.visible = true;
    handles.layerTraceLine.geometry.setDrawRange(0, tracedInLayer * 2);

    // Color-code the slice plane gently by pass type
    const sliceHex =
      activeLayerObj.pass === "rough"
        ? 0xd97706
        : activeLayerObj.pass === "semi"
          ? 0x0284c7
          : activeLayerObj.pass === "cutout"
            ? 0x059669
            : activeLayerObj.pass === "hole"
              ? 0x14b8a6
              : activeLayerObj.pass === "carve"
                ? 0xc084fc
                : isLightStage
                  ? 0x0d9488
                  : 0x10b981;
    handles.layerPlaneMat.color.setHex(sliceHex);
    handles.layerPlaneEdgeMat.color.setHex(sliceHex);
    (handles.layerTraceLine.material as THREE.LineBasicMaterial).color.setHex(sliceHex);
    (handles.layerGhostLine.material as THREE.LineBasicMaterial).color.setHex(sliceHex);
    handles.layerPlaneGroup.position.y = activeLayerObj.worldY;
    handles.layerPlaneGroup.visible = Boolean(layerTrace?.showSlicePlane);
  } else {
    handles.layerTraceLine.visible = false;
    handles.layerGhostLine.visible = false;
    handles.layerPlaneGroup.visible = false;
  }

  // Fixture clamps visibility
  handles.clampsGroup.visible = visibility.clamps;

  // Move spindle head directly to active move endpoint
  const move = program.moves[clampedIdx];
  handles.spindleGroup.visible = visibility.spindle;
  if (visibility.spindle && move) {
    handles.spindleGroup.position.set(move.x1, move.y1, move.z1);
    const haloHex =
      move.kind === "rapid"
        ? palette.haloRapid
        : move.kind === "plunge"
        ? palette.haloPlunge
        : useLayerTrace
        ? 0x10b981
        : palette.haloCut;
    handles.cutHaloMat.color.setHex(haloHex);
    handles.cutHaloMat.opacity = move.kind === "rapid" ? 0.35 : 0.82;
    const s = move.kind === "plunge" ? 1.35 : move.kind === "rapid" ? 0.85 : 1.08;
    handles.cutHaloMesh.scale.set(s, s, s);

    // Update live Z-drop depth hairline from tip to opposite stock plane
    const showZDrop = visibility.zDrop;
    handles.zDropLine.visible = showZDrop;
    if (showZDrop) {
      const floorY = handles.isSeqB ? program.stockTopY : program.stockBottomY;
      const posAttr = handles.zDropLine.geometry.getAttribute(
        "position"
      ) as THREE.BufferAttribute;
      posAttr.setXYZ(0, move.x1, move.y1, move.z1);
      posAttr.setXYZ(1, move.x1, floorY, move.z1);
      posAttr.needsUpdate = true;
      handles.zDropMat.color.setHex(haloHex);
      handles.zDropMat.opacity = move.kind === "rapid" ? 0.42 : 0.78;
    }
  } else {
    handles.zDropLine.visible = false;
  }

  return move;
}
