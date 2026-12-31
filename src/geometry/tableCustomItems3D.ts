import * as THREE from "three";
import {
  CustomStockItem,
  CustomTableTool,
  DesignParameters,
  SafetyChecklistState,
  StockMachiningProfile,
  TableSetupConfig,
  TableToolKind,
  WorkOffsetOrigin,
} from "../types/design";
import {
  createBrushedMetalTextures,
  createContactShadowTexture,
  createKnurledBrassTextures,
  createMetricScaleTexture,
  createPegboardTextures,
  createProceduralWoodTextures,
  ProceduralSurfaceSet,
  ProceduralWoodTextures,
} from "./studioMaterials";
import { buildBranchBilletSilhouetteGroup } from "./branchBillet3D";
import {
  buildClampScrewZonesGroup,
  getClampConfigFromStock,
} from "./clampScrewZones3D";

interface SharedTableTextures {
  brushedSteel: ProceduralSurfaceSet;
  anodizedDark: ProceduralSurfaceSet;
  anodizedClamp: ProceduralSurfaceSet;
  knurledBrass: ProceduralSurfaceSet;
  walnutWood: ProceduralWoodTextures;
  pegboardLight: ProceduralSurfaceSet;
  pegboardDark: ProceduralSurfaceSet;
  metricScale: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
}

let cachedTableTextures: SharedTableTextures | null = null;

function markShared(tex: THREE.Texture): THREE.Texture {
  tex.userData.sharedCache = true;
  return tex;
}

function getSharedTableTextures(): SharedTableTextures {
  if (cachedTableTextures) return cachedTableTextures;
  const brushedSteel = createBrushedMetalTextures("#d0dae6", 0.16, 0.34);
  const anodizedDark = createBrushedMetalTextures("#212a36", 0.34, 0.56);
  const anodizedClamp = createBrushedMetalTextures("#374454", 0.28, 0.48);
  const knurledBrass = createKnurledBrassTextures("#d6a564");
  const walnutWood = createProceduralWoodTextures("wood_walnut");
  const pegboardLight = createPegboardTextures("#decbb0", "#3a2d22", 0.88);
  const pegboardDark = createPegboardTextures("#26303d", "#0b1118", 0.78);
  const metricScale = createMetricScaleTexture();
  const contactShadow = createContactShadowTexture();

  for (const s of [
    brushedSteel,
    anodizedDark,
    anodizedClamp,
    knurledBrass,
    pegboardLight,
    pegboardDark,
  ]) {
    markShared(s.map);
    markShared(s.bumpMap);
    markShared(s.roughnessMap);
  }
  markShared(walnutWood.map);
  markShared(walnutWood.bumpMap);
  markShared(walnutWood.roughnessMap);
  markShared(metricScale);
  markShared(contactShadow);

  cachedTableTextures = {
    brushedSteel,
    anodizedDark,
    anodizedClamp,
    knurledBrass,
    walnutWood,
    pegboardLight,
    pegboardDark,
    metricScale,
    contactShadow,
  };
  return cachedTableTextures;
}

export interface PegboardSlot {
  tool: CustomTableTool;
  x: number;
  z: number;
  rotationDeg: number;
  slotW: number;
  slotD: number;
}

/**
 * Computes deterministic, zero-overlap grid coordinates for all visible tools
 * arranged neatly on the perforated pegboard array table behind the drafting bed.
 */
export function computePegboardArrayLayout(tools: CustomTableTool[]): {
  slots: PegboardSlot[];
  boardW: number;
  boardD: number;
  boardCenterZ: number;
} {
  const visible = tools.filter((t) => t.visible);
  const cols = Math.min(4, Math.max(1, visible.length));
  const rows = Math.max(1, Math.ceil(visible.length / cols));
  const slotW = 114;
  const slotD = 66;
  const gapX = 16;
  const gapZ = 16;
  const padX = 24;
  const padZ = 22;

  const boardW = cols * slotW + Math.max(0, cols - 1) * gapX + padX * 2;
  const boardD = rows * slotD + Math.max(0, rows - 1) * gapZ + padZ * 2;
  // Sit seamlessly behind the 300mm drafting bed (z <= -150) with a clean 18mm channel
  const boardCenterZ = -150 - 18 - boardD * 0.5;

  const slots: PegboardSlot[] = visible.map((tool, i) => {
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x =
      -boardW * 0.5 + padX + slotW * 0.5 + col * (slotW + gapX);
    const z =
      boardCenterZ -
      boardD * 0.5 +
      padZ +
      slotD * 0.5 +
      row * (slotD + gapZ);
    // Rotate L-shaped machinist square cleanly flat along X so it fits neatly inside its bay
    const rotationDeg = tool.kind === "square" ? 90 : 0;
    return { tool, x, z, rotationDeg, slotW, slotD };
  });

  return { slots, boardW, boardD, boardCenterZ };
}

function makePegSlotLabelSprite(
  label: string,
  isLightStage: boolean,
  isActive: boolean,
  accentHex: number
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 42;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = isActive
      ? `#${accentHex.toString(16).padStart(6, "0")}`
      : isLightStage
      ? "rgba(38, 29, 23, 0.78)"
      : "rgba(226, 232, 240, 0.80)";
    ctx.font = "bold 17px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label.toUpperCase().slice(0, 18), 128, 21);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: true,
    opacity: isActive ? 1.0 : 0.86,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(66, 10.8, 1);
  sprite.renderOrder = 2;
  return sprite;
}

function addContactShadow(
  parent: THREE.Object3D,
  w: number,
  d: number,
  opacity: number,
  shadowTex: THREE.CanvasTexture,
  y = 0.08
): void {
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity,
    depthWrite: false,
  });
  const m = new THREE.Mesh(geo, mat);
  m.position.y = y;
  m.renderOrder = 0;
  parent.add(m);
}

export const ORIGIN_CODES: WorkOffsetOrigin[] = [
  "G54",
  "G55",
  "G56",
  "G57",
  "G58",
  "G59",
];

export const DEFAULT_SAFETY_CHECKLIST: SafetyChecklistState = {
  ppeDust: false,
  clampsChecked: false,
  originZeroed: false,
  colletTorqued: false,
  dryRunClear: false,
};

export const DEFAULT_STOCK_MACHINING: StockMachiningProfile = {
  machineId: "prosumer_leadscrew",
  toolType: "ball_nose",
  toolDiameterMm: 6.35,
  flutes: 2,
  rpm: 16000,
  feedMmMin: 1800,
  stepoverPct: 12,
  passDepthMm: 2.4,
  dustCollectorOn: true,
};

export interface ToolActionMeta {
  title: string;
  hint: string;
  action: "measure" | "cnc" | "mach3" | "sculpt" | "section" | "finish" | "advisor";
}

export function getToolActionMeta(kind: TableToolKind): ToolActionMeta {
  switch (kind) {
    case "caliper":
      return {
        title: "Vernier Caliper",
        hint: "Deploy measuring suite (Telemetry · Section · Notes)",
        action: "measure",
      };
    case "ball_nose":
      return {
        title: "Ball-Nose Mill Set",
        hint: "Open CNC bit, feeds & toolpath setup",
        action: "cnc",
      };
    case "end_mill":
      return {
        title: "End Mill Set",
        hint: "Open CNC roughing bit & stepdown setup",
        action: "cnc",
      };
    case "v_bit":
      return {
        title: "V-Bit Engraving Set",
        hint: "Open CNC detail bit & feeds setup",
        action: "cnc",
      };
    case "dowel_jig":
      return {
        title: "Flip Dowel Jig",
        hint: "Launch Mach3 layer simulation & origin verify",
        action: "mach3",
      };
    case "carving_knife":
      return {
        title: "Sloyd Carving Knife",
        hint: "Toggle 3D sculpt & freeform control points",
        action: "sculpt",
      };
    case "hook_knife":
      return {
        title: "Hook Knife",
        hint: "Toggle bowl carving & sculpt controls",
        action: "sculpt",
      };
    case "square":
      return {
        title: "Machinist Square",
        hint: "Toggle live cross-section blueprint",
        action: "section",
      };
    case "sandpaper_pad":
      return {
        title: "Sanding Block",
        hint: "Open wood finish & surface rendering studio",
        action: "finish",
      };
    case "brass_compass":
      return {
        title: "Brass Compass",
        hint: "Open stress advisor & design optimizer",
        action: "advisor",
      };
  }
}

