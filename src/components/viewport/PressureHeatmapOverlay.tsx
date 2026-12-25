import React, { useState, useMemo } from "react";
import {
  Activity,
  Flame,
  ShieldCheck,
  AlertTriangle,
  Zap,
  ArrowDown,
  RotateCcw,
  Check,
  Sliders,
  ChevronDown,
  ChevronUp,
  X,
  Sparkles,
} from "lucide-react";
import { DesignState, Point2D } from "../../types/design";
import {
  analyzeUtensilPressurePoints,
  probePressureAtPoint,
  PressureAnalysisResult,
  PressureStation,
} from "../../analysis/pressureAnalysisEngine";
import { useDesignStore } from "../../state/useDesignStore";
import { useLanguage } from "../../state/useLanguage";
import { ambientAudio } from "../../utils/ambientCompanionAudio";

interface PressureHeatmapSvgLayerProps {
  design: DesignState;
  zoomLevel: number;
  mouseWorldCoords: Point2D | null;
  mainSvgPathD: string;
}

/**
 * Pure SVG Layer: Injected directly into the CAD Viewport SVG <g> element
 */
export const PressureHeatmapSvgLayer: React.FC<PressureHeatmapSvgLayerProps> = ({
  design,
  zoomLevel,
  mouseWorldCoords,
  mainSvgPathD,
}) => {
  const { displaySettings, parameters } = design;
  const loadN = displaySettings.pressureAnalysisLoadN ?? 20;
  const loadPos = displaySettings.pressureLoadPosition ?? "bowl_center";
  const displayMode = displaySettings.pressureDisplayMode ?? "both";

  const analysis: PressureAnalysisResult = useMemo(() => {
    return analyzeUtensilPressurePoints(design, {
      loadN,
      loadPosition: loadPos,
      targetSafetyFactor: 2.5,
    });
  }, [design, loadN, loadPos]);

  const hoverProbe = useMemo(() => {
    if (!mouseWorldCoords) return null;
    const { x, y } = mouseWorldCoords;
    if (x < 0 || x > parameters.overallLength) return null;
    return probePressureAtPoint(x, y, analysis);
  }, [mouseWorldCoords, analysis, parameters.overallLength]);

  const {
    criticalStation,
    gradientStops,
    stations,
  } = analysis;

  const strokeScale = 1 / zoomLevel;

  return (
    <g id="pressure-point-heatmap-svg-layer" className="pointer-events-none">
      <defs>
        {/* Mask clipped to utensil perimeter */}
        <clipPath id="pressure-spoon-boundary-clip">
          <path d={mainSvgPathD} />
        </clipPath>

        {/* Longitudinal Stress Heatmap Gradient */}
        <linearGradient id="pressureHeatmapGradient" x1="0%" y1="0%" x2="100%" y2="0%">
          {gradientStops.map((stop, idx) => (
            <stop key={`stop_${idx}`} offset={stop.offset} stopColor={stop.color} />
          ))}
        </linearGradient>

        {/* Transverse Outer-Fiber Strain Shading Gradient */}
        <linearGradient id="transverseFiberGradient" x1="0%" y1="100%" x2="0%" y2="0%">
          <stop offset="0%" stopColor="#000000" stopOpacity="0.45" />
          <stop offset="25%" stopColor="#ffffff" stopOpacity="0.1" />
          <stop offset="50%" stopColor="#000000" stopOpacity="0.0" />
          <stop offset="75%" stopColor="#ffffff" stopOpacity="0.1" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.45" />
        </linearGradient>

        {/* Pulsing Critical Stress Marker Filter */}
        <filter id="criticalGlow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation={3 / zoomLevel} result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      {/* Heatmap Layer Clipped to Spoon Perimeter */}
      <g clipPath="url(#pressure-spoon-boundary-clip)">
        {/* Main Stress Heatmap Color Wash */}
        {(displayMode === "heatmap" || displayMode === "both") && (
          <>
            <rect
              x={-10}
              y={-150}
              width={parameters.overallLength + 30}
              height={300}
              fill="url(#pressureHeatmapGradient)"
              opacity={0.82}
            />
            {/* Outer Fiber Bending Strain Multiplier Overlay */}
            <rect
              x={-10}
              y={-150}
              width={parameters.overallLength + 30}
              height={300}
              fill="url(#transverseFiberGradient)"
              style={{ mixBlendMode: "overlay" }}
            />
          </>
        )}

        {/* Iso-Stress Contour Ribs along Stations */}
        {(displayMode === "contours" || displayMode === "both") && (
          <g id="iso-stress-contours">
            {stations.map((st, idx) => {
              if (idx % 3 !== 0) return null; // Render every 3rd station for clean spacing
              return (
                <line
                  key={`iso_${idx}`}
                  x1={st.x}
                  y1={st.yBottom}
                  x2={st.x}
                  y2={st.yTop}
                  stroke={displayMode === "contours" ? st.colorHex : "#ffffff"}
                  strokeWidth={
                    st.isCritical
                      ? 1.8 * strokeScale
                      : st.stressRatio > 0.6
                      ? 1.2 * strokeScale
                      : 0.6 * strokeScale
                  }
                  strokeDasharray={st.isCritical ? undefined : `${2 * strokeScale},${2 * strokeScale}`}
                  opacity={st.isCritical ? 0.9 : 0.4}
                />
              );
            })}
          </g>
        )}

        {/* Perforation Stress Concentration Rings */}
        {stations
          .filter((s) => s.hasPerforation)
          .map((s, idx) => (
            <ellipse
              key={`perf_halo_${idx}`}
              cx={s.x}
              cy={0}
              rx={10}
              ry={s.widthMm * 0.45}
              fill="none"
              stroke="#ef4444"
              strokeWidth={1.5 * strokeScale}
              strokeDasharray={`${3 * strokeScale},${2 * strokeScale}`}
              opacity={0.7}
            />
          ))}
      </g>

      {/* Load Application Vector (Culinary Force on Bowl) */}
      <g id="load-vector-arrow" transform={`translate(${analysis.loadPositionMm}, 0)`}>
        {/* Arrow line pointing downward onto the bowl surface */}
        <line
          x1={0}
          y1={35}
          x2={0}
          y2={8}
          stroke="#f59e0b"
          strokeWidth={2.4 * strokeScale}
          strokeLinecap="round"
        />
        {/* Arrowhead */}
        <polygon
          points={`0,${2} ${-5 * strokeScale},${10 * strokeScale} ${5 * strokeScale},${10 * strokeScale}`}
          fill="#f59e0b"
        />
        {/* Force Label */}
        <g transform={`scale(${strokeScale}, ${-strokeScale})`}>
          <rect
            x={-35}
            y={-54}
            width={70}
            height={18}
            rx={4}
            fill="#18181b"
            fillOpacity={0.92}
            stroke="#f59e0b"
            strokeWidth={1}
          />
          <text
            x={0}
            y={-41}
            fill="#fbbf24"
            fontSize={9}
            fontWeight="bold"
            fontFamily="monospace"
            textAnchor="middle"
          >
            F = {loadN} N
          </text>
        </g>
      </g>

      {/* Fulcrum Pivot Indicator (Thumb / Forefinger Grip) */}
      <g id="fulcrum-pivot-marker" transform={`translate(${analysis.fulcrumPositionMm}, 0)`}>
        {/* Fulcrum triangle */}
        <polygon
          points={`0,${-14 * strokeScale} ${-7 * strokeScale},${-24 * strokeScale} ${7 * strokeScale},${-24 * strokeScale}`}
          fill="#3b82f6"
          stroke="#60a5fa"
          strokeWidth={1.2 * strokeScale}
        />
        {/* Fulcrum label */}
        <g transform={`scale(${strokeScale}, ${-strokeScale})`}>
          <rect
            x={-28}
            y={30}
            width={56}
            height={15}
            rx={3}
            fill="#0f172a"
            fillOpacity={0.9}
            stroke="#3b82f6"
            strokeWidth={0.8}
          />
          <text
            x={0}
            y={41}
            fill="#93c5fd"
            fontSize={8}
            fontWeight="bold"
            fontFamily="monospace"
            textAnchor="middle"
          >
            FULCRUM
          </text>
        </g>
      </g>

      {/* Critical Bottleneck Stress Ring */}
      {criticalStation && (
        <g
          id="critical-stress-callout"
          transform={`translate(${criticalStation.x}, 0)`}
        >
          {/* Pulsing ring */}
          <circle
            cx={0}
            cy={0}
            r={Math.max(12, criticalStation.widthMm * 0.65)}
            fill="none"
            stroke={criticalStation.isCritical ? "#ef4444" : "#f59e0b"}
            strokeWidth={2.2 * strokeScale}
            strokeDasharray={`${4 * strokeScale},${3 * strokeScale}`}
            filter="url(#criticalGlow)"
            opacity={0.95}
          />

          {/* Peak Stress Indicator Badge */}
          <g transform={`scale(${strokeScale}, ${-strokeScale})`}>
            <rect
              x={-50}
              y={-(criticalStation.widthMm * 0.65 + 34)}
              width={100}
              height={22}
              rx={5}
              fill="#1c1917"
              fillOpacity={0.95}
              stroke={criticalStation.isCritical ? "#ef4444" : "#f59e0b"}
              strokeWidth={1.2}
            />
            <text
              x={0}
              y={-(criticalStation.widthMm * 0.65 + 23)}
              fill={criticalStation.isCritical ? "#fca5a5" : "#fde68a"}
              fontSize={8.5}
              fontWeight="bold"
              fontFamily="monospace"
              textAnchor="middle"
            >
              PEAK: {criticalStation.equivalentStressMpa} MPa
            </text>
            <text
              x={0}
              y={-(criticalStation.widthMm * 0.65 + 13)}
              fill="#a8a29e"
              fontSize={7.5}
              fontFamily="monospace"
              textAnchor="middle"
            >
              SF: {criticalStation.safetyFactor}x • {criticalStation.thicknessMm}mm thk
            </text>
          </g>
        </g>
      )}

      {/* Dynamic Interactive Probe Reticle */}
      {hoverProbe && (
        <g
          id="hover-stress-reticle"
          transform={`translate(${hoverProbe.x}, ${hoverProbe.y})`}
        >
          <circle
            cx={0}
            cy={0}
            r={4 * strokeScale}
            fill="none"
            stroke="#ffffff"
            strokeWidth={1.5 * strokeScale}
          />
          <circle
            cx={0}
            cy={0}
            r={1.5 * strokeScale}
            fill={hoverProbe.colorHex}
          />
          {/* Live Data HUD Tag */}
          <g transform={`scale(${strokeScale}, ${-strokeScale})`}>
            <rect
              x={8}
              y={-28}
              width={110}
              height={38}
              rx={4}
              fill="#09090b"
              fillOpacity={0.92}
              stroke={hoverProbe.colorHex}
              strokeWidth={1}
            />
            <text
              x={14}
              y={-17}
              fill="#fafafa"
              fontSize={8.5}
              fontWeight="bold"
              fontFamily="monospace"
            >
              σ: {hoverProbe.stressMpa} MPa (SF: {hoverProbe.safetyFactor}x)
            </text>
            <text
              x={14}
              y={-7}
              fill="#a1a1aa"
              fontSize={7.5}
              fontFamily="monospace"
            >
              Thk: {hoverProbe.thicknessMm}mm • W: {hoverProbe.widthMm}mm
            </text>
            <text
              x={14}
              y={3}
              fill={hoverProbe.colorHex}
              fontSize={7.5}
              fontWeight="bold"
              fontFamily="monospace"
            >
              {hoverProbe.statusText}
            </text>
          </g>
        </g>
      )}
    </g>
  );
};

