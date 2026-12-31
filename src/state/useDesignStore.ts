import { create } from "zustand";
import {
  AICommandResponse,
  ControlPoint,
  DesignOperation,
  DesignParameters,
  DesignState,
  DimensionItem,
  DisplaySettings,
  GeometryPath,
  HandleCustomization,
  HolePerforationItem,
  Point2D,
  Point3D,
  ProductCategory,
  ServiceLevel,
  ToolMode,
  UnitType,
  ViewMode,
  WoodFinish,
  SpoonConcavityDefinition,
  SurfacePatternConfig,
  SculptState,
  SubdividingPlane,
  SculptControlPoint3D,
} from "../types/design";
import { BatchSpoonItem } from "../types/batch";
import { UTENSIL_PRESETS, getPresetById } from "../presets/utensilPresets";
import { applySymmetryToPoint, generateParametricUtensilGeometry } from "../geometry/bezier";
import { generateAutoDimensions } from "../dimensions/dimensionEngine";
import { computeDesignStats } from "../stats/statsEngine";
import { saveDesignToDb, saveDraftToDb } from "../storage/indexedDb";
import { ambientAudio } from "../utils/ambientCompanionAudio";
import {
  getDefaultSpoonConcavity,
  calculateConcavityVolumetricStats,
} from "../geometry/spoonConcavity";
import { getDefaultSurfacePattern } from "../geometry/surfacePatternEngine";
import { getDefaultSculptState } from "../geometry/sculptMeshEngine";
import {
  autoFitCarvingToPlane,
  DEFAULT_HANDLE_CUSTOMIZATION,
  findBestCarvingPlane,
} from "../geometry/engravingPlaneEngine";

