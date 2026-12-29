import * as THREE from "three";
import { DesignParameters, GeometryPath, WoodFinish, HolePerforationItem, HandleCustomization } from "../types/design";
import { sampleGeometryPath } from "./bezier";
import { evaluateCutterAt } from "./spoonConcavity";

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
          halfW: Math.max(0.4, halfW),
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
    const halfW = Math.max(0.4, (yTop - yBottom) / 2);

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

  // Optimized grid resolution: 64 longitudinal stations x 28 radial points
  const segmentsX = 64;
  const segmentsRadial = 28;

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const stressColors: number[] = [];
  const indices: number[] = [];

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

  for (let i = 0; i <= segmentsX; i++) {
    const u = i / segmentsX;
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
      // Dish depth reaches peak near center-rear of bowl cavity
      const depthFactor = Math.sin(Math.PI * Math.pow(bx, 0.7));
      cavityDepth = bowlDepth * Math.max(0, depthFactor);
      thickness = Math.max(2.4, wallThickness);
      // Subtle rim lift at the spoon tip
      spineElevation = (1 - bx) * 2.5;
      stress = 0.2 + (1 - bx) * 0.15;
    } else if (isNeck) {
      const t = (distFromTip - effectiveBowlLength) / Math.max(1, neckTransitionLength);
      thickness = wallThickness * (1 - t) + handleThickness * t;
      const neckRise = Math.max(4, bowlDepth * 0.3);
      spineElevation = 2.5 * (1 - t) + neckRise * t;
      cavityDepth = 0;
      // Peak bending stress at neck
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

  // Generate solid 3D manifold geometry by offsetting the top-view defined surface
  // Three.js Coordinate Alignment:
  // - X: Longitudinal length (Tip at left -X, Handle at right +X)
  // - Y: Vertical elevation (Height / Dish cavity depth / Crown)
  // - Z: Lateral width (Upper flank at -Z, Lower flank at +Z, matching 2D top view orientation)
  for (let i = 0; i <= segmentsX; i++) {
    const slice = slices[i];
    const u = i / segmentsX;

    for (let j = 0; j <= segmentsRadial; j++) {
      const v = j / segmentsRadial;
      const theta = v * Math.PI * 2;
      const cosA = Math.cos(theta); // in [-1, 1]
      const sinA = Math.sin(theta);

      // Width across the top-view boundary:
      // When theta = 0: cosA = 1 => Lateral pos = yTop (Top flank)
      // When theta = PI: cosA = -1 => Lateral pos = yBottom (Bottom flank)
      const lateralCoord = slice.yCenter + cosA * slice.halfW;

      let vertElevation = slice.spineElevation;

      // Closed continuous solid offset of the 2D top-view mid-surface:
      // Ensures the boundary (theta = 0 and theta = PI and theta = 2*PI) matches the top view outline
      const spoonConcavity = params.spoonConcavity;
      const hasCutter = Boolean(
        spoonConcavity && spoonConcavity.enabled && spoonConcavity.applyBooleanDifference
      );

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

        if (theta >= 0 && theta <= Math.PI) {
          // Upper surface: scooped inner dish cavity (reaches deepest at center theta = PI/2)
          const lateralDish = Math.sin(theta);
          const innerSag = -slice.cavityDepth * Math.pow(lateralDish, 1.35);
          let defaultUpper = slice.spineElevation + innerSag;

          if (isCarvedByCutter) {
            const blend = Math.pow(lateralDish, 1.1);
            const carvedZ = slice.spineElevation + cutterCavityZ * blend;
            vertElevation = Math.min(defaultUpper, carvedZ);
          } else {
            vertElevation = defaultUpper;
          }
        } else {
          // Lower surface: solid offset underneath the bowl
          // sinL smoothly goes from 0 at PI -> 1 at 3*PI/2 -> 0 at 2*PI
          const sinL = Math.max(0, -Math.sin(theta));
          const outerHull = -slice.cavityDepth * Math.pow(sinL, 1.25) - slice.thickness * Math.pow(sinL, 0.72);
          let defaultLower = slice.spineElevation + outerHull;

          if (isCarvedByCutter) {
            const blend = Math.pow(sinL, 1.1);
            const carvedShellZ = slice.spineElevation + cutterShellZ * blend;
            vertElevation = Math.min(defaultLower, carvedShellZ);
          } else {
            vertElevation = defaultLower;
          }
        }
      } else {
        // Handle / Neck region: crowned solid cross-section
        if (theta >= 0 && theta <= Math.PI) {
          // Upper handle crown
          const crownSin = Math.sin(theta);
          vertElevation = slice.spineElevation + (slice.thickness * 0.5) * Math.pow(crownSin, 0.88);
        } else {
          // Lower handle underbelly
          const bellySin = Math.max(0, -Math.sin(theta));
          vertElevation = slice.spineElevation - (slice.thickness * 0.5) * Math.pow(bellySin, 0.88);
        }
      }

      // Check hanging hole cutout at butt end
      let px = slice.x;
      let py = vertElevation;
      let pz = -lateralCoord; // Invert Z so +Y of 2D top view aligns with top of screen in 3D top view

      if (
        !params.hangingHole?.enabled &&
        hasHangingHole &&
        slice.x >= maxX - hangingHoleOffset - hangingHoleDiameter &&
        slice.x <= maxX - hangingHoleOffset + hangingHoleDiameter
      ) {
        const dx = slice.x - (maxX - hangingHoleOffset);
        const distFromHole = Math.sqrt(dx * dx + lateralCoord * lateralCoord);
        if (distFromHole < hangingHoleDiameter * 0.5) {
          // Push vertices radially outward around hole rim
          const pushAngle = Math.atan2(lateralCoord, dx);
          pz = -Math.sin(pushAngle) * (hangingHoleDiameter * 0.55);
        }
      }

      // Center model around (0, 0, 0)
      const centeredX = px - midX;
      const centeredY = py;
      const centeredZ = pz;

      positions.push(centeredX, centeredY, centeredZ);

      // Approximate initial normal (will be refined by computeVertexNormals)
      normals.push(0, sinA, -cosA);

      // UV mapping
      uvs.push(u, v);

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
      stressColors.push(r, g, b);
    }
  }

  // Generate quad face indices
  for (let i = 0; i < segmentsX; i++) {
    for (let j = 0; j < segmentsRadial; j++) {
      const a = i * (segmentsRadial + 1) + j;
      const b = (i + 1) * (segmentsRadial + 1) + j;
      const c = (i + 1) * (segmentsRadial + 1) + (j + 1);
      const d = i * (segmentsRadial + 1) + (j + 1);

      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const mainMeshGeometry = new THREE.BufferGeometry();
  mainMeshGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  mainMeshGeometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  mainMeshGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  mainMeshGeometry.setIndex(indices);
  mainMeshGeometry.computeVertexNormals();

  const stressColorsAttribute = new THREE.Float32BufferAttribute(stressColors, 3);
  mainMeshGeometry.setAttribute("color", stressColorsAttribute);

  // Lightweight outline and wireframe buffers
  let outlineGeometry: THREE.BufferGeometry;
  if (generateOutline) {
    const outlinePositions: number[] = [];
    const outlineIndices: number[] = [];
    const outlineThickness = 1.2;

    const posAttr = mainMeshGeometry.getAttribute("position");
    const normAttr = mainMeshGeometry.getAttribute("normal");

    for (let i = 0; i < posAttr.count; i++) {
      const px = posAttr.getX(i);
      const py = posAttr.getY(i);
      const pz = posAttr.getZ(i);

      const nx = normAttr.getX(i);
      const ny = normAttr.getY(i);
      const nz = normAttr.getZ(i);

      outlinePositions.push(
        px + nx * outlineThickness,
        py + ny * outlineThickness,
        pz + nz * outlineThickness
      );
    }

    for (let i = 0; i < indices.length; i += 3) {
      outlineIndices.push(indices[i], indices[i + 2], indices[i + 1]);
    }

    outlineGeometry = new THREE.BufferGeometry();
    outlineGeometry.setAttribute("position", new THREE.Float32BufferAttribute(outlinePositions, 3));
    outlineGeometry.setIndex(outlineIndices);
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
