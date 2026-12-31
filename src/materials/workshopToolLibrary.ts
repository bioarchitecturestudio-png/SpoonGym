import { GcodePrecisionConfig } from "../analysis/gcodeToolpathEngine";

export interface MexicanHardwoodPreset {
  id: string;
  nameEn: string;
  nameEs: string;
  densityGcm3: number;
  swatchHex: string;
  guideEs: string;
  toleranceMm: number;
  cuspTargetUm: number;
  opsPatch: {
    horizontal: { rpm: number; feedMmMin: number; plungeMmMin: number; stepdownMm: number; stepoverPct: number; allowanceMm: number };
    parallel: { rpm: number; feedMmMin: number; plungeMmMin: number; stepoverPct: number; stepoverMm: number; diameterMm: number };
    drill_pocket: { rpm: number; feedMmMin: number; plungeMmMin: number; stepdownMm: number };
    cutout: { rpm: number; feedMmMin: number; plungeMmMin: number; stepdownMm: number };
  };
}

export const MEXICAN_HARDWOOD_PRESETS: MexicanHardwoodPreset[] = [
  {
    id: "parota",
    nameEn: "Parota",
    nameEs: "Parota / Guanacaste",
    densityGcm3: 0.43,
    swatchHex: "#8c5838",
    guideEs: "Madera blanda de grano entrelazado; usa extractor potente (polvo irritante) y fresa downcut en acabado.",
    toleranceMm: 0.03,
    cuspTargetUm: 14,
    opsPatch: {
      horizontal: { rpm: 16500, feedMmMin: 2600, plungeMmMin: 680, stepdownMm: 3.2, stepoverPct: 42, allowanceMm: 0.9 },
      parallel: { rpm: 18000, feedMmMin: 2400, plungeMmMin: 600, stepoverPct: 9, stepoverMm: 0.29, diameterMm: 3.175 },
      drill_pocket: { rpm: 15500, feedMmMin: 1200, plungeMmMin: 420, stepdownMm: 2.2 },
      cutout: { rpm: 16500, feedMmMin: 1900, plungeMmMin: 520, stepdownMm: 3.0 },
    },
  },
  {
    id: "tzalam",
    nameEn: "Tzalam",
    nameEs: "Tzalam (Yucatán)",
    densityGcm3: 0.78,
    swatchHex: "#5d3428",
    guideEs: "Dura y densa; reduce avance Z y paso lateral para evitar quemado y vibración en el mango.",
    toleranceMm: 0.02,
    cuspTargetUm: 10,
    opsPatch: {
      horizontal: { rpm: 15000, feedMmMin: 1750, plungeMmMin: 420, stepdownMm: 1.8, stepoverPct: 30, allowanceMm: 0.6 },
      parallel: { rpm: 17500, feedMmMin: 1650, plungeMmMin: 400, stepoverPct: 7, stepoverMm: 0.22, diameterMm: 3.175 },
      drill_pocket: { rpm: 14500, feedMmMin: 820, plungeMmMin: 280, stepdownMm: 1.4 },
      cutout: { rpm: 15500, feedMmMin: 1350, plungeMmMin: 360, stepdownMm: 1.8 },
    },
  },
  {
    id: "encino",
    nameEn: "Encino Blanco",
    nameEs: "Encino Blanco",
    densityGcm3: 0.74,
    swatchHex: "#b08e65",
    guideEs: "Fibra abierta resistente; ideal para acabados espejo con pasada paralela fina de 7–8%.",
    toleranceMm: 0.02,
    cuspTargetUm: 10,
    opsPatch: {
      horizontal: { rpm: 15500, feedMmMin: 1900, plungeMmMin: 460, stepdownMm: 2.0, stepoverPct: 32, allowanceMm: 0.7 },
      parallel: { rpm: 18000, feedMmMin: 1800, plungeMmMin: 440, stepoverPct: 7.5, stepoverMm: 0.24, diameterMm: 3.175 },
      drill_pocket: { rpm: 15000, feedMmMin: 900, plungeMmMin: 310, stepdownMm: 1.5 },
      cutout: { rpm: 16000, feedMmMin: 1450, plungeMmMin: 400, stepdownMm: 2.0 },
    },
  },
  {
    id: "rosa_morada",
    nameEn: "Rosa Morada",
    nameEs: "Rosa Morada (Amapa)",
    densityGcm3: 0.62,
    swatchHex: "#a77c58",
    guideEs: "Excelente maquinado; revisa sentido de veta en el cuenco para minimizar astillado.",
    toleranceMm: 0.025,
    cuspTargetUm: 12,
    opsPatch: {
      horizontal: { rpm: 16000, feedMmMin: 2200, plungeMmMin: 560, stepdownMm: 2.5, stepoverPct: 36, allowanceMm: 0.8 },
      parallel: { rpm: 18000, feedMmMin: 2100, plungeMmMin: 500, stepoverPct: 8, stepoverMm: 0.25, diameterMm: 3.175 },
      drill_pocket: { rpm: 15500, feedMmMin: 1050, plungeMmMin: 360, stepdownMm: 1.8 },
      cutout: { rpm: 16000, feedMmMin: 1650, plungeMmMin: 450, stepdownMm: 2.4 },
    },
  },
  {
    id: "nogal_mx",
    nameEn: "Nogal MX",
    nameEs: "Nogal Mexicano",
    densityGcm3: 0.66,
    swatchHex: "#4e382b",
    guideEs: "Equilibrada y aromática; ideal para grabado fino y bordes suaves con pestañas de 2.8 mm.",
    toleranceMm: 0.02,
    cuspTargetUm: 9,
    opsPatch: {
      horizontal: { rpm: 16000, feedMmMin: 2050, plungeMmMin: 520, stepdownMm: 2.2, stepoverPct: 34, allowanceMm: 0.7 },
      parallel: { rpm: 18500, feedMmMin: 1950, plungeMmMin: 480, stepoverPct: 6.5, stepoverMm: 0.21, diameterMm: 3.175 },
      drill_pocket: { rpm: 15000, feedMmMin: 980, plungeMmMin: 340, stepdownMm: 1.6 },
      cutout: { rpm: 16000, feedMmMin: 1550, plungeMmMin: 420, stepdownMm: 2.2 },
    },
  },
];

