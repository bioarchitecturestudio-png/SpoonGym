import { z } from "zod";

export type UnitType = "mm" | "in";

export type ViewMode = "top" | "front" | "2.5d";

export type ToolMode = "select" | "move" | "rotate" | "scale" | "add_point" | "dimension";

export type WoodFinish =
  | "technical"
  | "wood_cherry"
  | "wood_walnut"
  | "wood_maple"
  | "wood_olive"
  | "wood_ash"
  | "wood_oak";

export type RenderStyle = WoodFinish;

export type ProductCategory = 
  | "CLASSIC SPOON"
  | "DEEP SPOON"
  | "LADLE"
  | "BAKERY PEEL"
  | "BAKERY PADDLE"
  | "CARNITAS PADDLE"
  | "MOLE SPOON"
  | "BREWERY UTENSIL"
  | "INDUSTRIAL UTENSIL"
  | "CUSTOM";

export type ServiceLevel = "CUSTOM" | "SMALL SERIES" | "PROFESSIONAL" | "INDUSTRIAL";

export type DesignStatus = 
  | "DRAFT"
  | "CUSTOMIZED"
  | "VALIDATED"
  | "QUOTE_REQUESTED"
  | "QUOTED"
  | "APPROVED"
  | "IN_PRODUCTION"
  | "QUALITY_CONTROL"
  | "READY"
  | "COMPLETED"
  | "CANCELLED";

