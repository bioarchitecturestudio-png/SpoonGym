import * as THREE from "three";

export type TransparentShaderVariant =
  | "hyper_white"
  | "frosted_quartz"
  | "terracotta_ghost"
  | "xray_scan";

export interface OpticalShaderPreset {
  coreColor: string;
  midDepthColor: string;
  rimColor: string;
  specColor: string;
  sssColor: string;
  backCoreColor: string;
  backDepthColor: string;
  baseAlpha: number;
  rimAlpha: number;
  fresnelPower: number;
  scanStrength: number;
  contourStrength: number;
  frostGrain: number;
  tintShift: number;
  sssStrength: number;
}

const OPTICAL_PRESETS: Record<TransparentShaderVariant, OpticalShaderPreset> = {
  // Pure minimalist museum glass: hyper-white alabaster transparency with crisp slate rim definition
  hyper_white: {
    coreColor: "#f8fafc",
    midDepthColor: "#d6dde6",
    rimColor: "#243447",
    specColor: "#ffffff",
    sssColor: "#eef4fb",
    backCoreColor: "#c8d2de",
    backDepthColor: "#6d7b8c",
    baseAlpha: 0.24,
    rimAlpha: 0.88,
    fresnelPower: 2.35,
    scanStrength: 0.0,
    contourStrength: 0.16,
    frostGrain: 0.012,
    tintShift: 0.12,
    sssStrength: 0.22,
  },
  // Crystal Frosted — warm stone-gray & muted terracotta mineral acrylic with ethereal depth
  frosted_quartz: {
    coreColor: "#dfd8d3",
    midDepthColor: "#b8a399",
    rimColor: "#8a5f52",
    specColor: "#fcf8f5",
    sssColor: "#d9a996",
    backCoreColor: "#b8a9a1",
    backDepthColor: "#7e5d52",
    baseAlpha: 0.34,
    rimAlpha: 0.9,
    fresnelPower: 1.95,
    scanStrength: 0.0,
    contourStrength: 0.09,
    frostGrain: 0.022,
    tintShift: 0.42,
    sssStrength: 0.46,
  },
  // Terracotta Ghost — deeper smoky clay & gray-terracotta architectural phantom with soft inner glow
  terracotta_ghost: {
    coreColor: "#c6b5ad",
    midDepthColor: "#9c7264",
    rimColor: "#603c32",
    specColor: "#f9efe9",
    sssColor: "#cc8d77",
    backCoreColor: "#9b8075",
    backDepthColor: "#634136",
    baseAlpha: 0.28,
    rimAlpha: 0.92,
    fresnelPower: 2.05,
    scanStrength: 0.0,
    contourStrength: 0.11,
    frostGrain: 0.026,
    tintShift: 0.52,
    sssStrength: 0.54,
  },
  // High-contrast radiograph X-Ray exposing internal concavity, back-face CNC lines & planes
  xray_scan: {
    coreColor: "#dbeafe",
    midDepthColor: "#93c5fd",
    rimColor: "#ffffff",
    specColor: "#e0f2fe",
    sssColor: "#7dd3fc",
    backCoreColor: "#60a5fa",
    backDepthColor: "#1d4ed8",
    baseAlpha: 0.09,
    rimAlpha: 0.95,
    fresnelPower: 2.1,
    scanStrength: 0.14,
    contourStrength: 0.32,
    frostGrain: 0.008,
    tintShift: 0.2,
    sssStrength: 0.18,
  },
};

/**
 * Creates a fast, single-pass analytical Fresnel + subsurface-scatter + Beer-Lambert depth
 * ShaderMaterial for ultra-minimalist ethereal acrylic, gray-terracotta crystal frosted,
 * and ghost transparency rendering. Zero multi-pass stalls on software WebGL.
 */
