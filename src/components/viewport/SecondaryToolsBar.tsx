import React, { useRef, useState, useEffect } from "react";
import {
  Undo2,
  Redo2,
  Grid,
  Magnet,
  Ruler,
  Zap,
  Activity,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Sliders,
  ChevronLeft,
  ChevronRight,
  Eye,
  Trees,
  Box,
  Compass,
  Wand2,
} from "lucide-react";
import { ViewMode, UnitType, WoodFinish } from "../../types/design";
import { bubbleAudio } from "../../utils/bubbleAudio";

export interface SecondaryToolsBarProps {
  viewMode: ViewMode;
  units: UnitType;
  renderStyle: WoodFinish;
  showGrid: boolean;
  gridSpacing: number;
  snapEnabled: boolean;
  symmetryEnabled: boolean;
  showDimensions: boolean;
  showHandles?: boolean;
  showPressureAnalysis?: boolean;
  highPerformanceMode?: boolean;
  isConcavityToolsetOpen?: boolean;
  zoomLevel: number;
  canUndo: boolean;
  canRedo: boolean;
  onSelectViewMode: (mode: ViewMode) => void;
  onToggleUnits: () => void;
  onSelectRenderStyle: (style: WoodFinish) => void;
  onToggleGrid: () => void;
  onSelectGridSpacing: (spacing: number) => void;
  onToggleSnap: () => void;
  onToggleSymmetry: () => void;
  onToggleDimensions: () => void;
  onToggleHandles?: () => void;
  onTogglePressureAnalysis?: () => void;
  onToggleHighPerformance?: () => void;
  onToggleConcavityToolset?: () => void;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onResetZoom: () => void;
  onFitToScreen?: () => void;
  onUndo: () => void;
  onRedo: () => void;
}

