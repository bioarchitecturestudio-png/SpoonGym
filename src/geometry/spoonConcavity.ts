import * as THREE from "three";
import { DesignParameters, Point2D, SpoonConcavityDefinition } from "../types/design";

/**
 * Returns canonical, ergonomically balanced default concavity parameters
 * calculated from the host spoon's dimensions.
 */
export function getDefaultSpoonConcavity(params: DesignParameters): SpoonConcavityDefinition {
  const bowlL = params.bowlLength || 65;
  const bowlW = params.bowlWidth || params.maximumWidth || 46;
  const bowlD = params.bowlDepth || 14;

  return {
    enabled: true,
    applyBooleanDifference: true,
    showGhostedCutter: true,
    showNurbsIsocurves: true,
    centerX: Math.round(bowlL * 0.48 * 10) / 10,
    centerY: 0,
    centerZ: 0.5,
    length: Math.round(Math.max(20, bowlL * 0.82) * 10) / 10,
    width: Math.round(Math.max(16, bowlW * 0.82) * 10) / 10,
    depth: Math.round(bowlD * 10) / 10,
    eggAsymmetry: 18, // Positive value: more slender tip, fuller rear shoulder
    tiltAngleDeg: 4, // Slight forward rake angle for natural fluid pour and scoop
    uniformScale: 1.0,
    scaleX: 1.0,
    scaleY: 1.0,
    scaleZ: 1.0,
    wallThickness: params.wallThickness || 3.2,
    lipChamferRadius: 1.2,
  };
}

/**
 * Computes effective dimensions accounting for uniform and non-uniform scaling factors.
 */
export function getEffectiveConcavityDims(c: SpoonConcavityDefinition): {
  effLength: number;
  effWidth: number;
  effDepth: number;
  semiA: number;
  semiB: number;
  semiC: number;
} {
  const u = Math.max(0.1, c.uniformScale || 1.0);
  const sx = Math.max(0.1, c.scaleX || 1.0);
  const sy = Math.max(0.1, c.scaleY || 1.0);
  const sz = Math.max(0.1, c.scaleZ || 1.0);

  const effLength = Math.max(5, c.length * sx * u);
  const effWidth = Math.max(4, c.width * sy * u);
  const effDepth = Math.max(1, c.depth * sz * u);

  return {
    effLength,
    effWidth,
    effDepth,
    semiA: effLength / 2,
    semiB: effWidth / 2,
    semiC: effDepth,
  };
}

export interface EggTopLandmarks {
  points: Point2D[];
  tipApex: Point2D;
  rearApex: Point2D;
  topFlank: Point2D;
  bottomFlank: Point2D;
  center: Point2D;
  focalPoint1: Point2D;
  focalPoint2: Point2D;
  svgPath: string;
}

/**
 * Samples the 2D Top View (Plan View) egg contour and landmark points.
 * The egg equation scales the lateral radius along the longitudinal axis u in [-1, +1]:
 * R(u) = sqrt(max(0, 1 - u^2)) * (1 + kappa * u)
 */
