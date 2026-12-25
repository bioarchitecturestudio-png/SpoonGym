import React, { useState, useMemo } from "react";
import { useDesignStore } from "../../state/useDesignStore";
import { useLanguage } from "../../state/useLanguage";
import {
  HolePerforationItem,
  HoleShapeType,
  HolePatternType,
  Point2D,
} from "../../types/design";
import {
  evaluateAllPerforations,
  evaluatePerforationItem,
  PERFORATION_PRESETS,
} from "../../geometry/holeGenerator";
import { calculatePolygonFillets } from "../../geometry/fillet";
import {
  Circle,
  Plus,
  Trash2,
  Copy,
  Layers,
  Sparkles,
  Sliders,
  Maximize2,
  X,
  Check,
  RotateCw,
  Compass,
  CornerDownRight,
  Eye,
  Grid,
  Eraser,
} from "lucide-react";

export const HolesGeneratorModal: React.FC = () => {
  const {
    design,
    isHolesModalOpen,
    setHolesModalOpen,
    setCustomPerforations,
    addCustomPerforation,
    updateCustomPerforation,
    deleteCustomPerforation,
    eraseAllHoles,
  } = useDesignStore();
  const { language } = useLanguage();

  const parameters = design.parameters;
  const bowlLength = parameters.bowlLength || 80;
  const bowlWidth = parameters.bowlWidth || 50;

  // Active item index
  const perforations = parameters.customPerforations || [];
  const [selectedId, setSelectedId] = useState<string | null>(
    perforations.length > 0 ? perforations[0].id : null
  );
  const [showPolylineCage, setShowPolylineCage] = useState(true);

  const activeItem = useMemo(() => {
    return (
      perforations.find((p) => p.id === selectedId) ||
      (perforations.length > 0 ? perforations[0] : null)
    );
  }, [perforations, selectedId]);

  if (!isHolesModalOpen) return null;

  const handleAddNew = (shape: HoleShapeType = "slot") => {
    const newItem: HolePerforationItem = {
      id: `perf_${Date.now()}`,
      name:
        shape === "slot"
          ? "Brewing Slot"
          : shape === "regular_polygon"
          ? "Hex Aerator"
          : "Perforation Hole",
      shapeType: shape,
      center: { x: Math.round(bowlLength * 0.5), y: 0 },
      radius: 10,
      width: 24,
      height: 8,
      sides: 6,
      rotationDeg: shape === "slot" ? 90 : 0,
      filletRadius: 3,
      pattern: "single",
      patternCount: 1,
      patternSpacing: 16,
      enabled: true,
    };
    addCustomPerforation(newItem);
    setSelectedId(newItem.id);
  };

  const handleApplyPreset = (presetId: string) => {
    const preset = PERFORATION_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const config = preset.createConfig(bowlLength, bowlWidth);
    addCustomPerforation(config);
    setSelectedId(config.id);
  };

  // Preview evaluation
  const evaluatedInstances = evaluateAllPerforations(perforations);

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 select-none animate-fadeIn">
      <div className="bg-[#0B0F19] text-[#F8FAFC] border border-amber-500/40 rounded-2xl w-full max-w-5xl h-[90vh] flex flex-col shadow-2xl overflow-hidden font-mono">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Circle className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-amber-300">
                {language === "es"
                  ? "Generador de Orificios y Perforaciones (CAD & Fillet)"
                  : "Holes & Perforations Generator (CAD Fillet Tool)"}
              </h2>
              <p className="text-xs text-slate-400">
                {language === "es"
                  ? "Diseño paramétrico de polilíneas, polígonos por centro y fileteado de curvas"
                  : "Parametric polygon & polyline hole design with corner fillet algorithm"}
              </p>
            </div>
          </div>

          <button
            onClick={() => setHolesModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Main Content: Left Inspector / Controls & Right 2D Interactive Stage */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Panel: Controls */}
          <div className="w-full lg:w-96 border-b lg:border-b-0 lg:border-r border-white/10 p-4 overflow-y-auto space-y-4 bg-slate-950/40 custom-scrollbar">
            {/* Perforation Items List */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                <span>
                  {language === "es" ? "Perforaciones Activas" : "Active Perforations"} (
                  {perforations.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={eraseAllHoles}
                    className="px-2 py-0.5 rounded bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 text-[10px] flex items-center gap-1 transition-all"
                    title={language === "es" ? "Borrar orificios de la plantilla" : "Erase all holes from preset"}
                  >
                    <Eraser className="w-3 h-3" />
                    <span>{language === "es" ? "Borrar Orificios" : "Erase Holes"}</span>
                  </button>
                  <button
                    onClick={() => handleAddNew("slot")}
                    className="px-2 py-0.5 rounded bg-amber-600/30 hover:bg-amber-600/50 text-amber-300 border border-amber-500/40 text-[10px] flex items-center gap-1 transition-all"
                    title="Add new slot"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Slot</span>
                  </button>
                  <button
                    onClick={() => handleAddNew("regular_polygon")}
                    className="px-2 py-0.5 rounded bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40 text-[10px] flex items-center gap-1 transition-all"
                    title="Add regular polygon"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Polygon</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {perforations.length === 0 ? (
                  <div className="p-3 text-center text-xs text-slate-500 border border-dashed border-slate-800 rounded-xl">
                    {language === "es"
                      ? "Sin orificios configurados. Agrega uno o carga un preset abajo."
                      : "No perforations added yet. Add one or pick a preset below."}
                  </div>
                ) : (
                  perforations.map((perf) => {
                    const isSelected = perf.id === activeItem?.id;
                    return (
                      <div
                        key={perf.id}
                        onClick={() => setSelectedId(perf.id)}
                        className={`flex items-center justify-between px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-all ${
                          isSelected
                            ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                            : "bg-slate-900/60 border-slate-800 text-slate-300 hover:border-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2 truncate">
                          <input
                            type="checkbox"
                            checked={perf.enabled}
                            onChange={(e) => {
                              e.stopPropagation();
                              updateCustomPerforation(perf.id, {
                                enabled: e.target.checked,
                              });
                            }}
                            className="rounded accent-amber-500"
                          />
                          <span className="truncate">{perf.name}</span>
                        </div>

                        <div className="flex items-center gap-1">
                          <span className="text-[10px] px-1.5 py-0.5 bg-black/40 rounded text-slate-400">
                            {perf.shapeType === "regular_polygon"
                              ? `${perf.sides}-gon`
                              : perf.shapeType}
                          </span>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteCustomPerforation(perf.id);
                            }}
                            className="p-1 text-slate-500 hover:text-red-400 rounded transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Quick Presets Carousel */}
            <div className="space-y-1.5 pt-2 border-t border-slate-800">
              <span className="text-[11px] font-bold text-amber-400">
                {language === "es" ? "Plantillas Rápidas (Brewing & Drain):" : "Quick Presets:"}
              </span>
              <div
                id="holes-presets-button-bar"
                className="flex items-center gap-2 overflow-x-auto scroll-smooth overscroll-x-contain touch-pan-x scrollbar-none py-1 snap-x"
                style={{ WebkitOverflowScrolling: "touch" }}
              >
                {PERFORATION_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => handleApplyPreset(preset.id)}
                    className="min-h-[44px] min-w-[170px] max-w-[220px] p-2.5 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-800 hover:border-amber-500/40 text-left text-xs transition-all group shrink-0 snap-start active:scale-95 touch-manipulation cursor-pointer"
                  >
                    <div className="font-bold text-slate-200 group-hover:text-amber-300 truncate">
                      {preset.name}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {preset.tagline}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Active Item Parameter Editors */}
            {activeItem && (
              <div className="space-y-3 pt-3 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wider">
                    {language === "es" ? "Parámetros del Orificio" : "Hole Geometry & Fillet"}
                  </span>
                  <input
                    type="text"
                    value={activeItem.name}
                    onChange={(e) =>
                      updateCustomPerforation(activeItem.id, { name: e.target.value })
                    }
                    className="w-32 bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-xs text-slate-200"
                  />
                </div>

                {/* Shape Selector */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">
                    {language === "es" ? "Tipo de Geometría:" : "Geometry Type:"}
                  </label>
                  <div className="grid grid-cols-4 gap-1 text-[11px]">
                    {[
                      { id: "slot", label: "Slot" },
                      { id: "regular_polygon", label: "Polygon" },
                      { id: "rectangle", label: "Rect" },
                      { id: "circle", label: "Circle" },
                    ].map((st) => (
                      <button
                        key={st.id}
                        onClick={() =>
                          updateCustomPerforation(activeItem.id, {
                            shapeType: st.id as HoleShapeType,
                          })
                        }
                        className={`py-1 rounded border text-center transition-all ${
                          activeItem.shapeType === st.id
                            ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                            : "bg-slate-900 border-slate-800 text-slate-400"
                        }`}
                      >
                        {st.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 🌟 FILLET TOOL (Corner Rounding Radius) */}
                <div className="p-2.5 rounded-xl bg-amber-950/20 border border-amber-500/40 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-amber-300 flex items-center gap-1">
                      <CornerDownRight className="w-3.5 h-3.5 text-amber-400" />
                      <span>{language === "es" ? "Radio de Filete (Fillet Tool):" : "Fillet Radius (CAD):"}</span>
                    </span>
                    <span className="font-bold text-amber-400">{activeItem.filletRadius} mm</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="15"
                    step="0.5"
                    value={activeItem.filletRadius}
                    onChange={(e) =>
                      updateCustomPerforation(activeItem.id, {
                        filletRadius: parseFloat(e.target.value),
                      })
                    }
                    className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500"
                  />
                  <div className="text-[9px] text-slate-400 leading-tight">
                    {language === "es"
                      ? "Calcula puntos tangenciales en vértices y genera arcos Bézier continuos para mecanizado CNC."
                      : "Computes tangent offsets along polyline edges and smooths sharp corners with CNC-ready arcs."}
                  </div>
                </div>

                {/* Center Position (Set by Center) */}
                <div className="space-y-2">
                  <label className="text-[10px] text-slate-400">
                    {language === "es" ? "Centro (X / Y) en mm:" : "Center Position (X / Y) in mm:"}
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center justify-between bg-slate-900 px-2 py-1 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400">X:</span>
                      <input
                        type="number"
                        value={activeItem.center.x}
                        onChange={(e) =>
                          updateCustomPerforation(activeItem.id, {
                            center: {
                              ...activeItem.center,
                              x: parseFloat(e.target.value) || 0,
                            },
                          })
                        }
                        className="w-16 bg-transparent text-right text-xs text-amber-400 font-bold focus:outline-none"
                      />
                      <span className="text-[9px] text-slate-500">mm</span>
                    </div>
                    <div className="flex items-center justify-between bg-slate-900 px-2 py-1 rounded border border-slate-800">
                      <span className="text-[10px] text-slate-400">Y:</span>
                      <input
                        type="number"
                        value={activeItem.center.y}
                        onChange={(e) =>
                          updateCustomPerforation(activeItem.id, {
                            center: {
                              ...activeItem.center,
                              y: parseFloat(e.target.value) || 0,
                            },
                          })
                        }
                        className="w-16 bg-transparent text-right text-xs text-amber-400 font-bold focus:outline-none"
                      />
                      <span className="text-[9px] text-slate-500">mm</span>
                    </div>
                  </div>
                </div>

                {/* Shape Dimensions */}
                {activeItem.shapeType === "slot" || activeItem.shapeType === "rectangle" ? (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>{language === "es" ? "Ancho:" : "Width:"}</span>
                        <span className="text-amber-400">{activeItem.width} mm</span>
                      </div>
                      <input
                        type="range"
                        min="4"
                        max="80"
                        value={activeItem.width}
                        onChange={(e) =>
                          updateCustomPerforation(activeItem.id, {
                            width: parseFloat(e.target.value),
                          })
                        }
                        className="w-full h-1 bg-slate-800 rounded appearance-none accent-amber-500"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="flex justify-between text-[10px] text-slate-400">
                        <span>{language === "es" ? "Alto:" : "Height:"}</span>
                        <span className="text-amber-400">{activeItem.height} mm</span>
                      </div>
                      <input
                        type="range"
                        min="2"
                        max="80"
                        value={activeItem.height}
                        onChange={(e) =>
                          updateCustomPerforation(activeItem.id, {
                            height: parseFloat(e.target.value),
                          })
                        }
                        className="w-full h-1 bg-slate-800 rounded appearance-none accent-amber-500"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>{language === "es" ? "Radio circunscrito:" : "Radius:"}</span>
                      <span className="text-amber-400">{activeItem.radius} mm</span>
                    </div>
                    <input
                      type="range"
                      min="3"
                      max="40"
                      value={activeItem.radius}
                      onChange={(e) =>
                        updateCustomPerforation(activeItem.id, {
                          radius: parseFloat(e.target.value),
                        })
                      }
                      className="w-full h-1 bg-slate-800 rounded appearance-none accent-amber-500"
                    />

                    {activeItem.shapeType === "regular_polygon" && (
                      <div className="space-y-1 pt-1">
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span>{language === "es" ? "Lados del Polígono:" : "Polygon Sides:"}</span>
                          <span className="text-amber-400">{activeItem.sides}</span>
                        </div>
                        <div className="grid grid-cols-5 gap-1 text-[10px]">
                          {[3, 4, 5, 6, 8].map((s) => (
                            <button
                              key={s}
                              onClick={() =>
                                updateCustomPerforation(activeItem.id, { sides: s })
                              }
                              className={`py-1 rounded border text-center ${
                                activeItem.sides === s
                                  ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                                  : "bg-slate-900 border-slate-800 text-slate-400"
                              }`}
                            >
                              {s}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Rotation */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] text-slate-400">
                    <span>{language === "es" ? "Rotación:" : "Rotation:"}</span>
                    <span className="text-amber-400">{activeItem.rotationDeg}°</span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="360"
                    step="5"
                    value={activeItem.rotationDeg}
                    onChange={(e) =>
                      updateCustomPerforation(activeItem.id, {
                        rotationDeg: parseFloat(e.target.value),
                      })
                    }
                    className="w-full h-1 bg-slate-800 rounded appearance-none accent-amber-500"
                  />
                </div>

                {/* Array Pattern Tools */}
                <div className="pt-2 border-t border-slate-800 space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                    <span>{language === "es" ? "Arreglo / Patrón:" : "Array Pattern:"}</span>
                    <span className="text-[10px] text-amber-400 uppercase">
                      {activeItem.pattern}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1 text-[10px]">
                    {[
                      { id: "single", label: "Single" },
                      { id: "linear_x", label: "Array X" },
                      { id: "linear_y", label: "Array Y" },
                      { id: "grid", label: "Grid" },
                    ].map((p) => (
                      <button
                        key={p.id}
                        onClick={() =>
                          updateCustomPerforation(activeItem.id, {
                            pattern: p.id as HolePatternType,
                          })
                        }
                        className={`py-1 rounded border text-center ${
                          activeItem.pattern === p.id
                            ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                            : "bg-slate-900 border-slate-800 text-slate-400"
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  {activeItem.pattern !== "single" && (
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span>{language === "es" ? "Cantidad:" : "Count:"}</span>
                          <span className="text-amber-400">{activeItem.patternCount}</span>
                        </div>
                        <input
                          type="range"
                          min="2"
                          max="9"
                          value={activeItem.patternCount}
                          onChange={(e) =>
                            updateCustomPerforation(activeItem.id, {
                              patternCount: parseInt(e.target.value, 10),
                            })
                          }
                          className="w-full h-1 bg-slate-800 rounded appearance-none accent-amber-500"
                        />
                      </div>
                      <div className="space-y-1">
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span>{language === "es" ? "Espaciado:" : "Spacing:"}</span>
                          <span className="text-amber-400">{activeItem.patternSpacing} mm</span>
                        </div>
                        <input
                          type="range"
                          min="8"
                          max="50"
                          value={activeItem.patternSpacing}
                          onChange={(e) =>
                            updateCustomPerforation(activeItem.id, {
                              patternSpacing: parseFloat(e.target.value),
                            })
                          }
                          className="w-full h-1 bg-slate-800 rounded appearance-none accent-amber-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Panel: Interactive CAD Viewport */}
          <div className="flex-1 flex flex-col bg-[#05070e] relative overflow-hidden">
            {/* Viewport Toolbar */}
            <div className="h-10 border-b border-white/10 px-4 flex items-center justify-between text-xs text-slate-400 bg-slate-950/60 z-10">
              <div className="flex items-center gap-3">
                <span className="text-amber-400 font-bold">2D CAD VIEW: SPOON BOWL PERFORATIONS</span>
                <span className="text-[11px] text-slate-500">
                  Bowl: {bowlLength} × {bowlWidth} mm
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setShowPolylineCage(!showPolylineCage)}
                  className={`px-2 py-1 rounded text-[11px] flex items-center gap-1 border transition-all ${
                    showPolylineCage
                      ? "bg-amber-500/20 border-amber-500 text-amber-300"
                      : "bg-slate-900 border-slate-800 text-slate-400"
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{language === "es" ? "Jaula Polilínea" : "Polyline Cage"}</span>
                </button>
              </div>
            </div>

            {/* SVG Visualizer */}
            <div className="flex-1 flex items-center justify-center p-4 relative">
              <svg
                viewBox={`-10 ${-bowlWidth * 0.7} ${bowlLength + 20} ${bowlWidth * 1.4}`}
                className="w-full h-full max-h-[500px]"
                preserveAspectRatio="xMidYMid meet"
              >
                <defs>
                  <pattern id="cadGrid" width="10" height="10" patternUnits="userSpaceOnUse">
                    <path d="M 10 0 L 0 0 0 10" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="0.5" />
                  </pattern>
                  <radialGradient id="woodBowlGradient" cx="40%" cy="50%" r="60%">
                    <stop offset="0%" stopColor="#451a03" />
                    <stop offset="70%" stopColor="#291205" />
                    <stop offset="100%" stopColor="#1a0a02" />
                  </radialGradient>
                </defs>

                {/* Grid Background */}
                <rect
                  x="-20"
                  y={-bowlWidth}
                  width={bowlLength + 40}
                  height={bowlWidth * 2}
                  fill="url(#cadGrid)"
                />

                {/* Centerline Datum */}
                <line
                  x1="-5"
                  y1="0"
                  x2={bowlLength + 10}
                  y2="0"
                  stroke="#3b82f6"
                  strokeWidth="0.6"
                  strokeDasharray="4,2"
                />

                {/* Approximate Utensil Bowl Silhouette */}
                <ellipse
                  cx={bowlLength * 0.48}
                  cy="0"
                  rx={bowlLength * 0.48}
                  ry={bowlWidth * 0.46}
                  fill="url(#woodBowlGradient)"
                  stroke="#b45309"
                  strokeWidth="1.2"
                />

                {/* All Generated Perforation Instances */}
                {evaluatedInstances.map((inst) => (
                  <g key={inst.id} id={inst.id}>
                    {/* Polyline / Polygon Cage (dashed) */}
                    {showPolylineCage && (
                      <polygon
                        points={inst.rawVertices.map((v) => `${v.x},${v.y}`).join(" ")}
                        fill="none"
                        stroke="#06b6d4"
                        strokeWidth="0.6"
                        strokeDasharray="2,2"
                        opacity="0.8"
                      />
                    )}

                    {/* Smooth Filleted Hole Void */}
                    <path
                      d={inst.svgPath}
                      fill="#05070e"
                      stroke="#f59e0b"
                      strokeWidth="1.2"
                    />

                    {/* Inner Chamfer Bevel Ring */}
                    <path
                      d={inst.svgPath}
                      fill="none"
                      stroke="rgba(251, 191, 36, 0.4)"
                      strokeWidth="0.5"
                      strokeDasharray="1.5,1.5"
                    />

                    {/* Center Mark Crosshair */}
                    <circle cx={inst.center.x} cy={inst.center.y} r="1" fill="#3b82f6" />
                  </g>
                ))}

                {/* Dimension Callouts for Bowl */}
                <text
                  x={bowlLength / 2}
                  y={bowlWidth * 0.58}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="4"
                  fontFamily="monospace"
                >
                  {language === "es" ? "Cuenco:" : "Bowl Length:"} {bowlLength} mm
                </text>
              </svg>
            </div>

            {/* Bottom Status Bar */}
            <div className="h-10 border-t border-white/10 px-4 flex items-center justify-between text-xs bg-slate-950/60">
              <span className="text-slate-400 text-[11px]">
                {evaluatedInstances.length}{" "}
                {language === "es" ? "instancias mecanizables calculadas" : "machining aperture instances calculated"}
              </span>

              <button
                onClick={() => setHolesModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md active:scale-95"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{language === "es" ? "Aplicar y Cerrar" : "Apply & Close"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
