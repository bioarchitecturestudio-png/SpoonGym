import * as THREE from "three";
import { StudioLampConfig } from "../types/design";
import { DEFAULT_STUDIO_LAMP_CONFIG } from "./tablePresets";

export type StageBackdropMode = "auto" | "atelier" | "hyper_white" | "void";
export type ResolvedStageTheme = "atelier" | "drafting" | "night_shop";

export interface StudioLampRigHandles {
  baseGroup: THREE.Group;
  turretPosLocal: THREE.Vector3;
  lowerArmPivot: THREE.Group;
  lowerArmScaleGroup: THREE.Group;
  elbowGroup: THREE.Group;
  upperArmPivot: THREE.Group;
  upperArmScaleGroup: THREE.Group;
  headPivot: THREE.Group;
  beamMesh: THREE.Mesh;
  beamBaseHeight: number;
  cordMesh: THREE.Mesh;
  lampPoolMesh: THREE.Mesh;
}

export interface LampLiveTelemetry {
  distanceMm: number;
  effectiveIntensityPct: number;
  coneAngleDeg: number;
  poolRadiusMm: number;
  colorHex: string;
}

export interface VirtualWoodcraftStageHandles {
  skyDome: THREE.Mesh;
  skyMat: THREE.ShaderMaterial;
  benchGroup: THREE.Group;
  discMesh: THREE.Mesh;
  discMat: THREE.MeshBasicMaterial;
  slabMesh: THREE.Mesh;
  slabMat: THREE.MeshStandardMaterial;
  inlayRingMat: THREE.MeshStandardMaterial;
  shadowMesh: THREE.Mesh;
  shadowMat: THREE.MeshBasicMaterial;
  grainRailGroup: THREE.Group;
  grainRailMat: THREE.LineBasicMaterial;
  grainArrowMat: THREE.MeshBasicMaterial;
  propsGroup: THREE.Group;
  studioLampGroup: THREE.Group;
  lampRig: StudioLampRigHandles;
  lampShadeMat: THREE.MeshStandardMaterial;
  lampAccentMat: THREE.MeshStandardMaterial;
  lampDiffuserMat: THREE.MeshBasicMaterial;
  lampPilotMat: THREE.MeshBasicMaterial;
  relicGlowMat: THREE.MeshBasicMaterial;
  lampBeamMat: THREE.ShaderMaterial;
  lampPoolMat: THREE.MeshBasicMaterial;
  lampPoolMesh: THREE.Mesh;
  lampHeadWorldPos: THREE.Vector3;
  dustPoints: THREE.Points;
  dustMat: THREE.PointsMaterial;
  textures: {
    atelierDisc: THREE.CanvasTexture;
    draftingDisc: THREE.CanvasTexture;
    nightDisc: THREE.CanvasTexture;
    atelierSlab: THREE.CanvasTexture;
    darkSlab: THREE.CanvasTexture;
    lightShadow: THREE.CanvasTexture;
    darkShadow: THREE.CanvasTexture;
    dustSprite: THREE.CanvasTexture;
    lampPool: THREE.CanvasTexture;
  };
  dispose: () => void;
}

/**
 * Converts a correlated color temperature (2200K–7000K) to a perceptual sRGB THREE.Color.
 */
