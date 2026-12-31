import * as THREE from "three";
import { CustomStockItem } from "../types/design";

export interface ClampScrewZoneConfig {
  plywoodThicknessMm: 12 | 18;
  screwInsetMm: number;
  screwDepthMm: number;
  includeGusset: boolean;
  cylindricalBark: boolean;
  showHoleCoords?: boolean;
}

export interface ClampHoleCoord3D {
  /** Local Three.js position relative to stock center bottom (y=0 spoilboard, +z front) */
  x: number;
  y: number;
  z: number;
  /** Mach3 CNC coordinates relative to G54 bottom-left stock top corner (Z=0 top, negative down) */
  cncX: number;
  cncY: number;
  cncZ: number;
}

export interface PlywoodLClampCornerSpec {
  id: number;
  label: "FL" | "FR" | "BL" | "BR";
  sx: -1 | 1;
  sz: -1 | 1;
  plywoodThicknessMm: 12 | 18;
  pilotDrillMm: number;
  countersinkMm: number;
  tableScrewLabel: string;
  stockScrewLabel: string;
  wallCenterX: number;
  wallCenterZ: number;
  footCenterZ: number;
  wallH: number;
  plyGeoW: number;
  footLen: number;
  tableScrew: ClampHoleCoord3D;
  stockScrews: [ClampHoleCoord3D, ClampHoleCoord3D];
}

export interface BuildClampScrewZonesOptions {
  showCoordLabels?: boolean;
  isLightStage?: boolean;
}

/**
 * Single-source-of-truth screw-hole & corner geometry calculator for 12 mm / 18 mm
 * interlocking plywood Corner L-Clamps on the Mach3 table.
 * Matches `getPlywoodLClampBoxes3D` & `getCornerScrewZones3D` 1:1.
 */
export function computePlywoodLClampHoleCoords(
  lengthMm: number,
  widthMm: number,
  thicknessMm: number,
  cfg: ClampScrewZoneConfig
): PlywoodLClampCornerSpec[] {
  const L = Math.max(80, lengthMm);
  const W = Math.max(36, widthMm);
  const T = Math.max(12, thicknessMm);
  const hl = L * 0.5;
  const hw = W * 0.5;

  const ply: 12 | 18 = cfg.plywoodThicknessMm === 12 ? 12 : 18;
  const inset = Math.max(8, Math.min(L * 0.25, cfg.screwInsetMm || 18));
  const plyGeoW = Math.min(48, Math.max(26, inset * 1.9));
  const footLen = Math.min(34, Math.max(20, ply * 1.65));
  const wallH = Math.max(T + 4, 24);

  const is12 = ply === 12;
  const pilotDrillMm = is12 ? 3.2 : 3.8;
  const countersinkMm = is12 ? 8.0 : 9.5;
  const tableScrewLabel = is12 ? 'M5 / #10 × 1½"' : 'M6 / #10 × 2"';
  const stockScrewLabel = is12 ? '#8 × 1¾" wood' : '#10 × 2¼" wood';

  const screwYLevels: [number, number] = cfg.cylindricalBark
    ? [T * 0.36, T * 0.68]
    : [T * 0.52, T * 0.52];

  // Stock datum G54 corner = (-hl, T, +hw); CNC +X right, CNC +Y toward rear (-Z), CNC Z=0 at top face
  const toCnc = (x: number, y: number, z: number) => ({
    cncX: Number((x + hl).toFixed(1)),
    cncY: Number((hw - z).toFixed(1)),
    cncZ: Number((y - T).toFixed(1)),
  });

  const corners: Array<[-1 | 1, -1 | 1, "FL" | "FR" | "BL" | "BR"]> = [
    [-1, -1, "FL"],
    [1, -1, "FR"],
    [-1, 1, "BL"],
    [1, 1, "BR"],
  ];

  return corners.map(([sx, sz, label], id) => {
    const wallX = sx * (hl - plyGeoW * 0.5 - 2);
    const wallZ = sz * (hw + ply * 0.35);
    const footZ = sz * (hw + ply * 0.7 + footLen * 0.5 - 1);

    // Table-anchor screw centered on the horizontal foot leg (matches tBolt placement)
    const tbX = wallX;
    const tbY = ply * 0.75;
    const tbZ = footZ + sz * 2;
    const tableScrew: ClampHoleCoord3D = {
      x: Number(tbX.toFixed(2)),
      y: Number(tbY.toFixed(2)),
      z: Number(tbZ.toFixed(2)),
      ...toCnc(tbX, tbY, tbZ),
    };

    const screwXOffsets: [number, number] = cfg.cylindricalBark
      ? [sx * -plyGeoW * 0.24, sx * plyGeoW * 0.24]
      : [sx * -plyGeoW * 0.22, sx * plyGeoW * 0.22];

    const scEntryZ = sz * hw;
    const stockScrews: [ClampHoleCoord3D, ClampHoleCoord3D] = [0, 1].map((k) => {
      const scX = wallX + screwXOffsets[k];
      const scY = screwYLevels[k];
      return {
        x: Number(scX.toFixed(2)),
        y: Number(scY.toFixed(2)),
        z: Number(scEntryZ.toFixed(2)),
        ...toCnc(scX, scY, scEntryZ),
      };
    }) as [ClampHoleCoord3D, ClampHoleCoord3D];

    return {
      id,
      label,
      sx,
      sz,
      plywoodThicknessMm: ply,
      pilotDrillMm,
      countersinkMm,
      tableScrewLabel,
      stockScrewLabel,
      wallCenterX: Number(wallX.toFixed(2)),
      wallCenterZ: Number(wallZ.toFixed(2)),
      footCenterZ: Number(footZ.toFixed(2)),
      wallH: Number(wallH.toFixed(2)),
      plyGeoW: Number(plyGeoW.toFixed(2)),
      footLen: Number(footLen.toFixed(2)),
      tableScrew,
      stockScrews,
    };
  });
}

