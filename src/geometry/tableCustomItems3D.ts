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
    crossSectionT: 0.24,
    safetyChecklist: { ...DEFAULT_SAFETY_CHECKLIST },
    stocks: [
      {
        id: "stock_primary",
        name: "Primary Billet A",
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
      {
        id: "stock_spare_1",
        name: "Fine Maple Blank",
        woodId: woodId === "wood_maple" ? "wood_walnut" : "wood_maple",
        lengthMm: Math.round(L * 0.92),
        widthMm: Math.round(W * 0.9),
        thicknessMm: Math.max(20, T - 4),
        offsetX: -12,
        offsetZ: -(W * 1.45 + 36),
        rotationDeg: 0,
        isActive: false,
        visible: true,
        originCode: "G55",
        clampStyle: "low_profile",
        machining: {
          machineId: "prosumer_leadscrew",
          toolType: "tapered_ball",
          toolDiameterMm: 3.175,
          flutes: 2,
          rpm: 18000,
          feedMmMin: 1400,
          stepoverPct: 8,
          passDepthMm: 1.5,
          dustCollectorOn: true,
        },
      },
    ],
    tools: [
      {
        id: "tool_caliper",
        name: "Vernier Caliper",
        kind: "caliper",
        offsetX: -52,
        offsetZ: W * 0.95 + 52,
        rotationDeg: 8,
        visible: true,
      },
      {
        id: "tool_sloyd",
        name: "Sloyd Carving Knife",
        kind: "carving_knife",
        offsetX: 98,
        offsetZ: W * 0.85 + 48,
        rotationDeg: -22,
        visible: true,
      },
      {
        id: "tool_bits",
        name: "Ball-Nose Mill Set",
        kind: "ball_nose",
        offsetX: L * 0.5 + 56,
        offsetZ: -28,
        rotationDeg: 0,
        visible: true,
      },
      {
        id: "tool_dowel_jig",
        name: "Flip Dowel Jig",
        kind: "dowel_jig",
        offsetX: -(L * 0.5 + 58),
        offsetZ: -18,
        rotationDeg: 6,
        visible: true,
      },
      {
        id: "tool_square",
        name: "Machinist Square",
        kind: "square",
        offsetX: L * 0.42,
        offsetZ: -(W * 1.2 + 54),
        rotationDeg: 174,
        visible: true,
      },
      {
        id: "tool_compass",
        name: "Brass Compass",
        kind: "brass_compass",
        offsetX: -(L * 0.42),
        offsetZ: -(W * 1.22 + 54),
        rotationDeg: -14,
        visible: true,
      },
    ],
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
      const anyMat = mat as THREE.MeshBasicMaterial;
      if (anyMat.map) textures.add(anyMat.map);
    };
    if (Array.isArray(m)) m.forEach(collect);
    else if (m) collect(m);
  });
  geos.forEach((g) => g.dispose());
  textures.forEach((t) => t.dispose());
  mats.forEach((m) => m.dispose());
}

/**
 * Creates a crisp minimal floating coordinate plate sprite (e.g. "G54 · ACTIVE" or "G55").
 */
