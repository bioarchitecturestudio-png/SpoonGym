import { create } from "zustand";
import { ambientAudio } from "../utils/ambientCompanionAudio";
import { bubbleAudio } from "../utils/bubbleAudio";

export type ChamberType =
  | "royal_core"
  | "nectar_vault"
  | "pollen_store"
  | "brood_nursery"
  | "wax_architecture"
  | "resonance_chamber";

export interface HoneyCell {
  id: string;
  q: number;
  r: number;
  nameEn: string;
  nameEs: string;
  chamberType: ChamberType;
  nectarLevel: number; // 0 to 100%
  glowLevel: number; // 0 to 1
  occupantBeeId?: string | null;
}

export interface DivineBee {
  id: string;
  nameEn: string;
  nameEs: string;
  titleEn: string;
  titleEs: string;
  roleEn: string;
  roleEs: string;
  status: "in_hive" | "foraging" | "returning";
  domain: "golden_ratio" | "culinary" | "token_compute" | "bioarchitecture";
  auraColor: string;
  pollenLoad: number;
  nectarLoad: number;
  homeCellId: string;
}

// 19-cell regular hexagonal honeycomb grid coordinates (radius = 2)
// axial coordinates (q, r) where max(|q|, |r|, |q+r|) <= 2
const INITIAL_CELLS: HoneyCell[] = [
  // Ring 0 (Center)
  {
    id: "cell_0_0",
    q: 0,
    r: 0,
    nameEn: "Sovereign Nectar Core",
    nameEs: "Núcleo Soberano del Néctar",
    chamberType: "royal_core",
    nectarLevel: 95,
    glowLevel: 0.6,
  },
  // Ring 1 (6 cells)
  {
    id: "cell_1_0",
    q: 1,
    r: 0,
    nameEn: "Golden Nectar Vat I",
    nameEs: "Cámara de Néctar Dorado I",
    chamberType: "nectar_vault",
    nectarLevel: 80,
    glowLevel: 0.3,
  },
  {
    id: "cell_0_1",
    q: 0,
    r: 1,
    nameEn: "Wildflower Pollen Granary",
    nameEs: "Granero de Polen Silvestre",
    chamberType: "pollen_store",
    nectarLevel: 70,
    glowLevel: 0.25,
  },
  {
    id: "cell_m1_1",
    q: -1,
    r: 1,
    nameEn: "Hexagonal CAD Atelier",
    nameEs: "Atelier Hexagonal de Curvas CAD",
    chamberType: "wax_architecture",
    nectarLevel: 65,
    glowLevel: 0.35,
  },
  {
    id: "cell_m1_0",
    q: -1,
    r: 0,
    nameEn: "432 Hz Harmonic Chamber",
    nameEs: "Cámara Armónica 432 Hz",
    chamberType: "resonance_chamber",
    nectarLevel: 85,
    glowLevel: 0.4,
  },
  {
    id: "cell_0_m1",
    q: 0,
    r: -1,
    nameEn: "Sanctuary Brood Cradle",
    nameEs: "Cuna de Aprendices Alados",
    chamberType: "brood_nursery",
    nectarLevel: 60,
    glowLevel: 0.2,
  },
  {
    id: "cell_1_m1",
    q: 1,
    r: -1,
    nameEn: "Golden Nectar Vat II",
    nameEs: "Cámara de Néctar Dorado II",
    chamberType: "nectar_vault",
    nectarLevel: 75,
    glowLevel: 0.3,
  },
  // Ring 2 (12 outer cells)
  {
    id: "cell_2_0",
    q: 2,
    r: 0,
    nameEn: "Outer Nectar Gate East",
    nameEs: "Puerta de Néctar Este",
    chamberType: "nectar_vault",
    nectarLevel: 50,
    glowLevel: 0.15,
  },
  {
    id: "cell_1_1",
    q: 1,
    r: 1,
    nameEn: "Sunbeam Comb",
    nameEs: "Panal del Rayo de Sol",
    chamberType: "pollen_store",
    nectarLevel: 55,
    glowLevel: 0.1,
  },
  {
    id: "cell_0_2",
    q: 0,
    r: 2,
    nameEn: "Southern Meadow Gate",
    nameEs: "Puerta de la Pradera Sur",
    chamberType: "pollen_store",
    nectarLevel: 45,
    glowLevel: 0.1,
  },
  {
    id: "cell_m1_2",
    q: -1,
    r: 2,
    nameEn: "Wax Mason Workshop",
    nameEs: "Taller de Cera y Geometría",
    chamberType: "wax_architecture",
    nectarLevel: 60,
    glowLevel: 0.15,
  },
  {
    id: "cell_m2_2",
    q: -2,
    r: 2,
    nameEn: "Timber Forest Observatory",
    nameEs: "Observatorio Forestal",
    chamberType: "wax_architecture",
    nectarLevel: 40,
    glowLevel: 0.1,
  },
  {
    id: "cell_m2_1",
    q: -2,
    r: 1,
    nameEn: "Acoustic Tuning Vault",
    nameEs: "Bóveda de Afinación Acústica",
    chamberType: "resonance_chamber",
    nectarLevel: 50,
    glowLevel: 0.15,
  },
  {
    id: "cell_m2_0",
    q: -2,
    r: 0,
    nameEn: "Outer Gateway West",
    nameEs: "Puerta Exterior Oeste",
    chamberType: "resonance_chamber",
    nectarLevel: 45,
    glowLevel: 0.1,
  },
  {
    id: "cell_m1_m1",
    q: -1,
    r: -1,
    nameEn: "Pollen Reserve Northwest",
    nameEs: "Reserva de Polen Noroeste",
    chamberType: "pollen_store",
    nectarLevel: 50,
    glowLevel: 0.1,
  },
  {
    id: "cell_0_m2",
    q: 0,
    r: -2,
    nameEn: "Northern Starlight Gate",
    nameEs: "Puerta Estelar Norte",
    chamberType: "brood_nursery",
    nectarLevel: 65,
    glowLevel: 0.15,
  },
  {
    id: "cell_1_m2",
    q: 1,
    r: -2,
    nameEn: "Acacia Nectar Store",
    nameEs: "Depósito de Acacia Dorada",
    chamberType: "nectar_vault",
    nectarLevel: 55,
    glowLevel: 0.1,
  },
  {
    id: "cell_2_m2",
    q: 2,
    r: -2,
    nameEn: "Clover Blossom Comb",
    nameEs: "Panal de Flor de Trébol",
    chamberType: "pollen_store",
    nectarLevel: 60,
    glowLevel: 0.15,
  },
  {
    id: "cell_2_m1",
    q: 2,
    r: -1,
    nameEn: "Amber Reserve Northeast",
    nameEs: "Reserva Ámbar Noreste",
    chamberType: "nectar_vault",
    nectarLevel: 70,
    glowLevel: 0.2,
  },
];