/**
 * Procedural laminated birch/pine cross-ply edge texture so 12 mm (9-ply) vs 18 mm (13-ply)
 * plywood corner L-clamps are immediately distinguishable on the Mach3 table.
 */
function createPlywoodEdgeTexture(plyMm: 12 | 18): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const layers = plyMm === 12 ? 9 : 13;
  const light = plyMm === 12 ? "#dfc39c" : "#cfab7e";
  const dark = plyMm === 12 ? "#9e7346" : "#7a532e";
  const glue = "#5c3d22";
  const step = canvas.height / layers;

  for (let i = 0; i < layers; i++) {
    ctx.fillStyle = i % 2 === 0 ? light : dark;
    ctx.fillRect(0, i * step, canvas.width, step);
    ctx.fillStyle = glue;
    ctx.fillRect(0, Math.max(0, i * step - 0.8), canvas.width, 1.3);
  }

  // Subtle wood pore noise along each ply band
  ctx.fillStyle = "rgba(45, 25, 10, 0.14)";
  for (let i = 0; i < 65; i++) {
    const px = (i * 19) % canvas.width;
    const py = (i * 37) % canvas.height;
    ctx.fillRect(px, py, 6 + (i % 5), 1);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural birch/pine face veneer texture tinted subtly differently for 12 mm vs 18 mm stock.
 */
function createPlywoodFaceTexture(plyMm: 12 | 18): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.fillStyle = plyMm === 12 ? "#d8bc93" : "#bf986b";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  for (let y = 0; y < canvas.height; y += 3) {
    const wave = Math.sin(y * 0.14) * 14 + Math.cos(y * 0.05) * 6;
    ctx.fillStyle =
      y % 6 === 0
        ? "rgba(110, 74, 38, 0.18)"
        : "rgba(255, 240, 214, 0.10)";
    ctx.fillRect(0, y, canvas.width, 1.6 + Math.abs(wave) * 0.06);
  }

  // Subtle corner thickness stamp on face veneer
  ctx.fillStyle = "rgba(58, 36, 18, 0.25)";
  ctx.font = "bold 18px monospace";
  ctx.fillText(`${plyMm}mm`, 8, 22);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Compact architectural coordinate tag sprite displayed cleanly beside each corner clamp
 * on the Mach3 table with exact table-anchor (X, Y) and stock-entry (X, Y, Z) hole coordinates.
 */
function makeScrewCoordSprite(
  spec: PlywoodLClampCornerSpec,
  isLightStage: boolean
): THREE.Sprite | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const is12 = spec.plywoodThicknessMm === 12;
  const accent = is12 ? "#38bdf8" : "#f59e0b";
  const bg = isLightStage ? "rgba(250, 246, 240, 0.94)" : "rgba(8, 15, 28, 0.90)";
  const border = isLightStage ? "rgba(42, 32, 26, 0.35)" : accent;
  const ink = isLightStage ? "#1c1512" : "#f1f5f9";
  const sub = isLightStage ? "#5a4a40" : "#cbd5e1";

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = bg;
  ctx.strokeStyle = border;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.roundRect(6, 6, 308, 84, 8);
  ctx.fill();
  ctx.stroke();

  // Thickness pill strip on left edge
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.roundRect(10, 12, 6, 72, 3);
  ctx.fill();

  ctx.textBaseline = "middle";
  ctx.textAlign = "left";
  ctx.fillStyle = isLightStage ? "#92400e" : accent;
  ctx.font = "bold 20px monospace";
  ctx.fillText(
    `${spec.label} · ${spec.plywoodThicknessMm}mm PLY · Ø${spec.pilotDrillMm.toFixed(1)}`,
    26,
    25
  );

  ctx.fillStyle = ink;
  ctx.font = "bold 17px monospace";
  ctx.fillText(
    `T: X${spec.tableScrew.cncX.toFixed(1)} Y${spec.tableScrew.cncY.toFixed(1)}`,
    26,
    50
  );

  const s0 = spec.stockScrews[0];
  const s1 = spec.stockScrews[1];
  const zTxt =
    Math.abs(s0.cncZ - s1.cncZ) > 0.2
      ? `Z${s0.cncZ.toFixed(0)}/${s1.cncZ.toFixed(0)}`
      : `Z${s0.cncZ.toFixed(1)}`;
  ctx.fillStyle = sub;
  ctx.font = "16px monospace";
  ctx.fillText(`S: X${s0.cncX.toFixed(1)}/${s1.cncX.toFixed(1)} ${zTxt}`, 26, 74);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(42, 12.6, 1);
  sprite.renderOrder = 18;
  sprite.name = `screw_coord_tag_${spec.label}`;
  return sprite;
}