const WOOD_HEX: Record<string, number> = {
  wood_walnut: 0x5c3d2e,
  wood_cherry: 0x9b543a,
  wood_maple: 0xd9be98,
  wood_olive: 0xa47c48,
  wood_ash: 0xcbb692,
  wood_oak: 0x9d7a54,
  wood_beech: 0xcba682,
  wood_ebony: 0x2a2422,
};

export function getWoodSwatchHex(woodId: string): string {
  const num = WOOD_HEX[woodId] ?? 0x7c5c43;
  return `#${num.toString(16).padStart(6, "0")}`;
}

export function createDefaultTableSetup(
  params: DesignParameters,
  woodId: string = "wood_walnut"
): TableSetupConfig {
  const L = Math.max(120, Math.round((params.overallLength || 220) + 28));
  const W = Math.max(58, Math.round((params.bowlWidth || 48) + 24));
  const T = Math.max(22, Math.round(params.surfacePattern?.cncBlockThicknessMm || 32));

  return {
    deckTheme: "cockpit_alloy",
    showCockpitGrid: true,
    showTelemetryHud: false,
    showCrossSectionHud: false,
    shadeInactiveStocks: true,
    snapToGrid: true,
    crossSectionT: 0.24,
    safetyChecklist: { ...DEFAULT_SAFETY_CHECKLIST },
    stocks: [
      {
        id: "stock_primary",
        name: "Primary Lab Billet",
        woodId,
        lengthMm: L,
        widthMm: W,
        thicknessMm: T,
        offsetX: 0,
        offsetZ: 0,
        rotationDeg: 0,
        isActive: true,
        visible: true,
        originCode: "G54",
        clampStyle: "corner_l",
        machining: {
          machineId: "prosumer_leadscrew",
          toolType: "ball_nose",
          toolDiameterMm: 6.35,
          flutes: 2,
          rpm: 16000,
          feedMmMin: 1800,
          stepoverPct: 12,
          passDepthMm: 2.4,
          dustCollectorOn: true,
        },
      },
    ],
    tools: [
      {
        id: "tool_caliper",
        name: "Vernier Caliper",
        kind: "caliper",
        offsetX: -68,
        offsetZ: W * 0.85 + 54,
        rotationDeg: 6,
        visible: true,
      },
      {
        id: "tool_sloyd",
        name: "Sloyd Carving Knife",
        kind: "carving_knife",
        offsetX: 88,
        offsetZ: W * 0.85 + 48,
        rotationDeg: -18,
        visible: true,
      },
      {
        id: "tool_bits",
        name: "Ball-Nose Mill Set",
        kind: "ball_nose",
        offsetX: L * 0.5 + 58,
        offsetZ: -26,
        rotationDeg: 0,
        visible: true,
      },
      {
        id: "tool_vbit",
        name: "V-Bit Engraving Set",
        kind: "v_bit",
        offsetX: L * 0.5 + 58,
        offsetZ: 28,
        rotationDeg: 0,
        visible: true,
      },
      {
        id: "tool_dowel_jig",
        name: "Flip Dowel Jig",
        kind: "dowel_jig",
        offsetX: -(L * 0.5 + 58),
        offsetZ: -18,
        rotationDeg: 4,
        visible: true,
      },
      {
        id: "tool_hook",
        name: "Hook Knife",
        kind: "hook_knife",
        offsetX: -(L * 0.5 + 54),
        offsetZ: 34,
        rotationDeg: 14,
        visible: true,
      },
      {
        id: "tool_square",
        name: "Machinist Square",
        kind: "square",
        offsetX: L * 0.38,
        offsetZ: -(W * 0.9 + 58),
        rotationDeg: 176,
        visible: true,
      },
      {
        id: "tool_compass",
        name: "Brass Compass",
        kind: "brass_compass",
        offsetX: -(L * 0.38),
        offsetZ: -(W * 0.9 + 58),
        rotationDeg: -14,
        visible: true,
      },
    ],
  };
}

/**
 * Ensures any persisted or historical TableSetupConfig always operates as a
 * single centered stock lab equipped with the bench toolset.
 */
export function normalizeSingleStockTableSetup(
  setup: TableSetupConfig | undefined,
  params: DesignParameters,
  woodId: string = "wood_walnut"
): TableSetupConfig {
  const defaults = createDefaultTableSetup(params, woodId);
  if (!setup) return defaults;
  const primary =
    setup.stocks.find((s) => s.isActive) ??
    setup.stocks[0] ??
    defaults.stocks[0];
  const singleStock: CustomStockItem = {
    ...primary,
    offsetX: Number.isFinite(primary.offsetX) ? primary.offsetX : 0,
    offsetZ: Number.isFinite(primary.offsetZ) ? primary.offsetZ : 0,
    rotationDeg: Number.isFinite(primary.rotationDeg) ? primary.rotationDeg : 0,
    isActive: true,
    visible: true,
    originCode: "G54",
  };
  return {
    ...defaults,
    ...setup,
    stocks: [singleStock],
    tools: setup.tools && setup.tools.length > 0 ? setup.tools : defaults.tools,
  };
}

export function disposeObjectTree(root: THREE.Object3D): void {
  const geos = new Set<THREE.BufferGeometry>();
  const mats = new Set<THREE.Material>();
  const textures = new Set<THREE.Texture>();
  root.traverse((obj) => {
    const g = (obj as THREE.Mesh).geometry;
    if (g) geos.add(g);
    const m = (obj as THREE.Mesh).material;
    const collect = (mat: THREE.Material) => {
      mats.add(mat);
      const anyMat = mat as THREE.MeshStandardMaterial;
      if (anyMat.map && !anyMat.map.userData?.sharedCache) textures.add(anyMat.map);
      if (anyMat.bumpMap && !anyMat.bumpMap.userData?.sharedCache) textures.add(anyMat.bumpMap);
      if (anyMat.roughnessMap && !anyMat.roughnessMap.userData?.sharedCache) textures.add(anyMat.roughnessMap);
    };
    if (Array.isArray(m)) m.forEach(collect);
    else if (m) collect(m);
  });
  geos.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  mats.forEach((m) => m.dispose());
}

/**
 * Adds a true physical multi-thickness ink border ("calidades de línea") on the XZ plane
 * using thin ribbon bars so heavy primary lines genuinely read thicker than secondary lines
 * on every WebGL GPU (bypassing the WebGL 1px lineWidth cap).
 */
