import * as THREE from "three";

export type TransparentShaderVariant =
  | "hyper_white"
  | "frosted_quartz"
  | "terracotta_ghost"
  | "xray_scan";

export interface OpticalShaderPreset {
  coreColor: string;
  midDepthColor: string;
  deepShadeColor: string;
  rimColor: string;
  inkColor: string;
  specColor: string;
  sssColor: string;
  backCoreColor: string;
  backDepthColor: string;
  baseAlpha: number;
  rimAlpha: number;
  fresnelPower: number;
  scanStrength: number;
  contourStrength: number;
  hatchStrength: number;
  hatchScale: number;
  frostGrain: number;
  tintShift: number;
  sssStrength: number;
}

const OPTICAL_PRESETS: Record<TransparentShaderVariant, OpticalShaderPreset> = {
  // Technical CAD Vellum: clean matte drafting white with crisp slate-graphite ISO hairlines
  hyper_white: {
    coreColor: "#fafbfc",
    midDepthColor: "#dce3eb",
    deepShadeColor: "#94a3b8",
    rimColor: "#334155",
    inkColor: "#24303f",
    specColor: "#ffffff",
    sssColor: "#f1f5f9",
    backCoreColor: "#cbd5e1",
    backDepthColor: "#64748b",
    baseAlpha: 0.56,
    rimAlpha: 0.88,
    fresnelPower: 2.6,
    scanStrength: 0.0,
    contourStrength: 0.44,
    hatchStrength: 0.34,
    hatchScale: 1.15,
    frostGrain: 0.012,
    tintShift: 0.22,
    sssStrength: 0.1,
  },
  // Warm CAD Cotton: matte warm alabaster with precision charcoal-sepia technical hairlines
  frosted_quartz: {
    coreColor: "#f6f3ef",
    midDepthColor: "#d6cbc2",
    deepShadeColor: "#98877c",
    rimColor: "#463933",
    inkColor: "#332823",
    specColor: "#fffdfb",
    sssColor: "#e8d6ca",
    backCoreColor: "#c5b7ad",
    backDepthColor: "#7c6a5f",
    baseAlpha: 0.64,
    rimAlpha: 0.88,
    fresnelPower: 2.45,
    scanStrength: 0.0,
    contourStrength: 0.42,
    hatchStrength: 0.32,
    hatchScale: 1.15,
    frostGrain: 0.014,
    tintShift: 0.34,
    sssStrength: 0.18,
  },
  // Terracotta Technical Study: muted clay matte wash with fine espresso CAD lines
  terracotta_ghost: {
    coreColor: "#e8d8cf",
    midDepthColor: "#b88777",
    deepShadeColor: "#785143",
    rimColor: "#442b22",
    inkColor: "#341e16",
    specColor: "#fdf7f3",
    sssColor: "#deb09d",
    backCoreColor: "#a88d83",
    backDepthColor: "#6d4a3f",
    baseAlpha: 0.58,
    rimAlpha: 0.9,
    fresnelPower: 2.4,
    scanStrength: 0.0,
    contourStrength: 0.44,
    hatchStrength: 0.34,
    hatchScale: 1.15,
    frostGrain: 0.016,
    tintShift: 0.4,
    sssStrength: 0.22,
  },
  // Cyanotype CAD Blueprint X-Ray: razor-thin luminous ice-blue isoparms & drafting grid lines
  xray_scan: {
    coreColor: "#1d4a87",
    midDepthColor: "#153461",
    deepShadeColor: "#0a1c38",
    rimColor: "#e0f2fe",
    inkColor: "#93c5fd",
    specColor: "#f0f9ff",
    sssColor: "#38bdf8",
    backCoreColor: "#1e40af",
    backDepthColor: "#0c2046",
    baseAlpha: 0.22,
    rimAlpha: 0.94,
    fresnelPower: 2.35,
    scanStrength: 0.12,
    contourStrength: 0.62,
    hatchStrength: 0.32,
    hatchScale: 1.18,
    frostGrain: 0.008,
    tintShift: 0.28,
    sssStrength: 0.16,
  },
};

export function getOpticalInkHex(variant: TransparentShaderVariant): number {
  const p = OPTICAL_PRESETS[variant];
  return new THREE.Color(p.inkColor).getHex();
}