export function createHyperWhiteShellMaterial(
  variant: TransparentShaderVariant,
  pass: "back" | "front",
  opacity = 0.62,
  depthSoftness = 0.65
): THREE.ShaderMaterial {
  const isBack = pass === "back";
  const p = OPTICAL_PRESETS[variant];
  const isWarmMineral = variant === "frosted_quartz" || variant === "terracotta_ghost";

  return new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(isBack ? p.backCoreColor : p.coreColor) },
      uMidDepthColor: { value: new THREE.Color(isBack ? p.backDepthColor : p.midDepthColor) },
      uRimColor: { value: new THREE.Color(p.rimColor) },
      uSpecColor: { value: new THREE.Color(p.specColor) },
      uSssColor: { value: new THREE.Color(p.sssColor) },
      uLightDirA: { value: new THREE.Vector3(0.54, 0.76, 0.44).normalize() },
      uLightDirB: { value: new THREE.Vector3(-0.62, 0.34, -0.58).normalize() },
      uBaseAlpha: { value: isBack ? p.baseAlpha * 0.56 : p.baseAlpha },
      uRimAlpha: { value: isBack ? p.rimAlpha * 0.36 : p.rimAlpha },
      uFresnelPower: { value: isBack ? p.fresnelPower + 0.25 : p.fresnelPower },
      uScanStrength: { value: isBack ? p.scanStrength * 0.3 : p.scanStrength },
      uContourStrength: { value: isBack ? p.contourStrength * 0.15 : p.contourStrength },
      uFrostGrain: { value: p.frostGrain },
      uTintShift: { value: p.tintShift },
      uSssStrength: { value: isBack ? p.sssStrength * 0.55 : p.sssStrength },
      uIsBack: { value: isBack ? 1.0 : 0.0 },
      uIsHyperWhite: { value: variant === "hyper_white" ? 1.0 : 0.0 },
      uIsWarmMineral: { value: isWarmMineral ? 1.0 : 0.0 },
      uOpacity: { value: THREE.MathUtils.clamp(opacity, 0.05, 1.0) },
      uDepthSoftness: { value: THREE.MathUtils.clamp(depthSoftness, 0.0, 1.0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uCoreColor;
      uniform vec3 uMidDepthColor;
      uniform vec3 uRimColor;
      uniform vec3 uSpecColor;
      uniform vec3 uSssColor;
      uniform vec3 uLightDirA;
      uniform vec3 uLightDirB;
      uniform float uBaseAlpha;
      uniform float uRimAlpha;
      uniform float uFresnelPower;
      uniform float uScanStrength;
      uniform float uContourStrength;
      uniform float uFrostGrain;
      uniform float uTintShift;
      uniform float uSssStrength;
      uniform float uIsBack;
      uniform float uIsHyperWhite;
      uniform float uIsWarmMineral;
      uniform float uOpacity;
      uniform float uDepthSoftness;

      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        if (uIsBack > 0.5) N = -N;
        vec3 V = normalize(vViewDir);

        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, uFresnelPower);
        // Smooth grazing thickness proxy (simulates Beer-Lambert optical absorption in frosted acrylic)
        float optDepth = clamp(pow(1.0 - ndotv, 1.25) * (0.45 + 0.85 * uDepthSoftness), 0.0, 1.0);

        // Two softbox architectural studio specular lobes
        vec3 H1 = normalize(uLightDirA + V);
        vec3 H2 = normalize(uLightDirB + V);
        float specPow1 = uIsWarmMineral > 0.5 ? 24.0 : 42.0; // satin frost scatter vs crisp glass
        float specPow2 = uIsWarmMineral > 0.5 ? 11.0 : 18.0;
        float spec1 = pow(max(dot(N, H1), 0.0), specPow1) * (uIsWarmMineral > 0.5 ? 0.62 : 0.92);
        float spec2 = pow(max(dot(N, H2), 0.0), specPow2) * (uIsWarmMineral > 0.5 ? 0.34 : 0.45);

        // Ultra-soft wrapped Lambert shading so concave bowl & neck read with sculptural volume
        float ndotl = dot(N, uLightDirA);
        float wrapDiff = clamp((ndotl + 0.65) / 1.65, 0.0, 1.0);
        float softCavity = clamp(smoothstep(-0.35, 0.65, N.y) * 0.55 + wrapDiff * 0.45, 0.0, 1.0);

        // Subtle backlit subsurface scattering glow for ethereal frosted acrylic depth
        float backLight = pow(clamp(dot(V, -uLightDirA), 0.0, 1.0), 2.6);
        float sss = (backLight * 0.65 + (1.0 - wrapDiff) * 0.35) * (0.25 + 0.75 * fresnel) * uSssStrength * uDepthSoftness;

        // Micro frosted acrylic / stone dither (prevents banding, adds tactile etched feel)
        float grain = (hash21(floor(gl_FragCoord.xy * 0.75)) - 0.5) * uFrostGrain;

        // Delicate elevation contours (ultra-restrained on warm mineral styles)
        float topoWave = abs(fract(vWorldPos.y * 0.28) - 0.5);
        float contour = (1.0 - smoothstep(0.0, 0.048, topoWave)) * uContourStrength;
        float scan = (0.5 + 0.5 * sin(vWorldPos.x * 1.45)) * uScanStrength;

        // Subtle architectural UV station ribs for hyper-white & xray modes
        float microGridX = 1.0 - smoothstep(0.0, 0.032, abs(fract(vUv.x * 26.0) - 0.5));
        float microGrid = microGridX * (uIsWarmMineral > 0.5 ? 0.025 : (uIsHyperWhite > 0.5 ? 0.075 : 0.14)) * (1.0 - uIsBack);

        // Compose shaded color
        vec3 col;
        if (uIsWarmMineral > 0.5) {
          // Layered warm stone-gray -> muted terracotta depth -> soft clay rim -> satin alabaster sheen
          vec3 volShade = mix(uMidDepthColor, uCoreColor, 0.28 + 0.72 * softCavity);
          vec3 depthTint = mix(volShade, uMidDepthColor, optDepth * 0.62);
          col = mix(depthTint, uRimColor, fresnel * (0.38 + uTintShift * 0.38) * (1.0 - uIsBack * 0.42));
          col = mix(col, uSssColor, clamp(sss * 0.55, 0.0, 0.42));
          col += uSpecColor * (spec1 * (1.0 - uIsBack * 0.65) + spec2 * (1.0 - uIsBack * 0.5));
          col = mix(col, uRimColor, contour * 0.28 + microGrid * 0.35);
          col += grain;
        } else if (uIsHyperWhite > 0.5) {
          vec3 volShade = mix(uMidDepthColor, uCoreColor, 0.35 + 0.65 * softCavity);
          vec3 edgeInk = mix(vec3(0.76, 0.81, 0.87), uRimColor, smoothstep(0.52, 0.98, fresnel));
          col = mix(volShade, edgeInk, fresnel * 0.58 * (1.0 - uIsBack * 0.5));
          col = mix(col, uSssColor, clamp(sss * 0.35, 0.0, 0.25));
          col += uSpecColor * (spec1 * 0.85 + spec2 * 0.35);
          col = mix(col, vec3(0.28, 0.36, 0.46), (contour + microGrid) * 0.4);
          col += grain;
        } else {
          vec3 baseTint = mix(uCoreColor * (0.86 + 0.16 * wrapDiff), uRimColor, fresnel * (0.52 + uTintShift * 0.4));
          col = baseTint + uSpecColor * (spec1 + spec2);
          col = mix(col, uRimColor, contour * 0.55 + scan + microGrid * 0.5);
          col += grain * 0.5;
        }

        // Perceptual opacity curve with depth-aware ethereal silhouette preservation
        float opNorm = clamp(uOpacity, 0.05, 1.0);
        // Core fills quickly toward solid at high opacity; at low opacity it turns wispy and ghost-like
        float coreWeight = pow(opNorm, uIsBack > 0.5 ? 1.15 : 1.35);
        // Rim stays subtly legible even at low ghost opacity (sqrt curve)
        float rimWeight = mix(sqrt(opNorm) * 0.72, 1.0, opNorm);

        float baseA = mix(uBaseAlpha, 0.96, pow(opNorm, 3.0) * (1.0 - uIsBack));
        float rimA = mix(uRimAlpha * 0.92, 0.98, opNorm * 0.65);

        float rawAlpha = mix(baseA * coreWeight, rimA * rimWeight, fresnel);
        // Add subtle volumetric depth opacity inside curved zones
        rawAlpha += optDepth * uDepthSoftness * (uIsBack > 0.5 ? 0.14 : 0.18) * coreWeight;
        rawAlpha += (spec1 * 0.34 + spec2 * 0.12) * mix(0.45, 1.0, opNorm);
        rawAlpha += (contour * 0.16 + microGrid * 0.14 + scan * 0.12) * rimWeight;

        // Back wall stays softly attenuated when object approaches solid so front shell dominates cleanly
        if (uIsBack > 0.5) {
          rawAlpha *= (1.0 - smoothstep(0.76, 0.99, opNorm) * 0.82);
        }

        gl_FragColor = vec4(col, clamp(rawAlpha, 0.02, 0.985));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: isBack ? THREE.BackSide : THREE.FrontSide,
    toneMapped: false,
  });
}

