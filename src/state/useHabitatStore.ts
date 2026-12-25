import { create } from "zustand";
import { HabitatWorkstationEntity, HabitatType } from "../components/gnomes/gnomeTypes";
import { bubbleAudio } from "../utils/bubbleAudio";

const INITIAL_HABITATS: HabitatWorkstationEntity[] = [
  {
    id: "habitat_whittle_1",
    type: "whittling_bench",
    name: "Whittling Bench & Vise",
    windowId: "parameters",
    windowTitle: "Parameters",
    x: 240,
    y: 110,
    isWindowLedge: true,
    level: 1,
    constructionProgress: 100,
    status: "idle",
    assignedGnomeId: "sprite_1",
    assignedGnomeName: "Maya (Abeja Melífera)",
    toolEfficiency: 1.2,
    totalModifications: 3,
    accentColor: "#8D6E63",
    targetParameterName: "Golden Nectar Spoons",
  },
  {
    id: "habitat_steam_1",
    type: "steam_forge",
    name: "Timber Steam Forge",
    windowId: "viewport",
    windowTitle: "CAD Viewport",
    x: 540,
    y: 110,
    isWindowLedge: true,
    level: 1,
    constructionProgress: 100,
    status: "idle",
    assignedGnomeId: "sprite_2",
    assignedGnomeName: "Melisa (Abeja Melífera)",
    toolEfficiency: 1.0,
    totalModifications: 5,
    accentColor: "#D84315",
    targetParameterName: "Hearth Tasting Spoons",
  },
  {
    id: "habitat_caliper_1",
    type: "caliper_tower",
    name: "Precision Dial Caliper",
    windowId: "stats",
    windowTitle: "Stats Telemetry",
    x: 820,
    y: 110,
    isWindowLedge: true,
    level: 1,
    constructionProgress: 100,
    status: "idle",
    assignedGnomeId: "sprite_3",
    assignedGnomeName: "Aurelia (Abeja Melífera)",
    toolEfficiency: 1.5,
    totalModifications: 2,
    accentColor: "#FFA000",
    targetParameterName: "Pine Grain Rigidity",
  },
];

interface HabitatStoreState {
  habitats: HabitatWorkstationEntity[];
  autonomousGnomesEnabled: boolean;
  totalWoodCraftedMm: number;
  totalSteamCycles: number;
  totalOilPolishes: number;
  artisanInspirations: number;

  addHabitat: (habitat: Partial<HabitatWorkstationEntity>) => string;
  removeHabitat: (id: string) => void;
  upgradeHabitat: (id: string) => void;
  updateHabitatProgress: (id: string, progress: number) => void;
  updateHabitatPosition: (id: string, x: number, y: number) => void;
  triggerHabitatWork: (id: string, actionKey?: string) => void;
  toggleAutonomous: () => void;
  setAutonomous: (enabled: boolean) => void;
  setHabitats: (habitats: HabitatWorkstationEntity[]) => void;
}