/**
 * Creates a precision CAD technical drafting ShaderMaterial featuring:
 * - Smooth, un-banded matte studio lighting (zero cel/toon quantization)
 * - Screen-space derivative-normalized hairline silhouettes (zero thick toon rims)
 * - Crisp constant-pixel ISO contours, longitudinal X-section isoparms & dash-dot centerline
 * - Optional straight parallel 45° ANSI drafting hatch in deep shaded valleys
 */
export function createHyperWhiteShellMaterial(
  variant: TransparentShaderVariant,
  pass: "back" | "front",
  opacity = 0.76,
  depthSoftness = 0.72,
  inkWeight = 0.85,
  hatchIntensity = 0.38
): THREE.ShaderMaterial {
  const isBack = pass === "back";
  const p = OPTICAL_PRESETS[variant];
  const isWarmMineral = variant === "frosted_quartz" || variant === "terracotta_ghost";

  return new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(isBack ? p.backCoreColor : p.coreColor) },
      uMidDepthColor: { value: new THREE.Color(isBack ? p.backDepthColor : p.midDepthColor) },
      uDeepShadeColor: { value: new THREE.Color(p.deepShadeColor) },
      uRimColor: { value: new THREE.Color(p.rimColor) },
      uInkColor: { value: new THREE.Color(p.inkColor) },
      uSpecColor: { value: new THREE.Color(p.specColor) },
      uSssColor: { value: new THREE.Color(p.sssColor) },
      uLightDirA: { value: new THREE.Vector3(0.54, 0.8, 0.42).normalize() },
      uLightDirB: { value: new THREE.Vector3(-0.68, 0.34, -0.56).normalize() },
      uBaseAlpha: { value: isBack ? p.baseAlpha * 0.4 : p.baseAlpha },
      uRimAlpha: { value: isBack ? p.rimAlpha * 0.24 : p.rimAlpha },
      uFresnelPower: { value: isBack ? p.fresnelPower + 0.3 : p.fresnelPower },
      uScanStrength: { value: isBack ? p.scanStrength * 0.18 : p.scanStrength },
      uContourStrength: { value: isBack ? p.contourStrength * 0.14 : p.contourStrength },
      uHatchStrength: { value: isBack ? p.hatchStrength * 0.1 : p.hatchStrength },
      uHatchScale: { value: p.hatchScale },
      uFrostGrain: { value: p.frostGrain },
      uTintShift: { value: p.tintShift },
      uSssStrength: { value: isBack ? p.sssStrength * 0.32 : p.sssStrength },
      uIsBack: { value: isBack ? 1.0 : 0.0 },
      uIsHyperWhite: { value: variant === "hyper_white" ? 1.0 : 0.0 },
      uIsWarmMineral: { value: isWarmMineral ? 1.0 : 0.0 },
      uIsXray: { value: variant === "xray_scan" ? 1.0 : 0.0 },
      uOpacity: { value: THREE.MathUtils.clamp(opacity, 0.05, 1.0) },
      uDepthSoftness: { value: THREE.MathUtils.clamp(depthSoftness, 0.0, 1.0) },
      uInkWeight: { value: THREE.MathUtils.clamp(inkWeight, 0.0, 2.0) },
      uHatchIntensity: { value: THREE.MathUtils.clamp(hatchIntensity, 0.0, 1.6) },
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
      uniform vec3 uDeepShadeColor;
      uniform vec3 uRimColor;
      uniform vec3 uInkColor;
      uniform vec3 uSpecColor;
      uniform vec3 uSssColor;
      uniform vec3 uLightDirA;
      uniform vec3 uLightDirB;
      uniform float uBaseAlpha;
      uniform float uRimAlpha;
      uniform float uFresnelPower;
      uniform float uScanStrength;
      uniform float uContourStrength;
      uniform float uHatchStrength;
      uniform float uHatchScale;
      uniform float uFrostGrain;
      uniform float uTintShift;
      uniform float uSssStrength;
      uniform float uIsBack;
      uniform float uIsHyperWhite;
      uniform float uIsWarmMineral;
      uniform float uIsXray;
      uniform float uOpacity;
      uniform float uDepthSoftness;
      uniform float uInkWeight;
      uniform float uHatchIntensity;

      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      float hash21(vec2 p) {
        p = fract(p * vec2(127.1, 311.7));
        p += dot(p, p + 34.53);
        return fract(p.x * p.y);
      }

      float valueNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }

      // Precision straight parallel ANSI/ISO 45° CAD drafting hatch (zero wobble)
      float cadHatch(vec2 fragCoord, float angleRad, float spacingPx, float widthPx) {
        float c = cos(angleRad);
        float s = sin(angleRad);
        float u = c * fragCoord.x - s * fragCoord.y;
        float dist = abs(mod(u, spacingPx) - spacingPx * 0.5);
        return 1.0 - smoothstep(max(0.0, widthPx * 0.5 - 0.35), widthPx * 0.5 + 0.45, dist);
      }

      // Anti-aliased CAD iso-parametric line landing cleanly on integer values of coord
      float aaIsoLine(float coord, float halfWidthPx) {
        float fw = max(fwidth(coord), 0.0005);
        float dist = abs(fract(coord - 0.5) - 0.5) / fw;
        return 1.0 - smoothstep(max(0.0, halfWidthPx - 0.42), halfWidthPx + 0.48, dist);
      }

      // Single anti-aliased CAD hairline centered at coord == 0.0
      float aaZeroLine(float coord, float halfWidthPx) {
        float fw = max(fwidth(coord), 0.0005);
        float dist = abs(coord) / fw;
        return 1.0 - smoothstep(max(0.0, halfWidthPx - 0.42), halfWidthPx + 0.48, dist);
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        if (uIsBack > 0.5) N = -N;
        vec3 V = normalize(vViewDir);

        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, uFresnelPower);
        float optDepth = clamp(pow(1.0 - ndotv, 1.25) * (0.4 + 0.75 * uDepthSoftness), 0.0, 1.0);

        // Smooth CAD studio satin specular (soft roll-off, no cel steps)
        vec3 H1 = normalize(uLightDirA + V);
        vec3 H2 = normalize(uLightDirB + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 32.0) * (uIsWarmMineral > 0.5 ? 0.24 : 0.34);
        float spec2 = pow(max(dot(N, H2), 0.0), 16.0) * 0.14;

        // Smooth physically balanced CAD studio lighting (zero stepped toon shading)
        float ndotl = dot(N, uLightDirA);
        float ndotlB = dot(N, uLightDirB);
        float wrapDiff = clamp((ndotl + 0.62) / 1.62, 0.0, 1.0);
        float bounceFill = clamp((ndotlB + 0.45) / 1.45, 0.0, 1.0) * 0.28;
        float hemi = smoothstep(-0.65, 0.85, N.y) * 0.26;
        float litVal = clamp(wrapDiff * 0.58 + hemi + bounceFill * 0.52, 0.0, 1.0);
        float shadeAmount = 1.0 - litVal;

        // Gentle backlit edge translucency
        float backLight = pow(clamp(dot(V, -uLightDirA), 0.0, 1.0), 2.8);
        float sss = (backLight * 0.45 + shadeAmount * 0.28) * (0.2 + 0.8 * fresnel) * uSssStrength * uDepthSoftness;

        // Ultra-subtle fine matte drafting paper grain (keeps surfaces tactile without noise)
        float toothFine = valueNoise(gl_FragCoord.xy * 0.72) - 0.5;
        float toothSoft = valueNoise(gl_FragCoord.xy * 0.16 + vec2(11.3, 5.7)) - 0.5;
        float grain = (toothFine * 0.5 + toothSoft * 0.5) * uFrostGrain;

        // === PRECISION CAD LINEWORK (screen-space hairline discipline) ===
        float wEnable = clamp(uInkWeight, 0.0, 1.6);
        float halfPx = mix(0.28, 0.58, clamp(uInkWeight * 0.58, 0.0, 1.0));

        // 1. Derivative-normalized silhouette hairline (never balloons into wide black toon bands)
        float dNdotV = clamp(fwidth(ndotv), 0.012, 0.14);
        float silSpan = dNdotV * mix(0.55, 1.25, clamp(uInkWeight * 0.55, 0.0, 1.0)) + 0.016;
        float cadSilEdge = (1.0 - smoothstep(0.0, silSpan, ndotv)) * clamp(uInkWeight * 0.85, 0.0, 0.96);
        cadSilEdge *= (1.0 - uIsBack * 0.85);

        // 2. Primary CAD Elevation Iso-Contour (every 10mm in Y) + faint 5mm minor contour
        float elevMajor = aaIsoLine(vWorldPos.y * 0.1, halfPx * 0.82) * uContourStrength * 0.68;
        float elevMinor = aaIsoLine(vWorldPos.y * 0.2, 0.34) * uContourStrength * 0.18;

        // 3. CAD Longitudinal Station Isoparms (transverse X-planes every 25mm)
        float stationIso = aaIsoLine(vWorldPos.x * 0.04, 0.38) * uContourStrength * 0.36;

        // 4. Precision ISO Dash-Dot Symmetry Centerline (Z = 0 along the spoon spine)
        float dashPhase = fract(vWorldPos.x * 0.085);
        float dashMask = step(dashPhase, 0.56) + (step(0.72, dashPhase) * step(dashPhase, 0.82));
        float centerline = aaZeroLine(vWorldPos.z, halfPx * 0.72) * clamp(dashMask, 0.0, 1.0) * 0.42;

        // Subtle Blueprint scan line only in X-Ray mode
        float scan = (0.5 + 0.5 * sin(vWorldPos.x * 1.45)) * uScanStrength;

        // 5. Crisp Straight Parallel 45° ANSI Section Hatch (shaded valleys only, zero wobble)
        float hSpacing = 7.4 / max(0.75, uHatchScale);
        float hWidth = mix(0.42, 0.64, clamp(uInkWeight * 0.5, 0.0, 1.0));
        float h45 = cadHatch(gl_FragCoord.xy, 0.785398, hSpacing, hWidth);
        float hNeg45 = cadHatch(gl_FragCoord.xy, -0.785398, hSpacing * 1.35, hWidth * 0.82);

        float midMask = smoothstep(0.48, 0.74, shadeAmount + fresnel * 0.18);
        float deepMask = smoothstep(0.72, 0.94, shadeAmount + fresnel * 0.16);
        float combinedHatch = max(h45 * midMask * 0.48, hNeg45 * deepMask * 0.42);
        combinedHatch *= uHatchStrength * uHatchIntensity * (1.0 - spec1 * 0.82) * (1.0 - uIsBack * 0.9);

        float cadLines = max(max(elevMajor, elevMinor), max(stationIso, centerline));
        cadLines *= clamp(0.15 + wEnable * 0.62, 0.0, 1.0) * (1.0 - uIsBack * 0.72);

        // Compose smooth matte CAD studio surface + crisp razor-fine drafting lines
        vec3 col;
        if (uIsXray > 0.5) {
          vec3 baseTint = mix(uDeepShadeColor, uCoreColor, 0.28 + 0.72 * litVal);
          col = mix(baseTint, uRimColor, fresnel * 0.52);
          col += uSpecColor * (spec1 * 0.58 + spec2 * 0.25);
          col = mix(col, uInkColor, clamp(cadLines * 0.86 + scan, 0.0, 1.0));
          col = mix(col, vec3(0.84, 0.95, 1.0), clamp(combinedHatch * 0.48, 0.0, 0.65));
          col = mix(col, uRimColor, clamp(cadSilEdge * 0.88, 0.0, 0.95));
          col += grain * 0.5;
        } else {
          vec3 volShade = mix(uMidDepthColor, uCoreColor, 0.22 + 0.78 * litVal);
          volShade = mix(volShade, uDeepShadeColor, smoothstep(0.6, 1.0, shadeAmount) * 0.42);
          vec3 depthTint = mix(volShade, uMidDepthColor, optDepth * 0.36);
          col = mix(depthTint, uRimColor, fresnel * (0.2 + uTintShift * 0.2) * (1.0 - uIsBack * 0.5));
          col = mix(col, uSssColor, clamp(sss * 0.32, 0.0, 0.22));
          col += uSpecColor * (spec1 * (1.0 - uIsBack * 0.75) + spec2 * (1.0 - uIsBack * 0.6));
          col += grain;
          col = mix(col, uInkColor, clamp(combinedHatch * 0.62, 0.0, 0.68));
          col = mix(col, uInkColor, clamp(cadLines * 0.76, 0.0, 0.82));
          col = mix(col, uInkColor, clamp(cadSilEdge * 0.82, 0.0, 0.88));
        }

        // Clean perceptual alpha curve so crisp CAD hairlines stay legible at translucent settings
        float opNorm = clamp(uOpacity, 0.05, 1.0);
        float coreWeight = pow(opNorm, uIsBack > 0.5 ? 1.18 : 1.14);
        float rimWeight = mix(sqrt(opNorm) * 0.72, 1.0, opNorm);

        float baseA = mix(uBaseAlpha, 0.98, pow(opNorm, 2.3) * (1.0 - uIsBack));
        float rimA = mix(uRimAlpha * 0.85, 0.96, opNorm * 0.65);

        float rawAlpha = mix(baseA * coreWeight, rimA * rimWeight, fresnel);
        rawAlpha += optDepth * uDepthSoftness * (uIsBack > 0.5 ? 0.1 : 0.14) * coreWeight;
        rawAlpha += (spec1 * 0.18 + spec2 * 0.08) * mix(0.5, 1.0, opNorm);

        float lineAlphaBoost = clamp(
          cadSilEdge * 0.78 + cadLines * 0.62 + combinedHatch * 0.42,
          0.0,
          0.88
        ) * mix(0.55, 1.0, opNorm);
        rawAlpha = max(rawAlpha, lineAlphaBoost);

        if (uIsBack > 0.5) {
          rawAlpha *= (1.0 - smoothstep(0.76, 0.99, opNorm) * 0.88);
        }

        gl_FragColor = vec4(col, clamp(rawAlpha, 0.03, 0.99));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: isBack ? THREE.BackSide : THREE.FrontSide,
    toneMapped: false,
  });
}

