import * as THREE from "three";
import {
  StressColorRamp,
  StressSimulationConfig,
  StressSimulationResult,
} from "../analysis/stressField3D";

export interface HankinsonWoodStressUniforms {
  uIntensity: { value: number };
  uGrainAngleRad: { value: number };
  uMorRetention: { value: number };
  uSafeLimitNorm: { value: number };
  uRampMode: { value: number }; // 0=turbo, 1=thermal, 2=signed
  uIsLightStage: { value: number };
  uLightDirA: { value: THREE.Vector3 };
}

/**
 * Builds a translucent per-vertex attribute geometry aligned exactly to the wood PBR spoon mesh,
 * encoding live Euler-Bernoulli bending utilization relative to Hankinson effective MOR(θ).
 */
export function buildHankinsonWoodStressGeometry(
  sourceGeo: THREE.BufferGeometry,
  sim: StressSimulationResult,
  config: StressSimulationConfig,
  fullLength: number
): THREE.BufferGeometry {
  const geo = sourceGeo.clone();
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute | undefined;
  const count = pos.count;

  // Locate neutral axis min/max Y per longitudinal station bucket
  const buckets = 48;
  const minYs = new Float32Array(buckets + 1).fill(Infinity);
  const maxYs = new Float32Array(buckets + 1).fill(-Infinity);
  for (let i = 0; i < count; i++) {
    const u = Math.max(
      0,
      Math.min(1, uv ? uv.getX(i) : (pos.getX(i) + fullLength * 0.5) / Math.max(1, fullLength))
    );
    const b = Math.round(u * buckets);
    const y = pos.getY(i);
    if (y < minYs[b]) minYs[b] = y;
    if (y > maxYs[b]) maxYs[b] = y;
  }

  const effMor = Math.max(4, sim.grainStrength.effMorMpa);
  const safeTarget = Math.max(1.2, config.targetSafetyFactor || 2.5);
  // Utilization normalized so 1.0 corresponds to reaching 100% of Hankinson effective MOR(θ)
  // (with gentle boost at safe-design threshold so moderate culinary loads stay clearly readable)
  const scaleToDisplay = safeTarget * 0.62;
  const invSignedPeak = 1 / Math.max(6, Math.min(effMor, sim.peakSignedMpa * 1.15));

  const utilArr = new Float32Array(count);
  const signedArr = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const u = Math.max(
      0,
      Math.min(1, uv ? uv.getX(i) : (pos.getX(i) + fullLength * 0.5) / Math.max(1, fullLength))
    );
    const st = sim.sampleAtU(u);
    const b = Math.round(u * buckets);
    const yMin = isFinite(minYs[b]) ? minYs[b] : -5;
    const yMax = isFinite(maxYs[b]) ? maxYs[b] : 5;
    const yMid = (yMin + yMax) * 0.5;
    const halfH = Math.max(1.2, (yMax - yMin) * 0.5);

    const origY = pos.getY(i);
    const fiberRel = Math.max(-1, Math.min(1, (origY - yMid) / halfH));
    const absFiber = Math.abs(fiberRel);

    // Combine bending skin tension/compression with parabolic transverse shear stress
    const sigmaB = st.bendingStressMpa * (0.18 + 0.82 * absFiber);
    const tau = st.shearStressMpa * (1 - 0.65 * fiberRel * fiberRel);
    const eqStress = Math.sqrt(sigmaB * sigmaB + 3 * tau * tau);

    // Effective Hankinson utilization (grows directly as grain runout reduces effMorMpa)
    const rawUtil = eqStress / effMor;
    utilArr[i] = Math.max(0, Math.min(1.25, rawUtil * scaleToDisplay));

    // Signed bending ratio (-1 compression bottom, 0 neutral axis, +1 tension top)
    const signedNorm = (st.bendingStressMpa * fiberRel) * invSignedPeak;
    signedArr[i] = Math.max(-1, Math.min(1, signedNorm));
  }

  geo.setAttribute("aHankinsonUtil", new THREE.BufferAttribute(utilArr, 1));
  geo.setAttribute("aStressSigned", new THREE.BufferAttribute(signedArr, 1));
  return geo;
}

function rampModeToInt(ramp: StressColorRamp): number {
  if (ramp === "thermal") return 1;
  if (ramp === "signed") return 2;
  return 0;
}

/**
 * Custom translucent ShaderMaterial that layers Hankinson anisotropic bending stress
 * directly over the PBR wood spoon render without hiding the wood grain texture underneath.
 * - Low stress stays transparent so raw timber grain remains hero.
 * - Elevated bending utilization blooms cleanly along the neck/fulcrum and intensifies
 *   as cross-grain angle θ lowers effective MOR(θ).
 * - Crisp fiber-direction streamlines run at exact grainAngleDeg across stressed regions.
 * - Single sharp contour threshold marks the target Safety Factor design limit.
 */
