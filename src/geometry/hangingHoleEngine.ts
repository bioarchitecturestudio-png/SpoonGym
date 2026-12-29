import * as THREE from "three";
import {
  DesignParameters,
  GeometryPath,
  HangingHoleConfig,
  HangingHoleEdgeProfile,
  HangingHolePocketStyle,
  HangingHoleShape,
} from "../types/design";
import { evaluateSpoonSurfaceHeight } from "./sculptMeshEngine";

export const DEFAULT_HANGING_HOLE_CONFIG: HangingHoleConfig = {
  enabled: true,
  shape: "round",
  diameterMm: 10,
  slotLengthMm: 18,
  offsetFromTipMm: 18,
  lateralOffsetMm: 0,
  edgeProfile: "both",
  filletRadiusMm: 1.4,
  chamferDepthMm: 1.2,
  chamferAngleDeg: 45,
  pocketStyle: "helical_bore",
  stepdownMm: 1.6,
  finishSpringPass: true,
  showPocketPreview: true,
};

export interface HangingHoleSpec {
  config: HangingHoleConfig;
  centerX: number; // spoon longitudinal coord (mm from bowl tip)
  centerLat: number; // lateral coord (mm)
  worldX: number; // centered around midX
  worldZ: number;
  yTop: number;
  yBottom: number;
  thicknessMm: number;
  slopeDeg: number;
  localHalfWidthMm: number;
  minWallMarginMm: number;
  safetyStatus: "safe" | "tight" | "risk";
  outline2D: Array<[number, number]>; // [dx, dLat] relative to center
}

/**
 * Resolves hanging hole configuration merging legacy flat DesignParameters seamlessly.
 */
export function resolveHangingHoleConfig(params: DesignParameters): HangingHoleConfig {
  const legacyEnabled = Boolean(params.hasHangingHole);
  const base: HangingHoleConfig = {
    ...DEFAULT_HANGING_HOLE_CONFIG,
    enabled: params.hangingHole ? params.hangingHole.enabled : legacyEnabled,
    diameterMm: params.hangingHole?.diameterMm ?? params.hangingHoleDiameter ?? 10,
    offsetFromTipMm: params.hangingHole?.offsetFromTipMm ?? params.hangingHoleOffset ?? 18,
  };
  if (params.hangingHole) {
    return { ...base, ...params.hangingHole };
  }
  return base;
}

/**
 * Generates closed 2D outline points `[dx, dLat]` for round, teardrop, or stadium slot holes.
 */