/**
 * Razor-thin backface silhouette hairline pass (precision CAD outer edge terminator —
 * intentionally sub-millimeter and graphite-soft so it never reads as a thick toon outline).
 */
export function createInkOutlineHullMaterial(
  inkColorHex = 0x2c3746,
  thicknessPx = 0.36,
  opacity = 0.56
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uInkColor: { value: new THREE.Color(inkColorHex) },
      uThickness: { value: Math.max(0, thicknessPx) },
      uOpacity: { value: THREE.MathUtils.clamp(opacity, 0, 1) },
    },
    vertexShader: /* glsl */ `
      uniform float uThickness;
      varying float vViewDist;

      void main() {
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewDist = -mvPos.z;
        vec3 viewNormal = normalize(normalMatrix * normal);
        // Tighter distance-calibrated extrusion for a hairline CAD silhouette at every zoom
        float distScale = clamp(vViewDist * 0.0014, 0.06, 0.58);
        vec3 displaced = mvPos.xyz + viewNormal * (uThickness * distScale);
        gl_Position = projectionMatrix * vec4(displaced, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uInkColor;
      uniform float uOpacity;
      void main() {
        if (uOpacity <= 0.02) discard;
        gl_FragColor = vec4(uInkColor, uOpacity);
      }
    `,
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 2,
    toneMapped: false,
  });
}