const INITIAL_BEES: DivineBee[] = [
  {
    id: "bee_sol",
    nameEn: "Maya Sol",
    nameEs: "Maya Sol",
    titleEn: "Golden Pollinator (Φ = 1.618)",
    titleEs: "Polinizadora Áurea (Φ = 1.618)",
    roleEn: "Harmonizes spoon curves with the divine golden ratio",
    roleEs: "Armoniza las curvas de la cuchara con la divina proporción áurea",
    status: "in_hive",
    domain: "golden_ratio",
    auraColor: "#F59E0B",
    pollenLoad: 42,
    nectarLoad: 78,
    homeCellId: "cell_0_0",
  },
  {
    id: "bee_hestia",
    nameEn: "Melisa Hestia",
    nameEs: "Melisa Hestia",
    titleEn: "Hearth Sage & Ergonomic Nectar Cook",
    titleEs: "Sabia del Fuego & Alquimia Culinaria",
    roleEn: "Refines bowl thickness and culinary ergonomics",
    roleEs: "Perfecciona el cuenco y la ergonomía del agarre culinario",
    status: "in_hive",
    domain: "culinary",
    auraColor: "#EA580C",
    pollenLoad: 35,
    nectarLoad: 64,
    homeCellId: "cell_1_0",
  },
  {
    id: "bee_cael",
    nameEn: "Aurelia Cael",
    nameEs: "Aurelia Cael",
    titleEn: "Hexagonal Architect (Zero Waste)",
    titleEs: "Arquitecta del Panal Hexagonal",
    roleEn: "Engineers perfect 60° tessellations and clean geometry",
    roleEs: "Diseña teselaciones a 60° y geometría sin desperdicio",
    status: "foraging",
    domain: "token_compute",
    auraColor: "#06B6D4",
    pollenLoad: 60,
    nectarLoad: 92,
    homeCellId: "cell_m1_1",
  },
  {
    id: "bee_veda",
    nameEn: "Flora Veda",
    nameEs: "Flora Veda",
    titleEn: "BioArchitecture & Timber Axis",
    titleEs: "Eje de BioArquitectura & Maderas Vivas",
    roleEn: "Sustains tree pollination and grain alignment",
    roleEs: "Poliniza las floraciones del bosque y alinea las vetas de la madera",
    status: "foraging",
    domain: "bioarchitecture",
    auraColor: "#10B981",
    pollenLoad: 50,
    nectarLoad: 85,
    homeCellId: "cell_m1_0",
  },
];

