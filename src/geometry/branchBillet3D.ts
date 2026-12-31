import * as THREE from "three";
import { CustomStockItem } from "../types/design";
import { evaluateBranchStationDiaMm } from "./branchStockScanner";

/**
 * Builds a semi-transparent organic bark-toned branch billet silhouette with
 * 3-station diameter interpolation (startDiaMm -> midDiaMm -> endDiaMm),
 * natural bow, slabbed flat clamping underside, spoon offset/rotation alignment,
 * and fit-alert wireframe rings when the spoon exceeds the branch.
 */
export function buildBranchBilletSilhouetteGroup(
  branchScan: NonNullable<CustomStockItem["branchScan"]>,
  lengthMm: number,
  thicknessMm: number,
  isLightStage: boolean,
  isOverlay = false
): THREE.Group {
  const group = new THREE.Group();
  group.name = isOverlay ? "branch_scan_overlay_silhouette" : "branch_scan_table_silhouette";

  // Inner mesh group lets us shift/rotate the branch silhouette relative to the spoon cleanly
  const inner = new THREE.Group();
  inner.name = "branch_silhouette_inner";

  const L = Math.max(80, lengthMm);
  const dStart = Math.max(24, branchScan.startDiaMm);
  const dEnd = Math.max(20, branchScan.endDiaMm);
  const dMid = branchScan.midDiaMm && branchScan.midDiaMm > 10 ? branchScan.midDiaMm : (dStart + dEnd) * 0.5;
  const rStart = dStart * 0.5;
  const rEnd = dEnd * 0.5;
  const bow = Math.max(0, Math.min(24, branchScan.bowMm || 0));
  const flatY = Math.max(0, Math.min(thicknessMm * 0.45, branchScan.barkFlatMm || 0));

  const segX = 28;
  const segT = 22;
  const geo = new THREE.CylinderGeometry(1, 1, L, segT, segX, false);
  // Orient cylinder lengthwise along X (root/bowl end at -L/2, handle/tip end at +L/2)
  geo.rotateZ(-Math.PI / 2);

  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const floorClampY = -Math.min(rStart, dMid * 0.5, rEnd) * 0.78 + flatY * 0.35;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const t = Math.max(0, Math.min(1, (x + L * 0.5) / L));
    const unitY = pos.getY(i);
    const unitZ = pos.getZ(i);
    const stationR = evaluateBranchStationDiaMm(t, dStart, dEnd, dMid) * 0.5;

    let y = unitY * stationR;
    let z = unitZ * stationR;

    const theta = Math.atan2(unitY, unitZ);
    const knotRipple =
      1.0 +
      0.045 * Math.sin(t * Math.PI * 3.1 + theta * 2.0 + 1.4) +
      0.025 * Math.cos(t * Math.PI * 6.3 - theta * 3.0 + 0.7);
    y *= knotRipple;
    z *= knotRipple;
    y += Math.sin(t * Math.PI) * bow * 0.45;

    if (y < floorClampY) {
      y = floorClampY;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();

  const box = new THREE.Box3().setFromBufferAttribute(pos);
  const yShift = isOverlay ? -(box.min.y + box.max.y) * 0.5 : -box.min.y;
  geo.translate(0, yShift, 0);

  const fits = branchScan.fitOk;
  const barkHex = fits
    ? isLightStage
      ? 0x6f4e37
      : 0x8b6243
    : 0xb91c1c;

  const barkMat = new THREE.MeshStandardMaterial({
    color: barkHex,
    roughness: 0.92,
    metalness: 0.02,
    transparent: true,
    opacity: isOverlay ? (fits ? 0.14 : 0.2) : fits ? 0.24 : 0.28,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mesh = new THREE.Mesh(geo, barkMat);
  mesh.name = "branch_bark_mesh";
  mesh.renderOrder = isOverlay ? 3 : 2;
  inner.add(mesh);

  const edgeMat = new THREE.LineBasicMaterial({
    color: fits ? (isLightStage ? 0x4b3322 : 0xd6b08a) : 0xef4444,
    transparent: true,
    opacity: isOverlay ? (fits ? 0.36 : 0.8) : fits ? 0.44 : 0.78,
    depthWrite: false,
  });

  // 5 rings including the exact 3 measured stations (0.02 root, 0.5 mid, 0.98 tip)
  for (const frac of [0.02, 0.26, 0.5, 0.74, 0.98]) {
    const rx = -L * 0.5 + frac * L;
    const rr = evaluateBranchStationDiaMm(frac, dStart, dEnd, dMid) * 0.5;
    const isStation = frac === 0.02 || frac === 0.5 || frac === 0.98;
    const ringGeo = new THREE.TorusGeometry(rr, fits ? (isStation ? 0.55 : 0.35) : 0.75, 6, 28);
    ringGeo.rotateY(Math.PI / 2);
    const ringMesh = new THREE.LineSegments(
      new THREE.EdgesGeometry(ringGeo),
      edgeMat
    );
    ringMesh.position.set(
      rx,
      (isOverlay ? 0 : thicknessMm * 0.5) + Math.sin(frac * Math.PI) * bow * 0.22,
      0
    );
    inner.add(ringMesh);
    ringGeo.dispose();
  }

  // Apply inverse spoon nudge/rotation so the branch wraps accurately around the positioned spoon
  const ox = branchScan.spoonOffsetXMm ?? 0;
  const oz = branchScan.spoonOffsetZMm ?? 0;
  const rotRad = ((branchScan.spoonRotDeg ?? 0) * Math.PI) / 180;
  inner.position.set(-ox, 0, -oz);
  inner.rotation.y = -rotRad;

  group.add(inner);
  return group;
}
