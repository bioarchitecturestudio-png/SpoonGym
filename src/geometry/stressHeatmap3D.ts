import * as THREE from "three";
import {
  evaluateStressRampRGB,
  StressSimulationConfig,
  StressSimulationResult,
} from "../analysis/stressField3D";

/**
 * Updates vertex colors, optional exaggerated bending deflection displacement,
 * and a scalar `aStressNorm` attribute (for iso-stress contour lines) directly
 * on the spoon BufferGeometry.
 */
export function applyStressHeatmapToGeometry(
  geometry: THREE.BufferGeometry,
  sim: StressSimulationResult,
  config: StressSimulationConfig,
  minX: number,
  fullLength: number
): THREE.BufferGeometry {
  const geo = geometry.clone();
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  const count = pos.count;

  const colors = new Float32Array(count * 3);
  const stressNorms = new Float32Array(count);

  // Track min/max Y per station bucket so we accurately locate the local neutral axis
  const buckets = 48;
  const minYs = new Float32Array(buckets + 1).fill(Infinity);
  const maxYs = new Float32Array(buckets + 1).fill(-Infinity);
  for (let i = 0; i < count; i++) {
    const u = Math.max(0, Math.min(1, uv ? uv.getX(i) : 0.5));
    const b = Math.round(u * buckets);
    const y = pos.getY(i);
    if (y < minYs[b]) minYs[b] = y;
    if (y > maxYs[b]) maxYs[b] = y;
  }

  const invVM = 1 / Math.max(1, Math.max(sim.allowableMpa * 1.15, sim.peakVonMisesMpa));
  const invSigned = 1 / Math.max(1, Math.max(sim.allowableMpa * 1.1, sim.peakSignedMpa));
  const safeTarget = Math.max(1.2, config.targetSafetyFactor);
  const deflScale = Math.max(0, Math.min(25, config.deflectionScale || 0));

  for (let i = 0; i < count; i++) {
    const u = Math.max(0, Math.min(1, uv ? uv.getX(i) : (pos.getX(i) + fullLength * 0.5) / fullLength));
    const st = sim.sampleAtU(u);
    const b = Math.round(u * buckets);
    const yMin = isFinite(minYs[b]) ? minYs[b] : -5;
    const yMax = isFinite(maxYs[b]) ? maxYs[b] : 5;
    const yMid = (yMin + yMax) * 0.5;
    const halfH = Math.max(1.2, (yMax - yMin) * 0.5);

    const origY = pos.getY(i);
    // Normalized signed distance from neutral axis: +1 at top skin (tension), -1 at bottom (compression)
    const fiberRel = Math.max(-1, Math.min(1, (origY - yMid) / halfH));
    const absFiber = Math.abs(fiberRel);

    let normVal = 0;
    if (config.metric === "signed_bending") {
      const signedMpa = st.bendingStressMpa * fiberRel;
      normVal = Math.max(0, Math.min(1, 0.5 + (signedMpa * invSigned) * 0.5));
    } else if (config.metric === "safety_factor") {
      // Invert safety factor: critical low SF maps to 1.0 (crimson), comfortable high SF to 0.0 (cool)
      const localEq = Math.sqrt(
        Math.pow(st.bendingStressMpa * absFiber, 2) +
          3 * Math.pow(st.shearStressMpa * (1 - absFiber * absFiber * 0.65), 2)
      );
      const localSF = sim.base.morMpa / Math.max(0.2, localEq);
      normVal = Math.max(0, Math.min(1, 1 - (localSF - 0.8) / (safeTarget * 1.9)));
    } else {
      // Von Mises fiber stress combining bending skin peak + parabolic shear web peak
      const sigmaB = st.bendingStressMpa * (0.2 + 0.8 * absFiber);
      const tau = st.shearStressMpa * (1 - 0.65 * fiberRel * fiberRel);
      const vm = Math.sqrt(sigmaB * sigmaB + 3 * tau * tau);
      normVal = Math.max(0, Math.min(1, vm * invVM));
    }

    stressNorms[i] = normVal;
    const [r, g, bl] = evaluateStressRampRGB(normVal, config.ramp);
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = bl;

    // Optional live bending deflection preview
    if (deflScale > 0.01) {
      pos.setY(i, origY + st.deflectionMm * deflScale);
    }
  }

  pos.needsUpdate = true;
  if (deflScale > 0.01) {
    geo.computeVertexNormals();
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  geo.setAttribute("aStressNorm", new THREE.BufferAttribute(stressNorms, 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();

  return geo;
}

/**
 * Crisp FEA Stress Heatmap ShaderMaterial with studio softbox highlights,
 * subtle iso-stress contour bands, and optional hyper-white translucent glass mode.
 */
export function createStressHeatmapMaterial(
  translucent: boolean,
  isLightStage: boolean
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uLightDirA: { value: new THREE.Vector3(0.55, 0.78, 0.45).normalize() },
      uLightDirB: { value: new THREE.Vector3(-0.62, 0.3, -0.58).normalize() },
      uTranslucent: { value: translucent ? 1.0 : 0.0 },
      uIsLight: { value: isLightStage ? 1.0 : 0.0 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 color;
      attribute float aStressNorm;
      varying vec3 vColor;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vStress;

      void main() {
        vColor = color;
        vStress = aStressNorm;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uLightDirA;
      uniform vec3 uLightDirB;
      uniform float uTranslucent;
      uniform float uIsLight;

      varying vec3 vColor;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying float vStress;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.4);

        float diffA = clamp(dot(N, uLightDirA) * 0.52 + 0.48, 0.0, 1.0);
        float diffB = clamp(dot(N, uLightDirB) * 0.5 + 0.5, 0.0, 1.0);

        vec3 H1 = normalize(uLightDirA + V);
        float spec = pow(max(dot(N, H1), 0.0), 34.0) * 0.48;

        // Precision iso-stress contour bands (10 crisp scientific isolines)
        float band = abs(fract(vStress * 10.0) - 0.5);
        float isoLine = 1.0 - smoothstep(0.0, 0.038, band);
        vec3 isoInk = uIsLight > 0.5 ? vec3(0.08, 0.12, 0.2) : vec3(1.0);

        vec3 baseCol = vColor * (0.62 + 0.38 * diffA + 0.12 * diffB) + vec3(spec);
        baseCol = mix(baseCol, isoInk, isoLine * 0.28);

        if (uTranslucent > 0.5) {
          vec3 rimTint = uIsLight > 0.5 ? vec3(0.95, 0.98, 1.0) : vec3(0.9, 0.96, 1.0);
          baseCol = mix(baseCol, rimTint, fresnel * 0.45);
          float alpha = clamp(0.42 + fresnel * 0.48 + isoLine * 0.16, 0.36, 0.94);
          gl_FragColor = vec4(baseCol, alpha);
        } else {
          float rimLift = uIsLight > 0.5 ? 0.08 : 0.18;
          baseCol += vColor * fresnel * rimLift;
          gl_FragColor = vec4(baseCol, 1.0);
        }
      }
    `,
    transparent: translucent,
    depthWrite: !translucent,
    side: THREE.FrontSide,
    toneMapped: false,
  });
}

/**
 * Builds the 3D structural overlay group showing:
 * - Active Section Cut Analytics Plane + glowing perimeter cross-section loop
 * - Load Force Vector Arrow pointing onto the bowl load point
 * - Fulcrum & Palm Support Triangle markers
 * - Neutral Axis centerline tracing the deflected beam spine
 */
export function createStressOverlays3DGroup(
  sim: StressSimulationResult,
  config: StressSimulationConfig,
  heatedGeo: THREE.BufferGeometry,
  minX: number,
  midX: number,
  fullLength: number,
  isLightStage: boolean
): THREE.Group {
  const group = new THREE.Group();
  group.name = "stress_overlays";
  const deflScale = Math.max(0, Math.min(25, config.deflectionScale || 0));

  // Extract vertex bounding data near active section cut X
  const sectionX = minX + config.sectionT * fullLength - midX;
  const pos = heatedGeo.getAttribute("position") as THREE.BufferAttribute;
  let sMinY = Infinity;
  let sMaxY = -Infinity;
  let sMinZ = Infinity;
  let sMaxZ = -Infinity;
  const sliceRingPts: THREE.Vector3[] = [];
  const sliceTol = Math.max(1.8, fullLength / 60);

  for (let i = 0; i < pos.count; i++) {
    const px = pos.getX(i);
    if (Math.abs(px - sectionX) <= sliceTol) {
      const py = pos.getY(i);
      const pz = pos.getZ(i);
      if (py < sMinY) sMinY = py;
      if (py > sMaxY) sMaxY = py;
      if (pz < sMinZ) sMinZ = pz;
      if (pz > sMaxZ) sMaxZ = pz;
      sliceRingPts.push(new THREE.Vector3(sectionX, py, pz));
    }
  }

  if (!isFinite(sMinY)) {
    sMinY = -8;
    sMaxY = 8;
    sMinZ = -20;
    sMaxZ = 20;
  }

  const sMidY = (sMinY + sMaxY) * 0.5;
  const sMidZ = (sMinZ + sMaxZ) * 0.5;
  const planeW = Math.max(38, sMaxZ - sMinZ + 24);
  const planeH = Math.max(28, sMaxY - sMinY + 24);

  // 1. Live Section Analytics Cutting Plane (always visible in stress mode!)
  const planeGeo = new THREE.PlaneGeometry(planeW, planeH);
  planeGeo.rotateY(Math.PI / 2);
  const planeColor = isLightStage ? 0x0f172a : 0xf8fafc;
  const planeMat = new THREE.MeshBasicMaterial({
    color: isLightStage ? 0x0284c7 : 0x38bdf8,
    transparent: true,
    opacity: isLightStage ? 0.1 : 0.12,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const planeMesh = new THREE.Mesh(planeGeo, planeMat);
  planeMesh.position.set(sectionX, sMidY, sMidZ);
  planeMesh.renderOrder = 8;
  group.add(planeMesh);

  const edgeGeo = new THREE.EdgesGeometry(planeGeo);
  const edgeMat = new THREE.LineBasicMaterial({
    color: planeColor,
    transparent: true,
    opacity: 0.78,
  });
  const edgeMesh = new THREE.LineSegments(edgeGeo, edgeMat);
  edgeMesh.position.copy(planeMesh.position);
  edgeMesh.renderOrder = 9;
  group.add(edgeMesh);

  // Highlighted Cross-Section Loop on the spoon surface sorted by polar angle around (sMidZ, sMidY)
  if (sliceRingPts.length >= 6) {
    sliceRingPts.sort(
      (a, b) =>
        Math.atan2(a.y - sMidY, a.z - sMidZ) - Math.atan2(b.y - sMidY, b.z - sMidZ)
    );
    sliceRingPts.push(sliceRingPts[0].clone());
    const ringGeo = new THREE.BufferGeometry().setFromPoints(sliceRingPts);
    const ringMat = new THREE.LineBasicMaterial({
      color: isLightStage ? 0x0f172a : 0xffffff,
      transparent: true,
      opacity: 0.95,
    });
    const ringLine = new THREE.Line(ringGeo, ringMat);
    ringLine.renderOrder = 10;
    group.add(ringLine);
  }

  // 2. Neutral Axis, Load Force Vector & Fulcrum Support Markers
  if (config.showVectors) {
    // Neutral axis deflected spine
    const naPts: THREE.Vector3[] = sim.stations.map((st) => {
      const worldX = st.x - midX;
      const worldY = st.deflectionMm * deflScale - st.thicknessMm * 0.15;
      return new THREE.Vector3(worldX, worldY, 0);
    });
    const naGeo = new THREE.BufferGeometry().setFromPoints(naPts);
    const naMat = new THREE.LineDashedMaterial({
      color: isLightStage ? 0x0f172a : 0xffffff,
      dashSize: 4,
      gapSize: 3,
      transparent: true,
      opacity: 0.65,
    });
    const naLine = new THREE.Line(naGeo, naMat);
    naLine.computeLineDistances();
    naLine.renderOrder = 9;
    group.add(naLine);

    // Load Arrow downward at loadPositionMm
    const loadWorldX = sim.base.loadPositionMm - midX;
    const loadSt = sim.sampleAtU(sim.base.loadPositionMm / fullLength);
    const arrowLen = Math.max(20, Math.min(48, 16 + config.loadN * 0.45));
    const tipY = loadSt.deflectionMm * deflScale + 4;
    const arrowColor = 0xef4444;
    const dir = new THREE.Vector3(0, -1, 0);
    const origin = new THREE.Vector3(loadWorldX, tipY + arrowLen, 0);
    const loadArrow = new THREE.ArrowHelper(dir, origin, arrowLen, arrowColor, 7, 4.5);
    loadArrow.renderOrder = 10;
    group.add(loadArrow);

    // Fulcrum & Palm Support Pyramid Markers beneath handle
    const fulcrumX = sim.base.fulcrumPositionMm - midX;
    const fulcrumSt = sim.sampleAtU(sim.base.fulcrumPositionMm / fullLength);
    const supportGeo = new THREE.ConeGeometry(4.5, 9, 3);
    const supportMat = new THREE.MeshStandardMaterial({
      color: isLightStage ? 0x0284c7 : 0x38bdf8,
      emissive: isLightStage ? 0x0284c7 : 0x38bdf8,
      emissiveIntensity: 0.25,
      roughness: 0.3,
      metalness: 0.4,
    });
    const fulcrumCone = new THREE.Mesh(supportGeo, supportMat);
    fulcrumCone.position.set(
      fulcrumX,
      fulcrumSt.deflectionMm * deflScale - fulcrumSt.thicknessMm * 0.72 - 5,
      0
    );
    fulcrumCone.renderOrder = 9;
    group.add(fulcrumCone);

    const palmU = Math.min(0.94, sim.base.fulcrumPositionMm / fullLength + 0.28);
    const palmSt = sim.sampleAtU(palmU);
    const palmCone = new THREE.Mesh(supportGeo, supportMat);
    palmCone.scale.setScalar(0.82);
    palmCone.position.set(
      palmU * fullLength - midX,
      palmSt.deflectionMm * deflScale - palmSt.thicknessMm * 0.72 - 4,
      0
    );
    palmCone.renderOrder = 9;
    group.add(palmCone);
  }

  return group;
}