/**
 * Renders 4 interlocking 12 mm or 18 mm layered plywood Corner L-Clamps with precision
 * countersunk screw holes, pilot bores, reinforcing 90° gussets, corner "Screw No-Go" keep-out
 * zones, emerald safe carving envelope, and optional Mach3 coordinate callout tags.
 */
export function buildClampScrewZonesGroup(
  lengthMm: number,
  widthMm: number,
  thicknessMm: number,
  cfg: ClampScrewZoneConfig,
  isOverlay = false,
  options?: BuildClampScrewZonesOptions
): THREE.Group {
  const grp = new THREE.Group();
  grp.name = isOverlay ? "gcode_screw_nogo_zones" : "table_screw_nogo_zones";

  const L = Math.max(80, lengthMm);
  const W = Math.max(36, widthMm);
  const T = Math.max(12, thicknessMm);
  const hl = L * 0.5;
  const hw = W * 0.5;

  const inset = Math.max(8, Math.min(L * 0.25, cfg.screwInsetMm || 18));
  const depth = Math.max(8, Math.min(W * 0.35, cfg.screwDepthMm || 20));
  const zoneW = Math.min(inset + 6, L * 0.28);
  const zoneD = Math.min(Math.max(12, depth * 0.72), W * 0.34);

  const safeL = Math.max(40, L - zoneW * 2 - 4);
  const safeW = Math.max(24, W - (cfg.cylindricalBark ? 12 : 8));

  const specs = computePlywoodLClampHoleCoords(L, W, T, cfg);
  const ply = specs[0].plywoodThicknessMm;
  const plyGeoW = specs[0].plyGeoW;
  const footLen = specs[0].footLen;
  const wallH = specs[0].wallH;
  const pilotR = specs[0].pilotDrillMm * 0.5;
  const csR = specs[0].countersinkMm * 0.5;
  const showLabels =
    !isOverlay && (options?.showCoordLabels ?? cfg.showHoleCoords !== false);

  const zoneMat = new THREE.MeshBasicMaterial({
    color: 0xf43f5e,
    transparent: true,
    opacity: isOverlay ? 0.16 : 0.2,
    depthWrite: false,
  });
  const zoneEdgeMat = new THREE.LineBasicMaterial({
    color: 0xfb7185,
    transparent: true,
    opacity: isOverlay ? 0.7 : 0.78,
    depthWrite: false,
  });
  const screwShaftMat = new THREE.MeshStandardMaterial({
    color: 0xd97706,
    metalness: 0.85,
    roughness: 0.28,
  });
  const screwHeadMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    metalness: 0.72,
    roughness: 0.3,
  });
  const boreDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f17,
    roughness: 0.92,
    metalness: 0.15,
  });
  const collarMat = new THREE.MeshStandardMaterial({
    color: ply === 12 ? 0x38bdf8 : 0xeab308,
    metalness: 0.78,
    roughness: 0.28,
  });
  const slotOutlineMat = new THREE.LineBasicMaterial({
    color: ply === 12 ? 0x7dd3fc : 0xfcd34d,
    transparent: true,
    opacity: 0.85,
  });

  // Laminated birch/pine face & multi-ply edge materials (9-ply 12mm vs 13-ply 18mm)
  const faceTex = isOverlay ? null : createPlywoodFaceTexture(ply);
  const edgeTex = isOverlay ? null : createPlywoodEdgeTexture(ply);
  const plyFaceMat = new THREE.MeshStandardMaterial({
    color: faceTex ? 0xffffff : ply === 12 ? 0xd2b086 : 0xb89062,
    map: faceTex ?? undefined,
    roughness: 0.76,
    metalness: 0.05,
    transparent: isOverlay,
    opacity: isOverlay ? 0.45 : 1.0,
  });
  const plyEdgeMat = new THREE.MeshStandardMaterial({
    color: edgeTex ? 0xffffff : ply === 12 ? 0xb58c5e : 0x916a40,
    map: edgeTex ?? undefined,
    roughness: 0.86,
    metalness: 0.04,
    transparent: isOverlay,
    opacity: isOverlay ? 0.45 : 1.0,
  });
  const footMats = [plyEdgeMat, plyEdgeMat, plyFaceMat, plyFaceMat, plyEdgeMat, plyEdgeMat];
  const wallMats = [plyEdgeMat, plyEdgeMat, plyEdgeMat, plyEdgeMat, plyFaceMat, plyFaceMat];

  const screwLen = depth + ply * 0.65;
  const shaftGeo = new THREE.CylinderGeometry(1.15, 0.75, screwLen, 10);
  shaftGeo.rotateX(Math.PI / 2);
  const headGeo = new THREE.CylinderGeometry(2.3, 2.3, 1.4, 12);
  headGeo.rotateX(Math.PI / 2);
  const tableBoltGeo = new THREE.CylinderGeometry(2.4, 2.4, 2.2, 12);

  // Countersink bevel washer rings & dark pilot bores for both table & stock screws
  const tableCollarGeo = new THREE.RingGeometry(pilotR * 0.9, csR * 0.95, 18);
  tableCollarGeo.rotateX(-Math.PI / 2);
  const tableBoreGeo = new THREE.CircleGeometry(pilotR * 0.92, 14);
  tableBoreGeo.rotateX(-Math.PI / 2);

  const stockCollarGeo = new THREE.RingGeometry(pilotR * 0.85, csR * 0.92, 18);
  const stockBoreGeo = new THREE.CircleGeometry(pilotR * 0.88, 14);

  // Elongated table anchor adjustment slot graphic on top of the plywood foot
  const slotLen = Math.min(footLen * 0.56, 15);
  const slotW = Math.max(pilotR * 2.1, 4.6);
  const slotPts = [
    new THREE.Vector3(-slotW * 0.5, 0, -slotLen * 0.5),
    new THREE.Vector3(slotW * 0.5, 0, -slotLen * 0.5),
    new THREE.Vector3(slotW * 0.5, 0, slotLen * 0.5),
    new THREE.Vector3(-slotW * 0.5, 0, slotLen * 0.5),
    new THREE.Vector3(-slotW * 0.5, 0, -slotLen * 0.5),
  ];
  const slotGeo = new THREE.BufferGeometry().setFromPoints(slotPts);

  const footGeo = new THREE.BoxGeometry(plyGeoW, ply * 0.75, footLen);
  const wallGeo = new THREE.BoxGeometry(plyGeoW, wallH, ply * 0.7);

  // Optional 90° triangular gusset rib extruded from ply thickness
  let gussetGeo: THREE.ExtrudeGeometry | null = null;
  if (cfg.includeGusset) {
    const gShape = new THREE.Shape();
    const gB = Math.min(26, footLen * 0.88);
    const gH = Math.min(26, Math.max(18, T * 0.72));
    gShape.moveTo(0, 0);
    gShape.lineTo(gB, 0);
    gShape.lineTo(gB, 3);
    gShape.lineTo(3, gH);
    gShape.lineTo(0, gH);
    gShape.closePath();
    gussetGeo = new THREE.ExtrudeGeometry(gShape, {
      depth: Math.max(4, ply * 0.42),
      bevelEnabled: false,
    });
    gussetGeo.translate(0, 0, -Math.max(2, ply * 0.21));
  }

  const zoneGeo = new THREE.BoxGeometry(zoneW, T + 0.8, zoneD);
  const zoneEdgeGeo = new THREE.EdgesGeometry(zoneGeo);
  const crossGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-zoneW * 0.46, T * 0.5 + 0.95, -zoneD * 0.46),
    new THREE.Vector3(zoneW * 0.46, T * 0.5 + 0.95, zoneD * 0.46),
    new THREE.Vector3(-zoneW * 0.46, T * 0.5 + 0.95, zoneD * 0.46),
    new THREE.Vector3(zoneW * 0.46, T * 0.5 + 0.95, -zoneD * 0.46),
  ]);

  const pinTickGeo = new THREE.RingGeometry(csR * 1.1, csR * 1.35, 16);
  pinTickGeo.rotateX(-Math.PI / 2);

  for (const spec of specs) {
    const { id: i, sx, sz, wallCenterX: wallX, wallCenterZ: wallZ, footCenterZ: footZ } = spec;

    // Per-corner tintable materials so colliding screw zones highlight bright red independently
    const cZoneMat = zoneMat.clone();
    const cEdgeMat = zoneEdgeMat.clone();
    const cCrossMat = new THREE.LineBasicMaterial({
      color: 0xff1a1a,
      transparent: true,
      opacity: 1.0,
      depthWrite: false,
    });
    const cShaftMat = screwShaftMat.clone();
    const cHeadMat = screwHeadMat.clone();

    // 1) Translucent corner screw keep-out box inside stock volume
    const zx = sx * (hl - zoneW * 0.5);
    const zz = sz * (hw - zoneD * 0.5);
    const zMesh = new THREE.Mesh(zoneGeo, cZoneMat);
    zMesh.position.set(zx, T * 0.5, zz);
    zMesh.renderOrder = 4;
    zMesh.userData.screwZoneId = i;
    zMesh.userData.screwRole = "zone";
    zMesh.userData.baseOpacity = isOverlay ? 0.16 : 0.2;
    grp.add(zMesh);

    const zEdge = new THREE.LineSegments(zoneEdgeGeo, cEdgeMat);
    zEdge.position.copy(zMesh.position);
    zEdge.renderOrder = 5;
    zEdge.userData.screwZoneId = i;
    zEdge.userData.screwRole = "edge";
    grp.add(zEdge);

    // Top-face bright red X-cross warning marker (shown only when zone is colliding)
    const zCross = new THREE.LineSegments(crossGeo, cCrossMat);
    zCross.position.copy(zMesh.position);
    zCross.visible = false;
    zCross.renderOrder = 7;
    zCross.userData.screwZoneId = i;
    zCross.userData.screwRole = "cross";
    grp.add(zCross);

    // 2) Interlocking laminated Plywood L-Clamp (9-ply 12 mm or 13-ply 18 mm)
    const foot = new THREE.Mesh(footGeo, footMats);
    foot.position.set(wallX, ply * 0.375, footZ);
    foot.castShadow = !isOverlay;
    foot.receiveShadow = true;
    grp.add(foot);

    const wall = new THREE.Mesh(wallGeo, wallMats);
    wall.position.set(wallX, wallH * 0.5, wallZ);
    wall.castShadow = !isOverlay;
    wall.receiveShadow = true;
    grp.add(wall);

    // Crisp outer ply-edge seam accents
    const footEdge = new THREE.LineSegments(
      new THREE.EdgesGeometry(footGeo),
      new THREE.LineBasicMaterial({
        color: ply === 12 ? 0x94a3b8 : 0xf59e0b,
        transparent: true,
        opacity: isOverlay ? 0.25 : 0.45,
      })
    );
    footEdge.position.copy(foot.position);
    grp.add(footEdge);

    // Table anchor screw hole: recessed pilot bore + countersink collar + adjustment slot + bolt
    const tb = spec.tableScrew;
    const tbSlot = new THREE.Line(slotGeo, slotOutlineMat);
    tbSlot.position.set(tb.x, ply * 0.75 + 0.08, tb.z);
    grp.add(tbSlot);

    const tbCollar = new THREE.Mesh(tableCollarGeo, collarMat);
    tbCollar.position.set(tb.x, ply * 0.75 + 0.12, tb.z);
    grp.add(tbCollar);

    const tbBore = new THREE.Mesh(tableBoreGeo, boreDarkMat);
    tbBore.position.set(tb.x, ply * 0.75 + 0.14, tb.z);
    grp.add(tbBore);

    const tBolt = new THREE.Mesh(tableBoltGeo, screwHeadMat);
    tBolt.position.set(tb.x, ply * 0.75 + 0.8, tb.z);
    tBolt.userData.screwCoordCnc = `T(${tb.cncX}, ${tb.cncY})`;
    grp.add(tBolt);

    // Spoilboard datum crosshair ring directly underneath the foot on the Mach3 bed
    if (!isOverlay) {
      const datumRing = new THREE.Mesh(pinTickGeo, collarMat);
      datumRing.position.set(tb.x, 0.18, tb.z + sz * (footLen * 0.52));
      grp.add(datumRing);
    }

    // Optional triangular gusset stiffening the 90° corner
    if (gussetGeo) {
      const gus = new THREE.Mesh(gussetGeo, plyEdgeMat);
      gus.position.set(wallX, ply * 0.7, sz * (hw + ply * 0.65));
      gus.rotation.y = sz < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      grp.add(gus);
    }

    // 3) Dual horizontal wood screws piercing from plywood wall into stock/bark corner
    //    with exact countersunk collars and dark recessed pilot bores on the outer plywood face
    const outerFaceZ = sz * (hw + ply * 0.7 + 0.08);
    for (let k = 0; k < 2; k++) {
      const sc = spec.stockScrews[k];
      const shaft = new THREE.Mesh(shaftGeo, cShaftMat);
      shaft.position.set(sc.x, sc.y, sz * (hw + ply * 0.35 - screwLen * 0.5 + 1));
      shaft.userData.screwZoneId = i;
      shaft.userData.screwRole = "shaft";
      grp.add(shaft);

      const sCollar = new THREE.Mesh(stockCollarGeo, collarMat);
      sCollar.position.set(sc.x, sc.y, outerFaceZ);
      if (sz < 0) sCollar.rotation.y = Math.PI;
      grp.add(sCollar);

      const sBore = new THREE.Mesh(stockBoreGeo, boreDarkMat);
      sBore.position.set(sc.x, sc.y, outerFaceZ + sz * 0.03);
      if (sz < 0) sBore.rotation.y = Math.PI;
      grp.add(sBore);

      const head = new THREE.Mesh(headGeo, cHeadMat);
      head.position.set(sc.x, sc.y, sz * (hw + ply * 0.72));
      head.userData.screwZoneId = i;
      head.userData.screwRole = "head";
      head.userData.screwCoordCnc = `S${k + 1}(${sc.cncX}, ${sc.cncY}, ${sc.cncZ})`;
      grp.add(head);
    }

    // 4) Mach3 table coordinate callout sprite placed cleanly outside the clamp foot
    if (showLabels) {
      const sprite = makeScrewCoordSprite(spec, Boolean(options?.isLightStage));
      if (sprite) {
        sprite.position.set(
          wallX + sx * 6,
          Math.max(ply * 0.75 + 8.5, 16),
          footZ + sz * (footLen * 0.5 + 14)
        );
        grp.add(sprite);
      }
    }
  }

  // 5) Dashed emerald safe-carving inner boundary frame at top face of stock
  const safePts = [
    new THREE.Vector3(-safeL * 0.5, T + 0.5, -safeW * 0.5),
    new THREE.Vector3(safeL * 0.5, T + 0.5, -safeW * 0.5),
    new THREE.Vector3(safeL * 0.5, T + 0.5, safeW * 0.5),
    new THREE.Vector3(-safeL * 0.5, T + 0.5, safeW * 0.5),
    new THREE.Vector3(-safeL * 0.5, T + 0.5, -safeW * 0.5),
  ];
  const safeGeo = new THREE.BufferGeometry().setFromPoints(safePts);
  const safeMat = new THREE.LineDashedMaterial({
    color: 0x34d399,
    dashSize: 5,
    gapSize: 3,
    transparent: true,
    opacity: isOverlay ? 0.85 : 0.92,
  });
  const safeLine = new THREE.Line(safeGeo, safeMat);
  safeLine.computeLineDistances();
  safeLine.renderOrder = 6;
  grp.add(safeLine);

  return grp;
}

