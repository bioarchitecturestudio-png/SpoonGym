import React from "react";
import { DesignStats, ManufacturingMetadata, WoodFinish } from "../../types/design";
import { getWoodSpecies } from "../../materials/woodSpecies";
import { Shield, Sparkles, Scale, Box, CheckCircle2, Trees } from "lucide-react";
import { useLanguage } from "../../state/useLanguage";

interface DesignStatsPanelProps {
  stats: DesignStats;
  manufacturing: ManufacturingMetadata;
  renderStyle?: WoodFinish;
}

export const DesignStatsPanel: React.FC<DesignStatsPanelProps> = ({
  stats,
  manufacturing,
  renderStyle = "wood_walnut",
}) => {
  const { language, t } = useLanguage();
  const species = getWoodSpecies(renderStyle as WoodFinish);

  const renderStatBar = (
    label: string,
    valueStr: string,
    rating: number,
    colorClass = "bg-amber-500",
    tooltip?: string
  ) => {
    return (
      <div className="flex flex-col gap-1 py-1" title={tooltip}>
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="text-slate-400 font-mono uppercase tracking-wider text-xs font-semibold">
            {label}
          </span>
          <span className="font-mono font-bold text-slate-100">{valueStr}</span>
        </div>
        <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
          <div
            className={`h-full ${colorClass} rounded-full transition-all duration-300`}
            style={{ width: `${Math.min(100, Math.max(5, rating))}%` }}
          />
        </div>
      </div>
    );
  };

  return (
    <div
      id="design-stats-panel"
      className="w-full h-full bg-[#0B0F19] p-3 flex flex-col gap-2.5 select-none overflow-y-auto custom-scrollbar text-white font-mono"
    >
      <div className="flex items-center justify-between border-b border-slate-800 pb-2">
        <div className="flex items-center gap-1.5">
          <Shield className="w-4 h-4 text-amber-400" />
          <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-200">
            {t.telemetryTitle}
          </span>
        </div>
        <span className="text-xs font-mono text-emerald-300 font-bold tracking-wider uppercase bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
          {manufacturing?.recommendedServiceLevel || "Standard Production"}
        </span>
      </div>

      {/* Active Wood Species Material Banner */}
      <div className="bg-slate-900/80 rounded-xl p-2.5 border border-slate-800 flex items-center justify-between text-xs">
        <div className="flex items-center gap-2.5">
          <div
            className="w-4 h-4 rounded-full shrink-0 border border-white/20"
            style={{ backgroundColor: species.swatchHex }}
          />
          <div>
            <div className="font-bold text-slate-200 text-xs sm:text-sm">{species.name}</div>
            <div className="text-xs text-slate-300 font-mono mt-0.5">
              {species.grainType} • {species.foodSafetyScore > 80 ? "Food Safe Grade A" : "Decorative Grade"}
            </div>
          </div>
        </div>
        <div className="text-right font-bold text-amber-400 text-xs sm:text-sm font-mono">
          {species.densityGcm3} g/cm³
        </div>
      </div>

      {/* Key Metrics Grid */}
      <div className="grid grid-cols-2 gap-2 pt-1">
        <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-lg">
          <div className="text-xs text-slate-400 uppercase font-semibold">{t.totalLength}</div>
          <div className="text-sm font-bold text-slate-100 font-mono mt-0.5">{(stats?.totalLengthMm ?? 0).toFixed(1)} mm</div>
        </div>

        <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-lg">
          <div className="text-xs text-slate-400 uppercase font-semibold">{t.estimatedMass}</div>
          <div className="text-sm font-bold text-slate-100 font-mono mt-0.5">{(stats?.estimatedMassGrams ?? 0).toFixed(1)} g</div>
        </div>

        <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-lg">
          <div className="text-xs text-slate-400 uppercase font-semibold">{t.estimatedVolume}</div>
          <div className="text-sm font-bold text-slate-100 font-mono mt-0.5">{(stats?.volumeCm3 ?? 0).toFixed(1)} cm³</div>
        </div>

        <div className="p-2.5 bg-slate-900/60 border border-slate-800 rounded-lg">
          <div className="text-xs text-slate-400 uppercase font-semibold">{t.estimatedCncTime}</div>
          <div className="text-sm font-bold text-slate-100 font-mono mt-0.5">{manufacturing?.estimatedCncTimeMinutes ?? 15} min</div>
        </div>
      </div>

      {/* Structural Rigidity Rating */}
      <div className="pt-1">
        {renderStatBar(
          t.rigidityIndex,
          `${(stats?.structuralRigidityScore ?? 85).toFixed(0)} / 100`,
          stats?.structuralRigidityScore ?? 85,
          (stats?.structuralRigidityScore ?? 85) > 75
            ? "bg-emerald-400"
            : (stats?.structuralRigidityScore ?? 85) > 50
            ? "bg-amber-400"
            : "bg-red-400"
        )}

        {renderStatBar(
          t.wasteFactor,
          `${((manufacturing?.wasteFactor ?? 0.15) * 100).toFixed(0)}%`,
          (manufacturing?.wasteFactor ?? 0.15) * 100,
          "bg-blue-400"
        )}
      </div>
    </div>
  );
};