function makeOriginBadgeSprite(
  text: string,
  active: boolean,
  isLightStage: boolean,
  accentHex: number
): THREE.Sprite {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const accentStr = `#${accentHex.toString(16).padStart(6, "0")}`;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Sleek chamfered badge pill
    const bg = active
      ? isLightStage
        ? "rgba(15,23,42,0.92)"
        : "rgba(6,18,32,0.92)"
      : isLightStage
      ? "rgba(241,245,249,0.78)"
      : "rgba(15,23,42,0.68)";
    ctx.fillStyle = bg;
    ctx.strokeStyle = active
      ? accentStr
      : isLightStage
      ? "rgba(100,116,139,0.45)"
      : "rgba(148,163,184,0.35)";
    ctx.lineWidth = active ? 3.5 : 2;
    ctx.beginPath();
    ctx.roundRect(12, 10, 232, 44, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = active
      ? isLightStage
        ? "#e0f2fe"
        : accentStr
      : isLightStage
      ? "#475569"
      : "#94a3b8";
    ctx.font = "bold 24px monospace";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(text, 128, 33);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    depthTest: false,
    opacity: active ? 0.96 : 0.62,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(active ? 54 : 44, active ? 13.5 : 11, 1);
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
  accentMat: THREE.MeshBasicMaterial
): void {
  const hw = s.lengthMm * 0.5;
  const hd = s.widthMm * 0.5;
  const t = s.thicknessMm;

  if (s.clampStyle === "none") return;

  if (s.clampStyle === "vacuum") {
    const podGeo = new THREE.TorusGeometry(Math.min(12, hd * 0.35), 1.4, 8, 24);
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
      ? new THREE.BoxGeometry(11, 2.8, 6)
      : new THREE.BoxGeometry(16, 4.4, 7.5);
  const footGeo = new THREE.BoxGeometry(7.2, Math.max(8, t + 2), 7.2);
  const boltGeo = new THREE.CylinderGeometry(2.0, 2.0, 3.0, 12);

  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (hw + 1);
      const cz = sz * (hd + 1);
      const cGrp = new THREE.Group();
      cGrp.position.set(cx, s.clampStyle === "low_profile" ? 1.8 : t + 1.5, cz);

      const bar = new THREE.Mesh(barGeo, clampMat);
      bar.position.set(sx * 3.5, 0, sz * 1.4);
      cGrp.add(bar);

      if (s.clampStyle === "corner_l") {
        const foot = new THREE.Mesh(footGeo, clampMat);
        foot.position.set(sx * 9.0, -t * 0.5 - 0.3, sz * 1.4);
        cGrp.add(foot);
        const bolt = new THREE.Mesh(boltGeo, boltMat);
        bolt.position.set(sx * 9.0, 3.0, sz * 1.4);
        cGrp.add(bolt);
      } else {
        const bolt = new THREE.Mesh(boltGeo, boltMat);
        bolt.position.set(sx * 5.2, 2.2, sz * 1.4);
        cGrp.add(bolt);
      }
      grp.add(cGrp);
    }
  }
}