export function applyHardwoodPresetToPrecision(
  precision: GcodePrecisionConfig,
  preset: MexicanHardwoodPreset
): GcodePrecisionConfig {
  return {
    ...precision,
    multiToolMode: true,
    toleranceMm: preset.toleranceMm,
    cuspTargetUm: preset.cuspTargetUm,
    ops: {
      horizontal: {
        ...precision.ops.horizontal,
        ...preset.opsPatch.horizontal,
        stepMode: "percent",
        stepoverMm: Number(
          ((precision.ops.horizontal.diameterMm * preset.opsPatch.horizontal.stepoverPct) / 100).toFixed(2)
        ),
      },
      parallel: {
        ...precision.ops.parallel,
        ...preset.opsPatch.parallel,
        stepMode: "percent",
      },
      drill_pocket: {
        ...precision.ops.drill_pocket,
        ...preset.opsPatch.drill_pocket,
      },
      cutout: {
        ...precision.ops.cutout,
        ...preset.opsPatch.cutout,
      },
    },
  };
}

export interface SavedToolLibraryEntry {
  id: string;
  name: string;
  note?: string;
  savedAt: string;
  precision: GcodePrecisionConfig;
}

const STORAGE_KEY = "spoongym_tool_library_v1";

export function loadSavedToolLibrary(): SavedToolLibraryEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((e) => e && typeof e.id === "string" && typeof e.name === "string" && e.precision?.ops);
  } catch {
    return [];
  }
}

export function saveToolLibraryEntry(
  name: string,
  precision: GcodePrecisionConfig,
  note?: string
): SavedToolLibraryEntry[] {
  const existing = loadSavedToolLibrary();
  const cleanName = name.trim().slice(0, 48) || `Preset ${existing.length + 1}`;
  const entry: SavedToolLibraryEntry = {
    id: `lib_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    note,
    savedAt: new Date().toISOString().slice(0, 10),
    precision: JSON.parse(JSON.stringify(precision)) as GcodePrecisionConfig,
  };
  const next = [entry, ...existing].slice(0, 24);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors gracefully
  }
  return next;
}

export function deleteToolLibraryEntry(id: string): SavedToolLibraryEntry[] {
  const next = loadSavedToolLibrary().filter((e) => e.id !== id);
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore
  }
  return next;
}