export function buildHangingHoleContour2D(
  shape: HangingHoleShape,
  diameterMm: number,
  slotLengthMm: number,
  segments = 40
): Array<[number, number]> {
  const r = Math.max(1.5, diameterMm * 0.5);
  const pts: Array<[number, number]> = [];

  if (shape === "stadium_slot") {
    const halfStraight = Math.max(0.5, (Math.max(diameterMm + 2, slotLengthMm) - diameterMm) * 0.5);
    const halfSeg = Math.max(8, Math.floor(segments / 2));
    for (let i = 0; i <= halfSeg; i++) {
      const a = -Math.PI * 0.5 + (i / halfSeg) * Math.PI;
      pts.push([halfStraight + Math.cos(a) * r, Math.sin(a) * r]);
    }
    for (let i = 0; i <= halfSeg; i++) {
      const a = Math.PI * 0.5 + (i / halfSeg) * Math.PI;
      pts.push([-halfStraight + Math.cos(a) * r, Math.sin(a) * r]);
    }
    return pts;
  }

  if (shape === "teardrop") {
    // Teardrop oriented toward the handle tip (+X) for crisp peg hanging & CNC self-clearing
    for (let i = 0; i < segments; i++) {
      const t = (i / segments) * Math.PI * 2;
      const cosT = Math.cos(t);
      const sinT = Math.sin(t);
      const tipStretch = cosT > 0 ? 1 + Math.pow(cosT, 1.8) * 0.42 : 1;
      const pinch = cosT > 0 ? 1 - Math.pow(cosT, 1.5) * 0.28 : 1;
      pts.push([cosT * r * tipStretch, sinT * r * pinch]);
    }
    return pts;
  }

  for (let i = 0; i < segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    pts.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return pts;
}

/**
 * Evaluates full engineering spec, surface normal slope, and wall-safety margin of the hanging hole.
 */
export function computeHangingHoleSpec(
  params: DesignParameters,
  topGeometry: GeometryPath | undefined,
  midX: number
): HangingHoleSpec {
  const cfg = resolveHangingHoleConfig(params);
  const L = Math.max(80, params.overallLength || 220);
  const maxX = L;
  const centerX = Math.max(L * 0.56, Math.min(maxX - 8, maxX - cfg.offsetFromTipMm));
  const centerLat = Math.max(-10, Math.min(10, cfg.lateralOffsetMm || 0));

  const sTop = evaluateSpoonSurfaceHeight(centerX, centerLat, params, topGeometry, "upper");
  const sBot = evaluateSpoonSurfaceHeight(centerX, centerLat, params, topGeometry, "lower");
  const sPrev = evaluateSpoonSurfaceHeight(centerX - 2.5, centerLat, params, topGeometry, "upper");
  const sNext = evaluateSpoonSurfaceHeight(centerX + 2.5, centerLat, params, topGeometry, "upper");
  const slopeDeg = (Math.atan((sNext.y - sPrev.y) / 5.0) * 180) / Math.PI;

  const thicknessMm = Math.max(4, sTop.y - sBot.y);
  const holeHalfW = cfg.diameterMm * 0.5;
  const edgeExtra =
    cfg.edgeProfile === "square"
      ? 0
      : cfg.edgeProfile === "fillet"
        ? cfg.filletRadiusMm * 0.65
        : cfg.edgeProfile === "chamfer"
          ? cfg.chamferDepthMm * Math.tan((cfg.chamferAngleDeg * Math.PI) / 180) * 0.8
          : Math.max(cfg.filletRadiusMm * 0.65, cfg.chamferDepthMm * 0.8);

  const sideMargin = sTop.halfW - Math.abs(centerLat) - (holeHalfW + edgeExtra);
  const halfLenX =
    cfg.shape === "stadium_slot"
      ? Math.max(cfg.diameterMm, cfg.slotLengthMm) * 0.5
      : cfg.shape === "teardrop"
        ? cfg.diameterMm * 0.72
        : holeHalfW;
  const endMargin = maxX - centerX - (halfLenX + edgeExtra * 0.6);
  const minWallMarginMm = Number(Math.min(sideMargin, endMargin).toFixed(2));

  const safetyStatus: HangingHoleSpec["safetyStatus"] =
    minWallMarginMm >= 2.8 ? "safe" : minWallMarginMm >= 1.2 ? "tight" : "risk";

  const outline2D = buildHangingHoleContour2D(cfg.shape, cfg.diameterMm, cfg.slotLengthMm, 40);

  return {
    config: cfg,
    centerX,
    centerLat,
    worldX: centerX - midX,
    worldZ: -centerLat,
    yTop: sTop.y,
    yBottom: sBot.y,
    thicknessMm,
    slopeDeg: Number(slopeDeg.toFixed(1)),
    localHalfWidthMm: Number(sTop.halfW.toFixed(2)),
    minWallMarginMm,
    safetyStatus,
    outline2D,
  };
}

/**
 * Generates exact 3D machining coordinates `[wx, wy, wz, kind]` for the hanging hole
 * pocketing pass (helical bore, concentric spiral, adaptive trochoidal, or plunge step)
 * plus optional chamfer / fillet edge-break finish pass.
 */
export interface HangingHoleCncPoint {
  wx: number;
  wy: number;
  wz: number;
  kind: "rapid" | "plunge" | "cut";
  comment?: string;
}

export function generateHangingHoleCncPath(
  spec: HangingHoleSpec,
  toolDiaMm: number,
  stockTopY: number,
  stockBottomY: number,
  safeYWorld: number,
  isSeqB: boolean
): HangingHoleCncPoint[] {
  const pts: HangingHoleCncPoint[] = [];
  const cfg = spec.config;
  if (!cfg.enabled) return pts;

  const signY = isSeqB ? -1 : 1;
  const entryY = isSeqB ? spec.yBottom - 1.5 : spec.yTop + 1.5;
  const exitY = isSeqB ? spec.yTop + 1.6 : spec.yBottom - 1.6;
  const totalDepth = Math.abs(exitY - entryY);
  const stepZ = Math.max(0.5, Math.min(4.5, cfg.stepdownMm || 1.6));
  const toolR = Math.max(0.4, Math.min(cfg.diameterMm * 0.42, toolDiaMm * 0.5));
  const scaleFactor = Math.max(0.18, (cfg.diameterMm * 0.5 - toolR) / (cfg.diameterMm * 0.5));
  const baseContour = buildHangingHoleContour2D(cfg.shape, cfg.diameterMm, cfg.slotLengthMm, 28);
  const scaledContour = baseContour.map(([dx, dl]): [number, number] => [
    dx * scaleFactor,
    dl * scaleFactor,
  ]);
  const cx = spec.worldX;
  const cz = spec.worldZ;

  const style: HangingHolePocketStyle = cfg.pocketStyle || "helical_bore";
  const depthSteps = Math.max(2, Math.ceil(totalDepth / stepZ));

  // Entry rapid to hole center
  pts.push({ wx: cx, wy: safeYWorld, wz: cz, kind: "rapid", comment: `Hole ${cfg.shape} (${style})` });

  if (style === "helical_bore") {
    // Smooth continuous helical ramp down the scaled bore contour
    pts.push({
      wx: cx + scaledContour[0][0],
      wy: entryY,
      wz: cz - scaledContour[0][1],
      kind: "plunge",
      comment: "Helical entry",
    });
    const totalTurns = depthSteps;
    for (let turn = 0; turn < totalTurns; turn++) {
      for (let i = 0; i < scaledContour.length; i++) {
        const frac = (turn + i / scaledContour.length) / totalTurns;
        const wy = entryY - signY * frac * totalDepth;
        const [dx, dl] = scaledContour[i];
        pts.push({ wx: cx + dx, wy, wz: cz - dl, kind: "cut" });
      }
    }
    // Flat clean-up ring at bottom
    for (let i = 0; i <= scaledContour.length; i++) {
      const [dx, dl] = scaledContour[i % scaledContour.length];
      pts.push({ wx: cx + dx, wy: exitY, wz: cz - dl, kind: "cut", comment: i === 0 ? "Bore floor cleanup" : undefined });
    }
  } else if (style === "concentric_spiral") {
    // Spiral outward from center pilot to perimeter at each Z stepdown
    const rings = 3;
    for (let s = 1; s <= depthSteps; s++) {
      const wy = entryY - signY * (s / depthSteps) * totalDepth;
      pts.push({ wx: cx, wy: s === 1 ? entryY : wy + signY * 0.8, wz: cz, kind: "plunge", comment: `Spiral Z${s}/${depthSteps}` });
      for (let r = 1; r <= rings; r++) {
        const rf = r / rings;
        for (let i = 0; i <= scaledContour.length; i++) {
          const [dx, dl] = scaledContour[i % scaledContour.length];
          pts.push({ wx: cx + dx * rf, wy, wz: cz - dl * rf, kind: "cut" });
        }
      }
    }
  } else if (style === "adaptive_trochoidal") {
    // Low-radial-engagement trochoidal loops spiraling outward per depth layer
    for (let s = 1; s <= depthSteps; s++) {
      const wy = entryY - signY * (s / depthSteps) * totalDepth;
      pts.push({ wx: cx, wy, wz: cz, kind: "plunge", comment: `Trochoidal Z${s}/${depthSteps}` });
      const loopSteps = 22;
      const orbitR = Math.max(0.8, (cfg.diameterMm * 0.5 - toolR) * 0.65);
      const lobeR = Math.max(0.5, orbitR * 0.36);
      for (let k = 0; k <= loopSteps; k++) {
        const theta = (k / loopSteps) * Math.PI * 2;
        const micro = theta * 6;
        const px = Math.cos(theta) * orbitR + Math.cos(micro) * lobeR;
        const pz = Math.sin(theta) * orbitR + Math.sin(micro) * lobeR;
        pts.push({ wx: cx + px, wy, wz: cz - pz, kind: "cut" });
      }
      // Final perimeter skim at layer
      for (let i = 0; i <= scaledContour.length; i++) {
        const [dx, dl] = scaledContour[i % scaledContour.length];
        pts.push({ wx: cx + dx, wy, wz: cz - dl, kind: "cut" });
      }
    }
  } else {
    // Plunge-steppeck clearing
    for (let s = 1; s <= depthSteps; s++) {
      const wy = entryY - signY * (s / depthSteps) * totalDepth;
      pts.push({ wx: cx, wy: safeYWorld, wz: cz, kind: "rapid" });
      pts.push({ wx: cx, wy, wz: cz, kind: "plunge", comment: `Peck Z${s}/${depthSteps}` });
      for (let i = 0; i <= scaledContour.length; i++) {
        const [dx, dl] = scaledContour[i % scaledContour.length];
        pts.push({ wx: cx + dx, wy, wz: cz - dl, kind: "cut" });
      }
      if (s < depthSteps) {
        pts.push({ wx: cx, wy: entryY + signY * 1.2, wz: cz, kind: "rapid", comment: "Chip retract" });
      }
    }
  }

  // Optional spring finish wall pass
  if (cfg.finishSpringPass) {
    for (let i = 0; i <= scaledContour.length; i++) {
      const [dx, dl] = scaledContour[i % scaledContour.length];
      pts.push({
        wx: cx + dx,
        wy: exitY + signY * 0.6,
        wz: cz - dl,
        kind: "cut",
        comment: i === 0 ? "Spring finish pass" : undefined,
      });
    }
  }

  // Edge profile break pass (Chamfer / Fillet stepped micro-bevel along upper rim)
  const profile: HangingHoleEdgeProfile = cfg.edgeProfile || "square";
  if (profile !== "square") {
    pts.push({ wx: cx, wy: safeYWorld, wz: cz, kind: "rapid", comment: `Edge ${profile} break` });
    const bevelPasses = profile === "chamfer" ? 2 : 3;
    const maxEdgeW =
      profile === "fillet"
        ? Math.max(0.4, Math.min(3.5, cfg.filletRadiusMm))
        : profile === "chamfer"
          ? Math.max(0.4, Math.min(3.5, cfg.chamferDepthMm * Math.tan((cfg.chamferAngleDeg * Math.PI) / 180)))
          : Math.max(0.5, Math.min(3.8, (cfg.filletRadiusMm + cfg.chamferDepthMm) * 0.6));
    const maxEdgeD =
      profile === "fillet"
        ? Math.max(0.35, Math.min(2.8, cfg.filletRadiusMm))
        : Math.max(0.35, Math.min(2.8, cfg.chamferDepthMm));
    const rimRefY = isSeqB ? spec.yBottom : spec.yTop;

    for (let p = 0; p < bevelPasses; p++) {
      const frac = (p + 1) / bevelPasses;
      const radialMult =
        profile === "fillet" || profile === "both"
          ? 1 + (1 - Math.cos(frac * Math.PI * 0.5)) * (maxEdgeW / Math.max(2, cfg.diameterMm * 0.5))
          : 1 + frac * (maxEdgeW / Math.max(2, cfg.diameterMm * 0.5));
      const depthOff =
        profile === "fillet"
          ? Math.sin(frac * Math.PI * 0.5) * maxEdgeD
          : frac * maxEdgeD;
      const wy = rimRefY - signY * depthOff;

      for (let i = 0; i <= baseContour.length; i++) {
        const [dx, dl] = baseContour[i % baseContour.length];
        pts.push({
          wx: cx + dx * radialMult,
          wy,
          wz: cz - dl * radialMult,
          kind: i === 0 ? "plunge" : "cut",
          comment: i === 0 && p === 0 ? `Rim ${profile} (${cfg.chamferAngleDeg}deg)` : undefined,
        });
      }
    }
  }

  // Safe retract
  const last = pts[pts.length - 1];
  pts.push({
    wx: last ? last.wx : cx,
    wy: Math.max(stockTopY, stockBottomY) > -Infinity ? safeYWorld : safeYWorld,
    wz: last ? last.wz : cz,
    kind: "rapid",
    comment: "Hole retract",
  });

  return pts;
}

/**
 * Builds the refined 3D Hanging Hole assembly with bore wall, top/bottom fillet or chamfer
 * collar bevels, safety status ring, and optional internal pocketing toolpath preview.
 */
export function buildHangingHole3DGroup(
  params: DesignParameters,
  topGeometry: GeometryPath | undefined,
  midX: number,
  isLightStage: boolean,
  isWarmMineral: boolean
): THREE.Group | null {
  const spec = computeHangingHoleSpec(params, topGeometry, midX);
  if (!spec.config.enabled) return null;

  const cfg = spec.config;
  const group = new THREE.Group();
  group.name = "hanging_hole_master_assembly";
  group.position.set(spec.worldX, (spec.yTop + spec.yBottom) * 0.5, spec.worldZ);
  // Subtle tilt conforming to local handle slope
  group.rotation.z = THREE.MathUtils.degToRad(spec.slopeDeg * 0.65);

  const halfH = Math.max(2.2, spec.thicknessMm * 0.5 + 0.35);

  // Create normalized THREE.Shape from exact contour
  const makeShape = (scale = 1) => {
    const sh = new THREE.Shape();
    spec.outline2D.forEach(([x, y], i) => {
      const px = x * scale;
      const py = y * scale;
      if (i === 0) sh.moveTo(px, py);
      else sh.lineTo(px, py);
    });
    sh.closePath();
    return sh;
  };

  // 1. Recessed dark inner bore sleeve (simulates crisp through-drilled pocket)
  const boreShape = makeShape(0.98);
  const borePts = boreShape.getPoints(40);
  const boreWallGeo = new THREE.BufferGeometry();
  const wallVerts: number[] = [];
  const wallIdx: number[] = [];
  for (let i = 0; i <= borePts.length; i++) {
    const p = borePts[i % borePts.length];
    wallVerts.push(p.x, halfH + 0.08, -p.y);
    wallVerts.push(p.x, -halfH - 0.08, -p.y);
  }
  for (let i = 0; i < borePts.length; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    wallIdx.push(a, b, c, b, d, c);
  }
  boreWallGeo.setAttribute("position", new THREE.Float32BufferAttribute(wallVerts, 3));
  boreWallGeo.setIndex(wallIdx);
  boreWallGeo.computeVertexNormals();

  const boreWallMat = new THREE.MeshStandardMaterial({
    color: isLightStage ? 0x1a1310 : 0x090b10,
    roughness: 0.9,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });
  const boreWall = new THREE.Mesh(boreWallGeo, boreWallMat);
  group.add(boreWall);

  // Dark through-opening caps flush at top and bottom so the pocket reads deeply carved
  const capShape = makeShape(0.98);
  const capGeo = new THREE.ShapeGeometry(capShape, 24);
  capGeo.rotateX(-Math.PI / 2);
  const capMat = new THREE.MeshBasicMaterial({
    color: isLightStage ? 0x140e0b : 0x04060a,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const topCap = new THREE.Mesh(capGeo, capMat);
  topCap.position.y = halfH + 0.14;
  group.add(topCap);
  const botCap = new THREE.Mesh(capGeo.clone(), capMat);
  botCap.position.y = -halfH - 0.14;
  group.add(botCap);

  // 2. Refined edge-profile rim collars (Square / Fillet / Chamfer / Both)
  const collarColor =
    cfg.edgeProfile === "square"
      ? 0x64748b
      : spec.safetyStatus === "risk"
        ? 0xef4444
        : spec.safetyStatus === "tight"
          ? 0xf59e0b
          : isWarmMineral
            ? 0xb57b4a
            : 0xcba15d;

  const rimMat = new THREE.MeshStandardMaterial({
    color: collarColor,
    roughness: cfg.edgeProfile === "fillet" || cfg.edgeProfile === "both" ? 0.28 : 0.42,
    metalness: 0.58,
    side: THREE.DoubleSide,
  });

  if (cfg.edgeProfile !== "square") {
    const radScale =
      cfg.edgeProfile === "fillet"
        ? 1 + Math.min(0.45, cfg.filletRadiusMm / Math.max(4, cfg.diameterMm))
        : 1 +
          Math.min(
            0.48,
            (cfg.chamferDepthMm * Math.tan((cfg.chamferAngleDeg * Math.PI) / 180)) /
              Math.max(4, cfg.diameterMm)
          );
    const outerShape = makeShape(radScale);
    const holePath = new THREE.Path();
    spec.outline2D.forEach(([x, y], i) => {
      if (i === 0) holePath.moveTo(x * 0.98, y * 0.98);
      else holePath.lineTo(x * 0.98, y * 0.98);
    });
    holePath.closePath();
    outerShape.holes.push(holePath);

    const bevelOpts =
      cfg.edgeProfile === "chamfer"
        ? {
            depth: 0.18,
            bevelEnabled: true,
            bevelThickness: Math.max(0.25, Math.min(1.8, cfg.chamferDepthMm * 0.55)),
            bevelSize: Math.max(0.18, Math.min(1.2, cfg.chamferDepthMm * 0.35)),
            bevelSegments: 1,
          }
        : {
            depth: 0.22,
            bevelEnabled: true,
            bevelThickness: Math.max(0.28, Math.min(1.8, cfg.filletRadiusMm * 0.65)),
            bevelSize: Math.max(0.22, Math.min(1.3, cfg.filletRadiusMm * 0.4)),
            bevelSegments: cfg.edgeProfile === "both" ? 4 : 6,
          };

    const rimGeo = new THREE.ExtrudeGeometry(outerShape, bevelOpts);
    rimGeo.rotateX(-Math.PI / 2);

    const topRim = new THREE.Mesh(rimGeo, rimMat);
    topRim.position.y = halfH - 0.1;
    group.add(topRim);

    const botRim = new THREE.Mesh(rimGeo.clone(), rimMat);
    botRim.scale.y = -1;
    botRim.position.y = -halfH + 0.1;
    group.add(botRim);
  } else {
    // Crisp hairline edge ring for square profile
    const linePts = spec.outline2D.map(([x, y]) => new THREE.Vector3(x, halfH + 0.18, -y));
    linePts.push(linePts[0].clone());
    const ringGeo = new THREE.BufferGeometry().setFromPoints(linePts);
    const ringLine = new THREE.Line(
      ringGeo,
      new THREE.LineBasicMaterial({ color: collarColor, transparent: true, opacity: 0.85 })
    );
    group.add(ringLine);
  }

  // 3. Optional live CNC pocket preview spiral/helix inside the hanging hole
  if (cfg.showPocketPreview) {
    const previewPts: THREE.Vector3[] = [];
    const turns = 4;
    const stepsPerTurn = 28;
    for (let t = 0; t <= turns * stepsPerTurn; t++) {
      const frac = t / (turns * stepsPerTurn);
      const ptIdx = t % spec.outline2D.length;
      const [dx, dl] = spec.outline2D[ptIdx];
      const rad = cfg.pocketStyle === "concentric_spiral" ? 0.3 + frac * 0.56 : 0.82;
      const y = halfH + 0.35 - frac * (halfH * 2 + 0.6);
      previewPts.push(new THREE.Vector3(dx * rad, y, -dl * rad));
    }
    const pGeo = new THREE.BufferGeometry().setFromPoints(previewPts);
    const pMat = new THREE.LineBasicMaterial({
      color: cfg.pocketStyle === "adaptive_trochoidal" ? 0xf59e0b : 0x38bdf8,
      transparent: true,
      opacity: isLightStage ? 0.78 : 0.92,
      depthWrite: false,
    });
    const pLine = new THREE.Line(pGeo, pMat);
    pLine.renderOrder = 14;
    group.add(pLine);
  }

  return group;
}