export function getClampConfigFromStock(
  stock: CustomStockItem | null | undefined
): ClampScrewZoneConfig | null {
  if (!stock?.clampConfig) return null;
  return {
    plywoodThicknessMm: stock.clampConfig.plywoodThicknessMm === 12 ? 12 : 18,
    screwInsetMm: stock.clampConfig.screwInsetMm,
    screwDepthMm: stock.clampConfig.screwDepthMm,
    includeGusset: stock.clampConfig.includeGusset,
    cylindricalBark: stock.clampConfig.cylindricalBark,
    showHoleCoords: stock.clampConfig.showHoleCoords,
  };
}

/**
 * Highlights any corner L-clamp screw keep-out zones & wood screws struck by the active G-code toolpath.
 */
export function syncClampScrewCollisionHighlight(
  root: THREE.Object3D | null | undefined,
  collidingScrewIds: number[]
): void {
  if (!root) return;
  const hitSet = new Set(collidingScrewIds);
  root.traverse((obj) => {
    const id = obj.userData?.screwZoneId;
    const role = obj.userData?.screwRole;
    if (typeof id !== "number" || !role) return;
    const isHit = hitSet.has(id);

    if (role === "zone" && (obj as THREE.Mesh).isMesh) {
      const mat = (obj as THREE.Mesh).material as THREE.MeshBasicMaterial;
      mat.color.setHex(isHit ? 0xff0000 : 0xf43f5e);
      mat.opacity = isHit ? 0.56 : Number(obj.userData.baseOpacity ?? 0.18);
    } else if (role === "edge" && (obj as THREE.LineSegments).isLineSegments) {
      const mat = (obj as THREE.LineSegments).material as THREE.LineBasicMaterial;
      mat.color.setHex(isHit ? 0xff1a1a : 0xfb7185);
      mat.opacity = isHit ? 1.0 : 0.72;
    } else if (role === "cross" && (obj as THREE.LineSegments).isLineSegments) {
      obj.visible = isHit;
      const mat = (obj as THREE.LineSegments).material as THREE.LineBasicMaterial;
      mat.color.setHex(0xff2a2a);
      mat.opacity = 1.0;
    } else if (role === "shaft" && (obj as THREE.Mesh).isMesh) {
      const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
      mat.color.setHex(isHit ? 0xff1111 : 0xd97706);
      mat.emissive.setHex(isHit ? 0xff0000 : 0x000000);
      mat.emissiveIntensity = isHit ? 1.45 : 0;
    } else if (role === "head" && (obj as THREE.Mesh).isMesh) {
      const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial;
      mat.color.setHex(isHit ? 0xff2222 : 0x38bdf8);
      mat.emissive.setHex(isHit ? 0xff0000 : 0x000000);
      mat.emissiveIntensity = isHit ? 1.25 : 0;
    }
  });
}
