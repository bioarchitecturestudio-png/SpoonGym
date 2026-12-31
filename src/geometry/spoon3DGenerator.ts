import * as THREE from "three";
import { DesignParameters, GeometryPath, WoodFinish, HolePerforationItem, HandleCustomization } from "../types/design";
import { sampleGeometryPath } from "./bezier";
import { evaluateCutterAt } from "./spoonConcavity";
import {
  buildPoleFreeClosedQuadMesh,
  quadMeshToBufferGeometry,
  subdivideCatmullClark,
} from "./quadSubdivEngine";

export interface Spoon3DGeometries {
  mainMeshGeometry: THREE.BufferGeometry;
  outlineGeometry: THREE.BufferGeometry;
  wireframeGeometry: THREE.BufferGeometry;
  stressColorsAttribute: THREE.Float32BufferAttribute;
  dimensions: {
    length: number;
    width: number;
    depth: number;
    thickness: number;
    midX: number;
    minX: number;
  };
}

/**
 * Creates custom stepped ramp texture for Three.js MeshToonMaterial
 * Produces crisp 3-tone or 4-tone anime / cel-shading quantization
 */
export function createToonRampTexture(steps = 4): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 1;
  const ctx = canvas.getContext("2d")!;

  const imgData = ctx.createImageData(256, 1);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let val = 0.25;
    if (steps === 3) {
      if (t > 0.66) val = 1.0;
      else if (t > 0.33) val = 0.65;
      else val = 0.3;
    } else {
      if (t > 0.75) val = 1.0;
      else if (t > 0.5) val = 0.75;
      else if (t > 0.25) val = 0.45;
      else val = 0.22;
    }
    const c = Math.round(val * 255);
    const idx = i * 4;
    imgData.data[idx] = c;
    imgData.data[idx + 1] = c;
    imgData.data[idx + 2] = c;
    imgData.data[idx + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.NearestFilter;
  texture.magFilter = THREE.NearestFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  return texture;
}

/**
 * Procedural Woodgrain Texture Generator with Toon Rings
 */
export function createToonWoodTexture(species: WoodFinish = "wood_walnut"): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d")!;

  // Base tones depending on wood species
  let baseColor = "#3E2723";
  let ringColor1 = "#2C1B18";
  let ringColor2 = "#4E342E";
  let highlightColor = "#5D4037";

  switch (species) {
    case "wood_maple":
      baseColor = "#E0C9A6";
      ringColor1 = "#CDB28A";
      ringColor2 = "#D8BE96";
      highlightColor = "#F5E6D3";
      break;
    case "wood_cherry":
      baseColor = "#8D4B32";
      ringColor1 = "#703522";
      ringColor2 = "#9E553B";
      highlightColor = "#B2664B";
      break;
    case "wood_olive":
      baseColor = "#8C7A4B";
      ringColor1 = "#5E5230";
      ringColor2 = "#A4925F";
      highlightColor = "#BDAC78";
      break;
    case "wood_ash":
      baseColor = "#D5C8B4";
      ringColor1 = "#BAAB94";
      ringColor2 = "#E2D8C7";
      highlightColor = "#EDE5D8";
      break;
    case "wood_oak":
      baseColor = "#9C8061";
      ringColor1 = "#7A6348";
      ringColor2 = "#AA8E6E";
      highlightColor = "#C4A887";
      break;
    case "technical":
      baseColor = "#0F2847";
      ringColor1 = "#0B1D33";
      ringColor2 = "#1A3E6D";
      highlightColor = "#265B9E";
      break;
    case "wood_walnut":
    default:
      baseColor = "#4A3326";
      ringColor1 = "#342217";
      ringColor2 = "#5E4232";
      highlightColor = "#6E4F3D";
      break;
  }

  // Draw background
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 512, 512);

  // Stepped toon grain bands
  ctx.lineWidth = 3;
  for (let y = -100; y < 600; y += 14) {
    const waveFreq = 0.02;
    const waveAmp = 12;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 16) {
      const ny = y + Math.sin(x * waveFreq) * waveAmp + Math.cos(x * 0.008) * 8;
      if (x === 0) ctx.moveTo(x, ny);
      else ctx.lineTo(x, ny);
    }
    ctx.strokeStyle = (y / 14) % 2 === 0 ? ringColor1 : ringColor2;
    ctx.stroke();
  }

  // Toon specular highlight streak along the centerline
  const gradient = ctx.createLinearGradient(0, 220, 0, 290);
  gradient.addColorStop(0, "rgba(255,255,255,0)");
  gradient.addColorStop(0.5, highlightColor);
  gradient.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 220, 512, 70);

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 2);
  return texture;
}