export function kelvinToColor(kelvin: number, out = new THREE.Color()): THREE.Color {
  const k = Math.max(1800, Math.min(9000, kelvin)) / 100;
  let r: number;
  let g: number;
  let b: number;
  if (k <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(k) - 161.1195681661;
    b = k <= 19 ? 0 : 138.5177312231 * Math.log(k - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(k - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(k - 60, -0.0755148492);
    b = 255;
  }
  out.setRGB(
    Math.max(0, Math.min(255, r)) / 255,
    Math.max(0, Math.min(255, g)) / 255,
    Math.max(0, Math.min(255, b)) / 255
  );
  return out;
}

/**
 * Resolves the active procedural atmosphere palette from backdrop override + review mode.
 */
export function resolveStageTheme(
  backdropMode: StageBackdropMode,
  isLightStage: boolean,
  isWarmMineral: boolean
): ResolvedStageTheme {
  if (backdropMode === "atelier") return "atelier";
  if (backdropMode === "hyper_white") return "drafting";
  if (backdropMode === "void") return "night_shop";
  if (!isLightStage) return "night_shop";
  return isWarmMineral ? "atelier" : "drafting";
}

function getSkyPalette(theme: ResolvedStageTheme): {
  zenith: string;
  horizon: string;
  nadir: string;
  glow: string;
  glowStrength: number;
  fogColor: string;
  fogDensity: number;
} {
  if (theme === "atelier") {
    return {
      zenith: "#c9bdb2",
      horizon: "#ece2d8",
      nadir: "#b5a699",
      glow: "#ffebd0",
      glowStrength: 0.42,
      fogColor: "#e1d5c9",
      fogDensity: 0.00058,
    };
  }
  if (theme === "drafting") {
    return {
      zenith: "#dfe7f0",
      horizon: "#f5f8fb",
      nadir: "#cdd7e4",
      glow: "#fffaf2",
      glowStrength: 0.34,
      fogColor: "#eaf0f6",
      fogDensity: 0.00052,
    };
  }
  return {
    zenith: "#04070e",
    horizon: "#0e1726",
    nadir: "#03050a",
    glow: "#d99b52",
    glowStrength: 0.16,
    fogColor: "#080f1a",
    fogDensity: 0.00074,
  };
}

/**
 * Creates a smooth inverted atmospheric gradient dome with warm skylight glow
 * and subtle micro-grain dithering (eliminates flat solid background banding).
 */
function createAtmosphereSkyDome(): {
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
} {
  const geo = new THREE.SphereGeometry(2200, 36, 20);
  const p = getSkyPalette("atelier");

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uZenith: { value: new THREE.Color(p.zenith) },
      uHorizon: { value: new THREE.Color(p.horizon) },
      uNadir: { value: new THREE.Color(p.nadir) },
      uGlowColor: { value: new THREE.Color(p.glow) },
      uGlowDir: { value: new THREE.Vector3(0.45, 0.72, 0.52).normalize() },
      uGlowStrength: { value: p.glowStrength },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uNadir;
      uniform vec3 uGlowColor;
      uniform vec3 uGlowDir;
      uniform float uGlowStrength;
      varying vec3 vWorldDir;

      float hash21(vec2 p) {
        p = fract(p * vec2(234.34, 435.345));
        p += dot(p, p + 34.23);
        return fract(p.x * p.y);
      }

      void main() {
        vec3 d = normalize(vWorldDir);
        float y = d.y;
        // Soft atmospheric horizon band
        vec3 sky = y >= 0.0
          ? mix(uHorizon, uZenith, pow(clamp(y, 0.0, 1.0), 0.72))
          : mix(uHorizon, uNadir, pow(clamp(-y, 0.0, 1.0), 0.85));

        // Overhead studio skylight / clerestory softbox glow
        float sun = pow(max(dot(d, uGlowDir), 0.0), 4.2);
        sky += uGlowColor * (sun * uGlowStrength);

        // Subtle opposite horizon bounce for spatial depth
        float bounce = exp(-abs(y + 0.04) * 7.5);
        sky = mix(sky, uHorizon * 1.03, bounce * 0.16);

        // Anti-banding film micro-dither
        float dither = (hash21(gl_FragCoord.xy) - 0.5) * 0.008;
        gl_FragColor = vec4(sky + dither, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "virtual_woodcraft_sky_dome";
  mesh.renderOrder = -10;
  return { mesh, mat };
}

/**
 * Generates subtle procedural butcher-block / quartersawn hardwood bench surface map.
 */
function createWorkbenchSlabTexture(isDark: boolean): THREE.CanvasTexture {
  const w = 1024;
  const h = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  if (isDark) {
    // Deep obsidian basalt-slate bench inlaid with aged bronze stave seams
    ctx.fillStyle = "#0c121b";
    ctx.fillRect(0, 0, w, h);

    const staveCount = 12;
    const staveH = h / staveCount;
    for (let s = 0; s < staveCount; s++) {
      const y0 = s * staveH;
      const toneShift = ((s * 37) % 11) - 5;
      ctx.fillStyle = `rgb(${13 + Math.round(toneShift * 0.5)}, ${18 + Math.round(toneShift * 0.6)}, ${26 + Math.round(toneShift * 0.7)})`;
      ctx.fillRect(0, y0, w, staveH);
      // Whisper-fine aged bronze stave seam
      ctx.fillStyle = "rgba(212, 162, 92, 0.14)";
      ctx.fillRect(0, y0, w, 1.3);
      ctx.fillStyle = "rgba(56, 189, 248, 0.05)";
      ctx.fillRect(0, y0 + 1.5, w, 0.8);
    }
  } else {
    // Warm limestone-vellum drafting surface with balanced reflectance (prevents white blowout)
    const paperGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, w * 0.62);
    paperGrad.addColorStop(0, "#e9e1d5");
    paperGrad.addColorStop(0.56, "#ded5c9");
    paperGrad.addColorStop(1, "#cfc4b6");
    ctx.fillStyle = paperGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle organic paper tooth & microscopic cotton grain
    for (let i = 0; i < 3600; i++) {
      const px = (i * 197.3 + (i % 13) * 41.7) % w;
      const py = (i * 313.7 + (i % 19) * 29.3) % h;
      const isHighlight = i % 3 === 0;
      const alpha = isHighlight ? 0.14 : 0.022 + ((i * 7) % 10) * 0.003;
      ctx.fillStyle = isHighlight
        ? `rgba(255, 255, 255, ${alpha})`
        : `rgba(82, 68, 58, ${alpha})`;
      ctx.fillRect(px, py, (i % 5) === 0 ? 2.6 : 1.5, 1.3);
    }

    // Delicate pale-rag silk fiber flecks
    ctx.strokeStyle = "rgba(72, 58, 49, 0.036)";
    ctx.lineWidth = 0.65;
    for (let i = 0; i < 220; i++) {
      const fx = (i * 251.1) % w;
      const fy = (i * 149.9) % h;
      const ang = ((i * 73) % 360) * (Math.PI / 180);
      const len = 3.5 + (i % 7);
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx + Math.cos(ang) * len, fy + Math.sin(ang) * len);
      ctx.stroke();
    }
  }

  // Radial vignette fade to blend white matte paper sheet softly into horizon fog
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createRadialGradient(w / 2, h / 2, w * 0.22, w / 2, h / 2, w * 0.495);
  mask.addColorStop(0, "rgba(255,255,255,1)");
  mask.addColorStop(0.78, "rgba(255,255,255,0.96)");
  mask.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = "source-over";

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates high-precision Architectural Drafting Protractor + Metric Ruler Disc texture
 * with authentic 4-tier "calidades de línea" (0.75mm heavy cut ring, 0.35mm major axes,
 * 0.18mm minor arcs, 0.10mm hairline grid) and 45° ink-hatched corner compass wedges.
 */
function createProtractorDiscTexture(theme: ResolvedStageTheme): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const cx = size / 2;
  const cy = size / 2;

  ctx.clearRect(0, 0, size, size);

  const ink =
    theme === "atelier"
      ? {
          hair: "rgba(32, 23, 19, 0.13)",
          minor: "rgba(32, 23, 19, 0.34)",
          heavy: "rgba(24, 16, 13, 0.88)",
          accent: "rgba(138, 63, 44, 0.86)",
          hatch: "rgba(28, 20, 16, 0.24)",
          text: "rgba(26, 18, 15, 0.9)",
          discCenter: "rgba(251, 247, 242, 0.12)",
          discEdge: "rgba(232, 223, 214, 0)",
        }
      : theme === "drafting"
      ? {
          hair: "rgba(15, 23, 42, 0.11)",
          minor: "rgba(15, 23, 42, 0.3)",
          heavy: "rgba(11, 18, 30, 0.88)",
          accent: "rgba(2, 102, 168, 0.86)",
          hatch: "rgba(15, 23, 42, 0.2)",
          text: "rgba(11, 18, 30, 0.9)",
          discCenter: "rgba(255, 255, 255, 0.08)",
          discEdge: "rgba(238, 242, 247, 0)",
        }
      : {
          hair: "rgba(125, 211, 252, 0.1)",
          minor: "rgba(125, 211, 252, 0.3)",
          heavy: "rgba(226, 232, 240, 0.76)",
          accent: "rgba(245, 158, 11, 0.85)",
          hatch: "rgba(125, 211, 252, 0.16)",
          text: "rgba(241, 245, 249, 0.82)",
          discCenter: "rgba(14, 24, 38, 0.14)",
          discEdge: "rgba(7, 13, 22, 0)",
        };

  // Intentionally keep the protractor disc interior 100% transparent so no white halo covers the grid or wood grain

  // Concentric astronomical meridian rings (minimal double hairline brass-ink dial)
  ctx.strokeStyle = ink.heavy;
  ctx.lineWidth = 1.45;
  ctx.globalAlpha = 0.58;
  ctx.beginPath();
  ctx.arc(cx, cy, 310, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = ink.accent;
  ctx.lineWidth = 0.95;
  ctx.globalAlpha = 0.42;
  ctx.beginPath();
  ctx.arc(cx, cy, 294, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = ink.minor;
  ctx.lineWidth = 0.75;
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.arc(cx, cy, 326, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Fine 15° astrolabe vernier ticks + diamond cardinal index marks
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const isCardinal = deg % 90 === 0;
    const isMajor = deg % 45 === 0 && !isCardinal;
    const innerR = isCardinal ? 292 : isMajor ? 302 : 306;
    const outerR = isCardinal ? 326 : isMajor ? 318 : 314;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * innerR, cy + Math.sin(rad) * innerR);
    ctx.lineTo(cx + Math.cos(rad) * outerR, cy + Math.sin(rad) * outerR);
    ctx.strokeStyle = isCardinal ? ink.heavy : isMajor ? ink.accent : ink.minor;
    ctx.lineWidth = isCardinal ? 1.45 : isMajor ? 1.05 : 0.75;
    ctx.globalAlpha = isCardinal ? 0.68 : isMajor ? 0.5 : 0.34;
    ctx.stroke();

    if (isCardinal) {
      const dr = 334;
      const dx = cx + Math.cos(rad) * dr;
      const dy = cy + Math.sin(rad) * dr;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.rotate(rad + Math.PI * 0.25);
      ctx.fillStyle = ink.accent;
      ctx.globalAlpha = 0.62;
      ctx.fillRect(-3.2, -3.2, 6.4, 6.4);
      ctx.restore();
    }
  }
  ctx.globalAlpha = 1;

  // Clean faint cardinal crosshair axes
  ctx.strokeStyle = ink.minor;
  ctx.lineWidth = 0.9;
  ctx.globalAlpha = 0.45;
  ctx.beginPath();
  ctx.moveTo(cx - 340, cy);
  ctx.lineTo(cx + 340, cy);
  ctx.moveTo(cx, cy - 340);
  ctx.lineTo(cx, cy + 340);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Minimal end orientation labels
  ctx.fillStyle = ink.text;
  ctx.globalAlpha = 0.68;
  ctx.font = "700 12px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("BOWL −X", cx - 372, cy);
  ctx.fillText("HANDLE +X", cx + 382, cy);
  ctx.globalAlpha = 1;

  // Soft outer radial feather so square plane edge never appears
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createRadialGradient(cx, cy, size * 0.18, cx, cy, size * 0.485);
  mask.addColorStop(0, "rgba(255,255,255,1)");
  mask.addColorStop(0.76, "rgba(255,255,255,0.82)");
  mask.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = mask;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = "source-over";

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createShadowDiscTexture(isDark: boolean): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(w / 2, h / 2, 10, w / 2, h / 2, w / 2);
  if (isDark) {
    grad.addColorStop(0, "rgba(0, 0, 0, 0.72)");
    grad.addColorStop(0.45, "rgba(0, 0, 0, 0.30)");
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
  } else {
    grad.addColorStop(0, "rgba(45, 34, 27, 0.28)");
    grad.addColorStop(0.48, "rgba(59, 49, 45, 0.11)");
    grad.addColorStop(1, "rgba(59, 49, 45, 0)");
  }
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1, 0.48);
  ctx.translate(-w / 2, -h / 2);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDustSpriteTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255, 248, 232, 0.95)");
  grad.addColorStop(0.45, "rgba(255, 236, 200, 0.42)");
  grad.addColorStop(1, "rgba(255, 236, 200, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds the composite off-axis workshop props (brass gauge block, wood sample disc,
 * and low-profile metric stop bar) seated flush on the bench plane well behind the spoon
 * so the central 3D silhouette stays completely unobstructed.
 */
function createWorkshopBenchProps(): {
  group: THREE.Group;
  relicGlowMat: THREE.MeshBasicMaterial;
} {
  const props = new THREE.Group();
  props.name = "virtual_woodcraft_props";

  // 1. Stepped aged-brass meridian setup bar (rear-left edge)
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc89a56,
    roughness: 0.28,
    metalness: 0.88,
  });
  const slateMat = new THREE.MeshStandardMaterial({
    color: 0x262c34,
    roughness: 0.56,
    metalness: 0.32,
  });
  const relicGlowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.82,
    toneMapped: false,
  });

  const setupBarGeo = new THREE.BoxGeometry(66, 3.2, 7.2);
  const setupBar = new THREE.Mesh(setupBarGeo, brassMat);
  setupBar.position.set(-108, 1.6, -126);
  setupBar.rotation.y = 0.08;
  setupBar.castShadow = true;
  props.add(setupBar);

  // Small stepped brass height gauge notch
  const notchGeo = new THREE.BoxGeometry(16, 5.4, 7.2);
  const notch = new THREE.Mesh(notchGeo, brassMat);
  notch.position.set(-125, 2.7, -124.7);
  notch.rotation.y = 0.08;
  props.add(notch);

  // 2. Obsidian & brass astrolabe calibration puck with glowing mineral datum jewel
  const puckGeo = new THREE.CylinderGeometry(16.5, 18.0, 4.0, 32);
  const puck = new THREE.Mesh(puckGeo, slateMat);
  puck.position.set(112, 2.0, -122);
  puck.castShadow = true;
  props.add(puck);

  const puckRimGeo = new THREE.TorusGeometry(13.8, 0.9, 10, 36);
  puckRimGeo.rotateX(Math.PI / 2);
  const puckRim = new THREE.Mesh(puckRimGeo, brassMat);
  puckRim.position.set(112, 4.0, -122);
  props.add(puckRim);

  const innerRingGeo = new THREE.TorusGeometry(7.2, 0.5, 8, 28);
  innerRingGeo.rotateX(Math.PI / 2);
  const innerRing = new THREE.Mesh(innerRingGeo, brassMat);
  innerRing.position.set(112, 4.1, -122);
  props.add(innerRing);

  const coreGeo = new THREE.CylinderGeometry(3.2, 3.2, 0.9, 20);
  const core = new THREE.Mesh(coreGeo, relicGlowMat);
  core.position.set(112, 4.2, -122);
  props.add(core);

  // 3. Machined bronze & slate bench dog pins with recessed collar rings
  const dogGeo = new THREE.CylinderGeometry(4.2, 4.6, 3.0, 18);
  const dogCollarGeo = new THREE.TorusGeometry(4.8, 0.65, 8, 20);
  dogCollarGeo.rotateX(Math.PI / 2);
  const dogPositions: Array<[number, number]> = [
    [-165, -72],
    [165, -72],
    [-165, 72],
    [165, 72],
  ];
  for (const [dx, dz] of dogPositions) {
    const dog = new THREE.Mesh(dogGeo, slateMat);
    dog.position.set(dx, 1.5, dz);
    props.add(dog);
    const collar = new THREE.Mesh(dogCollarGeo, brassMat);
    collar.position.set(dx, 0.9, dz);
    props.add(collar);
  }

  return { group: props, relicGlowMat };
}

