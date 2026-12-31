import React, { useRef, useEffect, useState, useCallback, useMemo } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { RectAreaLightUniformsLib } from "three/addons/lights/RectAreaLightUniformsLib.js";
import {
  CockpitFocusPreset,
  DesignState,
  PatternVisualStyle,
  RemeshMode,
  SubdividingPlane,
  SurfacePatternMode,
  SafetyChecklistState,
  SurfacePatternZone,
  TableSetupConfig,
  TableToolKind,
  WoodFinish,
} from "../../types/design";
import {
  buildFastSculptSpoonMesh,
  computeDensityStep,
  computeRefinedTopologyConfig,
  getDefaultSculptState,
  MESH_DENSITY_BOUNDS,
} from "../../geometry/sculptMeshEngine";
import {
  generateSurfacePatterns,
  getDefaultSurfacePattern,
} from "../../geometry/surfacePatternEngine";
import {
  createCncStockBlockGroup,
  createPatternVisualizationGroup,
  getPatternPalette,
} from "../../geometry/patternMeshBuilder";
import {
  createAcrylicGhostOverlayMaterial,
  createHyperWhiteShellMaterial,
  createInkOutlineHullMaterial,
  getOpticalInkHex,
  updateOpticalMaterialUniforms,
} from "../../shaders/hyperWhiteShaders";
import { createGhostedCutter3DGroup } from "../../geometry/spoonConcavity";
import {
  createProceduralWoodTextures,
  ProceduralWoodTextures,
} from "../../geometry/studioMaterials";
import {
  createVirtualWoodcraftStage,
  LampLiveTelemetry,
  resolveStageTheme,
  StageBackdropMode,
  updateStudioLampRig,
  updateVirtualWoodcraftStage,
  VirtualWoodcraftStageHandles,
} from "../../geometry/virtualWoodcraftStage";
import { FloatingSpecSheetHUD } from "../common/FloatingSpecSheetHUD";
import { EngravingInserterHUD } from "../common/EngravingInserterHUD";
import { HangingHoleHUD } from "../common/HangingHoleHUD";
import { LampLightingHUD } from "../common/LampLightingHUD";
import { MoodPresetsStrip, StudioMoodPreset } from "../common/MoodPresetsStrip";
import { BatchArrayAuditModal } from "../modals/BatchArrayAuditModal";
import { buildEngraving3DGroup } from "../../geometry/engravingPlaneEngine";
import { buildHangingHole3DGroup } from "../../geometry/hangingHoleEngine";
import { LAMP_POSE_PRESETS, resolveLampConfig } from "../../geometry/tablePresets";
import { computeWoodFeedSafety } from "../../analysis/woodFeedSafety";
import {
  createSmartTableDisplay,
  SmartTableDisplayData,
  SmartTableDisplayHandles,
  updateSmartTableDisplay,
} from "../../geometry/smartTableDisplay3D";
import {
  computeWoodcraftContextInsights,
  DEFAULT_WORKSHOP_ENV,
  SmartContextAlert,
  WorkshopEnvironmentConfig,
} from "../../analysis/woodcraftContextEngine";
import { SmartWoodcraftContextHUD } from "../common/SmartWoodcraftContextHUD";
import { WOOD_FINISH_PALETTE } from "../../shaders/simpleStudioShader";
import { useDesignStore, HistoryCategory } from "../../state/useDesignStore";
import {
  downloadCncDoubleSequenceDxf,
  downloadCncDoubleSequenceSvg,
} from "../../export/exportEngine";
import {
  computeStressSimulation,
  DEFAULT_STRESS_CONFIG,
  getStressRampCssGradient,
  StressColorRamp,
  StressLoadPos,
  StressMetricMode,
  StressSimulationConfig,
} from "../../analysis/stressField3D";
import {
  applyStressHeatmapToGeometry,
  createStressHeatmapMaterial,
  createStressOverlays3DGroup,
} from "../../geometry/stressHeatmap3D";
import {
  createHankinsonWoodStressOverlayMesh,
  updateHankinsonWoodStressUniforms,
} from "../../geometry/hankinsonWoodStressOverlay3D";
import { SectionBendingAnalyticsHUD } from "../common/SectionBendingAnalyticsHUD";
import {
  computeStructuralOptimization,
  DEFAULT_OPTIMIZER_CONFIG,
  SPOON_USE_CASES,
  StructuralOptimizerConfig,
} from "../../analysis/structuralOptimizer";
import { downloadTechnicalDossierPdf } from "../../export/technicalDossierPdf";
import {
  buildProgressiveCncPath3D,
  CncCalculatorInput,
  computeCncMachining,
  DEFAULT_CNC_CALC_INPUT,
} from "../../analysis/cncMachiningCalculator";
import { getWoodStructuralRecord, StructuralWoodId } from "../../materials/woodStructuralDataset";
import { CncWoodcraftHUD } from "../common/CncWoodcraftHUD";
import {
  createGrainFlowOverlayGroup,
  evaluateHankinsonStrength,
} from "../../geometry/grainFlow3D";
import {
  download3mfFile,
  downloadBinaryStl,
  downloadCncShopPackZip,
  downloadObjFile,
  ExportMeshStats,
  inspectExportMeshStats,
} from "../../export/mesh3DExportEngine";
import { Export3DShopPackModal } from "../common/Export3DShopPackModal";
import { WhatsNewModal } from "../common/WhatsNewModal";
import { QuickWalkthroughModal } from "../common/QuickWalkthroughModal";
import { resolveStudioShortcut } from "../../utils/studioShortcuts";
import { GoldenRatioLogo } from "../common/GoldenRatioLogo";
import { sanitizePlainText } from "../../utils/securitySanitizer";
import { createTopoMeshOverlayGroup } from "../../geometry/topoMeshOverlay3D";
import {
  AdvisorRecommendation,
  LocalAdvisorInput,
  runLocalFabricationAdvisor,
} from "../../analysis/localFabricationAdvisor";
import { LocalFabricationAssistantHUD } from "../common/LocalFabricationAssistantHUD";
import {
  buildGcodeToolpathProgram,
  DEFAULT_GCODE_PASS_VISIBILITY,
  DEFAULT_GCODE_PRECISION_CONFIG,
  GcodeFinishStrategy,
  GcodeOriginMode,
  GcodePassVisibility,
  GcodePostProcessor,
  GcodePrecisionConfig,
  GcodeProgram,
  GcodeSequence,
} from "../../analysis/gcodeToolpathEngine";
import {
  CncLabTab,
  CncPrecisionLabModal,
} from "../common/CncPrecisionLabModal";
import { useLanguage } from "../../state/useLanguage";
import {
  createGcodePreview3DGroup,
  GcodeColorMode,
  GcodePreviewHandles,
  syncGcodeCollisionMarkers,
  updateGcodePreviewProgress,
} from "../../geometry/gcodePreview3D";
import { syncClampScrewCollisionHighlight } from "../../geometry/clampScrewZones3D";
import {
  applyFeedOverrideToProgram,
  autoAvoidClampCollisions,
  checkActiveMoveClampCollision,
  GcodeCollisionEvent,
  parseExternalGcodeFile,
  runGcodeCollisionCheck,
} from "../../analysis/gcodeVerificationEngine";
import { GcodePreviewOverlayHUD } from "../common/GcodePreviewOverlayHUD";
import { BatchGcodeExportModal } from "../common/BatchGcodeExportModal";
import { Mach3DroCard } from "../common/Mach3DroCard";
import { ViewportQualityPopover } from "../common/ViewportQualityPopover";
import {
  focalLengthMmToFovDeg,
  formatShortViewTransform,
  loadViewportQualityPrefs,
  resolveEffectivePixelRatio,
  resolveThreeToneMapping,
  resolveToneMappingExposure,
  saveViewportQualityPrefs,
  VIEWPORT_QUALITY_PRESETS,
  ViewportQualityConfig,
  ViewportQualityPresetId,
} from "../../viewport/viewportQuality";
import {
  BlenderGridHandles,
  createBlenderPerspectiveGrid,
  updateBlenderPerspectiveGrid,
} from "../../viewport/blenderGridOverlay";
import {
  applyCuttingStockStyle,
  createCuttingSim3DGroup,
  CuttingSimHandles,
  CuttingSimStats,
  CuttingStockStyle,
  disposeCuttingSimHandles,
  stepCuttingSimChips,
  updateCuttingSimProgress,
} from "../../geometry/cncCuttingSim3D";
import {
  AnnotationCategory,
  buildDefaultSpoonAnnotations,
  computeSpoonFabricationMetrics,
  SpoonAnnotation3D,
  SpoonFabricationMetrics,
} from "../../analysis/spoonFabricationMetrics";
import {
  Annotations3DOverlay,
  ProjectedAnnotation,
} from "../common/Annotations3DOverlay";
import {
  applyTableClampCollisionVisuals,
  applyTableHoverHighlight,
  createDefaultTableSetup,
  createTableCustomItemsGroup,
  DEFAULT_SAFETY_CHECKLIST,
  disposeObjectTree,
  getToolActionMeta,
  normalizeSingleStockTableSetup,
  setActiveStockClampsVisible,
  setTableItemLocalPosition,
  ToolActionMeta,
} from "../../geometry/tableCustomItems3D";
import { SpoonCockpitTelemetryHUD } from "../common/SpoonCockpitTelemetryHUD";
import { PermanentCrossSectionHUD } from "../common/PermanentCrossSectionHUD";
import { TableSetupDrawer } from "../common/TableSetupDrawer";
import {
  computeMachiningSafetyStatus,
  MachiningSafetyHUD,
} from "../common/MachiningSafetyHUD";
import { SafetyGateModal } from "../common/SafetyGateModal";
import {
  Move,
  Scissors,
  ShieldAlert,
  SlidersHorizontal,
  Dices,
  Plus,
  Trash2,
  RotateCcw,
  Eye,
  FileDown,
  ChevronDown,
  ChevronUp,
  Layers,
  Minimize2,
  Activity,
  Grid3x3,
  Minus,
  Sparkles,
  Lock,
  Unlock,
} from "lucide-react";

interface ThreeDStudioViewportProps {
  design: DesignState;
  onSelectRenderStyle?: (style: WoodFinish) => void;
}

type SurfaceReviewMode =
  | "frosted_quartz"
  | "terracotta_ghost"
  | "hyper_white"
  | "xray_scan"
  | "pbr"
  | "titanium"
  | "clay"
  | "stress"
  | "wire";
type SculptToolMode = "orbit" | "pull" | "pinch";

function resolveIsLightStage(
  reviewMode: SurfaceReviewMode,
  backdropMode: StageBackdropMode
): boolean {
  if (backdropMode === "hyper_white" || backdropMode === "atelier") return true;
  if (backdropMode === "void") return false;
  return (
    reviewMode === "hyper_white" ||
    reviewMode === "frosted_quartz" ||
    reviewMode === "terracotta_ghost" ||
    reviewMode === "clay" ||
    reviewMode === "stress"
  );
}

function getStageBgHex(
  reviewMode: SurfaceReviewMode,
  isLightStage: boolean
): string {
  if (isLightStage) {
    if (reviewMode === "terracotta_ghost") return "#E6DFDA";
    if (reviewMode === "frosted_quartz") return "#ECE8E4";
    return "#F3F6FA";
  }
  if (reviewMode === "xray_scan") return "#050A14";
  if (reviewMode === "terracotta_ghost" || reviewMode === "frosted_quartz") return "#171311";
  return "#070D16";
}