function addMultiWeightRectFrame(
  parent: THREE.Object3D,
  w: number,
  d: number,
  y: number,
  primaryHex: number,
  secondaryHex: number,
  primaryWidth: number,
  overrunMm: number,
  primaryOpacity: number,
  secondaryOpacity: number,
  tagAsInteractive = false
): void {
  const pMat = new THREE.MeshBasicMaterial({
    color: primaryHex,
    transparent: true,
    opacity: primaryOpacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const totalW = w;
  const totalD = d;

  const hBarGeo = new THREE.BoxGeometry(totalW, 0.5, primaryWidth);
  const vBarGeo = new THREE.BoxGeometry(primaryWidth, 0.5, totalD);

  const nBar = new THREE.Mesh(hBarGeo, pMat);
  nBar.position.set(0, y, -d * 0.5);
  const sBar = new THREE.Mesh(hBarGeo, pMat);
  sBar.position.set(0, y, d * 0.5);
  const wBar = new THREE.Mesh(vBarGeo, pMat);
  wBar.position.set(-w * 0.5, y, 0);
  const eBar = new THREE.Mesh(vBarGeo, pMat);
  eBar.position.set(w * 0.5, y, 0);

  if (tagAsInteractive) {
    for (const bar of [nBar, sBar, wBar, eBar]) {
      bar.name = "interactive_ink_bar";
    }
  }
  parent.add(nBar, sBar, wBar, eBar);
  void secondaryHex;
  void overrunMm;
  void secondaryOpacity;
}

/**
 * Creates a crisp architectural section-tag plate sprite (double-ruled ink border + datum triangle).
 */
function makeOriginBadgeSprite(
  text: string,
  active: boolean,
  isLightStage: boolean,
  accentHex: number
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 68;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const accentStr = `#${accentHex.toString(16).padStart(6, "0")}`;
    const inkStroke = isLightStage ? "#16110e" : "#e2e8f0";
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const bg = active
      ? isLightStage
        ? "#181310"
        : "#061526"
      : isLightStage
      ? "rgba(248, 244, 239, 0.92)"
      : "rgba(15, 23, 42, 0.82)";

    // Single clean minimal plate tag (no inner double-rule or corner overrun ticks)
    ctx.fillStyle = bg;
    ctx.strokeStyle = active ? inkStroke : isLightStage ? "rgba(43,34,30,0.28)" : "rgba(148,163,184,0.4)";
    ctx.lineWidth = active ? 2.0 : 1.25;
    ctx.beginPath();
    ctx.roundRect(14, 12, 228, 42, 6);
    ctx.fill();
    ctx.stroke();

    if (active) {
      ctx.fillStyle = accentStr;
      ctx.beginPath();
      ctx.arc(32, 33, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = active
      ? "#faf8f5"
      : isLightStage
      ? "#1c1613"
      : "#cbd5e1";
    ctx.font = "bold 22px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, active ? 136 : 128, 34);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    opacity: active ? 0.98 : 0.78,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(active ? 56 : 46, active ? 14.8 : 12.2, 1);
  sprite.renderOrder = 6;
  return sprite;
}

/**
 * Adds a micro XYZ origin triad marking the stock's work-offset datum corner.
 */
function buildOriginTriad(size: number, active: boolean): THREE.Group {
  const g = new THREE.Group();
  const pts: Array<[THREE.Vector3, number]> = [
    [new THREE.Vector3(size, 0, 0), 0xef4444], // X
    [new THREE.Vector3(0, size * 0.85, 0), 0x22c55e], // Y (up)
    [new THREE.Vector3(0, 0, size), 0x3b82f6], // Z
  ];
  for (const [end, color] of pts) {
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      end,
    ]);
    const mat = new THREE.LineBasicMaterial({
      color,
      transparent: true,
      opacity: active ? 0.95 : 0.42,
    });
    g.add(new THREE.Line(geo, mat));
  }
  const dot = new THREE.Mesh(
    new THREE.SphereGeometry(active ? 2.2 : 1.4, 10, 8),
    new THREE.MeshBasicMaterial({
      color: active ? 0x22d3ee : 0x94a3b8,
      transparent: true,
      opacity: active ? 0.95 : 0.55,
    })
  );
  g.add(dot);
  return g;
}

function tagSubtree(
  obj: THREE.Object3D,
  meta: Record<string, string | boolean>
): void {
  Object.assign(obj.userData, meta);
  obj.traverse((child) => {
    Object.assign(child.userData, meta);
  });
}

function buildStockClamps(
  grp: THREE.Group,
  s: CustomStockItem,
  clampMat: THREE.MeshStandardMaterial,
  boltMat: THREE.MeshStandardMaterial,
  rubberMat: THREE.MeshStandardMaterial,
  steelMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshBasicMaterial,
  isLocked: boolean,
  shadowTex: THREE.CanvasTexture
): void {
  const hw = s.lengthMm * 0.5;
  const hd = s.widthMm * 0.5;
  const t = s.thicknessMm;

  if (s.clampStyle === "none") return;

  if (s.clampStyle === "vacuum") {
    const podGeo = new THREE.TorusGeometry(Math.min(12, hd * 0.35), 1.5, 10, 28);
    podGeo.rotateX(Math.PI / 2);
    for (const sx of [-0.55, 0.55]) {
      const pod = new THREE.Mesh(podGeo, accentMat);
      pod.position.set(sx * hw, 1.2, 0);
      grp.add(pod);
    }
    return;
  }

  const barGeo =
    s.clampStyle === "low_profile"
      ? new THREE.BoxGeometry(12, 2.8, 6.4)
      : new THREE.BoxGeometry(17, 4.4, 8.2);
  const topStepGeo =
    s.clampStyle === "low_profile"
      ? new THREE.BoxGeometry(8, 1.2, 5.2)
      : new THREE.BoxGeometry(11.5, 1.5, 6.8);
  const gripPadGeo = new THREE.BoxGeometry(3.2, s.clampStyle === "low_profile" ? 2.4 : 3.2, s.clampStyle === "low_profile" ? 5.6 : 7.0);
  const footGeo = new THREE.BoxGeometry(7.6, Math.max(8, t + 2), 7.8);
  const washerGeo = new THREE.CylinderGeometry(3.6, 3.6, 0.9, 18);
  const thumbNutGeo = new THREE.CylinderGeometry(2.7, 2.7, 3.4, 18);
  const boltStemGeo = new THREE.CylinderGeometry(1.3, 1.3, 4.8, 12);
  const lockRingGeo = new THREE.TorusGeometry(3.3, 0.65, 8, 20);
  lockRingGeo.rotateX(Math.PI / 2);
  const lockRingMat = new THREE.MeshBasicMaterial({
    color: 0xd97706,
    transparent: true,
    opacity: 0.9,
  });

  // Order matches getStockClampBoxes: 0=FL(-1,-1), 1=FR(1,-1), 2=BL(-1,1), 3=BR(1,1)
  const cornerOrder: Array<[number, number]> = [
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ];

  cornerOrder.forEach(([sx, sz], clampId) => {
    const cx = sx * (hw + 1);
    const cz = sz * (hd + 1);
    const cGrp = new THREE.Group();
    cGrp.name = `stock_clamp_${s.id}_${clampId}`;
    cGrp.position.set(cx, s.clampStyle === "low_profile" ? 1.8 : t + 1.5, cz);

    const mat = s.isActive ? clampMat.clone() : clampMat;
    if (s.isActive) {
      mat.userData.baseColor = clampMat.color.getHex();
      mat.userData.clampId = clampId;
    }

    const bar = new THREE.Mesh(barGeo, mat);
    bar.position.set(sx * 3.5, 0, sz * 1.4);
    bar.castShadow = true;
    bar.receiveShadow = true;
    bar.userData.isStockClampMesh = true;
    bar.userData.clampStockId = s.id;
    bar.userData.clampId = clampId;
    cGrp.add(bar);

    const topStep = new THREE.Mesh(topStepGeo, mat);
    topStep.position.set(sx * 5.2, s.clampStyle === "low_profile" ? 1.8 : 2.7, sz * 1.4);
    topStep.castShadow = true;
    cGrp.add(topStep);

    // Rubberized non-marring jaw pad facing the billet
    const grip = new THREE.Mesh(gripPadGeo, rubberMat);
    grip.position.set(sx * -2.2, s.clampStyle === "low_profile" ? -0.2 : -2.6, sz * 1.4);
    cGrp.add(grip);

    const boltX = s.clampStyle === "corner_l" ? sx * 9.0 : sx * 5.2;
    const boltBaseY = s.clampStyle === "corner_l" ? 2.4 : 1.6;

    if (s.clampStyle === "corner_l") {
      const foot = new THREE.Mesh(footGeo, mat);
      foot.position.set(sx * 9.0, -t * 0.5 - 0.3, sz * 1.4);
      foot.castShadow = true;
      foot.receiveShadow = true;
      foot.userData.isStockClampMesh = true;
      foot.userData.clampStockId = s.id;
      foot.userData.clampId = clampId;
      cGrp.add(foot);
    }

    // Flange washer + stainless threaded stud + knurled brass thumbnut
    const washer = new THREE.Mesh(washerGeo, steelMat);
    washer.position.set(boltX, boltBaseY + 0.3, sz * 1.4);
    cGrp.add(washer);

    const stem = new THREE.Mesh(boltStemGeo, steelMat);
    stem.position.set(boltX, boltBaseY + 1.8, sz * 1.4);
    cGrp.add(stem);

    const thumbNut = new THREE.Mesh(thumbNutGeo, boltMat);
    thumbNut.position.set(boltX, boltBaseY + 2.2, sz * 1.4);
    thumbNut.castShadow = true;
    cGrp.add(thumbNut);

    if (isLocked) {
      const lockRing = new THREE.Mesh(lockRingGeo, lockRingMat);
      lockRing.position.set(boltX, boltBaseY + 4.1, sz * 1.4);
      cGrp.add(lockRing);
    }

    // Contact shadow right beneath clamp foot on the table bed
    const sh = new THREE.Group();
    sh.position.set(boltX, s.clampStyle === "low_profile" ? -1.72 : -t - 1.42, sz * 1.4);
    addContactShadow(sh, 19, 17, 0.36, shadowTex, 0);
    cGrp.add(sh);

    // Translucent collision boundary cage (hidden unless intersected or near!)
    if (s.isActive) {
      const zW = s.clampStyle === "low_profile" ? 14 : 22;
      const zH = s.clampStyle === "low_profile" ? 6.5 : Math.max(10, t + 6);
      const zD = s.clampStyle === "low_profile" ? 10 : 12;
      const zGeo = new THREE.BoxGeometry(zW, zH, zD);
      const zMat = new THREE.MeshBasicMaterial({
        color: 0xef4444,
        transparent: true,
        opacity: 0.22,
        depthWrite: false,
      });
      const zMesh = new THREE.Mesh(zGeo, zMat);
      zMesh.name = "clamp_collision_zone";
      zMesh.visible = false;
      zMesh.position.set(
        sx * 5.5,
        s.clampStyle === "low_profile" ? 1.2 : -t * 0.5 + 1.8,
        sz * 1.4
      );
      zMesh.userData.clampStockId = s.id;
      zMesh.userData.clampId = clampId;

      const zEdge = new THREE.LineSegments(
        new THREE.EdgesGeometry(zGeo),
        new THREE.LineBasicMaterial({ color: 0xff4d4d, transparent: true, opacity: 0.92 })
      );
      zEdge.position.copy(zMesh.position);
      zEdge.name = "clamp_collision_edge";
      zEdge.visible = false;
      zEdge.userData.clampStockId = s.id;
      zEdge.userData.clampId = clampId;

      cGrp.add(zMesh);
      cGrp.add(zEdge);
    }

    grp.add(cGrp);
  });
}

function buildToolMesh(
  tool: CustomTableTool,
  steelMat: THREE.MeshStandardMaterial,
  scaleMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  walnutMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
  rubberMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshBasicMaterial,
  accentHex: number,
  inkHex: number,
  isLightStage: boolean,
  shadowTex: THREE.CanvasTexture
): THREE.Group {
  const g = new THREE.Group();
  g.name = `table_tool_${tool.id}`;

  let padW = 72;
  let padD = 36;

  switch (tool.kind) {
    case "caliper": {
      padW = 132;
      padD = 44;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(118, 2.2, 9.6), [
        steelMat,
        steelMat,
        scaleMat,
        steelMat,
        steelMat,
        steelMat,
      ]);
      rail.position.y = 1.1;
      rail.castShadow = true;
      rail.receiveShadow = true;
      g.add(rail);
      // Outer measuring jaws
      const jawA = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.5, 24), steelMat);
      jawA.position.set(-54, 1.25, 10);
      jawA.castShadow = true;
      g.add(jawA);
      const jawB = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.5, 24), steelMat);
      jawB.position.set(-19, 1.25, 10);
      jawB.castShadow = true;
      g.add(jawB);
      // Inner nib jaws (top side)
      const innerA = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 11), steelMat);
      innerA.position.set(-52, 1.1, -8);
      g.add(innerA);
      const innerB = new THREE.Mesh(new THREE.BoxGeometry(4.2, 2.2, 11), steelMat);
      innerB.position.set(-18, 1.1, -8);
      g.add(innerB);
      // Beveled housing + bezel + LCD + knurled thumb wheel
      const readout = new THREE.Mesh(new THREE.BoxGeometry(28, 4.6, 16), darkMat);
      readout.position.set(-5, 3.2, 1.5);
      readout.castShadow = true;
      g.add(readout);
      const bezel = new THREE.Mesh(new THREE.BoxGeometry(21, 0.7, 10.6), steelMat);
      bezel.position.set(-5, 5.55, 1.5);
      g.add(bezel);
      const lcd = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.4, 8.2), accentMat);
      lcd.position.set(-5, 5.95, 1.5);
      g.add(lcd);
      const roller = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 2.8, 16), brassMat);
      roller.position.set(10, 2.6, 9.2);
      g.add(roller);
      break;
    }
    case "carving_knife": {
      padW = 122;
      padD = 28;
      // Contoured octagonal walnut handle + butt cap + knurled bolster ferrule + bevel blade
      const handleBody = new THREE.Mesh(new THREE.CylinderGeometry(6.4, 5.4, 66, 8), walnutMat);
      handleBody.rotation.z = Math.PI / 2;
      handleBody.position.set(-22, 6.2, 0);
      handleBody.castShadow = true;
      g.add(handleBody);
      const butt = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 4.2, 5, 8), walnutMat);
      butt.rotation.z = Math.PI / 2;
      butt.position.set(-57, 6.0, 0);
      g.add(butt);
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.3, 8, 18), brassMat);
      ferrule.rotation.z = Math.PI / 2;
      ferrule.position.set(14, 5.9, 0);
      ferrule.castShadow = true;
      g.add(ferrule);
      const bolsterRing = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.0, 1.4, 18), steelMat);
      bolsterRing.rotation.z = Math.PI / 2;
      bolsterRing.position.set(18.2, 5.9, 0);
      g.add(bolsterRing);
      const bladeShape = new THREE.Shape();
      bladeShape.moveTo(0, -3.8);
      bladeShape.lineTo(38, -2.2);
      bladeShape.lineTo(46, 0.2);
      bladeShape.lineTo(30, 3.6);
      bladeShape.lineTo(0, 3.6);
      bladeShape.closePath();
      const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
        depth: 1.4,
        bevelEnabled: true,
        bevelThickness: 0.45,
        bevelSize: 0.45,
        bevelSegments: 2,
      });
      bladeGeo.rotateX(Math.PI / 2);
      const blade = new THREE.Mesh(bladeGeo, steelMat);
      blade.position.set(18, 6.6, 0);
      blade.castShadow = true;
      g.add(blade);
      break;
    }
    case "hook_knife": {
      padW = 108;
      padD = 36;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 5.1, 62, 8), walnutMat);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(-20, 5.8, 0);
      handle.castShadow = true;
      g.add(handle);
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.2, 7.5, 18), brassMat);
      ferrule.rotation.z = Math.PI / 2;
      ferrule.position.set(13.5, 5.6, 0);
      ferrule.castShadow = true;
      g.add(ferrule);
      const tang = new THREE.Mesh(new THREE.BoxGeometry(11, 1.8, 3.8), steelMat);
      tang.position.set(20, 5.1, 0);
      g.add(tang);
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(13.2, 1.75, 10, 28, Math.PI * 1.18),
        steelMat
      );
      arc.rotation.x = Math.PI / 2;
      arc.position.set(24, 4.4, 4.8);
      arc.castShadow = true;
      g.add(arc);
      break;
    }
    case "end_mill":
    case "ball_nose":
    case "v_bit": {
      padW = 60;
      padD = 36;
      const dockBase = new THREE.Mesh(new THREE.BoxGeometry(48, 8.5, 24), darkMat);
      dockBase.position.y = 4.25;
      dockBase.castShadow = true;
      dockBase.receiveShadow = true;
      g.add(dockBase);
      const dockTop = new THREE.Mesh(new THREE.BoxGeometry(45, 2.2, 21), darkMat);
      dockTop.position.y = 9.6;
      g.add(dockTop);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(48.4, 0.7, 24.4), accentMat);
      trim.position.y = 8.4;
      g.add(trim);
      const xs = [-13, 0, 13];
      for (let i = 0; i < xs.length; i++) {
        const r = i === 0 ? 3.2 : i === 1 ? 2.4 : 1.8;
        // Knurled brass collet collar recessed into tray
        const collar = new THREE.Mesh(new THREE.CylinderGeometry(r + 1.4, r + 1.8, 3.4, 18), brassMat);
        collar.position.set(xs[i], 11.4, 0);
        g.add(collar);
        const shank = new THREE.Mesh(
          new THREE.CylinderGeometry(r, r, 24, 16),
          steelMat
        );
        shank.position.set(xs[i], 22, 0);
        shank.castShadow = true;
        g.add(shank);
        if (tool.kind === "v_bit") {
          const tip = new THREE.Mesh(new THREE.ConeGeometry(r, 6.5, 16), brassMat);
          tip.position.set(xs[i], 37.2, 0);
          g.add(tip);
        } else if (tool.kind === "ball_nose") {
          const tip = new THREE.Mesh(new THREE.SphereGeometry(r, 14, 12), steelMat);
          tip.position.set(xs[i], 34, 0);
          g.add(tip);
        } else {
          const flatRing = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.02, r * 1.02, 4, 16), brassMat);
          flatRing.position.set(xs[i], 32, 0);
          g.add(flatRing);
        }
      }
      break;
    }
    case "dowel_jig": {
      padW = 72;
      padD = 38;
      const block = new THREE.Mesh(new THREE.BoxGeometry(58, 11.5, 24), darkMat);
      block.position.y = 5.75;
      block.castShadow = true;
      block.receiveShadow = true;
      g.add(block);
      const chamferPlate = new THREE.Mesh(new THREE.BoxGeometry(55, 1.4, 21), steelMat);
      chamferPlate.position.y = 11.8;
      g.add(chamferPlate);
      const bushingGeo = new THREE.CylinderGeometry(4.4, 4.4, 13.5, 18);
      const flangeGeo = new THREE.CylinderGeometry(5.6, 5.6, 1.4, 18);
      const boreGeo = new THREE.CylinderGeometry(2.1, 2.1, 14.0, 14);
      for (const x of [-18, 0, 18]) {
        const bush = new THREE.Mesh(bushingGeo, brassMat);
        bush.position.set(x, 6.8, 0);
        bush.castShadow = true;
        g.add(bush);
        const flange = new THREE.Mesh(flangeGeo, brassMat);
        flange.position.set(x, 12.9, 0);
        g.add(flange);
        const bore = new THREE.Mesh(boreGeo, rubberMat);
        bore.position.set(x, 7.0, 0);
        g.add(bore);
      }
      break;
    }
    case "sandpaper_pad": {
      padW = 64;
      padD = 40;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(52, 10, 28), walnutMat);
      pad.position.y = 7.4;
      pad.castShadow = true;
      g.add(pad);
      const foam = new THREE.Mesh(new THREE.BoxGeometry(52.2, 1.4, 28.2), rubberMat);
      foam.position.y = 2.1;
      g.add(foam);
      const grit = new THREE.Mesh(new THREE.BoxGeometry(52.4, 1.4, 28.4), darkMat);
      grit.position.y = 0.7;
      g.add(grit);
      break;
    }
    case "square": {
      padW = 72;
      padD = 88;
      const stock = new THREE.Mesh(new THREE.BoxGeometry(48, 9.2, 12.6), walnutMat);
      stock.position.set(-13, 4.6, -24);
      stock.castShadow = true;
      g.add(stock);
      const heel = new THREE.Mesh(new THREE.BoxGeometry(48.4, 9.4, 2.2), brassMat);
      heel.position.set(-13, 4.6, -17.4);
      g.add(heel);
      for (const rx of [-24, -10, 2]) {
        const rivet = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 9.8, 12), brassMat);
        rivet.position.set(rx, 4.6, -24);
        g.add(rivet);
      }
      const blade = new THREE.Mesh(new THREE.BoxGeometry(11.4, 2.0, 68), [
        steelMat,
        steelMat,
        scaleMat,
        steelMat,
        steelMat,
        steelMat,
      ]);
      blade.position.set(-30, 2.2, 10);
      blade.castShadow = true;
      g.add(blade);
      break;
    }
    case "brass_compass": {
      padW = 74;
      padD = 40;
      const legA = new THREE.Mesh(new THREE.BoxGeometry(54, 2.4, 3.8), brassMat);
      legA.rotation.y = 0.22;
      legA.position.set(24, 2.5, 6);
      legA.castShadow = true;
      g.add(legA);
      const legB = new THREE.Mesh(new THREE.BoxGeometry(54, 2.4, 3.8), brassMat);
      legB.rotation.y = -0.22;
      legB.position.set(24, 2.5, -6);
      legB.castShadow = true;
      g.add(legB);
      const tipA = new THREE.Mesh(new THREE.ConeGeometry(1.4, 8, 10), steelMat);
      tipA.rotation.z = -Math.PI / 2;
      tipA.rotation.y = 0.22;
      tipA.position.set(53, 2.5, 0.2);
      g.add(tipA);
      const tipB = new THREE.Mesh(new THREE.ConeGeometry(1.4, 8, 10), steelMat);
      tipB.rotation.z = -Math.PI / 2;
      tipB.rotation.y = -0.22;
      tipB.position.set(53, 2.5, -0.2);
      g.add(tipB);
      const pivot = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 4.2, 18), darkMat);
      pivot.position.set(0, 2.5, 0);
      pivot.castShadow = true;
      g.add(pivot);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 5.0, 16), brassMat);
      cap.position.set(0, 2.7, 0);
      g.add(cap);
      const screwBar = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 22, 10), steelMat);
      screwBar.rotation.x = Math.PI / 2;
      screwBar.position.set(28, 2.7, 0);
      g.add(screwBar);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 2.8, 2.0, 16), brassMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(28, 2.7, 0);
      g.add(wheel);
      break;
    }
  }

  // Soft ambient-occlusion contact shadow grounding every tool on the table surface
  addContactShadow(g, padW * 1.12, padD * 1.18, isLightStage ? 0.34 : 0.48, shadowTex, 0.08);

  // Subtle single resting outline pad that brightens on hover
  addMultiWeightRectFrame(
    g,
    padW,
    padD,
    0.35,
    inkHex,
    accentHex,
    0.34,
    0,
    isLightStage ? 0.14 : 0.18,
    0,
    true
  );

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(padW, 18, padD),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitBox.position.y = 9;
  g.add(hitBox);

  const meta = getToolActionMeta(tool.kind);
  g.position.set(tool.offsetX, 0, tool.offsetZ);
  g.rotation.y = THREE.MathUtils.degToRad(tool.rotationDeg);

  tagSubtree(g, {
    tableEntityType: "tool",
    entityKey: `tool:${tool.id}`,
    toolId: tool.id,
    toolKind: tool.kind,
    toolAction: meta.action,
    label: meta.title,
    actionHint: meta.hint,
  });

  return g;
}