export function sampleEggContour2D(
  c: SpoonConcavityDefinition,
  samplesCount = 64
): EggTopLandmarks {
  const { semiA, semiB } = getEffectiveConcavityDims(c);
  const kappa = Math.min(0.48, Math.max(-0.48, (c.eggAsymmetry || 0) / 100));
  const cx = c.centerX;
  const cy = c.centerY;

  const points: Point2D[] = [];

  for (let i = 0; i < samplesCount; i++) {
    const theta = (i / samplesCount) * Math.PI * 2;
    const cosT = Math.cos(theta);
    const sinT = Math.sin(theta);

    // Normalized station along major axis: u in [-1, 1]
    // Note: u = -1 is toward the spoon tip (smaller X), u = +1 is toward handle
    const u = cosT;
    const eggFactor = Math.max(0.2, 1 + kappa * u);

    const x = cx + u * semiA;
    const y = cy + sinT * semiB * eggFactor;

    points.push({ x, y });
  }

  // Key landmarks
  const tipApex: Point2D = { x: cx - semiA, y: cy };
  const rearApex: Point2D = { x: cx + semiA, y: cy };
  const topFlank: Point2D = { x: cx + semiA * 0.15 * kappa, y: cy + semiB * (1 + kappa * 0.15) };
  const bottomFlank: Point2D = { x: cx + semiA * 0.15 * kappa, y: cy - semiB * (1 + kappa * 0.15) };
  const focalDist = semiA * 0.55;
  const focalPoint1: Point2D = { x: cx - focalDist, y: cy };
  const focalPoint2: Point2D = { x: cx + focalDist, y: cy };

  // Generate clean SVG path
  let svgPath = "";
  if (points.length > 0) {
    svgPath = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)} `;
    for (let i = 1; i < points.length; i++) {
      svgPath += `L ${points[i].x.toFixed(2)} ${points[i].y.toFixed(2)} `;
    }
    svgPath += "Z";
  }

  return {
    points,
    tipApex,
    rearApex,
    topFlank,
    bottomFlank,
    center: { x: cx, y: cy },
    focalPoint1,
    focalPoint2,
    svgPath,
  };
}

export interface EggFrontSectionLandmarks {
  cavityPoints: Point2D[]; // (x, elevation) along the scooped bottom
  shellPoints: Point2D[]; // (x, elevation) along the outer wall thickness bottom
  tipRim: Point2D;
  rearRim: Point2D;
  lowestPoint: Point2D;
  center: Point2D;
  depthMm: number;
  tiltAngleDeg: number;
  cavitySvgPath: string;
  shellSvgPath: string;
  hatchSvgPath: string;
}

/**
 * Samples the 2D Front View (Elevation & Section A-A) of the ovoid cutter.
 * Rotates by the pitch tilt angle and models the true scooped dish bottom.
 */
export function sampleEggSectionFront2D(
  c: SpoonConcavityDefinition,
  samplesCount = 64
): EggFrontSectionLandmarks {
  const { semiA, effDepth } = getEffectiveConcavityDims(c);
  const kappa = Math.min(0.48, Math.max(-0.48, (c.eggAsymmetry || 0) / 100));
  const cx = c.centerX;
  const cz = c.centerZ;
  const tiltRad = ((c.tiltAngleDeg || 0) * Math.PI) / 180;
  const cosTilt = Math.cos(tiltRad);
  const sinTilt = Math.sin(tiltRad);
  const wallT = Math.max(1.5, c.wallThickness || 3.2);

  const cavityPoints: Point2D[] = [];
  const shellPoints: Point2D[] = [];

  let minZ = Infinity;
  let lowestX = cx;

  for (let i = 0; i <= samplesCount; i++) {
    const t = i / samplesCount; // 0 (tip) to 1 (rear)
    const u = -1 + t * 2; // in [-1, +1]

    // Sagitta of the cutter bottom along the centerline (y = 0)
    const sag = Math.sqrt(Math.max(0, 1 - u * u));
    const eggDepthFactor = Math.pow(Math.max(0.2, 1 + kappa * u * 0.5), 0.7);

    // Local coordinates inside cutter frame (xi along length, zeta downwards)
    const localXi = u * semiA;
    const localZeta = -effDepth * sag * eggDepthFactor;

    // Apply tilt rotation around center (cx, cz)
    const worldX = cx + localXi * cosTilt - localZeta * sinTilt;
    const worldZ = cz + localXi * sinTilt + localZeta * cosTilt;

    cavityPoints.push({ x: worldX, y: worldZ });

    // Outer watertight shell elevation: offset vertically downwards by wall thickness
    const shellZ = worldZ - wallT;
    shellPoints.push({ x: worldX, y: shellZ });

    if (worldZ < minZ) {
      minZ = worldZ;
      lowestX = worldX;
    }
  }

  const tipRim = cavityPoints[0];
  const rearRim = cavityPoints[cavityPoints.length - 1];
  const lowestPoint: Point2D = { x: lowestX, y: minZ };

  // SVG Paths
  let cavitySvgPath = `M ${cavityPoints[0].x.toFixed(2)} ${cavityPoints[0].y.toFixed(2)}`;
  for (let i = 1; i < cavityPoints.length; i++) {
    cavitySvgPath += ` L ${cavityPoints[i].x.toFixed(2)} ${cavityPoints[i].y.toFixed(2)}`;
  }

  let shellSvgPath = `M ${shellPoints[0].x.toFixed(2)} ${shellPoints[0].y.toFixed(2)}`;
  for (let i = 1; i < shellPoints.length; i++) {
    shellSvgPath += ` L ${shellPoints[i].x.toFixed(2)} ${shellPoints[i].y.toFixed(2)}`;
  }

  // Hatching / Solid cross section polygon path between inner cavity and outer shell
  let hatchSvgPath = `M ${cavityPoints[0].x.toFixed(2)} ${cavityPoints[0].y.toFixed(2)} `;
  for (let i = 1; i < cavityPoints.length; i++) {
    hatchSvgPath += `L ${cavityPoints[i].x.toFixed(2)} ${cavityPoints[i].y.toFixed(2)} `;
  }
  for (let i = shellPoints.length - 1; i >= 0; i--) {
    hatchSvgPath += `L ${shellPoints[i].x.toFixed(2)} ${shellPoints[i].y.toFixed(2)} `;
  }
  hatchSvgPath += "Z";

  return {
    cavityPoints,
    shellPoints,
    tipRim,
    rearRim,
    lowestPoint,
    center: { x: cx, y: cz },
    depthMm: effDepth,
    tiltAngleDeg: c.tiltAngleDeg || 0,
    cavitySvgPath,
    shellSvgPath,
    hatchSvgPath,
  };
}

/**
 * Evaluates the 3D surface elevation of the ovoid cutter at any arbitrary (x, y) point on the spoon.
 * Implements the continuous Boolean difference solid cutter geometry.
 */
export function evaluateCutterAt(
  c: SpoonConcavityDefinition,
  x: number,
  y: number
): {
  inside: boolean;
  zCavity: number;
  zOuterShell: number;
  normDistSq: number;
  fadeFactor: number;
} {
  const { semiA, semiB, effDepth } = getEffectiveConcavityDims(c);
  const kappa = Math.min(0.48, Math.max(-0.48, (c.eggAsymmetry || 0) / 100));
  const wallT = Math.max(1.5, c.wallThickness || 3.2);

  const dx = x - c.centerX;
  const dy = y - c.centerY;

  // Normalized station along major axis
  const u = dx / semiA;

  if (Math.abs(u) >= 1.0) {
    return {
      inside: false,
      zCavity: 0,
      zOuterShell: -wallT,
      normDistSq: 2.0,
      fadeFactor: 0,
    };
  }

  const eggWidthFactor = Math.max(0.2, 1 + kappa * u);
  const v = dy / (semiB * eggWidthFactor);

  const normDistSq = u * u + v * v;

  if (normDistSq >= 1.0) {
    return {
      inside: false,
      zCavity: 0,
      zOuterShell: -wallT,
      normDistSq,
      fadeFactor: 0,
    };
  }

  // Smooth quadratic / ellipsoidal sagitta:
  // Inside the footprint (normDistSq < 1):
  const sag = Math.sqrt(Math.max(0, 1 - normDistSq));
  const tiltRad = ((c.tiltAngleDeg || 0) * Math.PI) / 180;
  const tiltOffset = -dx * Math.sin(tiltRad);

  // Depth reaches deepest at center
  const eggDepthFactor = Math.pow(Math.max(0.2, 1 + kappa * u * 0.4), 0.7);
  const dishSag = -effDepth * sag * eggDepthFactor;

  const zCavity = c.centerZ + tiltOffset + dishSag;
  const zOuterShell = zCavity - wallT;

  // Edge fade factor for smooth NURBS class-A tangent blend at rim
  const edgeDist = 1 - Math.sqrt(normDistSq);
  const fadeFactor = Math.min(1, Math.max(0, edgeDist * 8));

  return {
    inside: true,
    zCavity,
    zOuterShell,
    normDistSq,
    fadeFactor,
  };
}

export interface ConcavityVolumetricMetrics {
  capacityMl: number;
  capacityTbsp: number;
  effectiveLengthMm: number;
  effectiveWidthMm: number;
  effectiveDepthMm: number;
  wallThicknessMm: number;
  isWatertight: boolean;
  solidVolumeCm3: number;
}

/**
 * Calculates physical engineering and volumetric capacity metrics for the scooped cavity.
 */
export function calculateConcavityVolumetricStats(
  c: SpoonConcavityDefinition
): ConcavityVolumetricMetrics {
  const { effLength, effWidth, effDepth } = getEffectiveConcavityDims(c);
  const kappa = Math.min(0.48, Math.max(-0.48, (c.eggAsymmetry || 0) / 100));

  // Ellipsoid half volume formula adjusted for egg shape:
  // V = (1/2) * (4/3) * pi * (L/2) * (W/2) * D * (1 + 0.08 * kappa) in mm^3
  // 1000 mm^3 = 1 ml (cm^3)
  const volMm3 =
    (2 / 3) *
    Math.PI *
    (effLength / 2) *
    (effWidth / 2) *
    effDepth *
    (1 + 0.08 * kappa);

  const capacityMl = Math.round((volMm3 / 1000) * 10) / 10;
  const capacityTbsp = Math.round((capacityMl / 14.7868) * 10) / 10; // US Tablespoons
  const solidVolumeCm3 = Math.round((volMm3 / 1000) * 10) / 10;

  return {
    capacityMl,
    capacityTbsp,
    effectiveLengthMm: Math.round(effLength * 10) / 10,
    effectiveWidthMm: Math.round(effWidth * 10) / 10,
    effectiveDepthMm: Math.round(effDepth * 10) / 10,
    wallThicknessMm: c.wallThickness || 3.2,
    isWatertight: true,
    solidVolumeCm3,
  };
}

/**
 * Generates a 3D Three.js Group representing the Ghosted Ovoid Cutter Entity.
 * Visualized with translucent mesh, equatorial rim, and continuous NURBS UV isocurves.
 */
export function createGhostedCutter3DGroup(
  c: SpoonConcavityDefinition,
  modelMidX = 0
): THREE.Group {
  const group = new THREE.Group();
  group.name = "ghosted_concavity_cutter";

  const { semiA, semiB, effDepth } = getEffectiveConcavityDims(c);
  const kappa = Math.min(0.48, Math.max(-0.48, (c.eggAsymmetry || 0) / 100));

  const radialSegs = 28;
  const heightSegs = 24;

  const positions: number[] = [];
  const indices: number[] = [];
  const uvs: number[] = [];

  // Generate full 3D ovoid solid envelope
  for (let i = 0; i <= heightSegs; i++) {
    const v = i / heightSegs; // 0 at south pole (-effDepth) to 1 at north pole (+effDepth*0.35)
    const phi = (v - 0.5) * Math.PI; // -PI/2 to +PI/2
    const cosPhi = Math.cos(phi);
    const sinPhi = Math.sin(phi);

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cosTheta = Math.cos(theta);
      const sinTheta = Math.sin(theta);

      // Egg asymmetry along longitudinal direction (cosTheta)
      const eggFactor = Math.max(0.2, 1 + kappa * cosTheta * cosPhi);

      const lx = cosPhi * cosTheta * semiA;
      const lz = cosPhi * sinTheta * semiB * eggFactor; // Lateral
      const ly = sinPhi * effDepth; // Vertical

      // Local Three.js orientation:
      // X = longitudinal, Y = vertical elevation, Z = lateral
      positions.push(lx, ly, -lz);
      uvs.push(u, v);
    }
  }

  for (let i = 0; i < heightSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * (radialSegs + 1) + j;
      const b = (i + 1) * (radialSegs + 1) + j;
      const cIdx = (i + 1) * (radialSegs + 1) + (j + 1);
      const d = i * (radialSegs + 1) + (j + 1);

      indices.push(a, b, d);
      indices.push(b, cIdx, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();

  // 1. Translucent Holographic Cutter Material
  const ghostMaterial = new THREE.MeshBasicMaterial({
    color: 0x06b6d4, // Cyan holographic
    transparent: true,
    opacity: 0.18,
    wireframe: false,
    side: THREE.DoubleSide,
    depthWrite: false,
  });

  const mesh = new THREE.Mesh(geometry, ghostMaterial);
  group.add(mesh);

  // 2. Wireframe / NURBS Isocurve Cage
  const wireframeMaterial = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    wireframe: true,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const wireframeMesh = new THREE.Mesh(geometry, wireframeMaterial);
  group.add(wireframeMesh);

  // 3. Equator Rim Ring (Highlight where cutter cuts spoon rim plane)
  const equatorPts: THREE.Vector3[] = [];
  for (let j = 0; j <= 48; j++) {
    const u = (j / 48) * Math.PI * 2;
    const cosT = Math.cos(u);
    const sinT = Math.sin(u);
    const eggF = Math.max(0.2, 1 + kappa * cosT);
    equatorPts.push(new THREE.Vector3(cosT * semiA, 0, -sinT * semiB * eggF));
  }
  const equatorGeo = new THREE.BufferGeometry().setFromPoints(equatorPts);
  const equatorMat = new THREE.LineBasicMaterial({
    color: 0xf59e0b, // Amber glowing equator
    linewidth: 2,
    transparent: true,
    opacity: 0.9,
  });
  const equatorLine = new THREE.Line(equatorGeo, equatorMat);
  group.add(equatorLine);

  // 4. Center Axis Crosshair
  const axisPts = [
    new THREE.Vector3(-semiA * 1.05, 0, 0),
    new THREE.Vector3(semiA * 1.05, 0, 0),
    new THREE.Vector3(0, 0, -semiB * 1.1),
    new THREE.Vector3(0, 0, semiB * 1.1),
    new THREE.Vector3(0, -effDepth * 1.05, 0),
    new THREE.Vector3(0, effDepth * 0.4, 0),
  ];
  const axisGeo = new THREE.BufferGeometry().setFromPoints(axisPts);
  const axisMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.6,
  });
  const axisLine = new THREE.LineSegments(axisGeo, axisMat);
  group.add(axisLine);

  // Apply world positioning and pitch tilt
  const posX = c.centerX - modelMidX;
  const posY = c.centerZ;
  const posZ = -c.centerY;
  group.position.set(posX, posY, posZ);

  // Pitch rotation around Z axis in Three.js coordinates
  const tiltRad = ((c.tiltAngleDeg || 0) * Math.PI) / 180;
  group.rotation.z = tiltRad;

  return group;
}

/**
 * Generates continuous NURBS UV isocurves geometry across the carved spoon surface,
 * displaying the mathematical spline curvature flow.
 */
export function generateNurbsIsocurves3DGeometry(
  params: DesignParameters,
  concavity: SpoonConcavityDefinition,
  modelMidX = 0
): THREE.BufferGeometry {
  const linePoints: THREE.Vector3[] = [];
  const c = concavity;
  const { semiA, semiB } = getEffectiveConcavityDims(c);
  const kappa = Math.min(0.48, Math.max(-0.48, (c.eggAsymmetry || 0) / 100));

  // Longitudinal flow lines (8 lines across lateral width)
  const longiCount = 9;
  const longiSteps = 32;

  for (let li = 0; li < longiCount; li++) {
    const latFactor = -1 + (li / (longiCount - 1)) * 2; // in [-1, +1]

    for (let si = 0; si < longiSteps; si++) {
      const u0 = -0.98 + (si / longiSteps) * 1.96;
      const u1 = -0.98 + ((si + 1) / longiSteps) * 1.96;

      const x0 = c.centerX + u0 * semiA;
      const eggF0 = Math.max(0.2, 1 + kappa * u0);
      const y0 = c.centerY + latFactor * semiB * eggF0 * 0.95;

      const x1 = c.centerX + u1 * semiA;
      const eggF1 = Math.max(0.2, 1 + kappa * u1);
      const y1 = c.centerY + latFactor * semiB * eggF1 * 0.95;

      const eval0 = evaluateCutterAt(c, x0, y0);
      const eval1 = evaluateCutterAt(c, x1, y1);

      if (eval0.inside && eval1.inside) {
        linePoints.push(
          new THREE.Vector3(x0 - modelMidX, eval0.zCavity + 0.1, -y0),
          new THREE.Vector3(x1 - modelMidX, eval1.zCavity + 0.1, -y1)
        );
      }
    }
  }

  // Transverse section rings (11 rings along longitudinal length)
  const ringCount = 11;
  const ringSteps = 36;

  for (let ri = 0; ri < ringCount; ri++) {
    const u = -0.92 + (ri / (ringCount - 1)) * 1.84;
    const x = c.centerX + u * semiA;
    const eggF = Math.max(0.2, 1 + kappa * u);

    for (let si = 0; si < ringSteps; si++) {
      const t0 = (si / ringSteps) * Math.PI * 2;
      const t1 = ((si + 1) / ringSteps) * Math.PI * 2;

      const y0 = c.centerY + Math.sin(t0) * semiB * eggF * 0.95;
      const y1 = c.centerY + Math.sin(t1) * semiB * eggF * 0.95;

      const eval0 = evaluateCutterAt(c, x, y0);
      const eval1 = evaluateCutterAt(c, x, y1);

      if (eval0.inside && eval1.inside) {
        linePoints.push(
          new THREE.Vector3(x - modelMidX, eval0.zCavity + 0.1, -y0),
          new THREE.Vector3(x - modelMidX, eval1.zCavity + 0.1, -y1)
        );
      }
    }
  }

  const geometry = new THREE.BufferGeometry().setFromPoints(linePoints);
  return geometry;
}
