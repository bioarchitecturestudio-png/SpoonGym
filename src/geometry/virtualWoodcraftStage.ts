import * as THREE from "three";

export type StageBackdropMode = "auto" | "atelier" | "hyper_white" | "void";
export type ResolvedStageTheme = "atelier" | "drafting" | "night_shop";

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
  lampShadeMat: THREE.MeshStandardMaterial;
  lampAccentMat: THREE.MeshStandardMaterial;
  lampDiffuserMat: THREE.MeshBasicMaterial;
  lampBeamMat: THREE.ShaderMaterial;
  lampPoolMat: THREE.MeshBasicMaterial;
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
      zenith: "#d9cfc6",
      horizon: "#f2ebe4",
      nadir: "#c8bcb1",
      glow: "#fff8f0",
      glowStrength: 0.34,
      fogColor: "#e8dfd6",
      fogDensity: 0.00055,
    };
  }
  if (theme === "drafting") {
    return {
      zenith: "#e3eaf2",
      horizon: "#f8fafc",
      nadir: "#d4dde8",
      glow: "#ffffff",
      glowStrength: 0.3,
      fogColor: "#eef2f7",
      fogDensity: 0.00052,
    };
  }
  return {
    zenith: "#050911",
    horizon: "#111a28",
    nadir: "#04070d",
    glow: "#38bdf8",
    glowStrength: 0.12,
    fogColor: "#0a111c",
    fogDensity: 0.00072,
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
    // Deep blueprint matte slate drafting table
    ctx.fillStyle = "#0f1724";
    ctx.fillRect(0, 0, w, h);

    const staveCount = 12;
    const staveH = h / staveCount;
    for (let s = 0; s < staveCount; s++) {
      const y0 = s * staveH;
      const toneShift = ((s * 37) % 11) - 5;
      ctx.fillStyle = `rgb(${15 + Math.round(toneShift * 0.6)}, ${22 + Math.round(toneShift * 0.7)}, ${33 + Math.round(toneShift * 0.9)})`;
      ctx.fillRect(0, y0, w, staveH);
      ctx.fillStyle = "rgba(125, 211, 252, 0.14)";
      ctx.fillRect(0, y0, w, 1.4);
    }
  } else {
    // Luminous White Matte Cotton Drafting Paper (clean, calm cold-press texture)
    const paperGrad = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, w * 0.62);
    paperGrad.addColorStop(0, "#fdfcfa");
    paperGrad.addColorStop(0.58, "#f7f4ef");
    paperGrad.addColorStop(1, "#ece7df");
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
          discCenter: "rgba(251, 247, 242, 0.62)",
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
          discCenter: "rgba(255, 255, 255, 0.78)",
          discEdge: "rgba(238, 242, 247, 0)",
        }
      : {
          hair: "rgba(125, 211, 252, 0.1)",
          minor: "rgba(125, 211, 252, 0.3)",
          heavy: "rgba(226, 232, 240, 0.76)",
          accent: "rgba(245, 158, 11, 0.85)",
          hatch: "rgba(125, 211, 252, 0.16)",
          text: "rgba(241, 245, 249, 0.82)",
          discCenter: "rgba(14, 24, 38, 0.52)",
          discEdge: "rgba(7, 13, 22, 0)",
        };

  // Luminous soft pool at center
  const pool = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.47);
  pool.addColorStop(0, ink.discCenter);
  pool.addColorStop(0.55, ink.discCenter.replace(/[\d.]+\)$/, "0.22)"));
  pool.addColorStop(1, ink.discEdge);
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, size, size);

  // Minimal single datum circle (removed grid, hatched arcs, extra rings & minor ticks)
  ctx.beginPath();
  ctx.arc(cx, cy, 310, 0, Math.PI * 2);
  ctx.strokeStyle = ink.heavy;
  ctx.lineWidth = 1.45;
  ctx.globalAlpha = 0.55;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Clean cardinal degree ticks (0°, 90°, 180°, 270° only)
  for (let deg = 0; deg < 360; deg += 90) {
    const rad = (deg * Math.PI) / 180;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * 300, cy + Math.sin(rad) * 300);
    ctx.lineTo(cx + Math.cos(rad) * 322, cy + Math.sin(rad) * 322);
    ctx.strokeStyle = ink.heavy;
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.6;
    ctx.stroke();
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
function createWorkshopBenchProps(): THREE.Group {
  const props = new THREE.Group();
  props.name = "virtual_woodcraft_props";

  // 1. Recessed satin brass setup bar (rear-left edge)
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xc29b61,
    roughness: 0.34,
    metalness: 0.82,
  });
  const setupBarGeo = new THREE.BoxGeometry(62, 3.2, 6.5);
  const setupBar = new THREE.Mesh(setupBarGeo, brassMat);
  setupBar.position.set(-108, 1.6, -126);
  setupBar.rotation.y = 0.08;
  props.add(setupBar);

  // Small stepped brass height gauge notch
  const notchGeo = new THREE.BoxGeometry(16, 5.2, 6.5);
  const notch = new THREE.Mesh(notchGeo, brassMat);
  notch.position.set(-124, 2.6, -124.7);
  notch.rotation.y = 0.08;
  props.add(notch);

  // 2. Hardwood moisture/swatch calibration puck (rear-right edge)
  const puckBaseMat = new THREE.MeshStandardMaterial({
    color: 0x3b312d,
    roughness: 0.68,
    metalness: 0.12,
  });
  const puckGeo = new THREE.CylinderGeometry(16, 17, 3.5, 28);
  const puck = new THREE.Mesh(puckGeo, puckBaseMat);
  puck.position.set(112, 1.75, -122);
  props.add(puck);

  const puckRimGeo = new THREE.TorusGeometry(13.5, 0.8, 10, 32);
  puckRimGeo.rotateX(Math.PI / 2);
  const puckRim = new THREE.Mesh(puckRimGeo, brassMat);
  puckRim.position.set(112, 3.6, -122);
  props.add(puckRim);

  // 3. Low-profile anodized bench dog pins along perimeter arc
  const dogMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.38,
    metalness: 0.72,
  });
  const dogGeo = new THREE.CylinderGeometry(4.2, 4.2, 2.8, 16);
  const dogPositions: Array<[number, number]> = [
    [-165, -72],
    [165, -72],
    [-165, 72],
    [165, 72],
  ];
  for (const [dx, dz] of dogPositions) {
    const dog = new THREE.Mesh(dogGeo, dogMat);
    dog.position.set(dx, 1.4, dz);
    props.add(dog);
  }

  return props;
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
  const grad = ctx.createRadialGradient(size * 0.5, size * 0.5, 16, size * 0.5, size * 0.5, size * 0.5);
  grad.addColorStop(0, "rgba(255, 246, 224, 0.85)");
  grad.addColorStop(0.32, "rgba(255, 232, 192, 0.42)");
  grad.addColorStop(0.68, "rgba(255, 218, 168, 0.12)");
  grad.addColorStop(1, "rgba(255, 210, 150, 0)");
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
function createArchitecturalStudioLamp(): {
  group: THREE.Group;
  shadeMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  diffuserMat: THREE.MeshBasicMaterial;
  beamMat: THREE.ShaderMaterial;
  headWorldPos: THREE.Vector3;
} {
  const group = new THREE.Group();
  group.name = "architectural_studio_lamp";

  const shadeMat = new THREE.MeshStandardMaterial({
    color: 0x2f2926,
    roughness: 0.42,
    metalness: 0.38,
    side: THREE.DoubleSide,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0xc29b61,
    roughness: 0.26,
    metalness: 0.88,
  });
  const cordMat = new THREE.MeshStandardMaterial({
    color: 0x23201e,
    roughness: 0.92,
    metalness: 0.05,
  });
  const diffuserMat = new THREE.MeshBasicMaterial({
    color: 0xfff0d6,
    toneMapped: false,
  });

  // Base coordinates inside benchGroup (world Y = -24)
  const basePos = new THREE.Vector3(-198, 0, -106);
  const pivotTurretPos = new THREE.Vector3(basePos.x, 15, basePos.z);
  const elbowPos = new THREE.Vector3(-172, 118, -86);
  const headPos = new THREE.Vector3(-116, 134, -50);
  const targetBenchPos = new THREE.Vector3(0, 22, 0);

  // 1. Stepped chamfered weighted base (LatheGeometry for refined industrial-design silhouette)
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
  const baseGeo = new THREE.LatheGeometry(baseProfile, 48);
  const baseMesh = new THREE.Mesh(baseGeo, shadeMat);
  baseMesh.position.set(basePos.x, 0, basePos.z);
  baseMesh.castShadow = true;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Subtle brass rotary collar & switch dial on base
  const collarGeo = new THREE.CylinderGeometry(7.2, 8.8, 5.2, 32);
  const collar = new THREE.Mesh(collarGeo, accentMat);
  collar.position.set(basePos.x, 13.6, basePos.z);
  group.add(collar);

  const dialGeo = new THREE.CylinderGeometry(2.8, 3.0, 2.6, 20);
  const dial = new THREE.Mesh(dialGeo, accentMat);
  dial.position.set(basePos.x + 17, 7.8, basePos.z + 10);
  group.add(dial);

  // Helper to place slim articulated tubular rod between two 3D points
  const addRod = (
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
    mat: THREE.Material
  ) => {
    const dir = new THREE.Vector3().subVectors(b, a);
    const len = dir.length();
    const rodGeo = new THREE.CylinderGeometry(radius, radius, len, 14);
    const rod = new THREE.Mesh(rodGeo, mat);
    rod.position.addVectors(a, b).multiplyScalar(0.5);
    rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
    rod.castShadow = true;
    group.add(rod);
  };

  // Helper to place turned brass pin hinge knuckle
  const addKnuckle = (pos: THREE.Vector3, radius: number, width: number) => {
    const kGeo = new THREE.CylinderGeometry(radius, radius, width, 24);
    kGeo.rotateX(Math.PI / 2);
    const k = new THREE.Mesh(kGeo, accentMat);
    k.position.copy(pos);
    group.add(k);
    const capGeo = new THREE.CylinderGeometry(radius * 0.45, radius * 0.45, width + 1.4, 16);
    capGeo.rotateX(Math.PI / 2);
    const c = new THREE.Mesh(capGeo, shadeMat);
    c.position.copy(pos);
    group.add(c);
  };

  // 2. Twin parallel articulated lower arms + brass tension rod
  const armAxis = new THREE.Vector3(-0.55, 0, 0.84).normalize();
  const armOff = armAxis.clone().multiplyScalar(2.6);
  addRod(pivotTurretPos.clone().add(armOff), elbowPos.clone().add(armOff), 1.28, shadeMat);
  addRod(pivotTurretPos.clone().sub(armOff), elbowPos.clone().sub(armOff), 1.28, shadeMat);

  // Subtle brass tie-bars between twin lower rods
  for (const t of [0.28, 0.68]) {
    const mid = new THREE.Vector3().lerpVectors(pivotTurretPos, elbowPos, t);
    addRod(mid.clone().add(armOff), mid.clone().sub(armOff), 0.72, accentMat);
  }

  // Turned brass counterweight behind base pivot for classic architectural balance
  const backDir = new THREE.Vector3().subVectors(headPos, elbowPos).normalize();
  const cwPos = elbowPos.clone().addScaledVector(backDir, -14).add(new THREE.Vector3(0, -3, 0));
  addRod(elbowPos, cwPos, 1.15, accentMat);
  const cwGeo = new THREE.CylinderGeometry(5.2, 5.2, 7.6, 28);
  cwGeo.rotateZ(Math.PI * 0.5);
  const cwMesh = new THREE.Mesh(cwGeo, shadeMat);
  cwMesh.position.copy(cwPos);
  group.add(cwMesh);

  addKnuckle(pivotTurretPos, 4.0, 9.2);
  addKnuckle(elbowPos, 4.6, 10.0);

  // 3. Upper cantilevered boom arm + slim brass tension wire
  const yokeMount = headPos.clone().add(new THREE.Vector3(0, 18, 0));
  addRod(elbowPos, yokeMount, 1.55, shadeMat);
  const wireStart = elbowPos.clone().add(new THREE.Vector3(0, 5.2, 0));
  const wireEnd = yokeMount.clone().add(new THREE.Vector3(-4, 2.5, 0));
  addRod(wireStart, wireEnd, 0.36, accentMat);

  // 4. Gimbal fork/yoke cradling the spun parabolic shade
  const headPivot = new THREE.Group();
  headPivot.position.copy(headPos);
  const aimDir = new THREE.Vector3().subVectors(targetBenchPos, headPos).normalize();
  headPivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), aimDir);

  // Brass gimbal collar + side stirrup arch
  addKnuckle(new THREE.Vector3(0, 18, 0), 3.4, 7.5);
  const yokeGeo = new THREE.TorusGeometry(10.5, 1.05, 12, 28, Math.PI);
  const yoke = new THREE.Mesh(yokeGeo, accentMat);
  yoke.position.y = 12;
  yoke.rotation.y = Math.PI * 0.25;
  headPivot.add(yoke);

  // Vented cooling chimney cap atop shade
  const chimneyGeo = new THREE.CylinderGeometry(5.6, 7.4, 8.8, 32);
  const chimney = new THREE.Mesh(chimneyGeo, accentMat);
  chimney.position.y = 13.5;
  headPivot.add(chimney);

  const ventRingGeo = new THREE.TorusGeometry(6.8, 0.52, 10, 32);
  ventRingGeo.rotateX(Math.PI / 2);
  const ventRing = new THREE.Mesh(ventRingGeo, shadeMat);
  ventRing.position.y = 10.6;
  headPivot.add(ventRing);

  // Sculptural curved parabolic bell shade (LatheGeometry — zero flat cone look!)
  const shadeProfile = [
    new THREE.Vector2(6.8, 10.2),
    new THREE.Vector2(9.2, 8.6),
    new THREE.Vector2(14.5, 4.2),
    new THREE.Vector2(20.6, -2.5),
    new THREE.Vector2(25.2, -9.8),
    new THREE.Vector2(27.0, -15.2),
    new THREE.Vector2(26.4, -15.6),
  ];
  const shadeGeo = new THREE.LatheGeometry(shadeProfile, 48);
  const shade = new THREE.Mesh(shadeGeo, shadeMat);
  shade.castShadow = true;
  headPivot.add(shade);

  // Rolled brushed-brass bottom lip rim
  const rimGeo = new THREE.TorusGeometry(26.8, 0.68, 12, 56);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, accentMat);
  rim.position.y = -15.2;
  headPivot.add(rim);

  // Subtle recessed warm opal bulb dome & diffuser baffle inside shade
  const diffGeo = new THREE.CircleGeometry(20.5, 36);
  diffGeo.rotateX(Math.PI / 2);
  const diff = new THREE.Mesh(diffGeo, diffuserMat);
  diff.position.y = -10.8;
  headPivot.add(diff);

  const bulbGeo = new THREE.SphereGeometry(5.8, 24, 16, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.5);
  const bulb = new THREE.Mesh(bulbGeo, diffuserMat);
  bulb.position.y = -10.4;
  headPivot.add(bulb);

  // Refined soft volumetric light cone fading gracefully from shade mouth to table
  const beamHeight = 162;
  const beamGeo = new THREE.CylinderGeometry(23.5, 106, beamHeight, 40, 1, true);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(0xffe9c7) },
      uOpacity: { value: 0.065 },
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
        float vert = smoothstep(0.0, 0.72, vUv.y) * (1.0 - smoothstep(0.9, 1.0, vUv.y));
        float edge = pow(abs(dot(normalize(vNormal), normalize(vViewDir))), 1.75);
        float a = vert * edge * uOpacity;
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
  beamMesh.position.y = -15.4 - beamHeight * 0.5;
  headPivot.add(beamMesh);

  group.add(headPivot);

  // 5. Braided textile cord gracefully draping from base rear along the table surface
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(basePos.x - 16, 4.2, basePos.z - 22),
    new THREE.Vector3(basePos.x - 36, 1.2, basePos.z - 42),
    new THREE.Vector3(basePos.x - 72, 1.0, basePos.z - 56),
    new THREE.Vector3(basePos.x - 122, 1.0, basePos.z - 44),
  ]);
  const cordGeo = new THREE.TubeGeometry(cordCurve, 28, 0.95, 8, false);
  const cordMesh = new THREE.Mesh(cordGeo, cordMat);
  group.add(cordMesh);

  // Upper braided jumper loop at the elbow joint
  const elbowCordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(elbowPos.x - 4, elbowPos.y - 10, elbowPos.z - 3),
    new THREE.Vector3(elbowPos.x - 14, elbowPos.y + 4, elbowPos.z - 10),
    new THREE.Vector3(elbowPos.x + 8, elbowPos.y + 14, elbowPos.z + 2),
  ]);
  const elbowCordGeo = new THREE.TubeGeometry(elbowCordCurve, 18, 0.78, 8, false);
  const elbowCord = new THREE.Mesh(elbowCordGeo, cordMat);
  group.add(elbowCord);

  const headWorldPos = new THREE.Vector3(headPos.x, headPos.y - 24 - 12, headPos.z);

  return { group, shadeMat, accentMat, diffuserMat, beamMat, headWorldPos };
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

  // 1b. Focused warm light pool cast on the drafting table under the studio lamp
  const lampPoolGeo = new THREE.PlaneGeometry(430, 360);
  lampPoolGeo.rotateX(-Math.PI / 2);
  const lampPoolMat = new THREE.MeshBasicMaterial({
    map: lampPool,
    color: 0xffe9c7,
    transparent: true,
    depthWrite: false,
    opacity: 0.42,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const lampPoolMesh = new THREE.Mesh(lampPoolGeo, lampPoolMat);
  lampPoolMesh.position.set(-28, 0.02, -14);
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

  // 6. Low-profile grounded workshop reference props (off-axis perimeter)
  const propsGroup = createWorkshopBenchProps();
  benchGroup.add(propsGroup);

  // 6b. Sculptural architectural studio lamp fixture (rear-left off-axis)
  const lamp = createArchitecturalStudioLamp();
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
    lampShadeMat: lamp.shadeMat,
    lampAccentMat: lamp.accentMat,
    lampDiffuserMat: lamp.diffuserMat,
    lampBeamMat: lamp.beamMat,
    lampPoolMat,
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
    handles.slabMat.color.setHex(0xfbf9f6);
    handles.slabMat.roughness = 0.96;
    handles.slabMat.metalness = 0.0;
    handles.slabMat.opacity = 0.96;
    handles.discMat.map = handles.textures.atelierDisc;
    handles.discMat.opacity = 0.92;
    handles.shadowMat.map = handles.textures.lightShadow;
    handles.shadowMat.opacity = 0.72;
    handles.inlayRingMat.color.setHex(0xb88f59);
    handles.inlayRingMat.opacity = 0.0;
    handles.dustMat.color.setHex(0xffeed6);
    handles.dustMat.opacity = 0.16;
    handles.lampShadeMat.color.setHex(0x2f2926);
    handles.lampAccentMat.color.setHex(0xc29b61);
    handles.lampDiffuserMat.color.setHex(0xffeed2);
    handles.lampBeamMat.uniforms.uColor.value.setHex(0xffebc8);
    handles.lampBeamMat.uniforms.uOpacity.value = 0.065;
    handles.lampPoolMat.color.setHex(0xffe8c2);
    handles.lampPoolMat.opacity = 0.42;
    handles.propsGroup.visible = false;
    void showBenchProps;
  } else if (theme === "drafting") {
    handles.slabMat.map = handles.textures.atelierSlab;
    handles.slabMat.color.setHex(0xffffff);
    handles.slabMat.roughness = 0.97;
    handles.slabMat.metalness = 0.0;
    handles.slabMat.opacity = 0.96;
    handles.discMat.map = handles.textures.draftingDisc;
    handles.discMat.opacity = 0.88;
    handles.shadowMat.map = handles.textures.lightShadow;
    handles.shadowMat.opacity = 0.68;
    handles.inlayRingMat.color.setHex(0x64748b);
    handles.inlayRingMat.opacity = 0.0;
    handles.dustMat.color.setHex(0xbae6fd);
    handles.dustMat.opacity = 0.08;
    handles.lampShadeMat.color.setHex(0x334155);
    handles.lampAccentMat.color.setHex(0xcbd5e1);
    handles.lampDiffuserMat.color.setHex(0xfff7ea);
    handles.lampBeamMat.uniforms.uColor.value.setHex(0xfff4e0);
    handles.lampBeamMat.uniforms.uOpacity.value = 0.045;
    handles.lampPoolMat.color.setHex(0xfff3de);
    handles.lampPoolMat.opacity = 0.28;
    handles.propsGroup.visible = false;
  } else {
    handles.slabMat.map = handles.textures.darkSlab;
    handles.slabMat.color.setHex(0x1f2d42);
    handles.slabMat.roughness = 0.86;
    handles.slabMat.metalness = 0.04;
    handles.slabMat.opacity = 0.88;
    handles.discMat.map = handles.textures.nightDisc;
    handles.discMat.opacity = 0.92;
    handles.shadowMat.map = handles.textures.darkShadow;
    handles.shadowMat.opacity = 0.9;
    handles.inlayRingMat.color.setHex(0xd97706);
    handles.inlayRingMat.opacity = 0.42;
    handles.dustMat.color.setHex(0xfde68a);
    handles.dustMat.opacity = 0.28;
    handles.lampShadeMat.color.setHex(0x1e293b);
    handles.lampAccentMat.color.setHex(0xd99b52);
    handles.lampDiffuserMat.color.setHex(0xffe1b0);
    handles.lampBeamMat.uniforms.uColor.value.setHex(0xffd79a);
    handles.lampBeamMat.uniforms.uOpacity.value = 0.14;
    handles.lampPoolMat.color.setHex(0xffcf87);
    handles.lampPoolMat.opacity = 0.36;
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
