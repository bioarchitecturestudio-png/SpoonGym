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

  // Base tone
  ctx.fillStyle = isDark ? "#111824" : "#d9cbbd";
  ctx.fillRect(0, 0, w, h);

  // Subtle horizontal end-to-end bench laminations
  const staveCount = 12;
  const staveH = h / staveCount;
  for (let s = 0; s < staveCount; s++) {
    const y0 = s * staveH;
    const toneShift = ((s * 37) % 11) - 5;
    if (isDark) {
      ctx.fillStyle = `rgb(${16 + Math.round(toneShift * 0.6)}, ${23 + Math.round(toneShift * 0.7)}, ${34 + Math.round(toneShift * 0.9)})`;
    } else {
      ctx.fillStyle = `rgb(${214 + toneShift * 2}, ${199 + toneShift * 2}, ${184 + toneShift * 1.8})`;
    }
    ctx.fillRect(0, y0, w, staveH);

    // Hairline join seam between staves
    ctx.fillStyle = isDark ? "rgba(56, 189, 248, 0.05)" : "rgba(69, 52, 41, 0.14)";
    ctx.fillRect(0, y0, w, 1.5);

    // Organic fine wood fiber lines along X
    for (let i = 0; i < 42; i++) {
      const fy = y0 + ((i * 19 + s * 13) % Math.max(4, Math.floor(staveH - 2)));
      const alpha = isDark ? 0.04 + (i % 4) * 0.015 : 0.05 + (i % 4) * 0.02;
      ctx.strokeStyle = isDark
        ? `rgba(148, 163, 184, ${alpha})`
        : `rgba(92, 68, 52, ${alpha})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      const wave = ((s + i) % 5) * 0.4 + 0.6;
      for (let x = 0; x <= w; x += 64) {
        const dy = Math.sin((x / w) * Math.PI * 2 * wave + i) * 1.8;
        if (x === 0) ctx.moveTo(x, fy + dy);
        else ctx.lineTo(x, fy + dy);
      }
      ctx.stroke();
    }
  }

  // Subtle recessed bench-dog holes grid in the outer margin
  const dogStep = 128;
  for (let x = 64; x < w; x += dogStep) {
    for (let y = 64; y < h; y += dogStep) {
      const dx = x - w / 2;
      const dy = y - h / 2;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > 220 && dist < 440) {
        ctx.beginPath();
        ctx.arc(x, y, 7, 0, Math.PI * 2);
        ctx.fillStyle = isDark ? "rgba(4, 8, 15, 0.68)" : "rgba(74, 57, 46, 0.24)";
        ctx.fill();
        ctx.strokeStyle = isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(255, 255, 255, 0.35)";
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }
  }

  // Radial vignette fade to blend bench slab smoothly into horizon fog
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createRadialGradient(w / 2, h / 2, w * 0.16, w / 2, h / 2, w * 0.49);
  mask.addColorStop(0, "rgba(255,255,255,1)");
  mask.addColorStop(0.68, "rgba(255,255,255,0.88)");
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
 * Generates high-precision Smart Woodcraft Protractor + Metric Ruler Disc texture.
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
          grid: "rgba(59, 49, 45, 0.08)",
          ring: "rgba(59, 49, 45, 0.22)",
          accent: "rgba(155, 91, 71, 0.56)",
          text: "rgba(59, 49, 45, 0.62)",
          discCenter: "rgba(250, 246, 242, 0.52)",
          discEdge: "rgba(232, 223, 214, 0)",
        }
      : theme === "drafting"
      ? {
          grid: "rgba(15, 23, 42, 0.06)",
          ring: "rgba(15, 23, 42, 0.16)",
          accent: "rgba(2, 132, 199, 0.52)",
          text: "rgba(15, 23, 42, 0.56)",
          discCenter: "rgba(255, 255, 255, 0.72)",
          discEdge: "rgba(238, 242, 247, 0)",
        }
      : {
          grid: "rgba(56, 189, 248, 0.075)",
          ring: "rgba(56, 189, 248, 0.2)",
          accent: "rgba(245, 158, 11, 0.6)",
          text: "rgba(226, 232, 240, 0.56)",
          discCenter: "rgba(17, 30, 48, 0.42)",
          discEdge: "rgba(7, 13, 22, 0)",
        };

  // Luminous soft pool at center
  const pool = ctx.createRadialGradient(cx, cy, 10, cx, cy, size * 0.47);
  pool.addColorStop(0, ink.discCenter);
  pool.addColorStop(0.55, ink.discCenter.replace(/[\d.]+\)$/, "0.18)"));
  pool.addColorStop(1, ink.discEdge);
  ctx.fillStyle = pool;
  ctx.fillRect(0, 0, size, size);

  // Subtle orthogonal drafting grid (20mm feel)
  ctx.strokeStyle = ink.grid;
  ctx.lineWidth = 1;
  const step = 32;
  for (let i = 0; i <= size; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(size, i);
    ctx.stroke();
  }

  // Concentric protractor rings
  const rings = [115, 215, 310, 395, 445];
  rings.forEach((r, idx) => {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = idx === 2 ? ink.accent : ink.ring;
    ctx.lineWidth = idx === 2 ? 1.8 : 1;
    if (idx === 3) ctx.setLineDash([5, 7]);
    else ctx.setLineDash([]);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  // Protractor degree ticks & crisp cardinal labels
  ctx.font = "600 13px 'JetBrains Mono', monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isCard = deg % 90 === 0;
    const isMajor = deg % 30 === 0;
    const isMid = deg % 15 === 0;
    const r0 = 310;
    const r1 = isCard ? 336 : isMajor ? 328 : isMid ? 321 : 316;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * r0, cy + Math.sin(rad) * r0);
    ctx.lineTo(cx + Math.cos(rad) * r1, cy + Math.sin(rad) * r1);
    ctx.strokeStyle = isCard || isMajor ? ink.accent : ink.ring;
    ctx.lineWidth = isCard ? 2 : isMajor ? 1.4 : 0.9;
    ctx.stroke();

    if (isMajor && !isCard) {
      const lx = cx + Math.cos(rad) * 348;
      const ly = cy + Math.sin(rad) * 348;
      ctx.fillStyle = ink.text;
      ctx.fillText(`${deg}°`, lx, ly);
    }
  }

  // Metric millimeter datum scale along X axis (spoon length centerline)
  ctx.strokeStyle = ink.accent;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(cx - 430, cy);
  ctx.lineTo(cx + 430, cy);
  ctx.stroke();
  ctx.strokeStyle = ink.ring;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(cx, cy - 430);
  ctx.lineTo(cx, cy + 430);
  ctx.stroke();

  // Linear scale ticks along X axis
  for (let offset = -360; offset <= 360; offset += 24) {
    if (offset === 0) continue;
    const isMajor = offset % 96 === 0;
    const tickH = isMajor ? 11 : 5;
    ctx.beginPath();
    ctx.moveTo(cx + offset, cy - tickH);
    ctx.lineTo(cx + offset, cy + tickH);
    ctx.strokeStyle = isMajor ? ink.accent : ink.ring;
    ctx.lineWidth = isMajor ? 1.5 : 1;
    ctx.stroke();
  }

  // Small cardinal drafting markers
  ctx.fillStyle = ink.text;
  ctx.font = "700 13px 'JetBrains Mono', monospace";
  ctx.fillText("BOWL −X", cx - 375, cy - 22);
  ctx.fillText("HANDLE +X", cx + 365, cy - 22);
  ctx.fillText("0° GRAIN", cx + 190, cy + 20);
  ctx.fillText("90° CROSS", cx, cy - 365);

  // Soft outer radial feather so square plane edge never appears
  ctx.globalCompositeOperation = "destination-in";
  const mask = ctx.createRadialGradient(cx, cy, size * 0.18, cx, cy, size * 0.485);
  mask.addColorStop(0, "rgba(255,255,255,1)");
  mask.addColorStop(0.76, "rgba(255,255,255,0.78)");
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

  for (const t of [atelierDisc, draftingDisc, nightDisc, atelierSlab, darkSlab]) {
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
  benchGroup.add(slabMesh);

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

  const railPts: number[] = [];
  for (let i = -2; i <= 2; i++) {
    const z = i * 24;
    const halfLen = i === 0 ? 154 : 122;
    railPts.push(-halfLen, 0, z, halfLen, 0, z);
  }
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
    propsGroup.traverse((child) => {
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
    handles.slabMat.color.setHex(0xefe6dc);
    handles.slabMat.opacity = 0.88;
    handles.discMat.map = handles.textures.atelierDisc;
    handles.discMat.opacity = 0.94;
    handles.shadowMat.map = handles.textures.lightShadow;
    handles.shadowMat.opacity = 0.82;
    handles.inlayRingMat.color.setHex(0xb88f59);
    handles.inlayRingMat.opacity = 0.56;
    handles.dustMat.color.setHex(0xffeed6);
    handles.dustMat.opacity = 0.34;
    handles.propsGroup.visible = showBenchProps;
  } else if (theme === "drafting") {
    handles.slabMat.map = handles.textures.atelierSlab;
    handles.slabMat.color.setHex(0xf4f7fb);
    handles.slabMat.opacity = 0.22;
    handles.discMat.map = handles.textures.draftingDisc;
    handles.discMat.opacity = 0.95;
    handles.shadowMat.map = handles.textures.lightShadow;
    handles.shadowMat.opacity = 0.78;
    handles.inlayRingMat.color.setHex(0x64748b);
    handles.inlayRingMat.opacity = 0.32;
    handles.dustMat.color.setHex(0xbae6fd);
    handles.dustMat.opacity = 0.16;
    handles.propsGroup.visible = false;
  } else {
    handles.slabMat.map = handles.textures.darkSlab;
    handles.slabMat.color.setHex(0x1f2d42);
    handles.slabMat.opacity = 0.86;
    handles.discMat.map = handles.textures.nightDisc;
    handles.discMat.opacity = 0.92;
    handles.shadowMat.map = handles.textures.darkShadow;
    handles.shadowMat.opacity = 0.88;
    handles.inlayRingMat.color.setHex(0xd97706);
    handles.inlayRingMat.opacity = 0.42;
    handles.dustMat.color.setHex(0xfde68a);
    handles.dustMat.opacity = 0.28;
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