/**
 * Lightweight clear-acrylic Fresnel ghost shell wrapped over semi-transparent Wood PBR,
 * Clay, or Titanium finishes so wood grain reads as if suspended inside sculpted acrylic resin.
 */
export function createAcrylicGhostOverlayMaterial(
  opacity = 0.62,
  depthSoftness = 0.65,
  isWarm = true
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRimColor: { value: new THREE.Color(isWarm ? "#9b7a6c" : "#cbd5e1") },
      uSpecColor: { value: new THREE.Color(isWarm ? "#fdf8f4" : "#ffffff") },
      uLightDirA: { value: new THREE.Vector3(0.54, 0.76, 0.44).normalize() },
      uLightDirB: { value: new THREE.Vector3(-0.62, 0.34, -0.58).normalize() },
      uOpacity: { value: THREE.MathUtils.clamp(opacity, 0.05, 1.0) },
      uDepthSoftness: { value: THREE.MathUtils.clamp(depthSoftness, 0.0, 1.0) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRimColor;
      uniform vec3 uSpecColor;
      uniform vec3 uLightDirA;
      uniform vec3 uLightDirB;
      uniform float uOpacity;
      uniform float uDepthSoftness;

      varying vec3 vWorldNormal;
      varying vec3 vViewDir;

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.25);

        vec3 H1 = normalize(uLightDirA + V);
        vec3 H2 = normalize(uLightDirB + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 48.0) * 0.72;
        float spec2 = pow(max(dot(N, H2), 0.0), 20.0) * 0.28;

        // Stronger ghost-acrylic rim halo while wood is translucent; fades smoothly to crisp clearcoat at 100%
        float acrylicPresence = clamp((1.0 - uOpacity) * 1.15 + 0.12 * uDepthSoftness, 0.0, 1.0);
        vec3 col = mix(uRimColor, uSpecColor, clamp(spec1 + spec2 + fresnel * 0.35, 0.0, 1.0));
        float alpha = (fresnel * (0.28 + 0.34 * uDepthSoftness) + spec1 * 0.45 + spec2 * 0.18) * acrylicPresence;

        gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.72));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    toneMapped: false,
  });
}

/**
 * Updates optical shell / acrylic overlay uniforms in place without rebuilding geometry.
 */
export function updateOpticalMaterialUniforms(
  mat: THREE.Material,
  opacity: number,
  depthSoftness: number
): void {
  if (!(mat instanceof THREE.ShaderMaterial)) return;
  if (mat.uniforms.uOpacity) {
    mat.uniforms.uOpacity.value = THREE.MathUtils.clamp(opacity, 0.05, 1.0);
  }
  if (mat.uniforms.uDepthSoftness) {
    mat.uniforms.uDepthSoftness.value = THREE.MathUtils.clamp(depthSoftness, 0.0, 1.0);
  }
}