/**
 * Generates a soft warm radial light-pool texture cast onto the drafting table directly under the studio lamp.
 */
function createLampPoolTexture(): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const c = size * 0.5;
  // Whisper-soft feathered optical falloff with NO hard white circle or sharp rings
  const grad = ctx.createRadialGradient(c, c, 0, c, c, c);
  grad.addColorStop(0, "rgba(255, 228, 180, 0.42)");
  grad.addColorStop(0.28, "rgba(255, 210, 148, 0.20)");
  grad.addColorStop(0.58, "rgba(238, 182, 112, 0.06)");
  grad.addColorStop(1, "rgba(220, 158, 92, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Builds a minimalist sculptural architectural desk lamp (weighted base, brass pivot joints,
 * slender dual articulated arms, spun conical matte shade, glowing opal diffuser, and subtle
 * fading light cone) seated flush at bench y=0 well off-axis so the spoon remains unobstructed.
 */
function createArchitecturalStudioLamp(lampPoolMesh: THREE.Mesh): {
  group: THREE.Group;
  rig: StudioLampRigHandles;
  shadeMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  diffuserMat: THREE.MeshBasicMaterial;
  pilotMat: THREE.MeshBasicMaterial;
  beamMat: THREE.ShaderMaterial;
  headWorldPos: THREE.Vector3;
} {
  const group = new THREE.Group();
  group.name = "architectural_studio_lamp";

  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0x2a2421,
    roughness: 0.36,
    metalness: 0.54,
    side: THREE.DoubleSide,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xca9c58,
    roughness: 0.22,
    metalness: 0.92,
  });
  const cordMat = new THREE.MeshStandardMaterial({
    color: 0x23201e,
    roughness: 0.92,
    metalness: 0.05,
  });
  const diffuserMat = new THREE.MeshBasicMaterial({
    color: 0xffe9c2,
    toneMapped: false,
  });
  const pilotMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    toneMapped: false,
  });

  const tagLamp = (obj: THREE.Object3D) => {
    obj.traverse((c) => {
      c.userData.isStudioLamp = true;
      c.userData.label = "Astrolabe Workshop Lamp";
      c.userData.actionHint = "Click to open articulated lamp & lighting toolset";
    });
  };

  // Base turret pivot container moved around workbench via azimuth + radius
  const baseGroup = new THREE.Group();
  baseGroup.name = "lamp_base_turret";
  group.add(baseGroup);

  const baseProfile = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(29.5, 0),
    new THREE.Vector2(29.5, 2.2),
    new THREE.Vector2(27.2, 6.2),
    new THREE.Vector2(22.0, 7.6),
    new THREE.Vector2(10.5, 8.2),
    new THREE.Vector2(8.5, 11.4),
    new THREE.Vector2(0, 11.4),
  ];
  const baseMesh = new THREE.Mesh(new THREE.LatheGeometry(baseProfile, 48), shadeMat);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  baseGroup.add(baseMesh);

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 8.8, 5.2, 32), accentMat);
  collar.position.y = 13.6;
  baseGroup.add(collar);

  const baseRingGeo = new THREE.TorusGeometry(23.5, 0.85, 10, 48);
  baseRingGeo.rotateX(Math.PI / 2);
  const baseRing = new THREE.Mesh(baseRingGeo, accentMat);
  baseRing.position.y = 7.6;
  baseGroup.add(baseRing);

  const dial = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.3, 2.8, 20), accentMat);
  dial.position.set(17, 7.8, 10);
  baseGroup.add(dial);

  const pilot = new THREE.Mesh(new THREE.SphereGeometry(1.15, 14, 10), pilotMat);
  pilot.position.set(17, 9.4, 10);
  baseGroup.add(pilot);

  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-18, 4.2, -20),
    new THREE.Vector3(-42, 1.2, -32),
    new THREE.Vector3(-76, 1.0, -24),
  ]);
  const cordMesh = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 20, 0.95, 8, false), cordMat);
  baseGroup.add(cordMesh);

  const turretPosLocal = new THREE.Vector3(0, 15, 0);

  // Lower brass knuckle
  const addKnuckleInto = (parent: THREE.Object3D, radius: number, width: number) => {
    const kGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
    kGeo.rotateX(Math.PI / 2);
    const k = new THREE.Mesh(kGeo, accentMat);
    parent.add(k);
    const capGeo = new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, width + 1.4, 16);
    capGeo.rotateX(Math.PI / 2);
    parent.add(new THREE.Mesh(capGeo, shadeMat));
  };

  // Lower articulated arm pivot (oriented from base toward elbow, unit length = 1 scaled along +Y)
  const lowerArmPivot = new THREE.Group();
  lowerArmPivot.name = "lamp_lower_arm_pivot";
  lowerArmPivot.position.copy(turretPosLocal);
  addKnuckleInto(lowerArmPivot, 4.2, 9.6);

  const lowerArmScaleGroup = new THREE.Group();
  lowerArmPivot.add(lowerArmScaleGroup);

  const lowerRodGeo = new THREE.CylinderGeometry(1.25, 1.25, 1, 14);
  const lowerRodL = new THREE.Mesh(lowerRodGeo, shadeMat);
  lowerRodL.position.set(0, 0.5, 2.7);
  lowerRodL.castShadow = true;
  lowerArmScaleGroup.add(lowerRodL);

  const lowerRodR = new THREE.Mesh(lowerRodGeo, shadeMat);
  lowerRodR.position.set(0, 0.5, -2.7);
  lowerRodR.castShadow = true;
  lowerArmScaleGroup.add(lowerRodR);

  const tieGeo = new THREE.CylinderGeometry(0.65, 0.65, 5.4, 10);
  tieGeo.rotateX(Math.PI / 2);
  for (const t of [0.25, 0.55, 0.82]) {
    const tie = new THREE.Mesh(tieGeo, accentMat);
    tie.position.set(0, t, 0);
    lowerArmScaleGroup.add(tie);
  }
  baseGroup.add(lowerArmPivot);

  // Elbow knuckle + turned brass counterweight (positioned dynamically in benchGroup space)
  const elbowGroup = new THREE.Group();
  elbowGroup.name = "lamp_elbow_joint";
  addKnuckleInto(elbowGroup, 4.8, 10.4);
  const cwRod = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 15, 12), accentMat);
  cwRod.rotation.z = Math.PI / 2;
  cwRod.position.set(-7.5, 0, 0);
  elbowGroup.add(cwRod);
  const cwMass = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 7.6, 28), shadeMat);
  cwMass.rotation.x = Math.PI / 2;
  cwMass.position.set(-15, 0, 0);
  elbowGroup.add(cwMass);
  group.add(elbowGroup);

  // Upper cantilevered boom pivot (oriented from elbow toward shade yoke, unit length = 1 scaled along +Y)
  const upperArmPivot = new THREE.Group();
  upperArmPivot.name = "lamp_upper_arm_pivot";
  const upperArmScaleGroup = new THREE.Group();
  upperArmPivot.add(upperArmScaleGroup);

  const boomGeo = new THREE.CylinderGeometry(1.5, 1.5, 1, 16);
  const boomMesh = new THREE.Mesh(boomGeo, shadeMat);
  boomMesh.position.set(0, 0.5, 0);
  boomMesh.castShadow = true;
  upperArmScaleGroup.add(boomMesh);

  const tensionGeo = new THREE.CylinderGeometry(0.36, 0.36, 1, 10);
  const tensionMesh = new THREE.Mesh(tensionGeo, accentMat);
  tensionMesh.position.set(3.2, 0.5, 0);
  upperArmScaleGroup.add(tensionMesh);
  group.add(upperArmPivot);

  // Gimbal fork & stepped parabolic bronze astrolabe shade
  const headPivot = new THREE.Group();
  headPivot.name = "lamp_head_gimbal";

  const yokeGeo = new THREE.TorusGeometry(10.5, 1.05, 12, 28, Math.PI);
  const yoke = new THREE.Mesh(yokeGeo, accentMat);
  yoke.position.y = 12;
  yoke.rotation.y = Math.PI * 0.25;
  headPivot.add(yoke);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 7.4, 8.8, 32), accentMat);
  chimney.position.y = 13.5;
  headPivot.add(chimney);

  const ventRingGeo = new THREE.TorusGeometry(6.8, 0.52, 10, 32);
  ventRingGeo.rotateX(Math.PI / 2);
  const ventRing = new THREE.Mesh(ventRingGeo, shadeMat);
  ventRing.position.y = 10.6;
  headPivot.add(ventRing);

  const shadeProfile = [
    new THREE.Vector2(6.8, 10.6),
    new THREE.Vector2(9.4, 8.8),
    new THREE.Vector2(13.2, 5.2),
    new THREE.Vector2(15.6, 2.8),
    new THREE.Vector2(20.6, -2.5),
    new THREE.Vector2(25.6, -9.8),
    new THREE.Vector2(27.8, -15.2),
    new THREE.Vector2(27.0, -15.7),
  ];
  const shade = new THREE.Mesh(new THREE.LatheGeometry(shadeProfile, 48), shadeMat);
  shade.castShadow = true;
  headPivot.add(shade);

  const finGeo = new THREE.BoxGeometry(0.95, 11.5, 4.6);
  for (let i = 0; i < 6; i++) {
    const ang = (i / 6) * Math.PI * 2;
    const fin = new THREE.Mesh(finGeo, accentMat);
    fin.position.set(Math.cos(ang) * 14.5, 3.2, Math.sin(ang) * 14.5);
    fin.rotation.y = -ang + Math.PI * 0.5;
    fin.rotation.x = 0.56;
    headPivot.add(fin);
  }

  const armillaryA = new THREE.Mesh(new THREE.TorusGeometry(30.8, 0.58, 10, 56), accentMat);
  armillaryA.position.y = -3.8;
  armillaryA.rotation.x = Math.PI * 0.36;
  armillaryA.rotation.z = 0.24;
  headPivot.add(armillaryA);

  const armillaryB = new THREE.Mesh(new THREE.TorusGeometry(33.2, 0.42, 8, 56), accentMat);
  armillaryB.position.y = -4.2;
  armillaryB.rotation.x = Math.PI * 0.62;
  armillaryB.rotation.y = 0.48;
  headPivot.add(armillaryB);

  const rimGeo = new THREE.TorusGeometry(27.5, 0.78, 12, 56);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, accentMat);
  rim.position.y = -15.2;
  headPivot.add(rim);

  const fresnelRingGeo = new THREE.TorusGeometry(14.5, 0.55, 10, 36);
  fresnelRingGeo.rotateX(Math.PI / 2);
  const fresnelRing = new THREE.Mesh(fresnelRingGeo, accentMat);
  fresnelRing.position.y = -11.4;
  headPivot.add(fresnelRing);

  const diffGeo = new THREE.CircleGeometry(21.0, 36);
  diffGeo.rotateX(Math.PI / 2);
  const diff = new THREE.Mesh(diffGeo, diffuserMat);
  diff.position.y = -10.8;
  headPivot.add(diff);

  const bulbGeo = new THREE.SphereGeometry(6.4, 24, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  const bulb = new THREE.Mesh(bulbGeo, diffuserMat);
  bulb.position.y = -10.4;
  headPivot.add(bulb);

  // Volumetric god-ray cone with optical striations (scaled dynamically with distance & focus)
  const beamBaseHeight = 170;
  const beamGeo = new THREE.CylinderGeometry(24.0, 114, beamBaseHeight, 48, 1, true);
  // Shift cylinder so its top aperture sits at Y=0 and expands toward -Y
  beamGeo.translate(0, -beamBaseHeight * 0.5, 0);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffe4b8) },
      uOpacity: { value: 0.085 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float vert = smoothstep(0.0, 0.72, vUv.y) * (1.0 - smoothstep(0.92, 1.0, vUv.y));
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.65);
        float rays = 0.86 + 0.14 * sin(vUv.x * 56.5486) * sin(vUv.x * 18.8495 + 1.1);
        float a = vert * edge * rays * uOpacity;
        if (a <= 0.002) discard;
        gl_FragColor = vec4(uColor, a);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.y = -15.4;
  headPivot.add(beamMesh);
  group.add(headPivot);

  tagLamp(baseGroup);
  tagLamp(lowerArmPivot);
  tagLamp(elbowGroup);
  tagLamp(upperArmPivot);
  tagLamp(headPivot);
  // Prevent raycast clicks on the wide invisible volumetric light cone
  beamMesh.userData.isStudioLamp = false;
  beamMesh.raycast = () => {};

  const rig: StudioLampRigHandles = {
    baseGroup,
    turretPosLocal,
    lowerArmPivot,
    lowerArmScaleGroup,
    elbowGroup,
    upperArmPivot,
    upperArmScaleGroup,
    headPivot,
    beamMesh,
    beamBaseHeight,
    cordMesh,
    lampPoolMesh,
  };

  const headWorldPos = new THREE.Vector3(-116, 110, -50);
  return { group, rig, shadeMat, accentMat, diffuserMat, pilotMat, beamMat, headWorldPos };
}

