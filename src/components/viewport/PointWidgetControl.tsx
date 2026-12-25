import React, { useState } from "react";
import { useDesignStore } from "../../state/useDesignStore";
import { useLanguage } from "../../state/useLanguage";
import { ControlPoint, Point2D } from "../../types/design";
import {
  alignPointTangents,
  smoothCurvesModifier,
} from "../../geometry/bezier";
import {
  Move,
  Sliders,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Crosshair,
  Maximize2,
  Minimize2,
  RotateCw,
  Compass,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Split,
  Layers,
  Wand2,
  RefreshCw,
  Eye,
  Activity,
  Zap,
} from "lucide-react";

interface PointWidgetControlProps {
  onClose?: () => void;
  isCompact?: boolean;
}

export const PointWidgetControl: React.FC<PointWidgetControlProps> = ({
  onClose,
  isCompact = false,
}) => {
  const store = useDesignStore();
  const { language } = useLanguage();
  const {
    design,
    activePointId,
    setActivePointId,
    updateControlPoint,
    updateDisplaySettings,
    setDesign,
  } = store;

  const [stepSize, setStepSize] = useState<number>(1); // mm step: 0.1, 1, 5, 10, 25
  const [smoothingFactor, setSmoothingFactor] = useState<number>(0.5);
  const [smoothingMethod, setSmoothingMethod] = useState<"catmull" | "laplacian" | "symmetrize">("catmull");
  const [activeTab, setActiveTab] = useState<"coords" | "handles" | "smooth" | "polyline">("coords");

  const isFront = design.displaySettings.viewMode === "front";
  const activeGeometry = isFront ? design.frontGeometry : design.topGeometry;
  const points = activeGeometry.points || [];
  const activePointIndex = points.findIndex((p) => p.id === activePointId);
  const activePoint: ControlPoint | null =
    activePointIndex >= 0 ? points[activePointIndex] : points[0] || null;

  const showPolyline = design.displaySettings.showPolylinePreview ?? false;
  const polylineResolution = design.displaySettings.polylineResolution ?? 8;

  // Navigation between points
  const handlePrevPoint = () => {
    if (points.length === 0) return;
    const prevIdx = (activePointIndex - 1 + points.length) % points.length;
    setActivePointId(points[prevIdx].id);
  };

  const handleNextPoint = () => {
    if (points.length === 0) return;
    const nextIdx = (activePointIndex + 1) % points.length;
    setActivePointId(points[nextIdx].id);
  };

  // Direct XY step movement
  const handleNudgeXY = (dx: number, dy: number) => {
    if (!activePoint) return;
    updateControlPoint(
      activePoint.id,
      activePoint.x + dx,
      activePoint.y + dy,
      activePoint.handleIn,
      activePoint.handleOut
    );
  };

  // Direct coordinate update
  const handleCoordChange = (axis: "x" | "y", value: number) => {
    if (!activePoint) return;
    if (axis === "x") {
      updateControlPoint(
        activePoint.id,
        value,
        activePoint.y,
        activePoint.handleIn,
        activePoint.handleOut
      );
    } else {
      updateControlPoint(
        activePoint.id,
        activePoint.x,
        value,
        activePoint.handleIn,
        activePoint.handleOut
      );
    }
  };

  // Handle tangent modifications
  const handleTangentNudge = (
    handleType: "in" | "out",
    dx: number,
    dy: number
  ) => {
    if (!activePoint) return;
    const currentHandle = handleType === "in" ? activePoint.handleIn : activePoint.handleOut;
    const newHandle: Point2D = {
      x: currentHandle.x + dx,
      y: currentHandle.y + dy,
    };

    updateControlPoint(
      activePoint.id,
      activePoint.x,
      activePoint.y,
      handleType === "in" ? newHandle : activePoint.handleIn,
      handleType === "out" ? newHandle : activePoint.handleOut
    );
  };

  // Tangent alignment mode (Smooth, Symmetric, Sharp, Horizontal, Vertical)
  const handleAlignTangents = (
    mode: "continuous" | "symmetric" | "sharp" | "horizontal" | "vertical"
  ) => {
    if (!activePoint) return;
    const aligned = alignPointTangents(activePoint, mode);
    updateControlPoint(
      aligned.id,
      aligned.x,
      aligned.y,
      aligned.handleIn,
      aligned.handleOut
    );
  };

  // Apply smooth curves modifier to entire active contour
  const handleApplySmoothModifier = () => {
    const smoothed = smoothCurvesModifier(activeGeometry, smoothingFactor, smoothingMethod);
    setDesign({
      ...design,
      ...(isFront ? { frontGeometry: smoothed } : { topGeometry: smoothed }),
    });
  };

  // Polyline Preview Toggle
  const handleTogglePolyline = (enabled: boolean) => {
    updateDisplaySettings({
      showPolylinePreview: enabled,
    });
  };

  const handleSetPolylineResolution = (res: number) => {
    updateDisplaySettings({
      polylineResolution: res,
    });
  };

  return (
    <div
      id="point-widget-control-panel"
      className="flex flex-col h-full bg-[#090D16] text-slate-100 font-mono text-xs overflow-hidden select-none"
    >
      {/* 1. Point Navigator & Header Strip */}
      <div className="p-3 bg-[#0F172A] border-b border-slate-800 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 rounded-lg bg-amber-500/20 border border-amber-500/50 flex items-center justify-center shrink-0">
            <Crosshair className="w-4 h-4 text-amber-400" />
          </div>
          <div className="truncate">
            <div className="font-mono font-bold text-amber-300 text-xs sm:text-sm truncate flex items-center gap-1.5">
              <span>{activePoint?.name || "Point Inspector"}</span>
              <span className="text-xs px-1.5 py-0.2 bg-slate-800 text-slate-300 rounded font-semibold">
                #{activePointIndex + 1}/{points.length}
              </span>
            </div>
            <div className="text-xs text-slate-300 font-mono flex items-center gap-1 mt-0.5">
              <span className="capitalize">{activePoint?.componentType || "profile"}</span>
              <span>•</span>
              <span className="text-amber-400 font-bold">
                X:{activePoint?.x.toFixed(1)} Y:{activePoint?.y.toFixed(1)}
              </span>
            </div>
          </div>
        </div>

        {/* Previous / Next Point Navigator */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={handlePrevPoint}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            title="Previous Control Point"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            onClick={handleNextPoint}
            className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 transition-colors"
            title="Next Control Point"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 2. Quick Point Selector Pill Ribbon */}
      <div className="px-2.5 py-2 bg-[#0B0F19] border-b border-slate-800/80 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
        {points.map((pt, idx) => {
          const isSelected = pt.id === activePointId;
          return (
            <button
              key={pt.id}
              onClick={() => setActivePointId(pt.id)}
              className={`px-2.5 py-1 rounded text-xs font-mono whitespace-nowrap transition-all flex items-center gap-1.5 border ${
                isSelected
                  ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold shadow-sm"
                  : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  isSelected ? "bg-amber-400" : "bg-slate-500"
                }`}
              />
              <span>{pt.name ? pt.name.split(" ")[0] : `P${idx + 1}`}</span>
            </button>
          );
        })}
      </div>

      {/* 3. Sub-Tab Switcher */}
      <div className="grid grid-cols-4 p-2 gap-1.5 bg-[#070A10] border-b border-slate-800 text-xs font-mono shrink-0">
        {[
          { id: "coords", label: "XY Pos", icon: Move },
          { id: "handles", label: "Tangents", icon: Sliders },
          { id: "smooth", label: "Smooth", icon: Wand2 },
          { id: "polyline", label: "Polyline", icon: Activity },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`py-1.5 rounded flex items-center justify-center gap-1.5 transition-all ${
                isActive
                  ? "bg-amber-500/20 text-amber-300 font-bold border border-amber-500/40"
                  : "bg-slate-900/60 text-slate-400 hover:text-slate-200"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* 4. Tab Content Area */}
      <div className="flex-1 p-3 overflow-y-auto space-y-3 font-mono">
        {/* TAB A: XY Coordinates & D-Pad Movement */}
        {activeTab === "coords" && (
          <div className="space-y-3">
            {/* Step Size Selector */}
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-300 font-medium">{language === "es" ? "Paso de Ajuste:" : "Nudge Step:"}</span>
              <div className="flex items-center gap-1">
                {[0.1, 1, 5, 10, 25].map((s) => (
                  <button
                    key={s}
                    onClick={() => setStepSize(s)}
                    className={`px-2 py-0.5 rounded font-mono text-xs ${
                      stepSize === s
                        ? "bg-amber-500 text-black font-bold"
                        : "bg-slate-800 text-slate-300 hover:text-white"
                    }`}
                  >
                    {s}mm
                  </button>
                ))}
              </div>
            </div>

            {/* Direct Coordinate Inputs */}
            <div className="grid grid-cols-2 gap-2 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
              {/* X Coordinate */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-red-400 font-bold">
                  <span>X (Length):</span>
                  <span>{activePoint?.x.toFixed(1)} mm</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleNudgeXY(-stepSize, 0)}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded"
                    title={`Nudge -${stepSize}mm`}
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    value={activePoint ? Number(activePoint.x.toFixed(1)) : 0}
                    onChange={(e) => handleCoordChange("x", parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-red-300 text-center font-bold text-xs sm:text-sm"
                  />
                  <button
                    onClick={() => handleNudgeXY(stepSize, 0)}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded"
                    title={`Nudge +${stepSize}mm`}
                  >
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Y Coordinate */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-emerald-400 font-bold">
                  <span>Y (Offset):</span>
                  <span>{activePoint?.y.toFixed(1)} mm</span>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => handleNudgeXY(0, -stepSize)}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded"
                    title={`Nudge -${stepSize}mm`}
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <input
                    type="number"
                    value={activePoint ? Number(activePoint.y.toFixed(1)) : 0}
                    onChange={(e) => handleCoordChange("y", parseFloat(e.target.value) || 0)}
                    className="w-full bg-slate-950 border border-slate-700 rounded px-2 py-1 text-emerald-300 text-center font-bold text-xs sm:text-sm"
                  />
                  <button
                    onClick={() => handleNudgeXY(0, stepSize)}
                    className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded"
                    title={`Nudge +${stepSize}mm`}
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive XY D-Pad & Radial Thumb Controller */}
            <div className="bg-slate-900/50 p-3 rounded-xl border border-slate-800 flex flex-col items-center justify-center gap-2.5">
              <span className="text-xs text-slate-300 font-bold uppercase tracking-wider">
                {language === "es" ? "Control Direccional 4-Vías" : "4-Way Precision D-Pad"}
              </span>

              <div className="relative w-32 h-32 flex items-center justify-center">
                {/* Center Target Indicator */}
                <div className="absolute w-9 h-9 rounded-full bg-amber-500/10 border border-amber-500/40 flex items-center justify-center">
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400 animate-pulse" />
                </div>

                {/* UP (+Y) */}
                <button
                  onClick={() => handleNudgeXY(0, stepSize)}
                  className="absolute top-0 w-9 h-9 rounded-lg bg-slate-800 hover:bg-emerald-600/30 border border-slate-700 hover:border-emerald-500 text-emerald-300 flex items-center justify-center transition-all shadow-md active:scale-95"
                  title={`Move Up (+${stepSize}mm)`}
                >
                  <ArrowUp className="w-4 h-4" />
                </button>

                {/* DOWN (-Y) */}
                <button
                  onClick={() => handleNudgeXY(0, -stepSize)}
                  className="absolute bottom-0 w-9 h-9 rounded-lg bg-slate-800 hover:bg-emerald-600/30 border border-slate-700 hover:border-emerald-500 text-emerald-300 flex items-center justify-center transition-all shadow-md active:scale-95"
                  title={`Move Down (-${stepSize}mm)`}
                >
                  <ArrowDown className="w-4 h-4" />
                </button>

                {/* LEFT (-X) */}
                <button
                  onClick={() => handleNudgeXY(-stepSize, 0)}
                  className="absolute left-0 w-9 h-9 rounded-lg bg-slate-800 hover:bg-red-600/30 border border-slate-700 hover:border-red-500 text-red-300 flex items-center justify-center transition-all shadow-md active:scale-95"
                  title={`Move Left (-${stepSize}mm)`}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                {/* RIGHT (+X) */}
                <button
                  onClick={() => handleNudgeXY(stepSize, 0)}
                  className="absolute right-0 w-9 h-9 rounded-lg bg-slate-800 hover:bg-red-600/30 border border-slate-700 hover:border-red-500 text-red-300 flex items-center justify-center transition-all shadow-md active:scale-95"
                  title={`Move Right (+${stepSize}mm)`}
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              {/* Quick Preset Alignments */}
              <div className="grid grid-cols-2 gap-2 w-full pt-1">
                <button
                  onClick={() => handleCoordChange("y", 0)}
                  className="py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-300 rounded border border-slate-700 transition-colors"
                  title="Snap Point Y to Centerline (Y=0)"
                >
                  Center Y = 0
                </button>
                <button
                  onClick={() => {
                    if (activePoint) {
                      // Round coordinates to integer mm
                      handleCoordChange("x", Math.round(activePoint.x));
                      handleCoordChange("y", Math.round(activePoint.y));
                    }
                  }}
                  className="py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-amber-300 rounded border border-slate-700 transition-colors"
                  title="Round XY to nearest whole mm"
                >
                  Snap Whole mm
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB B: Tangents & Enhanced Bézier Vector Handles */}
        {activeTab === "handles" && (() => {
          const inLen = activePoint ? Math.hypot(activePoint.handleIn.x, activePoint.handleIn.y) : 0;
          const inAng = activePoint ? (Math.atan2(activePoint.handleIn.y, activePoint.handleIn.x) * 180) / Math.PI : 0;
          const outLen = activePoint ? Math.hypot(activePoint.handleOut.x, activePoint.handleOut.y) : 0;
          const outAng = activePoint ? (Math.atan2(activePoint.handleOut.y, activePoint.handleOut.x) * 180) / Math.PI : 0;

          const setPolarHandle = (type: "in" | "out", length: number, angleDeg: number) => {
            if (!activePoint) return;
            const rad = (angleDeg * Math.PI) / 180;
            const vec = { x: Math.cos(rad) * length, y: Math.sin(rad) * length };
            updateControlPoint(
              activePoint.id,
              activePoint.x,
              activePoint.y,
              type === "in" ? vec : activePoint.handleIn,
              type === "out" ? vec : activePoint.handleOut
            );
          };

          const handleInsertMidpoint = () => {
            if (!activePoint || points.length < 2) return;
            const nextIdx = (activePointIndex + 1) % points.length;
            const nextPt = points[nextIdx];
            const mx = (activePoint.x + nextPt.x) * 0.5;
            const my = (activePoint.y + nextPt.y) * 0.5;
            store.addFreeControlPoint(mx, my, `P${points.length + 1}`);
          };

          const handleDeleteCurrent = () => {
            if (!activePoint || points.length <= 3) return;
            store.deleteControlPoint(activePoint.id);
          };

          return (
            <div className="space-y-3">
              {/* Tangent Mode Presets */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-cyan-400 font-bold uppercase tracking-wider">
                    {language === "es" ? "Modos de Tangente" : "Tangent Modes"}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={handleInsertMidpoint}
                      className="px-2 py-1 bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 rounded text-[10px] font-bold transition-colors"
                      title="Insert midpoint control node after active point"
                    >
                      + Node
                    </button>
                    <button
                      onClick={handleDeleteCurrent}
                      disabled={points.length <= 3}
                      className="px-2 py-1 bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-30 border border-rose-500/40 text-rose-300 rounded text-[10px] font-bold transition-colors"
                      title="Delete selected control node"
                    >
                      Delete
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: "continuous", label: "Smooth", desc: "Collinear tangent" },
                    { id: "symmetric", label: "Symmetric", desc: "Equal & opposite" },
                    { id: "sharp", label: "Corner", desc: "Zero handles" },
                    { id: "horizontal", label: "Lock H", desc: "Horizontal (dy=0)" },
                    { id: "vertical", label: "Lock V", desc: "Vertical (dx=0)" },
                  ].map((mode) => (
                    <button
                      key={mode.id}
                      onClick={() => handleAlignTangents(mode.id as any)}
                      className="px-2 py-1.5 bg-[#0D1320] hover:bg-[#141E33] border border-slate-700/80 hover:border-cyan-400/60 rounded text-center transition-colors text-[11px] font-semibold text-slate-200 hover:text-cyan-300"
                      title={mode.desc}
                    >
                      {mode.label}
                    </button>
                  ))}
                  <button
                    onClick={() => store.toggleSymmetry()}
                    className={`px-2 py-1.5 border rounded text-center transition-colors text-[11px] font-semibold ${
                      design.parameters.symmetry
                        ? "bg-amber-500/20 border-amber-400/60 text-amber-300"
                        : "bg-[#0D1320] border-slate-700/80 text-slate-400 hover:text-white"
                    }`}
                  >
                    Mirror {design.parameters.symmetry ? "ON" : "OFF"}
                  </button>
                </div>
              </div>

              {/* Handle IN Polar + Cartesian Controls */}
              <div className="bg-[#0B101B] p-2.5 rounded-lg border border-cyan-500/25 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-cyan-300 font-bold">
                  <span>HANDLE IN</span>
                  <span className="tabular-nums text-slate-300">
                    {inLen.toFixed(1)}mm @ {inAng.toFixed(0)}°
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="w-8">LEN</span>
                    <input
                      type="range"
                      min="0"
                      max="80"
                      step="0.5"
                      value={Math.min(80, inLen)}
                      onChange={(e) => setPolarHandle("in", parseFloat(e.target.value), inAng)}
                      className="flex-1 h-1.5 bg-slate-800 rounded accent-cyan-400 cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="w-8">ANG</span>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      step="1"
                      value={inAng}
                      onChange={(e) => setPolarHandle("in", Math.max(0.5, inLen), parseFloat(e.target.value))}
                      className="flex-1 h-1.5 bg-slate-800 rounded accent-cyan-400 cursor-pointer"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/80 text-[10px]">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">dx {activePoint?.handleIn.x.toFixed(1)}</span>
                    <div className="flex gap-1">
                      <button onClick={() => handleTangentNudge("in", -2, 0)} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200">-2</button>
                      <button onClick={() => handleTangentNudge("in", 2, 0)} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200">+2</button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">dy {activePoint?.handleIn.y.toFixed(1)}</span>
                    <div className="flex gap-1">
                      <button onClick={() => handleTangentNudge("in", 0, -2)} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200">-2</button>
                      <button onClick={() => handleTangentNudge("in", 0, 2)} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200">+2</button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Handle OUT Polar + Cartesian Controls */}
              <div className="bg-[#0B101B] p-2.5 rounded-lg border border-amber-500/25 space-y-2">
                <div className="flex items-center justify-between text-[11px] text-amber-300 font-bold">
                  <span>HANDLE OUT</span>
                  <span className="tabular-nums text-slate-300">
                    {outLen.toFixed(1)}mm @ {outAng.toFixed(0)}°
                  </span>
                </div>
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="w-8">LEN</span>
                    <input
                      type="range"
                      min="0"
                      max="80"
                      step="0.5"
                      value={Math.min(80, outLen)}
                      onChange={(e) => setPolarHandle("out", parseFloat(e.target.value), outAng)}
                      className="flex-1 h-1.5 bg-slate-800 rounded accent-amber-400 cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-400">
                    <span className="w-8">ANG</span>
                    <input
                      type="range"
                      min="-180"
                      max="180"
                      step="1"
                      value={outAng}
                      onChange={(e) => setPolarHandle("out", Math.max(0.5, outLen), parseFloat(e.target.value))}
                      className="flex-1 h-1.5 bg-slate-800 rounded accent-amber-400 cursor-pointer"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800/80 text-[10px]">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">dx {activePoint?.handleOut.x.toFixed(1)}</span>
                    <div className="flex gap-1">
                      <button onClick={() => handleTangentNudge("out", -2, 0)} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200">-2</button>
                      <button onClick={() => handleTangentNudge("out", 2, 0)} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200">+2</button>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400">dy {activePoint?.handleOut.y.toFixed(1)}</span>
                    <div className="flex gap-1">
                      <button onClick={() => handleTangentNudge("out", 0, -2)} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200">-2</button>
                      <button onClick={() => handleTangentNudge("out", 0, 2)} className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 rounded text-slate-200">+2</button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          );
        })()}

        {/* TAB C: Smooth Curves Modifier Engine */}
        {activeTab === "smooth" && (
          <div className="space-y-3">
            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-xs sm:text-sm font-bold text-amber-400">
                <div className="flex items-center gap-1.5">
                  <Wand2 className="w-4 h-4" />
                  <span>{language === "es" ? "Modificador de Curvas Suaves" : "Smooth Curves Modifier"}</span>
                </div>
                <span>{(smoothingFactor * 100).toFixed(0)}%</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                {language === "es"
                  ? "Armoniza automáticamente las tensiones y tangentes de todos los puntos de control para eliminar ondulaciones y garantizar curvas aerodinámicas de grado alimentario."
                  : "Harmonizes tangent angles and handles across all spline nodes to eliminate inflection ripples and ensure aerodynamic, organic transitions."}
              </p>

              {/* Smoothing Factor Slider */}
              <div className="space-y-1.5 pt-1">
                <input
                  type="range"
                  min="0.1"
                  max="1.0"
                  step="0.05"
                  value={smoothingFactor}
                  onChange={(e) => setSmoothingFactor(parseFloat(e.target.value))}
                  className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                />
              </div>

              {/* Algorithm Method Selector */}
              <div className="pt-2.5 border-t border-slate-800 space-y-1.5">
                <span className="text-xs text-slate-300 font-bold block">
                  {language === "es" ? "Algoritmo de Suavizado:" : "Smoothing Algorithm:"}
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { id: "catmull", label: "Catmull-Rom" },
                    { id: "laplacian", label: "Laplacian" },
                    { id: "symmetrize", label: "Symmetric" },
                  ].map((m) => (
                    <button
                      key={m.id}
                      onClick={() => setSmoothingMethod(m.id as any)}
                      className={`py-1.5 rounded text-xs font-mono border transition-all font-semibold ${
                        smoothingMethod === m.id
                          ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                          : "bg-slate-950 border-slate-800 text-slate-300 hover:text-white"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Execute Smooth Curves Button */}
              <button
                onClick={handleApplySmoothModifier}
                className="w-full mt-2 py-2 bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-400 text-slate-950 font-bold rounded-lg shadow-md flex items-center justify-center gap-1.5 transition-all active:scale-98 text-xs sm:text-sm"
              >
                <Sparkles className="w-4 h-4" />
                <span>{language === "es" ? "Aplicar Suavizado Global" : "Apply Smooth Curves"}</span>
              </button>
            </div>
          </div>
        )}

        {/* TAB D: Polyline Preview Mode */}
        {activeTab === "polyline" && (
          <div className="space-y-3">
            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-cyan-400">
                  <Activity className="w-4 h-4" />
                  <span>{language === "es" ? "Vista Previa Polilínea (Cage)" : "Polyline Chord Preview"}</span>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={showPolyline}
                    onChange={(e) => handleTogglePolyline(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed font-sans">
                {language === "es"
                  ? "Muestra la jaula poligonal discretizada y los nodos de segmentación lineal para maquinado CNC, fresado y exportación DXF/G-Code."
                  : "Inspect discrete linear chord segments, chord deviations, and facet resolution for CNC toolpaths, laser cutting, and DXF discretization."}
              </p>

              {showPolyline && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300">{language === "es" ? "Resolución (Segmentos):" : "Resolution (Chords/Curve):"}</span>
                    <span className="text-cyan-300 font-bold">{polylineResolution} segments</span>
                  </div>
                  <input
                    type="range"
                    min="2"
                    max="32"
                    step="1"
                    value={polylineResolution}
                    onChange={(e) => handleSetPolylineResolution(parseInt(e.target.value))}
                    className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-cyan-500"
                  />
                  <div className="flex justify-between text-xs text-slate-400 font-mono">
                    <span>Coarse (2)</span>
                    <span>Standard (8)</span>
                    <span>Ultra Fine (32)</span>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