function buildToolMesh(
  tool: CustomTableTool,
  steelMat: THREE.MeshStandardMaterial,
  darkMat: THREE.MeshStandardMaterial,
  walnutMat: THREE.MeshStandardMaterial,
  brassMat: THREE.MeshStandardMaterial,
  accentMat: THREE.MeshBasicMaterial,
  accentHex: number
): THREE.Group {
  const g = new THREE.Group();
  g.name = `table_tool_${tool.id}`;

  // Subtle glowing dock ring beneath each interactive virtual tool
  let padW = 72;
  let padD = 36;

  switch (tool.kind) {
    case "caliper": {
      padW = 128;
      padD = 40;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(116, 2.2, 9), steelMat);
      rail.position.y = 1.1;
      g.add(rail);
      const jawA = new THREE.Mesh(new THREE.BoxGeometry(6, 2.4, 24), steelMat);
      jawA.position.set(-53, 1.2, 8);
      g.add(jawA);
      const jawB = new THREE.Mesh(new THREE.BoxGeometry(6, 2.4, 24), steelMat);
      jawB.position.set(-18, 1.2, 8);
      g.add(jawB);
      const readout = new THREE.Mesh(new THREE.BoxGeometry(26, 4.6, 15), darkMat);
      readout.position.set(-6, 3.1, 2);
      g.add(readout);
      const lcd = new THREE.Mesh(new THREE.BoxGeometry(18, 0.5, 8.5), accentMat);
      lcd.position.set(-6, 5.5, 2);
      g.add(lcd);
      break;
    }
    case "carving_knife": {
      padW = 118;
      padD = 26;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 5.2, 68, 8), walnutMat);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(-22, 6.2, 0);
      g.add(handle);
      const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 5.5, 6, 12), brassMat);
      ferrule.rotation.z = Math.PI / 2;
      ferrule.position.set(14, 5.8, 0);
      g.add(ferrule);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(44, 1.2, 7.5), steelMat);
      blade.position.set(38, 4.5, 0);
      g.add(blade);
      break;
    }
    case "hook_knife": {
      padW = 104;
      padD = 34;
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.0, 62, 8), walnutMat);
      handle.rotation.z = Math.PI / 2;
      handle.position.set(-20, 5.8, 0);
      g.add(handle);
      const arc = new THREE.Mesh(
        new THREE.TorusGeometry(13, 1.6, 8, 20, Math.PI * 1.15),
        steelMat
      );
      arc.rotation.x = Math.PI / 2;
      arc.position.set(22, 4.2, 4);
      g.add(arc);
      break;
    }
    case "end_mill":
    case "ball_nose":
    case "v_bit": {
      padW = 58;
      padD = 34;
      const dock = new THREE.Mesh(new THREE.BoxGeometry(46, 10, 22), darkMat);
      dock.position.y = 5;
      g.add(dock);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(46.6, 0.8, 22.6), accentMat);
      trim.position.y = 9.9;
      g.add(trim);
      const xs = [-13, 0, 13];
      for (let i = 0; i < xs.length; i++) {
        const r = i === 0 ? 3.2 : i === 1 ? 2.4 : 1.8;
        const shank = new THREE.Mesh(
          new THREE.CylinderGeometry(r, r, 26, 12),
          i === 2 ? brassMat : steelMat
        );
        shank.position.set(xs[i], 20, 0);
        g.add(shank);
        if (tool.kind === "v_bit") {
          const tip = new THREE.Mesh(new THREE.ConeGeometry(r, 6, 12), steelMat);
          tip.position.set(xs[i], 36, 0);
          g.add(tip);
        } else if (tool.kind === "ball_nose") {
          const tip = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), steelMat);
          tip.position.set(xs[i], 33, 0);
          g.add(tip);
        }
      }
      break;
    }
    case "dowel_jig": {
      padW = 70;
      padD = 36;
      const block = new THREE.Mesh(new THREE.BoxGeometry(58, 12, 24), darkMat);
      block.position.y = 6;
      g.add(block);
      const bushingGeo = new THREE.CylinderGeometry(4.2, 4.2, 13, 16);
      for (const x of [-18, 0, 18]) {
        const bush = new THREE.Mesh(bushingGeo, brassMat);
        bush.position.set(x, 6.2, 0);
        g.add(bush);
      }
      break;
    }
    case "sandpaper_pad": {
      padW = 64;
      padD = 40;
      const pad = new THREE.Mesh(new THREE.BoxGeometry(52, 12, 28), walnutMat);
      pad.position.y = 6;
      g.add(pad);
      const grit = new THREE.Mesh(new THREE.BoxGeometry(52.4, 1.8, 28.4), darkMat);
      grit.position.y = 0.9;
      g.add(grit);
      break;
    }
    case "square": {
      padW = 68;
      padD = 84;
      const stock = new THREE.Mesh(new THREE.BoxGeometry(46, 9, 12), darkMat);
      stock.position.set(-14, 4.5, -24);
      g.add(stock);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(11, 2.2, 66), steelMat);
      blade.position.set(-30, 2.2, 9);
      g.add(blade);
      const inlay = new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 8), brassMat);
      inlay.position.set(-30, 5.2, -24);
      g.add(inlay);
      break;
    }
    case "brass_compass": {
      padW = 72;
      padD = 38;
      const legA = new THREE.Mesh(new THREE.BoxGeometry(56, 2.4, 4), brassMat);
      legA.rotation.y = 0.22;
      legA.position.set(24, 2.5, 6);
      g.add(legA);
      const legB = new THREE.Mesh(new THREE.BoxGeometry(56, 2.4, 4), brassMat);
      legB.rotation.y = -0.22;
      legB.position.set(24, 2.5, -6);
      g.add(legB);
      const pivot = new THREE.Mesh(new THREE.CylinderGeometry(5, 5, 4, 16), darkMat);
      pivot.position.set(0, 2.5, 0);
      g.add(pivot);
      break;
    }
  }

  // Subtle base hover/dock frame + generous invisible hit-box so slender tools are easy to click
  const padGeo = new THREE.PlaneGeometry(padW, padD);
  padGeo.rotateX(-Math.PI / 2);
  const padEdges = new THREE.LineSegments(
    new THREE.EdgesGeometry(padGeo),
    new THREE.LineBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.22,
    })
  );
  padEdges.name = "interactive_outline";
  padEdges.position.y = 0.45;
  g.add(padEdges);

  const hitBox = new THREE.Mesh(
    new THREE.BoxGeometry(padW, 18, padD),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  );
  hitBox.position.y = 9;
  g.add(hitBox);
  padGeo.dispose();

  const meta = getToolActionMeta(tool.kind);
  g.position.set(tool.offsetX, 0, tool.offsetZ);
  g.rotation.y = THREE.MathUtils.degToRad(tool.rotationDeg);

  tagSubtree(g, {
    tableEntityType: "tool",
    entityKey: `tool:${tool.id}`,
    toolId: tool.id,
    toolKind: tool.kind,
    label: meta.title,
    actionHint: meta.hint,
  });

  return g;
}

/**
 * Brightens the subtle outline ring on whichever stock or virtual tool the pointer hovers over.
 * Zero geometry rebuilds required.
 */