/**
 * Builds the complete Smart Virtual Woodcraft procedural backdrop & workbench stage.
 */
export function createVirtualWoodcraftStage(
  maxAnisotropy = 4
): VirtualWoodcraftStageHandles {
  const { mesh: skyDome, mat: skyMat } = createAtmosphereSkyDome();

  const atelierDisc = createProtractorDiscTexture("atelier");
  const draftingDisc = createProtractorDiscTexture("drafting");
  const nightDisc = createProtractorDiscTexture("night_shop");
  const atelierSlab = createWorkbenchSlabTexture(false);
  const darkSlab = createWorkbenchSlabTexture(true);
  const lightShadow = createShadowDiscTexture(false);
  const darkShadow = createShadowDiscTexture(true);
  const dustSprite = createDustSpriteTexture();
  const lampPool = createLampPoolTexture();

  for (const t of [atelierDisc, draftingDisc, nightDisc, atelierSlab, darkSlab, lampPool]) {
    t.anisotropy = maxAnisotropy;
  }

  const benchGroup = new THREE.Group();
  benchGroup.name = "virtual_woodcraft_bench";
  benchGroup.position.y = -24;

  // 1. Subtle laminated butcher-block workbench base plane
  const slabGeo = new THREE.PlaneGeometry(760, 760);
  slabGeo.rotateX(-Math.PI / 2);
  const slabMat = new THREE.MeshStandardMaterial({
    map: atelierSlab,
    roughness: 0.84,
    metalness: 0.04,
    transparent: true,
    opacity: 0.88,
  });
  const slabMesh = new THREE.Mesh(slabGeo, slabMat);
  slabMesh.position.y = -0.6;
  slabMesh.receiveShadow = true;
  benchGroup.add(slabMesh);

  // 1b. Retired fake painted light-pool plane (kept hidden on handle for API compatibility; real RectAreaLight + SpotLight illuminate the slab)
  const lampPoolGeo = new THREE.PlaneGeometry(1, 1);
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: lampPool,
    color: 0xffffff,
    transparent: true,
    depthWrite: false,
    opacity: 0,
  });
  const lampPoolMesh = new THREE.Mesh(lampPoolGeo, lampPoolMat);
  lampPoolMesh.visible = false;
  lampPoolMesh.position.set(0, -100, 0);
  benchGroup.add(lampPoolMesh);

  // 2. Calibrated brass/anodized inlay datum ring seated flush on the bench
  const inlayRingGeo = new THREE.RingGeometry(156, 158.2, 96);
  inlayRingGeo.rotateX(-Math.PI / 2);
  const inlayRingMat = new THREE.MeshStandardMaterial({
    color: 0xb9925c,
    roughness: 0.36,
    metalness: 0.78,
    transparent: true,
    opacity: 0.55,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const inlayRing = new THREE.Mesh(inlayRingGeo, inlayRingMat);
  inlayRing.position.y = -0.25;
  benchGroup.add(inlayRing);

  // 3. Precision protractor & metric scale disc
  const discGeo = new THREE.PlaneGeometry(490, 490);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    map: atelierDisc,
    transparent: true,
    depthWrite: false,
    opacity: 0.94,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const discMesh = new THREE.Mesh(discGeo, discMat);
  discMesh.position.y = 0.05;
  benchGroup.add(discMesh);

  // 4. Live rotating grain-axis reference rails (synced to grainAngleDeg)
  const grainRailGroup = new THREE.Group();
  grainRailGroup.name = "grain_axis_rails";
  grainRailGroup.position.y = 0.32;

  const railPts: number[] = [-154, 0, 0, 154, 0, 0];
  const railGeo = new THREE.BufferGeometry();
  railGeo.setAttribute("position", new THREE.Float32BufferAttribute(railPts, 3));
  const grainRailMat = new THREE.LineBasicMaterial({
    color: 0x9b5b47,
    transparent: true,
    opacity: 0.42,
  });
  grainRailGroup.add(new THREE.LineSegments(railGeo, grainRailMat));

  // Small chevron arrows on the central grain axis line
  const arrowGeo = new THREE.ConeGeometry(3.2, 8.5, 4);
  arrowGeo.rotateZ(-Math.PI / 2);
  const grainArrowMat = new THREE.MeshBasicMaterial({
    color: 0x9b5b47,
    transparent: true,
    opacity: 0.65,
  });
  const arrowR = new THREE.Mesh(arrowGeo, grainArrowMat);
  arrowR.position.set(158, 0.2, 0);
  grainRailGroup.add(arrowR);
  const arrowL = new THREE.Mesh(arrowGeo, grainArrowMat);
  arrowL.rotation.y = Math.PI;
  arrowL.position.set(-158, 0.2, 0);
  grainRailGroup.add(arrowL);
  benchGroup.add(grainRailGroup);

  // 5. Soft contact shadow plane directly beneath the spoon
  const shadowGeo = new THREE.PlaneGeometry(255, 102);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: lightShadow,
    transparent: true,
    depthWrite: false,
    opacity: 0.88,
  });
  const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
  shadowMesh.position.y = 0.48;
  benchGroup.add(shadowMesh);

  // 6. Low-profile grounded ancient-sci-fi calibration props (off-axis perimeter)
  const benchProps = createWorkshopBenchProps();
  const propsGroup = benchProps.group;
  const relicGlowMat = benchProps.relicGlowMat;
  benchGroup.add(propsGroup);

  // 6b. Articulated astrolabe workshop lamp fixture (rear-left off-axis by default)
  const lamp = createArchitecturalStudioLamp(lampPoolMesh);
  const studioLampGroup = lamp.group;
  benchGroup.add(studioLampGroup);

  // 7. Gentle warm workshop sawdust / light-shaft motes
  const moteCount = 96;
  const motePositions = new Float32Array(moteCount * 3);
  for (let i = 0; i < moteCount; i++) {
    // Deterministic seeded-style distribution around the studio volume
    const a = (i * 2.399963) % (Math.PI * 2);
    const r = 70 + ((i * 53) % 290);
    motePositions[i * 3] = Math.cos(a) * r;
    motePositions[i * 3 + 1] = -8 + ((i * 29) % 165);
    motePositions[i * 3 + 2] = Math.sin(a) * r;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
  const dustMat = new THREE.PointsMaterial({
    map: dustSprite,
    size: 4.8,
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
    color: 0xfff0d4,
    sizeAttenuation: true,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  dustPoints.name = "virtual_woodcraft_dust_motes";

  const dispose = () => {
    skyDome.geometry.dispose();
    skyMat.dispose();
    slabGeo.dispose();
    slabMat.dispose();
    inlayRingGeo.dispose();
    inlayRingMat.dispose();
    discGeo.dispose();
    discMat.dispose();
    railGeo.dispose();
    grainRailMat.dispose();
    arrowGeo.dispose();
    grainArrowMat.dispose();
    shadowGeo.dispose();
    shadowMat.dispose();
    dustGeo.dispose();
    dustMat.dispose();
    lampPoolGeo.dispose();
    lampPoolMat.dispose();
    propsGroup.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        const m = child.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m.dispose();
      }
    });
    studioLampGroup.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.geometry.dispose();
        const m = child.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m.dispose();
      }
    });
    atelierDisc.dispose();
    draftingDisc.dispose();
    nightDisc.dispose();
    atelierSlab.dispose();
    darkSlab.dispose();
    lightShadow.dispose();
    darkShadow.dispose();
    dustSprite.dispose();
    lampPool.dispose();
  };

  return {
    skyDome,
    skyMat,
    benchGroup,
    discMesh,
    discMat,
    slabMesh,
    slabMat,
    inlayRingMat,
    shadowMesh,
    shadowMat,
    grainRailGroup,
    grainRailMat,
    grainArrowMat,
    propsGroup,
    studioLampGroup,
    lampRig: lamp.rig,
    lampShadeMat: lamp.shadeMat,
    lampAccentMat: lamp.accentMat,
    lampDiffuserMat: lamp.diffuserMat,
    lampPilotMat: lamp.pilotMat,
    relicGlowMat,
    lampBeamMat: lamp.beamMat,
    lampPoolMat,
    lampPoolMesh,
    lampHeadWorldPos: lamp.headWorldPos,
    dustPoints,
    dustMat,
    textures: {
      atelierDisc,
      draftingDisc,
      nightDisc,
      atelierSlab,
      darkSlab,
      lightShadow,
      darkShadow,
      dustSprite,
      lampPool,
    },
    dispose,
  };
}