export function createHankinsonWoodStressMaterial(
  sim: StressSimulationResult,
  config: StressSimulationConfig,
  isLightStage: boolean
): THREE.ShaderMaterial {
  const safeTarget = Math.max(1.2, config.targetSafetyFactor || 2.5);
  // Display value corresponding to exactly 1 / targetSafetyFactor of Hankinson effective MOR
  const safeLimitNorm = Math.min(0.92, (1 / safeTarget) * safeTarget * 0.62);
  const grainAngleRad = THREE.MathUtils.degToRad(config.grainAngleDeg || 0);
  const morRetention = Math.max(0.1, Math.min(1.0, sim.grainStrength.retentionPct / 100));
  const intensity = THREE.MathUtils.clamp(config.woodStressOpacity ?? 0.72, 0.05, 1.0);

  return new THREE.ShaderMaterial({
    uniforms: {
      uIntensity: { value: intensity },
      uGrainAngleRad: { value: grainAngleRad },
      uMorRetention: { value: morRetention },
      uSafeLimitNorm: { value: safeLimitNorm },
      uRampMode: { value: rampModeToInt(config.ramp) },
      uIsLightStage: { value: isLightStage ? 1.0 : 0.0 },
      uLightDirA: { value: new THREE.Vector3(0.55, 0.78, 0.45).normalize() },
    },
    vertexShader: /* glsl */ `
      attribute float aHankinsonUtil;
      attribute float aStressSigned;

      varying float vUtil;
      varying float vSigned;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        vUtil = aHankinsonUtil;
        vSigned = aStressSigned;
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uIntensity;
      uniform float uGrainAngleRad;
      uniform float uMorRetention;
      uniform float uSafeLimitNorm;
      uniform float uRampMode;
      uniform float uIsLightStage;
      uniform vec3 uLightDirA;

      varying float vUtil;
      varying float vSigned;
      varying vec3 vLocalPos;
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      vec3 rampTurbo(float t) {
        vec3 c0 = vec3(0.11, 0.45, 0.78);
        vec3 c1 = vec3(0.05, 0.76, 0.72);
        vec3 c2 = vec3(0.24, 0.80, 0.40);
        vec3 c3 = vec3(0.96, 0.70, 0.09);
        vec3 c4 = vec3(0.92, 0.24, 0.14);
        vec3 c5 = vec3(0.76, 0.05, 0.17);
        if (t < 0.22) return mix(c0, c1, t / 0.22);
        if (t < 0.46) return mix(c1, c2, (t - 0.22) / 0.24);
        if (t < 0.70) return mix(c2, c3, (t - 0.46) / 0.24);
        if (t < 0.88) return mix(c3, c4, (t - 0.70) / 0.18);
        return mix(c4, c5, clamp((t - 0.88) / 0.12, 0.0, 1.0));
      }

      vec3 rampThermal(float t) {
        vec3 c0 = vec3(0.14, 0.66, 0.90);
        vec3 c1 = vec3(0.16, 0.76, 0.50);
        vec3 c2 = vec3(0.98, 0.66, 0.09);
        vec3 c3 = vec3(0.88, 0.12, 0.20);
        if (t < 0.34) return mix(c0, c1, t / 0.34);
        if (t < 0.68) return mix(c1, c2, (t - 0.34) / 0.34);
        return mix(c2, c3, clamp((t - 0.68) / 0.32, 0.0, 1.0));
      }

      vec3 rampSigned(float s) {
        // s in [-1..1]: Compression (indigo/cyan) -> Neutral (pearl) -> Tension (amber/crimson)
        float t = clamp(s * 0.5 + 0.5, 0.0, 1.0);
        vec3 compHi = vec3(0.10, 0.30, 0.88);
        vec3 compLo = vec3(0.08, 0.72, 0.88);
        vec3 mid = vec3(0.96, 0.96, 0.95);
        vec3 tensLo = vec3(0.96, 0.62, 0.09);
        vec3 tensHi = vec3(0.88, 0.12, 0.18);
        if (t < 0.28) return mix(compHi, compLo, t / 0.28);
        if (t < 0.50) return mix(compLo, mid, (t - 0.28) / 0.22);
        if (t < 0.74) return mix(mid, tensLo, (t - 0.50) / 0.24);
        return mix(tensLo, tensHi, clamp((t - 0.74) / 0.26, 0.0, 1.0));
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.2);
        float diff = 0.72 + 0.28 * clamp(dot(N, uLightDirA) * 0.5 + 0.5, 0.0, 1.0);

        float utilNorm = clamp(vUtil, 0.0, 1.0);
        vec3 stressCol;
        if (uRampMode > 1.5) {
          stressCol = rampSigned(vSigned);
        } else if (uRampMode > 0.5) {
          stressCol = rampThermal(utilNorm);
        } else {
          stressCol = rampTurbo(utilNorm);
        }

        // Grain-aligned anisotropic stress streamlines oriented at exact grainAngleDeg
        float c = cos(uGrainAngleRad);
        float s = sin(uGrainAngleRad);
        float fiberAcross = -vLocalPos.x * s + vLocalPos.z * c;
        float fiberFreq = 0.42; // crisp wood-scale spacing in mm
        float fiberCoord = fiberAcross * fiberFreq;
        float fw = max(fwidth(fiberCoord), 0.02);
        float fiberLine = 1.0 - smoothstep(0.0, 0.095 + fw * 0.75, abs(fract(fiberCoord) - 0.5));

        // Emphasize fiber shear lines more strongly when cross-grain runout weakens MOR
        float runoutSeverity = clamp((1.0 - uMorRetention) * 2.2, 0.0, 1.0);
        float fiberStressMask = smoothstep(0.20, 0.62, utilNorm) * (0.28 + 0.72 * runoutSeverity);
        float fiberHighlight = fiberLine * fiberStressMask;

        // Clean single iso-contour line marking the target Safety Factor design threshold
        float limitDist = abs(vUtil - uSafeLimitNorm);
        float limitFw = max(fwidth(vUtil), 0.006);
        float limitLine = 1.0 - smoothstep(limitFw * 0.5, limitFw * 2.1, limitDist);

        // Soft warning cross-hatch only where bending exceeds Hankinson effective MOR (vUtil > 0.90)
        float overStress = smoothstep(0.86, 1.04, vUtil);
        float hatchCoord = (gl_FragCoord.x + gl_FragCoord.y) * 0.14;
        float overHatch = (1.0 - smoothstep(0.0, 0.18, abs(fract(hatchCoord) - 0.5))) * overStress;

        // Keep low-stress wood largely transparent so real PBR timber texture remains hero
        float stressAlpha;
        if (uRampMode > 1.5) {
          float absS = abs(vSigned);
          stressAlpha = smoothstep(0.08, 0.68, absS) * 0.68;
        } else {
          stressAlpha = mix(0.05, 0.78, smoothstep(0.08, 0.88, utilNorm));
        }

        // Compose color: tinted bending field + crisp grain streamlines + safety limit ink line
        vec3 col = stressCol * diff;
        vec3 fiberTint = mix(stressCol * 1.18, vec3(0.99, 0.95, 0.88), 0.35 + runoutSeverity * 0.25);
        col = mix(col, fiberTint, fiberHighlight * 0.65);
        vec3 limitInk = uIsLightStage > 0.5 ? vec3(0.09, 0.07, 0.06) : vec3(0.98, 0.99, 1.0);
        col = mix(col, limitInk, clamp(limitLine * 0.82 + overHatch * 0.65, 0.0, 0.92));

        // Gentle grazing rim warmth in high-stress zones
        col += stressCol * fresnel * utilNorm * 0.22;

        float outAlpha = (stressAlpha + fiberHighlight * 0.30 + limitLine * 0.42 + overHatch * 0.28) * uIntensity;
        if (outAlpha <= 0.01) discard;

        gl_FragColor = vec4(col, clamp(outAlpha, 0.0, 0.90));
      }
    `,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -2,
    side: THREE.FrontSide,
    toneMapped: false,
  });
}

