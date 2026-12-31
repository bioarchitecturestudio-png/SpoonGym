import React, { useEffect, useState, useCallback } from "react";
import { useDesignStore } from "./state/useDesignStore";
import { useWindowLayout } from "./state/useWindowLayout";
import { useLanguage } from "./state/useLanguage";
import { CanvasViewport } from "./components/viewport/CanvasViewport";
import { Lightweight25DViewport } from "./components/viewport/Lightweight25DViewport";
import { ViewportControls } from "./components/viewport/ViewportControls";
import { XYZOrientationWidget } from "./components/viewport/XYZOrientationWidget";
import { CoordinateBar } from "./components/viewport/CoordinateBar";
import { TransformGizmo } from "./components/viewport/TransformGizmo";
import { ParametersPanel } from "./components/panels/ParametersPanel";
import { DesignStatsPanel } from "./components/panels/DesignStatsPanel";
import { SystemPipelineWindow } from "./components/panels/SystemPipelineWindow";
import { BubbleWindow } from "./components/amiga/AmigaWindow";
import { AmigaWorkbenchMenuBar } from "./components/amiga/AmigaWorkbenchMenuBar";
import { LemmingsEngine } from "./components/gnomes/LemmingsEngine";
import { DivineAgentAssistanceHUD } from "./components/companions/DivineAgentAssistanceHUD";
import { SpoonSanctuaryWindow } from "./components/gnomes/SpoonSanctuaryWindow";
import { PresetSelectorModal } from "./components/modals/PresetSelectorModal";
import { AIAssistantModal } from "./components/modals/AIAssistantModal";
import { DesignLibraryModal } from "./components/modals/DesignLibraryModal";
import { QuoteWorkflowModal } from "./components/modals/QuoteWorkflowModal";
import { ExportModal } from "./components/modals/ExportModal";
import { AdminOperationsModal } from "./components/modals/AdminOperationsModal";
import { EmailPreviewModal } from "./components/modals/EmailPreviewModal";
import { AuthModal } from "./components/modals/AuthModal";
import { DesignLogModal } from "./components/modals/DesignLogModal";
import { DesignHistoryModal } from "./components/modals/DesignHistoryModal";
import { HolesGeneratorModal } from "./components/modals/HolesGeneratorModal";
import { HandleCustomizationModal } from "./components/modals/HandleCustomizationModal";
import { TutorialMenuModal } from "./components/modals/TutorialMenuModal";
import { DataDashboardModal } from "./components/dashboard/DataDashboardModal";
import { SciFiFabricationQrModal } from "./components/modals/SciFiFabricationQrModal";
import { PremiumServiceModal } from "./components/modals/PremiumServiceModal";
import { ParametricAssistantModal } from "./components/modals/ParametricAssistantModal";
import { ProceduralPdfModal } from "./components/modals/ProceduralPdfModal";
import { ActionHistoryTreeHUD } from "./components/common/ActionHistoryTreeHUD";
import { OpeningPresentation } from "./components/common/OpeningPresentation";
import { AppFooter } from "./components/common/AppFooter";
import { SpoonConcavityToolset } from "./components/viewport/SpoonConcavityToolset";
import { ToolMode, ViewMode, WoodFinish } from "./types/design";
import {
  ZoomIn,
  ZoomOut,
  Maximize2,
  Shield,
  Sparkles,
  Compass,
} from "lucide-react";