function createInitialDesign(presetId = "preset_classic_spoon"): DesignState {
  const preset = getPresetById(presetId);
  const params: DesignParameters = { ...preset.parameters };
  if (!params.spoonConcavity) {
    params.spoonConcavity = getDefaultSpoonConcavity(params);
  }
  if (!params.surfacePattern) {
    params.surfacePattern = getDefaultSurfacePattern(4072);
  }
  if (!params.sculptState) {
    params.sculptState = getDefaultSculptState();
  }
  const { topGeometry, frontGeometry } = generateParametricUtensilGeometry(params);
  const { stats, manufacturing } = computeDesignStats(params);
  const autoDims = generateAutoDimensions(params, topGeometry, frontGeometry);

  const year = new Date().getFullYear();
  const randomId = Math.floor(1000 + Math.random() * 9000);

  return {
    id: `SPN-${year}-${randomId}`,
    version: 1,
    name: preset.name,
    presetId: preset.id,
    category: preset.category,
    units: preset.defaultUnits,
    parameters: params,
    topGeometry,
    frontGeometry,
    transforms: {
      position: { x: 0, y: 0, z: 0 },
      rotation: { x: 0, y: 0, z: 0 },
      scale: { x: 1, y: 1, z: 1 },
    },
    gridSettings: {
      visible: true,
      spacing: 10,
      subdivisions: 5,
      snap: true,
    },
    snapSettings: {
      enabled: true,
      mode: "grid",
      tolerance: 10,
    },
    dimensions: autoDims,
    displaySettings: {
      viewMode: "2.5d",
      renderStyle: "wood_walnut",
      showDimensions: true,
      showGrid: true,
      showAxes: true,
      showSymmetryAxis: true,
      showHandles: true,
      showControlPoints: true,
      showBoundingBox: false,
      showCrossSections: false,
      highPerformanceMode: false,
      showPressureAnalysis: false,
      pressureAnalysisLoadN: 20,
      pressureLoadPosition: "bowl_center",
      pressureDisplayMode: "both",
    },
    designStats: stats,
    manufacturingMetadata: manufacturing,
    customerMetadata: {},
    status: "DRAFT",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
}

export type HistoryCategory =
  | "base"
  | "preset"
  | "vector"
  | "pattern"
  | "sculpt"
  | "concavity"
  | "ai"
  | "snapshot";

export interface DesignHistoryEntry {
  id: string;
  parentId: string | null;
  branchName: string;
  category: HistoryCategory;
  isBase?: boolean;
  coalesceKey?: string;
  createdAtMs: number;
  timestamp: string;
  action: string;
  description: string;
  design: DesignState;
}

interface DesignStoreState {
  design: DesignState;
  undoStack: DesignState[];
  redoStack: DesignState[];
  historyEntries: DesignHistoryEntry[];
  historyIndex: number;
  activeHistoryNodeId: string;
  compareHistoryNodeId: string | null;
  compareMode: "overlay" | "side_by_side";
  historyBranchCounter: number;
  isHistoryTreeOpen: boolean;
  isEngravingHudOpen: boolean;
  isBatchModalOpen: boolean;
  batchQueue: BatchSpoonItem[];
  batchName: string;
  batchOriginNodeId: string | null;
  activeBatchItemId: string | null;
  activeTool: ToolMode;
  activePointId: string | null;
  activeHandleType: "point" | "in" | "out" | null;
  selectedComponent: "all" | "bowl" | "neck" | "handle";
  zoomLevel: number;
  panOffset: Point2D;

  // Modals & UI overlays
  isPresetModalOpen: boolean;
  isAiModalOpen: boolean;
  isLibraryModalOpen: boolean;
  isQuoteModalOpen: boolean;
  isExportModalOpen: boolean;
  isAdminModalOpen: boolean;
  isEmailPreviewOpen: boolean;
  isHistoryModalOpen: boolean;
  saveToastMessage: string | null;
  lastSentEmail: any | null;
  aiPreview: AICommandResponse | null;
  aiPromptText: string;
  isAiLoading: boolean;

  // Actions
  setDesign: (design: DesignState) => void;
  loadPreset: (presetId: string) => void;
  updateParameter: (key: keyof DesignParameters, value: any) => void;
  updateParametersBatch: (
    newParams: Partial<DesignParameters>,
    meta?: {
      action?: string;
      description?: string;
      category?: HistoryCategory;
      coalesceKey?: string;
    }
  ) => void;
  updateControlPoint: (
    pointId: string,
    newX: number,
    newY: number,
    newHandleIn?: Point2D,
    newHandleOut?: Point2D
  ) => void;
  addFreeControlPoint: (x: number, y: number, name?: string) => void;
  deleteControlPoint: (pointId: string) => void;
  setUnits: (units: UnitType) => void;
  setViewMode: (mode: ViewMode) => void;
  setRenderStyle: (style: WoodFinish) => void;
  setToolMode: (tool: ToolMode) => void;
  setActivePointId: (id: string | null, handleType?: "point" | "in" | "out" | null) => void;
  setSelectedComponent: (comp: "all" | "bowl" | "neck" | "handle") => void;

  toggleGrid: () => void;
  setGridSpacing: (spacing: number) => void;
  toggleSnap: () => void;
  setSnapMode: (mode: any) => void;
  toggleDimensions: () => void;
  toggleSymmetry: () => void;
  toggleHandles: () => void;
  toggleHighPerformance: () => void;
  setHighPerformance: (enabled: boolean) => void;
  updateDisplaySettings: (settings: Partial<DisplaySettings>) => void;

  // Viewport navigation
  setZoom: (zoom: number) => void;
  setPan: (pan: Point2D) => void;
  resetViewport: () => void;
  fitToScreen: () => void;
  autoFocusSpoon: () => void;
  centerFocusSpoon: () => void;
  updateSpoonDimension: (axis: "x" | "y" | "z", value: number, lockRatio?: boolean) => void;
  fitToMachineBed: (maxL?: number, maxW?: number, maxT?: number) => void;

  // Undo / Redo & Branching Action History Tree
  pushHistory: (action?: string, description?: string, category?: HistoryCategory) => void;
  recordActionNode: (
    nextDesign: DesignState,
    action: string,
    description: string,
    category: HistoryCategory,
    coalesceKey?: string
  ) => void;
  captureSnapshot: (label?: string) => void;
  jumpToHistoryNode: (nodeId: string) => void;
  setCompareHistoryNodeId: (nodeId: string | null) => void;
  setCompareMode: (mode: "overlay" | "side_by_side") => void;
  forkBranchFromNode: (nodeId: string, branchName?: string) => void;
  resetToBaseNode: () => void;
  setHistoryTreeOpen: (open: boolean) => void;
  setEngravingHudOpen: (open: boolean) => void;
  setBatchModalOpen: (open: boolean) => void;
  setBatchQueue: (items: BatchSpoonItem[], name: string, originNodeId: string) => void;
  updateBatchItem: (id: string, patch: Partial<BatchSpoonItem>) => void;
  autoFitBatchQueue: (topGeometry?: GeometryPath) => number;
  reorderBatchItem: (id: string, direction: "up" | "down") => void;
  removeBatchItem: (id: string) => void;
  loadBatchItemToLab: (id: string) => void;
  undo: () => void;
  redo: () => void;
  jumpToHistoryEntry: (index: number) => void;

  // Transformations
  translateGeometry: (dx: number, dy: number) => void;
  scaleGeometry: (factorX: number, factorY: number) => void;
  rotateGeometry: (angleDeg: number) => void;

  // AI assistant actions
  setAiModalOpen: (open: boolean) => void;
  setAiPromptText: (text: string) => void;
  setAiPreview: (preview: AICommandResponse | null) => void;
  setIsAiLoading: (loading: boolean) => void;
  applyAiOperations: (operations: DesignOperation[]) => void;

  // Modals toggles
  setPresetModalOpen: (open: boolean) => void;
  setLibraryModalOpen: (open: boolean) => void;
  setQuoteModalOpen: (open: boolean) => void;
  setExportModalOpen: (open: boolean) => void;
  setAdminModalOpen: (open: boolean) => void;
  setHistoryModalOpen: (open: boolean) => void;
  setEmailPreviewOpen: (open: boolean, emailData?: any) => void;
  setSaveToastMessage: (msg: string | null) => void;
  setHolesModalOpen: (open: boolean) => void;
  setCustomizationModalOpen: (open: boolean) => void;
  setAuthModalOpen: (open: boolean) => void;
  setDesignLogModalOpen: (open: boolean) => void;
  isHolesModalOpen: boolean;
  isCustomizationModalOpen: boolean;
  isTutorialModalOpen: boolean;
  isAuthModalOpen: boolean;
  isDesignLogModalOpen: boolean;
  isDataDashboardOpen: boolean;
  isSciFiQrOpen: boolean;
  setTutorialModalOpen: (open: boolean) => void;
  setDataDashboardOpen: (open: boolean) => void;
  setSciFiQrOpen: (open: boolean) => void;
  isPremiumModalOpen: boolean;
  setPremiumModalOpen: (open: boolean) => void;
  isAssistantModalOpen: boolean;
  setAssistantModalOpen: (open: boolean) => void;
  isPdfModalOpen: boolean;
  setPdfModalOpen: (open: boolean) => void;
  isPatternPanelOpen: boolean;
  setPatternPanelOpen: (open: boolean) => void;
  isPipelineHelperOpen: boolean;
  setPipelineHelperOpen: (open: boolean) => void;
  pipelineJumpRequest: { target: "stock" | "sculpt" | "sim" | "cam"; nonce: number } | null;
  requestPipelineJump: (target: "stock" | "sculpt" | "sim" | "cam") => void;

  // Parametric Surface Patterns (Parallel & Contour Iso Line Textures)
  updateSurfacePattern: (updates: Partial<SurfacePatternConfig>) => void;
  randomizePatternSeed: () => void;

  // Direct 3D Sculpt & Subdividing Planes
  updateSculptState: (updates: Partial<SculptState>) => void;
  updateSubdividingPlane: (planeId: string, updates: Partial<SubdividingPlane>) => void;
  addSubdividingPlane: (positionT?: number) => void;
  deleteSubdividingPlane: (planeId: string) => void;
  updateSculptControlPoint: (cpId: string, updates: Partial<SculptControlPoint3D>) => void;
  resetSculptState: () => void;

  // Pressure-Point & Durability Heatmap Analysis
  togglePressureAnalysis: () => void;
  setPressureAnalysisLoad: (loadN: number) => void;
  setPressureLoadPosition: (pos: "bowl_tip" | "bowl_center" | "bowl_rim") => void;
  setPressureDisplayMode: (mode: "heatmap" | "contours" | "both") => void;

  // Custom Perforations & Handle Customization
  updateHandleCustomization: (customization: Partial<HandleCustomization>) => void;
  setCustomPerforations: (perforations: HolePerforationItem[]) => void;
  addCustomPerforation: (item: HolePerforationItem) => void;
  updateCustomPerforation: (id: string, updates: Partial<HolePerforationItem>) => void;
  deleteCustomPerforation: (id: string) => void;
  eraseAllHoles: () => void;
  eraseSpecificHoles: (type: "all" | "hanging" | "slots" | "perforations") => void;

  // Spoon Concavity & Ovoid Cutter Toolset
  isConcavityPanelOpen: boolean;
  setConcavityPanelOpen: (open: boolean) => void;
  toggleConcavityPanel: () => void;
  updateSpoonConcavity: (updates: Partial<SpoonConcavityDefinition>) => void;
  autoFitConcavityToBowl: () => void;
  resetSpoonConcavityToDefault: () => void;

  // Storage
  saveCurrentDesign: (customName?: string) => Promise<void>;
  setDesignName: (name: string) => void;
  createNewDesign: () => void;
  duplicateCurrentDesign: () => void;
}

export const useDesignStore = create<DesignStoreState>((set, get) => {
  const nowMs = Date.now();
  const baseDesign = createInitialDesign("preset_classic_spoon");
  baseDesign.displaySettings = {
    ...baseDesign.displaySettings,
    viewMode: "2.5d",
    renderStyle: "wood_walnut",
  };
  baseDesign.parameters = {
    ...baseDesign.parameters,
    surfacePattern: {
      ...getDefaultSurfacePattern(4072),
      enabled: false,
      mode: "none",
    },
  };

  // Node 2: Ergonomic Neck Lift on main
  const sculptedParams: DesignParameters = {
    ...baseDesign.parameters,
    bowlDepth: 16,
    curvature: 72,
    sculptState: {
      ...getDefaultSculptState(),
      planes: getDefaultSculptState().planes.map((p) =>
        p.id === "plane_neck"
          ? { ...p, pullPushMm: 3.5, pinchFactor: 0.92 }
          : p.id === "plane_handle"
          ? { ...p, pullPushMm: -1.5, thicknessScale: 1.08 }
          : p
      ),
    },
  };
  const sculptedGeo = generateParametricUtensilGeometry(sculptedParams);
  const sculptedStats = computeDesignStats(sculptedParams, "wood_walnut");
  const sculptedDesign: DesignState = {
    ...JSON.parse(JSON.stringify(baseDesign)),
    name: "BioSculpt Classic Spoon",
    version: 2,
    parameters: sculptedParams,
    topGeometry: sculptedGeo.topGeometry,
    frontGeometry: sculptedGeo.frontGeometry,
    dimensions: generateAutoDimensions(sculptedParams, sculptedGeo.topGeometry, sculptedGeo.frontGeometry),
    designStats: sculptedStats.stats,
    manufacturingMetadata: sculptedStats.manufacturing,
    status: "CUSTOMIZED",
  };

  // Node 3 (ACTIVE LAUNCH EXAMPLE): Carved Hybrid Relief on main
  const heroParams: DesignParameters = {
    ...sculptedParams,
    surfacePattern: {
      ...getDefaultSurfacePattern(4072),
      enabled: true,
      mode: "hybrid",
      zone: "full",
      parallelSpacingMm: 3.6,
      parallelAngleDeg: 16,
      parallelWaveAmpMm: 1.3,
      isoRingCount: 7,
    },
  };
  const heroDesign: DesignState = {
    ...JSON.parse(JSON.stringify(sculptedDesign)),
    name: "BioSculpt Hybrid · #4072",
    version: 3,
    parameters: heroParams,
  };

  // Node 4 (branch-2 alternate): Pinched Organic Growth variant in Cherry
  const altParams: DesignParameters = {
    ...sculptedParams,
    bowlWidth: 50,
    bowlDepth: 19,
    neckWidth: 9,
    sculptState: {
      ...getDefaultSculptState(),
      planes: getDefaultSculptState().planes.map((p) =>
        p.id === "plane_neck"
          ? { ...p, pullPushMm: 5.0, pinchFactor: 0.82 }
          : p.id === "plane_bowl"
          ? { ...p, pinchFactor: 1.08 }
          : p
      ),
    },
    surfacePattern: {
      ...getDefaultSurfacePattern(8821),
      enabled: true,
      mode: "contour_iso",
      zone: "full",
      isoRingCount: 9,
    },
  };
  const altGeo = generateParametricUtensilGeometry(altParams);
  const altStats = computeDesignStats(altParams, "wood_cherry");
  const altDesign: DesignState = {
    ...JSON.parse(JSON.stringify(sculptedDesign)),
    name: "Contour Iso Alt · #8821",
    version: 4,
    displaySettings: {
      ...sculptedDesign.displaySettings,
      renderStyle: "wood_cherry",
    },
    parameters: altParams,
    topGeometry: altGeo.topGeometry,
    frontGeometry: altGeo.frontGeometry,
    dimensions: generateAutoDimensions(altParams, altGeo.topGeometry, altGeo.frontGeometry),
    designStats: altStats.stats,
    manufacturingMetadata: altStats.manufacturing,
    status: "CUSTOMIZED",
  };

  const baseId = `hist_base_${nowMs}`;
  const sculptId = `hist_sculpt_${nowMs + 1}`;
  const heroId = `hist_hero_${nowMs + 2}`;
  const altId = `hist_alt_${nowMs + 3}`;

  const makeTimestamp = () =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });

  const initialHistoryEntries: DesignHistoryEntry[] = [
    {
      id: heroId,
      parentId: sculptId,
      branchName: "main",
      category: "pattern",
      createdAtMs: nowMs + 2,
      timestamp: makeTimestamp(),
      action: "Hybrid Relief #4072",
      description: "Parallel contours + organic growth carved on walnut",
      design: JSON.parse(JSON.stringify(heroDesign)),
    },
    {
      id: altId,
      parentId: sculptId,
      branchName: "branch-2",
      category: "pattern",
      createdAtMs: nowMs + 3,
      timestamp: makeTimestamp(),
      action: "Growth Alt #8821",
      description: "Pinched neck · deep bowl · cherry finish",
      design: JSON.parse(JSON.stringify(altDesign)),
    },
    {
      id: sculptId,
      parentId: baseId,
      branchName: "main",
      category: "sculpt",
      createdAtMs: nowMs + 1,
      timestamp: makeTimestamp(),
      action: "Ergonomic Neck Lift",
      description: "Raised neck +3.5mm · narrowed waist 92%",
      design: JSON.parse(JSON.stringify(sculptedDesign)),
    },
    {
      id: baseId,
      parentId: null,
      branchName: "main",
      category: "base",
      isBase: true,
      createdAtMs: nowMs,
      timestamp: makeTimestamp(),
      action: "Base Spoon",
      description: `Root model: ${baseDesign.name}`,
      design: JSON.parse(JSON.stringify(baseDesign)),
    },
  ];

  return {
    design: heroDesign,
    undoStack: [sculptedDesign, baseDesign],
    redoStack: [],
    historyEntries: initialHistoryEntries,
    historyIndex: 0,
    activeHistoryNodeId: heroId,
    compareHistoryNodeId: null,
    compareMode: "overlay",
    historyBranchCounter: 2,
    isHistoryTreeOpen: true,
    isEngravingHudOpen: false,
    isBatchModalOpen: false,
    batchQueue: [],
    batchName: "Production Batch",
    batchOriginNodeId: null,
    activeBatchItemId: null,
    activeTool: "select",
    activePointId: null,
    activeHandleType: null,
    selectedComponent: "all",
    zoomLevel: 1.2,
    panOffset: { x: 80, y: 0 },

    isPresetModalOpen: false,
    isAiModalOpen: false,
    isLibraryModalOpen: false,
    isQuoteModalOpen: false,
    isExportModalOpen: false,
    isAdminModalOpen: false,
    isHistoryModalOpen: false,
    saveToastMessage: null,
    isHolesModalOpen: false,
    isCustomizationModalOpen: false,
    isTutorialModalOpen: false,
    isAuthModalOpen: false,
    isDesignLogModalOpen: false,
    isDataDashboardOpen: false,
    isSciFiQrOpen: false,
    isPremiumModalOpen: false,
    isAssistantModalOpen: false,
    isPdfModalOpen: false,
    isPatternPanelOpen: false,
    isPipelineHelperOpen: true,
    pipelineJumpRequest: null,
    requestPipelineJump: (target: "stock" | "sculpt" | "sim" | "cam") => {
      const prev = get().pipelineJumpRequest?.nonce ?? 0;
      const curView = get().design.displaySettings.viewMode;
      if (curView !== "2.5d") {
        get().setViewMode("2.5d");
      }
      set({ pipelineJumpRequest: { target, nonce: prev + 1 } });
    },
    isEmailPreviewOpen: false,
    lastSentEmail: null,
    aiPreview: null,
    aiPromptText: "",
    isAiLoading: false,

    recordActionNode: (
      nextDesign: DesignState,
      action: string,
      description: string,
      category: HistoryCategory,
      coalesceKey?: string
    ) => {
      const { historyEntries, activeHistoryNodeId, historyBranchCounter } = get();
      const now = Date.now();
      const cloned: DesignState = JSON.parse(JSON.stringify(nextDesign));
      const activeNode = historyEntries.find((e) => e.id === activeHistoryNodeId);

      // Coalesce rapid slider/drag tweaks on the same active non-base node
      if (
        coalesceKey &&
        activeNode &&
        !activeNode.isBase &&
        activeNode.coalesceKey === coalesceKey &&
        now - activeNode.createdAtMs < 950
      ) {
        const updatedEntries = historyEntries.map((entry) =>
          entry.id === activeNode.id
            ? {
                ...entry,
                action,
                description,
                createdAtMs: now,
                timestamp: makeTimestamp(),
                design: cloned,
              }
            : entry
        );
        const idx = updatedEntries.findIndex((e) => e.id === activeNode.id);
        set({
          historyEntries: updatedEntries,
          historyIndex: idx >= 0 ? idx : 0,
        });
        return;
      }

      const parentId = activeNode ? activeNode.id : historyEntries[historyEntries.length - 1]?.id ?? null;
      const hasExistingChild = parentId
        ? historyEntries.some((e) => e.parentId === parentId)
        : false;
      const nextBranchCounter = hasExistingChild ? historyBranchCounter + 1 : historyBranchCounter;
      const branchName = hasExistingChild
        ? `branch-${nextBranchCounter}`
        : activeNode?.branchName || "main";

      const newNode: DesignHistoryEntry = {
        id: `hist_${now}_${Math.floor(Math.random() * 1000)}`,
        parentId,
        branchName,
        category,
        coalesceKey,
        createdAtMs: now,
        timestamp: makeTimestamp(),
        action,
        description,
        design: cloned,
      };

      // Always keep the root base node even if pruning older entries
      const baseNodes = historyEntries.filter((e) => e.isBase);
      const nonBase = historyEntries.filter((e) => !e.isBase).slice(0, 58);
      const nextEntries = [newNode, ...nonBase, ...baseNodes];

      set({
        historyEntries: nextEntries,
        historyIndex: 0,
        activeHistoryNodeId: newNode.id,
        historyBranchCounter: nextBranchCounter,
      });
    },

    captureSnapshot: (label?: string) => {
      const { design, recordActionNode } = get();
      const title = label?.trim() || `Snapshot v${design.version}`;
      recordActionNode(
        design,
        title,
        `${design.name} · ${design.parameters.overallLength}mm`,
        "snapshot"
      );
      set({ saveToastMessage: `Pinned branch snapshot: ${title}` });
      setTimeout(() => {
        if (get().saveToastMessage === `Pinned branch snapshot: ${title}`) {
          set({ saveToastMessage: null });
        }
      }, 2800);
    },

    jumpToHistoryNode: (nodeId: string) => {
      const { historyEntries, design, undoStack } = get();
      const idx = historyEntries.findIndex((e) => e.id === nodeId);
      if (idx < 0) return;
      const target = historyEntries[idx];
      if (!target?.design) return;

      const restored: DesignState = JSON.parse(JSON.stringify(target.design));
      set({
        design: restored,
        historyIndex: idx,
        activeHistoryNodeId: target.id,
        undoStack: [JSON.parse(JSON.stringify(design)), ...undoStack.slice(0, 30)],
        redoStack: [],
        activePointId: null,
        saveToastMessage: `Restored moment: ${target.action}`,
      });
      setTimeout(() => {
        if (get().saveToastMessage === `Restored moment: ${target.action}`) {
          set({ saveToastMessage: null });
        }
      }, 2200);
      saveDraftToDb(restored);
      ambientAudio.playClick();
    },

    setCompareHistoryNodeId: (nodeId: string | null) => {
      set((state) => ({
        compareHistoryNodeId: state.compareHistoryNodeId === nodeId ? null : nodeId,
      }));
    },

    setCompareMode: (mode: "overlay" | "side_by_side") => {
      set({ compareMode: mode });
    },

    forkBranchFromNode: (nodeId: string, branchName?: string) => {
      const { historyEntries, historyBranchCounter } = get();
      const origin = historyEntries.find((e) => e.id === nodeId);
      if (!origin?.design) return;
      const nextCounter = historyBranchCounter + 1;
      const safeBranch = (branchName?.trim() || `branch-${nextCounter}`).slice(0, 28);
      const now = Date.now();
      const cloned: DesignState = JSON.parse(JSON.stringify(origin.design));
      cloned.version = (cloned.version || 1) + 1;
      cloned.name = `${cloned.name.split(" · ")[0]} · ${safeBranch}`;
      cloned.updatedAt = new Date().toISOString();

      const forkNode: DesignHistoryEntry = {
        id: `hist_${now}_${Math.floor(Math.random() * 1000)}`,
        parentId: origin.id,
        branchName: safeBranch,
        category: "snapshot",
        createdAtMs: now,
        timestamp: makeTimestamp(),
        action: `Branch: ${safeBranch}`,
        description: `Forked from ${origin.action} (${origin.branchName})`,
        design: JSON.parse(JSON.stringify(cloned)),
      };

      const baseNodes = historyEntries.filter((e) => e.isBase);
      const nonBase = historyEntries.filter((e) => !e.isBase).slice(0, 62);
      set({
        design: cloned,
        historyEntries: [forkNode, ...nonBase, ...baseNodes],
        historyIndex: 0,
        activeHistoryNodeId: forkNode.id,
        historyBranchCounter: nextCounter,
        saveToastMessage: `Created branch "${safeBranch}" from ${origin.action}`,
      });
      setTimeout(() => {
        if (get().saveToastMessage === `Created branch "${safeBranch}" from ${origin.action}`) {
          set({ saveToastMessage: null });
        }
      }, 2600);
      saveDraftToDb(cloned);
      ambientAudio.playClick();
    },

    resetToBaseNode: () => {
      const { historyEntries, jumpToHistoryNode } = get();
      const base = historyEntries.find((e) => e.isBase) || historyEntries[historyEntries.length - 1];
      if (base) jumpToHistoryNode(base.id);
    },

    setHistoryTreeOpen: (open: boolean) => {
      set({ isHistoryTreeOpen: open, isPipelineHelperOpen: open });
    },

    setEngravingHudOpen: (open: boolean) => {
      set({ isEngravingHudOpen: open });
    },

    setBatchModalOpen: (open: boolean) => {
      set({ isBatchModalOpen: open });
    },

    setBatchQueue: (items: BatchSpoonItem[], name: string, originNodeId: string) => {
      const { historyEntries, historyBranchCounter } = get();
      const origin = historyEntries.find((e) => e.id === originNodeId) ?? historyEntries[0];
      const nextCounter = historyBranchCounter + 1;
      const safeName = (name.trim() || `batch-${nextCounter}`).slice(0, 32);

      // Pin one clean summary branch node on the Action Tree for the entire batch
      if (origin && items.length > 0) {
        const now = Date.now();
        const batchNode: DesignHistoryEntry = {
          id: `hist_batch_${now}`,
          parentId: origin.id,
          branchName: safeName,
          category: "snapshot",
          createdAtMs: now,
          timestamp: makeTimestamp(),
          action: `${safeName} (${items.length})`,
          description: `Batch queue forked from ${origin.action} · ${items.length} spoons`,
          design: JSON.parse(JSON.stringify(origin.design)),
        };
        const baseNodes = historyEntries.filter((e) => e.isBase);
        const nonBase = historyEntries.filter((e) => !e.isBase).slice(0, 62);
        set({
          batchQueue: items,
          batchName: safeName,
          batchOriginNodeId: origin.id,
          activeBatchItemId: items[0]?.id ?? null,
          historyEntries: [batchNode, ...nonBase, ...baseNodes],
          historyBranchCounter: nextCounter,
          activeHistoryNodeId: batchNode.id,
        });
      } else {
        set({
          batchQueue: items,
          batchName: safeName,
          batchOriginNodeId: originNodeId,
          activeBatchItemId: items[0]?.id ?? null,
        });
      }
    },

    updateBatchItem: (id: string, patch: Partial<BatchSpoonItem>) => {
      set((state) => ({
        batchQueue: state.batchQueue.map((item) => {
          if (item.id !== id) return item;
          const next = { ...item, ...patch };
          if (
            patch.inscription !== undefined ||
            patch.region !== undefined ||
            patch.surface !== undefined ||
            patch.technique !== undefined ||
            patch.vectorPreset !== undefined
          ) {
            next.parameters = {
              ...next.parameters,
              handleCustomization: {
                ...(next.parameters.handleCustomization as any),
                enabled: true,
                text: next.inscription,
                targetRegion: next.region,
                surfaceSide: next.surface,
                technique: next.technique,
                vectorPreset: next.vectorPreset ?? next.parameters.handleCustomization?.vectorPreset ?? "none",
              },
            };
          }
          return next;
        }),
      }));
    },

    autoFitBatchQueue: (topGeometry?: GeometryPath) => {
      const state = get();
      const refTopGeo = topGeometry ?? state.design.topGeometry;
      let adjusted = 0;
      const nextQueue = state.batchQueue.map((item) => {
        const plane = findBestCarvingPlane(
          item.parameters,
          refTopGeo,
          item.region,
          item.surface
        );
        const result = autoFitCarvingToPlane(
          item.inscription,
          item.parameters.handleCustomization,
          plane
        );
        if (!result.changed) return item;
        adjusted++;
        return {
          ...item,
          parameters: {
            ...item.parameters,
            handleCustomization: {
              ...DEFAULT_HANDLE_CUSTOMIZATION,
              ...(item.parameters.handleCustomization ?? {}),
              enabled: true,
              text: item.inscription,
              targetRegion: item.region,
              surfaceSide: item.surface,
              technique: item.technique,
              fontSizeMm: result.fontSizeMm,
              letterSpacingMm: result.letterSpacingMm,
            },
          },
        };
      });
      if (adjusted > 0) {
        set({
          batchQueue: nextQueue,
          saveToastMessage: `Auto-fitted ${adjusted} batch name${adjusted === 1 ? "" : "s"} to best flat plane`,
        });
        setTimeout(() => {
          if (get().saveToastMessage?.startsWith("Auto-fitted ")) {
            set({ saveToastMessage: null });
          }
        }, 2600);
      }
      return adjusted;
    },

    reorderBatchItem: (id: string, direction: "up" | "down") => {
      set((state) => {
        const list = [...state.batchQueue];
        const idx = list.findIndex((x) => x.id === id);
        if (idx < 0) return state;
        const target = direction === "up" ? idx - 1 : idx + 1;
        if (target < 0 || target >= list.length) return state;
        [list[idx], list[target]] = [list[target], list[idx]];
        return {
          batchQueue: list.map((it, i) => ({ ...it, orderIndex: i + 1 })),
        };
      });
    },

    removeBatchItem: (id: string) => {
      set((state) => ({
        batchQueue: state.batchQueue
          .filter((it) => it.id !== id)
          .map((it, i) => ({ ...it, orderIndex: i + 1 })),
        activeBatchItemId: state.activeBatchItemId === id ? null : state.activeBatchItemId,
      }));
    },

    loadBatchItemToLab: (id: string) => {
      const { batchQueue, design } = get();
      const item = batchQueue.find((it) => it.id === id);
      if (!item) return;

      const params: DesignParameters = JSON.parse(JSON.stringify(item.parameters));
      const { topGeometry, frontGeometry } = generateParametricUtensilGeometry(params);
      const { stats, manufacturing } = computeDesignStats(params, item.woodId);
      const autoDims = generateAutoDimensions(params, topGeometry, frontGeometry);

      const nextDesign: DesignState = {
        ...design,
        name: `${item.sku} · ${item.inscription}`,
        parameters: params,
        topGeometry,
        frontGeometry,
        dimensions: autoDims,
        displaySettings: {
          ...design.displaySettings,
          renderStyle: item.woodId,
          viewMode: "2.5d",
        },
        designStats: stats,
        manufacturingMetadata: manufacturing,
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({
        design: nextDesign,
        activeBatchItemId: item.id,
        isBatchModalOpen: false,
        isEngravingHudOpen: true,
        saveToastMessage: `Loaded ${item.sku} (${item.inscription}) onto Table Lab`,
      });
      setTimeout(() => {
        if (get().saveToastMessage === `Loaded ${item.sku} (${item.inscription}) onto Table Lab`) {
          set({ saveToastMessage: null });
        }
      }, 2600);
      saveDraftToDb(nextDesign);
    },

    setDesign: (design: DesignState) => {
      const { undoStack, recordActionNode } = get();
      set({
        design,
        undoStack: [JSON.parse(JSON.stringify(get().design)), ...undoStack.slice(0, 30)],
        redoStack: [],
        activePointId: null,
      });
      recordActionNode(design, "Load Project", `Loaded: ${design.name}`, "preset");
      saveDraftToDb(design);
    },

    loadPreset: (presetId: string) => {
      ambientAudio.playDesignGenerate();
      const { design, undoStack, recordActionNode } = get();
      const newDesign = createInitialDesign(presetId);
      newDesign.id = design.id;
      newDesign.version = design.version + 1;
      newDesign.units = design.units;
      newDesign.displaySettings = {
        ...newDesign.displaySettings,
        viewMode: design.displaySettings.viewMode,
      };

      set({
        design: newDesign,
        undoStack: [JSON.parse(JSON.stringify(design)), ...undoStack.slice(0, 30)],
        redoStack: [],
        activePointId: null,
        isPresetModalOpen: false,
      });
      recordActionNode(newDesign, "Apply Preset", `Preset: ${newDesign.name}`, "preset");
      saveDraftToDb(newDesign);
    },

    pushHistory: (
      action = "Modify Design",
      description = "Transformed geometry/parameters",
      category: HistoryCategory = "snapshot"
    ) => {
      const { design, undoStack, recordActionNode } = get();
      const cloned = JSON.parse(JSON.stringify(design));
      set({
        undoStack: [cloned, ...undoStack.slice(0, 30)],
        redoStack: [],
      });
      recordActionNode(cloned, action, description, category);
    },

    updateParameter: (key: keyof DesignParameters, value: any) => {
      const { design, undoStack } = get();
      const updatedParams = { ...design.parameters, [key]: value };

      // Ensure boundary conditions
      if (key === "overallLength") {
        const clampedLen = Math.max(70, Math.min(1800, Number(value) || 180));
        updatedParams.overallLength = clampedLen;
        if (updatedParams.bowlLength > updatedParams.overallLength * 0.7) {
          updatedParams.bowlLength = Math.round(updatedParams.overallLength * 0.4);
        }
        updatedParams.handleLength = Math.max(10, updatedParams.overallLength - updatedParams.bowlLength);
      }
      if (key === "bowlLength") {
        updatedParams.handleLength = Math.max(30, updatedParams.overallLength - updatedParams.bowlLength);
      }
      if (key === "bowlWidth") {
        updatedParams.maximumWidth = Math.max(updatedParams.maximumWidth, value);
      }

      const { topGeometry, frontGeometry } = generateParametricUtensilGeometry(updatedParams);
      const { stats, manufacturing } = computeDesignStats(
        updatedParams,
        design.displaySettings.renderStyle
      );
      const autoDims = generateAutoDimensions(updatedParams, topGeometry, frontGeometry);

      const nextDesign: DesignState = {
        ...design,
        parameters: updatedParams,
        topGeometry,
        frontGeometry,
        dimensions: autoDims,
        designStats: stats,
        manufacturingMetadata: manufacturing,
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({
        design: nextDesign,
        undoStack: [JSON.parse(JSON.stringify(design)), ...undoStack.slice(0, 20)],
        redoStack: [],
      });
      get().recordActionNode(
        nextDesign,
        `Param: ${String(key)}`,
        `Set ${String(key)} = ${typeof value === "object" ? "custom" : String(value)}`,
        key === "surfacePattern" ? "pattern" : key === "sculptState" ? "sculpt" : "vector",
        `param:${String(key)}`
      );
      saveDraftToDb(nextDesign);
    },

    updateParametersBatch: (
      newParams: Partial<DesignParameters>,
      meta?: {
        action?: string;
        description?: string;
        category?: HistoryCategory;
        coalesceKey?: string;
      }
    ) => {
      const { design, undoStack } = get();
      const updatedParams = { ...design.parameters, ...newParams };
      const { topGeometry, frontGeometry } = generateParametricUtensilGeometry(updatedParams);
      const { stats, manufacturing } = computeDesignStats(
        updatedParams,
        design.displaySettings.renderStyle
      );
      const autoDims = generateAutoDimensions(updatedParams, topGeometry, frontGeometry);

      const nextDesign: DesignState = {
        ...design,
        parameters: updatedParams,
        topGeometry,
        frontGeometry,
        dimensions: autoDims,
        designStats: stats,
        manufacturingMetadata: manufacturing,
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({
        design: nextDesign,
        undoStack: [JSON.parse(JSON.stringify(design)), ...undoStack.slice(0, 30)],
        redoStack: [],
      });
      get().recordActionNode(
        nextDesign,
        meta?.action ?? "Batch Parameters",
        meta?.description ?? `Updated ${Object.keys(newParams).length} parameters`,
        meta?.category ?? (newParams.surfacePattern ? "pattern" : "vector"),
        meta?.coalesceKey
      );
      saveDraftToDb(nextDesign);
    },

    updateControlPoint: (
      pointId: string,
      newX: number,
      newY: number,
      newHandleIn?: Point2D,
      newHandleOut?: Point2D
    ) => {
      const { design } = get();
      const isTopView = design.displaySettings.viewMode === "top" || design.displaySettings.viewMode === "2.5d";

      let updatedPoints: ControlPoint[];

      if (isTopView) {
        if (design.parameters.symmetry) {
          updatedPoints = applySymmetryToPoint(
            design.topGeometry.points,
            pointId,
            newX,
            newY,
            newHandleIn,
            newHandleOut
          );
        } else {
          updatedPoints = design.topGeometry.points.map((p) =>
            p.id === pointId
              ? {
                  ...p,
                  x: newX,
                  y: newY,
                  handleIn: newHandleIn || p.handleIn,
                  handleOut: newHandleOut || p.handleOut,
                }
              : p
          );
        }

        const nextTopGeom = { ...design.topGeometry, points: updatedPoints };
        const autoDims = generateAutoDimensions(design.parameters, nextTopGeom, design.frontGeometry);

        const nextDesign: DesignState = {
          ...design,
          topGeometry: nextTopGeom,
          dimensions: autoDims,
          status: "CUSTOMIZED",
          updatedAt: new Date().toISOString(),
        };

        set({ design: nextDesign });
      } else {
        // Front view point editing
        updatedPoints = design.frontGeometry.points.map((p) =>
          p.id === pointId
            ? {
                ...p,
                x: newX,
                y: newY,
                handleIn: newHandleIn || p.handleIn,
                handleOut: newHandleOut || p.handleOut,
              }
            : p
        );

        const nextFrontGeom = { ...design.frontGeometry, points: updatedPoints };
        const autoDims = generateAutoDimensions(design.parameters, design.topGeometry, nextFrontGeom);

        const nextDesign: DesignState = {
          ...design,
          frontGeometry: nextFrontGeom,
          dimensions: autoDims,
          status: "CUSTOMIZED",
          updatedAt: new Date().toISOString(),
        };

        set({ design: nextDesign });
      }
    },

    addFreeControlPoint: (x: number, y: number, name?: string) => {
      const { design, pushHistory } = get();
      const isTopView = design.displaySettings.viewMode === "top" || design.displaySettings.viewMode === "2.5d";
      const targetGeometry = isTopView ? design.topGeometry : design.frontGeometry;
      const pts = [...targetGeometry.points];

      // Find best insertion segment index along the polyline path
      let bestIndex = pts.length;
      let minDistance = Infinity;

      for (let i = 0; i < pts.length; i++) {
        const p1 = pts[i];
        const p2 = pts[(i + 1) % pts.length];
        const dx = p2.x - p1.x;
        const dy = p2.y - p1.y;
        const lenSq = dx * dx + dy * dy;
        let t = 0.5;
        if (lenSq > 0.0001) {
          t = Math.max(0, Math.min(1, ((x - p1.x) * dx + (y - p1.y) * dy) / lenSq));
        }
        const projX = p1.x + t * dx;
        const projY = p1.y + t * dy;
        const dist = Math.hypot(x - projX, y - projY);
        if (dist < minDistance) {
          minDistance = dist;
          bestIndex = i + 1;
        }
      }

      const pointId = `pt_free_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
      const newPt: ControlPoint = {
        id: pointId,
        name: name || `Free Point ${pts.length + 1}`,
        x: Math.round(x * 10) / 10,
        y: Math.round(y * 10) / 10,
        z: 0,
        handleIn: { x: -10, y: 0 },
        handleOut: { x: 10, y: 0 },
        smooth: true,
        locked: false,
        componentType: "handle",
      };

      pts.splice(bestIndex, 0, newPt);

      pushHistory("Add Free Point", `Created free point at (${newPt.x.toFixed(1)}, ${newPt.y.toFixed(1)}) without grid`);

      if (isTopView) {
        const nextTopGeom = { ...design.topGeometry, points: pts };
        const autoDims = generateAutoDimensions(design.parameters, nextTopGeom, design.frontGeometry);
        const nextDesign: DesignState = {
          ...design,
          topGeometry: nextTopGeom,
          dimensions: autoDims,
          status: "CUSTOMIZED",
          updatedAt: new Date().toISOString(),
        };
        set({ design: nextDesign, activePointId: pointId });
        saveDraftToDb(nextDesign);
      } else {
        const nextFrontGeom = { ...design.frontGeometry, points: pts };
        const autoDims = generateAutoDimensions(design.parameters, design.topGeometry, nextFrontGeom);
        const nextDesign: DesignState = {
          ...design,
          frontGeometry: nextFrontGeom,
          dimensions: autoDims,
          status: "CUSTOMIZED",
          updatedAt: new Date().toISOString(),
        };
        set({ design: nextDesign, activePointId: pointId });
        saveDraftToDb(nextDesign);
      }
    },

    deleteControlPoint: (pointId: string) => {
      const { design, pushHistory } = get();
      const isTopView = design.displaySettings.viewMode === "top" || design.displaySettings.viewMode === "2.5d";
      const targetGeometry = isTopView ? design.topGeometry : design.frontGeometry;
      if (targetGeometry.points.length <= 3) return;

      const pts = targetGeometry.points.filter((p) => p.id !== pointId);
      pushHistory("Delete Point", `Removed point ${pointId}`);

      if (isTopView) {
        const nextTopGeom = { ...design.topGeometry, points: pts };
        const autoDims = generateAutoDimensions(design.parameters, nextTopGeom, design.frontGeometry);
        const nextDesign: DesignState = {
          ...design,
          topGeometry: nextTopGeom,
          dimensions: autoDims,
          status: "CUSTOMIZED",
          updatedAt: new Date().toISOString(),
        };
        set({ design: nextDesign, activePointId: null });
        saveDraftToDb(nextDesign);
      } else {
        const nextFrontGeom = { ...design.frontGeometry, points: pts };
        const autoDims = generateAutoDimensions(design.parameters, design.topGeometry, nextFrontGeom);
        const nextDesign: DesignState = {
          ...design,
          frontGeometry: nextFrontGeom,
          dimensions: autoDims,
          status: "CUSTOMIZED",
          updatedAt: new Date().toISOString(),
        };
        set({ design: nextDesign, activePointId: null });
        saveDraftToDb(nextDesign);
      }
    },

    setUnits: (units: UnitType) => {
      const { design } = get();
      set({ design: { ...design, units } });
    },

    setViewMode: (viewMode: ViewMode) => {
      const { design } = get();
      set({
        design: {
          ...design,
          displaySettings: { ...design.displaySettings, viewMode },
        },
      });
    },

    setRenderStyle: (renderStyle: WoodFinish) => {
      const { design } = get();
      const { stats, manufacturing } = computeDesignStats(design.parameters, renderStyle);
      const nextDesign: DesignState = {
        ...design,
        displaySettings: { ...design.displaySettings, renderStyle },
        designStats: stats,
        manufacturingMetadata: manufacturing,
        updatedAt: new Date().toISOString(),
      };
      set({ design: nextDesign });
      saveDraftToDb(nextDesign);
    },

    setToolMode: (activeTool: ToolMode) => {
      set({ activeTool });
    },

    setActivePointId: (activePointId: string | null, handleType = null) => {
      set({ activePointId, activeHandleType: handleType });
    },

    setSelectedComponent: (selectedComponent: "all" | "bowl" | "neck" | "handle") => {
      set({ selectedComponent });
    },

    toggleGrid: () => {
      const { design } = get();
      const current = design.gridSettings.visible;
      set({
        design: {
          ...design,
          gridSettings: { ...design.gridSettings, visible: !current },
          displaySettings: { ...design.displaySettings, showGrid: !current },
        },
      });
    },

    setGridSpacing: (spacing: number) => {
      const { design } = get();
      set({
        design: {
          ...design,
          gridSettings: { ...design.gridSettings, spacing },
        },
      });
    },

    toggleSnap: () => {
      const { design } = get();
      const current = design.snapSettings.enabled;
      set({
        design: {
          ...design,
          snapSettings: { ...design.snapSettings, enabled: !current },
          gridSettings: { ...design.gridSettings, snap: !current },
        },
      });
    },

    setSnapMode: (mode: any) => {
      const { design } = get();
      set({
        design: {
          ...design,
          snapSettings: { ...design.snapSettings, mode },
        },
      });
    },

    toggleDimensions: () => {
      const { design } = get();
      const current = design.displaySettings.showDimensions;
      set({
        design: {
          ...design,
          displaySettings: { ...design.displaySettings, showDimensions: !current },
        },
      });
    },

    toggleSymmetry: () => {
      const { design } = get();
      const current = design.parameters.symmetry;
      get().updateParameter("symmetry", !current);
    },

    toggleHandles: () => {
      const { design } = get();
      const current = design.displaySettings.showHandles;
      set({
        design: {
          ...design,
          displaySettings: { ...design.displaySettings, showHandles: !current },
        },
      });
    },

    toggleHighPerformance: () => {
      const { design } = get();
      const current = !!design.displaySettings.highPerformanceMode;
      set({
        design: {
          ...design,
          displaySettings: { ...design.displaySettings, highPerformanceMode: !current },
        },
      });
    },

    setHighPerformance: (enabled: boolean) => {
      const { design } = get();
      set({
        design: {
          ...design,
          displaySettings: { ...design.displaySettings, highPerformanceMode: enabled },
        },
      });
    },

    updateDisplaySettings: (settings: Partial<DisplaySettings>) => {
      const { design } = get();
      set({
        design: {
          ...design,
          displaySettings: { ...design.displaySettings, ...settings },
        },
      });
    },

    togglePressureAnalysis: () => {
      const { design } = get();
      const current = !!design.displaySettings.showPressureAnalysis;
      set({
        design: {
          ...design,
          displaySettings: {
            ...design.displaySettings,
            showPressureAnalysis: !current,
          },
        },
      });
    },

    setPressureAnalysisLoad: (loadN: number) => {
      const { design } = get();
      set({
        design: {
          ...design,
          displaySettings: {
            ...design.displaySettings,
            pressureAnalysisLoadN: loadN,
          },
        },
      });
    },

    setPressureLoadPosition: (pos: "bowl_tip" | "bowl_center" | "bowl_rim") => {
      const { design } = get();
      set({
        design: {
          ...design,
          displaySettings: {
            ...design.displaySettings,
            pressureLoadPosition: pos,
          },
        },
      });
    },

    setPressureDisplayMode: (mode: "heatmap" | "contours" | "both") => {
      const { design } = get();
      set({
        design: {
          ...design,
          displaySettings: {
            ...design.displaySettings,
            pressureDisplayMode: mode,
          },
        },
      });
    },

    setZoom: (zoomLevel: number) => {
      set({ zoomLevel: Math.max(0.2, Math.min(8.0, zoomLevel)) });
    },

    setPan: (panOffset: Point2D) => {
      set({ panOffset });
    },

    resetViewport: () => {
      const { centerFocusSpoon } = get();
      centerFocusSpoon();
    },

    fitToScreen: () => {
      const { centerFocusSpoon } = get();
      centerFocusSpoon();
    },

    centerFocusSpoon: () => {
      const { design } = get();
      const geom = design.displaySettings.viewMode === "front" ? design.frontGeometry : design.topGeometry;
      const points = geom.points;

      let minX = 0;
      let maxX = design.parameters.overallLength || 220;
      let minY = -(design.parameters.bowlWidth || 48) / 2;
      let maxY = (design.parameters.bowlWidth || 48) / 2;

      if (points.length > 0) {
        minX = Infinity;
        maxX = -Infinity;
        minY = Infinity;
        maxY = -Infinity;
        points.forEach((p) => {
          if (p.x < minX) minX = p.x;
          if (p.x > maxX) maxX = p.x;
          if (p.y < minY) minY = p.y;
          if (p.y > maxY) maxY = p.y;
        });
      }

      const spanX = Math.max(10, maxX - minX);
      const spanY = Math.max(10, maxY - minY);
      const midX = (minX + maxX) / 2;
      const midY = (minY + maxY) / 2;

      // Calculate target zoom based on current viewport dimensions
      const screenW = typeof window !== "undefined" ? window.innerWidth : 1200;
      const screenH = typeof window !== "undefined" ? window.innerHeight : 800;
      const availableW = Math.max(280, screenW - 140);
      const availableH = Math.max(200, screenH - 180);
      const zoomX = (availableW * 0.7) / spanX;
      const zoomY = (availableH * 0.7) / (spanY * 2.8);
      const targetZoom = Math.max(0.4, Math.min(3.0, Math.min(zoomX, zoomY)));

      set({
        zoomLevel: Number(targetZoom.toFixed(2)),
        panOffset: {
          x: -midX * targetZoom,
          y: midY * targetZoom,
        },
      });

      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("reset-spoon-3d-view"));
      }
    },

    autoFocusSpoon: () => {
      const { centerFocusSpoon } = get();
      centerFocusSpoon();
    },

    updateSpoonDimension: (axis: "x" | "y" | "z", value: number, lockRatio = false) => {
      const { design, pushHistory } = get();
      pushHistory();
      const params = { ...design.parameters };
      const currentX = params.overallLength;
      const currentY = params.bowlWidth;
      const currentZ = params.bowlDepth;

      const val = Math.max(1, value);

      if (axis === "x") {
        const clampedVal = Math.max(70, Math.min(1800, val));
        const ratio = clampedVal / (currentX || 1);
        params.overallLength = Math.round(clampedVal);
        params.bowlLength = Math.round(params.bowlLength * (lockRatio ? ratio : clampedVal / (currentX || 1)));
        params.handleLength = Math.max(10, params.overallLength - params.bowlLength);
        if (lockRatio) {
          params.bowlWidth = Math.min(450, Math.round(params.bowlWidth * ratio));
          params.bowlDepth = Math.min(60, Math.round(params.bowlDepth * ratio));
          params.handleThickness = Math.min(40, Math.round(params.handleThickness * ratio));
          params.neckWidth = Math.round(params.neckWidth * ratio);
        }
      } else if (axis === "y") {
        const clampedVal = Math.max(10, Math.min(450, val));
        const ratio = clampedVal / (currentY || 1);
        params.bowlWidth = Math.round(clampedVal);
        params.handleWidth = Math.max(4, Math.round(params.handleWidth * (lockRatio ? ratio : 1)));
        params.neckWidth = Math.max(3, Math.round(params.neckWidth * (lockRatio ? ratio : 1)));
        if (lockRatio) {
          params.overallLength = Math.min(1800, Math.round(params.overallLength * ratio));
          params.bowlLength = Math.round(params.bowlLength * ratio);
          params.handleLength = Math.max(10, params.overallLength - params.bowlLength);
          params.bowlDepth = Math.min(60, Math.round(params.bowlDepth * ratio));
        }
      } else if (axis === "z") {
        const clampedVal = Math.max(2, Math.min(60, val));
        const ratio = clampedVal / (currentZ || 1);
        params.bowlDepth = Math.round(clampedVal);
        params.handleThickness = Math.max(2, Math.round(params.handleThickness * (lockRatio ? ratio : 1)));
        if (lockRatio) {
          params.overallLength = Math.min(1800, Math.round(params.overallLength * ratio));
          params.bowlLength = Math.round(params.bowlLength * ratio);
          params.handleLength = Math.max(10, params.overallLength - params.bowlLength);
          params.bowlWidth = Math.min(450, Math.round(params.bowlWidth * ratio));
        }
      }

      const { topGeometry, frontGeometry } = generateParametricUtensilGeometry(params);
      const { stats, manufacturing } = computeDesignStats(params, design.displaySettings.renderStyle);
      const autoDims = generateAutoDimensions(params, topGeometry, frontGeometry);

      const nextDesign: DesignState = {
        ...design,
        parameters: params,
        topGeometry,
        frontGeometry,
        dimensions: autoDims,
        designStats: stats,
        manufacturingMetadata: manufacturing,
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({ design: nextDesign });
      saveDraftToDb(nextDesign);
    },

    fitToMachineBed: (maxL = 1800, maxW = 450, maxT = 75) => {
      const { design, pushHistory } = get();
      pushHistory("Fit to Machine Bed", `Scaled design to fit ${maxL}x${maxW}mm CNC machine bed envelope`);
      const params = { ...design.parameters };

      const currentL = params.overallLength || 180;
      const currentW = Math.max(params.maximumWidth || 44, params.bowlWidth || 44);
      const currentT = (params.handleThickness || 12) + (params.bowlDepth || 8);

      const ratioL = currentL > maxL ? maxL / currentL : 1;
      const ratioW = currentW > maxW ? maxW / currentW : 1;
      const ratioT = currentT > maxT ? maxT / currentT : 1;

      const scale = Math.min(ratioL, ratioW, ratioT);

      if (scale < 1) {
        params.overallLength = Math.min(maxL, Math.round(currentL * scale));
        params.bowlLength = Math.round(params.bowlLength * scale);
        params.handleLength = Math.max(10, params.overallLength - params.bowlLength);
        params.bowlWidth = Math.min(maxW, Math.round(params.bowlWidth * scale));
        params.maximumWidth = Math.min(maxW, Math.round((params.maximumWidth || 44) * scale));
        params.neckWidth = Math.max(3, Math.round((params.neckWidth || 14) * scale));
        params.handleWidth = Math.max(4, Math.round((params.handleWidth || 18) * scale));
        params.bowlDepth = Math.round((params.bowlDepth || 8) * scale);
        params.handleThickness = Math.max(3, Math.round((params.handleThickness || 12) * scale));
      } else if (currentL < 100) {
        params.overallLength = 100;
        params.handleLength = Math.max(10, 100 - params.bowlLength);
      }

      const { topGeometry, frontGeometry } = generateParametricUtensilGeometry(params);
      const { stats, manufacturing } = computeDesignStats(params, design.displaySettings.renderStyle);
      const autoDims = generateAutoDimensions(params, topGeometry, frontGeometry);

      const nextDesign: DesignState = {
        ...design,
        parameters: params,
        topGeometry,
        frontGeometry,
        dimensions: autoDims,
        designStats: stats,
        manufacturingMetadata: manufacturing,
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({ design: nextDesign });
      saveDraftToDb(nextDesign);
    },

    undo: () => {
      const { design, undoStack, redoStack, historyEntries, activeHistoryNodeId } = get();
      if (undoStack.length === 0) return;

      const previous = undoStack[0];
      const newUndo = undoStack.slice(1);
      const newRedo = [design, ...redoStack];

      const exactIdx = historyEntries.findIndex(
        (h) => h.design.updatedAt === previous.updatedAt && h.design.name === previous.name
      );
      const histIndex =
        exactIdx >= 0
          ? exactIdx
          : historyEntries.findIndex((h) => h.design.id === previous.id);
      const nextActiveId =
        histIndex >= 0 ? historyEntries[histIndex].id : activeHistoryNodeId;

      set({
        design: previous,
        undoStack: newUndo,
        redoStack: newRedo,
        historyIndex: histIndex >= 0 ? histIndex : 0,
        activeHistoryNodeId: nextActiveId,
      });
      saveDraftToDb(previous);
    },

    redo: () => {
      const { design, undoStack, redoStack, historyEntries, activeHistoryNodeId } = get();
      if (redoStack.length === 0) return;

      const next = redoStack[0];
      const newRedo = redoStack.slice(1);
      const newUndo = [design, ...undoStack];

      const exactIdx = historyEntries.findIndex(
        (h) => h.design.updatedAt === next.updatedAt && h.design.name === next.name
      );
      const histIndex =
        exactIdx >= 0
          ? exactIdx
          : historyEntries.findIndex((h) => h.design.id === next.id);
      const nextActiveId =
        histIndex >= 0 ? historyEntries[histIndex].id : activeHistoryNodeId;

      set({
        design: next,
        undoStack: newUndo,
        redoStack: newRedo,
        historyIndex: histIndex >= 0 ? histIndex : 0,
        activeHistoryNodeId: nextActiveId,
      });
      saveDraftToDb(next);
    },

    jumpToHistoryEntry: (index: number) => {
      const { historyEntries, jumpToHistoryNode } = get();
      if (index < 0 || index >= historyEntries.length) return;
      const targetEntry = historyEntries[index];
      if (!targetEntry) return;
      jumpToHistoryNode(targetEntry.id);
    },

    translateGeometry: (dx: number, dy: number) => {
      const { design, pushHistory } = get();
      pushHistory("Translate Geometry", `Shifted geometry by (${dx.toFixed(1)}, ${dy.toFixed(1)}) mm`);

      const translatedTop = design.topGeometry.points.map((p) => ({
        ...p,
        x: p.x + dx,
        y: p.y + dy,
      }));

      set({
        design: {
          ...design,
          topGeometry: { ...design.topGeometry, points: translatedTop },
        },
      });
    },

    scaleGeometry: (factorX: number, factorY: number) => {
      const { design, pushHistory } = get();
      pushHistory("Scale Geometry", `Scaled by ${(factorX * 100).toFixed(0)}% X, ${(factorY * 100).toFixed(0)}% Y`);

      const scaledTop = design.topGeometry.points.map((p) => ({
        ...p,
        x: p.x * factorX,
        y: p.y * factorY,
        handleIn: { x: p.handleIn.x * factorX, y: p.handleIn.y * factorY },
        handleOut: { x: p.handleOut.x * factorX, y: p.handleOut.y * factorY },
      }));

      set({
        design: {
          ...design,
          topGeometry: { ...design.topGeometry, points: scaledTop },
        },
      });
    },

    rotateGeometry: (angleDeg: number) => {
      const { design, pushHistory } = get();
      pushHistory("Rotate Geometry", `Rotated by ${angleDeg.toFixed(1)}°`);

      const rad = (angleDeg * Math.PI) / 180;
      const cos = Math.cos(rad);
      const sin = Math.sin(rad);

      const rotatedTop = design.topGeometry.points.map((p) => ({
        ...p,
        x: p.x * cos - p.y * sin,
        y: p.x * sin + p.y * cos,
        handleIn: { x: p.handleIn.x * cos - p.handleIn.y * sin, y: p.handleIn.x * sin + p.handleIn.y * cos },
        handleOut: { x: p.handleOut.x * cos - p.handleOut.y * sin, y: p.handleOut.x * sin + p.handleOut.y * cos },
      }));

      set({
        design: {
          ...design,
          topGeometry: { ...design.topGeometry, points: rotatedTop },
        },
      });
    },

    setAiModalOpen: (isAiModalOpen: boolean) => set({ isAiModalOpen }),
    setAiPromptText: (aiPromptText: string) => set({ aiPromptText }),
    setAiPreview: (aiPreview: AICommandResponse | null) => set({ aiPreview }),
    setIsAiLoading: (isAiLoading: boolean) => set({ isAiLoading }),

    applyAiOperations: (operations: DesignOperation[]) => {
      ambientAudio.playDesignGenerate();
      const { design, pushHistory, updateParametersBatch, setUnits, setViewMode, setRenderStyle, loadPreset } = get();
      pushHistory("AI Assistant Modification", `Applied ${operations.length} parametric AI operations`);

      const paramUpdates: Record<string, any> = {};

      for (const op of operations) {
        if (op.type === "setParameter") {
          const key = op.target;
          paramUpdates[key] = op.value;
        } else if (op.type === "increase" && typeof op.value === "number") {
          const key = op.target as keyof DesignParameters;
          const current = (design.parameters[key] as number) || 0;
          paramUpdates[key] = current + op.value;
        } else if (op.type === "decrease" && typeof op.value === "number") {
          const key = op.target as keyof DesignParameters;
          const current = (design.parameters[key] as number) || 0;
          paramUpdates[key] = Math.max(1, current - op.value);
        } else if (op.type === "setUnit") {
          setUnits(op.value === "in" ? "in" : "mm");
        } else if (op.type === "setView") {
          setViewMode(op.value as ViewMode);
        } else if (op.type === "setWoodFinish") {
          setRenderStyle(op.value as WoodFinish);
        } else if (op.type === "setPreset") {
          loadPreset(op.value as string);
        }
      }

      if (Object.keys(paramUpdates).length > 0) {
        updateParametersBatch(paramUpdates);
      }

      set({ aiPreview: null, isAiModalOpen: false });
    },

    setPresetModalOpen: (isPresetModalOpen: boolean) => set({ isPresetModalOpen }),
    setLibraryModalOpen: (isLibraryModalOpen: boolean) => set({ isLibraryModalOpen }),
    setQuoteModalOpen: (isQuoteModalOpen: boolean) => set({ isQuoteModalOpen }),
    setExportModalOpen: (isExportModalOpen: boolean) => set({ isExportModalOpen }),
    setAdminModalOpen: (isAdminModalOpen: boolean) => set({ isAdminModalOpen }),
    setAuthModalOpen: (isAuthModalOpen: boolean) => set({ isAuthModalOpen }),
    setDesignLogModalOpen: (isDesignLogModalOpen: boolean) => set({ isDesignLogModalOpen }),
    setDataDashboardOpen: (isDataDashboardOpen: boolean) => set({ isDataDashboardOpen }),
    setSciFiQrOpen: (isSciFiQrOpen: boolean) => set({ isSciFiQrOpen }),
    setPremiumModalOpen: (isPremiumModalOpen: boolean) => set({ isPremiumModalOpen }),
    setAssistantModalOpen: (isAssistantModalOpen: boolean) => set({ isAssistantModalOpen }),
    setPdfModalOpen: (isPdfModalOpen: boolean) => set({ isPdfModalOpen }),
    setPatternPanelOpen: (isPatternPanelOpen: boolean) => set({ isPatternPanelOpen }),
    setPipelineHelperOpen: (isPipelineHelperOpen: boolean) =>
      set({ isPipelineHelperOpen, isHistoryTreeOpen: isPipelineHelperOpen }),
    setHistoryModalOpen: (isHistoryModalOpen: boolean) => set({ isHistoryModalOpen }),
    setSaveToastMessage: (saveToastMessage: string | null) => set({ saveToastMessage }),
    setEmailPreviewOpen: (isEmailPreviewOpen: boolean, lastSentEmail = null) =>
      set({ isEmailPreviewOpen, lastSentEmail: lastSentEmail || get().lastSentEmail }),

    saveCurrentDesign: async (customName?: string) => {
      ambientAudio.playDesignValidate();
      const { design } = get();
      const updated: DesignState = {
        ...design,
        name: customName || design.name,
        version: design.version + 1,
        status: "VALIDATED",
        updatedAt: new Date().toISOString(),
      };
      await saveDesignToDb(updated);
      saveDraftToDb(updated);

      const toast = `✨ Design "${updated.name}" saved successfully (v${updated.version})`;
      set({
        design: updated,
        saveToastMessage: toast,
      });

      setTimeout(() => {
        if (get().saveToastMessage === toast) {
          set({ saveToastMessage: null });
        }
      }, 4000);
    },

    setDesignName: (name: string) => {
      const { design } = get();
      const nextDesign = { ...design, name, updatedAt: new Date().toISOString() };
      set({ design: nextDesign });
      saveDraftToDb(nextDesign);
    },

    createNewDesign: () => {
      const newDesign = createInitialDesign("preset_custom");
      set({
        design: newDesign,
        undoStack: [],
        redoStack: [],
        activePointId: null,
      });
      saveDraftToDb(newDesign);
    },

    duplicateCurrentDesign: () => {
      const { design } = get();
      const year = new Date().getFullYear();
      const randomId = Math.floor(1000 + Math.random() * 9000);

      const duplicated: DesignState = {
        ...JSON.parse(JSON.stringify(design)),
        id: `SPN-${year}-${randomId}`,
        name: `${design.name} (Copy)`,
        version: 1,
        status: "DRAFT",
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      set({ design: duplicated });
      saveDraftToDb(duplicated);
      saveDesignToDb(duplicated);
    },

    setHolesModalOpen: (open: boolean) => {
      set({ isHolesModalOpen: open });
    },

    setCustomizationModalOpen: (open: boolean) => {
      set({ isCustomizationModalOpen: open });
    },

    setTutorialModalOpen: (open: boolean) => {
      set({ isTutorialModalOpen: open });
    },

    updateHandleCustomization: (customization: Partial<HandleCustomization>) => {
      const { design, recordActionNode } = get();
      const current = design.parameters.handleCustomization || {
        enabled: true,
        text: "STUDIO · 01",
        technique: "carved" as const,
        fontId: "font_playfair",
        fontFamily: "'Playfair Display', Georgia, serif",
        fontSizeMm: 5.2,
        letterSpacingMm: 0.9,
        alignment: "center" as const,
        verticalAlign: "center" as const,
        zone: "mid_handle" as const,
        offsetX: 0,
        offsetY: 0,
        rotationDeg: 0,
        carveDepthMm: 0.85,
        charFinish: "charred_black" as const,
        isUppercase: true,
        isItalic: false,
        isBold: false,
        targetRegion: "handle" as const,
        surfaceSide: "upper" as const,
        autoBestPlane: true,
        contentType: "text" as const,
        vectorPreset: "none" as const,
        showPlaneGuide: false,
      };

      const nextCustomization: HandleCustomization = {
        ...current,
        ...customization,
      };

      const nextDesign: DesignState = {
        ...design,
        parameters: {
          ...design.parameters,
          handleCustomization: nextCustomization,
        },
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({ design: nextDesign });
      recordActionNode(
        nextDesign,
        nextCustomization.enabled
          ? `Carve: ${(nextCustomization.text || nextCustomization.vectorPreset || "Mark").slice(0, 18)}`
          : "Carve Off",
        `${nextCustomization.targetRegion ?? "handle"} · ${nextCustomization.technique}`,
        "pattern",
        `engrave:${nextCustomization.targetRegion ?? "handle"}`
      );
      saveDraftToDb(nextDesign);
    },

    setCustomPerforations: (perforations: HolePerforationItem[]) => {
      const { design, pushHistory } = get();
      pushHistory("Update Holes", `Updated ${perforations.length} custom perforations`);

      const nextDesign: DesignState = {
        ...design,
        parameters: {
          ...design.parameters,
          customPerforations: perforations,
        },
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({ design: nextDesign });
      saveDraftToDb(nextDesign);
    },

    addCustomPerforation: (item: HolePerforationItem) => {
      const { design, pushHistory } = get();
      const current = design.parameters.customPerforations || [];
      const updated = [...current, item];
      pushHistory("Add Perforation", `Added hole perforation: ${item.name}`);

      const nextDesign: DesignState = {
        ...design,
        parameters: {
          ...design.parameters,
          customPerforations: updated,
        },
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({ design: nextDesign });
      saveDraftToDb(nextDesign);
    },

    updateCustomPerforation: (id: string, updates: Partial<HolePerforationItem>) => {
      const { design } = get();
      const current = design.parameters.customPerforations || [];
      const updated = current.map((p) => (p.id === id ? { ...p, ...updates } : p));

      const nextDesign: DesignState = {
        ...design,
        parameters: {
          ...design.parameters,
          customPerforations: updated,
        },
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({ design: nextDesign });
      saveDraftToDb(nextDesign);
    },

    deleteCustomPerforation: (id: string) => {
      const { design, pushHistory } = get();
      const current = design.parameters.customPerforations || [];
      const updated = current.filter((p) => p.id !== id);
      pushHistory("Delete Perforation", `Deleted perforation`);

      const nextDesign: DesignState = {
        ...design,
        parameters: {
          ...design.parameters,
          customPerforations: updated,
        },
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({ design: nextDesign });
      saveDraftToDb(nextDesign);
    },

    eraseAllHoles: () => {
      const { design, pushHistory } = get();
      pushHistory("Erase Preset Holes", "Erased all hanging holes, bowl slots, and CAD perforations");
      const nextDesign: DesignState = {
        ...design,
        parameters: {
          ...design.parameters,
          hasHangingHole: false,
          hasSlots: false,
          customPerforations: [],
        },
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };
      set({ design: nextDesign, saveToastMessage: "All holes and slots erased from preset" });
      saveDraftToDb(nextDesign);
      ambientAudio.playClick();
    },

    eraseSpecificHoles: (type: "all" | "hanging" | "slots" | "perforations") => {
      const { design, pushHistory } = get();
      let updatedParams = { ...design.parameters };
      let actionLabel = "Erase Holes";

      if (type === "all") {
        updatedParams.hasHangingHole = false;
        updatedParams.hasSlots = false;
        updatedParams.customPerforations = [];
        actionLabel = "Erased all utensil holes";
      } else if (type === "hanging") {
        updatedParams.hasHangingHole = false;
        actionLabel = "Erased butt-end hanging hole";
      } else if (type === "slots") {
        updatedParams.hasSlots = false;
        actionLabel = "Erased bowl drainage slots";
      } else if (type === "perforations") {
        updatedParams.customPerforations = [];
        actionLabel = "Erased custom CAD perforations";
      }

      pushHistory("Erase Holes", actionLabel);
      const nextDesign: DesignState = {
        ...design,
        parameters: updatedParams,
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };
      set({ design: nextDesign, saveToastMessage: actionLabel });
      saveDraftToDb(nextDesign);
      ambientAudio.playClick();
    },

    // Spoon Concavity & Ovoid Cutter Toolset
    isConcavityPanelOpen: false,
    setConcavityPanelOpen: (open: boolean) => set({ isConcavityPanelOpen: open }),
    toggleConcavityPanel: () =>
      set((state) => ({ isConcavityPanelOpen: !state.isConcavityPanelOpen })),

    updateSpoonConcavity: (updates: Partial<SpoonConcavityDefinition>) => {
      const { design } = get();
      const currentConcavity =
        design.parameters.spoonConcavity || getDefaultSpoonConcavity(design.parameters);
      const updatedConcavity: SpoonConcavityDefinition = {
        ...currentConcavity,
        ...updates,
      };

      const volStats = calculateConcavityVolumetricStats(updatedConcavity);

      const nextParams: DesignParameters = {
        ...design.parameters,
        spoonConcavity: updatedConcavity,
      };

      const nextDesign: DesignState = {
        ...design,
        parameters: nextParams,
        designStats: {
          ...design.designStats,
          capacityMl: volStats.capacityMl,
          cavityVolumeMl: volStats.capacityMl,
          depthMm: volStats.effectiveDepthMm,
        },
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({ design: nextDesign });
      saveDraftToDb(nextDesign);
    },

    autoFitConcavityToBowl: () => {
      const { design, pushHistory } = get();
      const defaultConcavity = getDefaultSpoonConcavity(design.parameters);
      pushHistory("Auto-Fit Concavity", "Auto-aligned concavity ovoid cutter to active bowl boundary");

      const nextParams: DesignParameters = {
        ...design.parameters,
        spoonConcavity: defaultConcavity,
      };

      const nextDesign: DesignState = {
        ...design,
        parameters: nextParams,
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({ design: nextDesign, saveToastMessage: "Concavity cutter auto-fitted to spoon bowl" });
      saveDraftToDb(nextDesign);
    },

    resetSpoonConcavityToDefault: () => {
      const { design, pushHistory } = get();
      const defaultConcavity = getDefaultSpoonConcavity(design.parameters);
      pushHistory("Reset Concavity", "Reset spoon concavity cutter to default proportions");

      const nextParams: DesignParameters = {
        ...design.parameters,
        spoonConcavity: defaultConcavity,
      };

      const nextDesign: DesignState = {
        ...design,
        parameters: nextParams,
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };

      set({ design: nextDesign, saveToastMessage: "Concavity cutter reset to default" });
      saveDraftToDb(nextDesign);
    },

    updateSurfacePattern: (updates: Partial<SurfacePatternConfig>) => {
      const { design, recordActionNode } = get();
      const current = design.parameters.surfacePattern || getDefaultSurfacePattern(4072);
      const nextPattern: SurfacePatternConfig = { ...current, ...updates };
      const nextDesign: DesignState = {
        ...design,
        parameters: {
          ...design.parameters,
          surfacePattern: nextPattern,
        },
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };
      set({ design: nextDesign });
      const modeLabel =
        nextPattern.mode === "parallel"
          ? "Parallel Lines"
          : nextPattern.mode === "contour_iso"
          ? "Contour Iso"
          : nextPattern.mode === "hybrid"
          ? "Hybrid Lines"
          : "Pattern Off";
      recordActionNode(
        nextDesign,
        `Pattern: ${modeLabel}`,
        `Seed #${nextPattern.seed} · ${nextPattern.zone}`,
        "pattern",
        `pattern:${nextPattern.mode}`
      );
      saveDraftToDb(nextDesign);
    },

    randomizePatternSeed: () => {
      const seed = Math.floor(1000 + Math.random() * 89999);
      get().updateSurfacePattern({ seed });
    },

    updateSculptState: (updates: Partial<SculptState>) => {
      const { design } = get();
      const current = design.parameters.sculptState || getDefaultSculptState();
      const nextSculpt: SculptState = { ...current, ...updates };
      const nextDesign: DesignState = {
        ...design,
        parameters: {
          ...design.parameters,
          sculptState: nextSculpt,
        },
        status: "CUSTOMIZED",
        updatedAt: new Date().toISOString(),
      };
      set({ design: nextDesign });
      saveDraftToDb(nextDesign);
    },

    updateSubdividingPlane: (planeId: string, updates: Partial<SubdividingPlane>) => {
      const { design, recordActionNode } = get();
      const current = design.parameters.sculptState || getDefaultSculptState();
      const planes = current.planes.map((p) => (p.id === planeId ? { ...p, ...updates } : p));
      const targetPlane = planes.find((p) => p.id === planeId);
      get().updateSculptState({ planes });
      if (targetPlane) {
        recordActionNode(
          get().design,
          `Plane ${targetPlane.name}`,
          `t=${Math.round(targetPlane.positionT * 100)}% · ${targetPlane.cutMode}`,
          "sculpt",
          `plane:${planeId}`
        );
      }
    },

    addSubdividingPlane: (positionT = 0.55) => {
      const { design, recordActionNode } = get();
      const current = design.parameters.sculptState || getDefaultSculptState();
      const idx = current.planes.length + 1;
      const id = `plane_${Date.now()}_${idx}`;
      const clampedT = Math.max(0.06, Math.min(0.94, positionT));
      const newPlane: SubdividingPlane = {
        id,
        name: `P${idx} · SLICE`,
        positionT: Number(clampedT.toFixed(2)),
        active: true,
        cutMode: "none",
        trimWidthFactor: 1.0,
        pullPushMm: 0,
        pinchFactor: 1.0,
        thicknessScale: 1.0,
      };
      get().updateSculptState({
        planes: [...current.planes, newPlane],
        activePlaneId: id,
      });
      recordActionNode(
        get().design,
        "Add Slice Plane",
        `${newPlane.name} at ${(clampedT * 100).toFixed(0)}%`,
        "sculpt"
      );
    },

    deleteSubdividingPlane: (planeId: string) => {
      const { design, recordActionNode } = get();
      const current = design.parameters.sculptState || getDefaultSculptState();
      if (current.planes.length <= 1) return;
      const removed = current.planes.find((p) => p.id === planeId);
      const planes = current.planes.filter((p) => p.id !== planeId);
      get().updateSculptState({
        planes,
        activePlaneId: current.activePlaneId === planeId ? planes[0].id : current.activePlaneId,
      });
      recordActionNode(
        get().design,
        "Delete Slice Plane",
        removed ? `Removed ${removed.name}` : "Removed subdividing plane",
        "sculpt"
      );
    },

    updateSculptControlPoint: (cpId: string, updates: Partial<SculptControlPoint3D>) => {
      const { design, recordActionNode } = get();
      const current = design.parameters.sculptState || getDefaultSculptState();
      const controlPoints = current.controlPoints.map((cp) =>
        cp.id === cpId ? { ...cp, ...updates } : cp
      );
      const cp = controlPoints.find((c) => c.id === cpId);
      get().updateSculptState({ controlPoints });
      if (cp) {
        recordActionNode(
          get().design,
          `Sculpt ${cp.label}`,
          `dy=${cp.pullY.toFixed(1)} · pinch=${cp.pinch.toFixed(2)}`,
          "sculpt",
          `sculptcp:${cpId}`
        );
      }
    },

    resetSculptState: () => {
      const { recordActionNode } = get();
      get().updateSculptState(getDefaultSculptState());
      recordActionNode(
        get().design,
        "Reset 3D Sculpt",
        "Restored subdividing planes & 3D control points",
        "sculpt"
      );
    },
  };
});