export const ThreeDStudioViewport: React.FC<ThreeDStudioViewportProps> = ({
  design,
  onSelectRenderStyle,
}) => {
  const {
    updateSculptControlPoint,
    updateSubdividingPlane,
    addSubdividingPlane,
    deleteSubdividingPlane,
    updateSculptState,
    resetSculptState,
    updateSurfacePattern,
    randomizePatternSeed,
    updateParametersBatch,
    updateHandleCustomization,
    isEngravingHudOpen,
    setEngravingHudOpen,
    setBatchModalOpen,
    batchQueue,
    setPdfModalOpen,
    historyEntries,
    compareHistoryNodeId,
    compareMode,
    setCompareHistoryNodeId,
    setCompareMode,
    pipelineJumpRequest,
  } = useDesignStore();
  const { language } = useLanguage();
  const isEsUi = language === "es";

  const mountRef = useRef<HTMLDivElement | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const contentGroupRef = useRef<THREE.Group | null>(null);
  const gcodeGroupRef = useRef<THREE.Group | null>(null);
  const gcodeHandlesRef = useRef<GcodePreviewHandles | null>(null);
  const gcodeRafRef = useRef<number | null>(null);
  const cuttingSimGroupRef = useRef<THREE.Group | null>(null);
  const cuttingSimHandlesRef = useRef<CuttingSimHandles | null>(null);
  const cuttingChipRafRef = useRef<number | null>(null);
  const virtualStageRef = useRef<VirtualWoodcraftStageHandles | null>(null);
  const smartTableRef = useRef<SmartTableDisplayHandles | null>(null);
  const blenderGridRef = useRef<BlenderGridHandles | null>(null);
  const tableBayGroupRef = useRef<THREE.Group | null>(null);
  const sectionRingGroupRef = useRef<THREE.Group | null>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
  const fillLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const studioLampSpotRef = useRef<THREE.SpotLight | null>(null);
  const relicBounceLightRef = useRef<THREE.PointLight | null>(null);
  const tableWarmBounceRef = useRef<THREE.PointLight | null>(null);
  const overheadSoftboxRef = useRef<THREE.RectAreaLight | null>(null);
  const sideStripRef = useRef<THREE.RectAreaLight | null>(null);
  const woodTexCacheRef = useRef<Map<string, ProceduralWoodTextures>>(new Map());
  const heroFrameRef = useRef<{
    center: THREE.Vector3;
    distance: number;
    minY: number;
  }>({
    center: new THREE.Vector3(0, 0, 0),
    distance: 230,
    minY: -22,
  });
  const introRafRef = useRef<number | null>(null);
  const hasPlayedIntroRef = useRef(false);
  const cpMeshesRef = useRef<THREE.Mesh[]>([]);
  const planeMeshesRef = useRef<THREE.Group[]>([]);
  const rafScheduledRef = useRef<number | null>(null);
  const isSoftwareGlRef = useRef(false);
  const [sceneReadyTick, setSceneReadyTick] = useState(0);
  const [webglError, setWebglError] = useState<string | null>(null);

  const [reviewMode, setReviewMode] = useState<SurfaceReviewMode>("pbr");
  const [surfaceOpacity, setSurfaceOpacity] = useState<number>(0.76);
  const [ghostDepth, setGhostDepth] = useState<number>(0.72);
  const [inkWeight, setInkWeight] = useState<number>(0.85);
  const [hatchIntensity, setHatchIntensity] = useState<number>(0.38);
  const [backdropMode, setBackdropMode] = useState<StageBackdropMode>("void");
  const [workspaceMode, setWorkspaceMode] = useState<"sculpt" | "shop" | "batch" | "inspect">("inspect");
  const [activeMoodId, setActiveMoodId] = useState<string | null>("dark_shop");
  const [sculptTool, setSculptTool] = useState<SculptToolMode>("orbit");
  const [showPatterns, setShowPatterns] = useState(true);
  const [showPlanes, setShowPlanes] = useState(false);
  const [showPoints, setShowPoints] = useState(false);
  const [showCutter, setShowCutter] = useState(false);
  const [showSpecPlate, setShowSpecPlate] = useState(false);
  const [dockOpen, setDockOpen] = useState(false);
  const [dockTab, setDockTab] = useState<"moods" | "patterns" | "stress" | "render" | "planes" | "remesh">("moods");
  const [selectedCpId, setSelectedCpId] = useState<string | null>("cp_neck");
  const [stressConfig, setStressConfig] = useState<StressSimulationConfig>(DEFAULT_STRESS_CONFIG);

  // 3D Annotations & Live Fabrication Metrics State
  const [showAnnotations, setShowAnnotations] = useState(false);
  const [annotationCatFilter, setAnnotationCatFilter] = useState<Record<AnnotationCategory, boolean>>({
    geometry: true,
    material: true,
    fabrication: true,
    custom: true,
  });
  const [customAnnotations, setCustomAnnotations] = useState<SpoonAnnotation3D[]>([]);
  const [projectedAnnotations, setProjectedAnnotations] = useState<ProjectedAnnotation[]>([]);
  const [fabMetrics, setFabMetrics] = useState<SpoonFabricationMetrics>(() =>
    computeSpoonFabricationMetrics(null, design.parameters, "wood_walnut", null)
  );
  const [meshStats, setMeshStats] = useState({
    vertices: 0,
    triangles: 0,
    edges: 0,
    mode: "uniform" as RemeshMode,
    segmentsX: 96,
    segmentsRadial: 44,
    smoothPasses: 0,
    avgEdgeMm: 0,
    quadAspectScore: 0,
    densityTier: "Std" as "Draft" | "Low" | "Std" | "High" | "Ultra",
  });
  const spoonBboxRef = useRef<{ minX: number; maxX: number; minY: number; maxY: number; maxZ: number } | null>(null);
  const activeSpoonGeoRef = useRef<THREE.BufferGeometry | null>(null);
  const activePatternReliefGeosRef = useRef<THREE.BufferGeometry[]>([]);
  const [exportMeshStats, setExportMeshStats] = useState<ExportMeshStats>({
    vertices: 0,
    triangles: 0,
    bboxMm: { l: 0, w: 0, h: 0 },
  });
  const projVecRef = useRef(new THREE.Vector3());
  const projectAnnotationsRef = useRef<(() => void) | null>(null);

  const opticalMatsRef = useRef<THREE.ShaderMaterial[]>([]);
  const inkHullMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const woodStressMatRef = useRef<THREE.ShaderMaterial | null>(null);
  const acrylicShellMatsRef = useRef<{
    backMat?: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
    frontMat?: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial;
    rimMat?: THREE.LineBasicMaterial;
  }>({});
  const surfaceOpacityRef = useRef(surfaceOpacity);
  const ghostDepthRef = useRef(ghostDepth);
  const inkWeightRef = useRef(inkWeight);
  const hatchIntensityRef = useRef(hatchIntensity);
  surfaceOpacityRef.current = surfaceOpacity;
  ghostDepthRef.current = ghostDepth;
  inkWeightRef.current = inkWeight;
  hatchIntensityRef.current = hatchIntensity;

  const updateStress = useCallback((patch: Partial<StressSimulationConfig>) => {
    setStressConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const stressSim = useMemo(() => {
    if (reviewMode !== "stress" && !(reviewMode === "pbr" && stressConfig.woodStressOverlay)) {
      return null;
    }
    return computeStressSimulation(design, stressConfig);
  }, [reviewMode, design, stressConfig]);

  const [optConfig, setOptConfig] = useState<StructuralOptimizerConfig>(DEFAULT_OPTIMIZER_CONFIG);
  const updateOptConfig = useCallback((patch: Partial<StructuralOptimizerConfig>) => {
    setOptConfig((prev) => ({ ...prev, ...patch }));
    if (patch.useCase) {
      const uc = SPOON_USE_CASES[patch.useCase];
      if (uc) {
        setStressConfig((prev) => ({
          ...prev,
          loadN: uc.typicalLoadN,
          targetSafetyFactor: uc.targetSafetyFactor,
        }));
      }
    }
  }, []);

  const optimizationResult = useMemo(() => {
    if (reviewMode !== "stress") return null;
    return computeStructuralOptimization(design, stressConfig, optConfig);
  }, [reviewMode, design, stressConfig, optConfig]);

  const handleApplyOptimization = useCallback(() => {
    const res = optimizationResult || computeStructuralOptimization(design, stressConfig, optConfig);
    updateParametersBatch(res.optimizedParams);
  }, [optimizationResult, design, stressConfig, optConfig, updateParametersBatch]);

  const [showCncPanel, setShowCncPanel] = useState(false);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showWhatsNewModal, setShowWhatsNewModal] = useState(false);
  const [showLocalAdvisor, setShowLocalAdvisor] = useState(false);
  const [showContextHud, setShowContextHud] = useState(false);
  const [showHoleHud, setShowHoleHud] = useState(false);
  const [showLampHud, setShowLampHud] = useState(false);
  const [lampTelemetry, setLampTelemetry] = useState<LampLiveTelemetry | null>(null);
  const [showBenchProps, setShowBenchProps] = useState(true);
  const [workshopEnv, setWorkshopEnv] = useState<WorkshopEnvironmentConfig>(DEFAULT_WORKSHOP_ENV);
  const [cncInput, setCncInput] = useState<CncCalculatorInput>(() => {
    const r = design.displaySettings.renderStyle;
    const isWood = r && r !== "technical";
    return {
      ...DEFAULT_CNC_CALC_INPUT,
      woodId: isWood ? (r as StructuralWoodId) : DEFAULT_CNC_CALC_INPUT.woodId,
    };
  });

  const updateCnc = useCallback((patch: Partial<CncCalculatorInput>) => {
    setCncInput((prev) => ({ ...prev, ...patch }));
  }, []);

  useEffect(() => {
    const r = design.displaySettings.renderStyle;
    if (r && r !== "technical") {
      setCncInput((prev) =>
        prev.woodId === r ? prev : { ...prev, woodId: r as StructuralWoodId }
      );
    }
  }, [design.displaySettings.renderStyle]);

  const cncResult = useMemo(
    () => computeCncMachining(cncInput, design.parameters),
    [cncInput, design.parameters]
  );

  // Sci-Fi Cockpit Table Bay: multi-stock origin array, clickable virtual tools & safety
  const [showTableBay, setShowTableBay] = useState(false);
  const [showSafetyPanel, setShowSafetyPanel] = useState(false);
  const [showToolsMenu, setShowToolsMenu] = useState(false);
  const [showViewportQuality, setShowViewportQuality] = useState(false);
  const [viewportQuality, setViewportQuality] = useState<ViewportQualityConfig>(
    loadViewportQualityPrefs
  );
  const viewportQualityRef = useRef<ViewportQualityConfig>(viewportQuality);
  viewportQualityRef.current = viewportQuality;
  const isOrbitingRef = useRef(false);
  const orbitSettleTimerRef = useRef<number | null>(null);
  const [bufferInfo, setBufferInfo] = useState<{ w: number; h: number; dpr: number }>({
    w: 1280,
    h: 720,
    dpr: 1,
  });
  const [showQuickGuide, setShowQuickGuide] = useState(false);
  const [showBatchExportModal, setShowBatchExportModal] = useState(false);
  const [safetyGatePending, setSafetyGatePending] = useState<{
    actionLabel: string;
    proceed: () => void;
  } | null>(null);
  const [showToolboxStrip, setShowToolboxStrip] = useState(true);
  const [cncLabOpen, setCncLabOpen] = useState(false);
  const [cncLabTab, setCncLabTab] = useState<CncLabTab>("cam");
  const [gcodePrecision, setGcodePrecision] = useState<GcodePrecisionConfig>(
    DEFAULT_GCODE_PRECISION_CONFIG
  );
  const [hoveredTableItem, setHoveredTableItem] = useState<{
    key: string;
    category?: string;
    label: string;
    hint: string;
    actionLabel?: string;
    x: number;
    y: number;
  } | null>(null);
  const hoveredEntityKeyRef = useRef<string | null>(null);
  const smartHoverSummaryRef = useRef<{
    spoonLabel: string;
    spoonHint: string;
    edgeHint: string;
    holeLabel: string;
    holeHint: string;
    patternLabel: string;
    patternHint: string;
    engravingLabel: string;
    engravingHint: string;
    toolDataLine: string;
    halfL: number;
    halfW: number;
    clampHitCount: number;
  }>({
    spoonLabel: "Spoon Body",
    spoonHint: "Click to sculpt & finish",
    edgeHint: "Click to inspect edges & mesh",
    holeLabel: "Hanging Hole",
    holeHint: "Click to edit hole, fillet & pocket",
    patternLabel: "Surface Pattern",
    patternHint: "Click to customize relief pattern",
    engravingLabel: "Engraved Text",
    engravingHint: "Click to edit handle text",
    toolDataLine: "",
    halfL: 110,
    halfW: 24,
    clampHitCount: 0,
  });
  const openSmartTagMenuRef = useRef<(tagType: string, stockId?: string, toolKind?: TableToolKind) => void>(() => {});
  const tableClickCandidateRef = useRef<{
    x: number;
    y: number;
    entityType: "stock" | "tool" | "clamp" | "spoon" | "hole" | "pattern" | "engraving" | "edge" | "smart_plaque";
    stockId?: string;
    toolId?: string;
    toolKind?: TableToolKind;
    origOffsetX: number;
    origOffsetZ: number;
    startWorldX: number;
    startWorldZ: number;
    isActiveStock: boolean;
    isLocked: boolean;
    isPegboardSlot: boolean;
    dragging: boolean;
    lastX: number;
    lastZ: number;
    origAzimuthDeg?: number;
    origLowerPitchDeg?: number;
    origBaseRadiusMm?: number;
    lastLampCfg?: TableSetupConfig["lampConfig"];
  } | null>(null);
  const activeToolActionRef = useRef<ToolActionMeta["action"] | null>(null);
  const toolUiStateRef = useRef<{
    showCncPanel: boolean;
    showLocalAdvisor: boolean;
    showGcodePreview: boolean;
    showMach3Dro: boolean;
    showTelemetryHud: boolean;
    showCrossSectionHud: boolean;
    sculptTool: SculptToolMode;
    showPoints: boolean;
    dockOpen: boolean;
    dockTab: "moods" | "patterns" | "stress" | "render" | "planes" | "remesh";
  }>({
    showCncPanel: false,
    showLocalAdvisor: false,
    showGcodePreview: false,
    showMach3Dro: false,
    showTelemetryHud: false,
    showCrossSectionHud: false,
    sculptTool: "orbit",
    showPoints: false,
    dockOpen: false,
    dockTab: "moods",
  });
  const handleSelectActiveStockRef = useRef<(stockId: string) => void>(() => {});
  const triggerVirtualToolRef = useRef<(kind: TableToolKind) => void>(() => {});
  const tableSetupRef = useRef<TableSetupConfig | null>(null);
  const resolvedStageThemeRef = useRef<"atelier" | "drafting" | "night_shop">("night_shop");
  const commitLampConfigRef = useRef<(nextCfg: NonNullable<TableSetupConfig["lampConfig"]>) => void>(() => {});
  const commitTableItemMoveRef = useRef<
    (entityType: "stock" | "tool", id: string, nextX: number, nextZ: number) => void
  >(() => {});

  const tableSetup = useMemo<TableSetupConfig>(
    () =>
      normalizeSingleStockTableSetup(
        design.parameters.tableSetup,
        design.parameters,
        cncInput.woodId || "wood_walnut"
      ),
    [design.parameters, cncInput.woodId]
  );
  const activeStock = useMemo(
    () => tableSetup.stocks.find((s) => s.isActive) ?? tableSetup.stocks[0] ?? null,
    [tableSetup.stocks]
  );
  const safetyChecklist: SafetyChecklistState = useMemo(
    () => tableSetup.safetyChecklist ?? DEFAULT_SAFETY_CHECKLIST,
    [tableSetup.safetyChecklist]
  );
  const updateTableSetup = useCallback(
    (
      next: TableSetupConfig,
      historyMeta?: {
        action?: string;
        description?: string;
        category?: HistoryCategory;
        coalesceKey?: string;
      }
    ) => {
      const prevActive = activeStock;
      const nextActive = next.stocks.find((s) => s.isActive) ?? next.stocks[0] ?? null;
      const activeChanged =
        nextActive &&
        (!prevActive ||
          prevActive.id !== nextActive.id ||
          prevActive.thicknessMm !== nextActive.thicknessMm ||
          prevActive.woodId !== nextActive.woodId);

      const m = nextActive?.machining;
      const machiningChanged =
        Boolean(m) &&
        (!prevActive?.machining ||
          prevActive.id !== nextActive?.id ||
          prevActive.machining.machineId !== m?.machineId ||
          prevActive.machining.toolType !== m?.toolType ||
          prevActive.machining.toolDiameterMm !== m?.toolDiameterMm ||
          prevActive.machining.flutes !== m?.flutes ||
          prevActive.machining.rpm !== m?.rpm ||
          prevActive.machining.feedMmMin !== m?.feedMmMin ||
          prevActive.machining.stepoverPct !== m?.stepoverPct ||
          prevActive.machining.stickoutMm !== m?.stickoutMm);

      updateParametersBatch(
        {
          tableSetup: next,
          ...(activeChanged && nextActive
            ? {
                surfacePattern: {
                  ...(design.parameters.surfacePattern || getDefaultSurfacePattern()),
                  cncBlockThicknessMm: nextActive.thicknessMm,
                },
              }
            : {}),
        },
        historyMeta
      );
      if ((activeChanged || machiningChanged) && nextActive) {
        setCncInput((prev) => ({
          ...prev,
          ...(nextActive.woodId ? { woodId: nextActive.woodId as StructuralWoodId } : {}),
          ...(nextActive.machining
            ? {
                machineId: nextActive.machining.machineId,
                toolType: nextActive.machining.toolType,
                toolDiameterMm: nextActive.machining.toolDiameterMm,
                flutes: nextActive.machining.flutes,
                rpm: nextActive.machining.rpm,
                feedMmMin: nextActive.machining.feedMmMin,
                stepoverPct: nextActive.machining.stepoverPct,
                stickoutMm: nextActive.machining.stickoutMm ?? prev.stickoutMm ?? 22,
              }
            : {}),
        }));
      }
    },
    [activeStock, design.parameters.surfacePattern, updateParametersBatch]
  );
  const handleSelectActiveStock = useCallback(
    (stockId: string) => {
      const nextStocks = tableSetup.stocks.map((s) => ({
        ...s,
        isActive: s.id === stockId,
        visible: s.id === stockId ? true : s.visible,
      }));
      updateTableSetup({ ...tableSetup, stocks: nextStocks });
    },
    [tableSetup, updateTableSetup]
  );
  handleSelectActiveStockRef.current = handleSelectActiveStock;
  tableSetupRef.current = tableSetup;
  commitLampConfigRef.current = (nextLamp) => {
    const cur = tableSetupRef.current;
    if (!cur) return;
    updateTableSetup(
      { ...cur, lampConfig: nextLamp },
      {
        action: "Articulate 3D Lamp",
        description: `Az ${Math.round(nextLamp.baseAzimuthDeg)}° · Pitch ${Math.round(nextLamp.lowerArmPitchDeg)}° · ${Math.round(nextLamp.baseRadiusMm)}mm`,
        category: "snapshot",
      }
    );
  };
  commitTableItemMoveRef.current = (entityType, id, nextX, nextZ) => {
    const cur = tableSetupRef.current;
    if (!cur) return;
    const fmtX = `${nextX >= 0 ? "+" : ""}${nextX}`;
    const fmtZ = `${nextZ >= 0 ? "+" : ""}${nextZ}`;
    if (entityType === "stock") {
      if (cur.lockStocksAndClamps) return;
      const target = cur.stocks.find((s) => s.id === id);
      if (!target || target.locked) return;
      if (target.offsetX === nextX && target.offsetZ === nextZ) return;
      const originCode = target.originCode ?? "G54";
      updateTableSetup(
        {
          ...cur,
          stocks: cur.stocks.map((s) =>
            s.id === id && !s.locked ? { ...s, offsetX: nextX, offsetZ: nextZ } : s
          ),
        },
        {
          action: `Move Stock & Clamps (${originCode})`,
          description: `X ${fmtX} · Z ${fmtZ} mm`,
          category: "snapshot",
        }
      );
    } else {
      const targetTool = cur.tools.find((t) => t.id === id);
      if (!targetTool || (targetTool.offsetX === nextX && targetTool.offsetZ === nextZ)) return;
      updateTableSetup(
        {
          ...cur,
          tools: cur.tools.map((t) =>
            t.id === id ? { ...t, offsetX: nextX, offsetZ: nextZ } : t
          ),
        },
        {
          action: `Move ${targetTool.name}`,
          description: `X ${fmtX} · Z ${fmtZ} mm`,
          category: "snapshot",
        }
      );
    }
  };

  const closeOtherTopPanels = useCallback(() => {
    setShowCncPanel(false);
    setShowContextHud(false);
    setShowLocalAdvisor(false);
    setShowExportModal(false);
    setShowWhatsNewModal(false);
    setShowTableBay(false);
    setShowSafetyPanel(false);
    setShowToolsMenu(false);
    setShowQuickGuide(false);
    setShowHoleHud(false);
    setShowLampHud(false);
    updateStress({ showAnalyticsPanel: false });
  }, [updateStress]);

  const triggerVirtualToolAction = useCallback(
    (kind: TableToolKind) => {
      const meta = getToolActionMeta(kind);
      const ui = toolUiStateRef.current;

      // Determine whether this tool's menu is currently selected so a second click deselects it
      let isCurrentlyActive = activeToolActionRef.current === meta.action;
      if (!isCurrentlyActive) {
        switch (meta.action) {
          case "measure":
            isCurrentlyActive = ui.showTelemetryHud && ui.showCrossSectionHud;
            break;
          case "section":
            isCurrentlyActive = ui.showCrossSectionHud && !ui.showTelemetryHud;
            break;
          case "cnc":
            isCurrentlyActive = ui.showCncPanel;
            break;
          case "mach3":
            isCurrentlyActive = ui.showGcodePreview && ui.showMach3Dro;
            break;
          case "sculpt":
            isCurrentlyActive = ui.sculptTool !== "orbit" && ui.showPoints;
            break;
          case "finish":
            isCurrentlyActive = ui.dockOpen && ui.dockTab === "render";
            break;
          case "advisor":
            isCurrentlyActive = ui.showLocalAdvisor;
            break;
        }
      }

      // Close/deselect all other tool menus cleanly in one click (without kicking user out of Pull/Pinch mode!)
      closeOtherTopPanels();
      setShowAnnotations(false);
      setShowSpecPlate(false);
      setEngravingHudOpen(false);
      if (ui.showGcodePreview && ui.showMach3Dro) {
        setGcodePlaying(false);
        setShowGcodePreview(false);
        setShowMach3Dro(false);
      }
      if (ui.dockOpen && ui.dockTab === "render" && meta.action !== "finish") {
        setDockOpen(false);
      }
      const nextBaseSetup: TableSetupConfig = {
        ...tableSetup,
        showTelemetryHud: false,
        showCrossSectionHud: false,
      };

      // Clicking the already-active tool cleanly deselects it and leaves all tool menus closed
      if (isCurrentlyActive) {
        activeToolActionRef.current = null;
        if (meta.action === "sculpt") {
          setShowPoints(false);
          setSculptTool("orbit");
        }
        if (meta.action === "finish") {
          setDockOpen(false);
        }
        if (tableSetup.showTelemetryHud || tableSetup.showCrossSectionHud) {
          updateTableSetup(nextBaseSetup);
        }
        return;
      }

      // Select and open ONLY the clicked tool's menu
      activeToolActionRef.current = meta.action;
      switch (meta.action) {
        case "measure": {
          updateTableSetup({
            ...nextBaseSetup,
            showTelemetryHud: true,
            showCrossSectionHud: true,
          });
          setShowAnnotations(true);
          break;
        }
        case "section": {
          updateTableSetup({
            ...nextBaseSetup,
            showCrossSectionHud: true,
          });
          break;
        }
        case "cnc": {
          if (tableSetup.showTelemetryHud || tableSetup.showCrossSectionHud) {
            updateTableSetup(nextBaseSetup);
          }
          setShowCncPanel(true);
          break;
        }
        case "mach3": {
          if (tableSetup.showTelemetryHud || tableSetup.showCrossSectionHud) {
            updateTableSetup(nextBaseSetup);
          }
          setGcodePostProcessor("mach3");
          setGcodeLayerTraceEnabled(true);
          setGcodeShowSlicePlane(true);
          setGcodeIsolateLayer(false);
          setCuttingSimEnabled(true);
          setCuttingStockStyle("xray");
          setGcodeActiveLayer(0);
          setGcodeIndex(0);
          setShowMach3Dro(true);
          traceSingleLayerEndRef.current = null;
          setSurfaceOpacity((op) => (op > 0.78 ? 0.45 : op));
          setShowGcodePreview(true);
          setGcodePlaying(true);
          break;
        }
        case "sculpt": {
          if (tableSetup.showTelemetryHud || tableSetup.showCrossSectionHud) {
            updateTableSetup(nextBaseSetup);
          }
          setShowPoints(true);
          setSculptTool((prev) => (prev === "orbit" ? "pull" : prev));
          setDockTab("planes");
          setDockOpen(true);
          break;
        }
        case "finish": {
          if (tableSetup.showTelemetryHud || tableSetup.showCrossSectionHud) {
            updateTableSetup(nextBaseSetup);
          }
          setDockTab("render");
          setDockOpen(true);
          break;
        }
        case "advisor": {
          if (tableSetup.showTelemetryHud || tableSetup.showCrossSectionHud) {
            updateTableSetup(nextBaseSetup);
          }
          setShowLocalAdvisor(true);
          break;
        }
      }
    },
    [closeOtherTopPanels, setEngravingHudOpen, tableSetup, updateTableSetup]
  );
  triggerVirtualToolRef.current = triggerVirtualToolAction;

  const handleExportTechnicalPdf = useCallback(() => {
    let snapshotDataUrl: string | null = null;
    const renderer = rendererRef.current;
    const scene = sceneRef.current;
    const camera = cameraRef.current;
    if (renderer && scene && camera) {
      try {
        renderer.render(scene, camera);
        snapshotDataUrl = renderer.domElement.toDataURL("image/png");
      } catch {
        snapshotDataUrl = null;
      }
    }
    const simNow = stressSim || computeStressSimulation(design, stressConfig);
    const optNow = optimizationResult || computeStructuralOptimization(design, stressConfig, optConfig);
    downloadTechnicalDossierPdf({
      design,
      stressConfig,
      stressSim: simNow,
      optimization: optNow,
      fabMetrics,
      cncInput,
      cncResult,
      viewportSnapshotDataUrl: snapshotDataUrl,
    });
  }, [
    design,
    stressConfig,
    stressSim,
    optConfig,
    optimizationResult,
    fabMetrics,
    cncInput,
    cncResult,
  ]);

  // Interactive 3-Axis CNC G-Code Toolpath Preview State
  const [showGcodePreview, setShowGcodePreview] = useState(false);
  const [gcodeSequence, setGcodeSequence] = useState<GcodeSequence>("A");
  const [gcodePostProcessor, setGcodePostProcessor] = useState<GcodePostProcessor>("grbl");
  const [gcodeFinishStrategy, setGcodeFinishStrategy] = useState<GcodeFinishStrategy>("raster");
  const [gcodeOriginMode, setGcodeOriginMode] = useState<GcodeOriginMode>("corner");
  const [gcodeDustCollector, setGcodeDustCollector] = useState<boolean>(true);
  const [gcodeColorMode, setGcodeColorMode] = useState<GcodeColorMode>("pass");
  const [gcodeLoopPlayback, setGcodeLoopPlayback] = useState<boolean>(false);
  const [gcodeLayerTraceEnabled, setGcodeLayerTraceEnabled] = useState<boolean>(false);
  const [gcodeActiveLayer, setGcodeActiveLayer] = useState<number>(0);
  const [gcodeIsolateLayer, setGcodeIsolateLayer] = useState<boolean>(false);
  const [gcodeShowSlicePlane, setGcodeShowSlicePlane] = useState<boolean>(true);
  const [gcodeFeedOverridePct, setGcodeFeedOverridePct] = useState<number>(100);
  const [showMach3Dro, setShowMach3Dro] = useState<boolean>(false);
  const [showCollisionMarkers, setShowCollisionMarkers] = useState<boolean>(true);
  const [importedGcodeRaw, setImportedGcodeRaw] = useState<{ name: string; text: string } | null>(null);
  const [gcodeImportError, setGcodeImportError] = useState<string | null>(null);
  const [gcodeVisibility, setGcodeVisibility] = useState<GcodePassVisibility>(
    DEFAULT_GCODE_PASS_VISIBILITY
  );
  const [gcodePlaying, setGcodePlaying] = useState(false);
  const [gcodeSpeed, setGcodeSpeed] = useState<1 | 4 | 12>(4);
  const [gcodeIndex, setGcodeIndex] = useState<number>(0);
  const [cuttingSimEnabled, setCuttingSimEnabled] = useState<boolean>(true);
  const [cuttingStockStyle, setCuttingStockStyle] = useState<CuttingStockStyle>("xray");
  const [cuttingShowChips, setCuttingShowChips] = useState<boolean>(true);
  const [cuttingStats, setCuttingStats] = useState<CuttingSimStats | null>(null);

  // Sync live tool UI state ref for single-click radio toggling in Orbit, Pull & Pinch modes
  toolUiStateRef.current = {
    showCncPanel,
    showLocalAdvisor,
    showGcodePreview,
    showMach3Dro,
    showTelemetryHud: tableSetup.showTelemetryHud,
    showCrossSectionHud: tableSetup.showCrossSectionHud,
    sculptTool,
    showPoints,
    dockOpen,
    dockTab,
  };

  const activeToolActions = useMemo<Set<ToolActionMeta["action"]>>(() => {
    const s = new Set<ToolActionMeta["action"]>();
    if (showCncPanel) s.add("cnc");
    if (showLocalAdvisor) s.add("advisor");
    if (showGcodePreview && showMach3Dro) s.add("mach3");
    if (tableSetup.showTelemetryHud && tableSetup.showCrossSectionHud) {
      s.add("measure");
    } else if (tableSetup.showCrossSectionHud) {
      s.add("section");
    }
    if (sculptTool !== "orbit" && showPoints) s.add("sculpt");
    if (dockOpen && dockTab === "render") s.add("finish");
    return s;
  }, [
    showCncPanel,
    showLocalAdvisor,
    showGcodePreview,
    showMach3Dro,
    tableSetup.showTelemetryHud,
    tableSetup.showCrossSectionHud,
    sculptTool,
    showPoints,
    dockOpen,
    dockTab,
  ]);
  const activeToolActionsRef = useRef<Set<ToolActionMeta["action"]>>(activeToolActions);
  activeToolActionsRef.current = activeToolActions;
  const [spoonMidX, setSpoonMidX] = useState<number>((design.parameters.overallLength || 220) * 0.5);
  const gcodeIndexRef = useRef(0);
  gcodeIndexRef.current = gcodeIndex;
  const gcodePlayingRef = useRef(false);
  gcodePlayingRef.current = gcodePlaying;
  const gcodeLoopRef = useRef(false);
  gcodeLoopRef.current = gcodeLoopPlayback;
  const gcodeLayerTraceRef = useRef(false);
  gcodeLayerTraceRef.current = gcodeLayerTraceEnabled;
  const traceSingleLayerEndRef = useRef<number | null>(null);
  const cuttingShowChipsRef = useRef(true);
  cuttingShowChipsRef.current = cuttingShowChips;
  const cuttingStockStyleRef = useRef<CuttingStockStyle>("xray");
  cuttingStockStyleRef.current = cuttingStockStyle;

  const baseGcodeProgram = useMemo(() => {
    if (!showGcodePreview) return null;
    if (importedGcodeRaw) {
      const L = Math.max(80, design.parameters.overallLength || 220);
      const halfWMax = Math.max(16, (design.parameters.bowlWidth || 46) * 0.5);
      const blockH = Math.max(22, design.parameters.surfacePattern?.cncBlockThicknessMm || 32);
      const padX = 12;
      const padZ = 10;
      const stockTopY = 16;
      const stockBottomY = stockTopY - blockH;
      try {
        return parseExternalGcodeFile(importedGcodeRaw.text, {
          sequence: gcodeSequence,
          originMode: gcodeOriginMode,
          stockBounds: {
            minX: -spoonMidX - padX * 0.85,
            maxX: L - spoonMidX + padX * 0.85,
            minZ: -(halfWMax + padZ * 0.8),
            maxZ: halfWMax + padZ * 0.8,
            topY: stockTopY,
            bottomY: stockBottomY,
          },
          midX: spoonMidX,
          toolDiaMm: cncInput.toolDiameterMm,
          rpm: cncInput.rpm,
          defaultFeedMmMin: cncInput.feedMmMin,
          sourceLabel: importedGcodeRaw.name,
        });
      } catch {
        return null;
      }
    }
    return buildGcodeToolpathProgram(
      design.parameters,
      design.topGeometry,
      cncInput,
      cncResult,
      gcodeSequence,
      spoonMidX,
      {
        postProcessor: gcodePostProcessor,
        finishStrategy: gcodeFinishStrategy,
        originMode: gcodeOriginMode,
        originCode: activeStock?.originCode ?? "G54",
        clampStyle: activeStock?.clampStyle ?? "corner_l",
        clampConfig: activeStock?.clampConfig,
        stockLabel: activeStock?.name ?? "Primary Billet",
        stickoutMm: activeStock?.machining?.stickoutMm ?? cncInput.stickoutMm ?? 22,
        dustCollector: activeStock?.machining?.dustCollectorOn ?? gcodeDustCollector,
        precision: gcodePrecision,
      }
    );
  }, [
    showGcodePreview,
    importedGcodeRaw,
    design.parameters,
    design.topGeometry,
    cncInput,
    cncResult,
    gcodeSequence,
    spoonMidX,
    gcodePostProcessor,
    gcodeFinishStrategy,
    gcodeOriginMode,
    gcodeDustCollector,
    gcodePrecision,
    activeStock?.originCode,
    activeStock?.clampStyle,
    activeStock?.clampConfig,
    activeStock?.name,
    activeStock?.machining?.stickoutMm,
    activeStock?.machining?.dustCollectorOn,
  ]);

  const [autoAvoidPatch, setAutoAvoidPatch] = useState<{
    source: GcodeProgram;
    fixed: GcodeProgram;
  } | null>(null);

  const effectiveBaseProgram =
    autoAvoidPatch && autoAvoidPatch.source === baseGcodeProgram
      ? autoAvoidPatch.fixed
      : baseGcodeProgram;

  const gcodeProgram = useMemo(() => {
    if (!effectiveBaseProgram) return null;
    return applyFeedOverrideToProgram(effectiveBaseProgram, gcodeFeedOverridePct, cncInput);
  }, [effectiveBaseProgram, gcodeFeedOverridePct, cncInput]);

  const activeStickoutMm = activeStock?.machining?.stickoutMm ?? cncInput.stickoutMm ?? 22;

  const gcodeCollisionReport = useMemo(() => {
    if (!gcodeProgram) return null;
    return runGcodeCollisionCheck(
      gcodeProgram,
      importedGcodeRaw ? undefined : design.parameters,
      importedGcodeRaw ? undefined : design.topGeometry,
      activeStock?.clampStyle ?? "corner_l",
      activeStickoutMm,
      activeStock?.clampConfig,
      activeStock?.branchScan
    );
  }, [
    gcodeProgram,
    importedGcodeRaw,
    design.parameters,
    design.topGeometry,
    activeStock?.clampStyle,
    activeStock?.clampConfig,
    activeStock?.branchScan,
    activeStickoutMm,
  ]);

  const liveClampCollision = useMemo(() => {
    if (!showGcodePreview || !gcodeProgram || gcodeProgram.moves.length === 0) return null;
    const clampedIdx = Math.max(0, Math.min(gcodeProgram.moves.length - 1, Math.round(gcodeIndex)));
    return checkActiveMoveClampCollision(
      gcodeProgram.moves[clampedIdx],
      gcodeProgram.stockBounds,
      gcodeProgram.toolDiaMm,
      gcodeProgram.sequence,
      activeStock?.clampStyle ?? gcodeProgram.clampStyle ?? "corner_l",
      activeStickoutMm,
      activeStock?.clampConfig
    );
  }, [
    showGcodePreview,
    gcodeProgram,
    gcodeIndex,
    activeStock?.clampStyle,
    activeStock?.clampConfig,
    activeStickoutMm,
  ]);

  const visibleStockCount = useMemo(
    () => tableSetup.stocks.filter((s) => s.visible !== false).length,
    [tableSetup.stocks]
  );

  const handleAutoAvoidClamps = useCallback(() => {
    if (!baseGcodeProgram) return;
    const target =
      autoAvoidPatch && autoAvoidPatch.source === baseGcodeProgram
        ? autoAvoidPatch.fixed
        : baseGcodeProgram;
    const res = autoAvoidClampCollisions(
      target,
      activeStock?.clampStyle ?? "corner_l",
      activeStickoutMm
    );
    setAutoAvoidPatch({ source: baseGcodeProgram, fixed: res.program });
  }, [baseGcodeProgram, autoAvoidPatch, activeStock?.clampStyle, activeStickoutMm]);

  const safetySummary = useMemo(
    () =>
      computeMachiningSafetyStatus(
        design.parameters,
        activeStock,
        cncResult,
        gcodeCollisionReport,
        safetyChecklist
      ),
    [design.parameters, activeStock, cncResult, gcodeCollisionReport, safetyChecklist]
  );

  const woodFeedSafety = useMemo(
    () =>
      computeWoodFeedSafety(
        cncInput,
        gcodeCollisionReport?.clampHits ?? 0,
        gcodeCollisionReport?.errorCount ?? 0
      ),
    [cncInput, gcodeCollisionReport?.clampHits, gcodeCollisionReport?.errorCount]
  );

  const handleAutoTuneFeeds = useCallback(
    (recommendedRpm: number, recommendedFeedMmMin: number) => {
      updateCnc({ rpm: recommendedRpm, feedMmMin: recommendedFeedMmMin });
      if (activeStock) {
        const nextStocks = tableSetup.stocks.map((s) =>
          s.id === activeStock.id && s.machining
            ? {
                ...s,
                machining: {
                  ...s.machining,
                  rpm: recommendedRpm,
                  feedMmMin: recommendedFeedMmMin,
                },
              }
            : s
        );
        updateTableSetup({ ...tableSetup, stocks: nextStocks });
      }
    },
    [activeStock, tableSetup, updateCnc, updateTableSetup]
  );

  const handleExportBatchGcode = useCallback(() => {
    setShowBatchExportModal(true);
  }, []);

  const applyCockpitFocusPreset = useCallback(
    (preset: CockpitFocusPreset) => {
      closeOtherTopPanels();
      if (preset === "design") {
        setGcodePlaying(false);
        setShowGcodePreview(false);
        setShowMach3Dro(false);
        setShowAnnotations(false);
        setSurfaceOpacity(1.0);
        updateTableSetup({
          ...tableSetup,
          cockpitPreset: preset,
          showTelemetryHud: false,
          showCrossSectionHud: false,
        });
      } else if (preset === "inspect") {
        setGcodePlaying(false);
        setShowGcodePreview(false);
        setShowMach3Dro(false);
        setShowAnnotations(true);
        updateTableSetup({
          ...tableSetup,
          cockpitPreset: preset,
          showTelemetryHud: true,
          showCrossSectionHud: true,
        });
      } else {
        setShowAnnotations(false);
        setSurfaceOpacity((op) => (op > 0.78 ? 0.56 : op));
        setGcodeLayerTraceEnabled(true);
        setShowMach3Dro(true);
        setShowCollisionMarkers(true);
        setShowGcodePreview(true);
        updateTableSetup({
          ...tableSetup,
          cockpitPreset: preset,
          showTelemetryHud: false,
          showCrossSectionHud: false,
        });
      }
    },
    [closeOtherTopPanels, tableSetup, updateTableSetup]
  );

  // Reset playback cursor cleanly whenever program changes length or closes
  useEffect(() => {
    if (!gcodeProgram) {
      setGcodePlaying(false);
      setGcodeIndex(0);
      return;
    }
    setGcodeIndex((prev) =>
      prev === 0 && !gcodeLayerTraceRef.current
        ? Math.max(0, Math.round(gcodeProgram.moves.length * 0.35))
        : Math.min(prev, Math.max(0, gcodeProgram.moves.length - 1))
    );
  }, [gcodeProgram]);

  const isLightStage = resolveIsLightStage(reviewMode, backdropMode);
  const isXrayMode = reviewMode === "xray_scan";
  const isWarmMineral =
    backdropMode === "atelier" ||
    (backdropMode === "auto" &&
      (reviewMode === "frosted_quartz" || reviewMode === "terracotta_ghost"));
  const resolvedStageTheme = resolveStageTheme(backdropMode, isLightStage, isWarmMineral);
  resolvedStageThemeRef.current = resolvedStageTheme;
  const isAcrylicTransparent = surfaceOpacity < 0.99;
  const stageBgHex = getStageBgHex(reviewMode, isLightStage);

  // Publish stage polarity so floating ActionHistoryTreeHUD matches transparently
  useEffect(() => {
    const polarity = isLightStage ? "light" : "dark";
    document.documentElement.dataset.studioPolarity = polarity;
    window.dispatchEvent(new CustomEvent("studio-polarity-change", { detail: polarity }));
  }, [isLightStage]);

  // Refs for pointer handlers
  const dragStateRef = useRef<{
    active: boolean;
    cpId: string | null;
    startY: number;
    startX: number;
    origPullY: number;
    origPinch: number;
  }>({ active: false, cpId: null, startY: 0, startX: 0, origPullY: 0, origPinch: 0 });
  const sculptToolRef = useRef<SculptToolMode>(sculptTool);
  const designRef = useRef<DesignState>(design);
  const isLightStageRef = useRef(isLightStage);
  sculptToolRef.current = sculptTool;
  designRef.current = design;
  isLightStageRef.current = isLightStage;

  const sculpt = design.parameters.sculptState || getDefaultSculptState();
  const patternCfg = design.parameters.surfacePattern || getDefaultSurfacePattern(4072);
  const activePlane: SubdividingPlane | undefined =
    sculpt.planes.find((p) => p.id === sculpt.activePlaneId) || sculpt.planes[0];

  // Auto-enable Sequence B glimpse in X-Ray mode even if user hasn't toggled it manually
  const effectivePatternCfg = useMemo(
    () => ({
      ...patternCfg,
      showSequenceB: Boolean(patternCfg.showSequenceB || isXrayMode),
    }),
    [patternCfg, isXrayMode]
  );

  // Memoized fast pattern computation
  const patternResult = useMemo(() => {
    if (
      (!showPatterns && !patternCfg.showBlockStock) ||
      (!patternCfg.enabled && !patternCfg.showBlockStock) ||
      (patternCfg.mode === "none" && !patternCfg.showBlockStock)
    ) {
      return null;
    }
    return generateSurfacePatterns(design.parameters, design.topGeometry, effectivePatternCfg);
  }, [showPatterns, design.parameters, design.topGeometry, patternCfg, effectivePatternCfg]);

  // Coalesced on-demand renderer
  const requestRender = useCallback(() => {
    if (rafScheduledRef.current !== null) return;
    rafScheduledRef.current = requestAnimationFrame(() => {
      rafScheduledRef.current = null;
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (controls) controls.update();
      if (renderer && scene && camera) {
        renderer.render(scene, camera);
        projectAnnotationsRef.current?.();
      }
    });
  }, []);

  const stopIntroAnimation = useCallback(() => {
    if (introRafRef.current !== null) {
      cancelAnimationFrame(introRafRef.current);
      introRafRef.current = null;
    }
    const group = contentGroupRef.current;
    if (group) {
      group.position.y = 0;
      group.rotation.y = 0;
    }
    if (rimLightRef.current) {
      rimLightRef.current.intensity = isLightStageRef.current ? 1.15 : 0.9;
    }
  }, []);

  const applyHeroCameraPose = useCallback(
    (preset: "iso" | "top" | "side" | "front" = "iso") => {
      const camera = cameraRef.current;
      const controls = controlsRef.current;
      if (!camera || !controls) return;
      const { center, distance } = heroFrameRef.current;
      controls.target.copy(center);

      if (preset === "top") {
        camera.position.set(center.x, center.y + distance * 1.18, center.z + 1.5);
      } else if (preset === "side") {
        camera.position.set(center.x, center.y + distance * 0.08, center.z + distance * 1.15);
      } else if (preset === "front") {
        camera.position.set(center.x - distance * 1.1, center.y + distance * 0.16, center.z);
      } else {
        const dir = new THREE.Vector3(0.56, 0.44, 0.78).normalize();
        camera.position.copy(center).addScaledVector(dir, distance);
      }
      controls.update();
      requestRender();
    },
    [requestRender]
  );

  const handleFitGcodeStock = useCallback(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls || !gcodeProgram) return;
    stopIntroAnimation();
    const b = gcodeProgram.stockBounds;
    const center = new THREE.Vector3(
      (b.minX + b.maxX) * 0.5,
      (b.bottomY + b.topY) * 0.5,
      (b.minZ + b.maxZ) * 0.5
    );
    const sx = b.maxX - b.minX + 36;
    const sy = b.topY - b.bottomY + 36;
    const sz = b.maxZ - b.minZ + 36;
    const maxDim = Math.max(sx, sy, sz);
    const dist = Math.max(120, maxDim * 1.15);
    const dir = new THREE.Vector3(0.46, 0.56, 0.69).normalize();
    controls.target.copy(center);
    camera.position.copy(center).addScaledVector(dir, dist);
    controls.update();
    requestRender();
  }, [gcodeProgram, requestRender, stopIntroAnimation]);

  const handleResetCut = useCallback(() => {
    setGcodePlaying(false);
    setGcodeIndex(0);
    const handles = cuttingSimHandlesRef.current;
    if (handles && gcodeProgram && cuttingSimEnabled) {
      const stats = updateCuttingSimProgress(
        handles,
        gcodeProgram,
        0,
        cuttingShowChipsRef.current,
        false
      );
      setCuttingStats(stats);
    }
    requestRender();
  }, [cuttingSimEnabled, gcodeProgram, requestRender]);

  const playIntroAnimation = useCallback(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    const group = contentGroupRef.current;
    if (!camera || !controls || !group) return;

    stopIntroAnimation();

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced || isSoftwareGlRef.current) {
      applyHeroCameraPose("iso");
      return;
    }

    const { center, distance } = heroFrameRef.current;
    const endDir = new THREE.Vector3(0.56, 0.44, 0.78).normalize();
    const endPos = center.clone().addScaledVector(endDir, distance);
    const durationMs = 1950;
    const startTime = performance.now();
    const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

    const step = (now: number) => {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / durationMs);
      const t = easeOutCubic(rawT);

      const angleOffset = (1 - t) * 0.92;
      const distMult = 1 + (1 - t) * 0.52;
      const elevOffset = (1 - t) * 0.32;
      const baseAngle = Math.atan2(endDir.x, endDir.z);
      const curAngle = baseAngle - angleOffset;
      const curDist = distance * distMult;
      const horiz = Math.sqrt(endDir.x * endDir.x + endDir.z * endDir.z);

      camera.position.set(
        center.x + Math.sin(curAngle) * horiz * curDist,
        center.y + (endDir.y + elevOffset) * curDist,
        center.z + Math.cos(curAngle) * horiz * curDist
      );
      controls.target.copy(center);
      controls.update();

      group.position.y = (1 - t) * 9;
      group.rotation.y = (1 - t) * 0.22;
      if (rimLightRef.current) {
        const baseRim = isLightStageRef.current ? 1.15 : 0.9;
        rimLightRef.current.intensity = baseRim + Math.sin(rawT * Math.PI) * 0.75;
      }

      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      if (renderer && scene) {
        renderer.render(scene, camera);
      }

      if (rawT < 1) {
        introRafRef.current = requestAnimationFrame(step);
      } else {
        camera.position.copy(endPos);
        group.position.y = 0;
        group.rotation.y = 0;
        if (rimLightRef.current) {
          rimLightRef.current.intensity = isLightStageRef.current ? 1.15 : 0.9;
        }
        introRafRef.current = null;
        requestRender();
      }
    };

    introRafRef.current = requestAnimationFrame(step);
  }, [applyHeroCameraPose, requestRender, stopIntroAnimation]);

  // 1. Initialize Three.js Scene (once)
  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || window.innerHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#F3F6FA");
    scene.fog = new THREE.FogExp2("#F3F6FA", 0.00085);
    sceneRef.current = scene;

    const camera = new THREE.PerspectiveCamera(
      focalLengthMmToFovDeg(viewportQualityRef.current.focalLengthMm),
      Math.max(0.2, w / Math.max(1, h)),
      0.5,
      3500
    );
    camera.position.set(135, 115, 195);
    cameraRef.current = camera;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        powerPreference: "high-performance",
        preserveDrawingBuffer: false,
      });
    } catch (err) {
      setWebglError(err instanceof Error ? err.message : "WebGL context could not be created");
      return;
    }
    setWebglError(null);

    const gl = renderer.getContext();
    const dbg = gl.getExtension("WEBGL_debug_renderer_info");
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    const isSoft = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    isSoftwareGlRef.current = isSoft;

    const initVq = viewportQualityRef.current;
    const initDpr = resolveEffectivePixelRatio(initVq, isSoft, false);
    renderer.setPixelRatio(initDpr);
    renderer.setSize(w, h);
    renderer.shadowMap.enabled = !isSoft && initVq.shadowMapRes > 0;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = resolveThreeToneMapping(initVq.viewTransform);
    renderer.toneMappingExposure = resolveToneMappingExposure(
      initVq.viewTransform,
      initVq.exposureEv
    );
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    rendererRef.current = renderer;
    setBufferInfo({
      w: renderer.domElement.width,
      h: renderer.domElement.height,
      dpr: initDpr,
    });

    mount.replaceChildren();
    mount.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();

    // Balanced 4-light industrial design studio rig
    const hemi = new THREE.HemisphereLight(0xffffff, 0xcbd5e1, 1.35);
    scene.add(hemi);
    hemiLightRef.current = hemi;

    const key = new THREE.DirectionalLight(0xffffff, 2.0);
    key.position.set(130, 220, 175);
    scene.add(key);
    keyLightRef.current = key;

    const fill = new THREE.DirectionalLight(0xe0f2fe, 0.9);
    fill.position.set(-140, -60, 120);
    scene.add(fill);
    fillLightRef.current = fill;

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.15);
    rim.position.set(-160, 95, -150);
    scene.add(rim);
    rimLightRef.current = rim;

    // Procedural Smart Virtual Woodcraft Atmosphere, Workbench, Studio Lamp & Grain Protractor Stage
    const maxAniso = isSoft ? 1 : Math.min(8, renderer.capabilities.getMaxAnisotropy());
    const virtualStage = createVirtualWoodcraftStage(maxAniso);
    scene.add(virtualStage.skyDome);
    scene.add(virtualStage.benchGroup);
    scene.add(virtualStage.dustPoints);
    virtualStageRef.current = virtualStage;

    // Embedded 3D Smart Table live data display plaque inlaid on the front apron
    const initialSmartDisplay = createSmartTableDisplay(
      {
        spoonName: "Spoon Design",
        lengthMm: 220,
        widthMm: 46,
        thicknessMm: 18,
        bowlDepthMm: 9.5,
        volumeCm3: 28,
        weightG: 18,
        woodName: "Black Walnut",
        jankaLbf: 1010,
        grainAngleDeg: 0,
        emcPct: 8.5,
        holeEnabled: false,
        holeSummary: "NONE",
        holeDetail: "",
        patternSummary: "NONE",
        engravingText: "",
        toolLabel: "END MILL",
        toolSpec: "Ø3.18mm 2F",
        rpmFeed: "16000 RPM · 1200 mm/min",
        chipLoadMm: 0.038,
        chipLoadBadge: "OPTIMAL",
        clampLabel: "Corner L",
        clampHitCount: 0,
      },
      "night_shop",
      maxAniso
    );
    virtualStage.benchGroup.add(initialSmartDisplay.mesh);
    smartTableRef.current = initialSmartDisplay;

    // Blender-inspired anti-aliased infinite perspective grid overlay with axis color-coding
    const blenderGrid = createBlenderPerspectiveGrid();
    scene.add(blenderGrid.group);
    blenderGridRef.current = blenderGrid;

    // Focused astrolabe workshop lamp SpotLight aligned inside the optical shade (balanced intensity, never clips table)
    const lampSpot = new THREE.SpotLight(0xffdfb0, 18500, 740, Math.PI * 0.24, 0.78, 2);
    lampSpot.position.copy(virtualStage.lampHeadWorldPos);
    lampSpot.target.position.set(0, -2, 0);
    if (!isSoft && initVq.shadowMapRes > 0) {
      lampSpot.castShadow = true;
      lampSpot.shadow.mapSize.set(initVq.shadowMapRes, initVq.shadowMapRes);
      lampSpot.shadow.radius = initVq.shadowRadius;
      lampSpot.shadow.camera.near = 25;
      lampSpot.shadow.camera.far = 420;
      lampSpot.shadow.bias = -0.0005;
      lampSpot.shadow.normalBias = 0.04;
    }
    scene.add(lampSpot);
    scene.add(lampSpot.target);
    studioLampSpotRef.current = lampSpot;

    // Gentle cool-verdigris instrument accent pulled back so it never creates a local bright spot
    const relicBounce = new THREE.PointLight(0x38bdf8, 2400, 620, 2);
    relicBounce.position.set(195, 86, -138);
    scene.add(relicBounce);
    relicBounceLightRef.current = relicBounce;

    // Broad overhead-distant warm bounce (moved far above the slab to eliminate the old 12mm-high blinding white hotspot!)
    const tableWarmBounce = new THREE.PointLight(0xffcf88, 950, 520, 2);
    tableWarmBounce.position.set(-38, 92, 60);
    scene.add(tableWarmBounce);
    tableWarmBounceRef.current = tableWarmBounce;

    // Real architectural Studio Softbox panels (RectAreaLight) for smooth glare-free tabletop lighting & elongated specular highlights
    if (!isSoft) {
      RectAreaLightUniformsLib.init();
      const overheadSoftbox = new THREE.RectAreaLight(0xfff4e4, 0.85, 380, 210);
      overheadSoftbox.position.set(12, 235, 38);
      overheadSoftbox.lookAt(0, -22, 0);
      scene.add(overheadSoftbox);
      overheadSoftboxRef.current = overheadSoftbox;

      const sideStrip = new THREE.RectAreaLight(0xcbe2f7, 0.95, 260, 44);
      sideStrip.position.set(215, 78, -90);
      sideStrip.lookAt(0, -6, 0);
      scene.add(sideStrip);
      sideStripRef.current = sideStrip;
    } else {
      overheadSoftboxRef.current = null;
      sideStripRef.current = null;
    }

    const contentGroup = new THREE.Group();
    scene.add(contentGroup);
    contentGroupRef.current = contentGroup;

    const gcodeGroup = new THREE.Group();
    gcodeGroup.name = "gcode_overlay_root";
    scene.add(gcodeGroup);
    gcodeGroupRef.current = gcodeGroup;

    const cuttingSimGroup = new THREE.Group();
    cuttingSimGroup.name = "cnc_cutting_sim_root";
    scene.add(cuttingSimGroup);
    cuttingSimGroupRef.current = cuttingSimGroup;

    const tableBayGroup = new THREE.Group();
    tableBayGroup.name = "cockpit_table_bay_root";
    tableBayGroup.position.y = -22;
    scene.add(tableBayGroup);
    tableBayGroupRef.current = tableBayGroup;

    const sectionRingGroup = new THREE.Group();
    sectionRingGroup.name = "permanent_section_ring_root";
    scene.add(sectionRingGroup);
    sectionRingGroupRef.current = sectionRingGroup;

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 0, 0);
    controls.enableDamping = !isSoft;
    controls.dampingFactor = 0.06;
    controls.minDistance = 40;
    controls.maxDistance = 1800;
    controls.maxPolarAngle = Math.PI * 0.96;
    const syncAdaptiveDpr = (interacting: boolean) => {
      const mountEl = mountRef.current;
      if (!mountEl) return;
      const cw = mountEl.clientWidth || window.innerWidth;
      const ch = mountEl.clientHeight || window.innerHeight;
      const dpr = resolveEffectivePixelRatio(
        viewportQualityRef.current,
        isSoftwareGlRef.current,
        interacting
      );
      if (Math.abs(renderer.getPixelRatio() - dpr) > 0.01) {
        renderer.setPixelRatio(dpr);
        renderer.setSize(cw, ch, false);
        setBufferInfo({
          w: renderer.domElement.width,
          h: renderer.domElement.height,
          dpr,
        });
      }
    };

    controls.addEventListener("start", () => {
      stopIntroAnimation();
      isOrbitingRef.current = true;
      if (orbitSettleTimerRef.current !== null) {
        window.clearTimeout(orbitSettleTimerRef.current);
        orbitSettleTimerRef.current = null;
      }
      if (viewportQualityRef.current.dynamicOrbitScale) {
        syncAdaptiveDpr(true);
      }
    });
    controls.addEventListener("change", () => {
      if (isOrbitingRef.current && viewportQualityRef.current.dynamicOrbitScale) {
        if (orbitSettleTimerRef.current !== null) {
          window.clearTimeout(orbitSettleTimerRef.current);
        }
        orbitSettleTimerRef.current = window.setTimeout(() => {
          orbitSettleTimerRef.current = null;
          isOrbitingRef.current = false;
          syncAdaptiveDpr(false);
          requestRender();
        }, 160);
      }
      requestRender();
    });
    controls.addEventListener("end", () => {
      if (orbitSettleTimerRef.current !== null) {
        window.clearTimeout(orbitSettleTimerRef.current);
        orbitSettleTimerRef.current = null;
      }
      isOrbitingRef.current = false;
      syncAdaptiveDpr(false);
      requestRender();
    });
    controlsRef.current = controls;

    const onLost = (e: Event) => e.preventDefault();
    const onRestored = () => requestRender();
    renderer.domElement.addEventListener("webglcontextlost", onLost);
    renderer.domElement.addEventListener("webglcontextrestored", onRestored);

    const onResetView = () => {
      stopIntroAnimation();
      applyHeroCameraPose("iso");
    };
    window.addEventListener("reset-spoon-3d-view", onResetView);

    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();

    const updateNdc = (ev: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
    };

    const findTableEntity = (
      ev: PointerEvent
    ): {
      entityType: "stock" | "tool" | "clamp" | "spoon" | "hole" | "pattern" | "engraving" | "edge" | "smart_plaque";
      entityKey: string;
      category: string;
      label: string;
      actionHint: string;
      actionLabel: string;
      stockId?: string;
      toolId?: string;
      toolKind?: TableToolKind;
      isLocked?: boolean;
      isPegboardSlot?: boolean;
    } | null => {
      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const summary = smartHoverSummaryRef.current;

      // 1. Priority: Spoon sub-elements (Perforation Hole, Engraved Text, Pattern Relief, Geometry Edges, Spoon Body)
      const content = contentGroupRef.current;
      if (content && content.children.length > 0) {
        const spoonHits = raycaster.intersectObjects(content.children, true);
        for (const h of spoonHits) {
          let cur: THREE.Object3D | null = h.object;
          let foundTag = "";
          while (cur && cur !== content) {
            if (cur.userData?.smartTagType) {
              foundTag = String(cur.userData.smartTagType);
              break;
            }
            cur = cur.parent;
          }
          if (foundTag === "hole") {
            return {
              entityType: "hole",
              entityKey: "spoon:hole",
              category: "HOLE",
              label: summary.holeLabel,
              actionHint: summary.holeHint,
              actionLabel: "Open Hole Menu",
              isPegboardSlot: true,
            };
          }
          if (foundTag === "engraving") {
            return {
              entityType: "engraving",
              entityKey: "spoon:engraving",
              category: "TEXT",
              label: summary.engravingLabel,
              actionHint: summary.engravingHint,
              actionLabel: "Edit Engraving",
              isPegboardSlot: true,
            };
          }
          if (foundTag === "pattern") {
            return {
              entityType: "pattern",
              entityKey: "spoon:pattern",
              category: "PATTERN",
              label: summary.patternLabel,
              actionHint: summary.patternHint,
              actionLabel: "Open Patterns",
              isPegboardSlot: true,
            };
          }
          if (foundTag === "edge") {
            return {
              entityType: "edge",
              entityKey: "spoon:edge",
              category: "EDGE",
              label: "Geometry Edges & Silhouette",
              actionHint: summary.edgeHint,
              actionLabel: "Open Mesh & Planes",
              isPegboardSlot: true,
            };
          }
          if (foundTag === "spoon") {
            const p = h.point;
            const n = h.face?.normal;
            const nearPerimeter =
              Math.abs(p.x) > summary.halfL * 0.88 ||
              Math.abs(p.z) > summary.halfW * 0.80 ||
              (n ? Math.abs(n.y) < 0.34 : false);
            if (nearPerimeter) {
              return {
                entityType: "edge",
                entityKey: "spoon:edge",
                category: "EDGE",
                label: "Geometry Edge / Rim",
                actionHint: summary.edgeHint,
                actionLabel: "Inspect Edges",
                isPegboardSlot: true,
              };
            }
            return {
              entityType: "spoon",
              entityKey: "spoon:body",
              category: "SPOON",
              label: summary.spoonLabel,
              actionHint: summary.spoonHint,
              actionLabel: "Open Sculpt",
              isPegboardSlot: true,
            };
          }
        }
      }

      // 2. Table bay: Tools (with live toolbox data), Clamps (distinct from stock!), and Stock billets
      const bay = tableBayGroupRef.current;
      if (bay && bay.children.length > 0) {
        const hits = raycaster.intersectObjects(bay.children, true);
        for (const h of hits) {
          const ud = h.object.userData;
          if (ud?.smartTagType === "clamp" && ud.stockId) {
            const isLocked = Boolean(ud.isLocked || tableSetupRef.current?.lockStocksAndClamps);
            const hitAlert = summary.clampHitCount > 0 ? ` · ${summary.clampHitCount} HIT` : "";
            return {
              entityType: "clamp",
              entityKey: (ud.entityKey as string) || `clamp:${ud.stockId}`,
              category: "CLAMP",
              label: `${(ud.label as string) || "Workpiece Clamp"}${hitAlert}`,
              actionHint: (ud.actionHint as string) || "Click to manage clamps & clearance",
              actionLabel: "Manage Clamps",
              stockId: ud.stockId as string,
              isLocked,
              isPegboardSlot: true,
            };
          }
          if (ud?.tableEntityType === "tool" && ud.toolKind) {
            const baseHint = (ud.actionHint as string) || "Click to open tool menu";
            const withData =
              summary.toolDataLine &&
              (ud.toolKind === "end_mill" || ud.toolKind === "ball_nose" || ud.toolKind === "v_bit")
                ? `${summary.toolDataLine} · ${baseHint}`
                : baseHint;
            return {
              entityType: "tool",
              entityKey: ud.entityKey as string,
              category: "TOOL",
              label: (ud.label as string) || "Tool",
              actionHint: withData,
              actionLabel: "Open Tool Menu",
              toolId: ud.toolId as string,
              toolKind: ud.toolKind as TableToolKind,
              isPegboardSlot: Boolean(ud.isPegboardSlot),
            };
          }
          if (ud?.tableEntityType === "stock" && ud.stockId) {
            const isLocked = Boolean(ud.isLocked || tableSetupRef.current?.lockStocksAndClamps);
            return {
              entityType: "stock",
              entityKey: ud.entityKey as string,
              category: "STOCK",
              label: (ud.label as string) || "Stock",
              actionHint:
                (ud.actionHint as string) ||
                (isLocked ? "Stock & clamps locked · Unlock to reposition" : "Click to activate · Drag to move"),
              actionLabel: "Open Stock Bay",
              stockId: ud.stockId as string,
              isLocked,
            };
          }
        }
      }

      // 3. Inlaid Smart Table live data plaque
      if (smartTableRef.current?.mesh) {
        const plaqueHits = raycaster.intersectObject(smartTableRef.current.mesh, false);
        if (plaqueHits.length > 0) {
          return {
            entityType: "smart_plaque",
            entityKey: "smart_plaque",
            category: "SMART TABLE",
            label: "Live Spoon & Tool Data Plaque",
            actionHint: `${summary.spoonHint} · Click to open full Spec Sheet`,
            actionLabel: "Open Spec Sheet",
            isPegboardSlot: true,
          };
        }
      }

      // 4. Articulated workshop lamp
      if (virtualStageRef.current?.studioLampGroup) {
        const lampHits = raycaster.intersectObject(virtualStageRef.current.studioLampGroup, true);
        if (lampHits.some((lh) => lh.object.userData?.isStudioLamp)) {
          return {
            entityType: "tool",
            entityKey: "studio_lamp",
            category: "LAMP",
            label: "Astrolabe Workshop Lamp",
            actionHint: "Drag to articulate · Shift-drag radius · Click for Optics",
            actionLabel: "Open Lamp Optics",
            toolId: "studio_lamp",
            toolKind: "caliper",
            isPegboardSlot: false,
          };
        }
      }
      return null;
    };

    const projectToTablePlane = (ev: PointerEvent): THREE.Vector3 | null => {
      updateNdc(ev);
      raycaster.setFromCamera(pointerNdc, camera);
      const tableY = tableBayGroupRef.current?.position.y ?? -22;
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -tableY);
      const out = new THREE.Vector3();
      return raycaster.ray.intersectPlane(plane, out);
    };

    const onPointerDown = (ev: PointerEvent) => {
      // In Pull/Pinch mode, give sculpt control-point spheres priority first, then always allow table tool clicks!
      if (sculptToolRef.current !== "orbit") {
        updateNdc(ev);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(cpMeshesRef.current, false);
        if (hits.length > 0) {
          const hitCpId = hits[0].object.userData.cpId as string;
          const currSculpt = designRef.current.parameters.sculptState || getDefaultSculptState();
          const cp = currSculpt.controlPoints.find((c) => c.id === hitCpId);
          if (!cp) return;
          dragStateRef.current = {
            active: true,
            cpId: hitCpId,
            startY: ev.clientY,
            startX: ev.clientX,
            origPullY: cp.pullY,
            origPinch: cp.pinch,
          };
          setSelectedCpId(hitCpId);
          controls.enabled = false;
          renderer.domElement.style.cursor = "ns-resize";
          return;
        }
      }

      // Bench tool objects & unlocked stock remain interactive across Orbit, Pull, AND Pinch modes
      const ent = findTableEntity(ev);
      if (ent && ev.button === 0) {
        const hitPt = projectToTablePlane(ev);
        const cur = tableSetupRef.current;
        const st =
          ent.entityType === "stock"
            ? cur?.stocks.find((s) => s.id === ent.stockId)
            : undefined;
        const tl =
          ent.entityType === "tool"
            ? cur?.tools.find((t) => t.id === ent.toolId)
            : undefined;
        const origX = st?.offsetX ?? tl?.offsetX ?? 0;
        const origZ = st?.offsetZ ?? tl?.offsetZ ?? 0;
        const isLamp = ent.toolId === "studio_lamp";
        const lampCfg = isLamp ? resolveLampConfig(cur ?? undefined) : undefined;
        tableClickCandidateRef.current = {
          x: ev.clientX,
          y: ev.clientY,
          entityType: ent.entityType,
          stockId: ent.stockId,
          toolId: ent.toolId,
          toolKind: ent.toolKind,
          origOffsetX: origX,
          origOffsetZ: origZ,
          startWorldX: hitPt?.x ?? origX,
          startWorldZ: hitPt?.z ?? origZ,
          isActiveStock: Boolean(st?.isActive),
          isLocked:
            ent.entityType === "stock" &&
            Boolean(st?.locked || cur?.lockStocksAndClamps),
          isPegboardSlot: Boolean(ent.isPegboardSlot),
          dragging: false,
          lastX: origX,
          lastZ: origZ,
          origAzimuthDeg: lampCfg?.baseAzimuthDeg,
          origLowerPitchDeg: lampCfg?.lowerArmPitchDeg,
          origBaseRadiusMm: lampCfg?.baseRadiusMm,
          lastLampCfg: lampCfg,
        };
      } else {
        tableClickCandidateRef.current = null;
      }
    };

    const onPointerMove = (ev: PointerEvent) => {
      if (dragStateRef.current.active && dragStateRef.current.cpId) {
        const dy = dragStateRef.current.startY - ev.clientY;
        const dx = ev.clientX - dragStateRef.current.startX;
        if (sculptToolRef.current === "pull") {
          const nextPull = Math.max(-18, Math.min(18, dragStateRef.current.origPullY + dy * 0.14));
          updateSculptControlPoint(dragStateRef.current.cpId, {
            pullY: Number(nextPull.toFixed(1)),
          });
        } else if (sculptToolRef.current === "pinch") {
          const nextPinch = Math.max(
            -12,
            Math.min(12, dragStateRef.current.origPinch + (dx - dy * 0.2) * 0.1)
          );
          updateSculptControlPoint(dragStateRef.current.cpId, {
            pinch: Number(nextPinch.toFixed(1)),
          });
        }
        return;
      }

      // Direct 3D dragging: articulated lamp OR stocks/virtual tools on the table plane
      const cand = tableClickCandidateRef.current;
      if (cand) {
        if (cand.isLocked || cand.isPegboardSlot) {
          return;
        }
        const moved = Math.hypot(ev.clientX - cand.x, ev.clientY - cand.y);
        if (cand.dragging || moved >= 6) {
          if (!cand.dragging) {
            cand.dragging = true;
            controls.enabled = false;
            renderer.domElement.style.cursor = "grabbing";
          }
          if (cand.toolId === "studio_lamp" && virtualStageRef.current) {
            const dx = ev.clientX - cand.x;
            const dy = ev.clientY - cand.y;
            const baseCfg = resolveLampConfig(tableSetupRef.current ?? undefined);
            let nextAz = (cand.origAzimuthDeg ?? baseCfg.baseAzimuthDeg) + dx * 0.48;
            if (nextAz > 180) nextAz -= 360;
            if (nextAz < -180) nextAz += 360;
            const nextPitch = ev.shiftKey
              ? baseCfg.lowerArmPitchDeg
              : Math.max(26, Math.min(88, (cand.origLowerPitchDeg ?? baseCfg.lowerArmPitchDeg) - dy * 0.34));
            const nextRadius = ev.shiftKey
              ? Math.max(150, Math.min(295, (cand.origBaseRadiusMm ?? baseCfg.baseRadiusMm) + dy * 0.65))
              : baseCfg.baseRadiusMm;
            const nextLampCfg = {
              ...baseCfg,
              presetId: "custom" as const,
              baseAzimuthDeg: Math.round(nextAz),
              lowerArmPitchDeg: Math.round(nextPitch),
              baseRadiusMm: Math.round(nextRadius),
            };
            cand.lastLampCfg = nextLampCfg;
            updateStudioLampRig(
              virtualStageRef.current,
              nextLampCfg,
              resolvedStageThemeRef.current,
              studioLampSpotRef.current,
              relicBounceLightRef.current,
              tableWarmBounceRef.current
            );
            setHoveredTableItem({
              key: "studio_lamp",
              label: `LAMP · AZ ${nextLampCfg.baseAzimuthDeg}° · PITCH ${nextLampCfg.lowerArmPitchDeg}° · ${nextLampCfg.baseRadiusMm}mm`,
              hint: ev.shiftKey ? "Shift-dragging radius · Release to save" : "Hold Shift to slide radius · Release to save",
              x: ev.clientX,
              y: ev.clientY,
            });
            requestRender();
            return;
          }
          const pt = projectToTablePlane(ev);
          const id = cand.entityType === "stock" ? cand.stockId : cand.toolId;
          if (pt && id) {
            const snapOn = (tableSetupRef.current?.snapToGrid !== false) && !ev.shiftKey;
            const rawX = cand.origOffsetX + (pt.x - cand.startWorldX);
            const rawZ = cand.origOffsetZ + (pt.z - cand.startWorldZ);
            const nextX = snapOn ? Math.round(rawX / 5) * 5 : Math.round(rawX);
            const nextZ = snapOn ? Math.round(rawZ / 10) * 10 : Math.round(rawZ);
            cand.lastX = nextX;
            cand.lastZ = nextZ;
            setTableItemLocalPosition(tableBayGroupRef.current, cand.entityType, id, nextX, nextZ);
            if (cand.entityType === "stock" && cand.isActiveStock) {
              contentGroupRef.current?.position.set(nextX, 0, nextZ);
              gcodeGroupRef.current?.position.set(nextX, 0, nextZ);
              cuttingSimGroupRef.current?.position.set(nextX, 0, nextZ);
              sectionRingGroupRef.current?.position.set(nextX, 0, nextZ);
            }
            setHoveredTableItem({
              key: `${cand.entityType}:${id}`,
              label: snapOn ? `SNAP · X ${nextX}  Z ${nextZ}` : `FREE · X ${nextX}  Z ${nextZ}`,
              hint: snapOn ? "Hold Shift for free positioning" : "Release to lock position",
              x: ev.clientX,
              y: ev.clientY,
            });
            requestRender();
          }
          return;
        }
      }

      if (ev.target === renderer.domElement) {
        const ent = findTableEntity(ev);
        const nextKey = ent?.entityKey ?? null;
        if (nextKey !== hoveredEntityKeyRef.current) {
          hoveredEntityKeyRef.current = nextKey;
          applyTableHoverHighlight(
            tableBayGroupRef.current,
            nextKey,
            activeToolActionsRef.current
          );
          requestRender();
        }
        if (ent) {
          renderer.domElement.style.cursor =
            ent.isLocked && ent.entityType === "stock" ? "default" : "pointer";
          setHoveredTableItem({
            key: ent.entityKey,
            category: ent.category,
            label: ent.label,
            hint: ent.actionHint,
            actionLabel: ent.actionLabel,
            x: ev.clientX,
            y: ev.clientY,
          });
        } else if (hoveredEntityKeyRef.current === null) {
          renderer.domElement.style.cursor = sculptToolRef.current === "orbit" ? "grab" : "crosshair";
          setHoveredTableItem((prev) => (prev ? null : prev));
        }
      }
    };

    const onPointerUp = (ev: PointerEvent) => {
      if (dragStateRef.current.active) {
        dragStateRef.current.active = false;
        dragStateRef.current.cpId = null;
        controls.enabled = true;
        renderer.domElement.style.cursor = "grab";
        return;
      }
      const cand = tableClickCandidateRef.current;
      tableClickCandidateRef.current = null;
      if (cand) {
        if (cand.dragging) {
          controls.enabled = true;
          renderer.domElement.style.cursor = "grab";
          if (cand.toolId === "studio_lamp" && cand.lastLampCfg) {
            commitLampConfigRef.current(cand.lastLampCfg);
            setHoveredTableItem(null);
            return;
          }
          const id = cand.entityType === "stock" ? cand.stockId : cand.toolId;
          if (id) {
            commitTableItemMoveRef.current(cand.entityType, id, cand.lastX, cand.lastZ);
          }
          setHoveredTableItem(null);
          return;
        }
        const moved = Math.hypot(ev.clientX - cand.x, ev.clientY - cand.y);
        if (moved < 6) {
          if (cand.toolId === "studio_lamp") {
            setShowLampHud((prev) => {
              if (!prev) {
                setShowHoleHud(false);
              }
              return !prev;
            });
          } else {
            openSmartTagMenuRef.current(cand.entityType, cand.stockId, cand.toolKind);
          }
        }
      }
    };

    renderer.domElement.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 0 && height > 0) {
          camera.aspect = width / height;
          camera.updateProjectionMatrix();
          const dpr = resolveEffectivePixelRatio(
            viewportQualityRef.current,
            isSoftwareGlRef.current,
            false
          );
          renderer.setPixelRatio(dpr);
          renderer.setSize(width, height, false);
          renderer.domElement.style.width = `${width}px`;
          renderer.domElement.style.height = `${height}px`;
          setBufferInfo({
            w: renderer.domElement.width,
            h: renderer.domElement.height,
            dpr,
          });
          requestRender();
        }
      }
    });
    ro.observe(mount);

    setSceneReadyTick((t) => t + 1);
    requestRender();

    return () => {
      ro.disconnect();
      stopIntroAnimation();
      hasPlayedIntroRef.current = false;
      if (orbitSettleTimerRef.current !== null) {
        window.clearTimeout(orbitSettleTimerRef.current);
        orbitSettleTimerRef.current = null;
      }
      if (rafScheduledRef.current !== null) {
        cancelAnimationFrame(rafScheduledRef.current);
        rafScheduledRef.current = null;
      }
      renderer.domElement.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      renderer.domElement.removeEventListener("webglcontextlost", onLost);
      renderer.domElement.removeEventListener("webglcontextrestored", onRestored);
      window.removeEventListener("reset-spoon-3d-view", onResetView);
      controls.dispose();
      if (blenderGridRef.current) {
        blenderGridRef.current.dispose();
        blenderGridRef.current = null;
      }
      if (virtualStageRef.current) {
        virtualStageRef.current.dispose();
        smartTableRef.current?.dispose();
        smartTableRef.current = null;
        virtualStageRef.current = null;
      }
      woodTexCacheRef.current.forEach((entry) => entry.dispose());
      woodTexCacheRef.current.clear();
      envTarget.dispose();
      renderer.dispose();
      rendererRef.current = null;
      if (gcodeRafRef.current !== null) {
        cancelAnimationFrame(gcodeRafRef.current);
        gcodeRafRef.current = null;
      }
      if (cuttingChipRafRef.current !== null) {
        cancelAnimationFrame(cuttingChipRafRef.current);
        cuttingChipRafRef.current = null;
      }
      if (cuttingSimHandlesRef.current) {
        disposeCuttingSimHandles(cuttingSimHandlesRef.current);
        cuttingSimHandlesRef.current = null;
      }
      if (tableBayGroupRef.current) {
        disposeObjectTree(tableBayGroupRef.current);
        tableBayGroupRef.current = null;
      }
      if (sectionRingGroupRef.current) {
        disposeObjectTree(sectionRingGroupRef.current);
        sectionRingGroupRef.current = null;
      }
      cuttingSimGroupRef.current = null;
      gcodeHandlesRef.current = null;
      gcodeGroupRef.current = null;
      contentGroupRef.current = null;
      sceneRef.current = null;
      cameraRef.current = null;
      controlsRef.current = null;
    };
  }, [applyHeroCameraPose, requestRender, stopIntroAnimation, updateSculptControlPoint]);

  // 1b. Live Sync Blender-Inspired Viewport Resolution, Color Management, Shadows, Anisotropy & Lens FOV
  useEffect(() => {
    saveViewportQualityPrefs(viewportQuality);
    const renderer = rendererRef.current;
    const camera = cameraRef.current;
    const mount = mountRef.current;
    const lampSpot = studioLampSpotRef.current;
    const scene = sceneRef.current;
    if (!renderer || !camera || !mount) return;

    const isSoft = isSoftwareGlRef.current;
    const effectiveDpr = resolveEffectivePixelRatio(viewportQuality, isSoft, false);
    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || window.innerHeight;

    renderer.setPixelRatio(effectiveDpr);
    renderer.setSize(w, h, false);
    renderer.domElement.style.width = `${w}px`;
    renderer.domElement.style.height = `${h}px`;

    // Color Management (AgX / ACES / Neutral / Standard + EV Exposure)
    renderer.toneMapping = resolveThreeToneMapping(viewportQuality.viewTransform);
    renderer.toneMappingExposure = resolveToneMappingExposure(
      viewportQuality.viewTransform,
      viewportQuality.exposureEv
    );

    // Shadow Map Quality & Softness
    const shadowsOn = !isSoft && viewportQuality.shadowMapRes > 0;
    renderer.shadowMap.enabled = shadowsOn;
    if (lampSpot) {
      lampSpot.castShadow = shadowsOn;
      if (shadowsOn) {
        const res = viewportQuality.shadowMapRes;
        if (lampSpot.shadow.mapSize.x !== res || lampSpot.shadow.mapSize.y !== res) {
          lampSpot.shadow.mapSize.set(res, res);
          if (lampSpot.shadow.map) {
            lampSpot.shadow.map.dispose();
            lampSpot.shadow.map = null;
          }
        }
        lampSpot.shadow.radius = viewportQuality.shadowRadius;
      }
      renderer.shadowMap.needsUpdate = true;
    }

    // 36×24mm Full-Frame Sensor Focal Length -> Vertical FOV
    const nextFov = focalLengthMmToFovDeg(viewportQuality.focalLengthMm);
    if (Math.abs(camera.fov - nextFov) > 0.05) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    // Anisotropic Filtering across wood & stage textures
    const maxAniso = isSoft
      ? 1
      : Math.min(viewportQuality.anisotropy, renderer.capabilities.getMaxAnisotropy());
    const updateTexAniso = (tex: THREE.Texture | null | undefined) => {
      if (tex && tex.anisotropy !== maxAniso) {
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
      }
    };
    woodTexCacheRef.current.forEach((entry) => {
      updateTexAniso(entry.map);
      updateTexAniso(entry.bumpMap);
      updateTexAniso(entry.roughnessMap);
    });
    scene?.traverse((obj) => {
      const mat = (obj as THREE.Mesh).material;
      if (!mat) return;
      const mats = Array.isArray(mat) ? mat : [mat];
      for (const m of mats) {
        const std = m as THREE.MeshStandardMaterial;
        updateTexAniso(std.map);
        updateTexAniso(std.bumpMap);
        updateTexAniso(std.roughnessMap);
        updateTexAniso(std.normalMap);
      }
    });

    if (blenderGridRef.current) {
      updateBlenderPerspectiveGrid(
        blenderGridRef.current,
        {
          visible: viewportQuality.showPerspectiveGrid,
          majorSpacingMm: viewportQuality.gridMajorSpacingMm,
          subdivisions: viewportQuality.gridSubdivisions,
          showAxisColors: viewportQuality.gridAxisColors,
          opacity: viewportQuality.gridOpacity,
        },
        isLightStage,
        isWarmMineral
      );
    }

    setBufferInfo({
      w: renderer.domElement.width,
      h: renderer.domElement.height,
      dpr: effectiveDpr,
    });
    requestRender();
  }, [sceneReadyTick, viewportQuality, isLightStage, isWarmMineral, requestRender]);

  // 2. Sync Smart Virtual Woodcraft Backdrop, Lighting Rig & Rotating Grain-Axis Rails
  useEffect(() => {
    const scene = sceneRef.current;
    const virtualStage = virtualStageRef.current;
    if (!scene || !virtualStage) return;

    updateVirtualWoodcraftStage(
      virtualStage,
      scene,
      resolvedStageTheme,
      stressConfig.grainAngleDeg || 0,
      showBenchProps
    );

    const lc = tableSetup.lampConfig;
    const rigMode = lc?.lightingRigMode ?? "balanced";
    const rigMul =
      rigMode === "softbox"
        ? { ambient: 0.92, key: 0.72, fill: 0.95, rim: 0.85, overhead: 1.48, strip: 1.32, spot: 0.45, ibl: 1.05 }
        : rigMode === "raking"
        ? { ambient: 0.72, key: 0.88, fill: 0.65, rim: 1.38, overhead: 0.55, strip: 1.55, spot: 1.15, ibl: 0.88 }
        : rigMode === "dramatic"
        ? { ambient: 0.42, key: 0.58, fill: 0.42, rim: 1.45, overhead: 0.25, strip: 1.1, spot: 1.35, ibl: 0.65 }
        : { ambient: 1.0, key: 1.0, fill: 1.0, rim: 1.0, overhead: 1.0, strip: 1.0, spot: 1.0, ibl: 1.0 };

    const ambientMul = Math.max(0, Math.min(2, (lc?.ambientPct ?? 100) / 100)) * rigMul.ambient;
    const keyMul = Math.max(0, Math.min(2, (lc?.keyLightPct ?? 100) / 100)) * rigMul.key;
    const fillMul = Math.max(0, Math.min(2, (lc?.fillLightPct ?? 100) / 100)) * rigMul.fill;
    const rimMul = Math.max(0, Math.min(2, (lc?.rimLightPct ?? 100) / 100)) * rigMul.rim;
    const overheadMul = Math.max(0, Math.min(2, (lc?.overheadSoftboxPct ?? 100) / 100)) * rigMul.overhead;
    const stripMul = Math.max(0, Math.min(2, (lc?.sideStripPct ?? 100) / 100)) * rigMul.strip;
    const iblMul = Math.max(0, Math.min(1.5, (lc?.envIblPct ?? 100) / 100)) * rigMul.ibl;
    const softComp = isSoftwareGlRef.current ? 1.18 : 1.0;

    scene.environmentIntensity =
      (resolvedStageTheme === "atelier"
        ? 0.62
        : resolvedStageTheme === "drafting"
        ? 0.58
        : 0.52) * iblMul;

    if (hemiLightRef.current) {
      hemiLightRef.current.color.setHex(
        resolvedStageTheme === "atelier"
          ? 0xf3e8da
          : resolvedStageTheme === "drafting"
          ? 0xf2f7fc
          : 0x6c829e
      );
      hemiLightRef.current.groundColor.setHex(
        resolvedStageTheme === "atelier"
          ? 0x8f7968
          : resolvedStageTheme === "drafting"
          ? 0xbec8d6
          : 0x101720
      );
      hemiLightRef.current.intensity =
        (resolvedStageTheme === "atelier"
          ? 0.64
          : resolvedStageTheme === "drafting"
          ? 0.72
          : 0.44) * ambientMul * softComp;
    }
    if (keyLightRef.current) {
      keyLightRef.current.color.setHex(
        resolvedStageTheme === "atelier"
          ? 0xffebd1
          : resolvedStageTheme === "drafting"
          ? 0xfff8ee
          : 0xffdeb0
      );
      keyLightRef.current.intensity =
        (resolvedStageTheme === "atelier"
          ? 0.78
          : resolvedStageTheme === "drafting"
          ? 0.88
          : 0.64) * keyMul * softComp;
    }
    if (fillLightRef.current) {
      fillLightRef.current.color.setHex(
        resolvedStageTheme === "atelier"
          ? 0xbfd6e6
          : resolvedStageTheme === "drafting"
          ? 0xd2e4f8
          : 0x4b93c9
      );
      fillLightRef.current.intensity =
        (resolvedStageTheme === "atelier"
          ? 0.52
          : resolvedStageTheme === "drafting"
          ? 0.56
          : 0.48) * fillMul;
    }
    if (rimLightRef.current) {
      rimLightRef.current.color.setHex(
        resolvedStageTheme === "atelier"
          ? 0xdfa06e
          : resolvedStageTheme === "drafting"
          ? 0x7dd3fc
          : 0xf0a64b
      );
      rimLightRef.current.intensity = (isLightStage ? 0.82 : 1.08) * rimMul;
    }
    if (overheadSoftboxRef.current) {
      overheadSoftboxRef.current.color.setHex(
        resolvedStageTheme === "atelier"
          ? 0xfff1dc
          : resolvedStageTheme === "drafting"
          ? 0xf4f8ff
          : 0xbdd4eb
      );
      overheadSoftboxRef.current.intensity =
        (resolvedStageTheme === "atelier"
          ? 0.72
          : resolvedStageTheme === "drafting"
          ? 0.62
          : 0.42) * overheadMul;
    }
    if (sideStripRef.current) {
      sideStripRef.current.color.setHex(
        resolvedStageTheme === "atelier"
          ? 0xd8e8f6
          : resolvedStageTheme === "drafting"
          ? 0xcfe4fc
          : 0x67b8e8
      );
      sideStripRef.current.intensity =
        (resolvedStageTheme === "atelier"
          ? 0.92
          : resolvedStageTheme === "drafting"
          ? 0.85
          : 1.18) * stripMul;
    }

    if (relicBounceLightRef.current) {
      relicBounceLightRef.current.color.setHex(
        resolvedStageTheme === "atelier"
          ? 0x4fa3a5
          : resolvedStageTheme === "drafting"
          ? 0x60a5fa
          : 0x22d3ee
      );
    }

    const effectiveLampCfg = lc
      ? { ...lc, dimmerPct: Math.max(0, (lc.dimmerPct ?? 100) * rigMul.spot) }
      : undefined;

    const tel = updateStudioLampRig(
      virtualStage,
      effectiveLampCfg,
      resolvedStageTheme,
      studioLampSpotRef.current,
      relicBounceLightRef.current,
      tableWarmBounceRef.current
    );
    setLampTelemetry((prev) =>
      prev &&
      prev.distanceMm === tel.distanceMm &&
      prev.effectiveIntensityPct === tel.effectiveIntensityPct &&
      prev.coneAngleDeg === tel.coneAngleDeg &&
      prev.colorHex === tel.colorHex
        ? prev
        : tel
    );

    requestRender();
  }, [
    sceneReadyTick,
    resolvedStageTheme,
    isLightStage,
    stressConfig.grainAngleDeg,
    showBenchProps,
    tableSetup.lampConfig,
    requestRender,
  ]);

  // 3. Rebuild Spoon Mesh, Transparent Optical Shells, Enhanced 3D Patterns, Planes & Nodes
  useEffect(() => {
    const group = contentGroupRef.current;
    if (!group) return;

    const geometriesToDispose = new Set<THREE.BufferGeometry>();
    const materialsToDispose = new Set<THREE.Material>();
    const texturesToDispose = new Set<THREE.Texture>();
    for (const obj of [...group.children]) {
      if (obj.name === "spoon_branch_compare_ghost") continue;
      obj.traverse((child) => {
        const geo = (child as THREE.Mesh).geometry;
        if (geo) geometriesToDispose.add(geo);
        const mat = (child as THREE.Mesh).material;
        const collectMat = (m: THREE.Material) => {
          materialsToDispose.add(m);
          const anyMat = m as THREE.MeshBasicMaterial;
          if (anyMat.map && obj.name === "spoon_engraving_group") {
            texturesToDispose.add(anyMat.map);
          }
        };
        if (Array.isArray(mat)) mat.forEach(collectMat);
        else if (mat) collectMat(mat);
      });
      group.remove(obj);
    }
    geometriesToDispose.forEach((g) => g.dispose());
    texturesToDispose.forEach((t) => t.dispose());
    materialsToDispose.forEach((m) => m.dispose());
    cpMeshesRef.current = [];
    planeMeshesRef.current = [];
    opticalMatsRef.current = [];
    inkHullMatRef.current = null;
    woodStressMatRef.current = null;
    acrylicShellMatsRef.current = {};

    const meshData = buildFastSculptSpoonMesh(design.parameters, design.topGeometry, design.frontGeometry);
    setSpoonMidX((prev) => (Math.abs(meshData.midX - prev) > 0.05 ? meshData.midX : prev));
    const activeFinish = design.displaySettings.renderStyle || "wood_walnut";
    const palette = WOOD_FINISH_PALETTE[activeFinish] || WOOD_FINISH_PALETTE.wood_walnut;
    const patPalette = getPatternPalette(isLightStage, isXrayMode, isWarmMineral);
    const curOpacity = surfaceOpacityRef.current;
    const curDepth = ghostDepthRef.current;
    const curInk = inkWeightRef.current;
    const curHatch = hatchIntensityRef.current;

    let framingMesh: THREE.Mesh;

    if (reviewMode === "stress" && stressSim) {
      const heatedGeo = applyStressHeatmapToGeometry(
        meshData.geometry,
        stressSim,
        stressConfig,
        meshData.minX,
        meshData.totalLength
      );
      meshData.geometry.dispose();
      const heatMat = createStressHeatmapMaterial(stressConfig.translucent, isLightStage);
      const spoonMesh = new THREE.Mesh(heatedGeo, heatMat);
      spoonMesh.name = "spoon_body";
      spoonMesh.renderOrder = stressConfig.translucent ? 2 : 0;
      group.add(spoonMesh);

      const overlayGroup = createStressOverlays3DGroup(
        stressSim,
        stressConfig,
        heatedGeo,
        meshData.minX,
        meshData.midX,
        meshData.totalLength,
        isLightStage
      );
      group.add(overlayGroup);
      framingMesh = spoonMesh;
    }
    if (framingMesh) {
      framingMesh.userData.smartTagType = "spoon";
    } else if (
      reviewMode === "hyper_white" ||
      reviewMode === "frosted_quartz" ||
      reviewMode === "terracotta_ghost" ||
      reviewMode === "xray_scan"
    ) {
      // Dual-pass architectural ink & cross-hatch optical shell + bold inverted-hull outer silhouette
      const backMat = createHyperWhiteShellMaterial(
        reviewMode,
        "back",
        curOpacity,
        curDepth,
        curInk,
        curHatch
      );
      const frontMat = createHyperWhiteShellMaterial(
        reviewMode,
        "front",
        curOpacity,
        curDepth,
        curInk,
        curHatch
      );
      opticalMatsRef.current.push(backMat, frontMat);

      const backMesh = new THREE.Mesh(meshData.geometry, backMat);
      backMesh.name = "spoon_body_back";
      backMesh.renderOrder = 1;
      group.add(backMesh);

      const frontMesh = new THREE.Mesh(meshData.geometry, frontMat);
      frontMesh.name = "spoon_body";
      frontMesh.renderOrder = 2;
      group.add(frontMesh);

      // Subtle razor-thin CAD outer edge terminator (no thick toon outline)
      const hullMat = createInkOutlineHullMaterial(
        getOpticalInkHex(reviewMode),
        0.36 * curInk,
        curInk > 0.04 ? Math.min(0.62, 0.24 + curInk * 0.28) : 0
      );
      inkHullMatRef.current = hullMat;
      const hullMesh = new THREE.Mesh(meshData.geometry, hullMat);
      hullMesh.name = "spoon_ink_hull";
      hullMesh.renderOrder = 0;
      group.add(hullMesh);

      framingMesh = frontMesh;
    } else {
      let material: THREE.Material;
      let backAcrylicMat: THREE.MeshPhysicalMaterial | THREE.MeshStandardMaterial | undefined;
      const supportsAcrylic =
        reviewMode === "pbr" || reviewMode === "titanium" || reviewMode === "clay";

      if (reviewMode === "wire") {
        material = new THREE.MeshBasicMaterial({
          color: isLightStage ? 0x0f172a : 0x22d3ee,
          wireframe: true,
        });
      } else if (reviewMode === "titanium") {
        const frontMat = new THREE.MeshPhysicalMaterial({
          color: 0xe2e8f0,
          metalness: isAcrylicTransparent ? 0.65 : 0.94,
          roughness: isAcrylicTransparent ? 0.24 : 0.19,
          clearcoat: isAcrylicTransparent ? 0.85 : 0.45,
          clearcoatRoughness: 0.14,
          transparent: isAcrylicTransparent,
          opacity: isAcrylicTransparent ? curOpacity : 1,
          depthWrite: !isAcrylicTransparent || curOpacity >= 0.88,
        });
        if (isAcrylicTransparent) {
          backAcrylicMat = frontMat.clone();
          backAcrylicMat.side = THREE.BackSide;
          backAcrylicMat.depthWrite = false;
          backAcrylicMat.opacity = curOpacity * 0.24;
          acrylicShellMatsRef.current.frontMat = frontMat;
          acrylicShellMatsRef.current.backMat = backAcrylicMat;
        }
        material = frontMat;
      } else if (reviewMode === "clay") {
        const frontMat = new THREE.MeshPhysicalMaterial({
          color: isWarmMineral ? 0xd9cfc9 : 0xe8e2dd,
          metalness: 0.02,
          roughness: isAcrylicTransparent ? 0.34 : 0.62,
          clearcoat: isAcrylicTransparent ? 0.68 : 0.08,
          clearcoatRoughness: 0.28,
          transparent: isAcrylicTransparent,
          opacity: isAcrylicTransparent ? curOpacity : 1,
          depthWrite: !isAcrylicTransparent || curOpacity >= 0.88,
        });
        if (isAcrylicTransparent) {
          backAcrylicMat = frontMat.clone();
          backAcrylicMat.side = THREE.BackSide;
          backAcrylicMat.depthWrite = false;
          backAcrylicMat.opacity = curOpacity * 0.26;
          acrylicShellMatsRef.current.frontMat = frontMat;
          acrylicShellMatsRef.current.backMat = backAcrylicMat;
        }
        material = frontMat;
      } else {
        let woodTex = woodTexCacheRef.current.get(activeFinish);
        if (!woodTex) {
          woodTex = createProceduralWoodTextures(activeFinish);
          woodTexCacheRef.current.set(activeFinish, woodTex);
        }
        const frontMat = new THREE.MeshPhysicalMaterial({
          map: woodTex.map,
          bumpMap: woodTex.bumpMap,
          bumpScale: isAcrylicTransparent ? 0.26 : 0.38,
          roughnessMap: woodTex.roughnessMap,
          color: new THREE.Color(0xffffff).lerp(new THREE.Color(palette.diffuse), 0.16),
          metalness: 0.04,
          roughness: isAcrylicTransparent ? 0.56 : 0.86,
          clearcoat: isAcrylicTransparent ? Math.max(0.76, woodTex.clearcoat) : woodTex.clearcoat,
          clearcoatRoughness: isAcrylicTransparent ? 0.18 : 0.34,
          transparent: isAcrylicTransparent,
          opacity: isAcrylicTransparent ? curOpacity : 1,
          depthWrite: !isAcrylicTransparent || curOpacity >= 0.88,
        });
        if (isAcrylicTransparent) {
          backAcrylicMat = frontMat.clone();
          backAcrylicMat.side = THREE.BackSide;
          backAcrylicMat.depthWrite = false;
          backAcrylicMat.opacity = curOpacity * 0.28;
          acrylicShellMatsRef.current.frontMat = frontMat;
          acrylicShellMatsRef.current.backMat = backAcrylicMat;
        }
        material = frontMat;
      }

      if (supportsAcrylic && backAcrylicMat) {
        const backMesh = new THREE.Mesh(meshData.geometry, backAcrylicMat);
        backMesh.name = "spoon_body_acrylic_back";
        backMesh.renderOrder = 1;
        group.add(backMesh);
      }

      const spoonMesh = new THREE.Mesh(meshData.geometry, material);
      spoonMesh.name = "spoon_body";
      spoonMesh.castShadow = !isAcrylicTransparent;
      spoonMesh.receiveShadow = true;
      spoonMesh.renderOrder = supportsAcrylic && isAcrylicTransparent ? 2 : 0;
      group.add(spoonMesh);

      if (supportsAcrylic) {
        const ghostMat = createAcrylicGhostOverlayMaterial(
          curOpacity,
          curDepth,
          reviewMode === "pbr" || reviewMode === "clay",
          curInk,
          curHatch
        );
        opticalMatsRef.current.push(ghostMat);
        const ghostMesh = new THREE.Mesh(meshData.geometry, ghostMat);
        ghostMesh.name = "spoon_body_acrylic_overlay";
        ghostMesh.renderOrder = 3;
        group.add(ghostMesh);

        const hullMat = createInkOutlineHullMaterial(
          isLightStage ? (isWarmMineral ? 0x332823 : 0x24303f) : 0x0f172a,
          0.3 * curInk,
          curInk > 0.04 ? Math.min(0.54, 0.2 + curInk * 0.24) : 0
        );
        inkHullMatRef.current = hullMat;
        const hullMesh = new THREE.Mesh(meshData.geometry, hullMat);
        hullMesh.name = "spoon_ink_hull";
        hullMesh.renderOrder = 0;
        group.add(hullMesh);
      }

      if (reviewMode === "pbr" && stressConfig.woodStressOverlay && stressSim) {
        const { mesh: stressOverlayMesh, material: stressOverlayMat } =
          createHankinsonWoodStressOverlayMesh(
            meshData.geometry,
            stressSim,
            stressConfig,
            meshData.totalLength,
            isLightStage
          );
        woodStressMatRef.current = stressOverlayMat;
        group.add(stressOverlayMesh);
      }

      framingMesh = spoonMesh;
    }

    // Precision CAD rim edge trace + dihedral feature crease lines
    if (
      reviewMode === "hyper_white" ||
      reviewMode === "frosted_quartz" ||
      reviewMode === "terracotta_ghost" ||
      reviewMode === "xray_scan" ||
      reviewMode === "pbr" ||
      reviewMode === "clay" ||
      reviewMode === "titanium"
    ) {
      const cadEdgeHex =
        reviewMode === "xray_scan"
          ? 0xbae6fd
          : isWarmMineral
          ? 0x332823
          : isLightStage
          ? 0x24303f
          : 0xe2e8f0;
      const baseRimOpacity =
        reviewMode === "xray_scan"
          ? 0.84
          : isWarmMineral
          ? 0.68
          : reviewMode === "hyper_white"
          ? 0.72
          : 0.54;
      const edgeScale = Math.min(1, curInk * 0.82);

      if (patternResult?.contour3D?.length) {
        const rimVecs = patternResult.contour3D.map((p) => new THREE.Vector3(p.x, p.y, p.z));
        rimVecs.push(rimVecs[0].clone());
        const rimGeo = new THREE.BufferGeometry().setFromPoints(rimVecs);
        const rimMat = new THREE.LineBasicMaterial({
          color: cadEdgeHex,
          transparent: true,
          opacity: baseRimOpacity * edgeScale,
        });
        acrylicShellMatsRef.current.rimMat = rimMat;
        const rimLine = new THREE.Line(rimGeo, rimMat);
        rimLine.name = "spoon_cad_rim";
        rimLine.userData.smartTagType = "edge";
        rimLine.renderOrder = 5;
        group.add(rimLine);
      }

      const creaseGeo = new THREE.EdgesGeometry(meshData.geometry, 24);
      const creaseMat = new THREE.LineBasicMaterial({
        color: cadEdgeHex,
        transparent: true,
        opacity: baseRimOpacity * 0.55 * edgeScale,
      });
      const creaseLines = new THREE.LineSegments(creaseGeo, creaseMat);
      creaseLines.name = "spoon_cad_creases";
      creaseLines.userData.smartTagType = "edge";
      creaseLines.renderOrder = 4;
      group.add(creaseLines);
    }

    // Optional Remesh / TopoMesh Visualization Overlay (Wireframe + Iso-Contours + Edge Seams)
    if (
      sculpt.remesh?.wireOverlay ||
      sculpt.remesh?.topoOverlay ||
      sculpt.remesh?.showEdgeSeam
    ) {
      const topoGroup = createTopoMeshOverlayGroup(meshData.geometry, {
        bandCount: sculpt.remesh?.topoBandCount ?? 14,
        showQuadFlow: Boolean(sculpt.remesh?.wireOverlay),
        showEdgeSeam: Boolean(sculpt.remesh?.showEdgeSeam),
        isLightStage,
        isWarmMineral,
      });
      if (!sculpt.remesh?.topoOverlay) {
        const isoChild = topoGroup.getObjectByName("topomesh_iso_contours");
        if (isoChild) topoGroup.remove(isoChild);
      }
      group.add(topoGroup);
    }

    // Update live manifold volume, area, mass & remesh topology stats
    setMeshStats(meshData.meshStats);
    const activeWoodId = (cncInput.woodId || "wood_walnut") as StructuralWoodId;
    setFabMetrics(
      computeSpoonFabricationMetrics(meshData.geometry, design.parameters, activeWoodId, cncResult)
    );
    if (meshData.geometry.boundingBox) {
      const bb = meshData.geometry.boundingBox;
      spoonBboxRef.current = {
        minX: bb.min.x,
        maxX: bb.max.x,
        minY: bb.min.y,
        maxY: bb.max.y,
        maxZ: Math.max(Math.abs(bb.min.z), Math.abs(bb.max.z)),
      };
    }

    // Optional Ghosted Concavity Cutter
    const concavity = design.parameters.spoonConcavity;
    if (showCutter && concavity?.enabled) {
      group.add(createGhostedCutter3DGroup(concavity, meshData.midX));
    }

    // Capture live sculpted geometry & optional 3D pattern relief meshes for instant CAD/CAM export
    activeSpoonGeoRef.current = meshData.geometry;
    setExportMeshStats(inspectExportMeshStats(meshData.geometry));
    activePatternReliefGeosRef.current = [];

    // Enhanced 3D Surface Pattern Visualization (merged single-draw-call ribbons / grooves / laser / dots)
    if (showPatterns && patternResult && patternCfg.enabled && patternCfg.mode !== "none") {
      const pGroup = createPatternVisualizationGroup(patternResult, effectivePatternCfg, patPalette);
      pGroup.userData.smartTagType = "pattern";
      pGroup.traverse((obj) => {
        obj.userData.smartTagType = "pattern";
        if ((obj as THREE.Mesh).isMesh && (obj as THREE.Mesh).geometry) {
          activePatternReliefGeosRef.current.push((obj as THREE.Mesh).geometry);
        }
      });
      group.add(pGroup);
    }

    // Live 3D Wood Grain Fiber Orientation Overlay (Hankinson bending strength preview)
    if (stressConfig.showGrainFlow) {
      const activeWood = getWoodStructuralRecord(cncInput.woodId || "wood_walnut");
      group.add(
        createGrainFlowOverlayGroup(
          design.parameters,
          design.topGeometry,
          meshData.midX,
          stressConfig.grainAngleDeg || 0,
          activeWood,
          isLightStage
        )
      );
    }

    // Live Best-Plane 3D Text / Vector Carving Overlay (conforms flush to handle or head surface)
    if (design.parameters.handleCustomization?.enabled) {
      const engraveGroup = buildEngraving3DGroup(
        design.parameters.handleCustomization,
        design.parameters,
        design.topGeometry,
        meshData.midX,
        isLightStage,
        requestRender
      );
      if (engraveGroup) {
        engraveGroup.userData.smartTagType = "engraving";
        engraveGroup.traverse((obj) => {
          obj.userData.smartTagType = "engraving";
        });
        group.add(engraveGroup);
      }
    }

    // Master-Level Hanging Hole Opening (Round / Teardrop / Slot + Fillet / Chamfer + Pocket Preview)
    const holeGroup = buildHangingHole3DGroup(
      design.parameters,
      design.topGeometry,
      meshData.midX,
      isLightStage,
      isWarmMineral
    );
    if (holeGroup) {
      holeGroup.userData.smartTagType = "hole";
      holeGroup.traverse((obj) => {
        obj.userData.smartTagType = "hole";
      });
      group.add(holeGroup);
    }

    // Optional 3D CNC Stock Block Wireframe + Registration Index Pins
    if (patternCfg.showBlockStock && patternResult) {
      framingMesh.updateWorldMatrix(true, false);
      const tmpBox = new THREE.Box3().setFromObject(framingMesh);
      const tmpCenter = new THREE.Vector3();
      tmpBox.getCenter(tmpCenter);
      group.add(
        createCncStockBlockGroup(patternResult, effectivePatternCfg, patPalette, tmpCenter.y)
      );
    }

    // Optional 3-Axis Progressive CNC Machining Toolpath (Rough / Semi / Finish)
    if (cncInput.showProgressivePath) {
      const pathLayers = buildProgressiveCncPath3D(
        design.parameters,
        design.topGeometry,
        cncInput.stepoverPct,
        meshData.midX
      );
      const cncGroup = new THREE.Group();
      cncGroup.name = "cnc_progressive_path";

      const addPathLayer = (
        coords: number[],
        colorHex: number,
        opacity: number,
        order: number
      ) => {
        if (coords.length < 6) return;
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(coords, 3));
        const mat = new THREE.LineBasicMaterial({
          color: colorHex,
          transparent: true,
          opacity,
          depthWrite: false,
        });
        const lines = new THREE.LineSegments(geo, mat);
        lines.renderOrder = order;
        cncGroup.add(lines);
      };

      addPathLayer(pathLayers.roughLines, 0xf59e0b, isLightStage ? 0.42 : 0.36, 5);
      addPathLayer(
        pathLayers.semiLines,
        isLightStage ? 0x0284c7 : 0x38bdf8,
        isLightStage ? 0.52 : 0.48,
        6
      );
      addPathLayer(
        pathLayers.finishLines,
        isLightStage ? 0x0f172a : 0xf8fafc,
        isLightStage ? 0.78 : 0.74,
        7
      );
      group.add(cncGroup);
    }

    // Translucent Subdividing Planes (Cut / Trim / Pull / Push)
    if (showPlanes) {
      for (const ps of meshData.planeSlices) {
        const isActive = ps.plane.id === sculpt.activePlaneId;
        const planeGroup = new THREE.Group();
        planeGroup.position.set(ps.x, ps.yCenter, 0);

        const pGeo = new THREE.PlaneGeometry(ps.halfW * 2, ps.height);
        pGeo.rotateY(Math.PI / 2);

        const color =
          ps.plane.cutMode !== "none"
            ? 0xf43f5e
            : isActive
            ? isLightStage
              ? 0x0284c7
              : 0x22d3ee
            : isLightStage
            ? 0x64748b
            : 0x475569;

        const pMat = new THREE.MeshBasicMaterial({
          color,
          transparent: true,
          opacity: isActive ? 0.14 : 0.05,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        planeGroup.add(new THREE.Mesh(pGeo, pMat));

        const edgesGeo = new THREE.EdgesGeometry(pGeo);
        const edgesMat = new THREE.LineBasicMaterial({
          color,
          transparent: true,
          opacity: isActive ? 0.92 : 0.4,
        });
        planeGroup.add(new THREE.LineSegments(edgesGeo, edgesMat));

        group.add(planeGroup);
        planeMeshesRef.current.push(planeGroup);
      }
    }

    // Interactive 3D Sculpt Control Points
    if (showPoints) {
      const sphereGeo = new THREE.SphereGeometry(2.6, 16, 12);
      for (const item of meshData.controlPointWorldPositions) {
        const isSel = item.cp.id === selectedCpId;
        const mat = new THREE.MeshStandardMaterial({
          color:
            sculptTool === "pinch"
              ? 0xf59e0b
              : isSel
              ? isLightStage
                ? 0x0284c7
                : 0x22d3ee
              : isLightStage
              ? 0x334155
              : 0xe2e8f0,
          emissive:
            sculptTool === "pinch"
              ? 0xb45309
              : isSel
              ? isLightStage
                ? 0x0284c7
                : 0x0891b2
              : 0x1e293b,
          emissiveIntensity: isSel ? 0.55 : 0.18,
          roughness: 0.25,
          metalness: 0.25,
        });
        const node = new THREE.Mesh(sphereGeo, mat);
        node.position.set(item.x, item.y, item.z);
        node.userData.cpId = item.cp.id;
        group.add(node);
        cpMeshesRef.current.push(node);

        const stemGeo = new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(item.x, item.y - 5.5, item.z),
          new THREE.Vector3(item.x, item.y, item.z),
        ]);
        const stem = new THREE.Line(
          stemGeo,
          new THREE.LineBasicMaterial({
            color: isSel ? (isLightStage ? 0x0284c7 : 0x22d3ee) : 0x64748b,
            transparent: true,
            opacity: 0.65,
          })
        );
        group.add(stem);
      }
    }

    // Dynamic Box3 hero framing
    framingMesh.updateWorldMatrix(true, false);
    const box = new THREE.Box3().setFromObject(framingMesh);
    if (!box.isEmpty()) {
      const center = new THREE.Vector3();
      const size = new THREE.Vector3();
      box.getCenter(center);
      box.getSize(size);

      const camera = cameraRef.current;
      const fovRad = THREE.MathUtils.degToRad(camera?.fov || 36);
      const aspect = camera?.aspect || 1.6;
      const halfH = Math.max(12, size.y * 0.5);
      const halfW = Math.max(24, Math.max(size.x, size.z) * 0.5);
      const distV = (halfH / Math.tan(fovRad * 0.5)) * 1.65;
      const hFovRad = 2 * Math.atan(Math.tan(fovRad * 0.5) * aspect);
      const distH = (halfW / Math.tan(hFovRad * 0.5)) * 1.48;
      const heroDistance = Math.max(110, Math.min(1450, Math.max(distV, distH)));

      heroFrameRef.current = {
        center,
        distance: heroDistance,
        minY: box.min.y,
      };

      const benchY = Math.min(-16, box.min.y - 9);
      if (virtualStageRef.current) {
        const bg = virtualStageRef.current.benchGroup;
        bg.position.y = benchY;
        const stageScale = Math.max(0.9, Math.min(5.5, size.x / 210));
        bg.scale.set(stageScale, 1, stageScale);
      }
      if (tableBayGroupRef.current) {
        tableBayGroupRef.current.position.y = benchY;
      }

      if (!hasPlayedIntroRef.current) {
        hasPlayedIntroRef.current = true;
        playIntroAnimation();
        return;
      }
    }

    requestRender();
  }, [
    sceneReadyTick,
    design.parameters,
    design.topGeometry,
    design.frontGeometry,
    design.displaySettings.renderStyle,
    reviewMode,
    isLightStage,
    isXrayMode,
    isWarmMineral,
    isAcrylicTransparent,
    patternResult,
    effectivePatternCfg,
    patternCfg.enabled,
    patternCfg.mode,
    patternCfg.showBlockStock,
    showPatterns,
    showPlanes,
    showPoints,
    showCutter,
    sculpt.activePlaneId,
    selectedCpId,
    sculptTool,
    stressSim,
    stressConfig,
    cncInput.showProgressivePath,
    cncInput.stepoverPct,
    playIntroAnimation,
    requestRender,
  ]);

  // 3b. Branch Comparison Translucent Architectural Ghost Overlay / Side-by-Side
  useEffect(() => {
    const contentGroup = contentGroupRef.current;
    if (!contentGroup) return;

    const existing = contentGroup.getObjectByName("spoon_branch_compare_ghost");
    if (existing) {
      contentGroup.remove(existing);
      existing.traverse((child) => {
        if ((child as THREE.Mesh).geometry) {
          (child as THREE.Mesh).geometry.dispose();
        }
        const mat = (child as THREE.Mesh).material;
        if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
        else mat?.dispose();
      });
    }

    if (!compareHistoryNodeId) {
      requestRender();
      return;
    }

    const cmpNode = historyEntries.find((e) => e.id === compareHistoryNodeId);
    if (!cmpNode?.design) {
      requestRender();
      return;
    }

    const ghostData = buildFastSculptSpoonMesh(
      cmpNode.design.parameters,
      cmpNode.design.topGeometry,
      cmpNode.design.frontGeometry
    );
    const ghostGroup = new THREE.Group();
    ghostGroup.name = "spoon_branch_compare_ghost";

    const fillMat = new THREE.MeshBasicMaterial({
      color: isLightStage ? 0x0284c7 : 0x38bdf8,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ghostMesh = new THREE.Mesh(ghostData.geometry, fillMat);
    ghostMesh.renderOrder = 6;
    ghostGroup.add(ghostMesh);

    const edgesGeo = new THREE.EdgesGeometry(ghostData.geometry, 22);
    const edgesMat = new THREE.LineBasicMaterial({
      color: isLightStage ? 0x0369a1 : 0x7dd3fc,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    const edgeLines = new THREE.LineSegments(edgesGeo, edgesMat);
    edgeLines.renderOrder = 7;
    ghostGroup.add(edgeLines);

    if (compareMode === "side_by_side") {
      const activeWidth = design.parameters.bowlWidth || 48;
      ghostGroup.position.z = Math.max(60, activeWidth + 28);
    }

    contentGroup.add(ghostGroup);
    requestRender();

    return () => {
      const cur = contentGroup.getObjectByName("spoon_branch_compare_ghost");
      if (cur) {
        contentGroup.remove(cur);
        cur.traverse((child) => {
          if ((child as THREE.Mesh).geometry) {
            (child as THREE.Mesh).geometry.dispose();
          }
          const mat = (child as THREE.Mesh).material;
          if (Array.isArray(mat)) mat.forEach((m) => m.dispose());
          else mat?.dispose();
        });
      }
    };
  }, [
    sceneReadyTick,
    compareHistoryNodeId,
    compareMode,
    historyEntries,
    design.parameters.bowlWidth,
    isLightStage,
    requestRender,
  ]);

  // 4. Live 60fps Opacity, Ethereal Depth, Ink Weight & Cross-Hatch Uniform Sync (zero geometry rebuild)
  useEffect(() => {
    for (const mat of opticalMatsRef.current) {
      updateOpticalMaterialUniforms(mat, surfaceOpacity, ghostDepth, inkWeight, hatchIntensity);
    }
    if (inkHullMatRef.current) {
      const isPbrLike =
        reviewMode === "pbr" || reviewMode === "clay" || reviewMode === "titanium";
      const baseThick = isPbrLike ? 0.3 : 0.36;
      const maxOp = isPbrLike ? 0.54 : 0.62;
      inkHullMatRef.current.uniforms.uThickness.value = baseThick * inkWeight;
      inkHullMatRef.current.uniforms.uOpacity.value =
        inkWeight > 0.04 ? Math.min(maxOp, 0.2 + inkWeight * 0.28) : 0;
    }
    const { frontMat, backMat, rimMat } = acrylicShellMatsRef.current;
    if (frontMat) {
      frontMat.opacity = surfaceOpacity;
      frontMat.depthWrite = surfaceOpacity >= 0.88;
      frontMat.needsUpdate = false;
    }
    if (backMat) {
      backMat.opacity = surfaceOpacity * (reviewMode === "pbr" ? 0.28 : 0.24);
    }
    const baseRim =
      reviewMode === "xray_scan"
        ? 0.84
        : isWarmMineral
        ? 0.68
        : reviewMode === "hyper_white"
        ? 0.72
        : 0.54;
    const edgeScale = Math.min(1, inkWeight * 0.82);
    if (rimMat) {
      rimMat.opacity = baseRim * edgeScale;
    }
    const creaseObj = contentGroupRef.current?.getObjectByName("spoon_cad_creases") as
      | THREE.LineSegments
      | undefined;
    if (creaseObj && creaseObj.material instanceof THREE.LineBasicMaterial) {
      creaseObj.material.opacity = baseRim * 0.55 * edgeScale;
    }
    requestRender();
  }, [surfaceOpacity, ghostDepth, inkWeight, hatchIntensity, reviewMode, isWarmMineral, requestRender]);

  // 4b. Zero-rebuild uniform sync for live Hankinson wood stress overlay
  useEffect(() => {
    if (woodStressMatRef.current) {
      updateHankinsonWoodStressUniforms(
        woodStressMatRef.current,
        stressConfig.woodStressOpacity ?? 0.72,
        stressConfig.grainAngleDeg || 0,
        stressSim?.grainStrength.retentionPct ?? 100,
        stressConfig.ramp
      );
      requestRender();
    }
  }, [
    stressConfig.woodStressOpacity,
    stressConfig.grainAngleDeg,
    stressConfig.ramp,
    stressSim,
    requestRender,
  ]);

  // 5. Build / Dispose Decoupled 3-Axis G-Code Toolpath Overlay Group
  useEffect(() => {
    const root = gcodeGroupRef.current;
    if (!root) return;

    const geosToDispose = new Set<THREE.BufferGeometry>();
    const matsToDispose = new Set<THREE.Material>();
    while (root.children.length > 0) {
      const child = root.children[0];
      child.traverse((obj) => {
        const g = (obj as THREE.Mesh).geometry;
        if (g) geosToDispose.add(g);
        const m = (obj as THREE.Mesh).material;
        if (Array.isArray(m)) m.forEach((mm) => matsToDispose.add(mm));
        else if (m) matsToDispose.add(m);
      });
      root.remove(child);
    }
    geosToDispose.forEach((g) => g.dispose());
    matsToDispose.forEach((m) => m.dispose());
    gcodeHandlesRef.current = null;

    if (!showGcodePreview || !gcodeProgram) {
      requestRender();
      return;
    }

    const handles = createGcodePreview3DGroup(
      gcodeProgram,
      cncInput.toolType,
      isLightStage,
      isWarmMineral,
      gcodeColorMode,
      activeStock?.branchScan,
      activeStock?.clampConfig
    );
    root.add(handles.group);
    gcodeHandlesRef.current = handles;

    updateGcodePreviewProgress(
      handles,
      gcodeProgram,
      gcodeIndexRef.current,
      gcodeVisibility,
      isLightStage,
      isWarmMineral,
      {
        enabled: gcodeLayerTraceEnabled,
        activeLayer: gcodeActiveLayer,
        isolateLayer: gcodeIsolateLayer,
        showSlicePlane: gcodeShowSlicePlane,
      }
    );
    requestRender();
  }, [
    sceneReadyTick,
    showGcodePreview,
    gcodeProgram,
    cncInput.toolType,
    isLightStage,
    isWarmMineral,
    gcodeColorMode,
    activeStock?.branchScan,
    activeStock?.clampConfig,
    requestRender,
  ]);

  // 6. O(log n) Live Scrubbing, Layer-Trace & Pass Filter Sync (zero geometry rebuild)
  useEffect(() => {
    const handles = gcodeHandlesRef.current;
    if (!handles || !gcodeProgram) return;
    if (gcodeLayerTraceEnabled && gcodeProgram.moves.length > 0) {
      const m =
        gcodeProgram.moves[
          Math.max(0, Math.min(gcodeProgram.moves.length - 1, Math.round(gcodeIndex)))
        ];
      if (m && m.layerIndex !== gcodeActiveLayer) {
        setGcodeActiveLayer(m.layerIndex);
      }
    }
    updateGcodePreviewProgress(
      handles,
      gcodeProgram,
      gcodeIndex,
      gcodeVisibility,
      isLightStage,
      isWarmMineral,
      {
        enabled: gcodeLayerTraceEnabled,
        activeLayer: gcodeActiveLayer,
        isolateLayer: gcodeIsolateLayer,
        showSlicePlane: gcodeShowSlicePlane,
      }
    );
    requestRender();
  }, [
    gcodeIndex,
    gcodeVisibility,
    gcodeProgram,
    isLightStage,
    isWarmMineral,
    gcodeLayerTraceEnabled,
    gcodeActiveLayer,
    gcodeIsolateLayer,
    gcodeShowSlicePlane,
    requestRender,
  ]);

  // 6b. Sync 3D collision & gouge warning beacons + colliding clamp tinting & keep-out cages
  useEffect(() => {
    const handles = gcodeHandlesRef.current;
    if (!handles || !showGcodePreview) return;
    syncGcodeCollisionMarkers(
      handles,
      gcodeCollisionReport,
      showCollisionMarkers,
      gcodeProgram,
      liveClampCollision
        ? { clampId: liveClampCollision.clampId, state: liveClampCollision.state }
        : null
    );
    syncClampScrewCollisionHighlight(
      handles.group,
      showCollisionMarkers ? gcodeCollisionReport?.collidingScrewIds ?? [] : []
    );
    requestRender();
  }, [gcodeCollisionReport, liveClampCollision, showCollisionMarkers, gcodeProgram, gcodeColorMode, showGcodePreview, requestRender]);

  // 6b2. Hide duplicate physical table clamps during G-code simulation and sync collision tinting when inactive
  useEffect(() => {
    setActiveStockClampsVisible(
      tableBayGroupRef.current,
      activeStock?.id ?? null,
      !showGcodePreview
    );
    applyTableClampCollisionVisuals(
      tableBayGroupRef.current,
      activeStock?.id ?? null,
      gcodeCollisionReport?.collidingClampIds ?? [],
      liveClampCollision
        ? { clampId: liveClampCollision.clampId, state: liveClampCollision.state }
        : null,
      !showGcodePreview && showCollisionMarkers
    );
    syncClampScrewCollisionHighlight(
      tableBayGroupRef.current,
      !showGcodePreview && showCollisionMarkers ? gcodeCollisionReport?.collidingScrewIds ?? [] : []
    );
    requestRender();
  }, [
    sceneReadyTick,
    tableSetup,
    activeStock?.id,
    gcodeCollisionReport,
    liveClampCollision,
    showGcodePreview,
    showCollisionMarkers,
    requestRender,
  ]);

  // 6c. Scoped Keyboard Shortcuts while G-code / Mach3 simulation is active
  useEffect(() => {
    if (!showGcodePreview || !gcodeProgram) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setGcodePlaying((p) => {
          if (!p && gcodeIndexRef.current >= gcodeProgram.moves.length - 1) {
            setGcodeIndex(0);
          }
          return !p;
        });
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setGcodePlaying(false);
        setGcodeIndex((prev) => Math.min(gcodeProgram.moves.length - 1, prev + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setGcodePlaying(false);
        setGcodeIndex((prev) => Math.max(0, prev - 1));
      } else if (e.key === "[" && gcodeProgram.layers.length > 0) {
        e.preventDefault();
        setGcodePlaying(false);
        setGcodeLayerTraceEnabled(true);
        setGcodeActiveLayer((prev) => {
          const next = Math.max(0, prev - 1);
          const lay = gcodeProgram.layers[next];
          if (lay) setGcodeIndex(lay.startIndex);
          return next;
        });
      } else if (e.key === "]" && gcodeProgram.layers.length > 0) {
        e.preventDefault();
        setGcodePlaying(false);
        setGcodeLayerTraceEnabled(true);
        setGcodeActiveLayer((prev) => {
          const next = Math.min(gcodeProgram.layers.length - 1, prev + 1);
          const lay = gcodeProgram.layers[next];
          if (lay) setGcodeIndex(lay.startIndex);
          return next;
        });
      } else if (e.key === "f" || e.key === "F") {
        e.preventDefault();
        handleFitGcodeStock();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showGcodePreview, gcodeProgram, handleFitGcodeStock]);

  // 7. Smooth Frame-Rate-Independent Toolpath Playback Loop
  useEffect(() => {
    if (!gcodePlaying || !showGcodePreview || !gcodeProgram) return;
    const total = gcodeProgram.moves.length;
    if (total < 2) {
      setGcodePlaying(false);
      return;
    }

    let lastTs = performance.now();
    let floatIdx = gcodeIndexRef.current >= total - 1 ? 0 : gcodeIndexRef.current;
    if (gcodeIndexRef.current >= total - 1) setGcodeIndex(0);

    const stepFrame = (now: number) => {
      const dt = Math.min(0.1, Math.max(0.001, (now - lastTs) / 1000));
      lastTs = now;
      // Smooth baseline speed scaled by 1× / 4× / 12× multiplier
      floatIdx += dt * 16 * gcodeSpeed;
      if (cuttingSimHandlesRef.current) {
        stepCuttingSimChips(cuttingSimHandlesRef.current, dt);
      }
      const stopAt = traceSingleLayerEndRef.current;
      if (stopAt !== null && floatIdx >= stopAt) {
        setGcodeIndex(stopAt);
        traceSingleLayerEndRef.current = null;
        setGcodePlaying(false);
        gcodeRafRef.current = null;
        return;
      }
      if (floatIdx >= total - 1) {
        if (gcodeLoopRef.current) {
          floatIdx = 0;
          setGcodeIndex(0);
          gcodeRafRef.current = requestAnimationFrame(stepFrame);
          return;
        }
        setGcodeIndex(total - 1);
        setGcodePlaying(false);
        gcodeRafRef.current = null;
        return;
      }
      setGcodeIndex(Math.round(floatIdx));
      gcodeRafRef.current = requestAnimationFrame(stepFrame);
    };
    gcodeRafRef.current = requestAnimationFrame(stepFrame);

    return () => {
      if (gcodeRafRef.current !== null) {
        cancelAnimationFrame(gcodeRafRef.current);
        gcodeRafRef.current = null;
      }
    };
  }, [gcodePlaying, gcodeSpeed, showGcodePreview, gcodeProgram]);

  // 7b. Build / Dispose Decoupled 3D Wood-Removal Cutting Simulation Billet
  useEffect(() => {
    const root = cuttingSimGroupRef.current;
    if (!root) return;

    if (cuttingSimHandlesRef.current) {
      root.remove(cuttingSimHandlesRef.current.group);
      disposeCuttingSimHandles(cuttingSimHandlesRef.current);
      cuttingSimHandlesRef.current = null;
    }

    if (!showGcodePreview || !cuttingSimEnabled || !gcodeProgram) {
      setCuttingStats(null);
      requestRender();
      return;
    }

    const renderer = rendererRef.current;
    const maxAniso = renderer ? renderer.capabilities.getMaxAnisotropy() : 4;
    const handles = createCuttingSim3DGroup(
      gcodeProgram,
      cncInput.woodId || "wood_walnut",
      cncInput.toolType,
      cuttingStockStyleRef.current,
      isLightStage,
      isWarmMineral,
      maxAniso
    );
    root.add(handles.group);
    cuttingSimHandlesRef.current = handles;

    const stats = updateCuttingSimProgress(
      handles,
      gcodeProgram,
      gcodeIndexRef.current,
      cuttingShowChipsRef.current,
      gcodePlayingRef.current
    );
    setCuttingStats(stats);
    requestRender();
  }, [
    sceneReadyTick,
    showGcodePreview,
    cuttingSimEnabled,
    gcodeProgram,
    cncInput.woodId,
    cncInput.toolType,
    isLightStage,
    isWarmMineral,
    requestRender,
  ]);

  // 7c. Update Stock Billet Display Style (Solid / X-Ray / Ghost) without geometry rebuild
  useEffect(() => {
    const handles = cuttingSimHandlesRef.current;
    if (!handles) return;
    applyCuttingStockStyle(handles, cuttingStockStyle, isLightStage, isWarmMineral);
    requestRender();
  }, [cuttingStockStyle, isLightStage, isWarmMineral, requestRender]);

  // 7d. Incremental Cutting Simulation Material Removal Sync on Scrub / Playback
  useEffect(() => {
    const handles = cuttingSimHandlesRef.current;
    if (!handles || !gcodeProgram || !cuttingSimEnabled || !showGcodePreview) return;
    const stats = updateCuttingSimProgress(
      handles,
      gcodeProgram,
      gcodeIndex,
      cuttingShowChips,
      gcodePlaying
    );
    setCuttingStats(stats);
    requestRender();
  }, [
    gcodeIndex,
    cuttingShowChips,
    gcodePlaying,
    gcodeProgram,
    cuttingSimEnabled,
    showGcodePreview,
    requestRender,
  ]);

  // 7f. Rebuild Multi-Stock Cockpit Table Bay & Custom Bench Toolset
  useEffect(() => {
    const root = tableBayGroupRef.current;
    if (!root) return;
    while (root.children.length > 0) {
      const child = root.children[0];
      root.remove(child);
      disposeObjectTree(child);
    }
    const benchY = virtualStageRef.current?.benchGroup.position.y ?? Math.min(-16, heroFrameRef.current.minY - 9);
    root.position.y = benchY;
    if (blenderGridRef.current) {
      blenderGridRef.current.group.position.y = benchY + 22;
    }
    const bay = createTableCustomItemsGroup(
      tableSetup,
      0,
      isLightStage,
      isWarmMineral,
      activeToolActionsRef.current
    );
    root.add(bay);
    setActiveStockClampsVisible(root, activeStock?.id ?? null, !showGcodePreview);
    requestRender();
  }, [sceneReadyTick, tableSetup, isLightStage, isWarmMineral, activeStock?.id, showGcodePreview, requestRender]);

  // 7f-b. Zero-rebuild sync of active bench tool highlight rings when switching menus
  useEffect(() => {
    applyTableHoverHighlight(
      tableBayGroupRef.current,
      hoveredEntityKeyRef.current,
      activeToolActions
    );
    requestRender();
  }, [activeToolActions, requestRender]);

  // 7g. Sync Live 3D Cross-Section Slicing Plane Ring with Permanent Section HUD
  useEffect(() => {
    const root = sectionRingGroupRef.current;
    if (!root) return;
    while (root.children.length > 0) {
      const child = root.children[0];
      root.remove(child);
      disposeObjectTree(child);
    }

    const L = Math.max(80, design.parameters.overallLength || 220);
    const xPos = tableSetup.crossSectionT * L - spoonMidX;

    if (tableSetup.showCrossSectionHud || showSpecPlate) {
      const planeW = Math.max(activeStock?.widthMm ?? 0, (design.parameters.bowlWidth || 48) + 26);
      const planeH = Math.max(activeStock?.thicknessMm ?? 0, (design.parameters.surfacePattern?.cncBlockThicknessMm || 32) + 12);
      const accentHex = isLightStage ? (isWarmMineral ? 0x9b5b47 : 0x0284c7) : 0x22d3ee;

      const planeGeo = new THREE.PlaneGeometry(planeW, planeH);
      planeGeo.rotateY(Math.PI * 0.5);
      const planeMat = new THREE.MeshBasicMaterial({
        color: accentHex,
        transparent: true,
        opacity: isLightStage ? 0.08 : 0.11,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const sliceMesh = new THREE.Mesh(planeGeo, planeMat);
      sliceMesh.position.set(xPos, 0, 0);
      root.add(sliceMesh);

      const inkHex = isLightStage ? (isWarmMineral ? 0x332823 : 0x24303f) : 0xe2e8f0;
      const barMat = new THREE.MeshBasicMaterial({
        color: inkHex,
        transparent: true,
        opacity: 0.58,
      });
      const hGeo = new THREE.BoxGeometry(0.45, 0.5, planeW + 2);
      const vGeo = new THREE.BoxGeometry(0.45, planeH + 2, 0.5);
      const topBar = new THREE.Mesh(hGeo, barMat);
      topBar.position.set(xPos, planeH * 0.5, 0);
      const botBar = new THREE.Mesh(hGeo, barMat);
      botBar.position.set(xPos, -planeH * 0.5, 0);
      const leftBar = new THREE.Mesh(vGeo, barMat);
      leftBar.position.set(xPos, 0, -planeW * 0.5);
      const rightBar = new THREE.Mesh(vGeo, barMat);
      rightBar.position.set(xPos, 0, planeW * 0.5);
      root.add(topBar, botBar, leftBar, rightBar);
    }

    requestRender();
  }, [
    sceneReadyTick,
    tableSetup.showCrossSectionHud,
    showSpecPlate,
    tableSetup.crossSectionT,
    design.parameters,
    activeStock,
    spoonMidX,
    isLightStage,
    isWarmMineral,
    requestRender,
  ]);

  // 7h. True Multi-Origin Transform: align Spoon, G-Code, Cutting Sim & Section Ring onto active stock
  useEffect(() => {
    const ox = activeStock?.offsetX ?? 0;
    const oz = activeStock?.offsetZ ?? 0;
    const rotRad = THREE.MathUtils.degToRad(activeStock?.rotationDeg ?? 0);
    for (const grp of [
      contentGroupRef.current,
      gcodeGroupRef.current,
      cuttingSimGroupRef.current,
      sectionRingGroupRef.current,
    ]) {
      if (!grp) continue;
      grp.position.set(ox, 0, oz);
      grp.rotation.y = rotRad;
    }
    requestRender();
  }, [
    sceneReadyTick,
    activeStock?.offsetX,
    activeStock?.offsetZ,
    activeStock?.rotationDeg,
    requestRender,
  ]);

  // 7e. Let remaining flying wood chips settle cleanly when playback pauses
  useEffect(() => {
    if (gcodePlaying) {
      if (cuttingChipRafRef.current !== null) {
        cancelAnimationFrame(cuttingChipRafRef.current);
        cuttingChipRafRef.current = null;
      }
      return;
    }
    const handles = cuttingSimHandlesRef.current;
    if (!handles || !handles.chipsActive) return;

    let lastTs = performance.now();
    const drain = (now: number) => {
      const h = cuttingSimHandlesRef.current;
      if (!h) {
        cuttingChipRafRef.current = null;
        return;
      }
      const dt = Math.min(0.08, Math.max(0.004, (now - lastTs) / 1000));
      lastTs = now;
      const alive = stepCuttingSimChips(h, dt);
      requestRender();
      if (alive) {
        cuttingChipRafRef.current = requestAnimationFrame(drain);
      } else {
        cuttingChipRafRef.current = null;
      }
    };
    cuttingChipRafRef.current = requestAnimationFrame(drain);

    return () => {
      if (cuttingChipRafRef.current !== null) {
        cancelAnimationFrame(cuttingChipRafRef.current);
        cuttingChipRafRef.current = null;
      }
    };
  }, [gcodePlaying, requestRender]);

  // 8. Live 3D-to-2D Architectural Annotation Projection (zero-GC vector reuse)
  const allAnnotations = useMemo(() => {
    const defaults = buildDefaultSpoonAnnotations(
      fabMetrics,
      design.parameters,
      spoonBboxRef.current,
      cncResult
    );
    return [...defaults, ...customAnnotations];
  }, [fabMetrics, design.parameters, cncResult, customAnnotations]);

  useEffect(() => {
    if (!showAnnotations) {
      projectAnnotationsRef.current = null;
      return;
    }
    const doProject = () => {
      const camera = cameraRef.current;
      const mount = mountRef.current;
      if (!camera || !mount) return;
      const w = mount.clientWidth;
      const h = mount.clientHeight;
      if (w <= 0 || h <= 0) return;

      const v = projVecRef.current;
      const next: ProjectedAnnotation[] = allAnnotations.map((ann) => {
        v.set(ann.anchor.x, ann.anchor.y, ann.anchor.z);
        v.project(camera);
        const visible = v.z >= -1 && v.z <= 1;
        const ax = (v.x * 0.5 + 0.5) * w;
        const ay = (-v.y * 0.5 + 0.5) * h;
        const lx = Math.max(88, Math.min(w - 88, ax + ann.offsetPx.x));
        const ly = Math.max(72, Math.min(h - 116, ay + ann.offsetPx.y));
        return { annotation: ann, ax, ay, lx, ly, visible };
      });
      setProjectedAnnotations(next);
    };
    projectAnnotationsRef.current = doProject;
    doProject();
    return () => {
      projectAnnotationsRef.current = null;
    };
  }, [showAnnotations, allAnnotations]);

  // 9. Handle top-bar & helper 01-06 pipeline jumps cleanly
  useEffect(() => {
    if (!pipelineJumpRequest) return;
    if (pipelineJumpRequest.target === "stock") {
      setCncLabTab("clamps");
      setCncLabOpen(true);
    } else if (pipelineJumpRequest.target === "cam") {
      setCncLabTab("cam");
      setCncLabOpen(true);
    } else if (pipelineJumpRequest.target === "sim") {
      setReviewMode("stress");
      setDockTab("stress");
      setDockOpen(true);
    } else if (pipelineJumpRequest.target === "sculpt") {
      setReviewMode((prev) => (prev === "stress" ? "pbr" : prev));
      setDockTab("patterns");
      setDockOpen(true);
    }
  }, [pipelineJumpRequest]);

  const setCameraPreset = useCallback(
    (preset: "iso" | "top" | "side" | "front") => {
      stopIntroAnimation();
      applyHeroCameraPose(preset);
    },
    [stopIntroAnimation, applyHeroCameraPose]
  );

  const handleSelectMoodPreset = useCallback(
    (mood: StudioMoodPreset) => {
      setActiveMoodId(mood.id);
      setBackdropMode(mood.backdropMode);
      const posePreset =
        LAMP_POSE_PRESETS.find((p) => p.id === mood.lampPresetId) ?? LAMP_POSE_PRESETS[0];
      updateTableSetup({
        ...tableSetup,
        lampConfig: {
          ...resolveLampConfig(tableSetup),
          ...posePreset.config,
          lightingRigMode: mood.rigMode,
        },
      });
      setCameraPreset(mood.cameraView);
    },
    [tableSetup, updateTableSetup, setCameraPreset]
  );

  const applyWorkspaceLayout = useCallback(
    (mode: "sculpt" | "shop" | "batch" | "inspect") => {
      setWorkspaceMode(mode);
      if (mode === "sculpt") {
        setShowGcodePreview(false);
        setShowBatchExportModal(false);
        setShowTableBay(false);
        setShowSpecPlate(false);
        setShowLampHud(false);
        setSculptTool("pull");
        setShowPoints(true);
        setDockTab("patterns");
        setDockOpen(true);
      } else if (mode === "shop") {
        setShowPoints(false);
        setSculptTool("orbit");
        setShowBatchExportModal(false);
        setShowSpecPlate(false);
        setShowHoleHud(false);
        setShowLampHud(false);
        setEngravingHudOpen(false);
        setShowGcodePreview(true);
        setDockOpen(false);
      } else if (mode === "batch") {
        setShowPoints(false);
        setSculptTool("orbit");
        setShowGcodePreview(false);
        setShowSpecPlate(false);
        setShowHoleHud(false);
        setShowLampHud(false);
        setEngravingHudOpen(false);
        setDockOpen(false);
        setShowBatchExportModal(true);
      } else {
        // Inspect — calm unobstructed view with lighting/camera moods ready
        setShowPoints(false);
        setSculptTool("orbit");
        setShowGcodePreview(false);
        setShowBatchExportModal(false);
        setShowTableBay(false);
        setShowHoleHud(false);
        setShowLampHud(false);
        setEngravingHudOpen(false);
        setDockTab("moods");
        setDockOpen(true);
      }
    },
    [setEngravingHudOpen]
  );

  // Global clean studio keyboard shortcuts (1-4 views, O/P/N tools, W grain stress, S section HUD, H dock, ? guide)
  useEffect(() => {
    const onStudioKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const action = resolveStudioShortcut({
        key: e.key,
        code: e.code,
        ctrlKey: e.ctrlKey,
        metaKey: e.metaKey,
        altKey: e.altKey,
        target: target
          ? { tagName: target.tagName, isContentEditable: target.isContentEditable }
          : null,
      });
      if (!action) return;
      e.preventDefault();
      e.stopPropagation();

      if (action.type === "camera") {
        setCameraPreset(action.view);
      } else if (action.type === "tool") {
        setSculptTool(action.tool);
        if (action.tool !== "orbit") setShowPoints(true);
      } else if (action.type === "toggle_grain_stress") {
        const nextOn = !(reviewMode === "pbr" && stressConfig.woodStressOverlay);
        if (nextOn) {
          setShowGcodePreview(false);
          setGcodePlaying(false);
          setReviewMode("pbr");
          setSurfaceOpacity((op) => (op < 0.85 ? 1 : op));
          updateStress({ woodStressOverlay: true, showGrainFlow: true });
        } else {
          updateStress({ woodStressOverlay: false });
        }
      } else if (action.type === "toggle_section_hud") {
        updateTableSetup({
          ...tableSetup,
          showCrossSectionHud: !tableSetup.showCrossSectionHud,
        });
      } else if (action.type === "toggle_dock") {
        setDockOpen((v) => !v);
      } else if (action.type === "toggle_guide") {
        setShowToolsMenu(false);
        setShowQuickGuide((v) => !v);
      }
    };
    window.addEventListener("keydown", onStudioKeyDown, true);
    return () => window.removeEventListener("keydown", onStudioKeyDown, true);
  }, [
    reviewMode,
    stressConfig.woodStressOverlay,
    tableSetup,
    setCameraPreset,
    updateStress,
    updateTableSetup,
  ]);

  // Real-time Smart Virtual Woodcraft Context Insights (zero-token, local USDA calculations)
  const woodcraftInsights = useMemo(
    () =>
      computeWoodcraftContextInsights({
        params: design.parameters,
        cncInput,
        cncResult,
        fabMetrics,
        grainAngleDeg: stressConfig.grainAngleDeg || 0,
        workshopEnv,
        remesh: sculpt.remesh,
        cncTabs: design.parameters.cncTabs,
      }),
    [
      design.parameters,
      cncInput,
      cncResult,
      fabMetrics,
      stressConfig.grainAngleDeg,
      workshopEnv,
      sculpt.remesh,
    ]
  );

  // Sync live data into the 3D Smart Table inlaid plaque + emergent hover tag summaries
  useEffect(() => {
    const hole = design.parameters.hangingHole;
    const holeOn = Boolean(hole?.enabled ?? design.parameters.hasHangingHole);
    const holeShape = hole?.shape ? hole.shape.replace("_", " ") : "round";
    const holeDia = hole?.diameterMm ?? design.parameters.hangingHoleDiameter ?? 7;
    const holeEdge = hole?.edgeProfile ?? "fillet";
    const holePocket = hole?.pocketStyle ? hole.pocketStyle.replace("_", " ") : "spiral";

    const hc = design.parameters.handleCustomization;
    const engraveTxt = hc?.enabled && hc.text ? hc.text.trim() : "";

    const patOn = patternCfg.enabled && patternCfg.mode !== "none";
    const patSummary = patOn
      ? `${patternCfg.mode.replace("_", " ")} · ${(patternCfg.depthMm ?? 1.2).toFixed(1)}mm`
      : "None";

    const clampRaw = activeStock?.clampStyle ?? "corner_l";
    const clampLabel =
      clampRaw === "corner_l"
        ? "Corner L"
        : clampRaw === "low_profile"
        ? "Low Toe"
        : clampRaw === "vacuum"
        ? "Vacuum"
        : "No Clamps";

    const toolLabel = (cncInput.toolType || "end_mill").replace("_", " ").toUpperCase();
    const toolSpec = `Ø${(cncInput.toolDiameterMm || 3.175).toFixed(2)}mm ${cncInput.flutes || 2}F`;
    const rpmFeed = `${cncInput.rpm || 16000} RPM · ${cncInput.feedMmMin || 1200} mm/min`;

    smartHoverSummaryRef.current = {
      spoonLabel: `${design.name || "Spoon"} · ${woodFeedSafety.woodName}`,
      spoonHint: `${Math.round(fabMetrics.overallLengthMm)}×${Math.round(fabMetrics.bowlWidthMm)}×${fabMetrics.handleThicknessMm.toFixed(1)}mm · ${Math.round(fabMetrics.massGrams)}g`,
      edgeHint: `Perimeter rim & profile · ${fabMetrics.handleThicknessMm.toFixed(1)}mm thick`,
      holeLabel: holeOn ? `Hole · Ø${holeDia}mm ${holeShape}` : "Hanging Hole (Off)",
      holeHint: holeOn ? `${holeEdge} edge · ${holePocket} pocket` : "Click to configure hanging perforation",
      patternLabel: patOn ? `Pattern · ${patternCfg.mode.replace("_", " ")}` : "Surface Pattern",
      patternHint: patOn ? `${(patternCfg.depthMm ?? 1.2).toFixed(1)}mm relief depth` : "Click to add carved surface pattern",
      engravingLabel: engraveTxt ? `Engraved: "${engraveTxt}"` : "Handle Engraving",
      engravingHint: hc?.enabled ? `${(hc.depthMm ?? 0.9).toFixed(1)}mm depth on handle plane` : "Click to engrave custom text",
      toolDataLine: `${toolSpec} · ${rpmFeed}`,
      halfL: Math.max(40, (fabMetrics.overallLengthMm || 220) * 0.5),
      halfW: Math.max(12, (fabMetrics.bowlWidthMm || 46) * 0.5),
      clampHitCount: woodFeedSafety.clampHitCount,
    };

    openSmartTagMenuRef.current = (tagType, stockId, toolKind) => {
      if (tagType === "hole") {
        setShowLampHud(false);
        setShowHoleHud(true);
      } else if (tagType === "engraving") {
        setShowHoleHud(false);
        setShowLampHud(false);
        setEngravingHudOpen(true);
      } else if (tagType === "pattern") {
        setDockTab("patterns");
        setDockOpen(true);
      } else if (tagType === "edge") {
        setDockTab("remesh");
        setDockOpen(true);
      } else if (tagType === "spoon") {
        setDockTab("render");
        setDockOpen(true);
      } else if (tagType === "clamp") {
        setShowTableBay(true);
      } else if (tagType === "stock") {
        if (stockId) handleSelectActiveStockRef.current(stockId);
        setShowTableBay(true);
      } else if (tagType === "smart_plaque") {
        setShowSpecPlate((v) => !v);
      } else if (tagType === "tool" && toolKind) {
        triggerVirtualToolRef.current(toolKind);
      }
    };

    const data: SmartTableDisplayData = {
      spoonName: design.name || "Spoon",
      lengthMm: fabMetrics.overallLengthMm || design.parameters.overallLength || 220,
      widthMm: fabMetrics.bowlWidthMm || design.parameters.bowlWidth || 46,
      thicknessMm: fabMetrics.handleThicknessMm || 8,
      bowlDepthMm: fabMetrics.bowlDepthMm || 9,
      volumeCm3: fabMetrics.volumeCm3 || 0,
      weightG: fabMetrics.massGrams || 0,
      woodName: woodFeedSafety.woodName,
      jankaLbf: woodFeedSafety.jankaLbf,
      grainAngleDeg: stressConfig.grainAngleDeg || 0,
      emcPct: woodcraftInsights.emcPct,
      holeEnabled: holeOn,
      holeSummary: `Ø${holeDia}mm ${holeShape}`,
      holeDetail: `${holeEdge} edge · ${holePocket} pocket`,
      patternSummary: patSummary,
      engravingText: engraveTxt,
      toolLabel,
      toolSpec,
      rpmFeed,
      chipLoadMm: woodFeedSafety.chipLoadMm,
      chipLoadBadge: woodFeedSafety.badgeLabel,
      clampLabel,
      clampHitCount: woodFeedSafety.clampHitCount,
    };

    if (smartTableRef.current) {
      updateSmartTableDisplay(smartTableRef.current, data, resolvedStageTheme);
      requestRender();
    }
  }, [
    sceneReadyTick,
    design.name,
    design.parameters,
    fabMetrics,
    patternCfg,
    activeStock?.clampStyle,
    cncInput,
    woodFeedSafety,
    stressConfig.grainAngleDeg,
    woodcraftInsights.emcPct,
    resolvedStageTheme,
    setEngravingHudOpen,
    requestRender,
  ]);

  const handleContextAction = useCallback(
    (key: NonNullable<SmartContextAlert["actionKey"]>) => {
      if (key === "align_grain") {
        updateStress({ grainAngleDeg: 0, showGrainFlow: true });
      } else if (key === "auto_tune_cnc") {
        updateCnc({
          feedMmMin: cncResult.recommendedFeedMmMin,
          rpm: cncResult.recommendedRpm,
          stepoverPct: cncResult.recommendedStepoverPct,
        });
      } else if (key === "enable_tabs") {
        updateParametersBatch({
          cncTabs: {
            enabled: true,
            count: 4,
            widthMm: 6.5,
            heightMm: 2.8,
            style: "ramped_3d",
            offsetShiftPct: 0,
          },
        });
      } else if (key === "add_fillet") {
        const curR = sculpt.remesh ?? {
          mode: "uniform" as RemeshMode,
          segmentsX: 96,
          segmentsRadial: 44,
          smoothPasses: 0,
        };
        updateSculptState({
          remesh: { ...curR, edgeProfile: "fillet", edgeBevelMm: 1.4, showEdgeSeam: true },
        });
      } else if (key === "reset_climate") {
        setWorkshopEnv(DEFAULT_WORKSHOP_ENV);
      }
    },
    [cncResult, sculpt.remesh, updateCnc, updateParametersBatch, updateSculptState, updateStress]
  );

  // Minimal serene HUD tokens (borderless resting controls, clean white matte surface, NO backdrop-filter over WebGL)
  const hudPanel = isLightStage
    ? "bg-white/86 border border-slate-900/8 text-slate-900 shadow-[0_6px_24px_rgba(15,23,42,0.06)]"
    : "bg-white/[0.08] border border-white/14 text-white shadow-[0_12px_32px_rgba(0,0,0,0.38)]";
  const hudMuted = isLightStage ? "text-slate-500" : "text-slate-300/80";
  const hudDivider = isLightStage ? "border-slate-900/8" : "border-white/10";
  const hudBtnInactive = isLightStage
    ? "text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.05] border-transparent"
    : "text-slate-200/85 hover:text-white hover:bg-white/[0.08] border-transparent";
  const hudBtnActive = isLightStage
    ? "bg-slate-900 text-white border-transparent"
    : "bg-white/95 text-slate-950 border-transparent";
  const hudChipOff = isLightStage
    ? "bg-white/75 border-transparent text-slate-700 hover:text-slate-950 hover:bg-white shadow-[0_1px_4px_rgba(15,23,42,0.05)]"
    : "bg-white/[0.07] border-transparent text-slate-200/85 hover:text-white hover:bg-white/[0.14]";
  const hudChipOn = isLightStage
    ? "bg-slate-900/92 border-transparent text-white"
    : "bg-white/92 border-transparent text-slate-950";
  const hudInputBg = isLightStage
    ? "bg-white/85 border-slate-900/10 text-slate-900"
    : "bg-white/[0.08] border-white/14 text-white";
  const hudAccentRange = isLightStage ? "accent-slate-900" : "accent-white";

  const visualStyle: PatternVisualStyle = patternCfg.visualStyle || "luminous_tubes";

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none font-mono transition-colors duration-300"
      style={{ backgroundColor: stageBgHex }}
    >
      {/* Isolated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {webglError && (
        <div
          className={`absolute inset-0 z-30 flex items-center justify-center p-6 text-center ${
            isLightStage ? "bg-[#F3F6FA]/95" : "bg-[#070D16]/95"
          }`}
        >
          <div className={`max-w-sm rounded-xl p-4 space-y-2 ${hudPanel}`}>
            <div className="text-xs font-bold uppercase tracking-widest text-rose-500">
              3D Renderer Unavailable
            </div>
            <p className={`text-[11px] font-sans ${hudMuted}`}>
              {webglError}. Switch to <strong>02 Vector</strong> mode to keep editing your spoon
              outline and patterns.
            </p>
          </div>
        </div>
      )}

      {/* Top-Left Brand Mark & Compact Smart Woodcraft Context Chip */}
      <div className="absolute top-3 left-3 z-20 flex items-center gap-2">
        <div className="pointer-events-none opacity-90 hidden sm:block">
          <GoldenRatioLogo
            variant="compact"
            tone={isWarmMineral ? "mineral" : isLightStage ? "light" : "dark"}
          />
        </div>
        <button
          id="btn-toggle-woodcraft-context"
          onClick={() => {
            setShowContextHud((prev) => {
              const next = !prev;
              if (next) {
                setShowCncPanel(false);
                setShowLocalAdvisor(false);
                setShowExportModal(false);
                setShowWhatsNewModal(false);
                updateStress({ showAnalyticsPanel: false });
              }
              return next;
            });
          }}
          className={`px-2.5 py-1 rounded-lg border text-[9.5px] font-bold uppercase tracking-[0.06em] whitespace-nowrap shrink-0 tabular-nums transition-colors ${
            showContextHud ? hudChipOn : hudChipOff
          }`}
          title="Open Smart Virtual Woodcraft Context Insights (Climate, Balance, Timber)"
        >
          <span>{woodcraftInsights.wood.shortName}</span>
          <span className="opacity-45 mx-1">·</span>
          <span>{woodcraftInsights.emcPct}% EMC</span>
          <span className="opacity-45 mx-1 hidden md:inline">·</span>
          <span className="hidden md:inline">{woodcraftInsights.overallCraftScore}/100</span>
        </button>
      </div>

      {/* Top-Center Minimal Camera & Sculpt Tool Bar */}
      <div className="absolute top-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 max-w-[calc(100vw-2rem)]">
        <div className={`flex items-center rounded-lg p-0.5 ${hudPanel}`}>
          {(
            [
              { id: "orbit", label: "Orbit", icon: Eye },
              { id: "pull", label: "Pull/Push", icon: Move },
              { id: "pinch", label: "Pinch", icon: Minimize2 },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = sculptTool === t.id;
            return (
              <button
                key={t.id}
                onClick={() => {
                  setSculptTool(t.id);
                  if (t.id !== "orbit") setShowPoints(true);
                }}
                className={`px-2 py-1 rounded text-[10.5px] font-bold flex items-center gap-1 border transition-colors whitespace-nowrap ${
                  active ? hudBtnActive : hudBtnInactive
                }`}
              >
                <Icon className="w-3 h-3" />
                <span className="hidden sm:inline">{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className={`hidden md:flex items-center rounded-lg p-0.5 text-[10px] ${hudPanel}`}>
          {(["iso", "top", "side", "front"] as const).map((v) => (
            <button
              key={v}
              onClick={() => setCameraPreset(v)}
              className={`px-2 py-1 uppercase font-bold rounded transition-colors ${hudBtnInactive}`}
            >
              {v}
            </button>
          ))}
          <button
            onClick={playIntroAnimation}
            className={`px-2 py-1 uppercase font-bold border-l ml-0.5 transition-colors ${hudDivider} ${
              isLightStage
                ? "text-sky-700 hover:text-slate-950"
                : "text-sky-200 hover:text-white"
            }`}
            title="Replay opening animation & center spoon"
          >
            Focus
          </button>
        </div>
      </div>

      {/* Top-Right Streamlined Cockpit Strip (Focus Presets + Bay + Safety + Mach3 + Tools) */}
      <div className="absolute top-3 right-3 z-20 flex items-center gap-1">
        <div className={`hidden lg:flex items-center rounded-lg p-0.5 text-[9.5px] font-mono ${hudPanel}`}>
          {(
            [
              { id: "design", label: "Design" },
              { id: "inspect", label: "Inspect" },
              { id: "sim", label: "Sim" },
            ] as Array<{ id: CockpitFocusPreset; label: string }>
          ).map((fp) => {
            const isActive = (tableSetup.cockpitPreset ?? "inspect") === fp.id;
            return (
              <button
                key={fp.id}
                onClick={() => applyCockpitFocusPreset(fp.id)}
                className={`px-2 py-1 uppercase font-bold rounded transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? hudChipOn : hudBtnInactive
                }`}
                title={`Switch cockpit workspace to ${fp.label} focus layout`}
              >
                {fp.label}
              </button>
            );
          })}
        </div>
        <button
          onClick={() => {
            const next = !showTableBay;
            closeOtherTopPanels();
            setShowTableBay(next);
          }}
          className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
            showTableBay ? hudChipOn : hudChipOff
          }`}
          title="Manage single-stock lab billet, clamps, CNC bits & bench tools"
        >
          Lab · G54
        </button>

        <button
          onClick={() => setEngravingHudOpen(!isEngravingHudOpen)}
          className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
            isEngravingHudOpen ? hudChipOn : hudChipOff
          }`}
          title="Open Text & Vector Carving Inserter with Best Flat Plane Zone Solver"
        >
          Carve
        </button>

        <button
          onClick={() => setBatchModalOpen(true)}
          className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
            hudChipOff
          }`}
          title="Open Spreadsheet Batch Queue & Schematic Production Array Audit"
        >
          {batchQueue.length > 0 ? `Batch (${batchQueue.length})` : "Batch"}
        </button>

        <button
          onClick={() => {
            const nextLocked = !tableSetup.lockStocksAndClamps;
            updateTableSetup(
              {
                ...tableSetup,
                lockStocksAndClamps: nextLocked,
              },
              {
                action: nextLocked ? "Lock Stock & Clamps" : "Unlock Stock & Clamps",
                description: nextLocked
                  ? "Position locked against accidental moves"
                  : "Stock & clamps unlocked for positioning",
                category: "snapshot",
              }
            );
          }}
          className={`flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[10px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
            tableSetup.lockStocksAndClamps ? hudChipOn : hudChipOff
          }`}
          title={
            tableSetup.lockStocksAndClamps
              ? "Unlock stock and clamps so they can be repositioned"
              : "Lock stock and clamps to prevent accidental moves"
          }
        >
          {tableSetup.lockStocksAndClamps ? (
            <Lock className="w-3 h-3" />
          ) : (
            <Unlock className="w-3 h-3 opacity-70" />
          )}
          <span className="hidden xl:inline">
            {tableSetup.lockStocksAndClamps ? "Locked" : "Lock"}
          </span>
        </button>

        <div className="relative">
          <button
            onClick={() => setShowToolsMenu((v) => !v)}
            className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
              showToolsMenu || showSpecPlate || showSafetyPanel || (showGcodePreview && gcodeLayerTraceEnabled)
                ? hudChipOn
                : hudChipOff
            }`}
            title="Show studio views, safety checks, Mach3 sim & overlays"
          >
            Tools
          </button>
          {showToolsMenu && (
            <div
              className={`absolute right-0 mt-1.5 w-[204px] rounded-xl p-1.5 grid grid-cols-2 gap-1 font-mono z-40 ${hudPanel}`}
            >
              {[
                {
                  label: "Hole",
                  active: showHoleHud,
                  tone: "",
                  toggle: () => {
                    const next = !showHoleHud;
                    closeOtherTopPanels();
                    setShowHoleHud(next);
                  },
                },
                {
                  label: "Lamp",
                  active: showLampHud,
                  tone: "",
                  toggle: () => {
                    const next = !showLampHud;
                    closeOtherTopPanels();
                    setShowLampHud(next);
                  },
                },
                {
                  label: "Pegboard",
                  active: tableSetup.toolLayoutMode === "pegboard",
                  tone: "",
                  toggle: () => {
                    const nextMode =
                      tableSetup.toolLayoutMode === "pegboard" ? "bench" : "pegboard";
                    updateTableSetup(
                      { ...tableSetup, toolLayoutMode: nextMode },
                      {
                        action:
                          nextMode === "pegboard"
                            ? "Switch to Pegboard Array"
                            : "Switch to Bench Layout",
                        description:
                          nextMode === "pegboard"
                            ? "All tools racked on perforated pegboard table"
                            : "Tools arranged freely around stock",
                        category: "snapshot",
                      }
                    );
                  },
                },
                {
                  label: "Spec Sheet",
                  active: showSpecPlate,
                  tone: "",
                  toggle: () => setShowSpecPlate((v) => !v),
                },
                {
                  label:
                    safetySummary.overall === "hold"
                      ? "Safety (!)"
                      : !safetySummary.readyToCut
                        ? "Safety *"
                        : "Safety",
                  active: showSafetyPanel,
                  tone:
                    !showSafetyPanel && safetySummary.overall === "hold"
                      ? isLightStage
                        ? "text-red-700 bg-red-50/90 hover:bg-red-100"
                        : "text-red-200 bg-red-500/20"
                      : !showSafetyPanel && !safetySummary.readyToCut
                        ? isLightStage
                          ? "text-amber-800 bg-amber-50/90 hover:bg-amber-100"
                          : "text-amber-200 bg-amber-500/20"
                        : "",
                  toggle: () => {
                    const next = !showSafetyPanel;
                    closeOtherTopPanels();
                    setShowSafetyPanel(next);
                  },
                },
                {
                  label: "Mach3 Sim",
                  active: showGcodePreview && gcodeLayerTraceEnabled,
                  tone: "",
                  toggle: () => {
                    if (showGcodePreview && gcodeLayerTraceEnabled) {
                      setGcodePlaying(false);
                      setShowGcodePreview(false);
                      setGcodeLayerTraceEnabled(false);
                      traceSingleLayerEndRef.current = null;
                    } else {
                      triggerVirtualToolAction("dowel_jig");
                    }
                  },
                },
                {
                  label: "Telemetry",
                  active: tableSetup.showTelemetryHud,
                  tone: "",
                  toggle: () =>
                    updateTableSetup({
                      ...tableSetup,
                      showTelemetryHud: !tableSetup.showTelemetryHud,
                    }),
                },
                {
                  label: "Section",
                  active: tableSetup.showCrossSectionHud,
                  tone: "",
                  toggle: () =>
                    updateTableSetup({
                      ...tableSetup,
                      showCrossSectionHud: !tableSetup.showCrossSectionHud,
                    }),
                },
                {
                  label: "Notes",
                  active: showAnnotations,
                  tone: "",
                  toggle: () => setShowAnnotations((v) => !v),
                },
                {
                  label: "CNC",
                  active: showCncPanel || cncInput.showProgressivePath,
                  tone: "",
                  toggle: () => {
                    const next = !showCncPanel;
                    closeOtherTopPanels();
                    setShowCncPanel(next);
                  },
                },
                {
                  label: "Vectors",
                  active: showPatterns,
                  tone: "",
                  toggle: () => setShowPatterns((v) => !v),
                },
                {
                  label: "Back",
                  active: Boolean(patternCfg.showSequenceB || isXrayMode),
                  tone: "",
                  toggle: () => updateSurfacePattern({ showSequenceB: !patternCfg.showSequenceB }),
                },
                {
                  label: "Planes",
                  active: showPlanes,
                  tone: "",
                  toggle: () => setShowPlanes((v) => !v),
                },
                {
                  label: "Nodes",
                  active: showPoints,
                  tone: "",
                  toggle: () => setShowPoints((v) => !v),
                },
                {
                  label: "Cutter",
                  active: showCutter,
                  tone: "",
                  toggle: () => setShowCutter((v) => !v),
                },
                {
                  label: "Advisor",
                  active: showLocalAdvisor,
                  tone: "",
                  toggle: () => {
                    const next = !showLocalAdvisor;
                    closeOtherTopPanels();
                    setShowLocalAdvisor(next);
                  },
                },
                {
                  label: "Guide",
                  active: showQuickGuide,
                  tone: "",
                  toggle: () => {
                    const next = !showQuickGuide;
                    closeOtherTopPanels();
                    setShowQuickGuide(next);
                  },
                },
                {
                  label: "What's New",
                  active: showWhatsNewModal,
                  tone: "",
                  toggle: () => {
                    const next = !showWhatsNewModal;
                    closeOtherTopPanels();
                    setShowWhatsNewModal(next);
                  },
                },
              ].map((item) => (
                <button
                  key={item.label}
                  onClick={() => {
                    item.toggle();
                    setShowToolsMenu(false);
                  }}
                  className={`px-1.5 py-1 rounded border text-[9px] font-bold uppercase transition-colors whitespace-nowrap ${
                    item.active ? hudChipOn : item.tone || hudChipOff
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={() => {
            const next = !showExportModal;
            closeOtherTopPanels();
            setShowExportModal(next);
          }}
          className={`px-2 py-1.5 rounded-lg border text-[10px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
            showExportModal ? hudChipOn : hudChipOff
          }`}
        >
          Export
        </button>
      </div>

      {/* Floating Ghost Comparison Chip (visible when comparing an Action Tree branch in 3D) */}
      {compareHistoryNodeId && (() => {
        const cmpNode = historyEntries.find((e) => e.id === compareHistoryNodeId);
        if (!cmpNode) return null;
        return (
          <div
            className={`absolute top-14 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1 rounded-full font-mono text-[10px] ${hudPanel}`}
          >
            <span className="font-bold truncate max-w-[180px]">
              Ghost: {cmpNode.action}
            </span>
            <button
              onClick={() => setCompareMode("overlay")}
              className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase transition-colors ${
                compareMode === "overlay" ? hudChipOn : hudChipOff
              }`}
            >
              Overlay
            </button>
            <button
              onClick={() => setCompareMode("side_by_side")}
              className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase transition-colors ${
                compareMode === "side_by_side" ? hudChipOn : hudChipOff
              }`}
            >
              Side
            </button>
            <button
              onClick={() => setCompareHistoryNodeId(null)}
              className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase transition-colors ${hudChipOff}`}
            >
              Clear
            </button>
          </div>
        );
      })()}

      {/* Unified Collapsible Bottom Control Dock (Workspace Layouts, Tools, Live Shop Safety & Moods) */}
      <div
        className={`absolute bottom-3 left-1/2 -translate-x-1/2 z-20 w-[min(97vw,1080px)] rounded-xl overflow-hidden transition-colors duration-200 ${hudPanel}`}
      >
        <div
          className={`flex items-center justify-between gap-2 px-2.5 py-1.5 ${
            dockOpen ? `border-b ${hudDivider}` : ""
          } ${isLightStage ? "bg-white/60" : "bg-[#090f1a]/92"}`}
        >
          {/* Left: One-Click Workspace Layouts */}
          <div className="flex items-center gap-1 overflow-x-auto">
            <div className={`flex items-center gap-0.5 pr-2 mr-1 border-r ${hudDivider}`}>
              {(
                [
                  { id: "inspect", label: "Inspect" },
                  { id: "sculpt", label: "Sculpt" },
                  { id: "shop", label: "Shop" },
                  { id: "batch", label: "Batch" },
                ] as const
              ).map((wm) => {
                const active = workspaceMode === wm.id;
                return (
                  <button
                    key={wm.id}
                    onClick={() => applyWorkspaceLayout(wm.id)}
                    className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-[0.06em] border transition-colors whitespace-nowrap shrink-0 ${
                      active ? hudChipOn : hudChipOff
                    }`}
                  >
                    {wm.label}
                  </button>
                );
              })}
            </div>

            {(
              [
                { id: "moods", label: "Moods", icon: Eye },
                { id: "patterns", label: "Patterns", icon: Layers },
                { id: "remesh", label: "Mesh", icon: Grid3x3 },
                { id: "stress", label: "Stress", icon: Activity },
                { id: "render", label: "Finish", icon: SlidersHorizontal },
                { id: "planes", label: "Planes", icon: Scissors },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const isSel = dockTab === tab.id && dockOpen;
              return (
                <button
                  key={tab.id}
                  onClick={() => {
                    setDockTab(tab.id);
                    setDockOpen(true);
                    if (tab.id === "stress" && reviewMode !== "stress") {
                      setReviewMode("stress");
                      updateStress({ showAnalyticsPanel: true });
                    }
                  }}
                  className={`px-2 py-1 rounded text-[10.5px] font-bold flex items-center gap-1 border transition-colors whitespace-nowrap shrink-0 ${
                    isSel ? hudBtnActive : hudBtnInactive
                  }`}
                >
                  <Icon className="w-3 h-3" />
                  <span className="hidden md:inline">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Right: Live Wood Chip Load & Clamp Status + Opacity + View + Collapse */}
          <div className={`flex items-center gap-2 text-[10px] shrink-0 ${hudMuted}`}>
            <button
              onClick={() => applyWorkspaceLayout("shop")}
              className={`hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded text-[9px] font-bold uppercase tabular-nums whitespace-nowrap shrink-0 border transition-colors ${
                woodFeedSafety.clampStatus === "collision" ||
                woodFeedSafety.status === "overload" ||
                woodFeedSafety.status === "burn_risk"
                  ? "bg-red-950/75 border-red-400/50 text-red-200"
                  : woodFeedSafety.status === "chatter"
                  ? "bg-amber-950/70 border-amber-400/50 text-amber-200"
                  : isLightStage
                  ? "bg-emerald-50 border-emerald-600/30 text-emerald-900"
                  : "bg-emerald-950/55 border-emerald-400/30 text-emerald-200"
              }`}
              title={`${woodFeedSafety.advice} (Click to open CNC Shop view)`}
            >
              <span>CL {woodFeedSafety.chipLoadMm.toFixed(3)}</span>
              {woodFeedSafety.clampHitCount > 0 ? (
                <span>· CLAMP ×{woodFeedSafety.clampHitCount}</span>
              ) : (
                <span>· {woodFeedSafety.badgeLabel}</span>
              )}
            </button>

            <label
              className="hidden lg:flex items-center gap-1.5"
              title="Adjust acrylic & ghost transparency"
            >
              <span className="uppercase tracking-wider text-[9px] font-bold">Opacity</span>
              <input
                type="range"
                min="0.08"
                max="1"
                step="0.02"
                value={surfaceOpacity}
                onChange={(e) => setSurfaceOpacity(parseFloat(e.target.value))}
                className={`w-14 h-1 cursor-pointer ${
                  isWarmMineral
                    ? "accent-[#8a5f52]"
                    : isLightStage
                    ? "accent-slate-900"
                    : "accent-amber-400"
                }`}
              />
              <span className="tabular-nums font-bold w-7 text-right">
                {Math.round(surfaceOpacity * 100)}%
              </span>
            </label>
            <button
              onClick={() => setShowViewportQuality((v) => !v)}
              className={`hidden sm:inline-block px-2 py-0.5 rounded text-[9.5px] font-bold tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                showViewportQuality ? hudChipOn : hudChipOff
              }`}
              title="Blender-inspired viewport resolution (DPR), AgX color management, shadow map & lens focal length"
            >
              {formatShortViewTransform(viewportQuality.viewTransform)} · {viewportQuality.focalLengthMm}mm
            </button>
            <button
              onClick={() => setDockOpen((v) => !v)}
              className={`p-1 rounded transition-colors ${hudBtnInactive}`}
              title={dockOpen ? "Collapse Dock (H)" : "Expand Dock (H)"}
            >
              {dockOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {dockOpen && (
          <div className="p-3 text-xs space-y-2.5">
            {/* TAB 0: SIDE-BY-SIDE LIGHTING & CAMERA MOODS */}
            {dockTab === "moods" && (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2 text-[9px] font-mono uppercase">
                  <span className={`font-bold ${hudMuted}`}>
                    Side-by-Side Lighting &amp; Camera Moods · Drag the 3D lamp directly to adjust angle
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setShowLampHud((v) => !v)}
                      className={`px-2 py-0.5 rounded text-[8.5px] font-bold ${
                        showLampHud ? hudChipOn : hudChipOff
                      }`}
                    >
                      Lamp Optics
                    </button>
                    <button
                      onClick={() => setShowHoleHud((v) => !v)}
                      className={`px-2 py-0.5 rounded text-[8.5px] font-bold ${
                        showHoleHud ? hudChipOn : hudChipOff
                      }`}
                    >
                      Hole
                    </button>
                    <button
                      onClick={() => setShowTableBay((v) => !v)}
                      className={`px-2 py-0.5 rounded text-[8.5px] font-bold ${
                        showTableBay ? hudChipOn : hudChipOff
                      }`}
                    >
                      Table
                    </button>
                    <button
                      onClick={() => setShowToolboxStrip((v) => !v)}
                      className={`px-2 py-0.5 rounded text-[8.5px] font-bold ${
                        showToolboxStrip ? hudChipOn : hudChipOff
                      }`}
                    >
                      Toolbox Data
                    </button>
                  </div>
                </div>
                <MoodPresetsStrip
                  activeMoodId={activeMoodId}
                  isLightStage={isLightStage}
                  isWarmMineral={isWarmMineral}
                  onSelectMood={handleSelectMoodPreset}
                />
              </div>
            )}

            {/* TAB 1: ENHANCED SURFACE PATTERNS & 3D CNC VECTOR TOOLS */}
            {dockTab === "patterns" && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {/* Pattern Algorithm Mode */}
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: "parallel", label: "Parallel Lines" },
                        { id: "contour_iso", label: "Contour Iso" },
                        { id: "hybrid", label: "Hybrid Lines" },
                        { id: "none", label: "Off" },
                      ] as Array<{ id: SurfacePatternMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => updateSurfacePattern({ mode: m.id, enabled: m.id !== "none" })}
                        className={`px-2 py-1 rounded text-[10px] font-bold uppercase border transition-colors whitespace-nowrap ${
                          patternCfg.mode === m.id ? hudChipOn : hudChipOff
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* Seed & Vector Exports */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div
                      className={`flex items-center gap-1 border rounded px-2 py-0.5 text-[10px] ${hudInputBg}`}
                    >
                      <span className={hudMuted}>SEED</span>
                      <input
                        type="number"
                        value={patternCfg.seed}
                        onChange={(e) =>
                          updateSurfacePattern({
                            seed: Math.max(1, parseInt(e.target.value, 10) || 1),
                          })
                        }
                        className="w-14 bg-transparent font-bold text-center focus:outline-none tabular-nums"
                      />
                      <button
                        onClick={randomizePatternSeed}
                        className="opacity-80 hover:opacity-100"
                        title="Randomize seed"
                      >
                        <Dices className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <button
                      onClick={() => downloadCncDoubleSequenceSvg(design)}
                      className={`px-2 py-1 rounded border text-[10px] font-bold whitespace-nowrap ${hudChipOff}`}
                    >
                      SVG 2-Seq
                    </button>
                    <button
                      onClick={() => downloadCncDoubleSequenceDxf(design)}
                      className={`px-2 py-1 rounded border text-[10px] font-bold whitespace-nowrap ${hudChipOff}`}
                    >
                      DXF 2-Seq
                    </button>
                    <button
                      onClick={() => setPdfModalOpen(true)}
                      className={`px-2.5 py-1 rounded border text-[10px] font-bold flex items-center gap-1 whitespace-nowrap ${hudBtnActive}`}
                    >
                      <FileDown className="w-3 h-3" /> PDF
                    </button>
                  </div>
                </div>

                {/* Row 2: Zone + 3D Visualization Style + Unboxed Metrics */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 pt-2 border-t ${hudDivider}`}
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1">
                      <span className={`text-[9.5px] uppercase tracking-wider mr-0.5 ${hudMuted}`}>
                        Zone
                      </span>
                      {(["bowl", "handle", "full"] as SurfacePatternZone[]).map((z) => (
                        <button
                          key={z}
                          onClick={() => updateSurfacePattern({ zone: z })}
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase transition-colors ${
                            patternCfg.zone === z ? hudChipOn : hudChipOff
                          }`}
                        >
                          {z}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-1">
                      <span className={`text-[9.5px] uppercase tracking-wider mr-0.5 ${hudMuted}`}>
                        Render
                      </span>
                      {(
                        [
                          { id: "luminous_tubes", label: "Ridges" },
                          { id: "engraved_ribbon", label: "Groove" },
                          { id: "laser_wire", label: "Laser" },
                          { id: "toolpath_dots", label: "Nodes" },
                        ] as Array<{ id: PatternVisualStyle; label: string }>
                      ).map((vs) => (
                        <button
                          key={vs.id}
                          onClick={() => updateSurfacePattern({ visualStyle: vs.id })}
                          className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase transition-colors ${
                            visualStyle === vs.id ? hudChipOn : hudChipOff
                          }`}
                        >
                          {vs.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {patternResult && (
                    <div className={`text-[10px] tabular-nums flex items-center gap-2 ${hudMuted}`}>
                      <span>{patternResult.polylines2D.length} paths</span>
                      <span aria-hidden="true">·</span>
                      <span>{patternResult.stats.totalPathLengthMm} mm</span>
                      {patternResult.stats.isoCount > 0 && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{patternResult.stats.isoCount} iso rings</span>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Row 3: Fine Parametric Sliders */}
                <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-x-3 gap-y-2 pt-1">
                  <label className="space-y-0.5">
                    <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                      <span>SPACE</span>
                      <span className="tabular-nums font-bold">{patternCfg.parallelSpacingMm}mm</span>
                    </div>
                    <input
                      type="range"
                      min="1.6"
                      max="8"
                      step="0.2"
                      value={patternCfg.parallelSpacingMm}
                      onChange={(e) =>
                        updateSurfacePattern({ parallelSpacingMm: parseFloat(e.target.value) })
                      }
                      className={`w-full ${hudAccentRange}`}
                    />
                  </label>
                  <label className="space-y-0.5">
                    <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                      <span>ANGLE</span>
                      <span className="tabular-nums font-bold">{patternCfg.parallelAngleDeg}°</span>
                    </div>
                    <input
                      type="range"
                      min="-75"
                      max="75"
                      step="1"
                      value={patternCfg.parallelAngleDeg}
                      onChange={(e) =>
                        updateSurfacePattern({ parallelAngleDeg: parseInt(e.target.value, 10) })
                      }
                      className={`w-full ${hudAccentRange}`}
                    />
                  </label>
                  <label className="space-y-0.5">
                    <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                      <span>WAVE</span>
                      <span className="tabular-nums font-bold">{patternCfg.parallelWaveAmpMm}mm</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="5"
                      step="0.2"
                      value={patternCfg.parallelWaveAmpMm}
                      onChange={(e) =>
                        updateSurfacePattern({ parallelWaveAmpMm: parseFloat(e.target.value) })
                      }
                      className={`w-full ${hudAccentRange}`}
                    />
                  </label>
                  <label className="space-y-0.5">
                    <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                      <span>ISO RINGS</span>
                      <span className="tabular-nums font-bold">
                        {patternCfg.isoRingCount ?? 7}r
                      </span>
                    </div>
                    <input
                      type="range"
                      min="2"
                      max="16"
                      step="1"
                      value={patternCfg.isoRingCount ?? 7}
                      onChange={(e) =>
                        updateSurfacePattern({ isoRingCount: parseInt(e.target.value, 10) })
                      }
                      className={`w-full ${hudAccentRange}`}
                    />
                  </label>
                  <label className="space-y-0.5">
                    <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                      <span>RIM INSET</span>
                      <span className="tabular-nums font-bold">
                        {(patternCfg.edgeInsetMm ?? 2.2).toFixed(1)}mm
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="6"
                      step="0.2"
                      value={patternCfg.edgeInsetMm ?? 2.2}
                      onChange={(e) =>
                        updateSurfacePattern({ edgeInsetMm: parseFloat(e.target.value) })
                      }
                      className={`w-full ${hudAccentRange}`}
                    />
                  </label>
                  <label className="space-y-0.5">
                    <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                      <span>WIDTH</span>
                      <span className="tabular-nums font-bold">
                        {(patternCfg.lineWidthMm ?? 0.72).toFixed(2)}mm
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.3"
                      max="1.4"
                      step="0.06"
                      value={patternCfg.lineWidthMm ?? 0.72}
                      onChange={(e) =>
                        updateSurfacePattern({ lineWidthMm: parseFloat(e.target.value) })
                      }
                      className={`w-full ${hudAccentRange}`}
                    />
                  </label>
                </div>
              </div>
            )}

            {/* TAB 1B: TOPOMESH, EDGE FILLET/CHAMFER & CNC PROFILING TABS */}
            {dockTab === "remesh" && (() => {
              const curR = sculpt.remesh ?? {
                mode: "uniform" as RemeshMode,
                segmentsX: 96,
                segmentsRadial: 44,
                smoothPasses: 0,
                curvatureBias: 0.68,
                preserveRim: true,
                wireOverlay: false,
                edgeProfile: "smooth" as const,
                edgeBevelMm: 0,
                topoOverlay: false,
                topoBandCount: 14,
                showEdgeSeam: false,
              };
              const patchRemesh = (patch: Partial<typeof curR>) =>
                updateSculptState({ remesh: { ...curR, ...patch } });
              const atMinDensity =
                curR.segmentsX <= MESH_DENSITY_BOUNDS.minX &&
                curR.segmentsRadial <= MESH_DENSITY_BOUNDS.minRadial;
              const atMaxDensity =
                curR.segmentsX >= MESH_DENSITY_BOUNDS.maxX &&
                curR.segmentsRadial >= MESH_DENSITY_BOUNDS.maxRadial;
              const handleStepDensity = (direction: "increase" | "decrease") => {
                const next = computeDensityStep(curR, direction);
                patchRemesh(next);
              };
              const handleRefineTopology = () => {
                const refined = computeRefinedTopologyConfig(curR, design.parameters);
                patchRemesh({
                  ...refined,
                  wireOverlay: true,
                });
              };
              const curTabs = design.parameters.cncTabs ?? {
                enabled: true,
                count: 4,
                widthMm: 6.5,
                heightMm: 2.8,
                style: "ramped_3d" as const,
                offsetShiftPct: 0,
              };
              const patchTabs = (patch: Partial<typeof curTabs>) =>
                updateParametersBatch({ cncTabs: { ...curTabs, ...patch } });

              return (
                <div className="space-y-2">
                  {/* Row 0: Primary Density Step & One-Click Topology Refinement Strip */}
                  <div className={`flex flex-wrap items-center justify-between gap-1.5 pb-1.5 border-b ${hudDivider}`}>
                    <div className="flex flex-wrap items-center gap-1">
                      <button
                        onClick={() => handleStepDensity("decrease")}
                        disabled={atMinDensity}
                        className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${hudChipOff}`}
                        title="Decrease mesh density ~25% while keeping quad flow balanced"
                      >
                        <Minus className="w-3 h-3" />
                        <span>Density</span>
                      </button>
                      <button
                        onClick={() => handleStepDensity("increase")}
                        disabled={atMaxDensity}
                        className={`flex items-center gap-1 px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${hudChipOff}`}
                        title="Increase mesh density ~32% while keeping quad flow balanced"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Density</span>
                      </button>
                      <button
                        onClick={handleRefineTopology}
                        className={`flex items-center gap-1 px-2.5 py-0.5 rounded border text-[9.5px] font-bold uppercase transition-colors ${hudBtnActive}`}
                        title="Optimize curvature-adaptive ring packing, balance quad aspect ratio, and apply rim-preserving Taubin fairing"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>Refine Topology</span>
                      </button>
                      <button
                        onClick={() => patchRemesh({ preserveRim: !(curR.preserveRim ?? true) })}
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${
                          (curR.preserveRim ?? true) ? hudChipOn : hudChipOff
                        }`}
                        title="Protect chamfer/fillet rim bevel sharpness during topology fairing"
                      >
                        Rim Lock
                      </button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 text-[9px] tabular-nums">
                      <span className={`px-1.5 py-0.5 rounded border font-bold uppercase ${hudChipOff}`}>
                        {meshStats.densityTier}
                      </span>
                      <span className={hudMuted}>
                        {meshStats.triangles.toLocaleString()} tris
                        {meshStats.avgEdgeMm > 0 ? ` · ${meshStats.avgEdgeMm}mm` : ""}
                        {meshStats.quadAspectScore > 0 ? ` · Q${meshStats.quadAspectScore}%` : ""}
                      </span>
                    </div>
                  </div>

                  {/* Row 1: TopoMesh Mode, Visualization Overlays & Density Tier Presets */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex flex-wrap items-center gap-1">
                      {(
                        [
                          { id: "uniform", label: "Uniform" },
                          { id: "adaptive", label: "Adaptive" },
                          { id: "smooth_subdiv", label: "Fairing" },
                        ] as Array<{ id: RemeshMode; label: string }>
                      ).map((rm) => (
                        <button
                          key={rm.id}
                          onClick={() =>
                            patchRemesh({
                              mode: rm.id,
                              smoothPasses:
                                rm.id === "smooth_subdiv"
                                  ? Math.max(2, curR.smoothPasses ?? 2)
                                  : curR.smoothPasses ?? 0,
                            })
                          }
                          className={`px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase ${
                            (curR.mode || "uniform") === rm.id ? hudBtnActive : hudChipOff
                          }`}
                        >
                          {rm.label}
                        </button>
                      ))}
                      <button
                        onClick={() => patchRemesh({ topoOverlay: !curR.topoOverlay })}
                        className={`px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase ${
                          curR.topoOverlay ? hudChipOn : hudChipOff
                        }`}
                        title="Show triangle-plane elevation iso-contour rings"
                      >
                        TopoMesh
                      </button>
                      <button
                        onClick={() => patchRemesh({ showEdgeSeam: !curR.showEdgeSeam })}
                        className={`px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase ${
                          curR.showEdgeSeam ? hudChipOn : hudChipOff
                        }`}
                        title="Highlight rim fillet and chamfer creases"
                      >
                        Edges
                      </button>
                      <button
                        onClick={() => patchRemesh({ wireOverlay: !curR.wireOverlay })}
                        className={`px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase ${
                          curR.wireOverlay ? hudChipOn : hudChipOff
                        }`}
                        title="Display pure quad-flow topology lines"
                      >
                        Quad Wire
                      </button>
                    </div>
                    <div className="flex items-center gap-1 text-[9px] tabular-nums">
                      {(
                        [
                          { label: "Draft", sx: 48, sr: 22, sm: 0, mode: "uniform" as RemeshMode },
                          { label: "Std", sx: 96, sr: 44, sm: 0, mode: "uniform" as RemeshMode },
                          { label: "CNC High", sx: 144, sr: 58, sm: 2, mode: "adaptive" as RemeshMode },
                          { label: "Ultra", sx: 212, sr: 80, sm: 3, mode: "adaptive" as RemeshMode },
                        ]
                      ).map((preset) => (
                        <button
                          key={preset.label}
                          onClick={() =>
                            patchRemesh({
                              mode: preset.mode,
                              segmentsX: preset.sx,
                              segmentsRadial: preset.sr,
                              smoothPasses: preset.sm,
                            })
                          }
                          className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase ${
                            curR.segmentsX === preset.sx && curR.segmentsRadial === preset.sr
                              ? hudChipOn
                              : hudChipOff
                          }`}
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Row 2: Density, Fairing, Curvature Bias & TopoMesh Iso-Bands */}
                  <div className={`grid grid-cols-2 sm:grid-cols-5 gap-2.5 pt-1.5 border-t ${hudDivider}`}>
                    <label className="space-y-0.5">
                      <div className={`flex justify-between text-[9px] ${hudMuted}`}>
                        <span>U STATIONS</span>
                        <span className="tabular-nums font-bold">{curR.segmentsX}</span>
                      </div>
                      <input
                        type="range"
                        min={MESH_DENSITY_BOUNDS.minX}
                        max={MESH_DENSITY_BOUNDS.maxX}
                        step="4"
                        value={curR.segmentsX}
                        onChange={(e) => patchRemesh({ segmentsX: parseInt(e.target.value, 10) })}
                        className={`w-full ${hudAccentRange}`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <div className={`flex justify-between text-[9px] ${hudMuted}`}>
                        <span>RADIAL RINGS</span>
                        <span className="tabular-nums font-bold">{curR.segmentsRadial}</span>
                      </div>
                      <input
                        type="range"
                        min={MESH_DENSITY_BOUNDS.minRadial}
                        max={MESH_DENSITY_BOUNDS.maxRadial}
                        step="2"
                        value={curR.segmentsRadial}
                        onChange={(e) => patchRemesh({ segmentsRadial: parseInt(e.target.value, 10) })}
                        className={`w-full ${hudAccentRange}`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <div className={`flex justify-between text-[9px] ${hudMuted}`}>
                        <span>FAIRING</span>
                        <span className="tabular-nums font-bold">{curR.smoothPasses}×</span>
                      </div>
                      <input
                        type="range"
                        min={MESH_DENSITY_BOUNDS.minSmooth}
                        max={MESH_DENSITY_BOUNDS.maxSmooth}
                        step="1"
                        value={curR.smoothPasses}
                        onChange={(e) => patchRemesh({ smoothPasses: parseInt(e.target.value, 10) })}
                        className={`w-full ${hudAccentRange}`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <div className={`flex justify-between text-[9px] ${hudMuted}`}>
                        <span>CURV BIAS</span>
                        <span className="tabular-nums font-bold">
                          {Math.round((curR.curvatureBias ?? 0.68) * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.05"
                        value={curR.curvatureBias ?? 0.68}
                        onChange={(e) =>
                          patchRemesh({
                            mode: "adaptive",
                            curvatureBias: parseFloat(e.target.value),
                          })
                        }
                        className={`w-full ${hudAccentRange}`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <div className={`flex justify-between text-[9px] ${hudMuted}`}>
                        <span>ISO BANDS</span>
                        <span className="tabular-nums font-bold">{curR.topoBandCount ?? 14}</span>
                      </div>
                      <input
                        type="range"
                        min="6"
                        max="24"
                        step="2"
                        value={curR.topoBandCount ?? 14}
                        onChange={(e) =>
                          patchRemesh({
                            topoBandCount: parseInt(e.target.value, 10),
                            topoOverlay: true,
                          })
                        }
                        className={`w-full ${hudAccentRange}`}
                      />
                    </label>
                  </div>

                  {/* Row 3: Mesh Edge Fillet / Chamfer & CNC Profiling Tabs */}
                  <div className={`grid grid-cols-1 md:grid-cols-2 gap-3 pt-1.5 border-t ${hudDivider}`}>
                    {/* Edge Fillet / Chamfer Control */}
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`text-[9px] uppercase font-bold ${hudMuted}`}>Edge</span>
                      {(
                        [
                          { id: "smooth", label: "Smooth" },
                          { id: "fillet", label: "Fillet" },
                          { id: "chamfer", label: "Chamfer" },
                        ] as const
                      ).map((ep) => (
                        <button
                          key={ep.id}
                          onClick={() =>
                            patchRemesh({
                              edgeProfile: ep.id,
                              edgeBevelMm:
                                ep.id === "smooth" ? 0 : Math.max(1.2, curR.edgeBevelMm ?? 1.4),
                            })
                          }
                          className={`px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${
                            (curR.edgeProfile || "smooth") === ep.id ? hudChipOn : hudChipOff
                          }`}
                        >
                          {ep.label}
                        </button>
                      ))}
                      <label className="flex items-center gap-1.5 flex-1 min-w-[110px]">
                        <input
                          type="range"
                          min="0"
                          max="4"
                          step="0.2"
                          value={curR.edgeBevelMm ?? 0}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            patchRemesh({
                              edgeBevelMm: val,
                              edgeProfile:
                                val > 0 && (curR.edgeProfile || "smooth") === "smooth"
                                  ? "fillet"
                                  : curR.edgeProfile,
                            });
                          }}
                          className={`w-full ${hudAccentRange}`}
                        />
                        <span className="text-[9px] tabular-nums font-bold w-10 text-right">
                          {(curR.edgeBevelMm ?? 0).toFixed(1)}mm
                        </span>
                      </label>
                    </div>

                    {/* CNC Profiling Holding Tabs */}
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        onClick={() => patchTabs({ enabled: !curTabs.enabled })}
                        className={`px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase ${
                          curTabs.enabled ? hudChipOn : hudChipOff
                        }`}
                      >
                        Tabs {curTabs.enabled ? "On" : "Off"}
                      </button>
                      <button
                        onClick={() =>
                          patchTabs({
                            style: curTabs.style === "ramped_3d" ? "rectangular" : "ramped_3d",
                          })
                        }
                        className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase ${hudChipOff}`}
                      >
                        {curTabs.style === "ramped_3d" ? "3D Ramp" : "Square"}
                      </button>
                      <label className="flex items-center gap-1 text-[8.5px]">
                        <span className={hudMuted}>#</span>
                        <input
                          type="range"
                          min="2"
                          max="8"
                          step="1"
                          value={curTabs.count}
                          onChange={(e) => patchTabs({ count: parseInt(e.target.value, 10) })}
                          className={`w-12 ${hudAccentRange}`}
                        />
                        <span className="font-bold tabular-nums">{curTabs.count}</span>
                      </label>
                      <label className="flex items-center gap-1 text-[8.5px]">
                        <span className={hudMuted}>W</span>
                        <input
                          type="range"
                          min="3"
                          max="14"
                          step="0.5"
                          value={curTabs.widthMm}
                          onChange={(e) => patchTabs({ widthMm: parseFloat(e.target.value) })}
                          className={`w-12 ${hudAccentRange}`}
                        />
                        <span className="font-bold tabular-nums">{curTabs.widthMm}</span>
                      </label>
                      <label className="flex items-center gap-1 text-[8.5px]">
                        <span className={hudMuted}>H</span>
                        <input
                          type="range"
                          min="1.5"
                          max="5.5"
                          step="0.5"
                          value={curTabs.heightMm}
                          onChange={(e) => patchTabs({ heightMm: parseFloat(e.target.value) })}
                          className={`w-10 ${hudAccentRange}`}
                        />
                        <span className="font-bold tabular-nums">{curTabs.heightMm}</span>
                      </label>
                      <label className="flex items-center gap-1 text-[8.5px]" title="Shift tab positions around perimeter">
                        <span className={hudMuted}>Δ</span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="5"
                          value={curTabs.offsetShiftPct}
                          onChange={(e) =>
                            patchTabs({ offsetShiftPct: parseInt(e.target.value, 10) })
                          }
                          className={`w-10 ${hudAccentRange}`}
                        />
                      </label>
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* TAB 2: TRANSPARENT SCI-FI VIEW STYLES & SURFACE FINISHES */}
            {dockTab === "render" && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: "frosted_quartz", label: "Crystal Frosted" },
                        { id: "terracotta_ghost", label: "Terracotta Ghost" },
                        { id: "hyper_white", label: "Hyper White" },
                        { id: "pbr", label: "Acrylic Wood" },
                        { id: "xray_scan", label: "X-Ray Scan" },
                        { id: "titanium", label: "Titanium" },
                        { id: "clay", label: "Clay" },
                        { id: "stress", label: "Strain Field" },
                        { id: "wire", label: "Wireframe" },
                      ] as Array<{ id: SurfaceReviewMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setReviewMode(m.id)}
                        className={`px-2.5 py-1 rounded text-[10.5px] font-bold border transition-colors whitespace-nowrap ${
                          reviewMode === m.id ? hudBtnActive : hudChipOff
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* Studio Stage Backdrop Override */}
                  <div className="flex items-center gap-1">
                    <span className={`text-[9.5px] uppercase tracking-wider mr-0.5 ${hudMuted}`}>
                      Stage
                    </span>
                    {(
                      [
                        { id: "auto", label: "Auto" },
                        { id: "atelier", label: "Atelier" },
                        { id: "hyper_white", label: "Draft" },
                        { id: "void", label: "Night" },
                      ] as Array<{ id: StageBackdropMode; label: string }>
                    ).map((b) => (
                      <button
                        key={b.id}
                        onClick={() => setBackdropMode(b.id)}
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase transition-colors ${
                          backdropMode === b.id ? hudChipOn : hudChipOff
                        }`}
                      >
                        {b.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Ethereal Acrylic Opacity & Depth Shading Controls */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-3 pt-2 border-t ${hudDivider}`}
                >
                  <div className="flex flex-wrap items-center gap-4 flex-1 min-w-[240px]">
                    <label className="space-y-0.5 flex-1 min-w-[130px] max-w-[220px]">
                      <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                        <span className="uppercase tracking-wider font-bold">
                          Acrylic Opacity
                        </span>
                        <span className="tabular-nums font-bold">
                          {Math.round(surfaceOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0.08"
                        max="1"
                        step="0.01"
                        value={surfaceOpacity}
                        onChange={(e) => setSurfaceOpacity(parseFloat(e.target.value))}
                        className={`w-full cursor-pointer ${
                          isWarmMineral ? "accent-[#8a5f52]" : hudAccentRange
                        }`}
                      />
                    </label>
                    <label className="space-y-0.5 flex-1 min-w-[130px] max-w-[220px]">
                      <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                        <span className="uppercase tracking-wider font-bold">
                          Ghost Depth
                        </span>
                        <span className="tabular-nums font-bold">
                          {Math.round(ghostDepth * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1"
                        step="0.02"
                        value={ghostDepth}
                        onChange={(e) => setGhostDepth(parseFloat(e.target.value))}
                        className={`w-full cursor-pointer ${
                          isWarmMineral ? "accent-[#8a5f52]" : hudAccentRange
                        }`}
                      />
                    </label>
                  </div>

                  {/* Quick Ethereal Presets */}
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { label: "Ghost", val: 0.24 },
                        { label: "Ethereal", val: 0.46 },
                        { label: "Frosted", val: 0.62 },
                        { label: "Acrylic", val: 0.8 },
                        { label: "Solid", val: 1.0 },
                      ] as const
                    ).map((preset) => {
                      const active = Math.abs(surfaceOpacity - preset.val) < 0.03;
                      return (
                        <button
                          key={preset.label}
                          onClick={() => setSurfaceOpacity(preset.val)}
                          className={`px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase transition-colors ${
                            active ? hudChipOn : hudChipOff
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Precision CAD Line Weight & Drafting Hatch Controls */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-4 flex-1 min-w-[240px]">
                    <label className="space-y-0.5 flex-1 min-w-[130px] max-w-[220px]">
                      <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                        <span className="uppercase tracking-wider font-bold">
                          CAD Line Weight
                        </span>
                        <span className="tabular-nums font-bold">
                          {inkWeight.toFixed(2)}×
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="2"
                        step="0.05"
                        value={inkWeight}
                        onChange={(e) => setInkWeight(parseFloat(e.target.value))}
                        className={`w-full cursor-pointer ${
                          isWarmMineral ? "accent-[#241916]" : hudAccentRange
                        }`}
                      />
                    </label>
                    <label className="space-y-0.5 flex-1 min-w-[130px] max-w-[220px]">
                      <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                        <span className="uppercase tracking-wider font-bold">
                          Drafting Hatch
                        </span>
                        <span className="tabular-nums font-bold">
                          {Math.round(hatchIntensity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="1.5"
                        step="0.05"
                        value={hatchIntensity}
                        onChange={(e) => setHatchIntensity(parseFloat(e.target.value))}
                        className={`w-full cursor-pointer ${
                          isWarmMineral ? "accent-[#241916]" : hudAccentRange
                        }`}
                      />
                    </label>
                  </div>

                  {/* Quick ISO/CAD Plotter Line-Weight Presets */}
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { label: "None", ink: 0, hatch: 0 },
                        { label: "0.13mm", ink: 0.5, hatch: 0 },
                        { label: "0.25mm", ink: 0.85, hatch: 0.38 },
                        { label: "0.50mm", ink: 1.25, hatch: 0.85 },
                      ] as const
                    ).map((p) => {
                      const active =
                        Math.abs(inkWeight - p.ink) < 0.08 &&
                        Math.abs(hatchIntensity - p.hatch) < 0.08;
                      return (
                        <button
                          key={p.label}
                          onClick={() => {
                            setInkWeight(p.ink);
                            setHatchIntensity(p.hatch);
                          }}
                          className={`px-2 py-0.5 rounded border text-[9.5px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
                            active ? hudChipOn : hudChipOff
                          }`}
                        >
                          {p.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {reviewMode === "pbr" && onSelectRenderStyle && (
                  <div className="space-y-2 pt-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {(
                        [
                          { id: "wood_walnut", label: "Walnut", swatch: "#7a5234" },
                          { id: "wood_cherry", label: "Cherry", swatch: "#9e4f34" },
                          { id: "wood_olive", label: "Olive", swatch: "#a68552" },
                          { id: "wood_maple", label: "Maple", swatch: "#d4b48c" },
                          { id: "wood_ash", label: "Ash", swatch: "#c8b99e" },
                          { id: "wood_ebony", label: "Ebony", swatch: "#2d2a2e" },
                        ] as const
                      ).map((w) => {
                        const active = design.displaySettings.renderStyle === w.id;
                        return (
                          <button
                            key={w.id}
                            onClick={() => onSelectRenderStyle(w.id)}
                            className={`px-2 py-1 rounded border text-[10px] font-bold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                              active ? hudChipOn : hudChipOff
                            }`}
                          >
                            <span
                              className="w-2.5 h-2.5 rounded-full border border-black/20"
                              style={{ backgroundColor: w.swatch }}
                            />
                            {w.label}
                          </button>
                        );
                      })}
                      <div className="ml-auto flex items-center gap-1.5">
                        <button
                          onClick={() => {
                            const next = !stressConfig.woodStressOverlay;
                            updateStress({
                              woodStressOverlay: next,
                              ...(next ? { showGrainFlow: true } : {}),
                            });
                          }}
                          className={`px-2 py-1 rounded border text-[10px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
                            stressConfig.woodStressOverlay ? hudChipOn : hudChipOff
                          }`}
                          title="Layer live Hankinson grain-angle bending stress over wood render (W)"
                        >
                          Grain Stress
                        </button>
                        {stressConfig.woodStressOverlay && (
                          <button
                            onClick={() => {
                              setDockTab("stress");
                              setDockOpen(true);
                            }}
                            className={`px-2 py-1 rounded text-[10px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${hudChipOff}`}
                            title="Open consolidated Stress & Grain hub to tune angle, load, and overlay blend"
                          >
                            Tune →
                          </button>
                        )}
                      </div>
                      {isAcrylicTransparent && (
                        <span className={`text-[9.5px] uppercase tracking-wider whitespace-nowrap ${hudMuted}`}>
                          Acrylic · {Math.round(surfaceOpacity * 100)}%
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: SUBDIVIDING PLANES */}
            {dockTab === "planes" && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {sculpt.planes.map((pl) => (
                      <button
                        key={pl.id}
                        onClick={() => updateSculptState({ activePlaneId: pl.id })}
                        className={`px-2 py-1 rounded text-[10px] font-bold border ${
                          pl.id === activePlane?.id ? hudChipOn : hudChipOff
                        }`}
                      >
                        {pl.name} {pl.cutMode !== "none" ? "[CUT]" : ""}
                      </button>
                    ))}
                    <button
                      onClick={() => addSubdividingPlane(0.56)}
                      className={`px-2 py-1 rounded text-[10px] font-bold border flex items-center gap-1 ${hudChipOff}`}
                    >
                      <Plus className="w-3 h-3" /> Add
                    </button>
                    {activePlane && sculpt.planes.length > 1 && (
                      <button
                        onClick={() => deleteSubdividingPlane(activePlane.id)}
                        className={`p-1 rounded border text-rose-500 ${hudChipOff}`}
                        title="Delete Plane"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {(["none", "cut_before", "cut_after"] as const).map((cm) => (
                      <button
                        key={cm}
                        onClick={() =>
                          activePlane && updateSubdividingPlane(activePlane.id, { cutMode: cm })
                        }
                        className={`px-2 py-1 rounded text-[10px] font-bold border uppercase ${
                          activePlane?.cutMode === cm
                            ? cm === "none"
                              ? hudChipOn
                              : "bg-rose-500 border-rose-500 text-white"
                            : hudChipOff
                        }`}
                      >
                        {cm === "none" ? "No Cut" : cm === "cut_before" ? "Trim L" : "Trim R"}
                      </button>
                    ))}
                    <button
                      onClick={resetSculptState}
                      className={`p-1 rounded border ${hudChipOff}`}
                      title="Reset 3D Sculpt Planes & Points"
                    >
                      <RotateCcw className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                {activePlane && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <label className="space-y-1">
                      <div className={`flex justify-between text-[10px] ${hudMuted}`}>
                        <span>STATION</span>
                        <span className="tabular-nums font-bold">
                          {Math.round(activePlane.positionT * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0.06"
                        max="0.94"
                        step="0.01"
                        value={activePlane.positionT}
                        onChange={(e) =>
                          updateSubdividingPlane(activePlane.id, {
                            positionT: parseFloat(e.target.value),
                          })
                        }
                        className={`w-full ${hudAccentRange}`}
                      />
                    </label>
                    <label className="space-y-1">
                      <div className={`flex justify-between text-[10px] ${hudMuted}`}>
                        <span>PULL / PUSH</span>
                        <span className="tabular-nums font-bold">
                          {activePlane.pullPushMm.toFixed(1)}mm
                        </span>
                      </div>
                      <input
                        type="range"
                        min="-16"
                        max="16"
                        step="0.5"
                        value={activePlane.pullPushMm}
                        onChange={(e) =>
                          updateSubdividingPlane(activePlane.id, {
                            pullPushMm: parseFloat(e.target.value),
                          })
                        }
                        className={`w-full ${hudAccentRange}`}
                      />
                    </label>
                    <label className="space-y-1">
                      <div className={`flex justify-between text-[10px] ${hudMuted}`}>
                        <span>PINCH / FLARE</span>
                        <span className="tabular-nums font-bold">
                          {Math.round(activePlane.pinchFactor * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0.45"
                        max="1.65"
                        step="0.05"
                        value={activePlane.pinchFactor}
                        onChange={(e) =>
                          updateSubdividingPlane(activePlane.id, {
                            pinchFactor: parseFloat(e.target.value),
                          })
                        }
                        className={`w-full ${hudAccentRange}`}
                      />
                    </label>
                    <label className="space-y-1">
                      <div className={`flex justify-between text-[10px] ${hudMuted}`}>
                        <span>THICKNESS</span>
                        <span className="tabular-nums font-bold">
                          {Math.round(activePlane.thicknessScale * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min="0.55"
                        max="1.7"
                        step="0.05"
                        value={activePlane.thicknessScale}
                        onChange={(e) =>
                          updateSubdividingPlane(activePlane.id, {
                            thicknessScale: parseFloat(e.target.value),
                          })
                        }
                        className={`w-full ${hudAccentRange}`}
                      />
                    </label>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: STRESS SIMULATION HEATMAP & BENDING ANALYTICS CONTROLS */}
            {dockTab === "stress" && (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: "von_mises", label: "Von Mises" },
                        { id: "signed_bending", label: "Tension/Comp" },
                        { id: "safety_factor", label: "Safety Factor" },
                      ] as Array<{ id: StressMetricMode; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => {
                          setReviewMode("stress");
                          updateStress({
                            metric: m.id,
                            ramp: m.id === "signed_bending" ? "signed" : stressConfig.ramp === "signed" ? "turbo" : stressConfig.ramp,
                          });
                        }}
                        className={`px-2 py-1 rounded text-[10px] font-bold uppercase border whitespace-nowrap ${
                          stressConfig.metric === m.id ? hudChipOn : hudChipOff
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-1">
                    {(
                      [
                        { id: "turbo", label: "Turbo" },
                        { id: "thermal", label: "Thermal" },
                        { id: "signed", label: "Signed" },
                      ] as Array<{ id: StressColorRamp; label: string }>
                    ).map((r) => (
                      <button
                        key={r.id}
                        onClick={() => updateStress({ ramp: r.id })}
                        className={`px-2 py-1 rounded text-[10px] font-bold uppercase border ${
                          stressConfig.ramp === r.id ? hudChipOn : hudChipOff
                        }`}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={`flex flex-wrap items-center justify-between gap-2 pt-2 border-t ${hudDivider}`}>
                  <div className="flex flex-wrap items-center gap-1">
                    <span className={`text-[9.5px] uppercase tracking-wider mr-0.5 ${hudMuted}`}>Load At</span>
                    {(
                      [
                        { id: "bowl_tip", label: "Tip" },
                        { id: "bowl_center", label: "Center" },
                        { id: "bowl_rim", label: "Rim" },
                      ] as Array<{ id: StressLoadPos; label: string }>
                    ).map((lp) => (
                      <button
                        key={lp.id}
                        onClick={() => updateStress({ loadPosition: lp.id })}
                        className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                          stressConfig.loadPosition === lp.id ? hudChipOn : hudChipOff
                        }`}
                      >
                        {lp.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => updateStress({ showVectors: !stressConfig.showVectors })}
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase ${
                        stressConfig.showVectors ? hudChipOn : hudChipOff
                      }`}
                    >
                      Forces
                    </button>
                    <button
                      onClick={() => updateStress({ translucent: !stressConfig.translucent })}
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase whitespace-nowrap shrink-0 ${
                        stressConfig.translucent ? hudChipOn : hudChipOff
                      }`}
                    >
                      Glass FEA
                    </button>
                    <button
                      onClick={() => {
                        setReviewMode("pbr");
                        setSurfaceOpacity((op) => (op < 0.85 ? 1 : op));
                        updateStress({
                          woodStressOverlay: true,
                          showGrainFlow: true,
                        });
                      }}
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase whitespace-nowrap shrink-0 ${
                        reviewMode === "pbr" && stressConfig.woodStressOverlay ? hudChipOn : hudChipOff
                      }`}
                      title="Show Hankinson bending stress layered directly over real wood PBR render"
                    >
                      Wood + Stress
                    </button>
                    <button
                      onClick={() => updateStress({ showAnalyticsPanel: !stressConfig.showAnalyticsPanel })}
                      className={`px-2 py-0.5 rounded border text-[10px] font-bold uppercase whitespace-nowrap shrink-0 ${
                        stressConfig.showAnalyticsPanel ? hudChipOn : hudChipOff
                      }`}
                    >
                      Section HUD
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                  <label className="space-y-0.5">
                    <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                      <span>LOAD</span>
                      <span className="tabular-nums font-bold">{stressConfig.loadN} N</span>
                    </div>
                    <input
                      type="range"
                      min="5"
                      max="80"
                      step="1"
                      value={stressConfig.loadN}
                      onChange={(e) => updateStress({ loadN: parseInt(e.target.value, 10) })}
                      className={`w-full ${hudAccentRange}`}
                    />
                  </label>
                  <label className="space-y-0.5">
                    <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                      <span>SECTION CUT</span>
                      <span className="tabular-nums font-bold">{Math.round(stressConfig.sectionT * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min="0.05"
                      max="0.95"
                      step="0.01"
                      value={stressConfig.sectionT}
                      onChange={(e) => updateStress({ sectionT: parseFloat(e.target.value) })}
                      className={`w-full ${hudAccentRange}`}
                    />
                  </label>
                  <label className="space-y-0.5">
                    <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                      <span>FLEX PREVIEW</span>
                      <span className="tabular-nums font-bold">{stressConfig.deflectionScale}×</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="25"
                      step="1"
                      value={stressConfig.deflectionScale}
                      onChange={(e) => updateStress({ deflectionScale: parseInt(e.target.value, 10) })}
                      className={`w-full ${hudAccentRange}`}
                    />
                  </label>
                  <label className="space-y-0.5">
                    <div className={`flex justify-between text-[9.5px] ${hudMuted}`}>
                      <span>TARGET SF</span>
                      <span className="tabular-nums font-bold">{stressConfig.targetSafetyFactor.toFixed(1)}×</span>
                    </div>
                    <input
                      type="range"
                      min="1.5"
                      max="4.0"
                      step="0.1"
                      value={stressConfig.targetSafetyFactor}
                      onChange={(e) =>
                        updateStress({ targetSafetyFactor: parseFloat(e.target.value) })
                      }
                      className={`w-full ${hudAccentRange}`}
                    />
                  </label>
                </div>

                {/* Consolidated Hankinson Grain Angle & Wood Overlay Controls */}
                <div className="flex flex-wrap items-center gap-4 pt-1.5">
                  <label className="space-y-0.5 flex-1 min-w-[165px] max-w-[240px]">
                    <div className={`flex justify-between text-[9.5px] tabular-nums ${hudMuted}`}>
                      <span className="uppercase tracking-wider font-bold">Grain Angle</span>
                      <span className="font-bold">
                        {stressConfig.grainAngleDeg >= 0 ? "+" : ""}
                        {Math.round(stressConfig.grainAngleDeg)}°
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min="-45"
                        max="45"
                        step="1"
                        value={stressConfig.grainAngleDeg}
                        onChange={(e) =>
                          updateStress({
                            grainAngleDeg: parseInt(e.target.value, 10),
                            showGrainFlow: true,
                          })
                        }
                        className={`w-full cursor-pointer ${hudAccentRange}`}
                      />
                      <button
                        onClick={() => updateStress({ grainAngleDeg: 0 })}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold whitespace-nowrap shrink-0 ${
                          stressConfig.grainAngleDeg === 0 ? hudChipOn : hudChipOff
                        }`}
                        title="Align fibers straight along spoon spine"
                      >
                        0°
                      </button>
                      <button
                        onClick={() => updateStress({ showGrainFlow: !stressConfig.showGrainFlow })}
                        className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase whitespace-nowrap shrink-0 ${
                          stressConfig.showGrainFlow ? hudChipOn : hudChipOff
                        }`}
                        title="Toggle 3D wood grain fiber lines"
                      >
                        Fibers
                      </button>
                    </div>
                  </label>

                  <label className="space-y-0.5 flex-1 min-w-[125px] max-w-[180px]">
                    <div className={`flex justify-between text-[9.5px] tabular-nums ${hudMuted}`}>
                      <span className="uppercase tracking-wider font-bold">Wood Overlay</span>
                      <span className="font-bold">
                        {Math.round((stressConfig.woodStressOpacity ?? 0.72) * 100)}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0.1"
                      max="1"
                      step="0.02"
                      value={stressConfig.woodStressOpacity ?? 0.72}
                      onChange={(e) =>
                        updateStress({ woodStressOpacity: parseFloat(e.target.value) })
                      }
                      className={`w-full cursor-pointer ${hudAccentRange}`}
                    />
                  </label>

                  {stressSim && (
                    <div className="flex items-center gap-3 ml-auto text-[9.5px] tabular-nums">
                      <div className="flex items-center gap-1.5">
                        <span className={`uppercase text-[8.5px] ${hudMuted}`}>
                          {stressConfig.ramp === "signed" ? "Comp / Tens" : "Low → MOR"}
                        </span>
                        <span
                          className="inline-block w-16 h-2 rounded-sm"
                          style={{ background: getStressRampCssGradient(stressConfig.ramp) }}
                        />
                      </div>
                      <span
                        className={`font-bold whitespace-nowrap ${
                          stressSim.grainStrength.riskLevel === "high"
                            ? "text-rose-500"
                            : stressSim.grainStrength.riskLevel === "mild"
                            ? "text-amber-600"
                            : isLightStage
                            ? "text-emerald-700"
                            : "text-emerald-300"
                        }`}
                      >
                        {stressSim.grainStrength.effMorMpa} MPa ({Math.round(stressSim.grainStrength.retentionPct)}%)
                      </span>
                      <span className={`font-bold whitespace-nowrap ${hudMuted}`}>
                        SF {stressSim.activeSection.safetyFactor.toFixed(1)}×
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Interactive Section Bending Analytics Floating HUD */}
      {reviewMode === "stress" && stressSim && stressConfig.showAnalyticsPanel && (
        <SectionBendingAnalyticsHUD
          sim={stressSim}
          config={stressConfig}
          optConfig={optConfig}
          optimization={optimizationResult}
          isLightStage={isLightStage}
          onChangeSectionT={(t) => updateStress({ sectionT: t })}
          onChangeGrainAngle={(deg) => updateStress({ grainAngleDeg: deg, showGrainFlow: true })}
          onToggleGrainFlow={() => updateStress({ showGrainFlow: !stressConfig.showGrainFlow })}
          onChangeOptConfig={updateOptConfig}
          onApplyOptimization={handleApplyOptimization}
          onExportTechnicalPdf={handleExportTechnicalPdf}
          onClose={() => updateStress({ showAnalyticsPanel: false })}
        />
      )}

      {/* Garage-to-Industrial 3-Axis CNC Chipload Calculator & Wood Structural Dataset HUD */}
      {showCncPanel && (
        <CncWoodcraftHUD
          input={cncInput}
          result={cncResult}
          isLightStage={isLightStage}
          onChange={(patch) => {
            updateCnc(patch);
            if (patch.showProgressivePath) {
              setShowGcodePreview(true);
            }
          }}
          onSelectWoodFinish={(id: StructuralWoodId) => {
            if (onSelectRenderStyle && id !== "wood_beech" && id !== "wood_ebony") {
              onSelectRenderStyle(id as WoodFinish);
            }
          }}
          onClose={() => setShowCncPanel(false)}
        />
      )}

      {/* Interactive 3-Axis CNC G-Code Toolpath Preview Overlay HUD */}
      {showGcodePreview && gcodeProgram && (
        <GcodePreviewOverlayHUD
          program={gcodeProgram}
          activeIndex={gcodeIndex}
          isPlaying={gcodePlaying}
          speed={gcodeSpeed}
          sequence={gcodeSequence}
          postProcessor={gcodePostProcessor}
          finishStrategy={gcodeFinishStrategy}
          originMode={gcodeOriginMode}
          dustCollector={gcodeDustCollector}
          colorMode={gcodeColorMode}
          loopPlayback={gcodeLoopPlayback}
          visibility={gcodeVisibility}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          projectName={design.metadata?.name || "spoon"}
          onTogglePlay={() => {
            if (!gcodePlaying && gcodeIndex >= gcodeProgram.moves.length - 1) {
              setGcodeIndex(0);
            }
            setGcodePlaying((p) => !p);
          }}
          onSeek={(idx) => {
            setGcodePlaying(false);
            setGcodeIndex(idx);
          }}
          onStep={(delta) => {
            setGcodePlaying(false);
            setGcodeIndex((prev) =>
              Math.max(0, Math.min(gcodeProgram.moves.length - 1, prev + delta))
            );
          }}
          onReset={() => {
            setGcodePlaying(false);
            setGcodeIndex(0);
          }}
          onCycleSpeed={() =>
            setGcodeSpeed((prev) => (prev === 1 ? 4 : prev === 4 ? 12 : 1))
          }
          onToggleSequence={(seq) => {
            setGcodePlaying(false);
            setGcodeSequence(seq);
            setGcodeIndex(0);
          }}
          onChangePostProcessor={(post) => setGcodePostProcessor(post)}
          onChangeFinishStrategy={(strategy) => {
            setGcodePlaying(false);
            setGcodeFinishStrategy(strategy);
            setGcodeIndex(0);
          }}
          onToggleOriginMode={() =>
            setGcodeOriginMode((prev) => (prev === "corner" ? "center" : "corner"))
          }
          onToggleDustCollector={() => setGcodeDustCollector((v) => !v)}
          onChangeColorMode={(mode) => setGcodeColorMode(mode)}
          onToggleLoop={() => setGcodeLoopPlayback((v) => !v)}
          onToggleVisibility={(key) =>
            setGcodeVisibility((prev) => ({
              ...prev,
              [key]: key === "flipJig" ? !(prev.flipJig ?? prev.clamps) : !prev[key],
            }))
          }
          onFitStock={handleFitGcodeStock}
          onResetCut={handleResetCut}
          cuttingSimEnabled={cuttingSimEnabled}
          stockStyle={cuttingStockStyle}
          showChips={cuttingShowChips}
          cuttingStats={cuttingStats}
          onToggleCuttingSim={() => setCuttingSimEnabled((v) => !v)}
          onChangeStockStyle={setCuttingStockStyle}
          onToggleChips={() => setCuttingShowChips((v) => !v)}
          layerTraceEnabled={gcodeLayerTraceEnabled}
          activeLayerIndex={gcodeActiveLayer}
          isolateLayer={gcodeIsolateLayer}
          showSlicePlane={gcodeShowSlicePlane}
          onToggleLayerTrace={() => {
            setGcodeLayerTraceEnabled((prev) => {
              const next = !prev;
              if (next) {
                setGcodePostProcessor("mach3");
                const m =
                  gcodeProgram.moves[
                    Math.max(0, Math.min(gcodeProgram.moves.length - 1, Math.round(gcodeIndex)))
                  ];
                if (m) setGcodeActiveLayer(m.layerIndex);
              } else {
                traceSingleLayerEndRef.current = null;
              }
              return next;
            });
          }}
          onSelectLayer={(layerIdx) => {
            const clamped = Math.max(0, Math.min(gcodeProgram.layers.length - 1, layerIdx));
            const lay = gcodeProgram.layers[clamped];
            traceSingleLayerEndRef.current = null;
            setGcodePlaying(false);
            setGcodeActiveLayer(clamped);
            if (lay) setGcodeIndex(lay.startIndex);
          }}
          onToggleIsolateLayer={() => setGcodeIsolateLayer((v) => !v)}
          onToggleSlicePlane={() => setGcodeShowSlicePlane((v) => !v)}
          onTraceActiveLayer={() => {
            const clamped = Math.max(
              0,
              Math.min(gcodeProgram.layers.length - 1, gcodeActiveLayer)
            );
            const lay = gcodeProgram.layers[clamped];
            if (!lay) return;
            setGcodeActiveLayer(clamped);
            setGcodeIndex(lay.startIndex);
            traceSingleLayerEndRef.current = lay.endIndex;
            setGcodePlaying(true);
          }}
          showDro={showMach3Dro}
          onToggleDro={() => setShowMach3Dro((v) => !v)}
          importedFileName={importedGcodeRaw?.name ?? null}
          importError={gcodeImportError}
          onImportFile={(file) => {
            setGcodeImportError(null);
            if (file.size > 2 * 1024 * 1024) {
              setGcodeImportError("File exceeds 2 MB limit.");
              return;
            }
            const reader = new FileReader();
            reader.onload = () => {
              const text = typeof reader.result === "string" ? reader.result : "";
              try {
                // Pre-validate before swapping active state
                const L = Math.max(80, design.parameters.overallLength || 220);
                const halfWMax = Math.max(16, (design.parameters.bowlWidth || 46) * 0.5);
                const blockH = Math.max(22, design.parameters.surfacePattern?.cncBlockThicknessMm || 32);
                const padX = 12;
                const padZ = 10;
                const stockTopY = 16;
                parseExternalGcodeFile(text, {
                  sequence: gcodeSequence,
                  originMode: gcodeOriginMode,
                  stockBounds: {
                    minX: -spoonMidX - padX * 0.85,
                    maxX: L - spoonMidX + padX * 0.85,
                    minZ: -(halfWMax + padZ * 0.8),
                    maxZ: halfWMax + padZ * 0.8,
                    topY: stockTopY,
                    bottomY: stockTopY - blockH,
                  },
                  midX: spoonMidX,
                  toolDiaMm: cncInput.toolDiameterMm,
                  rpm: cncInput.rpm,
                  defaultFeedMmMin: cncInput.feedMmMin,
                  sourceLabel: file.name,
                });
                setGcodePlaying(false);
                setImportedGcodeRaw({ name: file.name, text });
                setGcodeLayerTraceEnabled(true);
                setGcodeActiveLayer(0);
                setGcodeIndex(0);
                setShowMach3Dro(true);
              } catch (err) {
                setGcodeImportError(err instanceof Error ? err.message : "Could not parse G-code file.");
              }
            };
            reader.onerror = () => setGcodeImportError("Failed to read file.");
            reader.readAsText(file);
          }}
          onClearImport={() => {
            setGcodeImportError(null);
            setImportedGcodeRaw(null);
            setGcodePlaying(false);
            setGcodeActiveLayer(0);
            setGcodeIndex(0);
          }}
          collisionCount={
            gcodeCollisionReport
              ? gcodeCollisionReport.errorCount + gcodeCollisionReport.warningCount
              : 0
          }
          collisionErrorCount={gcodeCollisionReport?.errorCount ?? 0}
          clampHitCount={gcodeCollisionReport?.clampHits ?? 0}
          collisionReport={gcodeCollisionReport}
          visibleStockCount={visibleStockCount}
          onAutoAvoidClamps={handleAutoAvoidClamps}
          woodFeedSafety={woodFeedSafety}
          onAutoTuneFeeds={handleAutoTuneFeeds}
          onExportBatch={handleExportBatchGcode}
          onOpenPrecisionLab={(t) => {
            setCncLabTab(t ?? "cam");
            setCncLabOpen(true);
          }}
          onRequestExport={(proceed) => {
            if (safetySummary.readyToCut) {
              proceed();
            } else {
              setSafetyGatePending({
                actionLabel: `Export ${gcodePostProcessor.toUpperCase()} G-Code (${activeStock?.originCode ?? "G54"})`,
                proceed,
              });
            }
          }}
          onClose={() => {
            traceSingleLayerEndRef.current = null;
            setGcodePlaying(false);
            setShowGcodePreview(false);
          }}
        />
      )}

      {/* Real-Time Workpiece Clamp Collision Warning Indicator */}
      {showGcodePreview &&
        gcodeProgram &&
        ((gcodeCollisionReport?.clampHits ?? 0) > 0 || liveClampCollision !== null) && (
          <div
            role="status"
            aria-live="polite"
            className={`fixed left-1/2 -translate-x-1/2 top-[56px] z-30 flex items-center gap-2 px-3 py-1.5 rounded-lg border font-mono text-[9.5px] uppercase whitespace-nowrap shadow-xl ${
              liveClampCollision?.state === "intersect"
                ? "bg-red-950/95 border-red-400 text-red-100"
                : (gcodeCollisionReport?.clampHits ?? 0) > 0
                ? "bg-[#1a0a0d]/95 border-red-500/75 text-red-200"
                : "bg-[#1a1407]/95 border-amber-400/75 text-amber-200"
            }`}
          >
            <ShieldAlert
              className={`w-3.5 h-3.5 shrink-0 ${
                liveClampCollision?.state === "intersect" || (gcodeCollisionReport?.clampHits ?? 0) > 0
                  ? "text-red-400"
                  : "text-amber-400"
              }`}
            />
            <span className="font-bold tracking-[0.08em] tabular-nums">
              {liveClampCollision?.state === "intersect"
                ? `Intersecting ${liveClampCollision.label}`
                : (gcodeCollisionReport?.clampHits ?? 0) > 0
                ? `Clamp Collision · ${gcodeCollisionReport!.clampHits} Hit${gcodeCollisionReport!.clampHits === 1 ? "" : "s"}`
                : `Near ${liveClampCollision!.label} · ${liveClampCollision!.clearanceMm.toFixed(1)}mm`}
            </span>
            {(gcodeCollisionReport?.clampHits ?? 0) > 0 && (
              <>
                <button
                  onClick={() => {
                    const ev = gcodeCollisionReport?.events.find((e) => e.kind === "clamp");
                    if (!ev) return;
                    setGcodePlaying(false);
                    setGcodeIndex(ev.moveIndex);
                    const m = gcodeProgram.moves[ev.moveIndex];
                    if (m && gcodeLayerTraceEnabled) setGcodeActiveLayer(m.layerIndex);
                    setShowCollisionMarkers(true);
                  }}
                  className="px-1.5 py-0.5 rounded border border-red-400/60 bg-red-500/20 hover:bg-red-500/35 text-red-100 text-[8.5px] font-bold"
                >
                  Jump
                </button>
                <button
                  onClick={handleAutoAvoidClamps}
                  className="px-1.5 py-0.5 rounded border border-emerald-400/60 bg-emerald-500/20 hover:bg-emerald-500/35 text-emerald-100 text-[8.5px] font-bold"
                  title="Automatically raise conflicting moves above clamp keep-out envelopes"
                >
                  Auto-Avoid
                </button>
              </>
            )}
            <button
              onClick={() => {
                closeOtherTopPanels();
                setShowTableBay(true);
              }}
              className="px-1.5 py-0.5 rounded border border-white/25 bg-white/10 hover:bg-white/20 text-white text-[8.5px] font-bold"
              title="Change clamp style in Table Bay"
            >
              Clamps
            </button>
          </div>
        )}

      {/* Floating Compact Mach3 DRO Readout Card */}
      {showGcodePreview && showMach3Dro && gcodeProgram && (
        <Mach3DroCard
          program={gcodeProgram}
          activeMove={
            gcodeProgram.moves[
              Math.max(0, Math.min(gcodeProgram.moves.length - 1, Math.round(gcodeIndex)))
            ]
          }
          activeLayerIndex={gcodeActiveLayer}
          layerTraceEnabled={gcodeLayerTraceEnabled}
          feedOverridePct={gcodeFeedOverridePct}
          collisionReport={gcodeCollisionReport}
          showCollisionMarkers={showCollisionMarkers}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          isImported={Boolean(importedGcodeRaw)}
          bottomOffsetClass={dockOpen ? "bottom-[232px]" : "bottom-[58px]"}
          onChangeFeedOverride={(pct) => setGcodeFeedOverridePct(pct)}
          onToggleCollisionMarkers={() => setShowCollisionMarkers((v) => !v)}
          onJumpToCollision={(ev: GcodeCollisionEvent) => {
            setGcodePlaying(false);
            setGcodeIndex(ev.moveIndex);
            const m = gcodeProgram.moves[ev.moveIndex];
            if (m && gcodeLayerTraceEnabled) setGcodeActiveLayer(m.layerIndex);
          }}
          onClose={() => setShowMach3Dro(false)}
        />
      )}

      {/* Floating Sci-Fi Cockpit Spoon Telemetry Card */}
      {tableSetup.showTelemetryHud && (
        <SpoonCockpitTelemetryHUD
          params={design.parameters}
          metrics={fabMetrics}
          cncResult={cncResult}
          cuttingStats={cuttingStats}
          stocks={tableSetup.stocks}
          activeStock={activeStock}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onSelectActiveStock={handleSelectActiveStock}
          onOpenBay={() => {
            setShowCncPanel(false);
            setShowContextHud(false);
            setShowLocalAdvisor(false);
            setShowExportModal(false);
            setShowWhatsNewModal(false);
            updateStress({ showAnalyticsPanel: false });
            setShowTableBay(true);
          }}
          onClose={() =>
            updateTableSetup({ ...tableSetup, showTelemetryHud: false })
          }
        />
      )}

      {/* Permanent Floating Live Cross-Section Blueprint HUD */}
      {tableSetup.showCrossSectionHud && (
        <PermanentCrossSectionHUD
          params={design.parameters}
          topGeometry={design.topGeometry}
          activeStock={activeStock}
          sectionT={tableSetup.crossSectionT}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          bottomOffsetClass={dockOpen ? "bottom-[232px]" : "bottom-[58px]"}
          onChangeSectionT={(t) =>
            updateTableSetup({ ...tableSetup, crossSectionT: t })
          }
          onClose={() =>
            updateTableSetup({ ...tableSetup, showCrossSectionHud: false })
          }
        />
      )}

      {/* Floating Live Spec Sheet HUD (Top / Side / Front / Section A-A + PDF Export) */}
      {showSpecPlate && (
        <FloatingSpecSheetHUD
          designName={design.metadata?.name || design.name || "Spoon Study"}
          params={design.parameters}
          topGeometry={design.topGeometry}
          sectionT={tableSetup.crossSectionT}
          stocks={tableSetup.stocks}
          activeStock={activeStock}
          allLocked={Boolean(tableSetup.lockStocksAndClamps)}
          wood={getWoodStructuralRecord(cncInput.woodId || "wood_walnut")}
          grainAngleDeg={stressConfig.grainAngleDeg || 0}
          cncInput={cncInput}
          cncResult={cncResult}
          fabMetrics={fabMetrics}
          stressSim={stressSim}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onChangeSectionT={(t) =>
            updateTableSetup({ ...tableSetup, crossSectionT: t })
          }
          onToggleLockAll={() => {
            const nextLocked = !tableSetup.lockStocksAndClamps;
            updateTableSetup(
              {
                ...tableSetup,
                lockStocksAndClamps: nextLocked,
              },
              {
                action: nextLocked ? "Lock Stock & Clamps" : "Unlock Stock & Clamps",
                description: nextLocked
                  ? "Position locked against accidental moves"
                  : "Stock & clamps unlocked for positioning",
                category: "snapshot",
              }
            );
          }}
          onClose={() => setShowSpecPlate(false)}
        />
      )}

      {/* Floating Best-Plane Text & Vector Carving Inserter HUD */}
      {isEngravingHudOpen && (
        <EngravingInserterHUD
          params={design.parameters}
          topGeometry={design.topGeometry}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onUpdate={updateHandleCustomization}
          onOpenBatchQueue={() => {
            setEngravingHudOpen(false);
            setBatchModalOpen(true);
          }}
          onClose={() => setEngravingHudOpen(false)}
        />
      )}

      {/* Full-Viewport Spreadsheet Batch Queue & Schematic Production Array Audit */}
      <BatchArrayAuditModal />

      {/* Table Bay Manager (Origin Array Stocks, Per-Stock CNC Bits & Virtual Tools) */}
      {showTableBay && (
        <TableSetupDrawer
          tableSetup={tableSetup}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onChange={updateTableSetup}
          onTriggerToolAction={triggerVirtualToolAction}
          activeToolActions={activeToolActions}
          onOpenBatchExport={() => setShowBatchExportModal(true)}
          onOpenPrecisionLab={(t) => {
            setCncLabTab(t);
            setCncLabOpen(true);
          }}
          onClose={() => setShowTableBay(false)}
        />
      )}

      {/* Master Hanging Hole Opening Toolset (Fillet, Chamfer, Slot/Teardrop & CNC Pocketing) */}
      {showHoleHud && (
        <HangingHoleHUD
          params={design.parameters}
          topGeometry={design.topGeometry}
          midX={spoonMidX}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onChange={(nextHole) =>
            updateParametersBatch(
              {
                hangingHole: nextHole,
                hasHangingHole: nextHole.enabled,
                hangingHoleDiameter: nextHole.diameterMm,
                hangingHoleOffset: nextHole.offsetFromTipMm,
              },
              {
                action: `Hole · ${nextHole.shape.replace("_", " ")} (${nextHole.edgeProfile})`,
                description: `Ø${nextHole.diameterMm}mm · ${nextHole.pocketStyle.replace("_", " ")}`,
                category: "snapshot",
              }
            )
          }
          onOpenCncSim={() => {
            setShowHoleHud(false);
            setShowGcodePreview(true);
            setGcodePlaying(false);
          }}
          onClose={() => setShowHoleHud(false)}
        />
      )}

      {/* Articulated Workshop Lamp & Physical Inverse-Square Lighting Toolset */}
      {showLampHud && (
        <LampLightingHUD
          lampConfig={resolveLampConfig(tableSetup)}
          telemetry={lampTelemetry}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          activeMoodId={activeMoodId}
          onSelectMood={handleSelectMoodPreset}
          onChange={(nextLamp) => {
            setActiveMoodId(null);
            updateTableSetup({ ...tableSetup, lampConfig: nextLamp });
          }}
          onClose={() => setShowLampHud(false)}
        />
      )}

      {/* Batch G54-G59 Multi-Origin G-Code Export Modal */}
      {showBatchExportModal && (
        <BatchGcodeExportModal
          stocks={tableSetup.stocks}
          params={design.parameters}
          topGeometry={design.topGeometry}
          baseCncInput={cncInput}
          initialPostProcessor={gcodePostProcessor}
          initialSequence={gcodeSequence}
          initialFinishStrategy={gcodeFinishStrategy}
          originMode={gcodeOriginMode}
          dustCollector={gcodeDustCollector}
          midX={spoonMidX}
          projectName={design.name || "spoon"}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onRequestExport={(actionLabel, proceed) => {
            if (safetySummary.readyToCut) {
              proceed();
            } else {
              setSafetyGatePending({ actionLabel, proceed });
            }
          }}
          onClose={() => setShowBatchExportModal(false)}
        />
      )}

      {/* Machining Safety Procedures & Pre-Flight Interlock Panel */}
      {showSafetyPanel && (
        <MachiningSafetyHUD
          activeStock={activeStock}
          summary={safetySummary}
          checklist={safetyChecklist}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onToggleCheck={(key) =>
            updateTableSetup({
              ...tableSetup,
              safetyChecklist: {
                ...safetyChecklist,
                [key]: !safetyChecklist[key],
              },
            })
          }
          onResetChecklist={() =>
            updateTableSetup({
              ...tableSetup,
              safetyChecklist: { ...DEFAULT_SAFETY_CHECKLIST },
            })
          }
          onOpenMach3Verify={() => triggerVirtualToolAction("dowel_jig")}
          onClose={() => setShowSafetyPanel(false)}
        />
      )}

      {/* Safety Gate Warning Modal with Explicit Override */}
      {safetyGatePending && (
        <SafetyGateModal
          actionLabel={safetyGatePending.actionLabel}
          originCode={activeStock?.originCode ?? "G54"}
          summary={safetySummary}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onOpenSafety={() => {
            setSafetyGatePending(null);
            closeOtherTopPanels();
            setShowSafetyPanel(true);
          }}
          onOverrideAndProceed={() => {
            const fn = safetyGatePending.proceed;
            setSafetyGatePending(null);
            fn();
          }}
          onCancel={() => setSafetyGatePending(null)}
        />
      )}

      {/* Precision CNC Digital Fabrication Lab (Mach3 Multi-Op, 3D Branch Scanner & Plywood Clamp Generator) */}
      <CncPrecisionLabModal
        isOpen={cncLabOpen}
        initialTab={cncLabTab}
        precision={gcodePrecision}
        program={gcodeProgram}
        sequence={gcodeSequence}
        onChangeSequence={(seq) => {
          setGcodePlaying(false);
          setGcodeSequence(seq);
          setGcodeIndex(0);
          setShowGcodePreview(true);
        }}
        projectName={design.name || "spoon"}
        spoonLengthMm={fabMetrics.overallLengthMm || design.parameters.overallLength || 220}
        spoonWidthMm={fabMetrics.bowlWidthMm || design.parameters.bowlWidth || 46}
        spoonThicknessMm={fabMetrics.handleThicknessMm || 16}
        spoonVolumeCm3={fabMetrics.volumeCm3 || 28}
        woodName={woodFeedSafety.woodName}
        woodDensityGcm3={
          (getWoodStructuralRecord(cncInput.woodId || "wood_walnut").densityKgM3 || 640) / 1000
        }
        isLightStage={isLightStage}
        collisionReport={gcodeCollisionReport}
        onChangePrecision={(next) => {
          setGcodePrecision(next);
          if (next.multiToolMode) {
            setGcodePostProcessor("mach3");
          }
        }}
        onSendScannedStockToTable={(vol, branchP) => {
          const newId = `stock_scan_${Date.now()}`;
          const newStock = {
            id: newId,
            name:
              vol.source === "parametric"
                ? isEsUi
                  ? `Rama Ø${Math.round(vol.recommendedClampDiaMm)}mm`
                  : `Branch Ø${Math.round(vol.recommendedClampDiaMm)}mm`
                : vol.fileName || "3D Scan Stock",
            woodId: cncInput.woodId || "wood_walnut",
            lengthMm: Math.round(vol.lengthMm),
            widthMm: Math.round(vol.widthMm),
            thicknessMm: Math.max(14, Math.round(vol.thicknessMm)),
            offsetX: 0,
            offsetZ: 0,
            rotationDeg: 0,
            isActive: true,
            visible: true,
            originCode: "G54" as const,
            clampStyle: "corner_l" as const,
            clampConfig: {
              plywoodThicknessMm: 18 as const,
              screwInsetMm: 18,
              screwDepthMm: 20,
              includeGusset: true,
              cylindricalBark: true,
            },
            branchScan: {
              source: vol.source,
              fileName: vol.fileName,
              startDiaMm: branchP.startDiaMm,
              midDiaMm: branchP.midDiaMm,
              endDiaMm: branchP.endDiaMm,
              bowMm: branchP.bowMm,
              barkFlatMm: branchP.barkFlatMm,
              spoonOffsetXMm: branchP.spoonOffsetXMm ?? 0,
              spoonOffsetZMm: branchP.spoonOffsetZMm ?? 0,
              spoonRotDeg: branchP.spoonRotDeg ?? 0,
              volumeCm3: vol.volumeCm3,
              surfaceAreaCm2: vol.surfaceAreaCm2,
              fitOk: vol.fitOk,
              minMarginMm: Math.min(vol.minMarginXMm, vol.minMarginWMm, vol.minMarginTMm),
              wastePct: vol.wastePct,
            },
          };
          updateTableSetup({
            ...tableSetup,
            stocks: [
              ...tableSetup.stocks.map((s) => ({ ...s, isActive: false })),
              newStock,
            ],
          });
        }}
        onApplyClampConfigToTable={(cfg) => {
          const active = tableSetup.stocks.find((s) => s.isActive);
          if (active) {
            updateTableSetup({
              ...tableSetup,
              stocks: tableSetup.stocks.map((s) =>
                s.id === active.id
                  ? {
                      ...s,
                      lengthMm: Math.max(100, Math.round(cfg.stockLengthMm)),
                      widthMm: Math.max(40, Math.round(cfg.stockWidthMm)),
                      thicknessMm: Math.max(14, Math.round(cfg.stockThicknessMm)),
                      clampStyle: "corner_l" as const,
                      clampConfig: {
                        plywoodThicknessMm: cfg.plywoodThicknessMm,
                        screwInsetMm: cfg.screwInsetMm,
                        screwDepthMm: cfg.screwDepthMm,
                        includeGusset: cfg.includeGusset,
                        cylindricalBark: cfg.cylindricalBark,
                      },
                    }
                  : s
              ),
            });
          } else {
            updateTableSetup({
              ...tableSetup,
              stocks: [
                ...tableSetup.stocks,
                {
                  id: `stock_lclamp_${Date.now()}`,
                  name: cfg.cylindricalBark
                    ? isEsUi
                      ? `Rama c/ L-Clamp ${cfg.plywoodThicknessMm}mm`
                      : `Bark Stock (${cfg.plywoodThicknessMm}mm L-Clamp)`
                    : isEsUi
                    ? `Stock L-Clamp ${cfg.plywoodThicknessMm}mm`
                    : `Stock (${cfg.plywoodThicknessMm}mm L-Clamp)`,
                  woodId: cncInput.woodId || "wood_walnut",
                  lengthMm: Math.max(100, Math.round(cfg.stockLengthMm)),
                  widthMm: Math.max(40, Math.round(cfg.stockWidthMm)),
                  thicknessMm: Math.max(14, Math.round(cfg.stockThicknessMm)),
                  offsetX: 0,
                  offsetZ: 0,
                  rotationDeg: 0,
                  isActive: true,
                  visible: true,
                  originCode: "G54" as const,
                  clampStyle: "corner_l" as const,
                  clampConfig: {
                    plywoodThicknessMm: cfg.plywoodThicknessMm,
                    screwInsetMm: cfg.screwInsetMm,
                    screwDepthMm: cfg.screwDepthMm,
                    includeGusset: cfg.includeGusset,
                    cylindricalBark: cfg.cylindricalBark,
                  },
                },
              ],
            });
          }
        }}
        onClose={() => setCncLabOpen(false)}
      />

      {/* Live Toolbox Perimeter Readout Strip (shows active CNC tool & spoon quick-access menus around the table) */}
      {showToolboxStrip && !showGcodePreview && !showBatchExportModal && (
        <div
          className={`hidden md:flex fixed left-3 ${dockOpen ? "bottom-[232px]" : "bottom-[60px]"} z-10 items-center gap-2 px-2.5 py-1.5 rounded-lg border font-mono text-[8.5px] tabular-nums transition-all duration-150 ${
            isLightStage
              ? "bg-[#f6f1ea]/92 border-[#3b312d]/14 text-[#2d2522]"
              : "bg-[#08101c]/90 border-amber-400/25 text-slate-200"
          }`}
        >
          <button
            onClick={() => setShowTableBay(true)}
            className="text-left hover:opacity-100 opacity-90 transition-opacity"
            title={isEsUi ? "Configurar fresa CNC, madera y prensas" : "Click to configure active CNC tool, stock & clamps"}
          >
            <div className={`text-[7px] uppercase font-bold ${isLightStage ? "text-[#8a5b3c]" : "text-amber-300/90"}`}>
              {isEsUi ? "Caja" : "Toolbox"} · {(cncInput.toolType || "end_mill").replace("_", " ")}
            </div>
            <div className="font-bold">
              Ø{(cncInput.toolDiameterMm || 3.175).toFixed(2)}mm · {cncInput.flutes || 2}F · {cncInput.rpm || 16000} RPM · {cncInput.feedMmMin || 1200} mm/min
            </div>
          </button>
          <span className="h-5 w-px bg-current/15" />
          <div className="flex items-center gap-1">
            {(
              [
                { label: isEsUi ? "Madera" : "Stock", onClick: () => openSmartTagMenuRef.current("stock") },
                { label: isEsUi ? "Prensas" : "Clamps", onClick: () => openSmartTagMenuRef.current("clamp") },
                { label: isEsUi ? "Orificio" : "Hole", onClick: () => openSmartTagMenuRef.current("hole") },
                { label: isEsUi ? "Patrón" : "Pattern", onClick: () => openSmartTagMenuRef.current("pattern") },
                { label: isEsUi ? "Texto" : "Text", onClick: () => openSmartTagMenuRef.current("engraving") },
                { label: isEsUi ? "Bordes" : "Edges", onClick: () => openSmartTagMenuRef.current("edge") },
                { label: isEsUi ? "Mach3 Lab" : "Mach3 Lab", onClick: () => { setCncLabTab("cam"); setCncLabOpen(true); } },
                { label: isEsUi ? "Rama 3D" : "Scan 3D", onClick: () => { setCncLabTab("scanner"); setCncLabOpen(true); } },
                { label: isEsUi ? "Triplay" : "Ply Clamps", onClick: () => { setCncLabTab("clamps"); setCncLabOpen(true); } },
              ] as const
            ).map((q) => (
              <button
                key={q.label}
                onClick={q.onClick}
                className={`px-1.5 py-0.5 rounded text-[7.5px] font-bold uppercase transition-colors ${
                  isLightStage
                    ? "bg-black/[0.05] hover:bg-black/[0.12]"
                    : "bg-white/[0.07] hover:bg-white/[0.16]"
                }`}
              >
                {q.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Emergent Interactive Tag on Hover (Spoon, Edges, Hole, Patterns, Text, Clamps, Stock, Tools, Lamp) */}
      {hoveredTableItem && (
        <div
          className={`fixed z-40 pointer-events-none px-2.5 py-1.5 rounded-lg border font-mono max-w-[265px] ${
            isLightStage
              ? "bg-[#faf7f2]/96 border-[#3b312d]/22 text-[#241c18] shadow-lg"
              : "bg-[#060d18]/95 border-amber-400/45 text-slate-100 shadow-xl"
          }`}
          style={{
            left: Math.min(window.innerWidth - 280, hoveredTableItem.x + 14),
            top: Math.max(12, hoveredTableItem.y - 54),
          }}
        >
          <div className="flex items-center justify-between gap-2">
            {hoveredTableItem.category && (
              <span
                className={`text-[7px] font-bold uppercase tracking-[0.12em] px-1 py-0.5 rounded ${
                  hoveredTableItem.category === "CLAMP" && woodFeedSafety.clampHitCount > 0
                    ? "bg-red-600 text-white"
                    : isLightStage
                    ? "bg-[#3b312d]/10 text-[#6e462d]"
                    : "bg-amber-400/18 text-amber-200"
                }`}
              >
                {hoveredTableItem.category}
              </span>
            )}
            {hoveredTableItem.actionLabel && (
              <span className={`text-[7px] uppercase tracking-wider ${isLightStage ? "text-slate-500" : "text-cyan-300/80"}`}>
                {hoveredTableItem.actionLabel} ↗
              </span>
            )}
          </div>
          <div className="text-[9.5px] font-bold uppercase tracking-[0.06em] leading-tight mt-0.5">
            {hoveredTableItem.label}
          </div>
          <div className={`text-[8px] leading-snug mt-0.5 tabular-nums ${isLightStage ? "text-slate-600" : "text-slate-300/85"}`}>
            {hoveredTableItem.hint}
          </div>
        </div>
      )}

      {/* 3D Architectural Annotation Toolset (Volume, Mass, Stock Waste & Custom Pins) */}
      {showAnnotations && (
        <Annotations3DOverlay
          projected={projectedAnnotations}
          metrics={fabMetrics}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          bottomOffsetClass={dockOpen ? "bottom-[232px]" : "bottom-[58px]"}
          categoryFilter={annotationCatFilter}
          onToggleCategory={(cat) =>
            setAnnotationCatFilter((prev) => ({ ...prev, [cat]: !prev[cat] }))
          }
          onAddCustom={(title, note) => {
            const safeTitle = sanitizePlainText(title, 48) || "Note";
            const safeNote = sanitizePlainText(note, 110) || "Shop Note";
            const bb = spoonBboxRef.current;
            const offsetIdx = customAnnotations.length;
            setCustomAnnotations((prev) => [
              ...prev,
              {
                id: `ann_custom_${Date.now()}`,
                title: safeTitle,
                primaryValue: safeNote,
                detail: `${fabMetrics.woodName} · ${fabMetrics.volumeCm3} cm³`,
                category: "custom",
                anchor: {
                  x: bb ? (bb.minX + bb.maxX) * 0.5 + (offsetIdx % 3 - 1) * 28 : 0,
                  y: bb ? bb.maxY * 0.4 + 3 : 6,
                  z: 0,
                },
                offsetPx: { x: (offsetIdx % 2 === 0 ? -1 : 1) * 70, y: -42 - (offsetIdx % 3) * 28 },
                enabled: true,
              },
            ]);
          }}
          onDeleteCustom={(id) =>
            setCustomAnnotations((prev) => prev.filter((a) => a.id !== id))
          }
          onClose={() => setShowAnnotations(false)}
        />
      )}

      {/* Watertight STL / OBJ / 3MF & CNC Shop Pack Export Panel */}
      {showExportModal && (
        <Export3DShopPackModal
          projectName={design.metadata?.name || design.name || "Spoon"}
          meshStats={exportMeshStats}
          fabMetrics={fabMetrics}
          grainStrength={evaluateHankinsonStrength(
            getWoodStructuralRecord(cncInput.woodId || "wood_walnut"),
            stressConfig.grainAngleDeg || 0
          )}
          hasPatternRelief={activePatternReliefGeosRef.current.length > 0}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onExportStl={() => {
            if (!activeSpoonGeoRef.current) return;
            downloadBinaryStl(activeSpoonGeoRef.current, design.name || "spoon");
          }}
          onExportObj={(includeRelief) => {
            if (!activeSpoonGeoRef.current) return;
            downloadObjFile(
              activeSpoonGeoRef.current,
              design.name || "spoon",
              includeRelief ? activePatternReliefGeosRef.current : []
            );
          }}
          onExport3mf={async () => {
            if (!activeSpoonGeoRef.current) return;
            const wood = getWoodStructuralRecord(cncInput.woodId || "wood_walnut");
            await download3mfFile(activeSpoonGeoRef.current, wood.swatchHex, design.name || "spoon");
          }}
          onExportShopPack={async (includeRelief) => {
            if (!activeSpoonGeoRef.current) return;
            await downloadCncShopPackZip({
              design,
              geometry: activeSpoonGeoRef.current,
              patternReliefGeos: includeRelief ? activePatternReliefGeosRef.current : [],
              cncInput,
              cncResult,
              fabMetrics,
              grainAngleDeg: stressConfig.grainAngleDeg || 0,
              midX: spoonMidX,
            });
          }}
          onExportTechnicalPdf={handleExportTechnicalPdf}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {/* Compact What's New Changelog Panel */}
      {showWhatsNewModal && (
        <WhatsNewModal
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onClose={() => setShowWhatsNewModal(false)}
        />
      )}

      {/* First-Time Maker Quick Guide & Keyboard Shortcuts Modal */}
      {showQuickGuide && (
        <QuickWalkthroughModal
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onClose={() => setShowQuickGuide(false)}
          onJumpToTab={(tab) => {
            setDockTab(tab);
            setDockOpen(true);
            if (tab === "stress") {
              setReviewMode("pbr");
              setSurfaceOpacity((op) => (op < 0.85 ? 1 : op));
              updateStress({ woodStressOverlay: true, showGrainFlow: true });
            }
          }}
          onOpenBay={() => {
            closeOtherTopPanels();
            setShowTableBay(true);
          }}
        />
      )}

      {/* 100% Local Zero-Token Woodcraft Fabrication Advisor */}
      {showLocalAdvisor && (() => {
        const advisorInput: LocalAdvisorInput = {
          params: design.parameters,
          cncInput,
          cncResult,
          fabMetrics,
          grainAngleDeg: stressConfig.grainAngleDeg || 0,
          triangles: meshStats.triangles,
          remesh: sculpt.remesh,
          cncTabs: design.parameters.cncTabs,
        };
        const recs = runLocalFabricationAdvisor(advisorInput);
        const handleFix = (key: NonNullable<AdvisorRecommendation["actionKey"]>) => {
          const curR = sculpt.remesh ?? {
            mode: "uniform" as RemeshMode,
            segmentsX: 96,
            segmentsRadial: 44,
            smoothPasses: 0,
          };
          if (key === "enable_tabs") {
            updateParametersBatch({
              cncTabs: {
                enabled: true,
                count: 4,
                widthMm: 6.5,
                heightMm: 2.8,
                style: "ramped_3d",
                offsetShiftPct: 0,
              },
            });
          } else if (key === "add_fillet") {
            updateSculptState({
              remesh: { ...curR, edgeProfile: "fillet", edgeBevelMm: 1.4, showEdgeSeam: true },
            });
          } else if (key === "enable_topomesh") {
            updateSculptState({
              remesh: { ...curR, topoOverlay: true, topoBandCount: 14 },
            });
          } else if (key === "reset_grain") {
            updateStress({ grainAngleDeg: 0, showGrainFlow: true });
          } else if (key === "auto_adaptive_mesh") {
            updateSculptState({
              remesh: {
                ...curR,
                mode: "adaptive",
                segmentsX: 128,
                segmentsRadial: 52,
                smoothPasses: 2,
              },
            });
          }
        };
        return (
          <LocalFabricationAssistantHUD
            advisorInput={advisorInput}
            recommendations={recs}
            isLightStage={isLightStage}
            isWarmMineral={isWarmMineral}
            onApplyQuickFix={handleFix}
            onClose={() => setShowLocalAdvisor(false)}
          />
        );
      })()}
      {/* Smart Virtual Woodcraft Context Insights Drawer (Climate EMC, Balance, Timber) */}
      {showContextHud && (
        <SmartWoodcraftContextHUD
          insights={woodcraftInsights}
          workshopEnv={workshopEnv}
          backdropMode={backdropMode}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          showBenchProps={showBenchProps}
          onChangeWorkshopEnv={(patch) =>
            setWorkshopEnv((prev) => ({ ...prev, ...patch }))
          }
          onSelectBackdropMode={setBackdropMode}
          onToggleBenchProps={() => setShowBenchProps((v) => !v)}
          onSelectWoodSpecies={(id) => {
            updateCnc({ woodId: id });
            if (onSelectRenderStyle && id !== "wood_beech" && id !== "wood_ebony") {
              onSelectRenderStyle(id as WoodFinish);
            }
          }}
          onRunAction={handleContextAction}
          onClose={() => setShowContextHud(false)}
        />
      )}
      {/* Blender-Inspired Viewport Resolution & Color Management Popover */}
      {showViewportQuality && (
        <ViewportQualityPopover
          config={viewportQuality}
          bufferWidth={bufferInfo.w}
          bufferHeight={bufferInfo.h}
          effectiveDpr={bufferInfo.dpr}
          isSoftwareGl={isSoftwareGlRef.current}
          isLightStage={isLightStage}
          isWarmMineral={isWarmMineral}
          onChange={(patch) => setViewportQuality((prev) => ({ ...prev, ...patch }))}
          onApplyPreset={(presetId: Exclude<ViewportQualityPresetId, "custom">) => {
            const preset = VIEWPORT_QUALITY_PRESETS[presetId];
            setViewportQuality((prev) => ({
              ...prev,
              ...preset.config,
              preset: presetId,
            }));
          }}
          onClose={() => setShowViewportQuality(false)}
        />
      )}
    </div>
  );
};