export interface BoundaryProfileAtX {
  x: number;
  yTop: number;
  yBottom: number;
  yCenter: number;
  halfW: number;
}

/**
 * Samples topGeometry to compute the upper and lower lateral boundaries (yTop, yBottom)
 * at any longitudinal station x along the spoon.
 */
function createTopGeometrySampler(
  topGeometry: GeometryPath | undefined,
  params: DesignParameters
): {
  minX: number;
  maxX: number;
  sampleAtX: (x: number) => BoundaryProfileAtX;
} {
  const pts = topGeometry?.points;
  if (!pts || pts.length < 3) {
    const totalL = params.overallLength || 220;
    const bowlL = Math.min(params.bowlLength || 65, totalL * 0.65);
    const bowlW = params.bowlWidth || params.maximumWidth || 46;
    const handleW = params.handleWidth || 18;
    const neckW = params.neckWidth || 14;
    const taper = params.taper ?? 30;
    const buttW = handleW * (1 - (taper / 100) * 0.35);

    return {
      minX: 0,
      maxX: totalL,
      sampleAtX: (x: number): BoundaryProfileAtX => {
        let halfW = handleW / 2;
        if (x <= bowlL) {
          const bx = Math.max(0, Math.min(1, x / Math.max(1, bowlL)));
          halfW = Math.max(neckW / 2, Math.sin(Math.PI * Math.pow(bx, 0.75)) * (bowlW / 2));
        } else if (x <= bowlL + 25) {
          const t = (x - bowlL) / 25;
          halfW = (bowlW * 0.45 / 2) * (1 - t) + (neckW / 2) * t;
        } else {
          const hx = (x - bowlL - 25) / Math.max(1, totalL - bowlL - 25);
          halfW = (neckW / 2) * (1 - hx) + (buttW / 2) * hx;
        }
        return {
          x,
          yTop: halfW,
          yBottom: -halfW,
          yCenter: 0,
          halfW: Math.max(1.25, halfW),
        };
      },
    };
  }

  // Densely sample the topGeometry Bézier path into a smooth 2D closed polygon
  const samples = sampleGeometryPath(topGeometry, 32);
  let minX = Infinity;
  let maxX = -Infinity;
  for (let k = 0; k < samples.length; k++) {
    const p = samples[k];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
  }

  if (!isFinite(minX) || !isFinite(maxX) || maxX - minX < 5) {
    minX = 0;
    maxX = params.overallLength || 220;
  }

  const segments: { p0: { x: number; y: number }; p1: { x: number; y: number } }[] = [];
  for (let i = 0; i < samples.length; i++) {
    const p0 = samples[i];
    const p1 = samples[(i + 1) % samples.length];
    segments.push({ p0, p1 });
  }

  const sampleAtX = (x: number): BoundaryProfileAtX => {
    const clampedX = Math.max(minX, Math.min(maxX, x));
    const intersections: number[] = [];

    for (let s = 0; s < segments.length; s++) {
      const { p0, p1 } = segments[s];
      const segMinX = Math.min(p0.x, p1.x);
      const segMaxX = Math.max(p0.x, p1.x);

      if (clampedX >= segMinX - 0.001 && clampedX <= segMaxX + 0.001) {
        const dx = p1.x - p0.x;
        if (Math.abs(dx) > 1e-5) {
          const t = (clampedX - p0.x) / dx;
          if (t >= -0.001 && t <= 1.001) {
            const y = p0.y + t * (p1.y - p0.y);
            intersections.push(y);
          }
        } else {
          intersections.push(p0.y);
          intersections.push(p1.y);
        }
      }
    }

    let yTop: number;
    let yBottom: number;

    if (intersections.length >= 2) {
      yTop = Math.max(...intersections);
      yBottom = Math.min(...intersections);
    } else if (intersections.length === 1) {
      yTop = intersections[0] + 0.5;
      yBottom = intersections[0] - 0.5;
    } else {
      let closestDist = Infinity;
      let closestY = 0;
      for (let k = 0; k < samples.length; k++) {
        const p = samples[k];
        const d = Math.abs(p.x - clampedX);
        if (d < closestDist) {
          closestDist = d;
          closestY = p.y;
        }
      }
      yTop = closestY + 0.5;
      yBottom = closestY - 0.5;
    }

    // Protect against self-touching or inverted edges
    if (yTop < yBottom) {
      const temp = yTop;
      yTop = yBottom;
      yBottom = temp;
    }

    const yCenter = (yTop + yBottom) / 2;
    const halfW = Math.max(1.25, (yTop - yBottom) / 2);

    return {
      x: clampedX,
      yTop,
      yBottom,
      yCenter,
      halfW,
    };
  };

  return { minX, maxX, sampleAtX };
}