export interface Point2D {
  x: number;
  y: number;
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface ControlPoint {
  id: string;
  name?: string;
  x: number;
  y: number;
  z: number;
  handleIn: Point2D;
  handleOut: Point2D;
  smooth: boolean;
  locked: boolean;
  componentType?: "bowl" | "neck" | "handle" | "perforation";
  mirrorId?: string; // ID of paired symmetric point
}

export interface GeometryPath {
  points: ControlPoint[];
  closed: boolean;
}

export type HoleShapeType =
  | "regular_polygon"
  | "slot"
  | "rectangle"
  | "custom_polyline"
  | "circle";

export type HolePatternType = "single" | "linear_x" | "linear_y" | "grid" | "radial";

export interface HolePerforationItem {
  id: string;
  name: string;
  shapeType: HoleShapeType;
  center: Point2D; // mm relative to spoon tip / bowl
  radius: number; // mm (circumscribed radius or primary size)
  width: number; // mm (for slot or rectangle)
  height: number; // mm (for slot or rectangle)
  sides: number; // For regular polygon: 3 (triangle), 4 (diamond/square), 5, 6 (hexagon), 8 (octagon)
  rotationDeg: number;
  filletRadius: number; // mm fillet applied to corners
  perVertexFillets?: Record<number, number>;
  customVertices?: Point2D[]; // Relative to center (mm)
  pattern: HolePatternType;
  patternCount: number; // Array count
  patternSpacing: number; // mm spacing between copies
  enabled: boolean;
}

export type TextCustomizationTechnique = "laser_marked" | "carved";
export type TextCustomizationAlignment = "left" | "center" | "right";
export type TextCustomizationVAlign = "top" | "center" | "bottom";
export type TextCustomizationZone = "upper_grip" | "mid_handle" | "butt_end" | "custom";
export type TextCharFinish =
  | "charred_black"
  | "amber_toast"
  | "deep_carbon"
  | "gold_inlay"
  | "raw_chisel";

export interface HandleCustomization {
  enabled: boolean;
  text: string;
  technique: TextCustomizationTechnique; // "laser_marked" | "carved"
  fontId: string;
  fontFamily: string;
  fontSizeMm: number; // mm (3 - 30 mm)
  letterSpacingMm: number; // tracking in mm (-1.0 to +15.0 mm)
  alignment: TextCustomizationAlignment;
  verticalAlign: TextCustomizationVAlign;
  zone: TextCustomizationZone;
  offsetX: number; // offset along handle (mm)
  offsetY: number; // lateral offset across handle (mm)
  rotationDeg: number; // degrees (0 = along handle, 90 = vertical, etc.)
  carveDepthMm: number; // 0.2 - 3.0 mm
  charFinish: TextCharFinish;
  isUppercase: boolean;
  isItalic: boolean;
  isBold: boolean;
  targetRegion?: "handle" | "head" | "auto";
  surfaceSide?: "upper" | "lower";
  autoBestPlane?: boolean;
  contentType?: "text" | "vector" | "both";
  vectorPreset?: "none" | "leaf" | "wheat" | "diamond" | "wave" | "compass" | "custom_svg";
  customSvgDataUrl?: string;
  showPlaneGuide?: boolean;
}

export interface SpoonConcavityDefinition {
  enabled: boolean; // toggle cutter entity
  applyBooleanDifference: boolean; // boolean solid difference subtraction from blank
  showGhostedCutter: boolean; // translucent ghosted cutter wireframe / volume
  showNurbsIsocurves: boolean; // display continuous NURBS UV isocurves & mesh network
  centerX: number; // longitudinal position from tip in mm
  centerY: number; // lateral offset across centerline in mm (0 for symmetric)
  centerZ: number; // elevation offset in mm relative to rim plane
  length: number; // longitudinal length / semi-major diameter (mm)
  width: number; // transverse width / semi-minor diameter (mm)
  depth: number; // concavity scoop depth (mm)
  eggAsymmetry: number; // ovoid asymmetry / egginess factor (-50 to +50; >0 gives slender tip & rounder shoulder)
  tiltAngleDeg: number; // pitch tilt angle in degrees (-20 to +25 deg)
  uniformScale: number; // uniform scale factor (0.2 to 3.0)
  scaleX: number; // non-uniform scale X (longitudinal)
  scaleY: number; // non-uniform scale Y (transverse)
  scaleZ: number; // non-uniform scale Z (depth)
  wallThickness: number; // solid watertight shell thickness (mm)
  lipChamferRadius?: number; // rim transition blend radius (mm)
}

export type SurfacePatternMode =
  | "none"
  | "parallel"
  | "contour_iso"
  | "hybrid";
export type SurfacePatternZone = "bowl" | "handle" | "full";
export type RemeshMode = "uniform" | "adaptive" | "smooth_subdiv";
export type EdgeProfileMode = "smooth" | "fillet" | "chamfer";
export type CncTabStyle = "rectangular" | "ramped_3d";
export type PatternVisualStyle =
  | "luminous_tubes"
  | "engraved_ribbon"
  | "laser_wire"
  | "toolpath_dots";

export interface SurfacePatternConfig {
  enabled: boolean;
  seed: number;
  mode: SurfacePatternMode;
  zone: SurfacePatternZone;
  parallelSpacingMm: number;
  parallelAngleDeg: number;
  parallelWaveAmpMm: number;
  parallelWaveFreq: number;
  isoRingCount?: number;
  edgeInsetMm?: number;
  visualStyle?: PatternVisualStyle;
  lineWidthMm?: number;
  showSequenceB?: boolean;
  showBlockStock?: boolean;
  cncBlockMarginMm: number;
  cncBlockThicknessMm: number;
  cncPinDiameterMm: number;
  carveDepthMm: number;
}

export interface SubdividingPlane {
  id: string;
  name: string;
  positionT: number; // 0..1 normalized station along spoon length
  active: boolean;
  cutMode: "none" | "cut_before" | "cut_after";
  trimWidthFactor: number; // 0.35..1.8 multiplier on local width
  pullPushMm: number; // -20..+20 vertical offset (pull up / push down)
  pinchFactor: number; // 0.35..1.8 lateral squeeze/flare falloff
  thicknessScale: number; // 0.5..1.8 local thickness multiplier
}

export interface SculptControlPoint3D {
  id: string;
  label: string;
  u: number; // 0..1 normalized length
  v: number; // -1..1 normalized lateral position
  pullY: number; // -18..+18 mm vertical pull/push
  pinch: number; // -12..+12 mm lateral pinch/flare
  radius: number; // 0.08..0.28 normalized gaussian falloff radius
}

export interface RemeshConfig {
  mode: RemeshMode;
  segmentsX: number; // 24..240
  segmentsRadial: number; // 12..96
  smoothPasses: number; // 0..6 Taubin Laplacian fairing passes
  curvatureBias?: number; // 0..1 curvature-adaptive ring packing strength
  preserveRim?: boolean; // Protect fillet/chamfer rim bevels during fairing
  wireOverlay?: boolean;
  edgeProfile?: EdgeProfileMode;
  edgeBevelMm?: number; // 0..4.0 mm rim fillet or chamfer size
  topoOverlay?: boolean;
  topoBandCount?: number; // 6..24 iso-elevation contour rings
  showEdgeSeam?: boolean;
}

export interface CncProfilingTabsConfig {
  enabled: boolean;
  count: number; // 2..8 holding tabs around perimeter
  widthMm: number; // 3..14 mm
  heightMm: number; // 1.5..5.5 mm
  style: CncTabStyle;
  offsetShiftPct: number; // 0..100 shift tab positions along loop
}

export interface SculptState {
  enabled: boolean;
  planes: SubdividingPlane[];
  controlPoints: SculptControlPoint3D[];
  activePlaneId: string | null;
  trimStartT: number; // 0..0.45 clip start
  trimEndT: number; // 0.55..1.0 clip end
  remesh?: RemeshConfig;
}

export interface DesignParameters {
  overallLength: number; // mm
  maximumWidth: number; // mm
  bowlLength: number; // mm
  bowlWidth: number; // mm
  bowlDepth: number; // mm
  handleLength: number; // mm
  handleWidth: number; // mm
  handleThickness: number; // mm
  neckWidth: number; // mm
  curvature: number; // 0 - 100 factor
  taper: number; // 0 - 100 factor
  symmetry: boolean; // default true
  hasSlots?: boolean; // For brewery/stirrer utensils
  slotCount?: number;
  cncTabs?: CncProfilingTabsConfig;
  // Bakery Peel & Hanging Perforation features
  bladeShape?: "oval" | "rectangular" | "round_boule" | "long_loader" | "chisel_nose";
  hasHangingHole?: boolean; // Perforation at the end of the stick
  hangingHoleDiameter?: number; // mm (e.g. 10 - 16 mm)
  hangingHoleOffset?: number; // mm from handle butt end (e.g. 18 - 30 mm)
  hangingHole?: HangingHoleConfig;
  hangingLanyard?: "none" | "leather_lace" | "cotton_cord" | "hemp_twine";
  hangingLaceColor?: string; // Custom hex color for the lanyard lace (e.g. cognac #8B4513, crimson #991B1B)
  leadingBevelAngleDeg?: number; // Wedge lead angle for peeling bread
  // Advanced Filleted Hole / Perforation Generator
  customPerforations?: HolePerforationItem[];
  // Handle Text Customization (Laser Marked / Carved)
  handleCustomization?: HandleCustomization;
  // Spoon Concavity & Ovoid Cutter Definition
  spoonConcavity?: SpoonConcavityDefinition;
  // Parametric Surface Patterns & Double-Sequence 3-Axis CNC Vectors
  surfacePattern?: SurfacePatternConfig;
  // Direct 3D Sculpt & Subdividing Plane Deformations
  sculptState?: SculptState;
  // Multi-Stock Machining Table, Custom Toolset & Cockpit HUD State (persisted with project)
  tableSetup?: TableSetupConfig;
  // Material science & Craftsmanship
  woodSpecies?: string;
  grainOrientation?: string;
  wallThickness?: number;
}

export type HangingHoleShape = "round" | "teardrop" | "stadium_slot";
export type HangingHoleEdgeProfile = "square" | "fillet" | "chamfer" | "both";
export type HangingHolePocketStyle =
  | "helical_bore"
  | "concentric_spiral"
  | "adaptive_trochoidal"
  | "plunge_step";

export interface HangingHoleConfig {
  enabled: boolean;
  shape: HangingHoleShape;
  diameterMm: number; // 4..26 mm
  slotLengthMm: number; // 6..38 mm (used for stadium_slot)
  offsetFromTipMm: number; // 10..48 mm
  lateralOffsetMm: number; // -8..8 mm
  edgeProfile: HangingHoleEdgeProfile;
  filletRadiusMm: number; // 0.3..4.0 mm
  chamferDepthMm: number; // 0.3..4.0 mm
  chamferAngleDeg: number; // 30..60 deg (45 deg standard)
  pocketStyle: HangingHolePocketStyle;
  stepdownMm: number; // 0.5..4.0 mm
  finishSpringPass: boolean;
  showPocketPreview: boolean;
}

export type StudioLampPresetId =
  | "hero_left"
  | "overhead_task"
  | "raking_grain"
  | "far_ambient"
  | "front_inspect"
  | "custom";

export interface StudioLampConfig {
  presetId?: StudioLampPresetId;
  baseAzimuthDeg: number; // -180..180 deg around workbench center
  baseRadiusMm: number; // 145..295 mm
  lowerArmLenMm: number; // 70..190 mm
  lowerArmPitchDeg: number; // 24..88 deg above horizontal
  upperArmLenMm: number; // 55..200 mm
  upperArmPitchDeg: number; // -45..68 deg relative to horizontal
  aimTargetX: number; // -120..120 mm
  aimTargetZ: number; // -85..85 mm
  autoAimSpoon: boolean;
  colorTempK: number; // 2400..6500 K
  dimmerPct: number; // 0..200 %
  beamFocusPct: number; // 0 (wide flood) .. 100 (tight spot)
  showBeamCone: boolean;
  beamConeOpacity: number; // 0..1.6
  relicBouncePct: number; // 0..200 %
  tablePoolPct?: number; // legacy (fake halo disabled by default)
  lightingRigMode?: "balanced" | "softbox" | "raking" | "dramatic";
  overheadSoftboxPct?: number; // 0..200 % real RectAreaLight overhead panel
  sideStripPct?: number; // 0..200 % elongated rim RectAreaLight strip
  envIblPct?: number; // 0..150 % RoomEnvironment IBL intensity
  ambientPct?: number; // 0..200 % hemisphere ambient light
  keyLightPct?: number; // 0..200 % studio key directional light
  fillLightPct?: number; // 0..200 % cool sky fill light
  rimLightPct?: number; // 0..200 % edge separation rim light
}

export type TableClampStyle = "corner_l" | "low_profile" | "vacuum" | "none";
export type TableToolKind =
  | "caliper"
  | "carving_knife"
  | "hook_knife"
  | "end_mill"
  | "ball_nose"
  | "v_bit"
  | "dowel_jig"
  | "sandpaper_pad"
  | "square"
  | "brass_compass";
export type TableDeckTheme = "cockpit_alloy" | "atelier_wood" | "slate_grid";

export type WorkOffsetOrigin = "G54" | "G55" | "G56" | "G57" | "G58" | "G59";

export type CockpitFocusPreset = "design" | "inspect" | "sim";

export interface CustomCncToolItem {
  id: string;
  name: string;
  toolType: "ball_nose" | "tapered_ball" | "upcut_spiral" | "downcut_spiral" | "compression" | "v_bit";
  toolDiameterMm: number;
  shankDiameterMm: number;
  fluteLengthMm: number;
  stickoutMm: number;
  flutes: number;
  recommendedRpm?: number;
  recommendedFeedMmMin?: number;
}

export interface StockMachiningProfile {
  machineId: "desktop_3018" | "hobby_belt" | "prosumer_leadscrew" | "industrial_vfd";
  toolType: "ball_nose" | "tapered_ball" | "upcut_spiral" | "downcut_spiral" | "compression" | "v_bit";
  toolDiameterMm: number;
  flutes: number;
  rpm: number;
  feedMmMin: number;
  stepoverPct: number;
  passDepthMm?: number;
  stickoutMm?: number;
  fluteLengthMm?: number;
  customToolId?: string;
  dustCollectorOn?: boolean;
}

export interface SafetyChecklistState {
  ppeDust: boolean;
  clampsChecked: boolean;
  originZeroed: boolean;
  colletTorqued: boolean;
  dryRunClear: boolean;
}

export interface CustomStockItem {
  id: string;
  name: string;
  woodId: string;
  lengthMm: number;
  widthMm: number;
  thicknessMm: number;
  offsetX: number;
  offsetZ: number;
  rotationDeg: number;
  isActive: boolean;
  visible?: boolean;
  locked?: boolean;
  originCode?: WorkOffsetOrigin;
  clampStyle: TableClampStyle;
  clampConfig?: {
    plywoodThicknessMm: 12 | 18;
    screwInsetMm: number;
    screwDepthMm: number;
    includeGusset: boolean;
    cylindricalBark: boolean;
    showHoleCoords?: boolean;
  };
  machining?: StockMachiningProfile;
  branchScan?: {
    source: "parametric" | "stl" | "obj";
    fileName?: string;
    startDiaMm: number;
    midDiaMm?: number;
    endDiaMm: number;
    bowMm: number;
    barkFlatMm: number;
    spoonOffsetXMm?: number;
    spoonOffsetZMm?: number;
    spoonRotDeg?: number;
    volumeCm3: number;
    surfaceAreaCm2: number;
    fitOk: boolean;
    minMarginMm: number;
    wastePct: number;
  };
}

export interface CustomTableTool {
  id: string;
  name: string;
  kind: TableToolKind;
  offsetX: number;
  offsetZ: number;
  rotationDeg: number;
  visible: boolean;
}

export interface TableSetupConfig {
  deckTheme: TableDeckTheme;
  tablePresetId?: string;
  showCockpitGrid: boolean;
  showTelemetryHud: boolean;
  showCrossSectionHud: boolean;
  shadeInactiveStocks?: boolean;
  snapToGrid?: boolean;
  lockStocksAndClamps?: boolean;
  toolLayoutMode?: "bench" | "pegboard";
  lampConfig?: StudioLampConfig;
  cockpitPreset?: CockpitFocusPreset;
  crossSectionT: number; // 0..1 longitudinal section plane
  safetyChecklist?: SafetyChecklistState;
  customTools?: CustomCncToolItem[];
  stocks: CustomStockItem[];
  tools: CustomTableTool[];
}

export interface TransformState {
  position: Point3D;
  rotation: Point3D; // angles in degrees
  scale: Point3D;
}

export interface GridSettings {
  visible: boolean;
  spacing: number; // mm (1, 5, 10, 25, 50, 100)
  subdivisions: number;
  snap: boolean;
}

export interface SnapSettings {
  enabled: boolean;
  mode: "grid" | "point" | "curve" | "center" | "dimension";
  tolerance: number; // screen pixels
}

export interface DimensionItem {
  id: string;
  type: "linear" | "horizontal" | "vertical" | "radius" | "overall";
  label: string;
  valueMm: number;
  startPoint: Point2D;
  endPoint: Point2D;
  offset: number; // perpendicular offset distance
  isAuto: boolean;
}

export interface DisplaySettings {
  viewMode: ViewMode;
  renderStyle: WoodFinish;
  showDimensions: boolean;
  showGrid: boolean;
  showAxes: boolean;
  showSymmetryAxis: boolean;
  showHandles: boolean;
  showControlPoints: boolean;
  showBoundingBox: boolean;
  showCrossSections: boolean;
  showPolylinePreview?: boolean; // Toggle segmented polygon cage vs smooth spline
  polylineResolution?: number; // Segments per curve (e.g. 4 to 32)
  highPerformanceMode?: boolean;
  showPressureAnalysis?: boolean;
  pressureAnalysisLoadN?: number; // Simulated load in Newtons (5 - 50N, default 20N)
  pressureLoadPosition?: "bowl_tip" | "bowl_center" | "bowl_rim";
  pressureDisplayMode?: "heatmap" | "contours" | "both";
  showConcavityGhost?: boolean;
  showNurbsNetwork?: boolean;
}

export interface DesignStats {
  capacityMl: number; // Liquid/dry capacity in ml
  capacityRating: number; // 1-100 UX indicator
  reachCm: number; // Reach in cm
  reachRating: number; // 1-100
  robustnessRating: number; // 1-100 (neck/handle strength index)
  depthMm: number; // Scoop depth in mm
  depthRating: number; // 1-100
  complexityRating: number; // 1-100 (CNC toolpath index)
  cavityVolumeMl?: number; // Volume in ml
  estimatedMassGrams?: number; // Total mass in grams
}

export interface ManufacturingMetadata {
  recommendedServiceLevel: ServiceLevel;
  estimatedVolumeCm3: number;
  estimatedWeightGrams: number;
  recommendedWoodTypes: string[];
  boundingBox: {
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    minZ: number;
    maxZ: number;
    width: number;
    length: number;
    depth: number;
  };
  isFeasible: boolean;
  feasibilityNotes: string[];
}

export interface CustomerMetadata {
  customerName?: string;
  company?: string;
  email?: string;
  phone?: string;
  deliveryCity?: string;
  deliveryState?: string;
  deliveryCountry?: string;
  notes?: string;
}

export interface DesignState {
  id: string;
  version: number;
  name: string;
  presetId: string;
  category: ProductCategory;
  units: UnitType;
  parameters: DesignParameters;
  topGeometry: GeometryPath;
  frontGeometry: GeometryPath;
  transforms: TransformState;
  gridSettings: GridSettings;
  snapSettings: SnapSettings;
  dimensions: DimensionItem[];
  displaySettings: DisplaySettings;
  designStats: DesignStats;
  manufacturingMetadata: ManufacturingMetadata;
  customerMetadata: CustomerMetadata;
  status: DesignStatus;
  createdAt: string;
  updatedAt: string;
}

export interface UtensilPreset {
  id: string;
  name: string;
  category: ProductCategory;
  tagline: string;
  description: string;
  defaultUnits: UnitType;
  parameters: DesignParameters;
  recommendedServiceLevels: ServiceLevel[];
  recommendedWoods: string[];
  idealUseCases: string[];
  previewSvgSnippet?: string;
}

export interface FabricationCenter {
  id: string;
  name: string;
  city: string;
  state: string;
  country: string;
  active: boolean;
  capabilities: string[];
  materials: string[];
  productCategories: ProductCategory[];
  serviceLevels: ServiceLevel[];
  equipmentCapabilities: string[];
  finishingCapabilities: string[];
  maximumDimensions: {
    lengthMm: number;
    widthMm: number;
    thicknessMm: number;
  };
  minimumDimensions: {
    lengthMm: number;
    widthMm: number;
  };
  capacityProfile: "Low" | "Medium" | "High" | "Industrial";
  availabilityStatus: "Available" | "Limited Capacity" | "High Demand";
  deliveryZones: string[];
  contact: {
    email: string;
    phone: string;
    leadContact: string;
  };
  publicDescription: string;
  highlights: string[];
}

export interface FacilityRecommendation {
  designId: string;
  facilityId: string;
  facilityName: string;
  score: number; // 0 - 100
  scoreBreakdown: {
    capabilitiesScore: number;
    dimensionsScore: number;
    quantityScore: number;
    serviceLevelScore: number;
    logisticsScore: number;
  };
  reasons: string[];
  alternatives: Array<{
    facilityId: string;
    facilityName: string;
    score: number;
    reason: string;
  }>;
  generatedAt: string;
}

export interface PricingBreakdown {
  quantity: number;
  serviceLevel: ServiceLevel;
  baseDesignCost: number;
  customizationCost: number;
  materialCost: number;
  fabricationCost: number;
  finishingCost: number;
  packagingCost: number;
  estimatedDeliveryCost: number;
  volumeDiscountPercentage: number;
  volumeDiscountAmount: number;
  subtotal: number;
  estimatedTaxes: number;
  total: number;
  unitPrice: number;
  currency: string;
}

export interface CustomerInformation {
  fullName: string;
  email: string;
  company?: string;
  phone?: string;
  deliveryAddress: string;
  notes?: string;
}

export type OrderStatus =
  | "DRAFT"
  | "PENDING_REVIEW"
  | "QUOTED"
  | "ACCEPTED"
  | "APPROVED"
  | "IN_PRODUCTION"
  | "QUALITY_CONTROL"
  | "READY"
  | "COMPLETED"
  | "CANCELLED";

export interface Quote {
  id: string;
  designId: string;
  designVersion: number;
  designName?: string;
  customer: CustomerInformation;
  pricing: PricingBreakdown;
  selectedFacilityId: string;
  selectedFacilityName?: string;
  status: "PENDING_REVIEW" | "PENDING_CONFIRMATION" | "QUOTED" | "ACCEPTED" | "REJECTED" | "EXPIRED";
  notes?: string;
  validUntil?: string;
  expiresAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface Order {
  id: string;
  quoteId?: string;
  designId: string;
  designVersion: number;
  designName: string;
  customerName: string;
  customerEmail: string;
  customerCompany?: string;
  quantity: number;
  serviceLevel: ServiceLevel;
  fabricationCenterId: string;
  fabricationCenterName: string;
  totalAmount: number;
  currency: string;
  status: "DRAFT" | "SUBMITTED" | "APPROVED" | "IN_FABRICATION" | "QUALITY_CHECK" | "READY" | "DISPATCHED" | "COMPLETED";
  createdAt: string;
  updatedAt: string;
}

// Zod schemas for AI Assistant operations
export const DesignOperationSchema = z.object({
  type: z.enum([
    "setParameter",
    "increase",
    "decrease",
    "move",
    "scale",
    "rotate",
    "setUnit",
    "setView",
    "setPreset",
    "setWoodFinish"
  ]),
  target: z.string(), // parameter key or axis or preset id
  value: z.union([z.number(), z.string(), z.boolean()]),
  unit: z.string().optional(),
  description: z.string().optional()
});

export type DesignOperation = z.infer<typeof DesignOperationSchema>;

export interface AICommandResponse {
  interpretedIntent: string;
  operations: DesignOperation[];
  summaryMessage: string;
  diffSummary: Array<{
    property: string;
    oldValue: string | number;
    newValue: string | number;
    changeText: string;
  }>;
}
