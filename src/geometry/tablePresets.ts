import {
  StudioLampConfig,
  StudioLampPresetId,
  TableClampStyle,
  TableDeckTheme,
  TableSetupConfig,
} from "../types/design";

export const DEFAULT_STUDIO_LAMP_CONFIG: StudioLampConfig = {
  presetId: "hero_left",
  baseAzimuthDeg: -152,
  baseRadiusMm: 224,
  lowerArmLenMm: 112,
  lowerArmPitchDeg: 74,
  upperArmLenMm: 98,
  upperArmPitchDeg: 14,
  aimTargetX: 0,
  aimTargetZ: 0,
  autoAimSpoon: true,
  colorTempK: 3200,
  dimmerPct: 100,
  beamFocusPct: 48,
  showBeamCone: true,
  beamConeOpacity: 1.0,
  relicBouncePct: 100,
  tablePoolPct: 0,
  lightingRigMode: "balanced",
  overheadSoftboxPct: 100,
  sideStripPct: 100,
  envIblPct: 100,
  ambientPct: 100,
  keyLightPct: 100,
  fillLightPct: 100,
  rimLightPct: 100,
};

export interface LampPosePreset {
  id: Exclude<StudioLampPresetId, "custom">;
  label: string;
  hint: string;
  config: StudioLampConfig;
}

export const LAMP_POSE_PRESETS: LampPosePreset[] = [
  {
    id: "hero_left",
    label: "Hero Left",
    hint: "Balanced 3/4 workshop key from rear-left",
    config: { ...DEFAULT_STUDIO_LAMP_CONFIG },
  },
  {
    id: "overhead_task",
    label: "Overhead",
    hint: "High crisp task beam for close inspection",
    config: {
      presetId: "overhead_task",
      baseAzimuthDeg: -135,
      baseRadiusMm: 192,
      lowerArmLenMm: 136,
      lowerArmPitchDeg: 82,
      upperArmLenMm: 146,
      upperArmPitchDeg: 32,
      aimTargetX: 0,
      aimTargetZ: 0,
      autoAimSpoon: true,
      colorTempK: 4100,
      dimmerPct: 115,
      beamFocusPct: 62,
      showBeamCone: true,
      beamConeOpacity: 0.85,
      relicBouncePct: 90,
    },
  },
  {
    id: "raking_grain",
    label: "Raking Grain",
    hint: "Low grazing warm beam revealing carved relief",
    config: {
      presetId: "raking_grain",
      baseAzimuthDeg: -168,
      baseRadiusMm: 210,
      lowerArmLenMm: 86,
      lowerArmPitchDeg: 46,
      upperArmLenMm: 84,
      upperArmPitchDeg: -8,
      aimTargetX: -12,
      aimTargetZ: 0,
      autoAimSpoon: true,
      colorTempK: 2800,
      dimmerPct: 125,
      beamFocusPct: 72,
      showBeamCone: true,
      beamConeOpacity: 1.15,
      relicBouncePct: 130,
    },
  },
  {
    id: "far_ambient",
    label: "Far Ambient",
    hint: "Extended reach with softer, cooler wide falloff",
    config: {
      presetId: "far_ambient",
      baseAzimuthDeg: -140,
      baseRadiusMm: 268,
      lowerArmLenMm: 162,
      lowerArmPitchDeg: 78,
      upperArmLenMm: 138,
      upperArmPitchDeg: 42,
      aimTargetX: 0,
      aimTargetZ: 0,
      autoAimSpoon: true,
      colorTempK: 3000,
      dimmerPct: 135,
      beamFocusPct: 22,
      showBeamCone: true,
      beamConeOpacity: 0.72,
      relicBouncePct: 145,
    },
  },
  {
    id: "front_inspect",
    label: "Front Right",
    hint: "Swung around front-right for bowl hollow check",
    config: {
      presetId: "front_inspect",
      baseAzimuthDeg: 38,
      baseRadiusMm: 218,
      lowerArmLenMm: 122,
      lowerArmPitchDeg: 68,
      upperArmLenMm: 108,
      upperArmPitchDeg: 18,
      aimTargetX: -36,
      aimTargetZ: 0,
      autoAimSpoon: true,
      colorTempK: 5000,
      dimmerPct: 105,
      beamFocusPct: 58,
      showBeamCone: true,
      beamConeOpacity: 0.68,
      relicBouncePct: 75,
    },
  },
];

export interface TableSetupPreset {
  id: string;
  label: string;
  summary: string;
  deckTheme: TableDeckTheme;
  toolLayoutMode: "bench" | "pegboard";
  showCockpitGrid: boolean;
  clampStyle: TableClampStyle;
  lampConfig: StudioLampConfig;
}

export const TABLE_SETUP_PRESETS: TableSetupPreset[] = [
  {
    id: "atelier_solo",
    label: "Atelier Solo",
    summary: "Warm drafting deck · free tools · 3200K lamp",
    deckTheme: "atelier_wood",
    toolLayoutMode: "bench",
    showCockpitGrid: true,
    clampStyle: "corner_l",
    lampConfig: { ...DEFAULT_STUDIO_LAMP_CONFIG },
  },
  {
    id: "pegboard_lab",
    label: "Pegboard Lab",
    summary: "Alloy deck · racked tool array · overhead task",
    deckTheme: "cockpit_alloy",
    toolLayoutMode: "pegboard",
    showCockpitGrid: true,
    clampStyle: "low_profile",
    lampConfig: { ...LAMP_POSE_PRESETS[1].config },
  },
  {
    id: "precision_engrave",
    label: "Precision Carve",
    summary: "Slate grid · pegboard · raking relief beam",
    deckTheme: "slate_grid",
    toolLayoutMode: "pegboard",
    showCockpitGrid: true,
    clampStyle: "vacuum",
    lampConfig: { ...LAMP_POSE_PRESETS[2].config },
  },
  {
    id: "night_observatory",
    label: "Night Lab",
    summary: "Dark slate · bench tools · wide ambient glow",
    deckTheme: "slate_grid",
    toolLayoutMode: "bench",
    showCockpitGrid: false,
    clampStyle: "low_profile",
    lampConfig: { ...LAMP_POSE_PRESETS[3].config },
  },
  {
    id: "drafting_blueprint",
    label: "Drafting Bay",
    summary: "Alloy grid · pegboard · 5000K neutral check",
    deckTheme: "cockpit_alloy",
    toolLayoutMode: "pegboard",
    showCockpitGrid: true,
    clampStyle: "corner_l",
    lampConfig: { ...LAMP_POSE_PRESETS[4].config },
  },
];

export function applyTableSetupPreset(
  current: TableSetupConfig,
  preset: TableSetupPreset
): TableSetupConfig {
  return {
    ...current,
    tablePresetId: preset.id,
    deckTheme: preset.deckTheme,
    toolLayoutMode: preset.toolLayoutMode,
    showCockpitGrid: preset.showCockpitGrid,
    lampConfig: { ...preset.lampConfig },
    stocks: current.stocks.map((s, idx) =>
      idx === 0 && !s.locked && !current.lockStocksAndClamps
        ? { ...s, clampStyle: preset.clampStyle }
        : s
    ),
  };
}

export function resolveLampConfig(tableSetup?: TableSetupConfig): StudioLampConfig {
  return {
    ...DEFAULT_STUDIO_LAMP_CONFIG,
    ...(tableSetup?.lampConfig ?? {}),
  };
}