/**
 * Brightens the outline ring on hovered OR currently active bench tools and stocks.
 * Zero geometry rebuilds required.
 */
export function applyTableHoverHighlight(
  root: THREE.Object3D | null,
  hoveredEntityKey: string | null,
  activeToolActions?: Set<ToolActionMeta["action"]>
): void {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.name === "interactive_outline") {
      const line = obj as THREE.LineSegments;
      const mat = line.material as THREE.LineBasicMaterial | undefined;
      if (!mat) return;
      const isHit = hoveredEntityKey !== null && obj.userData.entityKey === hoveredEntityKey;
      const isActiveStock = obj.userData.isActiveStock === true;
      const isToolActive =
        Boolean(activeToolActions) &&
        typeof obj.userData.toolAction === "string" &&
        activeToolActions!.has(obj.userData.toolAction as ToolActionMeta["action"]);
      mat.opacity = isHit ? 1.0 : isToolActive ? 0.96 : isActiveStock ? 0.92 : 0.56;
    } else if (obj.name === "interactive_ink_bar") {
      const mesh = obj as THREE.Mesh;
      const mat = mesh.material as THREE.MeshBasicMaterial | undefined;
      if (!mat) return;
      const isHit = hoveredEntityKey !== null && obj.userData.entityKey === hoveredEntityKey;
      const isActiveStock = obj.userData.isActiveStock === true;
      const isToolActive =
        Boolean(activeToolActions) &&
        typeof obj.userData.toolAction === "string" &&
        activeToolActions!.has(obj.userData.toolAction as ToolActionMeta["action"]);
      if (mat.userData.baseColor === undefined) {
        mat.userData.baseColor = mat.color.getHex();
      }
      if (mat.userData.activeColor !== undefined && isToolActive) {
        mat.color.setHex(mat.userData.activeColor as number);
      } else {
        mat.color.setHex(mat.userData.baseColor as number);
      }
      mat.opacity = isHit ? 0.96 : isToolActive ? 0.92 : isActiveStock ? 0.72 : 0.16;
    }
  });
}

