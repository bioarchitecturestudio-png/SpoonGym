export type Language = "en" | "es";

export interface TranslationDictionary {
  // Common
  appTitle: string;
  systemSubtitle: string;
  version: string;
  presets: string;
  generator: string;
  points: string;
  parameters: string;
  aiAssistant: string;
  designState: string;
  exportSvg: string;
  exportJson: string;
  requestQuote: string;
  library: string;
  adminOps: string;
  resetLayout: string;
  layout: string;
  windows: string;
  themes: string;
  gnomes: string;
  sanctuary: string;
  beeHive: string;
  spawnGnome: string;
  toggleSound: string;
  language: string;
  systemPipeline: string;

  // Layout presets
  presetDefault: string;
  presetCascade: string;
  presetTile: string;
  presetDockRight: string;
  presetWorkbench: string;
  presetAutoArray: string;

  // Window Titles
  winParameters: string;
  winStats: string;
  winSanctuary: string;
  winBeeHive: string;
  winTransform: string;
  winCoords: string;
  winPointControl: string;
  winPipeline: string;

  // Parameters
  bowlSection: string;
  handleSection: string;
  materialSection: string;
  bowlLength: string;
  bowlWidth: string;
  bowlDepth: string;
  wallThickness: string;
  handleLength: string;
  handleWidth: string;
  handleThickness: string;
  handleCurvature: string;
  handleTaper: string;
  woodSpecies: string;
  finishType: string;
  serviceLevel: string;
  symmetry: string;

  // Stats & Telemetry
  telemetryTitle: string;
  recommendedService: string;
  totalLength: string;
  totalWidth: string;
  maxThickness: string;
  estimatedVolume: string;
  estimatedMass: string;
  rigidityIndex: string;
  foodSafetyRating: string;
  estimatedCncTime: string;
  wasteFactor: string;
  grainOrientation: string;

  // Viewport & Tools
  viewTop: string;
  viewFront: string;
  viewSide: string;
  viewIso: string;
  view25D: string;
  toolSelect: string;
  toolMove: string;
  toolScale: string;
  toolRotate: string;
  grid: string;
  snap: string;
  dimensions: string;
  handles: string;
  performance: string;
  undo: string;
  redo: string;
  zoomIn: string;
  zoomOut: string;
  fitScreen: string;

  // Sanctuary & Gnomes
  grottoTitle: string;
  grottoSubtitle: string;
  praiseButton: string;
  praiseSuccess: string;
  tellJokeButton: string;
  woodlandArtisansTitle: string;
  activeSprites: string;
  faithPoints: string;
  relicName: string;
  relicLore: string;

  // Quoting & Fabrication Pipeline
  quoteModalTitle: string;
  facilityRecommenderTitle: string;
  facilityRecommendationType: string;
  recommendAuto: string;
  recommendSelect: string;
  recommendManual: string;
  unitPrice: string;
  totalPrice: string;
  estimatedDays: string;
  leadTime: string;
  quantitySelect: string;
  orderPackageButton: string;
  packageContents: string;
  generateEmail: string;
  fabricationPartner: string;
  facilityPrimary: string;
  facilityLocation: string;
  productionStatus: string;
  deliveryEstimate: string;
  pipelineNodePresets: string;
  pipelineNodeGenerator: string;
  pipelineNodeDesignState: string;
  pipelineNodeFacility: string;
  pipelineNodeEmail: string;
  pipelineNodeFabrication: string;
  pipelineNodeProduction: string;
  pipelineNodeDelivery: string;
}