export function applyTableHoverHighlight(
  root: THREE.Object3D | null,
  hoveredEntityKey: string | null
): void {
  if (!root) return;
  root.traverse((obj) => {
    if (obj.name !== "interactive_outline") return;
    const line = obj as THREE.LineSegments;
    const mat = line.material as THREE.LineBasicMaterial | undefined;
    if (!mat) return;
    const isHit = hoveredEntityKey !== null && obj.userData.entityKey === hoveredEntityKey;
    const isActiveStock = obj.userData.isActiveStock === true;
    mat.opacity = isHit ? 0.96 : isActiveStock ? 0.72 : 0.22;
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
  isWarmMineral: boolean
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

  const accentMat = new THREE.MeshBasicMaterial({
    color: accentHex,
    transparent: true,
    opacity: isLightStage ? 0.62 : 0.78,
  });
  const clampMat = new THREE.MeshStandardMaterial({
    color: isCockpit ? 0x334155 : isWarmMineral ? 0x4f433e : 0x475569,
    roughness: 0.34,
    metalness: 0.82,
  });
  const dimClampMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    roughness: 0.58,
    metalness: 0.4,
    transparent: true,
    opacity: 0.45,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.25,
    metalness: 0.9,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: isCockpit ? 0x1e293b : 0x2d2926,
    roughness: 0.44,
    metalness: 0.66,
  });
  const walnutMat = new THREE.MeshStandardMaterial({
    color: 0x5c3d2e,
    roughness: 0.62,
    metalness: 0.08,
  });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xd4a46a,
    roughness: 0.28,
    metalness: 0.88,
  });

  // 1. Sci-Fi Cockpit Precision Bed Frame (T-slots, perimeter rail, glowing telemetry corners)
  if (tableSetup.showCockpitGrid) {
    const bedW = 460;
    const bedD = 300;

    const slotCount = 7;
    const slotMat = new THREE.MeshStandardMaterial({
      color: isCockpit
        ? isLightStage
          ? 0x94a3b8
          : 0x1e293b
        : isAtelier
        ? 0x8f7d6e
        : 0x475569,
      roughness: 0.45,
      metalness: 0.72,
      transparent: true,
      opacity: isLightStage ? 0.38 : 0.58,
    });
    const slotGeo = new THREE.BoxGeometry(bedW - 20, 0.9, 2.6);
    for (let i = 0; i < slotCount; i++) {
      const z = -bedD * 0.42 + (i / (slotCount - 1)) * bedD * 0.84;
      const bar = new THREE.Mesh(slotGeo, slotMat);
      bar.position.set(0, 0.45, z);
      root.add(bar);
    }

    const framePts = [
      new THREE.Vector3(-bedW * 0.5, 0.8, -bedD * 0.5),
      new THREE.Vector3(bedW * 0.5, 0.8, -bedD * 0.5),
      new THREE.Vector3(bedW * 0.5, 0.8, bedD * 0.5),
      new THREE.Vector3(-bedW * 0.5, 0.8, bedD * 0.5),
      new THREE.Vector3(-bedW * 0.5, 0.8, -bedD * 0.5),
    ];
    const frameGeo = new THREE.BufferGeometry().setFromPoints(framePts);
    const frameLineMat = new THREE.LineBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: isLightStage ? 0.38 : 0.56,
    });
    root.add(new THREE.Line(frameGeo, frameLineMat));

    const armLong = new THREE.BoxGeometry(28, 1.8, 3.6);
    const armShort = new THREE.BoxGeometry(3.6, 1.8, 28);
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const b1 = new THREE.Mesh(armLong, darkMat);
        b1.position.set(sx * (bedW * 0.5 - 14), 0.9, sz * (bedD * 0.5));
        root.add(b1);
        const b2 = new THREE.Mesh(armShort, darkMat);
        b2.position.set(sx * (bedW * 0.5), 0.9, sz * (bedD * 0.5 - 14));
        root.add(b2);
        const glow = new THREE.Mesh(new THREE.BoxGeometry(10, 0.6, 1.2), accentMat);
        glow.position.set(sx * (bedW * 0.5 - 8), 1.95, sz * (bedD * 0.5));
        root.add(glow);
      }
    }

    const tickPts: number[] = [];
    for (let x = -bedW * 0.45; x <= bedW * 0.45; x += 10) {
      const major = Math.abs(Math.round(x)) % 50 === 0;
      const len = major ? 7 : 3.2;
      tickPts.push(x, 0.95, bedD * 0.5, x, 0.95, bedD * 0.5 - len);
      tickPts.push(x, 0.95, -bedD * 0.5, x, 0.95, -bedD * 0.5 + len);
    }
    const tickGeo = new THREE.BufferGeometry();
    tickGeo.setAttribute("position", new THREE.Float32BufferAttribute(tickPts, 3));
    root.add(new THREE.LineSegments(tickGeo, frameLineMat));
  }

  // 2. Origin Array of Custom Wood Stocks (clickable, shade inactive, hideable)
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
      baseColor.lerp(new THREE.Color(isLightStage ? 0x64748b : 0x0f172a), 0.62);
    }

    const stockGeo = new THREE.BoxGeometry(s.lengthMm, s.thicknessMm, s.widthMm);
    const stockMat = new THREE.MeshStandardMaterial({
      color: baseColor,
      roughness: s.isActive ? 0.68 : 0.88,
      metalness: 0.04,
      transparent: true,
      opacity: s.isActive
        ? isLightStage
          ? 0.14
          : 0.16
        : shadeInactive
        ? isLightStage
          ? 0.34
          : 0.30
        : 0.86,
      depthWrite: !s.isActive && !shadeInactive,
    });
    const stockMesh = new THREE.Mesh(stockGeo, stockMat);
    stockMesh.position.y = s.thicknessMm * 0.5;
    stockMesh.receiveShadow = true;
    stockMesh.castShadow = false;
    sGrp.add(stockMesh);

    const edgesGeo = new THREE.EdgesGeometry(stockGeo);
    const edgesMat = new THREE.LineBasicMaterial({
      color: s.isActive ? accentHex : isLightStage ? 0x64748b : 0x475569,
      transparent: true,
      opacity: s.isActive ? 0.86 : shadeInactive ? 0.28 : 0.52,
    });
    const edges = new THREE.LineSegments(edgesGeo, edgesMat);
    edges.name = "interactive_outline";
    edges.position.y = s.thicknessMm * 0.5;
    sGrp.add(edges);

    // Active datum halo ring
    if (s.isActive) {
      const haloGeo = new THREE.PlaneGeometry(s.lengthMm + 16, s.widthMm + 16);
      haloGeo.rotateX(-Math.PI / 2);
      const haloEdges = new THREE.LineSegments(
        new THREE.EdgesGeometry(haloGeo),
        new THREE.LineBasicMaterial({
          color: accentHex,
          transparent: true,
          opacity: 0.52,
        })
      );
      haloEdges.position.y = 0.65;
      sGrp.add(haloEdges);
      haloGeo.dispose();
    }

    // Work-offset origin triad (bottom-left datum corner) + badge sprite
    const triad = buildOriginTriad(s.isActive ? 22 : 14, s.isActive);
    triad.position.set(-s.lengthMm * 0.5, s.thicknessMm + 0.6, s.widthMm * 0.5);
    sGrp.add(triad);

    const badge = makeOriginBadgeSprite(
      s.isActive ? `${originCode} · ACTIVE` : originCode,
      s.isActive,
      isLightStage,
      accentHex
    );
    badge.position.set(-s.lengthMm * 0.5 + 16, s.thicknessMm + 11, s.widthMm * 0.5 + 2);
    sGrp.add(badge);

    // Clamps (shaded on inactive stocks)
    buildStockClamps(
      sGrp,
      s,
      s.isActive || !shadeInactive ? clampMat : dimClampMat,
      brassMat,
      accentMat
    );

    const bitSummary = s.machining
      ? `${s.machining.toolDiameterMm}mm ${s.machining.toolType.replace("_", " ")}`
      : "Default bit";
    tagSubtree(sGrp, {
      tableEntityType: "stock",
      entityKey: `stock:${s.id}`,
      stockId: s.id,
      isActiveStock: s.isActive,
      label: `${originCode} · ${s.name}`,
      actionHint: s.isActive
        ? `Active stock (${bitSummary})`
        : `Click to activate ${originCode} · ${bitSummary}`,
    });

    root.add(sGrp);
  });

  // 3. Interactive Virtual Table Toolset arranged around the machining bay
  for (const t of tableSetup.tools) {
    if (!t.visible) continue;
    root.add(
      buildToolMesh(t, steelMat, darkMat, walnutMat, brassMat, accentMat, accentHex)
    );
  }

  return root;
}
