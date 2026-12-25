import React from "react";
import {
  Maximize2,
  RotateCcw,
  Grid,
  Magnet,
  Spline,
  Ruler,
  Undo2,
  Redo2,
  ZoomIn,
  ZoomOut,
  Layers,
  Sparkles,
  Bookmark,
  FileDown,
  ShoppingBag,
  Sliders,
  Settings,
  Zap,
  Activity,
} from "lucide-react";
import { UnitType, ViewMode, WoodFinish } from "../../types/design";
import { useLanguage } from "../../state/useLanguage";
import { useDesignStore } from "../../state/useDesignStore";
import { PresetsButtonBar } from "../common/PresetsButtonBar";
import { SecondaryToolsBar } from "./SecondaryToolsBar";
import { bubbleAudio } from "../../utils/bubbleAudio";

interface ViewportControlsProps {
  viewMode: ViewMode;
  units: UnitType;
  renderStyle: WoodFinish;
  showGrid: boolean;
  gridSpacing: number;
  snapEnabled: boolean;
  symmetryEnabled: boolean;
  showDimensions: boolean;
  showHandles: boolean;
  showPressureAnalysis?: boolean;
  highPerformanceMode?: boolean;
  isConcavityToolsetOpen?: boolean;
  zoomLevel: number;
  canUndo: boolean;
  canRedo: boolean;
  activePresetId?: string;
  onSelectPreset?: (presetId: string) => void;
  onSelectViewMode: (mode: ViewMode) => void;
  onToggleUnits: () => void;
  onSelectRenderStyle: (style: WoodFinish) => void;
  onToggleGrid: () => void;
  onSelectGridSpacing: (spacing: number) => void;
  onToggleSnap: () => void;
  onToggleSymmetry: () => void;
  onToggleDimensions: () => void;
  onToggleHandles: () => void;
  onTogglePressureAnalysis?: () => void;
  onToggleHighPerformance?: () => void;
  onToggleConcavityToolset?: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitToScreen: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onOpenPresetModal: () => void;
  onOpenAiModal: () => void;
  onOpenLibraryModal: () => void;
  onOpenQuoteModal: () => void;
  onOpenExportModal: () => void;
  onOpenAdminModal: () => void;
}

