import * as THREE from "three";

export interface BlenderGridConfig {
  visible: boolean;
  majorSpacingMm: number; // Major grid line spacing in mm (e.g. 50mm)
  subdivisions: number; // Subdivisions per major cell (Blender default 5 or 10)
  showAxisColors: boolean; // Color-code X (red), Z (blue/green), and vertical Y axis
  opacity: number; // 0.1 .. 1.0
}

export interface BlenderGridHandles {
  group: THREE.Group;
  planeMesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  yAxisLine: THREE.Line;
  yAxisMat: THREE.LineBasicMaterial;
  dispose: () => void;
}

/**
 * Builds an anti-aliased, distance-faded Blender-inspired infinite perspective grid overlay
 * using fwidth() screen-space derivatives so lines stay razor-sharp with zero moiré.
 */
export function createBlenderPerspectiveGrid(): BlenderGridHandles {
  const group = new THREE.Group();
  group.name = "blender_perspective_grid_overlay";

  const geo = new THREE.PlaneGeometry(3600, 3600, 1, 1);
  geo.rotateX(-Math.PI / 2);

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    uniforms: {
      uMajorSpacing: { value: 50.0 },
      uSubdivisions: { value: 5.0 },
      uOpacity: { value: 0.65 },
      uFadeRadius: { value: 680.0 },
      uShowAxisColors: { value: 1.0 },
      uMinorColor: { value: new THREE.Color("#64748b") },
      uMajorColor: { value: new THREE.Color("#334155") },
      uAxisXColor: { value: new THREE.Color("#dc4a4a") }, // Blender X = Red
      uAxisZColor: { value: new THREE.Color("#3b82f6") }, // Z depth axis = Blue
      uAxisNeutralColor: { value: new THREE.Color("#1e293b") },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uMajorSpacing;
      uniform float uSubdivisions;
      uniform float uOpacity;
      uniform float uFadeRadius;
      uniform float uShowAxisColors;
      uniform vec3 uMinorColor;
      uniform vec3 uMajorColor;
      uniform vec3 uAxisXColor;
      uniform vec3 uAxisZColor;
      uniform vec3 uAxisNeutralColor;

      varying vec3 vWorldPos;

      float gridFactor(vec2 coord, float spacing, float lineWidthPx) {
        vec2 p = coord / max(spacing, 0.001);
        vec2 grid = abs(fract(p - 0.5) - 0.5) / max(fwidth(p), vec2(1e-5));
        float dist = min(grid.x, grid.y);
        return 1.0 - clamp((dist - (lineWidthPx - 1.0) * 0.5), 0.0, 1.0);
      }

      float axisFactor(float coordVal, float lineWidthPx) {
        float fw = max(fwidth(coordVal), 1e-5);
        float d = abs(coordVal) / fw;
        return 1.0 - clamp((d - (lineWidthPx - 1.0) * 0.5), 0.0, 1.0);
      }

      void main() {
        vec2 xz = vWorldPos.xz;
        float minorSpacing = uMajorSpacing / max(uSubdivisions, 1.0);

        float minor = gridFactor(xz, minorSpacing, 0.9);
        float major = gridFactor(xz, uMajorSpacing, 1.35);

        // Smooth radial falloff from origin + gentle camera distance attenuation
        float r = length(xz);
        float radialFade = 1.0 - smoothstep(uFadeRadius * 0.34, uFadeRadius, r);

        // Subdivide gently fades out first at extreme grazing distance to keep UI calm
        float minorFade = 1.0 - smoothstep(uFadeRadius * 0.16, uFadeRadius * 0.62, r);
        minor *= minorFade * 0.42;
        major *= 0.85;

        float xAxis = axisFactor(xz.y, 1.85); // Z = 0 line runs along X
        float zAxis = axisFactor(xz.x, 1.85); // X = 0 line runs along Z

        vec3 color = uMinorColor;
        float alpha = minor;

        if (major > alpha) {
          color = mix(color, uMajorColor, clamp(major, 0.0, 1.0));
          alpha = max(alpha, major);
        }

        if (xAxis > 0.01) {
          vec3 axCol = mix(uAxisNeutralColor, uAxisXColor, uShowAxisColors);
          color = mix(color, axCol, xAxis);
          alpha = max(alpha, xAxis * 0.96);
        }

        if (zAxis > 0.01) {
          vec3 azCol = mix(uAxisNeutralColor, uAxisZColor, uShowAxisColors);
          color = mix(color, azCol, zAxis);
          alpha = max(alpha, zAxis * 0.96);
        }

        alpha *= radialFade * uOpacity;
        if (alpha < 0.01) discard;

        gl_FragColor = vec4(color, alpha);
      }
    `,
  });

  const planeMesh = new THREE.Mesh(geo, material);
  planeMesh.position.y = -21.65; // Cleanly above the drafting bed sheet (-21.88)
  planeMesh.renderOrder = 2;
  group.add(planeMesh);

  // Subtle vertical Y-up datum hair passing through the world origin (hidden unless axis colors enabled)
  const yGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, -21.65, 0),
    new THREE.Vector3(0, 68, 0),
  ]);
  const yAxisMat = new THREE.LineBasicMaterial({
    color: 0x3ea65b, // Blender green vertical axis
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  });
  const yAxisLine = new THREE.Line(yGeo, yAxisMat);
  yAxisLine.renderOrder = 2;
  group.add(yAxisLine);

  return {
    group,
    planeMesh,
    material,
    yAxisLine,
    yAxisMat,
    dispose: () => {
      geo.dispose();
      material.dispose();
      yGeo.dispose();
      yAxisMat.dispose();
    },
  };
}

export function updateBlenderPerspectiveGrid(
  handles: BlenderGridHandles,
  config: BlenderGridConfig,
  isLightStage: boolean,
  isWarmMineral: boolean
): void {
  handles.group.visible = config.visible;
  if (!config.visible) return;

  const u = handles.material.uniforms;
  u.uMajorSpacing.value = Math.max(10, config.majorSpacingMm || 50);
  u.uSubdivisions.value = Math.max(1, Math.min(16, Math.round(config.subdivisions || 5)));
  u.uOpacity.value = Math.max(0.05, Math.min(1, config.opacity ?? 0.65));
  u.uShowAxisColors.value = config.showAxisColors ? 1.0 : 0.0;

  if (isLightStage) {
    if (isWarmMineral) {
      u.uMinorColor.value.set("#7d6f65");
      u.uMajorColor.value.set("#4c3f37");
      u.uAxisNeutralColor.value.set("#2b231f");
      u.uAxisXColor.value.set("#b33939"); // refined studio terracotta-red X
      u.uAxisZColor.value.set("#2563a8"); // architectural slate-blue Z
      handles.yAxisMat.color.set("#2f7a49");
    } else {
      u.uMinorColor.value.set("#64748b");
      u.uMajorColor.value.set("#334155");
      u.uAxisNeutralColor.value.set("#0f172a");
      u.uAxisXColor.value.set("#cc3636");
      u.uAxisZColor.value.set("#1d5bd6");
      handles.yAxisMat.color.set("#247a49");
    }
  } else {
    u.uMinorColor.value.set("#475569");
    u.uMajorColor.value.set("#94a3b8");
    u.uAxisNeutralColor.value.set("#e2e8f0");
    u.uAxisXColor.value.set("#f26b6b");
    u.uAxisZColor.value.set("#60a5fa");
    handles.yAxisMat.color.set("#4ade80");
  }

  handles.yAxisLine.visible = config.showAxisColors;
  handles.yAxisMat.opacity = (isLightStage ? 0.30 : 0.38) * (config.opacity ?? 0.65);
}
