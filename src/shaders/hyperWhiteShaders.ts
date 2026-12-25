import * as THREE from "three";

export type TransparentShaderVariant = "hyper_white" | "frosted_quartz" | "xray_scan";

/**
 * Creates a fast, single-pass analytical Fresnel + dual-lobe studio specular
 * ShaderMaterial for sci-fi hyper-white transparent inspection styles.
 * Works identically at full speed on both hardware GPUs and software WebGL
 * (avoids multi-pass transmission stalls).
 */
export function createHyperWhiteShellMaterial(
  variant: TransparentShaderVariant,
  pass: "back" | "front"
): THREE.ShaderMaterial {
  const isBack = pass === "back";

  const presets: Record<
    TransparentShaderVariant,
    {
      coreColor: string;
      rimColor: string;
      specColor: string;
      baseAlpha: number;
      rimAlpha: number;
      fresnelPower: number;
      scanStrength: number;
      contourStrength: number;
      tintShift: number;
    }
  > = {
    // Pure posthuman museum glass: hyper-white alabaster transparency with crisp rim definition
    hyper_white: {
      coreColor: "#f8fafc",
      rimColor: "#0f172a",
      specColor: "#ffffff",
      baseAlpha: isBack ? 0.14 : 0.24,
      rimAlpha: isBack ? 0.28 : 0.88,
      fresnelPower: isBack ? 2.2 : 2.35,
      scanStrength: 0.0,
      contourStrength: isBack ? 0.0 : 0.22,
      tintShift: 0.08,
    },
    // Milky borosilicate / aero crystal with subtle ice-blue optical edge dispersion
    frosted_quartz: {
      coreColor: "#ffffff",
      rimColor: "#38bdf8",
      specColor: "#f0f9ff",
      baseAlpha: isBack ? 0.2 : 0.34,
      rimAlpha: isBack ? 0.35 : 0.9,
      fresnelPower: 2.0,
      scanStrength: 0.04,
      contourStrength: isBack ? 0.0 : 0.1,
      tintShift: 0.28,
    },
    // High-contrast radiograph X-Ray exposing internal concavity, back-face CNC lines & planes
    xray_scan: {
      coreColor: "#dbeafe",
      rimColor: "#ffffff",
      specColor: "#e0f2fe",
      baseAlpha: isBack ? 0.05 : 0.09,
      rimAlpha: isBack ? 0.32 : 0.95,
      fresnelPower: 2.1,
      scanStrength: isBack ? 0.04 : 0.14,
      contourStrength: isBack ? 0.08 : 0.34,
      tintShift: 0.2,
    },
  };

  const p = presets[variant];

  return new THREE.ShaderMaterial({
    uniforms: {
      uCoreColor: { value: new THREE.Color(p.coreColor) },
      uRimColor: { value: new THREE.Color(p.rimColor) },
      uSpecColor: { value: new THREE.Color(p.specColor) },
      uLightDirA: { value: new THREE.Vector3(0.52, 0.78, 0.45).normalize() },
      uLightDirB: { value: new THREE.Vector3(-0.65, 0.35, -0.58).normalize() },
      uBaseAlpha: { value: p.baseAlpha },
      uRimAlpha: { value: p.rimAlpha },
      uFresnelPower: { value: p.fresnelPower },
      uScanStrength: { value: p.scanStrength },
      uContourStrength: { value: p.contourStrength },
      uTintShift: { value: p.tintShift },
      uIsBack: { value: isBack ? 1.0 : 0.0 },
      uIsHyperWhite: { value: variant === "hyper_white" ? 1.0 : 0.0 },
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
      uniform vec3 uRimColor;
      uniform vec3 uSpecColor;
      uniform vec3 uLightDirA;
      uniform vec3 uLightDirB;
      uniform float uBaseAlpha;
      uniform float uRimAlpha;
      uniform float uFresnelPower;
      uniform float uScanStrength;
      uniform float uContourStrength;
      uniform float uTintShift;
      uniform float uIsBack;
      uniform float uIsHyperWhite;

      varying vec3 vWorldNormal;
      varying vec3 vViewDir;
      varying vec3 vWorldPos;
      varying vec2 vUv;

      void main() {
        vec3 N = normalize(vWorldNormal);
        if (uIsBack > 0.5) N = -N;
        vec3 V = normalize(vViewDir);

        float ndotv = clamp(dot(N, V), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, uFresnelPower);

        // Two clean softbox studio specular lobes
        vec3 H1 = normalize(uLightDirA + V);
        vec3 H2 = normalize(uLightDirB + V);
        float spec1 = pow(max(dot(N, H1), 0.0), 42.0) * 0.95;
        float spec2 = pow(max(dot(N, H2), 0.0), 18.0) * 0.45;
        float wrapDiff = clamp(dot(N, uLightDirA) * 0.5 + 0.5, 0.0, 1.0);

        // Ultra-subtle holographic elevation contours (architectural topographic read)
        float topoWave = abs(fract(vWorldPos.y * 0.28) - 0.5);
        float contour = (1.0 - smoothstep(0.0, 0.055, topoWave)) * uContourStrength;

        // Subtle UV station grid / micro-scanlines for frosted/xray sci-fi fidelity
        float scan = (0.5 + 0.5 * sin(vWorldPos.x * 1.45)) * uScanStrength;
        float microGridX = 1.0 - smoothstep(0.0, 0.035, abs(fract(vUv.x * 26.0) - 0.5));
        float microGrid = microGridX * (uIsHyperWhite > 0.5 ? 0.08 : 0.14) * (1.0 - uIsBack);

        vec3 baseTint = mix(uCoreColor * (0.9 + 0.12 * wrapDiff), uRimColor, fresnel * (0.52 + uTintShift * 0.4));
        vec3 col = baseTint + uSpecColor * (spec1 + spec2);

        if (uIsHyperWhite > 0.5) {
          // Hyper white: crisp silver-graphite silhouette edge & pure white glossy crest
          vec3 edgeInk = mix(vec3(0.76, 0.82, 0.88), vec3(0.18, 0.26, 0.36), smoothstep(0.55, 0.98, fresnel));
          col = mix(vec3(0.98, 0.99, 1.0), edgeInk, fresnel * 0.62 * (1.0 - uIsBack * 0.55));
          col += vec3(1.0) * (spec1 * 0.85 + spec2 * 0.35);
          col = mix(col, vec3(0.28, 0.38, 0.48), (contour + microGrid) * 0.42);
        } else {
          col = mix(col, uRimColor, contour * 0.55 + scan + microGrid * 0.5);
        }

        float alpha = mix(uBaseAlpha, uRimAlpha, fresnel);
        alpha = clamp(alpha + spec1 * 0.38 + spec2 * 0.14 + contour * 0.22 + microGrid * 0.18 + scan * 0.12, 0.03, 0.96);

        gl_FragColor = vec4(col, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: isBack ? THREE.BackSide : THREE.FrontSide,
    toneMapped: false,
  });
}