export const ViewportControls: React.FC<ViewportControlsProps> = ({
  viewMode,
  units,
  renderStyle,
  showGrid,
  gridSpacing,
  snapEnabled,
  symmetryEnabled,
  showDimensions,
  showHandles,
  showPressureAnalysis = false,
  highPerformanceMode = false,
  isConcavityToolsetOpen = false,
  zoomLevel,
  canUndo,
  canRedo,
  activePresetId,
  onSelectPreset,
  onSelectViewMode,
  onToggleUnits,
  onSelectRenderStyle,
  onToggleGrid,
  onSelectGridSpacing,
  onToggleSnap,
  onToggleSymmetry,
  onToggleDimensions,
  onToggleHandles,
  onTogglePressureAnalysis,
  onToggleHighPerformance,
  onToggleConcavityToolset,
  onZoomIn,
  onZoomOut,
  onResetZoom,
  onFitToScreen,
  onUndo,
  onRedo,
  onOpenPresetModal,
  onOpenAiModal,
  onOpenLibraryModal,
  onOpenQuoteModal,
  onOpenExportModal,
  onOpenAdminModal,
}) => {
  const { language, t } = useLanguage();
  const storePresetId = useDesignStore((s) => s.design.presetId);
  const storeLoadPreset = useDesignStore((s) => s.loadPreset);

  const currentPresetId = activePresetId ?? storePresetId;
  const handleSelectPreset = onSelectPreset ?? storeLoadPreset;
  const [showSecondaryTools, setShowSecondaryTools] = React.useState(true);

  return (
    <div className="absolute top-2.5 left-2 right-2 sm:top-3 sm:left-3 sm:right-3 z-30 pointer-events-none flex flex-col gap-2">
      <header
        id="viewport-header-bar"
        className="flex items-center justify-between pointer-events-none gap-2"
      >
        {/* Left: Brand & Preset & Quick Modals */}
        <div className="flex items-center gap-1.5 sm:gap-2 pointer-events-auto bg-[#0B0F19]/90 backdrop-blur-xl border border-slate-700/60 rounded-2xl p-1.5 shadow-2xl">
          <button
            id="btn-open-presets"
            onClick={onOpenPresetModal}
            className="flex items-center gap-2 px-3 py-1.5 bg-blue-600/20 hover:bg-blue-600/35 text-blue-300 border border-blue-500/40 rounded-xl text-xs font-bold font-mono tracking-wider transition-all shadow-sm active:scale-95 touch-manipulation"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{t.presets}</span>
          </button>

          <button
            id="btn-open-library"
            onClick={onOpenLibraryModal}
            className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800/60 hover:bg-slate-700/60 text-slate-200 border border-slate-700 rounded-xl text-xs font-mono font-medium transition-all active:scale-95 touch-manipulation"
            title="Saved Customer Designs"
          >
            <Bookmark className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden sm:inline">{t.library}</span>
          </button>

          <button
            id="btn-open-ai-assistant"
            onClick={onOpenAiModal}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 border border-purple-500/40 rounded-xl text-xs font-mono font-bold tracking-wide transition-all active:scale-95 touch-manipulation"
            title="AI Generative Design Assistant"
          >
            <Sparkles className="w-3.5 h-3.5 text-purple-400" />
            <span>{t.aiAssistant}</span>
          </button>
        </div>

        {/* Right: Toggle Tools, Export Modal & Quote CTA */}
        <div className="flex items-center gap-1.5 pointer-events-auto bg-[#0B0F19]/90 backdrop-blur-xl border border-slate-700/60 rounded-2xl p-1.5 shadow-2xl">
          {/* Toggle Secondary Tools Ribbon Button */}
          <button
            id="btn-toggle-secondary-tools"
            onClick={() => {
              bubbleAudio.playClick();
              setShowSecondaryTools((prev) => !prev);
            }}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-mono font-bold tracking-wider transition-all border active:scale-95 touch-manipulation ${
              showSecondaryTools
                ? "bg-blue-600/25 text-blue-300 border-blue-500/50 shadow-sm"
                : "bg-slate-800/80 hover:bg-slate-700 text-slate-300 border-slate-700"
            }`}
            title="Toggle Secondary CAD Tools Ribbon"
          >
            <Sliders className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">TOOLS</span>
          </button>

          {/* Export Modal CTA */}
          <button
            id="btn-open-export"
            onClick={onOpenExportModal}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-slate-800/80 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-xl text-xs font-mono font-bold tracking-wider transition-all active:scale-95 touch-manipulation"
            title="Export SVG, DXF, JSON & ZIP Package"
          >
            <FileDown className="w-3.5 h-3.5 text-slate-400" />
            <span className="hidden sm:inline">{t.exportSvg}</span>
          </button>

          {/* Request Quote Primary Action Button */}
          <button
            id="btn-request-quote-main"
            onClick={onOpenQuoteModal}
            className="flex items-center gap-1.5 px-3.5 py-1.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-bold rounded-xl text-xs font-mono tracking-widest uppercase transition-all shadow-lg shadow-amber-500/20 active:scale-95 touch-manipulation"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            <span className="hidden xs:inline">{t.requestQuote}</span>
          </button>
        </div>
      </header>

      {/* 🚀 QUICK PRESETS BUTTON BAR — SCROLLABLE & OPTIMIZED FOR MOBILE TOUCH SCREEN */}
      <div className="pointer-events-auto w-full max-w-5xl mx-auto px-0.5">
        <PresetsButtonBar
          activePresetId={currentPresetId}
          onSelectPreset={handleSelectPreset}
          onOpenModal={onOpenPresetModal}
          variant="viewport"
        />
      </div>

      {/* 🛠️ SECONDARY TOOLS MENU BAR — SCROLLABLE & FUNCTIONAL FOR MOBILE TOUCH SCREEN DEVICES */}
      {showSecondaryTools && (
        <SecondaryToolsBar
          viewMode={viewMode}
          units={units}
          renderStyle={renderStyle}
          showGrid={showGrid}
          gridSpacing={gridSpacing}
          snapEnabled={snapEnabled}
          symmetryEnabled={symmetryEnabled}
          showDimensions={showDimensions}
          showHandles={showHandles}
          showPressureAnalysis={showPressureAnalysis}
          highPerformanceMode={highPerformanceMode}
          isConcavityToolsetOpen={isConcavityToolsetOpen}
          zoomLevel={zoomLevel}
          canUndo={canUndo}
          canRedo={canRedo}
          onSelectViewMode={onSelectViewMode}
          onToggleUnits={onToggleUnits}
          onSelectRenderStyle={onSelectRenderStyle}
          onToggleGrid={onToggleGrid}
          onSelectGridSpacing={onSelectGridSpacing}
          onToggleSnap={onToggleSnap}
          onToggleSymmetry={onToggleSymmetry}
          onToggleDimensions={onToggleDimensions}
          onToggleHandles={onToggleHandles}
          onTogglePressureAnalysis={onTogglePressureAnalysis}
          onToggleHighPerformance={onToggleHighPerformance}
          onToggleConcavityToolset={onToggleConcavityToolset}
          onZoomIn={onZoomIn}
          onZoomOut={onZoomOut}
          onResetZoom={onResetZoom}
          onFitToScreen={onFitToScreen}
          onUndo={onUndo}
          onRedo={onRedo}
        />
      )}
    </div>
  );
};
