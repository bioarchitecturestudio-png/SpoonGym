import * as THREE from "three";
import {
  GcodeMove,
  GcodePassType,
  GcodePassVisibility,
  GcodeProgram,
} from "../analysis/gcodeToolpathEngine";
import { CncToolType } from "../analysis/cncMachiningCalculator";

export interface GcodePreviewLayerHandle {
  lineObj: THREE.LineSegments;
  ghostObj: THREE.LineSegments;
  moveIndices: number[]; // maps segment idx -> program move index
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
  isSeqB: boolean;
}

export interface GcodePalette {
  rough: number;
  semi: number;
  finish: number;
  cutout: number;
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

function buildLayerHandle(
  name: string,
  coords: number[],
  moveIndices: number[],
  color: number,
  opacity: number,
  ghostColor: number,
  ghostOpacity: number,
  renderOrder: number
): GcodePreviewLayerHandle {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
  geo.setDrawRange(0, 0);

  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
  });

  const lineObj = new THREE.LineSegments(geo, mat);
  lineObj.name = name;
  lineObj.renderOrder = renderOrder;

  // Faint ghost of upcoming moves sharing exact geometry buffer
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

  return { lineObj, ghostObj, moveIndices };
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
 * Builds the complete interactive 3-axis G-code preview overlay:
 * - Active + ghost upcoming layers per pass (rough, semi, finish, cutout, rapids, plunges)
 * - Multi-part procedural spindle/collet/router-bit head assembly positioned at active cut tip
 * - G54 coordinate zero datum crosshair at stock origin
 */
export function createGcodePreview3DGroup(
  program: GcodeProgram,
  toolType: CncToolType,
  isLightStage: boolean,
  isWarmMineral: boolean
): GcodePreviewHandles {
  const palette = getGcodePalette(isLightStage, isWarmMineral);
  const group = new THREE.Group();
  group.name = "gcode_preview_overlay";

  const buckets: Record<
    GcodePassType | "rapid" | "plunge",
    { coords: number[]; moveIndices: number[] }
  > = {
    rough: { coords: [], moveIndices: [] },
    semi: { coords: [], moveIndices: [] },
    finish: { coords: [], moveIndices: [] },
    cutout: { coords: [], moveIndices: [] },
    rapid: { coords: [], moveIndices: [] },
    plunge: { coords: [], moveIndices: [] },
  };

  for (const m of program.moves) {
    const target =
      m.kind === "rapid"
        ? buckets.rapid
        : m.kind === "plunge"
        ? buckets.plunge
        : buckets[m.pass];
    target.coords.push(m.x0, m.y0, m.z0, m.x1, m.y1, m.z1);
    target.moveIndices.push(m.index);
  }

  const passLayers: Record<GcodePassType, GcodePreviewLayerHandle> = {
    rough: buildLayerHandle(
      "gcode_rough",
      buckets.rough.coords,
      buckets.rough.moveIndices,
      palette.rough,
      isLightStage ? 0.78 : 0.72,
      palette.ghost,
      isLightStage ? 0.14 : 0.1,
      6
    ),
    semi: buildLayerHandle(
      "gcode_semi",
      buckets.semi.coords,
      buckets.semi.moveIndices,
      palette.semi,
      isLightStage ? 0.82 : 0.76,
      palette.ghost,
      isLightStage ? 0.14 : 0.1,
      7
    ),
    finish: buildLayerHandle(
      "gcode_finish",
      buckets.finish.coords,
      buckets.finish.moveIndices,
      palette.finish,
      isLightStage ? 0.92 : 0.88,
      palette.ghost,
      isLightStage ? 0.12 : 0.08,
      8
    ),
    cutout: buildLayerHandle(
      "gcode_cutout",
      buckets.cutout.coords,
      buckets.cutout.moveIndices,
      palette.cutout,
      isLightStage ? 0.86 : 0.82,
      palette.ghost,
      isLightStage ? 0.14 : 0.1,
      9
    ),
  };

  const rapidLayer = buildLayerHandle(
    "gcode_rapids",
    buckets.rapid.coords,
    buckets.rapid.moveIndices,
    palette.rapid,
    isLightStage ? 0.42 : 0.36,
    palette.rapid,
    isLightStage ? 0.08 : 0.06,
    5
  );

  const plungeLayer = buildLayerHandle(
    "gcode_plunges",
    buckets.plunge.coords,
    buckets.plunge.moveIndices,
    palette.plunge,
    0.72,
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

  return {
    group,
    passLayers,
    rapidLayer,
    plungeLayer,
    spindleGroup,
    cutHaloMesh,
    cutHaloMat,
    datumGroup,
    isSeqB,
  };
}

/**
 * O(log n) zero-GC update of G-code preview progress, pass filters, rapid toggle, and spindle head pose.
 */
export function updateGcodePreviewProgress(
  handles: GcodePreviewHandles,
  program: GcodeProgram,
  activeIndex: number,
  visibility: GcodePassVisibility,
  isLightStage: boolean,
  isWarmMineral: boolean
): GcodeMove | null {
  const palette = getGcodePalette(isLightStage, isWarmMineral);
  const totalMoves = program.moves.length;
  if (totalMoves === 0) return null;

  const clampedIdx = Math.max(0, Math.min(totalMoves - 1, Math.round(activeIndex)));

  const passKeys: GcodePassType[] = ["rough", "semi", "finish", "cutout"];
  for (const key of passKeys) {
    const h = handles.passLayers[key];
    const isVis = visibility[key];
    h.lineObj.visible = isVis;
    h.ghostObj.visible = isVis;
    if (isVis) {
      const segs = countSegmentsUpTo(h.moveIndices, clampedIdx);
      h.lineObj.geometry.setDrawRange(0, segs * 2);
    }
  }

  // Rapids & plunges
  const showRapids = visibility.rapids;
  handles.rapidLayer.lineObj.visible = showRapids;
  handles.rapidLayer.ghostObj.visible = showRapids;
  if (showRapids) {
    const segs = countSegmentsUpTo(handles.rapidLayer.moveIndices, clampedIdx);
    handles.rapidLayer.lineObj.geometry.setDrawRange(0, segs * 2);
  }

  const anyCutVis =
    visibility.rough || visibility.semi || visibility.finish || visibility.cutout;
  handles.plungeLayer.lineObj.visible = anyCutVis;
  handles.plungeLayer.ghostObj.visible = anyCutVis;
  if (anyCutVis) {
    const segs = countSegmentsUpTo(handles.plungeLayer.moveIndices, clampedIdx);
    handles.plungeLayer.lineObj.geometry.setDrawRange(0, segs * 2);
  }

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
        : palette.haloCut;
    handles.cutHaloMat.color.setHex(haloHex);
    handles.cutHaloMat.opacity = move.kind === "rapid" ? 0.35 : 0.78;
    const s = move.kind === "plunge" ? 1.35 : move.kind === "rapid" ? 0.85 : 1.05;
    handles.cutHaloMesh.scale.set(s, s, s);
  }

  return move;
}