/**
 * Slides a stock or virtual tool group directly on the table plane without rebuilding geometry.
 */
export function setTableItemLocalPosition(
  root: THREE.Object3D | null,
  entityType: "stock" | "tool",
  id: string,
  offsetX: number,
  offsetZ: number
): void {
  if (!root) return;
  const targetName = entityType === "stock" ? `table_stock_${id}` : `table_tool_${id}`;
  const found = root.getObjectByName(targetName);
  if (found) {
    found.position.x = offsetX;
    found.position.z = offsetZ;
  }
}

/**
 * Updates real-time visual collision tinting and translucent alert boundary cages
 * on the active stock's physical table clamps with zero geometry rebuilds.
 */
export function applyTableClampCollisionVisuals(
  root: THREE.Object3D | null,
  activeStockId: string | null,
  collidingClampIds: number[],
  liveClampState: { clampId: number; state: "intersect" | "near" } | null,
  enabled: boolean
): void {
  if (!root) return;
  const hitSet = new Set(enabled ? collidingClampIds : []);

  root.traverse((obj) => {
    const ud = obj.userData;
    if (ud?.isStockClampMesh && ud.clampStockId === activeStockId) {
      const mat = (obj as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (!mat) return;
      const cid = ud.clampId as number;
      const isLiveHit = enabled && liveClampState?.state === "intersect" && liveClampState.clampId === cid;
      const isLiveNear = enabled && liveClampState?.state === "near" && liveClampState.clampId === cid;
      const isHit = hitSet.has(cid);
      const baseColor = (mat.userData?.baseColor as number | undefined) ?? 0x334155;

      if (isLiveHit) {
        mat.color.setHex(0xff2e2e);
        mat.emissive.setHex(0xb91c1c);
        mat.emissiveIntensity = 0.9;
      } else if (isHit) {
        mat.color.setHex(0xdc2626);
        mat.emissive.setHex(0x7f1d1d);
        mat.emissiveIntensity = 0.55;
      } else if (isLiveNear) {
        mat.color.setHex(0xf59e0b);
        mat.emissive.setHex(0x78350f);
        mat.emissiveIntensity = 0.45;
      } else {
        mat.color.setHex(baseColor);
        mat.emissive.setHex(0x000000);
        mat.emissiveIntensity = 0;
      }
    } else if (
      (obj.name === "clamp_collision_zone" || obj.name === "clamp_collision_edge") &&
      ud?.clampStockId === activeStockId
    ) {
      const cid = ud.clampId as number;
      const isLiveHit = enabled && liveClampState?.state === "intersect" && liveClampState.clampId === cid;
      const isLiveNear = enabled && liveClampState?.state === "near" && liveClampState.clampId === cid;
      const isHit = hitSet.has(cid);
      obj.visible = isLiveHit || isHit || isLiveNear;
      if (obj.visible) {
        const mat = (obj as THREE.Mesh).material as THREE.MeshBasicMaterial | THREE.LineBasicMaterial;
        const colorHex = isLiveHit || isHit ? 0xef4444 : 0xf59e0b;
        mat.color.setHex(colorHex);
        if (obj.name === "clamp_collision_zone") {
          mat.opacity = isLiveHit ? 0.34 : isHit ? 0.2 : 0.14;
        } else {
          mat.opacity = isLiveHit ? 1.0 : 0.85;
        }
      }
    }
  });
}

/**
 * Shows or hides the active stock's physical table clamps without rebuilding the bench group.
 * Prevents duplicate overlapping clamps while the G-code simulator displays its stock-aligned fixture clamps.
 */
export function setActiveStockClampsVisible(
  root: THREE.Object3D | null,
  activeStockId: string | null,
  visible: boolean
): void {
  if (!root || !activeStockId) return;
  const prefix = `stock_clamp_${activeStockId}_`;
  root.traverse((obj) => {
    if (
      obj.userData?.clampContainerStockId === activeStockId ||
      obj.name.startsWith(prefix)
    ) {
      obj.visible = visible;
    }
  });
}

/**
 * Builds the refined sci-fi cockpit hybrid CNC table bed, origin array of persisted custom stocks
 * (with inactive shading & visibility control), clamp fixtures, and clickable virtual bench tools.
 */
export function createTableCustomItemsGroup(
  tableSetup: TableSetupConfig,
  tableY: number,
  isLightStage: boolean,
  isWarmMineral: boolean,
  activeToolActions?: Set<ToolActionMeta["action"]>
): THREE.Group {
  const root = new THREE.Group();
  root.name = "spoongym_cockpit_table_bay";
  root.position.y = tableY;

  const isCockpit = tableSetup.deckTheme === "cockpit_alloy";
  const isAtelier = tableSetup.deckTheme === "atelier_wood";
  const accentHex = isCockpit
    ? isLightStage
      ? 0x0284c7
      : 0x22d3ee
    : isAtelier
    ? 0xb88f59
    : isLightStage
    ? 0x0f766e
    : 0x38bdf8;

  const tex = getSharedTableTextures();

  const accentMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: isLightStage ? 0.62 : 0.78,
  });
  const clampMat = new THREE.MeshStandardMaterial({
    color: isCockpit ? 0xffffff : isWarmMineral ? 0xe5d8d0 : 0xdce4ee,
    map: tex.anodizedClamp.map,
    bumpMap: tex.anodizedClamp.bumpMap,
    bumpScale: 0.14,
    roughnessMap: tex.anodizedClamp.roughnessMap,
    roughness: 1.0,
    metalness: 0.84,
  });
  const dimClampMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.58,
    metalness: 0.4,
    transparent: true,
    opacity: 0.45,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.brushedSteel.map,
    bumpMap: tex.brushedSteel.bumpMap,
    bumpScale: 0.12,
    roughnessMap: tex.brushedSteel.roughnessMap,
    roughness: 1.0,
    metalness: 0.92,
  });
  const scaleMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.metricScale,
    bumpMap: tex.brushedSteel.bumpMap,
    bumpScale: 0.08,
    roughnessMap: tex.brushedSteel.roughnessMap,
    roughness: 0.95,
    metalness: 0.86,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: isCockpit ? 0xffffff : 0xebe4de,
    map: tex.anodizedDark.map,
    bumpMap: tex.anodizedDark.bumpMap,
    bumpScale: 0.16,
    roughnessMap: tex.anodizedDark.roughnessMap,
    roughness: 1.0,
    metalness: 0.7,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.walnutWood.map,
    bumpMap: tex.walnutWood.bumpMap,
    bumpScale: 0.35,
    roughnessMap: tex.walnutWood.roughnessMap,
    roughness: 1.0,
    metalness: 0.04,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: tex.knurledBrass.map,
    bumpMap: tex.knurledBrass.bumpMap,
    bumpScale: 0.32,
    roughnessMap: tex.knurledBrass.roughnessMap,
    roughness: 1.0,
    metalness: 0.9,
  });
  const rubberMat = new THREE.MeshStandardMaterial({
    color: 0x1a1c20,
    roughness: 0.94,
    metalness: 0.02,
  });

  const inkHex = isLightStage ? (isWarmMineral ? 0x1c1310 : 0x0f172a) : 0xe2e8f0;

  // 1. Architectural Ink Drafting Bed Frame (double-line T-slots, heavy ink perimeter bars, corner overruns)
  if (tableSetup.showCockpitGrid) {
    const bedW = 460;
    const bedD = 300;

    // Pure white matte cotton-paper drafting sheet inside the table bed (no grid lines)
    if (isLightStage) {
      const sheetCanvas = document.createElement("canvas");
      sheetCanvas.width = 512;
      sheetCanvas.height = 512;
      const sctx = sheetCanvas.getContext("2d")!;
      sctx.fillStyle = isAtelier ? "#e7dfd4" : "#e3e8ef";
      sctx.fillRect(0, 0, 512, 512);
      // Soft matte cotton-rag tooth specks only
      for (let i = 0; i < 2000; i++) {
        const px = (i * 173.7 + (i % 11) * 37.3) % 512;
        const py = (i * 293.1 + (i % 17) * 19.7) % 512;
        sctx.fillStyle = i % 3 === 0 ? "rgba(255,255,255,0.16)" : "rgba(78,64,54,0.036)";
        sctx.fillRect(px, py, 1.6, 1.3);
      }
      const sheetTex = new THREE.CanvasTexture(sheetCanvas);
      sheetTex.colorSpace = THREE.SRGBColorSpace;
      sheetTex.wrapS = THREE.RepeatWrapping;
      sheetTex.wrapT = THREE.RepeatWrapping;
      sheetTex.repeat.set(1.5, 1.0);
      sheetTex.anisotropy = 4;

      const sheetGeo = new THREE.PlaneGeometry(bedW - 2, bedD - 2);
      sheetGeo.rotateX(-Math.PI / 2);
      const sheetMat = new THREE.MeshStandardMaterial({
        map: sheetTex,
        color: isAtelier ? 0xf2ebe2 : 0xedf1f6,
        roughness: 0.96,
        metalness: 0.0,
        transparent: true,
        opacity: 0.62,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const sheetMesh = new THREE.Mesh(sheetGeo, sheetMat);
      sheetMesh.position.y = 0.12;
      sheetMesh.renderOrder = 0;
      sheetMesh.receiveShadow = true;
      root.add(sheetMesh);
    }

    // Single clean outer bed border
    addMultiWeightRectFrame(
      root,
      bedW,
      bedD,
      0.55,
      inkHex,
      accentHex,
      0.52,
      0,
      isLightStage ? 0.44 : 0.36,
      0
    );

    // Subtle minimal T-slot rails (no double-edge wireframes)
    const slotCount = 5;
    const slotMat = new THREE.MeshStandardMaterial({
      color: isCockpit
        ? isLightStage
          ? 0x94a3b8
          : 0x334155
        : isAtelier
        ? 0x8f7f73
        : 0x475569,
      roughness: 0.88,
      metalness: isLightStage ? 0.06 : 0.45,
      transparent: true,
      opacity: isLightStage ? 0.22 : 0.52,
    });
    const slotGeo = new THREE.BoxGeometry(bedW - 24, 0.55, 1.8);
    for (let i = 0; i < slotCount; i++) {
      const z = -bedD * 0.4 + (i / (slotCount - 1)) * bedD * 0.8;
      const bar = new THREE.Mesh(slotGeo, slotMat);
      bar.position.set(0, 0.35, z);
      root.add(bar);
    }
  }

  // 2. Origin Array of Custom Wood Stocks (architectural section hatch, bold ink borders, clickable)
  const shadeInactive = tableSetup.shadeInactiveStocks !== false;
  tableSetup.stocks.forEach((s, idx) => {
    if (s.visible === false) return;

    const originCode = s.originCode ?? ORIGIN_CODES[idx % ORIGIN_CODES.length];
    const sGrp = new THREE.Group();
    sGrp.name = `table_stock_${s.id}`;
    sGrp.position.set(s.offsetX, 0, s.offsetZ);
    sGrp.rotation.y = THREE.MathUtils.degToRad(s.rotationDeg);

    const rawHex = WOOD_HEX[s.woodId] ?? 0x7c5c43;
    const baseColor = new THREE.Color(rawHex);
    if (!s.isActive && shadeInactive) {
      baseColor.lerp(new THREE.Color(isLightStage ? 0x9c8e84 : 0x1e293b), 0.52);
    }

    // Subtle wood-grained translucent stock block so the hero spoon reads clearly inside the billet
    const stockGeo = new THREE.BoxGeometry(s.lengthMm, s.thicknessMm, s.widthMm);
    const stockMat = new THREE.MeshStandardMaterial({
      color: s.isActive ? baseColor : baseColor,
      map: tex.walnutWood.map,
      bumpMap: tex.walnutWood.bumpMap,
      bumpScale: 0.22,
      roughness: s.isActive ? 0.88 : 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: s.isActive
        ? isLightStage
          ? 0.11
          : 0.16
        : shadeInactive
        ? isLightStage
          ? 0.34
          : 0.36
        : 0.78,
      depthWrite: !s.isActive && !shadeInactive,
    });
    const stockMesh = new THREE.Mesh(stockGeo, stockMat);
    stockMesh.position.y = s.thicknessMm * 0.5;
    stockMesh.receiveShadow = true;
    stockMesh.castShadow = false;
    sGrp.add(stockMesh);

    // Semi-transparent scanned/parametric raw branch billet silhouette & fit rings
    if (s.branchScan) {
      const branchGrp = buildBranchBilletSilhouetteGroup(
        s.branchScan,
        s.lengthMm,
        s.thicknessMm,
        isLightStage,
        false
      );
      sGrp.add(branchGrp);
    }

    // Soft contact AO shadow grounding the stock billet to the drafting bed
    addContactShadow(
      sGrp,
      s.lengthMm * 1.12,
      s.widthMm * 1.24,
      isLightStage ? 0.24 : 0.38,
      tex.contactShadow,
      0.06
    );

    // Single clean stock volume edge
    const edgesGeo = new THREE.EdgesGeometry(stockGeo);
    const edgesMat = new THREE.LineBasicMaterial({
      color: s.isActive ? inkHex : isLightStage ? 0x5c4f49 : 0x64748b,
      transparent: true,
      opacity: s.isActive ? 0.48 : shadeInactive ? 0.22 : 0.4,
    });
    const edges = new THREE.LineSegments(edgesGeo, edgesMat);
    edges.name = "interactive_outline";
    edges.position.y = s.thicknessMm * 0.5;
    sGrp.add(edges);

    // Single crisp floor footprint border on active stock only
    addMultiWeightRectFrame(
      sGrp,
      s.lengthMm + 6,
      s.widthMm + 6,
      0.7,
      s.isActive ? inkHex : isLightStage ? 0x5c4f49 : 0x475569,
      accentHex,
      s.isActive ? 0.48 : 0.28,
      0,
      s.isActive ? 0.54 : 0.14,
      0,
      true
    );

    // Work-offset origin triad (bottom-left datum corner) + minimal tag
    const triad = buildOriginTriad(s.isActive ? 20 : 12, s.isActive);
    triad.position.set(-s.lengthMm * 0.5, s.thicknessMm + 0.6, s.widthMm * 0.5);
    sGrp.add(triad);

    const isLocked = Boolean(s.locked || tableSetup.lockStocksAndClamps);
    const badgeLabel = s.isActive
      ? `${originCode} · ACTIVE${isLocked ? " · LOCKED" : ""}`
      : isLocked
      ? `${originCode} · LOCKED`
      : originCode;
    const badge = makeOriginBadgeSprite(
      badgeLabel,
      s.isActive,
      isLightStage,
      accentHex
    );
    badge.position.set(-s.lengthMm * 0.5 + 16, s.thicknessMm + 11.5, s.widthMm * 0.5 + 2);
    sGrp.add(badge);

    // Machined clamps with knurled brass thumbnuts, grip pads, and lock ring indicators
    const clampContainer = new THREE.Group();
    clampContainer.name = `stock_clamps_container_${s.id}`;
    clampContainer.userData.clampContainerStockId = s.id;
    const clampCfg = getClampConfigFromStock(s);
    if (s.clampStyle === "corner_l" && clampCfg) {
      const plyLClamps = buildClampScrewZonesGroup(
        s.lengthMm,
        s.widthMm,
        s.thicknessMm,
        clampCfg,
        false,
        {
          showCoordLabels: clampCfg.showHoleCoords !== false,
          isLightStage,
        }
      );
      clampContainer.add(plyLClamps);
    } else {
      buildStockClamps(
        clampContainer,
        s,
        s.isActive || !shadeInactive ? clampMat : dimClampMat,
        brassMat,
        rubberMat,
        steelMat,
        accentMat,
        isLocked,
        tex.contactShadow
      );
    }
    sGrp.add(clampContainer);

    const bitSummary = s.machining
      ? `${s.machining.toolDiameterMm}mm ${s.machining.toolType.replace("_", " ")}`
      : "Default bit";
    tagSubtree(sGrp, {
      tableEntityType: "stock",
      smartTagType: "stock",
      entityKey: `stock:${s.id}`,
      stockId: s.id,
      isActiveStock: s.isActive,
      isLocked,
      label: `${originCode} · ${s.name}${isLocked ? " (Locked)" : ""}`,
      actionHint: isLocked
        ? "Stock & clamps locked · Unlock to reposition"
        : s.isActive
        ? `Active stock (${bitSummary})`
        : `Click to activate ${originCode} · ${bitSummary}`,
    });
    // Tag physical clamp meshes specifically so emergent hover tags distinguish Clamps vs Stock
    const clampName =
      s.clampStyle === "corner_l" && clampCfg
        ? `4-Pt L-Clamp (${clampCfg.plywoodThicknessMm}mm Ply${clampCfg.cylindricalBark ? " · Bark" : ""})`
        : s.clampStyle === "corner_l"
        ? "Corner L-Clamp"
        : s.clampStyle === "low_profile"
        ? "Low-Profile Toe Clamp"
        : s.clampStyle === "vacuum"
        ? "Vacuum Pod"
        : "Clamp";
    clampContainer.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.userData.smartTagType = "clamp";
        obj.userData.entityKey = `clamp:${s.id}`;
        obj.userData.clampStyleLabel = clampName;
        obj.userData.label = `${clampName} · ${originCode}${isLocked ? " (Locked)" : ""}`;
        obj.userData.actionHint = isLocked
          ? "Locked · Click to manage Clamps & Stock"
          : "Click to adjust clamp style, lock & clearance";
      }
    });

    root.add(sGrp);
  });

  // 3. Interactive Virtual Table Toolset — either free around the bench OR racked on the Pegboard Array Table
  const isPegboard = tableSetup.toolLayoutMode === "pegboard";

  if (isPegboard) {
    const layout = computePegboardArrayLayout(tableSetup.tools);
    const pegGroup = new THREE.Group();
    pegGroup.name = "spoongym_pegboard_array_table";
    const deckH = 6.2;

    // Perforated pegboard top surface
    const pegTex = isLightStage ? tex.pegboardLight : tex.pegboardDark;
    const pegMat = new THREE.MeshStandardMaterial({
      color: isAtelier ? 0xf6efe6 : 0xffffff,
      map: pegTex.map,
      bumpMap: pegTex.bumpMap,
      bumpScale: 0.42,
      roughnessMap: pegTex.roughnessMap,
      roughness: 1.0,
      metalness: isLightStage ? 0.04 : 0.22,
    });
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(layout.boardW, deckH, layout.boardD),
      pegMat
    );
    board.position.set(0, deckH * 0.5, layout.boardCenterZ);
    board.receiveShadow = true;
    board.castShadow = true;
    pegGroup.add(board);

    // Chamfered perimeter rails + brushed aluminum corner brackets
    const railThick = 4.6;
    const railH = deckH + 1.8;
    const hRailGeo = new THREE.BoxGeometry(layout.boardW + railThick * 2, railH, railThick);
    const vRailGeo = new THREE.BoxGeometry(railThick, railH, layout.boardD);
    const northRail = new THREE.Mesh(hRailGeo, darkMat);
    northRail.position.set(0, railH * 0.5, layout.boardCenterZ - layout.boardD * 0.5 - railThick * 0.5);
    const southRail = new THREE.Mesh(hRailGeo, darkMat);
    southRail.position.set(0, railH * 0.5, layout.boardCenterZ + layout.boardD * 0.5 + railThick * 0.5);
    const westRail = new THREE.Mesh(vRailGeo, darkMat);
    westRail.position.set(-layout.boardW * 0.5 - railThick * 0.5, railH * 0.5, layout.boardCenterZ);
    const eastRail = new THREE.Mesh(vRailGeo, darkMat);
    eastRail.position.set(layout.boardW * 0.5 + railThick * 0.5, railH * 0.5, layout.boardCenterZ);
    pegGroup.add(northRail, southRail, westRail, eastRail);

    // Corner steel fasteners
    const boltGeo = new THREE.CylinderGeometry(2.2, 2.2, 2.0, 14);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const bolt = new THREE.Mesh(boltGeo, brassMat);
        bolt.position.set(
          sx * (layout.boardW * 0.5 + railThick * 0.5),
          railH + 0.4,
          layout.boardCenterZ + sz * (layout.boardD * 0.5 + railThick * 0.5)
        );
        pegGroup.add(bolt);
      }
    }

    // Soft AO shadow grounding the entire pegboard table
    const pegShadow = new THREE.Group();
    pegShadow.position.set(0, 0, layout.boardCenterZ);
    addContactShadow(
      pegShadow,
      layout.boardW * 1.06,
      layout.boardD * 1.14,
      isLightStage ? 0.3 : 0.46,
      tex.contactShadow,
      0.06
    );
    pegGroup.add(pegShadow);

    // Brass peg + subtle etched slot bay + label for each tool
    const pegPinGeo = new THREE.CylinderGeometry(1.5, 1.5, 5.2, 12);
    const headerSprite = makePegSlotLabelSprite(
      "PEGBOARD TOOLSET ARRAY",
      isLightStage,
      false,
      accentHex
    );
    headerSprite.position.set(
      -layout.boardW * 0.5 + 78,
      deckH + 4.5,
      layout.boardCenterZ - layout.boardD * 0.5 + 10
    );
    headerSprite.scale.set(92, 14, 1);
    pegGroup.add(headerSprite);

    for (const slot of layout.slots) {
      const meta = getToolActionMeta(slot.tool.kind);
      const isToolActive = Boolean(activeToolActions?.has(meta.action));

      // Etched slot bay border directly on top of pegboard
      const slotFrameGroup = new THREE.Group();
      slotFrameGroup.position.set(slot.x, deckH + 0.15, slot.z);
      addMultiWeightRectFrame(
        slotFrameGroup,
        slot.slotW,
        slot.slotD,
        0.1,
        isToolActive ? accentHex : inkHex,
        accentHex,
        isToolActive ? 0.85 : 0.35,
        0,
        isToolActive ? 0.9 : isLightStage ? 0.22 : 0.26,
        0
      );
      pegGroup.add(slotFrameGroup);

      // Twin machined brass mounting pegs along upper side of the slot
      for (const px of [-slot.slotW * 0.32, slot.slotW * 0.32]) {
        const pin = new THREE.Mesh(pegPinGeo, brassMat);
        pin.position.set(slot.x + px, deckH + 2.4, slot.z - slot.slotD * 0.36);
        pin.castShadow = true;
        pegGroup.add(pin);
      }

      // Slot label printed cleanly at front edge of slot
      const lbl = makePegSlotLabelSprite(
        slot.tool.name,
        isLightStage,
        isToolActive,
        accentHex
      );
      lbl.position.set(slot.x, deckH + 3.2, slot.z + slot.slotD * 0.38);
      pegGroup.add(lbl);

      // Build tool seated cleanly onto the pegboard deck
      const slottedTool: CustomTableTool = {
        ...slot.tool,
        offsetX: slot.x,
        offsetZ: slot.z - 4,
        rotationDeg: slot.rotationDeg,
      };
      const toolMesh = buildToolMesh(
        slottedTool,
        steelMat,
        scaleMat,
        darkMat,
        walnutMat,
        brassMat,
        rubberMat,
        accentMat,
        accentHex,
        inkHex,
        isLightStage,
        tex.contactShadow
      );
      toolMesh.position.y = deckH;
      // Scale slightly down only for oversized caliper/square if needed so nothing crowds adjacent bays
      if (slot.tool.kind === "caliper") toolMesh.scale.setScalar(0.8);
      if (slot.tool.kind === "carving_knife") toolMesh.scale.setScalar(0.82);
      if (slot.tool.kind === "hook_knife") toolMesh.scale.setScalar(0.84);
      if (slot.tool.kind === "square") toolMesh.scale.setScalar(0.76);
      if (slot.tool.kind === "ball_nose" || slot.tool.kind === "end_mill" || slot.tool.kind === "v_bit") {
        toolMesh.scale.setScalar(0.88);
      }

      tagSubtree(toolMesh, {
        isPegboardSlot: true,
        actionHint: `Click to toggle ${meta.title} (works in Orbit, Pull & Pinch)`,
      });

      // Set activeColor metadata on interactive bars for live zero-rebuild highlight switching
      toolMesh.traverse((obj) => {
        if (obj.name === "interactive_ink_bar") {
          const mat = (obj as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
          if (mat) mat.userData.activeColor = accentHex;
        }
      });

      pegGroup.add(toolMesh);
    }

    root.add(pegGroup);
  } else {
    for (const t of tableSetup.tools) {
      if (!t.visible) continue;
      const toolMesh = buildToolMesh(
        t,
        steelMat,
        scaleMat,
        darkMat,
        walnutMat,
        brassMat,
        rubberMat,
        accentMat,
        accentHex,
        inkHex,
        isLightStage,
        tex.contactShadow
      );
      toolMesh.traverse((obj) => {
        if (obj.name === "interactive_ink_bar") {
          const mat = (obj as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
          if (mat) mat.userData.activeColor = accentHex;
        }
      });
      root.add(toolMesh);
    }
  }

  // Apply active tool selection highlight immediately on build
  if (activeToolActions && activeToolActions.size > 0) {
    applyTableHoverHighlight(root, null, activeToolActions);
  }

  return root;
}