export function App() {
  const store = useDesignStore();
  const { language, t } = useLanguage();
  const {
    design,
    activeTool,
    activePointId,
    zoomLevel,
    panOffset,
    undoStack,
    redoStack,
    isPresetModalOpen,
    isAiModalOpen,
    isLibraryModalOpen,
    isQuoteModalOpen,
    isExportModalOpen,
    isAdminModalOpen,
    isEmailPreviewOpen,
    isAuthModalOpen,
    isDesignLogModalOpen,
    isPremiumModalOpen,
    lastSentEmail,
    updateParameter,
    updateControlPoint,
    setUnits,
    setViewMode,
    setRenderStyle,
    setToolMode,
    setActivePointId,
    toggleGrid,
    setGridSpacing,
    toggleSnap,
    toggleSymmetry,
    toggleDimensions,
    toggleHandles,
    toggleHighPerformance,
    togglePressureAnalysis,
    setZoom,
    setPan,
    resetViewport,
    fitToScreen,
    undo,
    redo,
    translateGeometry,
    scaleGeometry,
    rotateGeometry,
    applyAiOperations,
    setPresetModalOpen,
    setLibraryModalOpen,
    setQuoteModalOpen,
    setExportModalOpen,
    setAdminModalOpen,
    setEmailPreviewOpen,
    setAuthModalOpen,
    setDesignLogModalOpen,
    setPremiumModalOpen,
    loadPreset,
    createNewDesign,
    setDesign,
  } = store;

  // Window Layout Manager & Theme State
  const {
    windows,
    theme,
    setTheme,
    updatePosition,
    updateDimensions,
    triggerWindowBlast,
    toggleCollapse,
    toggleVisibility,
    focusWindow,
    cycleDepth,
    applyLayout,
  } = useWindowLayout();

  // Woodland Sprites Swarm State (opt-in for ultraminimal interface)
  const [gnomesEnabled, setGnomesEnabled] = useState(() => {
    if (typeof window !== "undefined") {
      return localStorage.getItem("woodcraft_gnomes_enabled") === "true";
    }
    return false;
  });
  const [spawnCount, setSpawnCount] = useState(0);

  const handleToggleGnomes = useCallback(() => {
    setGnomesEnabled((prev) => {
      const next = !prev;
      if (typeof window !== "undefined") {
        localStorage.setItem("woodcraft_gnomes_enabled", String(next));
      }
      return next;
    });
  }, []);
  const [selectedQuoteForEmail, setSelectedQuoteForEmail] = useState<any | null>(null);
  const [isConcavityToolsetOpen, setIsConcavityToolsetOpen] = useState(false);

  // Active control point object
  const activeGeometry =
    design.displaySettings.viewMode === "front" ? design.frontGeometry : design.topGeometry;
  const activePointObj = activeGeometry.points.find((p) => p.id === activePointId) || null;

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if typing in an input
      if (
        document.activeElement?.tagName === "INPUT" ||
        document.activeElement?.tagName === "TEXTAREA"
      ) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        store.saveCurrentDesign();
        return;
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "h") {
        e.preventDefault();
        store.setHistoryModalOpen(!store.isHistoryModalOpen);
        return;
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === "y" || (e.key.toLowerCase() === "z" && e.shiftKey))
      ) {
        e.preventDefault();
        redo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "r") {
        e.preventDefault();
        applyLayout("default");
      } else if (e.key.toLowerCase() === "g") {
        e.preventDefault();
        toggleGrid();
      } else if (e.key.toLowerCase() === "s" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        toggleSnap();
      } else if (e.key.toLowerCase() === "d" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        toggleDimensions();
      } else if (e.key.toLowerCase() === "c" && !e.ctrlKey && !e.metaKey) {
        e.preventDefault();
        setIsConcavityToolsetOpen((prev) => !prev);
      } else if (e.key === "1") {
        setToolMode("select");
      } else if (e.key === "2") {
        setToolMode("move");
      } else if (e.key === "3") {
        setToolMode("scale");
      } else if (e.key === "4") {
        setToolMode("rotate");
      } else if (e.key === "?" || e.key === "F1") {
        e.preventDefault();
        store.setTutorialModalOpen(!store.isTutorialModalOpen);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [undo, redo, toggleGrid, toggleSnap, toggleDimensions, setToolMode, applyLayout, store]);

  const handleSpawnGnome = () => {
    setGnomesEnabled(true);
    setSpawnCount((c) => c + 1);
  };

  const handleOpenSanctuary = () => {
    if (!windows.sanctuary?.isVisible) {
      toggleVisibility("sanctuary");
    }
    if (windows.sanctuary?.isCollapsed) {
      toggleCollapse("sanctuary");
    }
    focusWindow("sanctuary");
  };

  const handleOpenPipeline = () => {
    if (!windows.pipeline?.isVisible) {
      toggleVisibility("pipeline");
    }
    if (windows.pipeline?.isCollapsed) {
      toggleCollapse("pipeline");
    }
    focusWindow("pipeline");
  };

  // Convert visibility map for top menu
  const windowsVisibilityMap: Record<string, boolean> = {
    parameters: windows.parameters?.isVisible ?? false,
    stats: windows.stats?.isVisible ?? false,
    sanctuary: windows.sanctuary?.isVisible ?? false,
    gizmo: windows.gizmo?.isVisible ?? false,
    coords: windows.coords?.isVisible ?? false,
    pipeline: windows.pipeline?.isVisible ?? false,
  };

  return (
    <div
      id="spoon-generator-root"
      className="flex flex-col h-screen w-screen bg-[#070A10] text-[#F8FAFC] overflow-hidden font-sans select-none relative"
    >
      {/* 1. Bubble Capsule Studio Menu Bar */}
      <AmigaWorkbenchMenuBar
        theme={theme}
        gnomesEnabled={gnomesEnabled}
        onSelectTheme={setTheme}
        onApplyLayout={applyLayout}
        onToggleGnomes={handleToggleGnomes}
        onSpawnGnome={handleSpawnGnome}
        onToggleWindow={toggleVisibility}
        onOpenSanctuary={handleOpenSanctuary}
        onOpenPipeline={handleOpenPipeline}
        windowsVisible={windowsVisibilityMap}
      />

      {/* 2. Main CAD Workspace Area */}
      <div className="relative flex-1 w-full h-full overflow-hidden flex flex-col bg-[#05080F]">
        {/* Top CAD Action Ribbon & View Controls (hidden in open 3D Sculpt mode so render is unobstructed) */}
        {design.displaySettings.viewMode !== "2.5d" && (
          <ViewportControls
            viewMode={design.displaySettings.viewMode}
            units={design.units}
            renderStyle={design.displaySettings.renderStyle}
            showGrid={design.displaySettings.showGrid}
            gridSpacing={design.gridSettings.spacing}
            snapEnabled={design.snapSettings.enabled}
            symmetryEnabled={design.parameters.symmetry}
            showDimensions={design.displaySettings.showDimensions}
            showHandles={design.displaySettings.showHandles}
            showPressureAnalysis={design.displaySettings.showPressureAnalysis}
            highPerformanceMode={design.displaySettings.highPerformanceMode ?? false}
            isConcavityToolsetOpen={isConcavityToolsetOpen}
            zoomLevel={zoomLevel}
            canUndo={undoStack.length > 0}
            canRedo={redoStack.length > 0}
            onSelectViewMode={setViewMode}
            onToggleUnits={() => setUnits(design.units === "mm" ? "in" : "mm")}
            onSelectRenderStyle={setRenderStyle}
            onToggleGrid={toggleGrid}
            onSelectGridSpacing={setGridSpacing}
            onToggleSnap={toggleSnap}
            onToggleSymmetry={toggleSymmetry}
            onToggleDimensions={toggleDimensions}
            onToggleHandles={toggleHandles}
            onTogglePressureAnalysis={togglePressureAnalysis}
            onToggleHighPerformance={toggleHighPerformance}
            onToggleConcavityToolset={() => setIsConcavityToolsetOpen((prev) => !prev)}
            onZoomIn={() => setZoom(zoomLevel * 1.2)}
            onZoomOut={() => setZoom(zoomLevel / 1.2)}
            onResetZoom={resetViewport}
            onFitToScreen={fitToScreen}
            onUndo={undo}
            onRedo={redo}
            onOpenPresetModal={() => setPresetModalOpen(true)}
            onOpenAiModal={() => store.setAiModalOpen(true)}
            onOpenLibraryModal={() => setLibraryModalOpen(true)}
            onOpenQuoteModal={() => setQuoteModalOpen(true)}
            onOpenExportModal={() => setExportModalOpen(true)}
            onOpenAdminModal={() => setAdminModalOpen(true)}
          />
        )}

        {/* Viewport Core 2D/2.5D Renderer (Full Screen Backdrop Canvas) */}
        <div className="relative flex-1 w-full h-full bg-[#05080F] overflow-hidden">
          {design.displaySettings.viewMode === "2.5d" ? (
            <Lightweight25DViewport
              design={design}
              onSelectRenderStyle={setRenderStyle}
            />
          ) : (
            <CanvasViewport
              design={design}
              activeTool={activeTool}
              activePointId={activePointId}
              zoomLevel={zoomLevel}
              panOffset={panOffset}
              onUpdatePoint={updateControlPoint}
              onSelectPoint={setActivePointId}
              onPanChange={setPan}
              onZoomChange={setZoom}
            />
          )}

          {/* Quick Spoon Concavity Floating Studio Panel */}
          {isConcavityToolsetOpen && (
            <div className="absolute top-16 right-4 z-40 max-w-sm w-80 sm:w-96 shadow-2xl animate-in fade-in slide-in-from-right-4 duration-200">
              <SpoonConcavityToolset
                concavity={design.parameters.spoonConcavity}
                units={design.units}
                viewMode={design.displaySettings.viewMode}
                onUpdateConcavity={(updates) => store.updateSpoonConcavity(updates)}
                onAutoFit={() => store.autoFitConcavityToBowl()}
                onResetDefault={() => store.resetSpoonConcavityToDefault()}
                onClose={() => setIsConcavityToolsetOpen(false)}
              />
            </div>
          )}

          {/* Quick Architecture Pipeline Button (only in 2D mode) */}
          {design.displaySettings.viewMode !== "2.5d" && (
            <button
              id="btn-open-admin-pipeline"
              onClick={handleOpenPipeline}
              className="absolute top-3 left-4 z-10 px-3 py-1.5 bg-[#070B12]/90 hover:bg-[#0D1624] border border-cyan-500/30 text-[10px] font-mono font-bold uppercase tracking-wider text-cyan-300 hover:text-white rounded-lg shadow-lg flex items-center gap-1.5 transition-all"
              title="Inspect Conceptual Pipeline & Manufacturing Architecture"
            >
              <Compass className="w-3.5 h-3.5 text-cyan-400" />
              <span>{t.systemPipeline}</span>
            </button>
          )}
        </div>

        {/* 3. Divine Companions Simulation Layer & Multi-Agent Assistance HUD */}
        <LemmingsEngine
          windows={windows}
          enabled={gnomesEnabled}
          spawnCount={spawnCount}
          onTriggerWindowBlast={triggerWindowBlast}
        />

        <DivineAgentAssistanceHUD onOpenContract={() => setQuoteModalOpen(true)} />

        {/* 4. Movable & Magnetically Dockable Bubble Windows System */}

        {/* Window 1: Parametric Studio */}
        {windows.parameters && (
          <BubbleWindow
            windowState={{
              ...windows.parameters,
              title: t.winParameters,
            }}
            theme={theme}
            onUpdatePosition={updatePosition}
            onToggleCollapse={toggleCollapse}
            onClose={toggleVisibility}
            onFocus={focusWindow}
            onCycleDepth={cycleDepth}
          >
            <ParametersPanel
              parameters={design.parameters}
              units={design.units}
              renderStyle={design.displaySettings.renderStyle}
              onUpdateParameter={updateParameter}
              onSelectRenderStyle={setRenderStyle}
              onOpenAiAssistant={() => store.setAiModalOpen(true)}
            />
          </BubbleWindow>
        )}

        {/* Window 2: Telemetry & Wood Physical Specs */}
        {windows.stats && (
          <BubbleWindow
            windowState={{
              ...windows.stats,
              title: t.winStats,
            }}
            theme={theme}
            onUpdatePosition={updatePosition}
            onToggleCollapse={toggleCollapse}
            onClose={toggleVisibility}
            onFocus={focusWindow}
            onCycleDepth={cycleDepth}
          >
            <DesignStatsPanel
              stats={design.designStats}
              manufacturing={design.manufacturingMetadata}
              renderStyle={design.displaySettings.renderStyle}
            />
          </BubbleWindow>
        )}

        {/* Window 3: The Sacred Spoon Grotto & Artisan Lore */}
        {windows.sanctuary && (
          <BubbleWindow
            windowState={{
              ...windows.sanctuary,
              title: t.winSanctuary,
            }}
            theme={theme}
            onUpdatePosition={updatePosition}
            onToggleCollapse={toggleCollapse}
            onClose={toggleVisibility}
            onFocus={focusWindow}
            onCycleDepth={cycleDepth}
          >
            <SpoonSanctuaryWindow onSpawnGnome={handleSpawnGnome} />
          </BubbleWindow>
        )}

        {/* Window 4: Transform Tools & XYZ Orientation */}
        {windows.gizmo && (
          <BubbleWindow
            windowState={{
              ...windows.gizmo,
              title: t.winTransform,
            }}
            theme={theme}
            onUpdatePosition={updatePosition}
            onToggleCollapse={toggleCollapse}
            onClose={toggleVisibility}
            onFocus={focusWindow}
            onCycleDepth={cycleDepth}
          >
            <div className="p-3 space-y-3 bg-[#0B0F19] h-full flex flex-col justify-between overflow-y-auto">
              <XYZOrientationWidget
                viewMode={design.displaySettings.viewMode}
                onSelectView={setViewMode}
              />
              <TransformGizmo
                activeTool={activeTool}
                onSelectTool={setToolMode}
                onTranslate={translateGeometry}
                onScale={scaleGeometry}
                onRotate={rotateGeometry}
              />
            </div>
          </BubbleWindow>
        )}

        {/* Window 5: Datum Coordinates & Zoom Control */}
        {windows.coords && (
          <BubbleWindow
            windowState={{
              ...windows.coords,
              title: t.winCoords,
            }}
            theme={theme}
            onUpdatePosition={updatePosition}
            onUpdateDimensions={updateDimensions}
            onToggleCollapse={toggleCollapse}
            onClose={toggleVisibility}
            onFocus={focusWindow}
            onCycleDepth={cycleDepth}
          >
            <div className="p-3.5 pr-6 pb-4 bg-[#0B0F19]/95 flex items-center justify-between gap-4 overflow-x-auto overflow-y-hidden select-none">
              <CoordinateBar
                activePoint={activePointObj}
                cursorCoord={null}
                units={design.units}
                onUpdateCoordinate={(x, y) => {
                  if (activePointId) updateControlPoint(activePointId, x, y);
                }}
              />

              {/* Enhanced Zoom Suite with generous clearance */}
              <div className="bg-slate-900/90 border border-slate-700/80 px-3 py-1.5 rounded-xl flex items-center gap-2.5 text-xs font-mono text-slate-100 shrink-0 shadow-inner">
                <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider hidden sm:inline">
                  ZOOM
                </span>

                <button
                  onClick={() => setZoom(zoomLevel / 1.2)}
                  className="p-1 text-slate-400 hover:text-amber-400 hover:bg-slate-800 rounded transition-colors"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>

                <input
                  type="range"
                  min={0.2}
                  max={4}
                  step={0.05}
                  value={zoomLevel}
                  onChange={(e) => setZoom(parseFloat(e.target.value))}
                  className="w-16 accent-amber-400 h-1 bg-slate-800 rounded-lg cursor-pointer"
                  title={`Zoom: ${Math.round(zoomLevel * 100)}%`}
                />

                <span className="w-12 text-center text-amber-400 font-bold text-xs">
                  {Math.round(zoomLevel * 100)}%
                </span>

                <button
                  onClick={() => setZoom(zoomLevel * 1.2)}
                  className="p-1 text-slate-400 hover:text-amber-400 hover:bg-slate-800 rounded transition-colors"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>

                <div className="h-4 w-px bg-slate-700"></div>

                {/* Quick Presets */}
                <button
                  onClick={() => setZoom(1.0)}
                  className={`px-1.5 py-0.5 rounded text-[10px] font-bold transition-colors ${
                    Math.abs(zoomLevel - 1.0) < 0.05
                      ? "bg-amber-400/20 text-amber-300 border border-amber-400/40"
                      : "text-slate-400 hover:text-white"
                  }`}
                  title="Reset to 100%"
                >
                  100%
                </button>

                <button
                  onClick={fitToScreen}
                  className="px-2 py-0.5 rounded text-[10px] font-bold text-slate-300 hover:text-amber-300 hover:bg-slate-800 flex items-center gap-1 transition-colors border border-slate-700"
                  title="Fit Spoon to Screen"
                >
                  <Maximize2 className="w-3 h-3" />
                  <span>FIT</span>
                </button>
              </div>
            </div>
          </BubbleWindow>
        )}

        {/* Window 6: Conceptual System Architecture Pipeline */}
        {windows.pipeline && (
          <BubbleWindow
            windowState={{
              ...windows.pipeline,
              title: t.winPipeline,
            }}
            theme={theme}
            onUpdatePosition={updatePosition}
            onToggleCollapse={toggleCollapse}
            onClose={toggleVisibility}
            onFocus={focusWindow}
            onCycleDepth={cycleDepth}
          >
            <SystemPipelineWindow />
          </BubbleWindow>
        )}
      </div>

      {/* Modals & Overlays */}
      <PresetSelectorModal
        isOpen={isPresetModalOpen}
        activePresetId={design.presetId}
        onClose={() => setPresetModalOpen(false)}
        onSelectPreset={loadPreset}
      />

      <AIAssistantModal
        isOpen={isAiModalOpen}
        design={design}
        onClose={() => store.setAiModalOpen(false)}
        onApplyOperations={applyAiOperations}
      />

      <DesignLibraryModal
        isOpen={isLibraryModalOpen}
        activeDesignId={design.id}
        onClose={() => setLibraryModalOpen(false)}
        onLoadDesign={setDesign}
        onNewDesign={createNewDesign}
      />

      <QuoteWorkflowModal
        isOpen={isQuoteModalOpen}
        design={design}
        onClose={() => setQuoteModalOpen(false)}
        onOrderCompleted={(quote, emailData) => {
          setSelectedQuoteForEmail(quote);
          setEmailPreviewOpen(true, emailData);
        }}
      />

      <ExportModal
        isOpen={isExportModalOpen}
        design={design}
        onClose={() => setExportModalOpen(false)}
      />

      <AdminOperationsModal
        isOpen={isAdminModalOpen}
        onClose={() => setAdminModalOpen(false)}
        onViewEmail={(q) => {
          setSelectedQuoteForEmail(q);
          setEmailPreviewOpen(true);
        }}
      />

      <EmailPreviewModal
        isOpen={isEmailPreviewOpen}
        emailData={lastSentEmail}
        quote={selectedQuoteForEmail}
        onClose={() => setEmailPreviewOpen(false)}
      />

      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setAuthModalOpen(false)}
      />

      <DesignLogModal
        isOpen={isDesignLogModalOpen}
        onClose={() => setDesignLogModalOpen(false)}
        onOpenAuth={() => {
          setDesignLogModalOpen(false);
          setAuthModalOpen(true);
        }}
      />

      {/* BioArchitecture Studio Bespoke Development & Premium Service Inquiry Modal */}
      <PremiumServiceModal
        isOpen={isPremiumModalOpen}
        onClose={() => setPremiumModalOpen(false)}
        design={design}
      />

      {/* Interactive Design Transformation History Timeline & Undo/Redo/Save Modal */}
      <DesignHistoryModal />

      {/* Holes & CAD Fillet Curves Generator Modal */}
      <HolesGeneratorModal />

      {/* Handle Customization & Typography Studio Modal */}
      <HandleCustomizationModal />

      {/* Spoon Generator Interactive Tutorial & Hole Tools Menu Modal */}
      <TutorialMenuModal />

      {/* Computational Crafting Data Dashboard & Woodcraft Synthesis Lab */}
      <DataDashboardModal />

      {/* Sci-Fi Fabrication Shop QR Specification Pass */}
      <SciFiFabricationQrModal />

      {/* Deterministic Parametric Decision Tree Assistant */}
      <ParametricAssistantModal />

      {/* Procedural Seeded PDF Selector & Double-Sequence CNC Exporter */}
      <ProceduralPdfModal />

      {/* Floating Transparent Branching Action History Tree & Pipeline HUD */}
      <ActionHistoryTreeHUD />

      {/* Opening Presentation Title Reveal (auto-fades to reveal live 3D animation) */}
      <OpeningPresentation />

      {/* Discreet Understated Footer: Creator Credit & MIT License */}
      <AppFooter />
    </div>
  );
}

export default App;