export const SecondaryToolsBar: React.FC<SecondaryToolsBarProps> = ({
  viewMode,
  units,
  renderStyle,
  showGrid,
  gridSpacing,
  snapEnabled,
  symmetryEnabled,
  showDimensions,
  showHandles = true,
  showPressureAnalysis = false,
  highPerformanceMode = false,
  isConcavityToolsetOpen = false,
  zoomLevel,
  canUndo,
  canRedo,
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
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const checkScrollState = () => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 4);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 4);
  };

  useEffect(() => {
    checkScrollState();
    const el = scrollContainerRef.current;
    if (!el) return;
    const onScroll = () => checkScrollState();
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  const handleScroll = (direction: "left" | "right") => {
    const el = scrollContainerRef.current;
    if (!el) return;
    bubbleAudio.playClick();
    const offset = direction === "left" ? -220 : 220;
    el.scrollBy({ left: offset, behavior: "smooth" });
  };

  return (
    <div
      id="secondary-tools-menu-bar"
      className="relative w-full max-w-6xl mx-auto pointer-events-auto select-none"
    >
      {/* Container with backdrop blur & luxury border */}
      <div className="relative flex items-center bg-[#0B0F19]/95 backdrop-blur-2xl border border-slate-700/60 rounded-2xl shadow-2xl p-1.5 overflow-hidden">
        {/* Left Scroll Arrow */}
        {canScrollLeft && (
          <button
            id="btn-scroll-tools-left"
            onClick={() => handleScroll("left")}
            className="absolute left-1 z-20 w-8 h-9 rounded-xl bg-slate-900/90 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center shadow-lg transition-all active:scale-95 touch-manipulation"
            title="Scroll secondary tools left"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        {/* Left Fade Gradient Mask */}
        {canScrollLeft && (
          <div className="absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-[#0B0F19] to-transparent z-10 pointer-events-none" />
        )}

        {/* Scrollable Ribbon */}
        <div
          ref={scrollContainerRef}
          className="flex items-center gap-2 overflow-x-auto scroll-smooth overscroll-x-contain touch-pan-x scrollbar-none py-0.5 px-1 w-full"
          style={{ WebkitOverflowScrolling: "touch" }}
        >
          {/* GROUP 1: CAD View Mode Switcher */}
          <div className="flex items-center bg-slate-900/80 p-0.5 rounded-xl border border-slate-800 shrink-0">
            <button
              id="tool-nav-top"
              onClick={() => {
                bubbleAudio.playClick();
                onSelectViewMode("top");
              }}
              className={`min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold tracking-wider transition-all flex items-center gap-1.5 active:scale-95 touch-manipulation whitespace-nowrap ${
                viewMode === "top"
                  ? "bg-blue-600 text-white shadow-md"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>TOP</span>
            </button>

            <button
              id="tool-nav-front"
              onClick={() => {
                bubbleAudio.playClick();
                onSelectViewMode("front");
              }}
              className={`min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold tracking-wider transition-all flex items-center gap-1.5 active:scale-95 touch-manipulation whitespace-nowrap ${
                viewMode === "front"
                  ? "bg-blue-600 text-white shadow-md"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>FRONT</span>
            </button>

            <button
              id="tool-nav-3d"
              onClick={() => {
                bubbleAudio.playClick();
                onSelectViewMode("2.5d");
              }}
              className={`min-h-[44px] px-3.5 py-1.5 rounded-lg text-xs font-mono font-bold tracking-wider transition-all flex items-center gap-1.5 active:scale-95 touch-manipulation whitespace-nowrap ${
                viewMode === "2.5d"
                  ? "bg-gradient-to-r from-emerald-600 to-cyan-600 text-white shadow-[0_0_12px_rgba(16,185,129,0.4)]"
                  : "text-slate-400 hover:text-white"
              }`}
              title="High-Efficiency 3D Shader View"
            >
              <Box className="w-3.5 h-3.5 text-emerald-400" />
              <span>3D SHADER</span>
            </button>
          </div>

          {/* Divider */}
          <div className="w-px h-6 bg-slate-800 shrink-0" />

          {/* GROUP 2: Material & Wood Finish */}
          <div className="flex items-center gap-1.5 bg-slate-900/60 p-1 rounded-xl border border-slate-800/80 shrink-0">
            <Trees className="w-3.5 h-3.5 text-amber-400 shrink-0 ml-1" />
            <select
              id="tool-select-wood-finish"
              value={renderStyle}
              onChange={(e) => {
                bubbleAudio.playClick();
                onSelectRenderStyle(e.target.value as WoodFinish);
              }}
              className="min-h-[40px] bg-slate-900 text-slate-200 text-xs font-mono rounded-lg px-2.5 py-1 border border-slate-700/80 focus:outline-none focus:border-amber-400 cursor-pointer touch-manipulation whitespace-nowrap"
            >
              <option value="wood_walnut">Black Walnut</option>
              <option value="wood_maple">Hard Maple</option>
              <option value="wood_cherry">Cherry Wood</option>
              <option value="wood_olive">Olivewood</option>
              <option value="wood_ash">White Ash</option>
              <option value="wood_oak">White Oak</option>
              <option value="technical">Blueprint</option>
            </select>
          </div>

          {/* Divider */}
          <div className="w-px h-6 bg-slate-800 shrink-0" />

          {/* GROUP 3: Undo / Redo */}
          <div className="flex items-center bg-slate-900/60 p-0.5 rounded-xl border border-slate-800/80 shrink-0 gap-0.5">
            <button
              id="tool-btn-undo"
              onClick={() => {
                bubbleAudio.playClick();
                onUndo();
              }}
              disabled={!canUndo}
              className="min-h-[44px] min-w-[44px] px-2.5 py-1 text-slate-300 hover:text-white disabled:opacity-30 disabled:hover:text-slate-500 rounded-lg hover:bg-slate-800 transition-all flex items-center justify-center active:scale-95 touch-manipulation"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              id="tool-btn-redo"
              onClick={() => {
                bubbleAudio.playClick();
                onRedo();
              }}
              disabled={!canRedo}
              className="min-h-[44px] min-w-[44px] px-2.5 py-1 text-slate-300 hover:text-white disabled:opacity-30 disabled:hover:text-slate-500 rounded-lg hover:bg-slate-800 transition-all flex items-center justify-center active:scale-95 touch-manipulation"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>

          {/* Divider */}
          <div className="w-px h-6 bg-slate-800 shrink-0" />

          {/* GROUP 4: Units & Symmetry */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="tool-btn-units"
              onClick={() => {
                bubbleAudio.playClick();
                onToggleUnits();
              }}
              className="min-h-[44px] px-3 py-1 bg-slate-900 hover:bg-slate-800 text-amber-400 font-mono text-xs font-bold rounded-xl border border-slate-700/80 transition-all flex items-center gap-1 active:scale-95 touch-manipulation whitespace-nowrap"
              title="Toggle Millimeters / Inches"
            >
              <span>UNITS:</span>
              <span className="text-white uppercase">{units}</span>
            </button>

            <button
              id="tool-btn-symmetry"
              onClick={() => {
                bubbleAudio.playClick();
                onToggleSymmetry();
              }}
              className={`min-h-[44px] px-3 py-1 text-xs font-mono font-bold rounded-xl border transition-all flex items-center gap-1 active:scale-95 touch-manipulation whitespace-nowrap ${
                symmetryEnabled
                  ? "bg-blue-600/20 text-blue-300 border-blue-500/50 shadow-sm"
                  : "bg-slate-900 text-slate-400 border-slate-700/80 hover:text-white"
              }`}
              title="Symmetry Mirroring across Center Axis (Y=0)"
            >
              <span>SYM:</span>
              <span className={symmetryEnabled ? "text-blue-300" : "text-slate-400"}>
                {symmetryEnabled ? "ON" : "OFF"}
              </span>
            </button>
          </div>

          {/* Divider */}
          <div className="w-px h-6 bg-slate-800 shrink-0" />

          {/* GROUP 5: Grid & Snap */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="tool-btn-grid"
              onClick={() => {
                bubbleAudio.playClick();
                onToggleGrid();
              }}
              className={`min-h-[44px] px-2.5 py-1 rounded-xl border transition-all flex items-center gap-1.5 active:scale-95 touch-manipulation whitespace-nowrap ${
                showGrid
                  ? "bg-blue-600/20 text-blue-300 border-blue-500/50"
                  : "bg-slate-900 text-slate-400 border-slate-700/80 hover:text-white"
              }`}
              title="Toggle Adaptive CAD Grid"
            >
              <Grid className="w-4 h-4" />
              <span className="text-xs font-mono font-medium">GRID</span>
            </button>

            {showGrid && (
              <select
                id="tool-select-grid-spacing"
                value={gridSpacing}
                onChange={(e) => {
                  bubbleAudio.playClick();
                  onSelectGridSpacing(Number(e.target.value));
                }}
                className="min-h-[44px] bg-slate-900 text-slate-200 text-xs font-mono rounded-xl px-2 py-1 border border-slate-700/80 focus:outline-none cursor-pointer touch-manipulation"
              >
                <option value="1">1mm</option>
                <option value="5">5mm</option>
                <option value="10">10mm</option>
                <option value="25">25mm</option>
                <option value="50">50mm</option>
              </select>
            )}

            <button
              id="tool-btn-snap"
              onClick={() => {
                bubbleAudio.playClick();
                onToggleSnap();
              }}
              className={`min-h-[44px] px-2.5 py-1 rounded-xl border transition-all flex items-center gap-1.5 active:scale-95 touch-manipulation whitespace-nowrap ${
                snapEnabled
                  ? "bg-blue-600/20 text-blue-300 border-blue-500/50"
                  : "bg-slate-900 text-slate-400 border-slate-700/80 hover:text-white"
              }`}
              title="Toggle Magnet Snap"
            >
              <Magnet className="w-4 h-4" />
              <span className="text-xs font-mono font-medium">SNAP</span>
            </button>
          </div>

          {/* Divider */}
          <div className="w-px h-6 bg-slate-800 shrink-0" />

          {/* GROUP 6: Dimensions & Handles */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              id="tool-btn-dimensions"
              onClick={() => {
                bubbleAudio.playClick();
                onToggleDimensions();
              }}
              className={`min-h-[44px] px-2.5 py-1 rounded-xl border transition-all flex items-center gap-1.5 active:scale-95 touch-manipulation whitespace-nowrap ${
                showDimensions
                  ? "bg-blue-600/20 text-blue-300 border-blue-500/50"
                  : "bg-slate-900 text-slate-400 border-slate-700/80 hover:text-white"
              }`}
              title="Toggle Dimension Callouts & Bounds"
            >
              <Ruler className="w-4 h-4" />
              <span className="text-xs font-mono font-medium">DIMENSIONS</span>
            </button>

            {onToggleHandles && (
              <button
                id="tool-btn-handles"
                onClick={() => {
                  bubbleAudio.playClick();
                  onToggleHandles();
                }}
                className={`min-h-[44px] px-2.5 py-1 rounded-xl border transition-all flex items-center gap-1.5 active:scale-95 touch-manipulation whitespace-nowrap ${
                  showHandles
                    ? "bg-blue-600/20 text-blue-300 border-blue-500/50"
                    : "bg-slate-900 text-slate-400 border-slate-700/80 hover:text-white"
                }`}
                title="Toggle Tangent Curvature Handles"
              >
                <Sliders className="w-4 h-4" />
                <span className="text-xs font-mono font-medium">HANDLES</span>
              </button>
            )}
          </div>

          {/* Divider */}
          <div className="w-px h-6 bg-slate-800 shrink-0" />

          {/* GROUP 7: FEA Pressure Heatmap & High Performance */}
          <div className="flex items-center gap-1.5 shrink-0">
            {onTogglePressureAnalysis && (
              <button
                id="tool-btn-pressure"
                onClick={() => {
                  bubbleAudio.playClick();
                  onTogglePressureAnalysis();
                }}
                className={`min-h-[44px] px-3 py-1 rounded-xl border transition-all flex items-center gap-1.5 active:scale-95 touch-manipulation whitespace-nowrap ${
                  showPressureAnalysis
                    ? "bg-gradient-to-r from-red-500/20 via-amber-500/20 to-emerald-500/20 text-amber-300 border-amber-500/60 shadow-[0_0_10px_rgba(245,158,11,0.25)]"
                    : "bg-slate-900 text-slate-400 border-slate-700/80 hover:text-white"
                }`}
                title="Toggle FEA Structural Strain & Durability Heatmap"
              >
                <Activity
                  className={`w-4 h-4 ${
                    showPressureAnalysis ? "text-amber-400 animate-pulse" : "text-slate-400"
                  }`}
                />
                <span className="text-xs font-mono font-medium">FEA STRESS</span>
              </button>
            )}

            {onToggleConcavityToolset && (
              <button
                id="tool-btn-concavity"
                onClick={() => {
                  bubbleAudio.playClick();
                  onToggleConcavityToolset();
                }}
                className={`min-h-[44px] px-3 py-1 rounded-xl border transition-all flex items-center gap-1.5 active:scale-95 touch-manipulation whitespace-nowrap ${
                  isConcavityToolsetOpen
                    ? "bg-cyan-500/25 text-cyan-300 border-cyan-400 shadow-[0_0_12px_rgba(6,182,212,0.35)] ring-1 ring-cyan-400/50"
                    : "bg-slate-900 text-slate-300 border-slate-700/80 hover:text-cyan-300 hover:border-cyan-500/50"
                }`}
                title="Spoon Concavity Toolset: Define ovoid ghost cutter, solid difference, and watertight shell"
              >
                <Wand2
                  className={`w-4 h-4 ${
                    isConcavityToolsetOpen ? "text-cyan-400 animate-pulse" : "text-cyan-500"
                  }`}
                />
                <span className="text-xs font-mono font-bold tracking-wide">CONCAVITY</span>
              </button>
            )}

            {onToggleHighPerformance && (
              <button
                id="tool-btn-high-perf"
                onClick={() => {
                  bubbleAudio.playClick();
                  onToggleHighPerformance();
                }}
                className={`min-h-[44px] px-3 py-1 rounded-xl border transition-all flex items-center gap-1.5 active:scale-95 touch-manipulation whitespace-nowrap ${
                  highPerformanceMode
                    ? "bg-emerald-500/20 text-emerald-300 border-emerald-500/50 shadow-[0_0_8px_rgba(16,185,129,0.2)]"
                    : "bg-slate-900 text-slate-400 border-slate-700/80 hover:text-white"
                }`}
                title="Toggle High Performance Mode"
              >
                <Zap
                  className={`w-4 h-4 ${
                    highPerformanceMode
                      ? "text-emerald-400 fill-emerald-400"
                      : "text-slate-400"
                  }`}
                />
                <span className="text-xs font-mono font-medium">
                  {highPerformanceMode ? "FAST (60FPS)" : "HD QUALITY"}
                </span>
              </button>
            )}
          </div>

          {/* Divider */}
          <div className="w-px h-6 bg-slate-800 shrink-0" />

          {/* GROUP 8: Zoom Controls */}
          <div className="flex items-center gap-1 bg-slate-900/80 p-0.5 rounded-xl border border-slate-800/80 shrink-0">
            <button
              id="tool-btn-zoom-out"
              onClick={() => {
                bubbleAudio.playClick();
                onZoomOut();
              }}
              className="min-h-[44px] min-w-[44px] px-2 py-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors flex items-center justify-center active:scale-95 touch-manipulation"
              title="Zoom Out"
            >
              <ZoomOut className="w-4 h-4" />
            </button>

            <button
              id="tool-btn-zoom-reset"
              onClick={() => {
                bubbleAudio.playClick();
                onResetZoom();
              }}
              className="min-h-[44px] px-2.5 py-1 text-amber-400 hover:text-amber-300 hover:bg-slate-800 font-mono text-xs font-bold rounded-lg transition-colors active:scale-95 touch-manipulation whitespace-nowrap"
              title="Reset Zoom to 100%"
            >
              {Math.round(zoomLevel * 100)}%
            </button>

            <button
              id="tool-btn-zoom-in"
              onClick={() => {
                bubbleAudio.playClick();
                onZoomIn();
              }}
              className="min-h-[44px] min-w-[44px] px-2 py-1 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors flex items-center justify-center active:scale-95 touch-manipulation"
              title="Zoom In"
            >
              <ZoomIn className="w-4 h-4" />
            </button>

            {onFitToScreen && (
              <button
                id="tool-btn-fit-screen"
                onClick={() => {
                  bubbleAudio.playClick();
                  onFitToScreen();
                }}
                className="min-h-[44px] px-2.5 py-1 text-slate-300 hover:text-white hover:bg-slate-800 font-mono text-xs font-bold rounded-lg transition-colors flex items-center gap-1 active:scale-95 touch-manipulation whitespace-nowrap"
                title="Fit Spoon to Screen"
              >
                <Compass className="w-4 h-4 text-cyan-400" />
                <span>FIT</span>
              </button>
            )}
          </div>
        </div>

        {/* Right Fade Gradient Mask */}
        {canScrollRight && (
          <div className="absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[#0B0F19] to-transparent z-10 pointer-events-none" />
        )}

        {/* Right Scroll Arrow */}
        {canScrollRight && (
          <button
            id="btn-scroll-tools-right"
            onClick={() => handleScroll("right")}
            className="absolute right-1 z-20 w-8 h-9 rounded-xl bg-slate-900/90 border border-slate-700 text-slate-300 hover:text-white flex items-center justify-center shadow-lg transition-all active:scale-95 touch-manipulation"
            title="Scroll secondary tools right"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </div>
  );
};
