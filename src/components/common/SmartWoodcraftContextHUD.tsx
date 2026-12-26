import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Droplets,
  Layers,
  Scale,
  Sliders,
  Trees,
  X,
} from "lucide-react";
import {
  SmartContextAlert,
  WoodcraftContextInsights,
  WorkshopEnvironmentConfig,
} from "../../analysis/woodcraftContextEngine";
import { StructuralWoodId } from "../../materials/woodStructuralDataset";
import { StageBackdropMode } from "../../geometry/virtualWoodcraftStage";

interface SmartWoodcraftContextHUDProps {
  insights: WoodcraftContextInsights;
  workshopEnv: WorkshopEnvironmentConfig;
  backdropMode: StageBackdropMode;
  isLightStage: boolean;
  isWarmMineral: boolean;
  showBenchProps: boolean;
  onChangeWorkshopEnv: (patch: Partial<WorkshopEnvironmentConfig>) => void;
  onSelectBackdropMode: (mode: StageBackdropMode) => void;
  onToggleBenchProps: () => void;
  onSelectWoodSpecies: (id: StructuralWoodId) => void;
  onRunAction: (key: NonNullable<SmartContextAlert["actionKey"]>) => void;
  onClose: () => void;
}

export const SmartWoodcraftContextHUD: React.FC<SmartWoodcraftContextHUDProps> = ({
  insights,
  workshopEnv,
  backdropMode,
  isLightStage,
  isWarmMineral,
  showBenchProps,
  onChangeWorkshopEnv,
  onSelectBackdropMode,
  onToggleBenchProps,
  onSelectWoodSpecies,
  onRunAction,
  onClose,
}) => {
  const [tab, setTab] = useState<"craft" | "climate" | "material">("craft");

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/95 border border-[#3b312d]/16 text-[#2d2522] shadow-[0_14px_40px_rgba(59,49,45,0.14)]"
      : "bg-white/95 border border-slate-900/14 text-slate-900 shadow-[0_14px_40px_rgba(15,23,42,0.12)]"
    : "bg-[#0c1421]/95 border border-white/18 text-slate-100 shadow-[0_16px_44px_rgba(0,0,0,0.52)]";

  const hairline = isLightStage
    ? isWarmMineral
      ? "border-[#3b312d]/12"
      : "border-slate-900/10"
    : "border-white/12";

  const subtleCard = isLightStage
    ? isWarmMineral
      ? "bg-white/60 border-[#3b312d]/12"
      : "bg-slate-50/85 border-slate-900/10"
    : "bg-white/[0.045] border-white/12";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#71625a]"
      : "text-slate-500"
    : "text-slate-300/80";

  const chipOn = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d] text-[#faf7f4] border-[#3b312d]"
      : "bg-slate-900 text-white border-slate-900"
    : "bg-white text-slate-950 border-white";

  const chipOff = isLightStage
    ? isWarmMineral
      ? "bg-white/75 border-[#3b312d]/14 text-[#4a3e38] hover:border-[#3b312d]/35"
      : "bg-white/80 border-slate-900/12 text-slate-700 hover:border-slate-900/30"
    : "bg-white/[0.06] border-white/14 text-slate-200 hover:border-white/30";

  const rangeCls = isLightStage
    ? isWarmMineral
      ? "accent-[#8a5f52]"
      : "accent-slate-900"
    : "accent-amber-400";

  const scoreTone =
    insights.overallCraftScore >= 85
      ? isLightStage
        ? "text-emerald-700"
        : "text-emerald-300"
      : insights.overallCraftScore >= 65
      ? isLightStage
        ? "text-amber-700"
        : "text-amber-300"
      : "text-rose-500";

  const riskTone =
    insights.warpRisk === "elevated"
      ? "text-rose-500"
      : insights.warpRisk === "moderate"
      ? isLightStage
        ? "text-amber-700"
        : "text-amber-300"
      : isLightStage
      ? "text-emerald-700"
      : "text-emerald-300";

  return (
    <aside
      id="smart-woodcraft-context-hud"
      aria-label="Smart Virtual Woodcraft Context Insights"
      className={`fixed left-3 top-[58px] z-30 w-[328px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-11rem)] flex flex-col rounded-xl font-mono text-[10px] overflow-hidden select-none ${panelCls}`}
    >
      {/* Header */}
      <div className={`px-3.5 pt-2.5 pb-2 border-b space-y-2 shrink-0 ${hairline}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] truncate flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 shrink-0 opacity-80" />
              <span>Woodcraft Context</span>
            </div>
            <div className={`text-[9px] mt-0.5 truncate tabular-nums ${muted}`}>
              {insights.wood.shortName} · EMC {insights.emcPct}% · Score{" "}
              <strong className={scoreTone}>{insights.overallCraftScore}</strong>/100
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-1 rounded transition-colors ${
              isLightStage ? "hover:bg-black/8" : "hover:bg-white/12"
            }`}
            title="Close context panel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="grid grid-cols-3 gap-1">
          {(
            [
              { id: "craft", label: "Craft", icon: Scale },
              { id: "climate", label: "Climate", icon: Droplets },
              { id: "material", label: "Timber", icon: Trees },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`py-1 rounded border text-[9px] font-bold uppercase flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                  tab === item.id ? chipOn : chipOff
                }`}
              >
                <Icon className="w-3 h-3" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="p-3 overflow-y-auto space-y-2.5">
        {tab === "craft" && (
          <>
            {/* Archetype & Craft Balance Card */}
            <div className={`rounded-lg border p-2.5 space-y-2 ${subtleCard}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className={`text-[8.5px] uppercase tracking-[0.12em] ${muted}`}>
                    Detected Archetype
                  </div>
                  <div className="text-[11.5px] font-bold leading-tight mt-0.5">
                    {insights.archetypeName}
                  </div>
                </div>
                <span className={`text-[9px] font-bold tabular-nums ${muted}`}>
                  {insights.bowlHandleRatio}:1 B/H
                </span>
              </div>
              <p className={`text-[9.5px] font-sans leading-snug ${muted}`}>
                {insights.archetypeDesc}
              </p>

              {/* Inline SVG Balance Centroid Gauge */}
              <div className="pt-1">
                <div className={`flex justify-between text-[8.5px] mb-1 ${muted}`}>
                  <span>BOWL TIP</span>
                  <span className="font-bold">
                    {insights.balanceLabel} ({insights.balanceOffsetMm > 0 ? "+" : ""}
                    {insights.balanceOffsetMm} mm)
                  </span>
                  <span>HANDLE</span>
                </div>
                <svg viewBox="0 0 260 22" className="w-full h-[22px]" aria-label="Spoon balance centroid gauge">
                  <line
                    x1="8"
                    y1="11"
                    x2="252"
                    y2="11"
                    stroke={isLightStage ? "#94a3b8" : "#475569"}
                    strokeWidth="2"
                    strokeLinecap="round"
                  />
                  {/* Subtle spoon silhouette reference */}
                  <ellipse
                    cx="44"
                    cy="11"
                    rx="32"
                    ry="6.5"
                    fill={isLightStage ? "rgba(138,95,82,0.16)" : "rgba(245,158,11,0.18)"}
                    stroke={isLightStage ? "rgba(59,49,45,0.45)" : "rgba(248,250,252,0.35)"}
                    strokeWidth="1"
                  />
                  <line
                    x1="76"
                    y1="11"
                    x2="246"
                    y2="11"
                    stroke={isLightStage ? "rgba(59,49,45,0.55)" : "rgba(248,250,252,0.45)"}
                    strokeWidth="3.5"
                    strokeLinecap="round"
                  />
                  {/* Center of mass pivot triangle */}
                  <polygon
                    points={`${8 + insights.balancePctFromTip * 2.44},3 ${3 + insights.balancePctFromTip * 2.44},10 ${13 + insights.balancePctFromTip * 2.44},10`}
                    fill={isLightStage ? (isWarmMineral ? "#8a5f52" : "#0284c7") : "#f59e0b"}
                  />
                  <circle
                    cx={8 + insights.balancePctFromTip * 2.44}
                    cy={11}
                    r="2.8"
                    fill={isLightStage ? "#ffffff" : "#0f172a"}
                    stroke={isLightStage ? (isWarmMineral ? "#3b312d" : "#0f172a") : "#fbbf24"}
                    strokeWidth="1.5"
                  />
                </svg>
              </div>
            </div>

            {/* Key Craft Ratios */}
            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className={`rounded-lg border p-2 ${subtleCard}`}>
                <div className={`text-[8px] uppercase ${muted}`}>Yield</div>
                <div className="text-[11px] font-bold tabular-nums mt-0.5">
                  {insights.billetYieldPct}%
                </div>
              </div>
              <div className={`rounded-lg border p-2 ${subtleCard}`}>
                <div className={`text-[8px] uppercase ${muted}`}>Scoop Eff</div>
                <div className="text-[11px] font-bold tabular-nums mt-0.5">
                  {insights.scoopEfficiencyMlPerG}
                  <span className="text-[8px] font-normal opacity-75"> mL/g</span>
                </div>
              </div>
              <div className={`rounded-lg border p-2 ${subtleCard}`}>
                <div className={`text-[8px] uppercase ${muted}`}>Grain MOR</div>
                <div className="text-[11px] font-bold tabular-nums mt-0.5">
                  {Math.round(insights.hankinson.retentionPct)}%
                </div>
              </div>
            </div>

            {/* Prioritized Smart Alerts */}
            <div className="space-y-1.5">
              <div className={`text-[8.5px] uppercase tracking-[0.12em] ${muted}`}>
                Live Insights
              </div>
              {insights.alerts.map((alert) => (
                <div key={alert.id} className={`rounded-lg border p-2 space-y-1 ${subtleCard}`}>
                  <div className="flex items-start gap-1.5">
                    {alert.severity === "optimal" ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    ) : alert.severity === "caution" ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                    ) : (
                      <Sliders className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[9.5px] font-bold leading-snug">{alert.title}</div>
                      <div className={`text-[9px] font-sans leading-snug mt-0.5 ${muted}`}>
                        {alert.detail}
                      </div>
                    </div>
                  </div>
                  {alert.actionKey && alert.actionLabel && (
                    <div className="flex justify-end pt-0.5">
                      <button
                        onClick={() => onRunAction(alert.actionKey!)}
                        className={`px-2 py-0.5 rounded border text-[8.5px] font-bold uppercase transition-colors ${chipOff}`}
                      >
                        {alert.actionLabel}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Studio Environment Quick Switch */}
            <div className={`pt-2 border-t space-y-1.5 ${hairline}`}>
              <div className="flex items-center justify-between">
                <span className={`text-[8.5px] uppercase tracking-[0.12em] flex items-center gap-1 ${muted}`}>
                  <Layers className="w-3 h-3" /> Workbench Backdrop
                </span>
                <button
                  onClick={onToggleBenchProps}
                  className={`px-1.5 py-0.5 rounded border text-[8px] font-bold uppercase ${
                    showBenchProps ? chipOn : chipOff
                  }`}
                >
                  Props {showBenchProps ? "On" : "Off"}
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {(
                  [
                    { id: "auto", label: "Auto" },
                    { id: "atelier", label: "Atelier" },
                    { id: "hyper_white", label: "Draft" },
                    { id: "void", label: "Night" },
                  ] as Array<{ id: StageBackdropMode; label: string }>
                ).map((mode) => (
                  <button
                    key={mode.id}
                    onClick={() => onSelectBackdropMode(mode.id)}
                    className={`py-1 rounded border text-[8.5px] font-bold uppercase transition-colors ${
                      backdropMode === mode.id ? chipOn : chipOff
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {tab === "climate" && (
          <>
            <div className={`rounded-lg border p-2.5 space-y-2.5 ${subtleCard}`}>
              <div className="flex items-center justify-between">
                <div>
                  <div className={`text-[8.5px] uppercase tracking-[0.12em] ${muted}`}>
                    Equilibrium Moisture (EMC)
                  </div>
                  <div className="text-[16px] font-bold tabular-nums leading-tight mt-0.5">
                    {insights.emcPct}%
                    <span className={`text-[9px] font-normal ml-1.5 ${muted}`}>
                      ({insights.emcDeltaFromKilnPct >= 0 ? "+" : ""}
                      {insights.emcDeltaFromKilnPct}% vs 12% kiln)
                    </span>
                  </div>
                </div>
                <div className={`text-right text-[8.5px] font-bold uppercase ${riskTone}`}>
                  {insights.warpRisk}
                </div>
              </div>

              <label className="block space-y-0.5">
                <div className={`flex justify-between text-[9px] ${muted}`}>
                  <span>SHOP HUMIDITY</span>
                  <span className="font-bold tabular-nums">
                    {workshopEnv.relativeHumidityPct}% RH
                  </span>
                </div>
                <input
                  type="range"
                  min="25"
                  max="80"
                  step="1"
                  value={workshopEnv.relativeHumidityPct}
                  onChange={(e) =>
                    onChangeWorkshopEnv({ relativeHumidityPct: parseInt(e.target.value, 10) })
                  }
                  className={`w-full cursor-pointer ${rangeCls}`}
                />
              </label>

              <label className="block space-y-0.5">
                <div className={`flex justify-between text-[9px] ${muted}`}>
                  <span>SHOP TEMP</span>
                  <span className="font-bold tabular-nums">{workshopEnv.temperatureC} °C</span>
                </div>
                <input
                  type="range"
                  min="10"
                  max="35"
                  step="1"
                  value={workshopEnv.temperatureC}
                  onChange={(e) =>
                    onChangeWorkshopEnv({ temperatureC: parseInt(e.target.value, 10) })
                  }
                  className={`w-full cursor-pointer ${rangeCls}`}
                />
              </label>

              <div className="grid grid-cols-3 gap-1 pt-0.5">
                {[
                  { label: "Winter", rh: 32, t: 19 },
                  { label: "Shop", rh: 48, t: 21 },
                  { label: "Coastal", rh: 70, t: 22 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() =>
                      onChangeWorkshopEnv({
                        relativeHumidityPct: preset.rh,
                        temperatureC: preset.t,
                      })
                    }
                    className={`py-1 rounded border text-[8.5px] font-bold uppercase ${
                      Math.abs(workshopEnv.relativeHumidityPct - preset.rh) <= 2 ? chipOn : chipOff
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <div className={`rounded-lg border p-2 ${subtleCard}`}>
                <div className={`text-[8px] uppercase ${muted}`}>Bowl Width Move</div>
                <div className="text-[12px] font-bold tabular-nums mt-0.5">
                  ±{insights.seasonalMoveWidthMm} mm
                </div>
                <div className={`text-[8px] font-sans ${muted}`}>Tangential grain</div>
              </div>
              <div className={`rounded-lg border p-2 ${subtleCard}`}>
                <div className={`text-[8px] uppercase ${muted}`}>Thickness Move</div>
                <div className="text-[12px] font-bold tabular-nums mt-0.5">
                  ±{insights.seasonalMoveThickMm} mm
                </div>
                <div className={`text-[8px] font-sans ${muted}`}>Radial axis</div>
              </div>
              <div className={`rounded-lg border p-2 ${subtleCard}`}>
                <div className={`text-[8px] uppercase ${muted}`}>T/R Ratio</div>
                <div className="text-[12px] font-bold tabular-nums mt-0.5">
                  {insights.trRatio}
                </div>
                <div className={`text-[8px] font-sans ${muted}`}>{insights.warpRiskLabel}</div>
              </div>
              <div className={`rounded-lg border p-2 ${subtleCard}`}>
                <div className={`text-[8px] uppercase ${muted}`}>Acclimate</div>
                <div className="text-[12px] font-bold tabular-nums mt-0.5">
                  ~{insights.acclimationDays} days
                </div>
                <div className={`text-[8px] font-sans ${muted}`}>Before finish pass</div>
              </div>
            </div>

            <div className={`rounded-lg border p-2.5 text-[9.5px] font-sans leading-relaxed ${subtleCard} ${muted}`}>
              {insights.climateNote}
            </div>
          </>
        )}

        {tab === "material" && (
          <>
            <div className={`rounded-lg border p-2.5 space-y-1.5 ${subtleCard}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                    style={{ backgroundColor: insights.wood.swatchHex }}
                  />
                  <div className="min-w-0">
                    <div className="text-[10.5px] font-bold truncate">{insights.wood.name}</div>
                    <div className={`text-[8.5px] italic font-sans truncate ${muted}`}>
                      {insights.wood.botanicalName}
                    </div>
                  </div>
                </div>
                <div className="text-right tabular-nums shrink-0">
                  <div className="text-[10px] font-bold">{insights.wood.jankaLbf} lbf</div>
                  <div className={`text-[8px] ${muted}`}>{insights.wood.densityKgM3} kg/m³</div>
                </div>
              </div>
              <div className={`pt-1.5 border-t text-[8.5px] flex justify-between ${hairline} ${muted}`}>
                <span>Burn: <strong className="uppercase">{insights.wood.burnSensitivity}</strong></span>
                <span>Tear-out: <strong className="uppercase">{insights.wood.tearOutRisk}</strong></span>
                <span>CNC: <strong>{insights.wood.machinabilityRating}/100</strong></span>
              </div>
            </div>

            {/* Interactive Species Janka Comparison Selector */}
            <div className={`rounded-lg border p-2.5 space-y-1.5 ${subtleCard}`}>
              <div className={`text-[8.5px] uppercase tracking-[0.12em] ${muted}`}>
                Compare &amp; Switch Timber
              </div>
              <div className="space-y-1">
                {insights.speciesComparison.map((sp) => (
                  <button
                    key={sp.id}
                    onClick={() => onSelectWoodSpecies(sp.id)}
                    className={`w-full flex items-center gap-2 py-0.5 px-1 rounded transition-colors text-left ${
                      sp.active
                        ? isLightStage
                          ? isWarmMineral
                            ? "bg-[#3b312d]/10"
                            : "bg-slate-900/8"
                          : "bg-white/10"
                        : isLightStage
                        ? "hover:bg-black/5"
                        : "hover:bg-white/[0.06]"
                    }`}
                    title={`Switch to ${sp.shortName} (${sp.jankaLbf} lbf Janka, ${sp.morMpa} MPa MOR)`}
                  >
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                      style={{ backgroundColor: sp.swatchHex }}
                    />
                    <span className={`w-16 text-[9px] truncate ${sp.active ? "font-bold" : ""}`}>
                      {sp.shortName}
                    </span>
                    <div className="flex-1 h-1.5 rounded-full overflow-hidden bg-current/10">
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${sp.jankaPct}%`,
                          backgroundColor: sp.swatchHex,
                        }}
                      />
                    </div>
                    <span className="w-10 text-right text-[8.5px] tabular-nums opacity-80">
                      {sp.jankaLbf}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Finishing Sequence */}
            <div className={`rounded-lg border p-2.5 space-y-1.5 ${subtleCard}`}>
              <div className={`text-[8.5px] uppercase tracking-[0.12em] ${muted}`}>
                Recommended Finish Sequence
              </div>
              <div className="text-[9.5px] font-sans leading-snug">
                {insights.finishSequence.join(" → ")}
              </div>
              <div className={`text-[8.5px] font-sans leading-snug pt-0.5 ${muted}`}>
                {insights.wood.foodSafetyNote}
              </div>
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
