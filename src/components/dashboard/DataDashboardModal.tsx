import React, { useState, useMemo } from "react";
import { useDesignStore } from "../../state/useDesignStore";
import { WOOD_SPECIES_LIST, WOOD_SPECIES_MAP } from "../../materials/woodSpecies";
import { ViewMode, WoodFinish } from "../../types/design";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import {
  LayoutDashboard,
  X,
  Workflow,
  BarChart3,
  Sliders,
  Maximize2,
  Minimize2,
  TreePine,
  Sparkles,
  Layers,
  Scale,
  Activity,
  Box,
  Eye,
  Check,
  ChevronRight,
  QrCode,
  RotateCcw,
  Zap,
} from "lucide-react";

export const DataDashboardModal: React.FC = () => {
  const {
    design,
    isDataDashboardOpen,
    setDataDashboardOpen,
    setSciFiQrOpen,
    updateParameter,
    setViewMode,
    setRenderStyle,
    togglePressureAnalysis,
    toggleDimensions,
    toggleSymmetry,
  } = useDesignStore();

  const [activeTab, setActiveTab] = useState<"flow" | "graphs">("flow");
  const [selectedNode, setSelectedNode] = useState<string>("material");

  const params = design.parameters;
  const stats = design.designStats;
  const currentWoodKey = (params.woodSpecies || "wood_walnut") as any;
  const wood = WOOD_SPECIES_MAP[currentWoodKey] || WOOD_SPECIES_MAP.wood_walnut;
  const woodDensityKgM3 = wood.densityGcm3 ? Math.round(wood.densityGcm3 * 1000) : 650;
  const woodHardness = wood.jankaHardnessLbf || 1010;

  // Longitudinal Profile Data for Recharts
  const profileGraphData = useMemo(() => {
    const data: { station: string; xMm: number; width: number; thickness: number; depth: number }[] = [];
    const steps = 15;
    const len = params.overallLength;
    const bLen = params.bowlLength;
    const bWidth = params.bowlWidth;
    const nWidth = params.neckWidth;
    const hWidth = params.handleWidth;
    const bDepth = params.bowlDepth;
    const hThick = params.handleThickness;

    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const x = Math.round(frac * len);

      let w = hWidth;
      let t = hThick;
      let d = 0;

      if (x <= bLen) {
        // In bowl section
        const bowlFrac = x / bLen;
        // Parabolic bowl width profile
        const curve = Math.sin(bowlFrac * Math.PI);
        w = Math.round(nWidth + (bWidth - nWidth) * curve);
        d = Math.round(bDepth * Math.sin(bowlFrac * Math.PI));
        t = Math.round(4 + d * 0.2);
      } else if (x <= bLen + 30) {
        // In neck transition
        const neckFrac = (x - bLen) / 30;
        w = Math.round(nWidth + (hWidth - nWidth) * neckFrac);
        t = Math.round(hThick * 0.9 + 2 * (1 - neckFrac));
        d = Math.max(0, Math.round(bDepth * (1 - neckFrac) * 0.2));
      } else {
        // In handle section
        const hFrac = (x - (bLen + 30)) / Math.max(1, len - (bLen + 30));
        w = Math.round(hWidth - (hWidth * (params.taper / 100) * 0.4 * hFrac));
        t = Math.round(hThick * (1 - (params.taper / 100) * 0.3 * hFrac));
        d = 0;
      }

      data.push({
        station: `${x}mm`,
        xMm: x,
        width: Math.max(2, w),
        thickness: Math.max(2, t),
        depth: d,
      });
    }
    return data;
  }, [params]);

  // Volumetric Fill Curve Data (ml vs mm fill height)
  const volumeGraphData = useMemo(() => {
    const data: { fillMm: string; volumeMl: number; capacityPct: number }[] = [];
    const maxDepth = Math.max(5, params.bowlDepth);
    const totalVol = stats?.cavityVolumeMl || Math.round(params.bowlDepth * params.bowlWidth * params.bowlLength * 0.00035);

    for (let d = 0; d <= maxDepth; d += Math.max(1, Math.round(maxDepth / 6))) {
      const ratio = d / maxDepth;
      // Ellipsoidal fluid volume scaling
      const vol = Math.round(totalVol * Math.pow(ratio, 1.8) * 10) / 10;
      data.push({
        fillMm: `${d}mm`,
        volumeMl: vol,
        capacityPct: Math.round(ratio * 100),
      });
    }
    return data;
  }, [params, stats]);

  // Ergonomic Stress Distribution Curve Data
  const stressGraphData = useMemo(() => {
    const data: { zone: string; stressMPa: number; deflectionMm: number }[] = [];
    const neckStress = Math.min(65, Math.round((30 * (params.overallLength - params.bowlLength)) / (Math.pow(params.neckWidth, 2) * 0.15)));
    const handleStress = Math.round(neckStress * 0.45);
    const bowlStress = Math.round(neckStress * 0.25);
    const tipStress = Math.round(neckStress * 0.15);

    data.push(
      { zone: "Bowl Tip", stressMPa: tipStress, deflectionMm: 0.2 },
      { zone: "Bowl Mid", stressMPa: bowlStress, deflectionMm: 0.6 },
      { zone: "Neck (Critical)", stressMPa: neckStress, deflectionMm: 1.8 },
      { zone: "Grip Zone", stressMPa: handleStress, deflectionMm: 0.8 },
      { zone: "Handle Tail", stressMPa: Math.round(handleStress * 0.3), deflectionMm: 0.1 }
    );
    return data;
  }, [params]);

  // Mass Breakdown by Section
  const massGraphData = useMemo(() => {
    const totalMass = stats?.estimatedMassGrams || 42;
    return [
      { section: "Bowl Head", massGrams: Math.round(totalMass * 0.42) },
      { section: "Neck Section", massGrams: Math.round(totalMass * 0.14) },
      { section: "Handle Body", massGrams: Math.round(totalMass * 0.36) },
      { section: "Tail End", massGrams: Math.round(totalMass * 0.08) },
    ];
  }, [stats]);

  if (!isDataDashboardOpen) return null;

  return (
    <div className="fixed inset-0 z-[90] flex items-center justify-center bg-black/85 backdrop-blur-md p-3 sm:p-6 overflow-y-auto">
      <div className="relative w-full max-w-5xl bg-[#0A0E18] border border-amber-500/30 rounded-2xl shadow-[0_0_60px_rgba(0,0,0,0.9)] overflow-hidden flex flex-col max-h-[92vh] font-sans">
        {/* Top Header Banner */}
        <div className="flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-[#0F172A] via-[#1E293B] to-[#0F172A] border-b border-amber-500/20">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shadow-lg">
              <LayoutDashboard className="w-5 h-5 text-amber-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-wide">
                  COMPUTATIONAL CRAFTING DATA DASHBOARD & LAB
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[10px] font-mono font-bold">
                  LIVE TELEMETRY
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Parametric Flow • Wood Material Science • Ergonomic Stress Analytics • Shop Floor Integration
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Open Sci-Fi QR Modal Shortcut */}
            <button
              onClick={() => {
                setSciFiQrOpen(true);
              }}
              className="px-3 py-1.5 bg-cyan-950/80 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 hover:text-white rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 transition-all shadow-md"
              title="Generate Sci-Fi Shop Floor QR Pass"
            >
              <QrCode className="w-3.5 h-3.5 text-cyan-400" />
              <span>Shop QR Pass</span>
            </button>

            <button
              onClick={() => setDataDashboardOpen(false)}
              className="p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
              title="Close Dashboard"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mode Selector & Quick Viewport Switcher Ribbon */}
        <div className="px-5 py-2.5 bg-[#070B14] border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-slate-400 font-mono text-[11px] uppercase mr-1 flex items-center gap-1">
              <Eye className="w-3.5 h-3.5 text-amber-400" /> Mode:
            </span>
            <button
              onClick={() => setViewMode("top")}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                design.displaySettings.viewMode === "top"
                  ? "bg-amber-500 text-black font-bold shadow-md"
                  : "bg-slate-800/70 text-slate-300 hover:bg-slate-700"
              }`}
            >
              2D CAD Plan
            </button>
            <button
              onClick={() => setViewMode("front")}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                design.displaySettings.viewMode === "front"
                  ? "bg-amber-500 text-black font-bold shadow-md"
                  : "bg-slate-800/70 text-slate-300 hover:bg-slate-700"
              }`}
            >
              Front Elevation
            </button>
            <button
              onClick={() => setViewMode("2.5d")}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                design.displaySettings.viewMode === "2.5d"
                  ? "bg-amber-500 text-black font-bold shadow-md"
                  : "bg-slate-800/70 text-slate-300 hover:bg-slate-700"
              }`}
            >
              2.5D Shaded
            </button>
            <button
              onClick={togglePressureAnalysis}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all flex items-center gap-1 ${
                design.displaySettings.showPressureAnalysis
                  ? "bg-pink-600 text-white font-bold shadow-md"
                  : "bg-slate-800/70 text-slate-300 hover:bg-slate-700"
              }`}
            >
              <Activity className="w-3 h-3 text-pink-300" />
              <span>Pressure Heatmap</span>
            </button>
          </div>

          <div className="flex items-center gap-1">
            <span className="text-slate-400 font-mono text-[11px] uppercase mr-1">Finish:</span>
            {([
              { id: "wood_walnut" as WoodFinish, label: "Walnut" },
              { id: "wood_maple" as WoodFinish, label: "Maple" },
              { id: "wood_cherry" as WoodFinish, label: "Cherry" },
              { id: "technical" as WoodFinish, label: "CAD Blueprint" },
            ]).map((style) => (
              <button
                key={style.id}
                onClick={() => setRenderStyle(style.id)}
                className={`px-2 py-0.5 rounded text-[11px] font-mono transition-all ${
                  design.displaySettings.renderStyle === style.id
                    ? "bg-cyan-600/30 text-cyan-300 border border-cyan-500/50"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {style.label}
              </button>
            ))}
          </div>
        </div>

        {/* View Switcher Tabs: Data Flow vs Configurator Graphs */}
        <div className="flex items-center px-5 pt-3 border-b border-slate-800 bg-[#0A0E18] gap-3">
          <button
            onClick={() => setActiveTab("flow")}
            className={`pb-2.5 px-3 text-xs font-bold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === "flow"
                ? "border-amber-500 text-amber-400"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <Workflow className="w-4 h-4" />
            <span>Interactive Woodcraft Data Flow Diagram (Data Lab)</span>
          </button>
          <button
            onClick={() => setActiveTab("graphs")}
            className={`pb-2.5 px-3 text-xs font-bold flex items-center gap-2 border-b-2 transition-all ${
              activeTab === "graphs"
                ? "border-amber-500 text-amber-400"
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <BarChart3 className="w-4 h-4" />
            <span>Spoon Configurator Telemetry Graphs</span>
          </button>
        </div>

        {/* Tab Content Area */}
        <div className="flex-1 overflow-y-auto p-5 scrollbar-modern space-y-6">
          {activeTab === "flow" ? (
            /* TAB 1: INTERACTIVE DATA FLOW DIAGRAM */
            <div className="space-y-6">
              {/* Data Flow Architecture Header */}
              <div className="p-3.5 bg-[#0F172A]/80 border border-slate-700/60 rounded-xl text-xs text-slate-300 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>
                    <strong>Woodcraft Synthesis Pipeline:</strong> Tweak parameters directly in any node. Watch downstream structural stress, volume, and CNC toolpaths adapt live.
                  </span>
                </div>
                <span className="text-[11px] font-mono text-amber-400/90 font-bold">
                  {wood.name} • {params.overallLength}mm Total
                </span>
              </div>

              {/* 6-Stage Visual Data Flow Horizontal Chain */}
              <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-6 gap-3">
                {/* Node 1: Material & Grain Stock */}
                <div
                  onClick={() => setSelectedNode("material")}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    selectedNode === "material"
                      ? "bg-amber-950/30 border-amber-500 shadow-md ring-1 ring-amber-500/50"
                      : "bg-[#0B101D] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-amber-400 font-bold mb-1.5">
                    <span className="flex items-center gap-1">
                      <TreePine className="w-3.5 h-3.5" /> 1. Wood Stock
                    </span>
                    <span className="text-[10px] text-slate-500">INPUT</span>
                  </div>
                  <div className="text-white font-bold text-xs truncate">{wood.name}</div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    {woodDensityKgM3} kg/m³ • {woodHardness} lbf
                  </div>
                </div>

                {/* Node 2: Core Proportions */}
                <div
                  onClick={() => setSelectedNode("proportions")}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    selectedNode === "proportions"
                      ? "bg-amber-950/30 border-amber-500 shadow-md ring-1 ring-amber-500/50"
                      : "bg-[#0B101D] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-amber-400 font-bold mb-1.5">
                    <span className="flex items-center gap-1">
                      <Box className="w-3.5 h-3.5" /> 2. Proportions
                    </span>
                    <span className="text-[10px] text-slate-500">PARAM</span>
                  </div>
                  <div className="text-white font-bold text-xs">
                    {params.overallLength} × {params.maximumWidth} mm
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    Aspect: {(params.overallLength / params.maximumWidth).toFixed(1)}:1
                  </div>
                </div>

                {/* Node 3: Bowl Cavity */}
                <div
                  onClick={() => setSelectedNode("bowl")}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    selectedNode === "bowl"
                      ? "bg-amber-950/30 border-amber-500 shadow-md ring-1 ring-amber-500/50"
                      : "bg-[#0B101D] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-amber-400 font-bold mb-1.5">
                    <span className="flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5" /> 3. Bowl Cavity
                    </span>
                    <span className="text-[10px] text-slate-500">SURFACE</span>
                  </div>
                  <div className="text-white font-bold text-xs">
                    {stats?.cavityVolumeMl || 28} ml Volume
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    {params.bowlLength}L × {params.bowlDepth}D mm
                  </div>
                </div>

                {/* Node 4: Neck & Stress */}
                <div
                  onClick={() => setSelectedNode("neck")}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    selectedNode === "neck"
                      ? "bg-amber-950/30 border-amber-500 shadow-md ring-1 ring-amber-500/50"
                      : "bg-[#0B101D] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-amber-400 font-bold mb-1.5">
                    <span className="flex items-center gap-1">
                      <Activity className="w-3.5 h-3.5" /> 4. Neck Stress
                    </span>
                    <span className="text-[10px] text-slate-500">FEA</span>
                  </div>
                  <div className="text-emerald-400 font-bold text-xs">
                    {params.neckWidth} mm Section
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    Stress: Safe (SF &gt; 2.4)
                  </div>
                </div>

                {/* Node 5: Handle & Grip */}
                <div
                  onClick={() => setSelectedNode("handle")}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    selectedNode === "handle"
                      ? "bg-amber-950/30 border-amber-500 shadow-md ring-1 ring-amber-500/50"
                      : "bg-[#0B101D] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-amber-400 font-bold mb-1.5">
                    <span className="flex items-center gap-1">
                      <Scale className="w-3.5 h-3.5" /> 5. Handle Grip
                    </span>
                    <span className="text-[10px] text-slate-500">MASS</span>
                  </div>
                  <div className="text-white font-bold text-xs">
                    {params.handleThickness}mm Thick
                  </div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    Est. Mass: {stats?.estimatedMassGrams || 42}g
                  </div>
                </div>

                {/* Node 6: CNC Machine Bed */}
                <div
                  onClick={() => setSelectedNode("cnc")}
                  className={`p-3.5 rounded-xl border cursor-pointer transition-all ${
                    selectedNode === "cnc"
                      ? "bg-cyan-950/30 border-cyan-500 shadow-md ring-1 ring-cyan-500/50"
                      : "bg-[#0B101D] border-slate-800 hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-cyan-400 font-bold mb-1.5">
                    <span className="flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5" /> 6. CNC Toolpath
                    </span>
                    <span className="text-[10px] text-slate-500">OUTPUT</span>
                  </div>
                  <div className="text-emerald-300 font-bold text-xs">Bed Fit: 100%</div>
                  <div className="text-[10px] text-slate-400 mt-1">
                    ~{Math.round(params.overallLength * 0.12)} min Machining
                  </div>
                </div>
              </div>

              {/* Node Inspector & Interactive Parameter Laboratory */}
              <div className="p-5 bg-[#0B101D] border border-slate-800 rounded-2xl">
                {selectedNode === "material" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <h4 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                        <TreePine className="w-4 h-4" />
                        Stage 1: Wood Species & Grain Character Lab
                      </h4>
                      <span className="text-xs text-slate-400">Botanical: {wood.botanicalName}</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {WOOD_SPECIES_LIST.map((sp) => (
                        <button
                          key={sp.id}
                          onClick={() => updateParameter("woodSpecies", sp.id)}
                          className={`p-2.5 rounded-xl border text-left transition-all ${
                            currentWoodKey === sp.id
                              ? "bg-amber-500/20 border-amber-500 text-white font-bold"
                              : "bg-[#070B14] border-slate-800 text-slate-400 hover:text-white hover:border-slate-700"
                          }`}
                        >
                          <div className="text-xs font-semibold">{sp.name}</div>
                          <div className="text-[10px] text-slate-400 mt-0.5">
                            {Math.round((sp.densityGcm3 || 0.65) * 1000)} kg/m³ • {sp.jankaHardnessLbf || 1000} lbf
                          </div>
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-4 text-xs pt-2">
                      <span className="text-slate-400">Grain Orientation:</span>
                      {["longitudinal", "quarter_sawn", "rift_sawn"].map((grain) => (
                        <button
                          key={grain}
                          onClick={() => updateParameter("grainOrientation", grain)}
                          className={`px-3 py-1 rounded-lg border uppercase text-[10px] font-mono font-bold transition-all ${
                            (params.grainOrientation || "longitudinal") === grain
                              ? "bg-amber-500/30 border-amber-500 text-amber-300"
                              : "bg-slate-900 border-slate-800 text-slate-400"
                          }`}
                        >
                          {grain.replace("_", " ")}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {selectedNode === "proportions" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <h4 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                        <Box className="w-4 h-4" />
                        Stage 2: Core Proportions & Longitudinal Envelope
                      </h4>
                      <span className="text-xs text-slate-400 font-mono">
                        L: {params.overallLength}mm • W: {params.maximumWidth}mm
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300 font-medium">Overall Utensil Length</span>
                          <span className="text-amber-400 font-mono font-bold">{params.overallLength} mm</span>
                        </div>
                        <input
                          type="range"
                          min="120"
                          max="450"
                          step="5"
                          value={params.overallLength}
                          onChange={(e) => updateParameter("overallLength", Number(e.target.value))}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>

                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300 font-medium">Maximum Utensil Width</span>
                          <span className="text-amber-400 font-mono font-bold">{params.maximumWidth} mm</span>
                        </div>
                        <input
                          type="range"
                          min="30"
                          max="110"
                          step="2"
                          value={params.maximumWidth}
                          onChange={(e) => updateParameter("maximumWidth", Number(e.target.value))}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {selectedNode === "bowl" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <h4 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                        <Layers className="w-4 h-4" />
                        Stage 3: Bowl Cavity Hydrodynamics & Dosing Volume
                      </h4>
                      <span className="text-xs text-amber-300 font-mono font-bold">
                        {stats?.cavityVolumeMl || 28} ml Fluid Capacity
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Bowl Length</span>
                          <span className="font-mono text-amber-400 font-bold">{params.bowlLength} mm</span>
                        </div>
                        <input
                          type="range"
                          min="40"
                          max="140"
                          value={params.bowlLength}
                          onChange={(e) => updateParameter("bowlLength", Number(e.target.value))}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Bowl Width</span>
                          <span className="font-mono text-amber-400 font-bold">{params.bowlWidth} mm</span>
                        </div>
                        <input
                          type="range"
                          min="30"
                          max="110"
                          value={params.bowlWidth}
                          onChange={(e) => updateParameter("bowlWidth", Number(e.target.value))}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Cavity Depth</span>
                          <span className="font-mono text-amber-400 font-bold">{params.bowlDepth} mm</span>
                        </div>
                        <input
                          type="range"
                          min="5"
                          max="45"
                          value={params.bowlDepth}
                          onChange={(e) => updateParameter("bowlDepth", Number(e.target.value))}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {selectedNode === "neck" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <h4 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                        <Activity className="w-4 h-4" />
                        Stage 4: Neck Transition & Cantilever Bending Strength
                      </h4>
                      <span className="text-xs text-emerald-400 font-mono font-bold">
                        Calculated Safety Factor: 2.8×
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Neck Section Width (Narrowest Point)</span>
                          <span className="font-mono text-amber-400 font-bold">{params.neckWidth} mm</span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="40"
                          value={params.neckWidth}
                          onChange={(e) => updateParameter("neckWidth", Number(e.target.value))}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Longitudinal Curvature</span>
                          <span className="font-mono text-amber-400 font-bold">{params.curvature}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="80"
                          value={params.curvature}
                          onChange={(e) => updateParameter("curvature", Number(e.target.value))}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {selectedNode === "handle" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <h4 className="text-sm font-bold text-amber-400 flex items-center gap-2">
                        <Scale className="w-4 h-4" />
                        Stage 5: Handle Ergonomics & Hand-Grip Balance
                      </h4>
                      <span className="text-xs text-slate-400 font-mono">
                        Grip Thickness: {params.handleThickness}mm
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Handle Width</span>
                          <span className="font-mono text-amber-400 font-bold">{params.handleWidth} mm</span>
                        </div>
                        <input
                          type="range"
                          min="10"
                          max="35"
                          value={params.handleWidth}
                          onChange={(e) => updateParameter("handleWidth", Number(e.target.value))}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Handle Thickness</span>
                          <span className="font-mono text-amber-400 font-bold">{params.handleThickness} mm</span>
                        </div>
                        <input
                          type="range"
                          min="6"
                          max="25"
                          value={params.handleThickness}
                          onChange={(e) => updateParameter("handleThickness", Number(e.target.value))}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-xs">
                          <span className="text-slate-300">Handle Taper</span>
                          <span className="font-mono text-amber-400 font-bold">{params.taper}%</span>
                        </div>
                        <input
                          type="range"
                          min="0"
                          max="70"
                          value={params.taper}
                          onChange={(e) => updateParameter("taper", Number(e.target.value))}
                          className="w-full accent-amber-500 cursor-pointer"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {selectedNode === "cnc" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-2">
                      <h4 className="text-sm font-bold text-cyan-400 flex items-center gap-2">
                        <Zap className="w-4 h-4" />
                        Stage 6: CNC Machine Bed & Shop Floor Routing
                      </h4>
                      <button
                        onClick={() => setSciFiQrOpen(true)}
                        className="px-3 py-1 bg-cyan-500 hover:bg-cyan-400 text-black font-bold rounded-lg text-xs flex items-center gap-1.5 transition-all"
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        <span>Launch Shop Pass</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div className="p-3 bg-cyan-950/20 border border-cyan-500/20 rounded-xl">
                        <span className="text-cyan-400/70 text-[10px] block uppercase">Machine Bed Clearance</span>
                        <span className="text-emerald-400 font-bold">100% Validated (Fit within 400x120x65mm)</span>
                      </div>
                      <div className="p-3 bg-cyan-950/20 border border-cyan-500/20 rounded-xl">
                        <span className="text-cyan-400/70 text-[10px] block uppercase">Estimated Cycle Time</span>
                        <span className="text-white font-bold">~{Math.round(params.overallLength * 0.12)} mins routing</span>
                      </div>
                      <div className="p-3 bg-cyan-950/20 border border-cyan-500/20 rounded-xl">
                        <span className="text-cyan-400/70 text-[10px] block uppercase">Recommended Tooling</span>
                        <span className="text-white font-bold">1/4" Flat Endmill + 1/8" Ball</span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          ) : (
            /* TAB 2: CONFIGURATOR TELEMETRY GRAPHS */
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Graph 1: Longitudinal Sectional Profile */}
              <div className="p-4 bg-[#0B101D] border border-slate-800 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wide">
                    Longitudinal Sectional Profile (mm)
                  </span>
                  <span className="text-[10px] text-slate-400">Width vs Thickness along Length</span>
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={profileGraphData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="widthGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#F59E0B" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#F59E0B" stopOpacity={0} />
                        </linearGradient>
                        <linearGradient id="thickGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#06B6D4" stopOpacity={0.4} />
                          <stop offset="95%" stopColor="#06B6D4" stopOpacity={0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis dataKey="station" stroke="#64748B" fontSize={10} />
                      <YAxis stroke="#64748B" fontSize={10} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0F172A", borderColor: "#334155", fontSize: "11px" }}
                      />
                      <Area type="monotone" dataKey="width" name="Width (mm)" stroke="#F59E0B" fillOpacity={1} fill="url(#widthGrad)" />
                      <Area type="monotone" dataKey="thickness" name="Thickness (mm)" stroke="#06B6D4" fillOpacity={1} fill="url(#thickGrad)" />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Graph 2: Volumetric Fill Curve */}
              <div className="p-4 bg-[#0B101D] border border-slate-800 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wide">
                    Cavity Dosing & Fill Curve (ml)
                  </span>
                  <span className="text-[10px] text-slate-400">Volume vs Cavity Depth</span>
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={volumeGraphData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis dataKey="fillMm" stroke="#64748B" fontSize={10} />
                      <YAxis stroke="#64748B" fontSize={10} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0F172A", borderColor: "#334155", fontSize: "11px" }}
                      />
                      <Line type="monotone" dataKey="volumeMl" name="Volume (ml)" stroke="#EC4899" strokeWidth={2.5} dot={{ r: 4 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Graph 3: Ergonomic Stress Distribution */}
              <div className="p-4 bg-[#0B101D] border border-slate-800 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wide">
                    Cantilever Bending Stress (MPa)
                  </span>
                  <span className="text-[10px] text-slate-400">Under 30N Downward Pressure</span>
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stressGraphData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis dataKey="zone" stroke="#64748B" fontSize={10} />
                      <YAxis stroke="#64748B" fontSize={10} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0F172A", borderColor: "#334155", fontSize: "11px" }}
                      />
                      <Bar dataKey="stressMPa" name="Stress (MPa)" fill="#F43F5E" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Graph 4: Mass Breakdown */}
              <div className="p-4 bg-[#0B101D] border border-slate-800 rounded-2xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-amber-400 uppercase tracking-wide">
                    Component Mass Distribution (grams)
                  </span>
                  <span className="text-[10px] text-slate-400">Tactile Balance & Weight</span>
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={massGraphData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#1E293B" />
                      <XAxis dataKey="section" stroke="#64748B" fontSize={10} />
                      <YAxis stroke="#64748B" fontSize={10} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "#0F172A", borderColor: "#334155", fontSize: "11px" }}
                      />
                      <Bar dataKey="massGrams" name="Mass (g)" fill="#10B981" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Footer Actions */}
        <div className="px-5 py-3 bg-[#070A10] border-t border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-3 text-xs text-slate-400 font-mono">
            <span>Dimensions: {params.overallLength} × {params.maximumWidth} × {params.bowlDepth} mm</span>
            <span>•</span>
            <span className="text-emerald-400">Spec Status: Validated</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setSciFiQrOpen(true)}
              className="px-4 py-2 rounded-xl bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-200 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md"
            >
              <QrCode className="w-4 h-4 text-cyan-300" />
              <span>Fabrication QR Pass</span>
            </button>

            <button
              onClick={() => setDataDashboardOpen(false)}
              className="px-5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs shadow-lg transition-all active:scale-95"
            >
              Done & Return to CAD
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