/**
 * Builds 3D volumetric spoon mesh derived directly from the Top View surface geometry,
 * worked as a continuous solid offset of the surface.
 */
export function buildParametricSpoon3D(
  params: DesignParameters,
  topGeometry?: GeometryPath,
  frontGeometry?: GeometryPath,
  generateOutline = false
): Spoon3DGeometries {
  const {
    overallLength = 220,
    maximumWidth = 48,
    bowlLength = 65,
    bowlWidth = 46,
    bowlDepth = 14,
    handleLength = 155,
    handleWidth = 18,
    handleThickness = 12,
    neckWidth = 14,
    wallThickness = 3.2,
    curvature = 50,
    taper = 30,
    hasHangingHole = false,
    hangingHoleDiameter = 8,
    hangingHoleOffset = 18,
  } = params;

  // Welded, pole-free all-quad control cage refined by Catmull-Clark subdivision (always >= 1 pass)
  const baseX = 32;
  const baseR = 16;
  const subdivLevels = 1;

  const positions: number[] = [];
  const uvs: number[] = [];
  const stressColors: number[] = [];

  // Top view outline boundary sampler
  const { minX, maxX, sampleAtX } = createTopGeometrySampler(topGeometry, params);
  const totalLength = Math.max(10, maxX - minX);
  const midX = (minX + maxX) / 2;

  const effectiveBowlLength = Math.min(bowlLength, totalLength * 0.65);
  const neckTransitionLength = Math.min(30, totalLength * 0.18);

  // Evaluate longitudinal profiles across slices
  interface SurfaceSlice {
    x: number;
    halfW: number;
    yCenter: number;
    yTop: number;
    yBottom: number;
    spineElevation: number;
    cavityDepth: number;
    thickness: number;
    isBowl: boolean;
    stressFactor: number;
  }

  const slices: SurfaceSlice[] = [];

  for (let i = 0; i <= baseX; i++) {
    const u = i / baseX;
    const x = minX + u * totalLength;
    const boundary = sampleAtX(x);

    const distFromTip = x - minX;
    const isBowl = distFromTip <= effectiveBowlLength;
    const isNeck = !isBowl && distFromTip <= effectiveBowlLength + neckTransitionLength;

    let spineElevation = 0;
    let cavityDepth = 0;
    let thickness = handleThickness;
    let stress = 0.15;

    if (isBowl) {
      const bx = Math.max(0, Math.min(1, distFromTip / Math.max(1, effectiveBowlLength)));
      const depthFactor = Math.sin(Math.PI * Math.pow(bx, 0.7));
      cavityDepth = bowlDepth * Math.max(0, depthFactor);
      thickness = Math.max(2.4, wallThickness);
      spineElevation = (1 - bx) * 2.5;
      stress = 0.2 + (1 - bx) * 0.15;
    } else if (isNeck) {
      const t = (distFromTip - effectiveBowlLength) / Math.max(1, neckTransitionLength);
      thickness = wallThickness * (1 - t) + handleThickness * t;
      const neckRise = Math.max(4, bowlDepth * 0.3);
      spineElevation = 2.5 * (1 - t) + neckRise * t;
      cavityDepth = 0;
      stress = 0.85 + (1 - Math.abs(t - 0.5) * 2) * 0.15;
    } else {
      const handleStart = minX + effectiveBowlLength + neckTransitionLength;
      const hx = Math.max(0, Math.min(1, (x - handleStart) / Math.max(1, maxX - handleStart)));
      const neckRise = Math.max(4, bowlDepth * 0.3);
      const archHeight = (curvature / 100) * 8;
      spineElevation = neckRise + Math.sin(Math.PI * hx) * archHeight;
      thickness = handleThickness * (1 - hx * 0.2);
      cavityDepth = 0;
      stress = 0.35 * (1 - hx * 0.6);
    }

    slices.push({
      x,
      halfW: boundary.halfW,
      yCenter: boundary.yCenter,
      yTop: boundary.yTop,
      yBottom: boundary.yBottom,
      spineElevation,
      cavityDepth,
      thickness,
      isBowl,
      stressFactor: Math.min(1, Math.max(0, stress)),
    });
  }

  const spoonConcavity = params.spoonConcavity;
  const hasCutter = Boolean(
    spoonConcavity && spoonConcavity.enabled && spoonConcavity.applyBooleanDifference
  );

  // Generate welded rings with half-step radial offset so vertices never pinch at theta = 0 / PI
  for (let i = 0; i <= baseX; i++) {
    const slice = slices[i];
    const u = i / baseX;

    // FEA stress colors: blue (safe) -> cyan -> green -> yellow -> red (critical)
    const s = slice.stressFactor;
    let r = 0;
    let g = 0;
    let b = 1;
    if (s < 0.33) {
      r = 0;
      g = s * 3;
      b = 1 - s * 2;
    } else if (s < 0.66) {
      const t = (s - 0.33) * 3;
      r = t;
      g = 1;
      b = 0;
    } else {
      const t = (s - 0.66) * 3;
      r = 1;
      g = 1 - t;
      b = 0;
    }

    for (let j = 0; j < baseR; j++) {
      const theta = ((j + 0.5) / baseR) * Math.PI * 2;
      const cosA = Math.cos(theta);
      const sinA = Math.sin(theta);

      const lateralCoord = slice.yCenter + cosA * slice.halfW;
      const sAbs = Math.sqrt(sinA * sinA + 0.008);
      const smoothSign = sinA / Math.hypot(sinA, 0.22);
      const upperMix = 0.5 + 0.5 * (sinA / Math.hypot(sinA, 0.14));

      let vertElevation = slice.spineElevation;

      if (slice.isBowl && (slice.cavityDepth > 0 || hasCutter)) {
        let isCarvedByCutter = false;
        let cutterCavityZ = 0;
        let cutterShellZ = 0;

        if (hasCutter && spoonConcavity) {
          const distTip = slice.x - minX;
          const cutterEval = evaluateCutterAt(spoonConcavity, distTip, lateralCoord);
          if (cutterEval.inside) {
            isCarvedByCutter = true;
            cutterCavityZ = cutterEval.zCavity;
            cutterShellZ = cutterEval.zOuterShell;
          }
        }

        let upperElev = slice.spineElevation - slice.cavityDepth * Math.pow(sAbs, 1.35);
        let lowerElev =
          slice.spineElevation -
          slice.cavityDepth * Math.pow(sAbs, 1.25) -
          slice.thickness * Math.pow(sAbs, 0.72);

        if (isCarvedByCutter) {
          const blend = Math.pow(sAbs, 1.1);
          upperElev = Math.min(upperElev, slice.spineElevation + cutterCavityZ * blend);
          lowerElev = Math.min(lowerElev, slice.spineElevation + cutterShellZ * blend);
        }

        const lipRound = slice.thickness * 0.22 * (1 - Math.abs(sinA)) * smoothSign;
        vertElevation = lowerElev * (1 - upperMix) + upperElev * upperMix + lipRound;
      } else {
        // Smooth crowned handle cross-section with rounded lateral edges
        vertElevation = slice.spineElevation + smoothSign * (slice.thickness * 0.5) * Math.pow(sAbs, 0.88);
      }

      let px = slice.x;
      let py = vertElevation;
      let pz = -lateralCoord;

      if (
        !params.hangingHole?.enabled &&
        hasHangingHole &&
        slice.x >= maxX - hangingHoleOffset - hangingHoleDiameter &&
        slice.x <= maxX - hangingHoleOffset + hangingHoleDiameter
      ) {
        const dx = slice.x - (maxX - hangingHoleOffset);
        const distFromHole = Math.sqrt(dx * dx + lateralCoord * lateralCoord);
        if (distFromHole < hangingHoleDiameter * 0.5) {
          const pushAngle = Math.atan2(lateralCoord, dx);
          pz = -Math.sin(pushAngle) * (hangingHoleDiameter * 0.55);
        }
      }

      positions.push(px - midX, py, pz);
      uvs.push(u, Math.acos(Math.max(-1, Math.min(1, cosA))) / Math.PI);
      stressColors.push(r, g, b);
    }
  }

  const endCapBulgeMm = Math.min(
    1.6,
    Math.max(0.35, Math.min(slices[0].halfW, slices[baseX].halfW) * 0.22)
  );
  let qMesh = buildPoleFreeClosedQuadMesh({
    ringsX: baseX,
    radialQuads: baseR,
    positions,
    uvs,
    colors: stressColors,
    endCapBulgeMm,
  });

  for (let lvl = 0; lvl < subdivLevels; lvl++) {
    qMesh = subdivideCatmullClark(qMesh);
  }

  const built = quadMeshToBufferGeometry(qMesh, subdivLevels);
  const mainMeshGeometry = built.geometry;
  const stressColorsAttribute = mainMeshGeometry.getAttribute("color") as THREE.Float32BufferAttribute;

  // Lightweight outline and wireframe buffers derived from the subdivided mesh
  let outlineGeometry: THREE.BufferGeometry;
  if (generateOutline) {
    const outlinePositions: number[] = [];
    const outlineThickness = 1.2;

    const posAttr = mainMeshGeometry.getAttribute("position");
    const normAttr = mainMeshGeometry.getAttribute("normal");
    const idxAttr = mainMeshGeometry.getIndex()!;

    for (let i = 0; i < posAttr.count; i++) {
      outlinePositions.push(
        posAttr.getX(i) + normAttr.getX(i) * outlineThickness,
        posAttr.getY(i) + normAttr.getY(i) * outlineThickness,
        posAttr.getZ(i) + normAttr.getZ(i) * outlineThickness
      );
    }

    const outlineIndices = new Uint32Array(idxAttr.count);
    for (let i = 0; i < idxAttr.count; i += 3) {
      outlineIndices[i] = idxAttr.getX(i);
      outlineIndices[i + 1] = idxAttr.getX(i + 2);
      outlineIndices[i + 2] = idxAttr.getX(i + 1);
    }

    outlineGeometry = new THREE.BufferGeometry();
    outlineGeometry.setAttribute("position", new THREE.Float32BufferAttribute(outlinePositions, 3));
    outlineGeometry.setIndex(new THREE.BufferAttribute(outlineIndices, 1));
  } else {
    outlineGeometry = new THREE.BufferGeometry();
  }

  const wireframeGeometry = new THREE.BufferGeometry();

  return {
    mainMeshGeometry,
    outlineGeometry,
    wireframeGeometry,
    stressColorsAttribute,
    dimensions: {
      length: totalLength,
      width: maximumWidth,
      depth: bowlDepth,
      thickness: handleThickness,
      midX,
      minX,
    },
  };
}