/**
 * Applies theme polarity, sky dome gradients, bench slab material, and grain-axis vector angle
 * in place with zero geometry rebuilds.
 */
export function updateVirtualWoodcraftStage(
  handles: VirtualWoodcraftStageHandles,
  scene: THREE.Scene,
  theme: ResolvedStageTheme,
  grainAngleDeg: number,
  showBenchProps = true
): void {
  const sky = getSkyPalette(theme);
  scene.background = new THREE.Color(sky.fogColor);
  scene.fog = new THREE.FogExp2(sky.fogColor, sky.fogDensity);

  handles.skyMat.uniforms.uZenith.value.set(sky.zenith);
  handles.skyMat.uniforms.uHorizon.value.set(sky.horizon);
  handles.skyMat.uniforms.uNadir.value.set(sky.nadir);
  handles.skyMat.uniforms.uGlowColor.value.set(sky.glow);
  handles.skyMat.uniforms.uGlowStrength.value = sky.glowStrength;

  if (theme === "atelier") {
    handles.slabMat.map = handles.textures.atelierSlab;
    handles.slabMat.color.setHex(0xede6dc);
    handles.slabMat.roughness = 0.94;
    handles.slabMat.metalness = 0.0;
    handles.slabMat.opacity = 0.96;
    handles.discMat.map = handles.textures.atelierDisc;
    handles.discMat.opacity = 0.92;
    handles.shadowMat.map = handles.textures.lightShadow;
    handles.shadowMat.opacity = 0.80;
    handles.inlayRingMat.color.setHex(0xb88f59);
    handles.inlayRingMat.opacity = 0.0;
    handles.dustMat.color.setHex(0xffeed6);
    handles.dustMat.opacity = 0.14;
    handles.lampShadeMat.color.setHex(0x2b2420);
    handles.lampAccentMat.color.setHex(0xca9a54);
    handles.lampDiffuserMat.color.setHex(0xffe6ba);
    handles.lampPilotMat.color.setHex(0x0f766e);
    handles.relicGlowMat.color.setHex(0x0f766e);
    handles.lampBeamMat.uniforms.uColor.value.setHex(0xffdfa8);
    handles.lampBeamMat.uniforms.uOpacity.value = 0.045;
    handles.lampPoolMesh.visible = false;
    handles.lampPoolMat.opacity = 0;
    handles.propsGroup.visible = showBenchProps;
  } else if (theme === "drafting") {
    handles.slabMat.map = handles.textures.atelierSlab;
    handles.slabMat.color.setHex(0xe8edf3);
    handles.slabMat.roughness = 0.95;
    handles.slabMat.metalness = 0.0;
    handles.slabMat.opacity = 0.96;
    handles.discMat.map = handles.textures.draftingDisc;
    handles.discMat.opacity = 0.88;
    handles.shadowMat.map = handles.textures.lightShadow;
    handles.shadowMat.opacity = 0.76;
    handles.inlayRingMat.color.setHex(0x64748b);
    handles.inlayRingMat.opacity = 0.0;
    handles.dustMat.color.setHex(0xbae6fd);
    handles.dustMat.opacity = 0.07;
    handles.lampShadeMat.color.setHex(0x334155);
    handles.lampAccentMat.color.setHex(0xc8a46e);
    handles.lampDiffuserMat.color.setHex(0xfff4df);
    handles.lampPilotMat.color.setHex(0x0284c7);
    handles.relicGlowMat.color.setHex(0x0284c7);
    handles.lampBeamMat.uniforms.uColor.value.setHex(0xfff0d2);
    handles.lampBeamMat.uniforms.uOpacity.value = 0.032;
    handles.lampPoolMesh.visible = false;
    handles.lampPoolMat.opacity = 0;
    handles.propsGroup.visible = false;
  } else {
    handles.slabMat.map = handles.textures.darkSlab;
    handles.slabMat.color.setHex(0x233044);
    handles.slabMat.roughness = 0.82;
    handles.slabMat.metalness = 0.08;
    handles.slabMat.opacity = 0.94;
    handles.discMat.map = handles.textures.nightDisc;
    handles.discMat.opacity = 0.94;
    handles.shadowMat.map = handles.textures.darkShadow;
    handles.shadowMat.opacity = 0.90;
    handles.inlayRingMat.color.setHex(0xd99b4e);
    handles.inlayRingMat.opacity = 0.56;
    handles.dustMat.color.setHex(0xfcd992);
    handles.dustMat.opacity = 0.30;
    handles.lampShadeMat.color.setHex(0x1c2129);
    handles.lampAccentMat.color.setHex(0xdba052);
    handles.lampDiffuserMat.color.setHex(0xffd896);
    handles.lampPilotMat.color.setHex(0x22d3ee);
    handles.relicGlowMat.color.setHex(0x22d3ee);
    handles.lampBeamMat.uniforms.uColor.value.setHex(0xffcf87);
    handles.lampBeamMat.uniforms.uOpacity.value = 0.095;
    handles.lampPoolMesh.visible = false;
    handles.lampPoolMat.opacity = 0;
    handles.propsGroup.visible = showBenchProps;
  }

  handles.slabMat.needsUpdate = true;
  handles.discMat.needsUpdate = true;
  handles.shadowMat.needsUpdate = true;

  // Rotate floor grain-axis reference rails to match live Hankinson grain angle
  handles.grainRailGroup.rotation.y = THREE.MathUtils.degToRad(grainAngleDeg);
  const absAngle = Math.abs(grainAngleDeg);
  const railColor =
    absAngle > 18
      ? 0xdc2626
      : absAngle > 6
      ? 0xd97706
      : theme === "atelier"
      ? 0x9b5b47
      : theme === "drafting"
      ? 0x0284c7
      : 0x38bdf8;
  handles.grainRailMat.color.setHex(railColor);
  handles.grainRailMat.opacity = absAngle > 0.5 ? 0.58 : 0.34;
  handles.grainArrowMat.color.setHex(railColor);
  handles.grainArrowMat.opacity = absAngle > 0.5 ? 0.82 : 0.48;
}