interface BeeHiveStore {
  cells: HoneyCell[];
  bees: DivineBee[];
  storedNectar: number; // in ml
  honeyJars: number; // harvested units
  pollenGrains: number;
  harmonicFrequency: number; // in Hz (432 default)
  isReturning: boolean;
  lastReturnTimestamp: number;
  lastReturnedBeeName: string | null;
  lastReturnCellId: string | null;
  autoForageEnabled: boolean;
  eventLogs: string[];

  // Actions
  triggerBeeReturn: (beeId?: string) => void;
  recallAllBees: () => void;
  dispatchBee: (beeId: string) => void;
  dispatchAllBees: () => void;
  harvestHoney: () => void;
  tuneHarmonicFrequency: () => void;
  toggleAutoForage: () => void;
  pulseCellGlow: (cellId: string, intensity?: number) => void;
  setCellGlows: (glowMap: Record<string, number>) => void;
}

export const useBeeHiveStore = create<BeeHiveStore>((set, get) => ({
  cells: INITIAL_CELLS,
  bees: INITIAL_BEES,
  storedNectar: 340,
  honeyJars: 12,
  pollenGrains: 280,
  harmonicFrequency: 432,
  isReturning: false,
  lastReturnTimestamp: 0,
  lastReturnedBeeName: null,
  lastReturnCellId: null,
  autoForageEnabled: true,
  eventLogs: [
    "🐝 Divine Bee Hive initialized with 19 sacred hexagonal chambers.",
    "✨ Honeycomb resonance tuned to 432 Hz harmonic vibration.",
    "🌸 Maya Sol is resting in the Sovereign Nectar Core.",
  ],

  triggerBeeReturn: (beeId) => {
    const state = get();
    const targetBee = beeId
      ? state.bees.find((b) => b.id === beeId)
      : state.bees.find((b) => b.status === "foraging") || state.bees[Math.floor(Math.random() * state.bees.length)];

    if (!targetBee) return;

    const now = Date.now();
    const beeName = targetBee.nameEn;
    const homeCell = targetBee.homeCellId || "cell_0_0";

    // Play soothing audio feedback
    ambientAudio.playBeeGentleBuzz();
    ambientAudio.playNectarChime();
    bubbleAudio.playBellChime();

    // Mark as returning and trigger glow pulse across the honeycomb grid
    set((s) => ({
      isReturning: true,
      lastReturnTimestamp: now,
      lastReturnedBeeName: beeName,
      lastReturnCellId: homeCell,
      bees: s.bees.map((b) => (b.id === targetBee.id ? { ...b, status: "returning" } : b)),
      eventLogs: [
        `🐝 ${beeName} has arrived at the Hive with golden nectar!`,
        ...s.eventLogs.slice(0, 7),
      ],
    }));

    // Wave-like glowing ripple across honeycomb cells:
    // 1. First flash outer ring cells
    const ring2Cells = state.cells.filter((c) => Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(c.q + c.r)) === 2);
    const ring1Cells = state.cells.filter((c) => Math.max(Math.abs(c.q), Math.abs(c.r), Math.abs(c.q + c.r)) === 1);
    const centerCell = state.cells.find((c) => c.id === "cell_0_0");

    // Phase 1: Outer ripple
    set((s) => ({
      cells: s.cells.map((c) => {
        const isRing2 = ring2Cells.some((r2) => r2.id === c.id);
        return isRing2 ? { ...c, glowLevel: Math.min(1, c.glowLevel + 0.6) } : c;
      }),
    }));

    // Phase 2: Inner ring ripple (140ms)
    setTimeout(() => {
      set((s) => ({
        cells: s.cells.map((c) => {
          const isRing1 = ring1Cells.some((r1) => r1.id === c.id);
          return isRing1 ? { ...c, glowLevel: Math.min(1, c.glowLevel + 0.8) } : c;
        }),
      }));
    }, 140);

    // Phase 3: Destination & Center touchdown (280ms)
    setTimeout(() => {
      const nectarGain = Math.floor(Math.random() * 18 + 12);
      const pollenGain = Math.floor(Math.random() * 10 + 6);

      set((s) => ({
        storedNectar: s.storedNectar + nectarGain,
        pollenGrains: s.pollenGrains + pollenGain,
        bees: s.bees.map((b) =>
          b.id === targetBee.id
            ? { ...b, status: "in_hive", nectarLoad: 0, pollenLoad: 0 }
            : b
        ),
        cells: s.cells.map((c) => {
          if (c.id === homeCell || c.id === centerCell?.id) {
            return {
              ...c,
              glowLevel: 1.0,
              nectarLevel: Math.min(100, c.nectarLevel + 12),
              occupantBeeId: c.id === homeCell ? targetBee.id : c.occupantBeeId,
            };
          }
          return c;
        }),
      }));
    }, 280);

    // Phase 4: Gentle settling back to warm ambient glow (1200ms)
    setTimeout(() => {
      set((s) => ({
        isReturning: false,
        cells: s.cells.map((c) => ({
          ...c,
          glowLevel: Math.max(0.15, c.glowLevel * 0.45),
        })),
      }));
    }, 1200);
  },

  recallAllBees: () => {
    const { bees, triggerBeeReturn } = get();
    const foragingBees = bees.filter((b) => b.status === "foraging");
    if (foragingBees.length === 0) {
      // Trigger return for any bee
      triggerBeeReturn();
      return;
    }
    foragingBees.forEach((b, index) => {
      setTimeout(() => {
        get().triggerBeeReturn(b.id);
      }, index * 260);
    });
  },

  dispatchBee: (beeId) => {
    bubbleAudio.playClick();
    ambientAudio.playBeeGentleBuzz();
    set((s) => ({
      bees: s.bees.map((b) => (b.id === beeId ? { ...b, status: "foraging" } : b)),
      cells: s.cells.map((c) => (c.occupantBeeId === beeId ? { ...c, occupantBeeId: null } : c)),
      eventLogs: [
        `🌸 A worker bee was dispatched into the CAD meadow to forage!`,
        ...s.eventLogs.slice(0, 7),
      ],
    }));
  },

  dispatchAllBees: () => {
    bubbleAudio.playClick();
    ambientAudio.playBeeGentleBuzz();
    set((s) => ({
      bees: s.bees.map((b) => ({ ...b, status: "foraging" })),
      cells: s.cells.map((c) => ({ ...c, occupantBeeId: null })),
      eventLogs: [
        `🐝 All divine worker bees took flight to explore CAD ledges!`,
        ...s.eventLogs.slice(0, 7),
      ],
    }));
  },

  harvestHoney: () => {
    const state = get();
    if (state.storedNectar < 60) return;

    bubbleAudio.playSuccessSparkle ? bubbleAudio.playSuccessSparkle() : bubbleAudio.playBellChime();
    ambientAudio.playNectarChime();

    const jarsEarned = Math.floor(state.storedNectar / 80) || 1;
    const nectarUsed = jarsEarned * 70;

    set((s) => ({
      storedNectar: Math.max(0, s.storedNectar - nectarUsed),
      honeyJars: s.honeyJars + jarsEarned,
      eventLogs: [
        `🍯 Harvested ${jarsEarned} Jar(s) of Sacred Golden Amber Honey!`,
        ...s.eventLogs.slice(0, 7),
      ],
      cells: s.cells.map((c) => ({
        ...c,
        glowLevel: 0.8,
        nectarLevel: Math.max(20, c.nectarLevel - 25),
      })),
    }));

    setTimeout(() => {
      set((s) => ({
        cells: s.cells.map((c) => ({
          ...c,
          glowLevel: 0.25,
        })),
      }));
    }, 800);
  },

  tuneHarmonicFrequency: () => {
    const freqs = [432, 528, 639, 741, 852, 963];
    const currentIdx = freqs.indexOf(get().harmonicFrequency);
    const nextFreq = freqs[(currentIdx + 1) % freqs.length];

    ambientAudio.playBeeGentleBuzz();
    bubbleAudio.playBellChime();

    set((s) => ({
      harmonicFrequency: nextFreq,
      eventLogs: [
        `✨ Hive bioarchitecture frequency aligned to ${nextFreq} Hz.`,
        ...s.eventLogs.slice(0, 7),
      ],
      cells: s.cells.map((c) => ({
        ...c,
        glowLevel: Math.min(1, c.glowLevel + 0.5),
      })),
    }));

    setTimeout(() => {
      set((s) => ({
        cells: s.cells.map((c) => ({ ...c, glowLevel: 0.2 })),
      }));
    }, 600);
  },

  toggleAutoForage: () => {
    bubbleAudio.playClick();
    set((s) => ({ autoForageEnabled: !s.autoForageEnabled }));
  },

  pulseCellGlow: (cellId, intensity = 0.9) => {
    set((s) => ({
      cells: s.cells.map((c) => (c.id === cellId ? { ...c, glowLevel: intensity } : c)),
    }));
    setTimeout(() => {
      set((s) => ({
        cells: s.cells.map((c) => (c.id === cellId ? { ...c, glowLevel: 0.2 } : c)),
      }));
    }, 900);
  },

  setCellGlows: (glowMap) => {
    set((s) => ({
      cells: s.cells.map((c) => (glowMap[c.id] !== undefined ? { ...c, glowLevel: glowMap[c.id] } : c)),
    }));
  },
}));
