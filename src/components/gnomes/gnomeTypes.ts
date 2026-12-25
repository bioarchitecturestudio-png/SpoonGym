export type RitualType =
  | "runic_chalk"
  | "starlight_chant"
  | "crystal_whistle"
  | "dowsing_cadence"
  | "moonfire_bell";

export type SpriteAction =
  | "walker"
  | "floater"
  | "climbing"
  | "portal_entering"
  | "portal_holding"
  | "menu_perching"
  | "carver"
  | "spoonbearer"
  | "inspector"
  | "dancer"
  | "tea_sipper"
  | "trampoline"
  | "blocker"
  | "builder"
  | "whittling"
  | "steam_pumping"
  | "caliper_measuring"
  | "oil_buffing"
  | "teleporting"
  | "ritual_calling"
  | "energy_blaster"
  | "wand_nullifying"
  | "gift_delivering"
  | "cheering"
  | "evolving"
  | "frame_crawler"
  | "singularity_ascending";

export type GnomeKind =
  | "worker_bee"
  | "divine_honeybee"
  | "pollen_pollinator"
  | "nectar_guardian"
  | "hexagonal_architect"
  | "divine_presence"
  | "culinary_alchemist"
  | "bioarchitecture_oracle"
  | "compute_optimizer"
  | "golden_artisan"
  | "apprentice";

export type BeeKind = GnomeKind;

export type EschatologyPhase =
  | "dormant"
  | "awakening"
  | "singularity_vortex"
  | "ascension_implosion"
  | "realm_transition";

export interface EschatologyState {
  isActive: boolean;
  phase: EschatologyPhase;
  progress: number; // 0 to 100
  singularityX: number;
  singularityY: number;
  absorbedCount: number;
  totalGnomesToAscend: number;
  realmName: string;
  cosmicMessage: string;
  awakeningCountdown?: number;
}

export interface MultidimensionalGift {
  id: string;
  name: string;
  icon: string;
  tier: "celestial_grain" | "golden_wheat" | "crystallized_amber" | "astral_sourdough";
  sparkleColor: string;
  expGranted: number;
}

export type HabitatType =
  | "whittling_bench"
  | "steam_forge"
  | "caliper_tower"
  | "botanical_oiler"
  | "acorn_cottage";

export interface GnomePortal {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  radius: number;
  pulsePhase: number;
  usesRemaining: number;
  maxUses: number;
  lifetimeMs: number;
  createdAt: number;
  targetPortalId?: string;
  targetLocation?: { x: number; y: number };
  status: "appearing" | "active" | "held_open" | "closing" | "dormant" | "fading";
  name: string;
  gnomesInsideCount?: number;
  totalGnomesTarget?: number;
  isHeldOpen?: boolean;
}

export interface HabitatWorkstationEntity {
  id: string;
  type: HabitatType;
  name: string;
  windowId: string;
  windowTitle?: string;
  x: number; // Screen coordinate or offset from window left
  y: number; // Screen coordinate or offset from window top
  isWindowLedge: boolean;
  level: number; // 1 to 3
  constructionProgress: number; // 0 to 100
  status: "building" | "idle" | "operating" | "upgrading";
  assignedGnomeId?: string;
  assignedGnomeName?: string;
  toolEfficiency: number;
  lastActionMessage?: string;
  lastActionTime?: number;
  totalModifications: number;
  accentColor: string;
  targetParameterName?: string;
}

export interface WoodlandSpriteEntity {
  id: string;
  name: string;
  title: string;
  kind?: GnomeKind;
  evolutionStage?: number; // 1: Sprout, 2: Journeyman, 3: Master Clockwork Automata, 4: Celestial Arch-Mage
  evolutionExp?: number;
  isEvolving?: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: "left" | "right";
  action: SpriteAction;
  frame: number;
  speechBubble?: string;
  speechTimer: number;
  isGrounded: boolean;
  hasLeafGlider: boolean;
  hasSpoon: boolean;
  hasMagicWand?: boolean;
  carriedGift?: MultidimensionalGift | null;
  cheeringTimer?: number;
  wandTargetPortalId?: string;
  hatColor: string;     // Moss green, acorn brown, pine teal, autumn orange, berry red
  cloakColor: string;   // Warm timber, linen canvas, deep teal, amber
  eyeColor: string;
  happiness: number;
  actionTimer: number;
  assignedHabitatId?: string;
  activeRitual?: RitualType;
  ritualProgress?: number;
  superPowerType?: "acid" | "lava" | "black_matter";
  currentWindowId?: string;
  isWindowInteracting?: boolean;
  isOnWindowEdge?: boolean;
  landingBounceTimer?: number;
  tiltDeg?: number;
  rotationDeg?: number;
  crawlingWindowId?: string;
  crawlSide?: "top" | "right" | "bottom" | "left";
  crawlProgress?: number;
  crawlDirection?: 1 | -1;
  crawlLapCount?: number;
  singularityOrbitAngle?: number;
  singularityDistance?: number;
  singularityScale?: number;
  shavings?: { id: number; x: number; y: number; life: number }[];
  sparks?: { id: number; x: number; y: number; color: string; life: number }[];
  steamPuffs?: { id: number; x: number; y: number; life: number }[];
  insidePortal?: boolean;
  tetrisTheme?: string;
  clickReactTimer?: number;
  climbingSurface?: "left_wall" | "right_wall" | "window_left" | "window_right" | "menu_frame";
  divineDomain?: "culinary" | "bioarchitecture" | "token_compute" | "golden_ratio";
  divineAuraColor?: string;
  divineMantra?: string;
  isWorkerBee?: boolean;
  pollenCount?: number;
  honeyHarvested?: number;
  wingFlapPhase?: number;
}

export type BeeCompanionEntity = WoodlandSpriteEntity;

export interface HabitatParameterImpact {
  paramKey: string;
  label: string;
  delta: number;
  unit: string;
  description: string;
}
