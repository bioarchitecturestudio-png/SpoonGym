import React from "react";
import { Activity, Clock, Box, Scale, Trash2, X } from "lucide-react";
import { CustomStockItem, DesignParameters } from "../../types/design";
import { SpoonFabricationMetrics } from "../../analysis/spoonFabricationMetrics";
import { CncCalculationResult } from "../../analysis/cncMachiningCalculator";
import { CuttingSimStats } from "../../geometry/cncCuttingSim3D";
import { getWoodSwatchHex } from "../../geometry/tableCustomItems3D";

interface SpoonCockpitTelemetryHUDProps {
  params: DesignParameters;
  metrics: SpoonFabricationMetrics;
  cncResult: CncCalculationResult;
  cuttingStats: CuttingSimStats | null;
  stocks: CustomStockItem[];
  activeStock: CustomStockItem | null;
  isLightStage: boolean;
  isWarmMineral: boolean;
  onSelectActiveStock: (stockId: string) => void;
  onOpenBay: () => void;
  onClose: () => void;
}

export const SpoonCockpitTelemetryHUD: React.FC<SpoonCockpitTelemetryHUDProps> = ({
  params,
  metrics,
  cncResult,
  cuttingStats,
  stocks,
  activeStock,
  isLightStage,
  isWarmMineral,
  onSelectActiveStock,
  onOpenBay,
  onClose,
}) => {
  const stockL = activeStock?.lengthMm ?? Math.round((params.overallLength || 220) + 28);
  const stockW = activeStock?.widthMm ?? Math.round((params.bowlWidth || 48) + 24);
  const stockT = activeStock?.thicknessMm ?? Math.round(params.surfacePattern?.cncBlockThicknessMm || 32);
  const stockVolCm3 = (stockL * stockW * stockT) / 1000;
  const spoonVolCm3 = Math.max(0.5, metrics.volumeCm3);

  // Use live cutting simulation volume when active; otherwise exact stock waste
  const isLiveSim = Boolean(cuttingStats && cuttingStats.removedVolCm3 > 0.1);
  const removedCm3 = isLiveSim
    ? cuttingStats!.removedVolCm3
    : Math.max(0, stockVolCm3 - spoonVolCm3);
  const removedPct = Math.min(100, Math.max(0, (removedCm3 / Math.max(0.1, stockVolCm3)) * 100));

  const fabMin = cncResult.estTotalMinutes;
  const spoonL = Math.round(params.overallLength || 220);
  const spoonW = Math.round(params.bowlWidth || 48);
  const spoonD = Math.round(metrics.bowlDepthMm || params.bowlDepth + params.handleThickness || 22);

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/94 border border-[#3b312d]/16 text-[#2d2522] shadow-[0_14px_38px_rgba(59,49,45,0.14)]"
      : "bg-white/94 border border-slate-900/14 text-slate-900 shadow-[0_14px_38px_rgba(15,23,42,0.12)]"
    : "bg-[#060d18]/92 border border-cyan-400/28 text-slate-100 shadow-[0_16px_44px_rgba(0,0,0,0.58)]";

  const cellCls = isLightStage
    ? isWarmMineral
      ? "bg-[#efe6dc]/60 border-transparent"
      : "bg-slate-50/85 border-transparent"
    : "bg-white/[0.04] border-transparent";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-cyan-200/65";

  const accent = isLightStage
    ? isWarmMineral
      ? "#9b5b47"
      : "#0284c7"
    : "#22d3ee";

  return (
    <aside
      aria-label="Spoon Telemetry Cockpit Window"
      className={`fixed left-3 top-[56px] z-20 w-[274px] max-w-[calc(100vw-1.5rem)] rounded-xl font-mono overflow-hidden ${panelCls}`}
    >
      {/* Cockpit Header Bar */}
      <div className="px-3 pt-2.5 pb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="w-1.5 h-3.5 rounded-[1px] shrink-0"
            style={{ backgroundColor: accent }}
          />
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] truncate">
            Spoon Telemetry
          </span>
        </div>
        <button
          onClick={onClose}
          className={`p-0.5 rounded transition-colors ${isLightStage ? "hover:bg-black/8" : "hover:bg-white/12"}`}
          title="Close Telemetry HUD"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {/* Primary KPI Grid */}
      <div className="p-2.5 grid grid-cols-2 gap-1.5 tabular-nums">
        <div className={`p-2 rounded border ${cellCls}`}>
          <div className={`flex items-center gap-1 text-[8px] uppercase font-bold ${muted}`}>
            <Clock className="w-2.5 h-2.5" />
            <span>Fab Time</span>
          </div>
          <div className="text-[14px] font-bold leading-tight mt-0.5">
            {fabMin.toFixed(1)}
            <span className={`text-[8.5px] font-normal ml-0.5 ${muted}`}>min</span>
          </div>
          <div className={`text-[7.5px] mt-0.5 ${muted}`}>
            A+B · {cncResult.estMinutesSeqA.toFixed(1)}+{cncResult.estMinutesSeqB.toFixed(1)}m
          </div>
        </div>

        <div className={`p-2 rounded border ${cellCls}`}>
          <div className={`flex items-center gap-1 text-[8px] uppercase font-bold ${muted}`}>
            <Scale className="w-2.5 h-2.5" />
            <span>Weight</span>
          </div>
          <div className="text-[14px] font-bold leading-tight mt-0.5">
            {metrics.massGrams.toFixed(1)}
            <span className={`text-[8.5px] font-normal ml-0.5 ${muted}`}>g</span>
          </div>
          <div className={`text-[7.5px] mt-0.5 ${muted}`}>
            Bowl {metrics.bowlCapacityMl.toFixed(1)} mL
          </div>
        </div>

        <div className={`p-2 rounded border ${cellCls}`}>
          <div className={`flex items-center gap-1 text-[8px] uppercase font-bold ${muted}`}>
            <Box className="w-2.5 h-2.5" />
            <span>Volume</span>
          </div>
          <div className="text-[13px] font-bold leading-tight mt-0.5">
            {spoonVolCm3.toFixed(1)}
            <span className={`text-[8px] font-normal ml-0.5 ${muted}`}>cm³</span>
          </div>
          <div className={`text-[7.5px] mt-0.5 ${muted}`}>
            Stock {stockVolCm3.toFixed(0)} cm³
          </div>
        </div>

        <div className={`p-2 rounded border ${cellCls}`}>
          <div className={`flex items-center gap-1 text-[8px] uppercase font-bold ${muted}`}>
            <Trash2 className="w-2.5 h-2.5" />
            <span>{isLiveSim ? "Sim Cut" : "Removed"}</span>
          </div>
          <div className="text-[13px] font-bold leading-tight mt-0.5">
            {removedCm3.toFixed(1)}
            <span className={`text-[8px] font-normal ml-0.5 ${muted}`}>cm³</span>
          </div>
          <div className={`text-[7.5px] mt-0.5 ${muted}`}>
            {removedPct.toFixed(1)}% stock waste
          </div>
        </div>
      </div>

      {/* Removal Progress Horizon Bar */}
      <div className={`px-2.5 pb-2 tabular-nums`}>
        <div className={`h-1.5 rounded-full overflow-hidden ${isLightStage ? "bg-black/10" : "bg-white/10"}`}>
          <div
            className="h-full transition-all duration-150"
            style={{ width: `${removedPct}%`, backgroundColor: accent }}
          />
        </div>
      </div>

      {/* Dimensions Envelope Comparison */}
      <div className="px-3 py-2 space-y-1.5 text-[9px] tabular-nums">
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[8px] uppercase font-bold ${muted}`}>Stock Blank</span>
          <span className="font-bold">
            {stockL} × {stockW} × {stockT} mm
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[8px] uppercase font-bold ${muted}`}>Spoon Envel.</span>
          <span className="font-bold">
            {spoonL} × {spoonW} × {spoonD} mm
          </span>
        </div>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[8px] uppercase font-bold ${muted}`}>Clearance</span>
          <span className="font-bold">
            +{(stockL - spoonL).toFixed(0)}L · +{(stockW - spoonW).toFixed(0)}W · +{(stockT - spoonD).toFixed(0)}H
          </span>
        </div>
        <div className="pt-1.5 grid grid-cols-2 gap-1.5">
          <div
            className={`px-2 py-1 rounded flex items-center justify-between gap-1 ${cellCls} ${
              cncResult.deflectionStatus === "high"
                ? "bg-red-500/12 text-red-400"
                : cncResult.deflectionStatus === "caution"
                ? "bg-amber-500/12 text-amber-400"
                : ""
            }`}
            title="Estimated carbide bit cantilever deflection at tip"
          >
            <span className={`text-[7px] uppercase font-bold ${cncResult.deflectionStatus === "ok" ? muted : ""}`}>
              Defl.
            </span>
            <span className="text-[8.5px] font-bold">{cncResult.toolDeflectionMm.toFixed(3)}mm</span>
          </div>
          <div
            className={`px-2 py-1 rounded flex items-center justify-between gap-1 ${cellCls} ${
              cncResult.thinWallStatus === "thin"
                ? "bg-red-500/12 text-red-400"
                : cncResult.thinWallStatus === "caution"
                ? "bg-amber-500/12 text-amber-400"
                : ""
            }`}
            title="Minimum estimated wall thickness across bowl, neck, and handle"
          >
            <span className={`text-[7px] uppercase font-bold ${cncResult.thinWallStatus === "ok" ? muted : ""}`}>
              Wall
            </span>
            <span className="text-[8.5px] font-bold">{cncResult.minWallThicknessMm.toFixed(1)}mm</span>
          </div>
        </div>
      </div>

      {/* Multi-Stock Switcher */}
      {stocks.length > 0 && (
        <div className="px-3 pt-1 pb-2.5 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className={`text-[8px] uppercase font-bold flex items-center gap-1 ${muted}`}>
              <Activity className="w-2.5 h-2.5" />
              Table Stocks ({stocks.length})
            </span>
            <button
              onClick={onOpenBay}
              className={`text-[8px] font-bold uppercase underline underline-offset-2 ${muted} hover:opacity-100`}
            >
              Manage
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {stocks.map((st) => (
              <button
                key={st.id}
                onClick={() => onSelectActiveStock(st.id)}
                className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold flex items-center gap-1 transition-colors whitespace-nowrap ${
                  st.isActive
                    ? isLightStage
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-cyan-400/20 text-cyan-200 border-cyan-400/55"
                    : isLightStage
                    ? "bg-white/75 border-slate-900/12 text-slate-600"
                    : "bg-white/[0.04] border-white/14 text-slate-300"
                }`}
                title={`${st.name}: ${st.lengthMm}×${st.widthMm}×${st.thicknessMm} mm`}
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0 border border-black/20"
                  style={{ backgroundColor: getWoodSwatchHex(st.woodId) }}
                />
                <span className="max-w-[92px] truncate">{st.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </aside>
  );
};
