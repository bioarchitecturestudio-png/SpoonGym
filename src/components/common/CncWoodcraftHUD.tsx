import React, { useState } from "react";
import { X, Wand2, AlertTriangle, CheckCircle2, Flame } from "lucide-react";
import {
  CNC_MACHINE_PRESETS,
  CNC_TOOL_PROFILES,
  CncCalculationResult,
  CncCalculatorInput,
  CncMachinePresetId,
  CncToolType,
} from "../../analysis/cncMachiningCalculator";
import {
  getWoodStructuralRecord,
  StructuralWoodId,
  WOOD_STRUCTURAL_LIST,
} from "../../materials/woodStructuralDataset";

interface CncWoodcraftHUDProps {
  input: CncCalculatorInput;
  result: CncCalculationResult;
  isLightStage: boolean;
  onChange: (patch: Partial<CncCalculatorInput>) => void;
  onSelectWoodFinish?: (id: StructuralWoodId) => void;
  onClose: () => void;
}

export const CncWoodcraftHUD: React.FC<CncWoodcraftHUDProps> = ({
  input,
  result,
  isLightStage,
  onChange,
  onSelectWoodFinish,
  onClose,
}) => {
  const [subTab, setSubTab] = useState<"calc" | "wood">("calc");
  const wood = getWoodStructuralRecord(input.woodId);

  const panelClass = isLightStage
    ? "bg-white/84 border border-slate-900/12 text-slate-900 shadow-[0_10px_32px_rgba(15,23,42,0.08)]"
    : "bg-white/[0.08] border border-white/20 text-white shadow-[0_12px_36px_rgba(0,0,0,0.45)]";
  const hairline = isLightStage ? "border-slate-900/10" : "border-white/15";
  const muted = isLightStage ? "text-slate-500" : "text-slate-300/80";
  const inputCls = isLightStage
    ? "bg-white/85 border-slate-900/15 text-slate-900"
    : "bg-white/[0.08] border-white/20 text-white";
  const rangeCls = isLightStage ? "accent-slate-900" : "accent-white";
  const chipOn = isLightStage
    ? "bg-slate-900 text-white border-slate-900"
    : "bg-white/95 text-slate-950 border-white";
  const chipOff = isLightStage
    ? "bg-white/70 border-slate-900/12 text-slate-600 hover:text-slate-950"
    : "bg-white/[0.06] border-white/15 text-slate-200 hover:text-white";

  const statusTone =
    result.qualityStatus === "optimal"
      ? isLightStage
        ? "text-emerald-700"
        : "text-emerald-300"
      : result.qualityStatus === "rubbing"
      ? isLightStage
        ? "text-amber-700"
        : "text-amber-300"
      : "text-rose-500";

  const handleAutoTune = () => {
    onChange({
      feedMmMin: result.recommendedFeedMmMin,
      rpm: result.recommendedRpm,
      stepoverPct: result.recommendedStepoverPct,
    });
  };

  return (
    <aside
      id="cnc-woodcraft-hud"
      aria-label="CNC Chipload Calculator and Wood Structural Dataset"
      className={`fixed right-3 bottom-[68px] z-20 w-[308px] max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-10.5rem)] flex flex-col rounded-xl font-mono text-[10px] select-none overflow-hidden ${panelClass}`}
    >
      {/* Header & Sub-Tabs */}
      <div className={`px-3 pt-2.5 pb-2 border-b ${hairline} space-y-2`}>
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[10px] font-bold uppercase tracking-[0.14em] truncate">
              CNC &amp; Wood Engineering
            </div>
            <div className={`text-[9px] truncate ${muted}`}>
              {wood.shortName} · {CNC_MACHINE_PRESETS[input.machineId].shortName}
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-1 rounded transition-colors ${
              isLightStage ? "hover:bg-slate-900/8 text-slate-500" : "hover:bg-white/12 text-slate-300"
            }`}
            title="Close panel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1">
          {(
            [
              { id: "calc", label: "Chipload & 3-Axis" },
              { id: "wood", label: "Wood Data Sets" },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setSubTab(t.id)}
              className={`py-1 rounded border text-[9.5px] font-bold uppercase transition-colors ${
                subTab === t.id ? chipOn : chipOff
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="p-3 overflow-y-auto space-y-2.5">
        {subTab === "calc" ? (
          <>
            {/* Machine & Wood Selects */}
            <div className="grid grid-cols-2 gap-2">
              <label className="space-y-0.5">
                <span className={`text-[8.5px] uppercase ${muted}`}>Machine</span>
                <select
                  value={input.machineId}
                  onChange={(e) => {
                    const mId = e.target.value as CncMachinePresetId;
                    const preset = CNC_MACHINE_PRESETS[mId];
                    onChange({
                      machineId: mId,
                      spindleKw: preset.spindleKw,
                      stepdownMm: preset.typicalStepdownMm,
                      rpm: Math.min(preset.maxRpm, Math.max(preset.minRpm, input.rpm)),
                      feedMmMin: Math.min(preset.maxFeedMmMin, input.feedMmMin),
                    });
                  }}
                  className={`w-full px-1.5 py-1 rounded border text-[9.5px] font-bold ${inputCls}`}
                >
                  {Object.values(CNC_MACHINE_PRESETS).map((m) => (
                    <option key={m.id} value={m.id} className="text-slate-900">
                      {m.shortName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-0.5">
                <span className={`text-[8.5px] uppercase ${muted}`}>Wood Material</span>
                <select
                  value={input.woodId}
                  onChange={(e) => {
                    const wId = e.target.value as StructuralWoodId;
                    onChange({ woodId: wId });
                    onSelectWoodFinish?.(wId);
                  }}
                  className={`w-full px-1.5 py-1 rounded border text-[9.5px] font-bold ${inputCls}`}
                >
                  {WOOD_STRUCTURAL_LIST.map((w) => (
                    <option key={w.id} value={w.id} className="text-slate-900">
                      {w.shortName} ({w.jankaLbf})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Tool Type & Diameter / Flutes */}
            <div className="grid grid-cols-[1.35fr_0.75fr_0.55fr] gap-1.5">
              <label className="space-y-0.5">
                <span className={`text-[8.5px] uppercase ${muted}`}>Router Bit</span>
                <select
                  value={input.toolType}
                  onChange={(e) => {
                    const tt = e.target.value as CncToolType;
                    const prof = CNC_TOOL_PROFILES[tt];
                    onChange({
                      toolType: tt,
                      toolDiameterMm: prof.defaultDiameterMm,
                      flutes: prof.defaultFlutes,
                    });
                  }}
                  className={`w-full px-1.5 py-1 rounded border text-[9.5px] font-bold ${inputCls}`}
                >
                  {Object.values(CNC_TOOL_PROFILES).map((t) => (
                    <option key={t.id} value={t.id} className="text-slate-900">
                      {t.shortLabel}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-0.5">
                <span className={`text-[8.5px] uppercase ${muted}`}>Ø mm</span>
                <input
                  type="number"
                  min="0.5"
                  max="25.4"
                  step="0.25"
                  value={input.toolDiameterMm}
                  onChange={(e) =>
                    onChange({ toolDiameterMm: Math.max(0.5, parseFloat(e.target.value) || 3.175) })
                  }
                  className={`w-full px-1.5 py-1 rounded border text-[9.5px] font-bold tabular-nums ${inputCls}`}
                />
              </label>
              <label className="space-y-0.5">
                <span className={`text-[8.5px] uppercase ${muted}`}>Flute</span>
                <select
                  value={input.flutes}
                  onChange={(e) => onChange({ flutes: parseInt(e.target.value, 10) })}
                  className={`w-full px-1 py-1 rounded border text-[9.5px] font-bold tabular-nums ${inputCls}`}
                >
                  {[1, 2, 3, 4].map((z) => (
                    <option key={z} value={z} className="text-slate-900">
                      {z}F
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {/* Feed / RPM / Spindle / Stepover Sliders */}
            <div className={`grid grid-cols-2 gap-x-2.5 gap-y-2 pt-1.5 border-t ${hairline}`}>
              <label className="space-y-0.5">
                <div className={`flex justify-between text-[9px] ${muted}`}>
                  <span>FEED</span>
                  <span className="tabular-nums font-bold">{input.feedMmMin} mm/m</span>
                </div>
                <input
                  type="range"
                  min="200"
                  max={CNC_MACHINE_PRESETS[input.machineId].maxFeedMmMin}
                  step="50"
                  value={input.feedMmMin}
                  onChange={(e) => onChange({ feedMmMin: parseInt(e.target.value, 10) })}
                  className={`w-full ${rangeCls}`}
                />
              </label>
              <label className="space-y-0.5">
                <div className={`flex justify-between text-[9px] ${muted}`}>
                  <span>RPM</span>
                  <span className="tabular-nums font-bold">{input.rpm.toLocaleString()}</span>
                </div>
                <input
                  type="range"
                  min={CNC_MACHINE_PRESETS[input.machineId].minRpm}
                  max={CNC_MACHINE_PRESETS[input.machineId].maxRpm}
                  step="500"
                  value={input.rpm}
                  onChange={(e) => onChange({ rpm: parseInt(e.target.value, 10) })}
                  className={`w-full ${rangeCls}`}
                />
              </label>
              <label className="space-y-0.5">
                <div className={`flex justify-between text-[9px] ${muted}`}>
                  <span>STEPOVER</span>
                  <span className="tabular-nums font-bold">
                    {input.stepoverPct}% ({result.stepoverMm}mm)
                  </span>
                </div>
                <input
                  type="range"
                  min="4"
                  max="50"
                  step="1"
                  value={input.stepoverPct}
                  onChange={(e) => onChange({ stepoverPct: parseInt(e.target.value, 10) })}
                  className={`w-full ${rangeCls}`}
                />
              </label>
              <label className="space-y-0.5">
                <div className={`flex justify-between text-[9px] ${muted}`}>
                  <span>SPINDLE</span>
                  <span className="tabular-nums font-bold">{input.spindleKw.toFixed(1)} kW</span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="4.0"
                  step="0.1"
                  value={input.spindleKw}
                  onChange={(e) => onChange({ spindleKw: parseFloat(e.target.value) })}
                  className={`w-full ${rangeCls}`}
                />
              </label>
            </div>

            {/* Live Chipsize Quality Gauge */}
            <div className={`pt-2 border-t ${hairline} space-y-1.5`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`flex items-center gap-1 text-[9.5px] font-bold uppercase ${statusTone}`}>
                  {result.qualityStatus === "optimal" ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : result.qualityStatus === "rubbing" ? (
                    <Flame className="w-3 h-3" />
                  ) : (
                    <AlertTriangle className="w-3 h-3" />
                  )}
                  {result.qualityLabel}
                </span>
                <button
                  onClick={handleAutoTune}
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase flex items-center gap-1 ${chipOn}`}
                  title="Set optimal feed & RPM for this wood species & machine"
                >
                  <Wand2 className="w-2.5 h-2.5" /> Auto
                </button>
              </div>

              {/* Gauge track */}
              <div className="relative h-2 w-full rounded-sm overflow-hidden flex">
                <div className="w-[24%] bg-amber-400/75" />
                <div className="w-[46%] bg-emerald-500/85" />
                <div className="w-[15%] bg-orange-500/80" />
                <div className="w-[15%] bg-rose-600/85" />
                <span
                  className="absolute top-0 bottom-0 w-[3px] -ml-[1.5px] bg-slate-950 border-x border-white"
                  style={{ left: `${Math.round(result.gaugePosition * 100)}%` }}
                />
              </div>

              <div className={`flex justify-between text-[8.5px] tabular-nums ${muted}`}>
                <span>fz {result.effectiveChiploadMm.toFixed(4)} mm</span>
                <span>
                  target {result.targetMinMm.toFixed(3)}–{result.targetMaxMm.toFixed(3)}
                </span>
              </div>

              <p className={`text-[9px] leading-snug font-sans ${muted}`}>{result.advice}</p>
            </div>

            {/* Finish & Power Metrics */}
            <div className={`grid grid-cols-3 gap-x-2 gap-y-1.5 pt-2 border-t tabular-nums ${hairline}`}>
              <div>
                <div className={`text-[8px] uppercase ${muted}`}>Scallop</div>
                <div className="text-[10.5px] font-bold">{result.scallopHeightUm} µm</div>
                <div className={`text-[8px] ${muted}`}>{result.finishGrade}</div>
              </div>
              <div>
                <div className={`text-[8px] uppercase ${muted}`}>Spindle Load</div>
                <div className="text-[10.5px] font-bold">{result.spindleLoadPct}%</div>
                <div className={`text-[8px] ${muted}`}>{result.cuttingPowerKw} kW</div>
              </div>
              <div>
                <div className={`text-[8px] uppercase ${muted}`}>Cycle A+B</div>
                <div className="text-[10.5px] font-bold">{result.estTotalMinutes} min</div>
                <div className={`text-[8px] ${muted}`}>MRR {result.mrrCm3Min}</div>
              </div>
            </div>

            {/* Progressive 3-Axis Stages */}
            <div className={`pt-2 border-t ${hairline} space-y-1`}>
              <div className="flex items-center justify-between">
                <span className={`text-[8.5px] uppercase tracking-wider ${muted}`}>
                  3-Axis Progressive Pass
                </span>
                <button
                  onClick={() => onChange({ showProgressivePath: !input.showProgressivePath })}
                  className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase ${
                    input.showProgressivePath ? chipOn : chipOff
                  }`}
                >
                  {input.showProgressivePath ? "3D Path On" : "Show 3D Path"}
                </button>
              </div>
              {result.progressiveStages.map((st) => (
                <div
                  key={st.stage}
                  className={`flex items-center justify-between text-[9px] py-0.5 border-b last:border-b-0 tabular-nums ${hairline}`}
                >
                  <span className="font-bold">{st.stage}</span>
                  <span className={muted}>{st.tool}</span>
                  <span className={muted}>ae {st.stepoverMm}</span>
                  <span>{st.estMin}m</span>
                </div>
              ))}
            </div>
          </>
        ) : (
          /* SUB-TAB 2: WOOD STRUCTURAL DATASET & COEFFICIENTS */
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-black/20 shrink-0"
                  style={{ backgroundColor: wood.swatchHex }}
                />
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold truncate">{wood.name}</div>
                  <div className={`text-[8.5px] italic truncate ${muted}`}>
                    {wood.botanicalName}
                  </div>
                </div>
              </div>
              <span className={`text-[9px] font-bold tabular-nums shrink-0 ${muted}`}>
                {wood.machinabilityRating}/100 CNC
              </span>
            </div>

            {/* Compact Species Switcher Grid */}
            <div className="grid grid-cols-4 gap-1">
              {WOOD_STRUCTURAL_LIST.map((w) => (
                <button
                  key={w.id}
                  onClick={() => {
                    onChange({ woodId: w.id });
                    onSelectWoodFinish?.(w.id);
                  }}
                  className={`px-1 py-1 rounded border text-[8.5px] font-bold truncate ${
                    w.id === wood.id ? chipOn : chipOff
                  }`}
                >
                  {w.shortName}
                </button>
              ))}
            </div>

            {/* Structural Coefficients Table */}
            <div className={`pt-1.5 border-t ${hairline} grid grid-cols-2 gap-x-3 gap-y-1.5 tabular-nums`}>
              <div className="flex justify-between">
                <span className={muted}>Density ρ</span>
                <span className="font-bold">{wood.densityKgM3} kg/m³</span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>Janka</span>
                <span className="font-bold">{wood.jankaLbf} lbf</span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>MOE E_L</span>
                <span className="font-bold">{wood.moeLongGpa} GPa</span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>MOE E_T</span>
                <span className="font-bold">{wood.moeTransGpa} GPa</span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>Shear G_LR</span>
                <span className="font-bold">{wood.shearModulusGpa} GPa</span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>Poisson ν</span>
                <span className="font-bold">{wood.poissonsRatioLR}</span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>MOR Bend</span>
                <span className="font-bold">{wood.morMpa} MPa</span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>Comp ∥</span>
                <span className="font-bold">{wood.compressiveParallelMpa} MPa</span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>Shear ∥</span>
                <span className="font-bold">{wood.shearParallelMpa} MPa</span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>Tension ⊥</span>
                <span className="font-bold">{wood.tensionPerpMpa} MPa</span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>Shrink R/T</span>
                <span className="font-bold">
                  {wood.shrinkageRadialPct}/{wood.shrinkageTangentialPct}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className={muted}>Spec Str</span>
                <span className="font-bold">{wood.specificStrength}</span>
              </div>
            </div>

            {/* Comparative Stiffness & Bending Ranking Bars */}
            <div className={`pt-2 border-t ${hairline} space-y-1`}>
              <div className={`text-[8.5px] uppercase tracking-wider ${muted}`}>
                Relative Bending Strength (MOR)
              </div>
              {WOOD_STRUCTURAL_LIST.map((w) => {
                const pct = Math.round((w.morMpa / 160) * 100);
                const isSel = w.id === wood.id;
                return (
                  <div key={w.id} className="flex items-center gap-1.5 text-[8.5px] tabular-nums">
                    <span className={`w-14 truncate ${isSel ? "font-bold" : muted}`}>
                      {w.shortName}
                    </span>
                    <div
                      className={`flex-1 h-1.5 rounded-sm overflow-hidden ${
                        isLightStage ? "bg-slate-900/10" : "bg-white/10"
                      }`}
                    >
                      <div
                        className="h-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: isSel
                            ? isLightStage
                              ? "#0f172a"
                              : "#f8fafc"
                            : w.swatchHex,
                        }}
                      />
                    </div>
                    <span className={`w-9 text-right ${isSel ? "font-bold" : muted}`}>
                      {w.morMpa}
                    </span>
                  </div>
                );
              })}
            </div>

            <div className={`pt-2 border-t ${hairline} text-[9px] font-sans leading-snug ${muted}`}>
              <strong>Finish:</strong> {wood.recommendedFinishGrit}. {wood.foodSafetyNote}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