/**
 * Updates live Hankinson wood stress overlay uniforms in place without rebuilding geometry.
 */
export function updateHankinsonWoodStressUniforms(
  mat: THREE.ShaderMaterial | null,
  intensity: number,
  grainAngleDeg: number,
  morRetentionPct: number,
  ramp: StressColorRamp
): void {
  if (!mat) return;
  if (mat.uniforms.uIntensity) {
    mat.uniforms.uIntensity.value = THREE.MathUtils.clamp(intensity, 0.05, 1.0);
  }
  if (mat.uniforms.uGrainAngleRad) {
    mat.uniforms.uGrainAngleRad.value = THREE.MathUtils.degToRad(grainAngleDeg);
  }
  if (mat.uniforms.uMorRetention) {
    mat.uniforms.uMorRetention.value = Math.max(0.1, Math.min(1.0, morRetentionPct / 100));
  }
  if (mat.uniforms.uRampMode) {
    mat.uniforms.uRampMode.value = rampModeToInt(ramp);
  }
}

/**
 * Builds the ready-to-mount overlay Mesh directly hugging the wood PBR spoon geometry.
 */
export function createHankinsonWoodStressOverlayMesh(
  sourceGeo: THREE.BufferGeometry,
  sim: StressSimulationResult,
  config: StressSimulationConfig,
  fullLength: number,
  isLightStage: boolean
): { mesh: THREE.Mesh; material: THREE.ShaderMaterial } {
  const geo = buildHankinsonWoodStressGeometry(sourceGeo, sim, config, fullLength);
  const material = createHankinsonWoodStressMaterial(sim, config, isLightStage);
  const mesh = new THREE.Mesh(geo, material);
  mesh.name = "hankinson_wood_stress_overlay";
  mesh.renderOrder = 4;
  return { mesh, material };
}