/**
 * Precision CAD technical edge + isoparm overlay wrapped over Wood PBR, Titanium, or Clay modes.
 * Uses screen-space derivative hairlines so real timber/metal textures remain crisp and un-tooned.
 */
export function createAcrylicGhostOverlayMaterial(
  opacity = 0.76,
  depthSoftness = 0.72,
  isWarm = true,
  inkWeight = 0.85,
  hatchIntensity = 0.38
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uRimColor: { value: new THREE.Color(isWarm ? "#40342e" : "#283546") },
      uInkColor: { value: new THREE.Color(isWarm ? "#332823" : "#202c3b") },
      uSpecColor: { value: new THREE.Color(isWarm ? "#fcf9f5" : "#f8fafc") },
      uLightDirA: { value: new THREE.Vector3(0.54, 0.8, 0.42).normalize() },
      uLightDirB: { value: new THREE.Vector3(-0.68, 0.34, -0.56).normalize() },
      uOpacity: { value: THREE.MathUtils.clamp(opacity, 0.05, 1.0) },
      uDepthSoftness: { value: THREE.MathUtils.clamp(depthSoftness, 0.0, 1.0) },
      uInkWeight: { value: THREE.MathUtils.clamp(inkWeight, 0.0, 2.0) },
      uHatchIntensity: { value: THREE.MathUtils.clamp(hatchIntensity, 0.0, 1.6) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uRimColor;
      uniform vec3 uInkColor;
      uniform vec3 uSpecColor;
      uniform vec3 uLightDirA;
      uniform vec3 uLightDirB;
      uniform float uOpacity;
      uniform float uDepthSoftness;
      uniform float uInkWeight;
      uniform float uHatchIntensity;

      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;

      float cadHatch(vec2 fragCoord, float angleRad, float spacingPx, float widthPx) {
        float c = cos(angleRad);
        float s = sin(angleRad);
        float u = c * fragCoord.x - s * fragCoord.y;
        float dist = abs(mod(u, spacingPx) - spacingPx * 0.5);
        return 1.0 - smoothstep(max(0.0, widthPx * 0.5 - 0.32), widthPx * 0.5 + 0.42, dist);
      }

      float aaIsoLine(float coord, float halfWidthPx) {
        float fw = max(fwidth(coord), 0.0005);
        float dist = abs(fract(coord - 0.5) - 0.5) / fw;
        return 1.0 - smoothstep(max(0.0, halfWidthPx - 0.4), halfWidthPx + 0.46, dist);
      }

      float aaZeroLine(float coord, float halfWidthPx) {
        float fw = max(fwidth(coord), 0.0005);
        float dist = abs(coord) / fw;
        return 1.0 - smoothstep(max(0.0, halfWidthPx - 0.4), halfWidthPx + 0.46, dist);
      }

      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(vViewDir);
        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.6);
        float shade = 1.0 - clamp((dot(N, uLightDirA) + 0.56) / 1.56, 0.0, 1.0);

        vec3 H1 = normalize(uLightDirA + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 38.0) * 0.32;

        // Derivative-normalized razor-fine CAD silhouette hairline (no blobby toon rims)
        float dNdotV = clamp(fwidth(ndotv), 0.012, 0.14);
        float silSpan = dNdotV * mix(0.5, 1.1, clamp(uInkWeight * 0.55, 0.0, 1.0)) + 0.014;
        float silEdge = (1.0 - smoothstep(0.0, silSpan, ndotv)) * clamp(uInkWeight * 0.72, 0.0, 0.85);

        // Whisper-fine CAD contour + subtle station & centerline guides
        float halfPx = mix(0.24, 0.48, clamp(uInkWeight * 0.55, 0.0, 1.0));
        float elev = aaIsoLine(vWorldPos.y * 0.1, halfPx * 0.72) * 0.24 * clamp(uInkWeight, 0.0, 1.3);
        float station = aaIsoLine(vWorldPos.x * 0.04, 0.32) * 0.18 * clamp(uInkWeight, 0.0, 1.3);
        float dashPhase = fract(vWorldPos.x * 0.085);
        float dashMask = step(dashPhase, 0.56) + (step(0.72, dashPhase) * step(dashPhase, 0.82));
        float center = aaZeroLine(vWorldPos.z, 0.34) * clamp(dashMask, 0.0, 1.0) * 0.22 * clamp(uInkWeight, 0.0, 1.3);

        // Delicate straight parallel CAD hatch only in deeper shadow
        float hatch = cadHatch(gl_FragCoord.xy, 0.785398, 7.6, 0.44)
          * smoothstep(0.56, 0.86, shade + fresnel * 0.16)
          * 0.18 * uHatchIntensity;

        float inkAlpha = clamp(max(silEdge * 0.62, max(max(elev, station), center)) + hatch * 0.52, 0.0, 0.68);
        float acrylicPresence = clamp((1.0 - uOpacity) * 0.88 + 0.08 * uDepthSoftness, 0.0, 1.0);
        float glazeAlpha = (fresnel * 0.16 + spec1 * 0.2) * acrylicPresence;

        vec3 col = mix(uSpecColor, uInkColor, clamp(inkAlpha / max(inkAlpha + glazeAlpha, 0.001), 0.0, 1.0));
        float outAlpha = max(inkAlpha, glazeAlpha);
        if (outAlpha <= 0.015) discard;
        gl_FragColor = vec4(col, clamp(outAlpha, 0.0, 0.76));
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.FrontSide,
    toneMapped: false,
  });
}

/**
 * Updates optical shell / acrylic overlay / CAD silhouette hull uniforms in place without rebuilding geometry.
 */
export function updateOpticalMaterialUniforms(
  mat: THREE.Material,
  opacity: number,
  depthSoftness: number,
  inkWeight?: number,
  hatchIntensity?: number
): void {
  if (!(mat instanceof THREE.ShaderMaterial)) return;
  if (mat.uniforms.uOpacity) {
    mat.uniforms.uOpacity.value = THREE.MathUtils.clamp(opacity, 0.05, 1.0);
  }
  if (mat.uniforms.uDepthSoftness) {
    mat.uniforms.uDepthSoftness.value = THREE.MathUtils.clamp(depthSoftness, 0.0, 1.0);
  }
  if (inkWeight !== undefined && mat.uniforms.uInkWeight) {
    mat.uniforms.uInkWeight.value = THREE.MathUtils.clamp(inkWeight, 0.0, 2.0);
  }
  if (hatchIntensity !== undefined && mat.uniforms.uHatchIntensity) {
    mat.uniforms.uHatchIntensity.value = THREE.MathUtils.clamp(hatchIntensity, 0.0, 1.6);
  }
}