interface PressureAnalysisHudProps {
  design: DesignState;
}

/**
 * Pure HTML HUD Panel: Rendered in the Viewport container overlay
 */
export const PressureAnalysisHud: React.FC<PressureAnalysisHudProps> = ({ design }) => {
  const updateParameter = useDesignStore((s) => s.updateParameter);
  const togglePressureAnalysis = useDesignStore((s) => s.togglePressureAnalysis);
  const setPressureAnalysisLoad = useDesignStore((s) => s.setPressureAnalysisLoad);
  const setPressureLoadPosition = useDesignStore((s) => s.setPressureLoadPosition);
  const setPressureDisplayMode = useDesignStore((s) => s.setPressureDisplayMode);

  const [isHudCollapsed, setIsHudCollapsed] = useState(() => {
    if (typeof window !== "undefined") {
      return window.innerWidth < 1024;
    }
    return false;
  });
  const [activeTab, setActiveTab] = useState<"analysis" | "controls">("analysis");

  const { displaySettings, parameters } = design;
  const loadN = displaySettings.pressureAnalysisLoadN ?? 20;
  const loadPos = displaySettings.pressureLoadPosition ?? "bowl_center";
  const displayMode = displaySettings.pressureDisplayMode ?? "both";

  const analysis: PressureAnalysisResult = useMemo(() => {
    return analyzeUtensilPressurePoints(design, {
      loadN,
      loadPosition: loadPos,
      targetSafetyFactor: 2.5,
    });
  }, [design, loadN, loadPos]);

  const {
    maxStressMpa,
    minSafetyFactor,
    overallStatus,
    woodSpeciesName,
    morMpa,
    recommendedHandleThickness,
    suggestions,
  } = analysis;

  const handleApplyReinforcement = (
    param: "handleThickness" | "neckWidth" | "bowlDepth",
    value: number
  ) => {
    ambientAudio.playClick();
    updateParameter(param, value);
  };

  if (isHudCollapsed) {
    return (
      <div
        id="pressure-analysis-hud-collapsed"
        className="absolute bottom-3 left-28 z-40 select-none pointer-events-auto"
      >
        <button
          id="btn-expand-pressure-hud"
          onClick={() => setIsHudCollapsed(false)}
          className={`min-h-[44px] min-w-[44px] w-11 h-11 rounded-2xl border shadow-[0_4px_20px_rgba(0,0,0,0.6)] flex items-center justify-center backdrop-blur-md transition-all hover:scale-105 active:scale-95 touch-manipulation group ${
            overallStatus === "critical"
              ? "bg-red-950/90 border-red-500/60 text-red-400"
              : overallStatus === "caution"
              ? "bg-amber-950/90 border-amber-500/60 text-amber-400"
              : "bg-emerald-950/90 border-emerald-500/60 text-emerald-400"
          }`}
          title="Open FEA Structural Strain Heatmap Panel"
        >
          <Activity className="w-5 h-5 group-hover:scale-110 transition-transform animate-pulse" />
          <span className="sr-only">FEA Heatmap</span>
        </button>
      </div>
    );
  }

  return (
    <div
      id="pressure-analysis-hud-panel"
      className="absolute bottom-3 left-3 sm:bottom-4 sm:left-4 z-40 w-80 sm:w-96 max-w-[calc(100vw-24px)] bg-[#0c0a09]/95 backdrop-blur-xl border border-stone-800 rounded-2xl shadow-2xl text-stone-200 font-mono select-none overflow-hidden transition-all duration-200 pointer-events-auto"
    >
      {/* Header Bar */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-stone-900/80 border-b border-stone-800/80">
        <div className="flex items-center gap-2">
          <div
            className={`p-1.5 rounded-lg ${
              overallStatus === "critical"
                ? "bg-red-500/20 text-red-400 border border-red-500/40"
                : overallStatus === "caution"
                ? "bg-amber-500/20 text-amber-400 border border-amber-500/40"
                : "bg-emerald-500/20 text-emerald-400 border border-emerald-500/40"
            }`}
          >
            <Activity className="w-4 h-4 animate-pulse" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-stone-100 flex items-center gap-1.5">
              <span>Pressure-Point Analysis</span>
              <span className="text-[10px] px-1.5 py-0.2 rounded bg-stone-800 text-stone-400 border border-stone-700">
                FEA
              </span>
            </div>
            <div className="text-[10px] text-stone-400">
              {woodSpeciesName} (MOR: {morMpa} MPa)
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsHudCollapsed(true)}
            className="p-1 hover:bg-stone-800 rounded text-stone-400 hover:text-stone-100 transition-colors cursor-pointer"
            title="Collapse into small icon"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            onClick={() => togglePressureAnalysis()}
            className="p-1 hover:bg-red-500/20 rounded text-stone-400 hover:text-red-300 transition-colors cursor-pointer"
            title="Close Heatmap Overlay"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Expanded Content Body */}
      <div className="p-3.5 flex flex-col gap-3">
          {/* Top Status Banner */}
          <div
            className={`p-2.5 rounded-xl border flex items-center justify-between ${
              overallStatus === "critical"
                ? "bg-red-950/40 border-red-800/60 text-red-200"
                : overallStatus === "caution"
                ? "bg-amber-950/40 border-amber-800/60 text-amber-200"
                : "bg-emerald-950/40 border-emerald-800/60 text-emerald-200"
            }`}
          >
            <div className="flex items-center gap-2">
              {overallStatus === "critical" ? (
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
              ) : overallStatus === "caution" ? (
                <Flame className="w-4 h-4 text-amber-400 shrink-0" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              )}
              <div className="text-xs">
                <div className="font-bold leading-tight">
                  {overallStatus === "critical"
                    ? "High Rupture Risk at Bottleneck"
                    : overallStatus === "caution"
                    ? "Thickness Reinforcement Advised"
                    : "Optimal Structural Durability"}
                </div>
                <div className="text-[10px] text-stone-400 mt-0.5">
                  Target SF: 2.5x • Current: {minSafetyFactor}x
                </div>
              </div>
            </div>

            <div className="text-right">
              <div className="text-sm font-black tracking-tight text-stone-100">
                {maxStressMpa}{" "}
                <span className="text-[10px] text-stone-400 font-normal">MPa</span>
              </div>
              <div className="text-[10px] text-stone-400 uppercase">Max Stress</div>
            </div>
          </div>

          {/* Navigation Tabs: Analysis vs Controls */}
          <div className="flex bg-stone-900 rounded-lg p-0.5 border border-stone-800 text-xs">
            <button
              onClick={() => setActiveTab("analysis")}
              className={`flex-1 py-1 px-2 rounded-md font-bold transition-all cursor-pointer ${
                activeTab === "analysis"
                  ? "bg-stone-800 text-amber-300 shadow-sm"
                  : "text-stone-400 hover:text-stone-200"
              }`}
            >
              Recommendations ({suggestions.length})
            </button>
            <button
              onClick={() => setActiveTab("controls")}
              className={`flex-1 py-1 px-2 rounded-md font-bold transition-all cursor-pointer ${
                activeTab === "controls"
                  ? "bg-stone-800 text-amber-300 shadow-sm"
                  : "text-stone-400 hover:text-stone-200"
              }`}
            >
              Simulation Setup
            </button>
          </div>

          {/* TAB 1: Thickness Recommendations & Durability Guidance */}
          {activeTab === "analysis" && (
            <div className="flex flex-col gap-2 max-h-64 overflow-y-auto pr-1 custom-scrollbar">
              {/* Primary Reinforce Action Button */}
              {parameters.handleThickness < recommendedHandleThickness && (
                <div className="bg-amber-900/30 border border-amber-500/40 rounded-xl p-2.5 flex items-center justify-between">
                  <div>
                    <div className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>Auto-Reinforce Thickness</span>
                    </div>
                    <div className="text-[10px] text-stone-300 mt-0.5">
                      Update handle to {recommendedHandleThickness}mm to meet 2.5x safety factor.
                    </div>
                  </div>
                  <button
                    id="btn-apply-recommended-thickness"
                    onClick={() =>
                      handleApplyReinforcement("handleThickness", recommendedHandleThickness)
                    }
                    className="px-2.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-stone-950 font-bold text-xs rounded-lg transition-all active:scale-95 shadow-md flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Zap className="w-3 h-3 fill-current" />
                    <span>Apply</span>
                  </button>
                </div>
              )}

              {/* Suggestions List */}
              {suggestions.map((sug) => (
                <div
                  key={sug.id}
                  className="p-2.5 bg-stone-900/70 border border-stone-800 rounded-xl flex flex-col gap-1 text-xs"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-stone-200 flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          sug.severity === "danger"
                            ? "bg-red-400 shadow-[0_0_6px_#ef4444]"
                            : sug.severity === "caution"
                            ? "bg-amber-400 shadow-[0_0_6px_#f59e0b]"
                            : "bg-emerald-400"
                        }`}
                      />
                      {sug.title}
                    </span>
                    <span className="text-[10px] uppercase font-bold text-stone-500">
                      {sug.zone}
                    </span>
                  </div>

                  <p className="text-[11px] text-stone-400 leading-relaxed font-sans">
                    {sug.description}
                  </p>

                  <div className="flex items-center justify-between pt-1 border-t border-stone-800/80 text-[11px]">
                    <div className="text-stone-400">
                      Current: <span className="text-stone-200 font-bold">{sug.currentValue}</span>
                    </div>
                    <div className="text-amber-400 font-bold">
                      Target: {sug.recommendedValue}
                    </div>
                  </div>

                  {sug.actionParam && sug.actionValue && parameters[sug.actionParam] !== sug.actionValue && (
                    <button
                      onClick={() =>
                        handleApplyReinforcement(sug.actionParam!, sug.actionValue!)
                      }
                      className="mt-1 w-full py-1 bg-stone-800 hover:bg-stone-700 text-amber-300 font-bold rounded-lg transition-colors text-[11px] flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      <span>Apply {sug.actionParam === "handleThickness" ? "Thickness" : "Width"}: {sug.actionValue}mm</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {/* TAB 2: Simulation Controls (Load Force, Position, Heatmap Style) */}
          {activeTab === "controls" && (
            <div className="flex flex-col gap-3 text-xs">
              {/* Applied Load Slider */}
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between text-stone-300">
                  <span className="text-[11px] font-bold">Applied Culinary Load:</span>
                  <span className="text-amber-400 font-bold text-xs">{loadN} N ({((loadN * 1000) / 9.81 / 1000).toFixed(2)} kgf)</span>
                </div>
                <input
                  type="range"
                  min="5"
                  max="50"
                  step="1"
                  value={loadN}
                  onChange={(e) => setPressureAnalysisLoad(Number(e.target.value))}
                  className="w-full accent-amber-500 cursor-pointer"
                />
                {/* Quick Preset Buttons */}
                <div className="grid grid-cols-3 gap-1 pt-1">
                  <button
                    onClick={() => setPressureAnalysisLoad(8)}
                    className={`py-1 px-1.5 rounded text-[10px] border transition-colors cursor-pointer ${
                      loadN === 8
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold"
                        : "bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    Light (8N)
                  </button>
                  <button
                    onClick={() => setPressureAnalysisLoad(20)}
                    className={`py-1 px-1.5 rounded text-[10px] border transition-colors cursor-pointer ${
                      loadN === 20
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold"
                        : "bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    Sauce (20N)
                  </button>
                  <button
                    onClick={() => setPressureAnalysisLoad(35)}
                    className={`py-1 px-1.5 rounded text-[10px] border transition-colors cursor-pointer ${
                      loadN === 35
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300 font-bold"
                        : "bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    Dough (35N)
                  </button>
                </div>
              </div>

              {/* Load Position Selector */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-bold text-stone-300">
                  Force Application Point:
                </span>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    onClick={() => setPressureLoadPosition("bowl_tip")}
                    className={`py-1 px-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                      loadPos === "bowl_tip"
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300"
                        : "bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    Bowl Tip
                  </button>
                  <button
                    onClick={() => setPressureLoadPosition("bowl_center")}
                    className={`py-1 px-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                      loadPos === "bowl_center"
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300"
                        : "bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    Bowl Center
                  </button>
                  <button
                    onClick={() => setPressureLoadPosition("bowl_rim")}
                    className={`py-1 px-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                      loadPos === "bowl_rim"
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300"
                        : "bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    Bowl Shoulder
                  </button>
                </div>
              </div>

              {/* Display Mode: Heatmap vs Contours vs Both */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-bold text-stone-300">
                  Overlay Rendering Style:
                </span>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    onClick={() => setPressureDisplayMode("heatmap")}
                    className={`py-1 px-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                      displayMode === "heatmap"
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300"
                        : "bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    Heatmap
                  </button>
                  <button
                    onClick={() => setPressureDisplayMode("contours")}
                    className={`py-1 px-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                      displayMode === "contours"
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300"
                        : "bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    Iso-Contours
                  </button>
                  <button
                    onClick={() => setPressureDisplayMode("both")}
                    className={`py-1 px-1 rounded text-[10px] font-bold border transition-colors cursor-pointer ${
                      displayMode === "both"
                        ? "bg-amber-500/20 border-amber-500/60 text-amber-300"
                        : "bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200"
                    }`}
                  >
                    Both (HD)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Heatmap Legend Bar */}
          <div className="pt-2 border-t border-stone-800/80 flex flex-col gap-1">
            <div className="flex items-center justify-between text-[10px] text-stone-400 font-mono">
              <span>Safe (&lt;15 MPa)</span>
              <span>Moderate</span>
              <span>Critical (&gt;35 MPa)</span>
            </div>
            <div className="h-2 rounded-full w-full bg-gradient-to-r from-[#06b6d4] via-[#10b981] via-[#eab308] via-[#f97316] to-[#ef4444]" />
          </div>
        </div>
      </div>
  );
};