const _lampUp = new THREE.Vector3(0, 1, 0);
const _lampDown = new THREE.Vector3(0, -1, 0);

/**
 * Updates the articulated workshop lamp joints, arm lengths, volumetric god-ray cone,
 * caustic bench light pool, and REAL inverse-square physical lighting response in place
 * with zero geometry rebuilds.
 */
export function updateStudioLampRig(
  handles: VirtualWoodcraftStageHandles,
  config: StudioLampConfig | undefined,
  theme: ResolvedStageTheme,
  spotLight: THREE.SpotLight | null,
  relicBounceLight: THREE.PointLight | null,
  tableWarmBounce: THREE.PointLight | null
): LampLiveTelemetry {
  const cfg = { ...DEFAULT_STUDIO_LAMP_CONFIG, ...(config ?? {}) };
  const rig = handles.lampRig;
  const azRad = THREE.MathUtils.degToRad(cfg.baseAzimuthDeg);
  const radial = Math.max(130, Math.min(310, cfg.baseRadiusMm));

  // Base turret position on bench plane (y=0 inside benchGroup, world y=-24)
  const bx = Math.cos(azRad) * radial;
  const bz = Math.sin(azRad) * radial;
  rig.baseGroup.position.set(bx, 0, bz);
  // Orient base so arm plane points inward toward the workbench origin
  const toCenterAngle = Math.atan2(-bz, -bx);
  rig.baseGroup.rotation.y = -toCenterAngle;

  // Lower arm kinematics inside baseGroup local frame (+X points inward toward center)
  const lowerLen = Math.max(60, Math.min(200, cfg.lowerArmLenMm));
  const lowerPitchRad = THREE.MathUtils.degToRad(Math.max(18, Math.min(89, cfg.lowerArmPitchDeg)));
  const lowerDirLocal = new THREE.Vector3(
    Math.cos(lowerPitchRad),
    Math.sin(lowerPitchRad),
    0
  ).normalize();
  rig.lowerArmPivot.position.copy(rig.turretPosLocal);
  rig.lowerArmPivot.quaternion.setFromUnitVectors(_lampUp, lowerDirLocal);
  rig.lowerArmScaleGroup.scale.set(1, lowerLen, 1);

  // Convert elbow position into benchGroup space
  const dirInX = Math.cos(azRad) * -1;
  const dirInZ = Math.sin(azRad) * -1;
  const elbowX = bx + dirInX * lowerDirLocal.x * lowerLen;
  const elbowY = rig.turretPosLocal.y + lowerDirLocal.y * lowerLen;
  const elbowZ = bz + dirInZ * lowerDirLocal.x * lowerLen;
  const elbowPos = new THREE.Vector3(elbowX, elbowY, elbowZ);
  rig.elbowGroup.position.copy(elbowPos);
  rig.elbowGroup.rotation.y = -toCenterAngle;

  // Upper cantilevered arm kinematics
  const upperLen = Math.max(45, Math.min(210, cfg.upperArmLenMm));
  const upperPitchRad = THREE.MathUtils.degToRad(Math.max(-45, Math.min(72, cfg.upperArmPitchDeg)));
  const upperHoriz = Math.cos(upperPitchRad) * upperLen;
  const headX = elbowX + dirInX * upperHoriz;
  const headY = Math.max(48, elbowY + Math.sin(upperPitchRad) * upperLen);
  const headZ = elbowZ + dirInZ * upperHoriz;
  const headPos = new THREE.Vector3(headX, headY, headZ);

  const armVec = new THREE.Vector3().subVectors(headPos, elbowPos);
  const armDist = Math.max(1, armVec.length());
  rig.upperArmPivot.position.copy(elbowPos);
  rig.upperArmPivot.quaternion.setFromUnitVectors(_lampUp, armVec.clone().normalize());
  rig.upperArmScaleGroup.scale.set(1, armDist, 1);

  // Aim target (either auto-centered on the spoon + offsets or free bench target)
  const targetBench = new THREE.Vector3(
    cfg.autoAimSpoon ? cfg.aimTargetX : cfg.aimTargetX,
    cfg.autoAimSpoon ? 22 : 6,
    cfg.autoAimSpoon ? cfg.aimTargetZ : cfg.aimTargetZ
  );
  const aimDir = new THREE.Vector3().subVectors(targetBench, headPos).normalize();
  rig.headPivot.position.copy(headPos);
  rig.headPivot.quaternion.setFromUnitVectors(_lampDown, aimDir);

  // Exact world-space positions (benchGroup sits at y=-24)
  const headWorld = new THREE.Vector3(headPos.x, headPos.y - 24 - 12, headPos.z);
  const targetWorld = new THREE.Vector3(targetBench.x, targetBench.y - 24, targetBench.z);
  handles.lampHeadWorldPos.copy(headWorld);

  // --- REAL PHYSICAL INVERSE-SQUARE LIGHTING RESPONSE (balanced to never clip tabletop white) ---
  const distanceMm = Math.max(72, headWorld.distanceTo(targetWorld));
  const dRef = 185; // nominal hero distance (mm)
  const distRatio = dRef / distanceMm;
  // Smooth physical falloff capped safely so bringing the lamp close doesn't nuke the slab
  const physicalAttenuation = Math.max(0.30, Math.min(1.55, Math.pow(distRatio, 1.35)));
  const dimmer = Math.max(0, Math.min(2.2, cfg.dimmerPct / 100));

  // Color temperature + subtle atmospheric warming as light travels farther
  const effectiveKelvin = Math.max(
    2100,
    Math.min(7000, cfg.colorTempK - Math.max(0, distanceMm - dRef) * 2.2)
  );
  const lightColor = kelvinToColor(effectiveKelvin);

  // Beam focus (0 = wide flood ~44 deg, 100 = tight pin spot ~16 deg) + slight natural spread with distance
  const focus01 = Math.max(0, Math.min(1, cfg.beamFocusPct / 100));
  const baseConeRad = THREE.MathUtils.lerp(0.76, 0.28, focus01);
  const distSpreadRad = Math.max(-0.06, Math.min(0.14, (distanceMm - dRef) * 0.00055));
  const coneAngleRad = Math.max(0.24, Math.min(0.95, baseConeRad + distSpreadRad));

  // Physically balanced intensity by theme polarity (eliminates blown-out white center hotspot)
  const themeBaseSpot =
    theme === "atelier" ? 18500 : theme === "drafting" ? 13500 : 29000;
  const spotIntensity = themeBaseSpot * dimmer * physicalAttenuation;

  // Softness (penumbra) increases with distance & flood setting
  const penumbra = Math.max(
    0.35,
    Math.min(0.98, 0.45 + (1 - focus01) * 0.38 + Math.max(0, distanceMm - 140) * 0.0014)
  );

  if (spotLight) {
    spotLight.position.copy(headWorld);
    spotLight.target.position.copy(targetWorld);
    spotLight.target.updateMatrixWorld();
    spotLight.color.copy(lightColor);
    spotLight.intensity = spotIntensity;
    spotLight.angle = coneAngleRad;
    spotLight.penumbra = penumbra;
    spotLight.distance = Math.max(640, distanceMm * 4.0);
    if (spotLight.castShadow) {
      // Farther light => softer larger penumbra shadows
      spotLight.shadow.radius = Math.max(
        1.5,
        Math.min(7.5, 2.2 + (1 - focus01) * 2.2 + Math.max(0, distanceMm - 150) * 0.015)
      );
    }
  }

  // Update bulb & subtle atmospheric beam cone (kept restrained so grid stays sharp)
  const bulbCol = lightColor.clone().lerp(new THREE.Color(0xffffff), 0.24);
  handles.lampDiffuserMat.color.copy(bulbCol);
  handles.lampBeamMat.uniforms.uColor.value.copy(lightColor);

  const themeBeamBase =
    theme === "atelier" ? 0.042 : theme === "drafting" ? 0.028 : 0.095;
  const beamOpacity = cfg.showBeamCone
    ? themeBeamBase * dimmer * Math.max(0.28, Math.min(1.4, physicalAttenuation)) * cfg.beamConeOpacity
    : 0;
  handles.lampBeamMat.uniforms.uOpacity.value = Math.min(0.22, beamOpacity);
  rig.beamMesh.visible = cfg.showBeamCone && beamOpacity > 0.003;

  const beamLen = Math.max(72, Math.min(340, distanceMm * 1.04));
  const beamSpreadScale = Math.max(0.55, Math.min(1.85, Math.tan(coneAngleRad) / Math.tan(0.45)));
  rig.beamMesh.scale.set(beamSpreadScale, beamLen / rig.beamBaseHeight, beamSpreadScale);

  // Fake painted halo plane stays permanently off — real SpotLight + RectAreaLight softboxes illuminate the deck
  const poolScale = Math.max(0.55, Math.min(2.1, (distanceMm / dRef) * beamSpreadScale));
  rig.lampPoolMesh.visible = false;
  handles.lampPoolMat.opacity = 0;

  // Gentle cool relic accent + broad subtle tabletop bounce (never near-field white clipping)
  const relicScale = Math.max(0, Math.min(2.0, cfg.relicBouncePct / 100));
  if (relicBounceLight) {
    const relicBase = theme === "atelier" ? 2400 : theme === "drafting" ? 1400 : 5800;
    relicBounceLight.intensity = relicBase * relicScale;
  }
  if (tableWarmBounce) {
    const warmBase = theme === "atelier" ? 950 : theme === "drafting" ? 550 : 1600;
    tableWarmBounce.color.copy(lightColor);
    tableWarmBounce.intensity = warmBase * dimmer * Math.max(0.35, Math.min(1.4, physicalAttenuation));
  }

  return {
    distanceMm: Math.round(distanceMm),
    effectiveIntensityPct: Math.round(dimmer * physicalAttenuation * 100),
    coneAngleDeg: Math.round(THREE.MathUtils.radToDeg(coneAngleRad * 2)),
    poolRadiusMm: Math.round(215 * poolScale),
    colorHex: `#${lightColor.getHexString()}`,
  };
}