export const useHabitatStore = create<HabitatStoreState>((set, get) => ({
  habitats: INITIAL_HABITATS,
  autonomousGnomesEnabled: true,
  totalWoodCraftedMm: 14,
  totalSteamCycles: 8,
  totalOilPolishes: 4,
  artisanInspirations: 6,

  addHabitat: (hab) => {
    const id = hab.id || `habitat_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const newHabitat: HabitatWorkstationEntity = {
      id,
      type: hab.type || "whittling_bench",
      name:
        hab.name ||
        (hab.type === "whittling_bench"
          ? "Whittling Bench"
          : hab.type === "steam_forge"
          ? "Timber Steam Forge"
          : hab.type === "caliper_tower"
          ? "Caliper Rig"
          : hab.type === "botanical_oiler"
          ? "Oil Buff Station"
          : "Acorn Rest Cottage"),
      windowId: hab.windowId || "viewport",
      windowTitle: hab.windowTitle,
      x: hab.x || 300,
      y: hab.y || 120,
      isWindowLedge: hab.isWindowLedge ?? true,
      level: 1,
      constructionProgress: hab.constructionProgress ?? 0,
      status: (hab.constructionProgress ?? 0) >= 100 ? "idle" : "building",
      assignedGnomeId: hab.assignedGnomeId,
      assignedGnomeName: hab.assignedGnomeName,
      toolEfficiency: 1.0,
      totalModifications: 0,
      accentColor:
        hab.type === "whittling_bench"
          ? "#8D6E63"
          : hab.type === "steam_forge"
          ? "#D84315"
          : hab.type === "caliper_tower"
          ? "#FFA000"
          : hab.type === "botanical_oiler"
          ? "#FFB300"
          : "#4CAF50",
    };

    set((state) => ({
      habitats: [...state.habitats, newHabitat],
    }));

    bubbleAudio.playHammerTap();
    return id;
  },

  removeHabitat: (id) => {
    set((state) => ({
      habitats: state.habitats.filter((h) => h.id !== id),
    }));
  },

  upgradeHabitat: (id) => {
    set((state) => ({
      habitats: state.habitats.map((h) => {
        if (h.id !== id) return h;
        const newLevel = Math.min(3, h.level + 1);
        bubbleAudio.playLevelUp();
        return {
          ...h,
          level: newLevel,
          toolEfficiency: 1.0 + newLevel * 0.4,
          lastActionMessage: `Upgraded to Level ${newLevel}! ✨`,
        };
      }),
    }));
  },

  updateHabitatProgress: (id, progress) => {
    set((state) => ({
      habitats: state.habitats.map((h) => {
        if (h.id !== id) return h;
        const isFinished = progress >= 100;
        return {
          ...h,
          constructionProgress: Math.min(100, Math.max(0, progress)),
          status: isFinished ? "idle" : "building",
          lastActionMessage: isFinished ? "Ready! 🎉" : h.lastActionMessage,
        };
      }),
    }));
  },

  updateHabitatPosition: (id, x, y) => {
    set((state) => ({
      habitats: state.habitats.map((h) => (h.id === id ? { ...h, x: Math.round(x), y: Math.round(y) } : h)),
    }));
  },

  triggerHabitatWork: (id, actionKey) => {
    const { habitats } = get();
    const habitat = habitats.find((h) => h.id === id);
    if (!habitat) return;

    let message = "";

    // Super-condensed notifications
    switch (habitat.type) {
      case "whittling_bench": {
        const deltaMm = Math.floor(Math.random() * 4 + 2);
        set((s) => ({ totalWoodCraftedMm: s.totalWoodCraftedMm + deltaMm }));
        message = `+${deltaMm}mm 🪵`;
        break;
      }

      case "steam_forge": {
        set((s) => ({ totalSteamCycles: s.totalSteamCycles + 1 }));
        message = `Steam ♨️`;
        break;
      }

      case "caliper_tower": {
        message = `Grain 100% 📐`;
        break;
      }

      case "botanical_oiler": {
        set((s) => ({ totalOilPolishes: s.totalOilPolishes + 1 }));
        message = `Amber ✨`;
        break;
      }

      case "acorn_cottage":
      default: {
        set((s) => ({ artisanInspirations: s.artisanInspirations + 1 }));
        message = `Tea 🍵`;
        break;
      }
    }

    set((state) => ({
      habitats: state.habitats.map((h) => {
        if (h.id !== id) return h;
        return {
          ...h,
          totalModifications: h.totalModifications + 1,
          lastActionMessage: message,
          lastActionTime: Date.now(),
        };
      }),
    }));
  },

  toggleAutonomous: () => {
    set((state) => ({ autonomousGnomesEnabled: !state.autonomousGnomesEnabled }));
  },

  setAutonomous: (enabled) => {
    set({ autonomousGnomesEnabled: enabled });
  },

  setHabitats: (habitats) => {
    set({ habitats });
  },
}));
