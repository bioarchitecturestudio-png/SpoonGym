import React, { useMemo } from "react";
import { CircleDot, ShieldAlert, ShieldCheck, TriangleAlert, X } from "lucide-react";
import {
  DesignParameters,
  GeometryPath,
  HangingHoleConfig,
  HangingHoleEdgeProfile,
  HangingHolePocketStyle,
  HangingHoleShape,
} from "../../types/design";
import {
  computeHangingHoleSpec,
  resolveHangingHoleConfig,
} from "../../geometry/hangingHoleEngine";

interface HangingHoleHUDProps {
  params: DesignParameters;
  topGeometry?: GeometryPath;
  midX: number;
  isLightStage: boolean;
  isWarmMineral: boolean;
  onChange: (nextHole: HangingHoleConfig) => void;
  onOpenCncSim?: () => void;
  onClose: () => void;
}

const SHAPES: Array<{ id: HangingHoleShape; label: string }> = [
  { id: "round", label: "Round" },
  { id: "teardrop", label: "Teardrop" },
  { id: "stadium_slot", label: "Slot" },
];

const PROFILES: Array<{ id: HangingHoleEdgeProfile; label: string }> = [
  { id: "square", label: "Square" },
  { id: "fillet", label: "Fillet" },
  { id: "chamfer", label: "Chamfer" },
  { id: "both", label: "Both" },
];

const POCKET_STYLES: Array<{ id: HangingHolePocketStyle; label: string; hint: string }> = [
  { id: "helical_bore", label: "Helical", hint: "Continuous Z-ramp helix" },
  { id: "concentric_spiral", label: "Spiral", hint: "Outward ring clearing per Z" },
  { id: "adaptive_trochoidal", label: "Trochoidal", hint: "Low-load looping pocket" },
  { id: "plunge_step", label: "Peck Step", hint: "Chip-clearing step plunges" },
];

export const HangingHoleHUD: React.FC<HangingHoleHUDProps> = ({
  params,
  topGeometry,
  midX,
  isLightStage,
  isWarmMineral,
  onChange,
  onOpenCncSim,
  onClose,
}) => {
  const cfg = useMemo(() => resolveHangingHoleConfig(params), [params]);
  const spec = useMemo(
    () => computeHangingHoleSpec(params, topGeometry, midX),
    [params, topGeometry, midX]
  );

  const patch = (partial: Partial<HangingHoleConfig>) => {
    onChange({ ...cfg, ...partial });
  };

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/95 border border-[#3b312d]/10 text-[#2d2522] shadow-[0_12px_34px_rgba(59,49,45,0.12)]"
      : "bg-white/94 border border-slate-900/10 text-slate-900 shadow-[0_12px_34px_rgba(15,23,42,0.10)]"
    : "bg-[#0d1524]/94 border border-white/12 text-slate-100 shadow-[0_16px_40px_rgba(0,0,0,0.48)]";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-slate-400";

  const chipOn = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d] text-[#faf7f4] border-transparent"
      : "bg-slate-900 text-white border-transparent"
    : "bg-white/92 text-slate-950 border-transparent";

  const chipOff = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d]/[0.05] text-[#5e514b] hover:bg-[#3b312d]/[0.10] border-transparent"
      : "bg-slate-900/[0.045] text-slate-600 hover:bg-slate-900/[0.09] border-transparent"
    : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.12] border-transparent";

  const sliderAccent = isWarmMineral
    ? "accent-[#8a5f52]"
    : isLightStage
      ? "accent-slate-900"
      : "accent-amber-400";

  const StatusIcon =
    spec.safetyStatus === "safe"
      ? ShieldCheck
      : spec.safetyStatus === "tight"
        ? TriangleAlert
        : ShieldAlert;
  const statusCls =
    spec.safetyStatus === "safe"
      ? isLightStage
        ? "bg-emerald-500/12 text-emerald-800"
        : "bg-emerald-500/18 text-emerald-300"
      : spec.safetyStatus === "tight"
        ? isLightStage
          ? "bg-amber-500/15 text-amber-800"
          : "bg-amber-500/20 text-amber-300"
        : isLightStage
          ? "bg-red-500/15 text-red-800"
          : "bg-red-500/22 text-red-300";

  return (
    <aside
      aria-label="Hanging Hole Machining Toolset"
      className={`fixed left-3 top-[56px] z-30 w-[308px] max-w-[calc(100vw-1.5rem)] max-h-[76vh] flex flex-col rounded-xl font-mono overflow-hidden ${panelCls}`}
    >
      <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <CircleDot className="w-3.5 h-3.5" />
          <span className="text-[10px] font-bold uppercase tracking-[0.14em]">
            Hanging Hole
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => patch({ enabled: !cfg.enabled })}
            className={`px-2 py-0.5 rounded border text-[8.5px] font-bold uppercase transition-colors ${
              cfg.enabled ? chipOn : chipOff
            }`}
          >
            {cfg.enabled ? "On" : "Off"}
          </button>
          <button
            onClick={onClose}
            className={`p-1 rounded-lg transition-colors ${
              isLightStage ? "hover:bg-black/[0.06]" : "hover:bg-white/12"
            }`}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="px-3.5 pb-3.5 overflow-y-auto space-y-3 text-[9px]">
        {/* Safety Margin Readout */}
        <div className={`px-2.5 py-1.5 rounded-lg flex items-center justify-between gap-2 ${statusCls}`}>
          <div className="flex items-center gap-1.5 font-bold uppercase text-[8.5px]">
            <StatusIcon className="w-3.5 h-3.5 shrink-0" />
            <span>
              Wall {spec.minWallMarginMm.toFixed(1)} mm ·{" "}
              {spec.safetyStatus === "safe"
                ? "Safe"
                : spec.safetyStatus === "tight"
                  ? "Tight"
                  : "Risk"}
            </span>
          </div>
          <span className="tabular-nums text-[8px] opacity-85">
            T {spec.thicknessMm.toFixed(1)}mm · {spec.slopeDeg}°
          </span>
        </div>

        {/* Opening Shape */}
        <div className="space-y-1">
          <div className={`text-[8px] uppercase font-bold ${muted}`}>Opening Shape</div>
          <div className="grid grid-cols-3 gap-1">
            {SHAPES.map((s) => (
              <button
                key={s.id}
                onClick={() => patch({ shape: s.id, enabled: true })}
                className={`py-1 rounded border text-[8.5px] font-bold uppercase transition-colors ${
                  cfg.shape === s.id ? chipOn : chipOff
                }`}
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        {/* Geometry Sliders */}
        <div className="space-y-2">
          <label className="block space-y-0.5">
            <div className="flex justify-between text-[8px] uppercase">
              <span className={muted}>Diameter</span>
              <span className="font-bold tabular-nums">{cfg.diameterMm.toFixed(1)} mm</span>
            </div>
            <input
              type="range"
              min={4}
              max={24}
              step={0.5}
              value={cfg.diameterMm}
              onChange={(e) => patch({ diameterMm: Number(e.target.value), enabled: true })}
              className={`w-full h-1.5 ${sliderAccent}`}
            />
          </label>

          {cfg.shape === "stadium_slot" && (
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[8px] uppercase">
                <span className={muted}>Slot Length</span>
                <span className="font-bold tabular-nums">{cfg.slotLengthMm.toFixed(1)} mm</span>
              </div>
              <input
                type="range"
                min={Math.max(8, cfg.diameterMm + 2)}
                max={38}
                step={0.5}
                value={cfg.slotLengthMm}
                onChange={(e) => patch({ slotLengthMm: Number(e.target.value), enabled: true })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
          )}

          <label className="block space-y-0.5">
            <div className="flex justify-between text-[8px] uppercase">
              <span className={muted}>Tip Offset</span>
              <span className="font-bold tabular-nums">{cfg.offsetFromTipMm.toFixed(1)} mm</span>
            </div>
            <input
              type="range"
              min={10}
              max={46}
              step={0.5}
              value={cfg.offsetFromTipMm}
              onChange={(e) => patch({ offsetFromTipMm: Number(e.target.value), enabled: true })}
              className={`w-full h-1.5 ${sliderAccent}`}
            />
          </label>

          <label className="block space-y-0.5">
            <div className="flex justify-between text-[8px] uppercase">
              <span className={muted}>Lateral Offset</span>
              <span className="font-bold tabular-nums">{cfg.lateralOffsetMm.toFixed(1)} mm</span>
            </div>
            <input
              type="range"
              min={-6}
              max={6}
              step={0.5}
              value={cfg.lateralOffsetMm}
              onChange={(e) => patch({ lateralOffsetMm: Number(e.target.value), enabled: true })}
              className={`w-full h-1.5 ${sliderAccent}`}
            />
          </label>
        </div>

        {/* Edge Profile: Fillet / Chamfer */}
        <div className="space-y-1.5">
          <div className={`text-[8px] uppercase font-bold ${muted}`}>Edge Profile</div>
          <div className="grid grid-cols-4 gap-1">
            {PROFILES.map((p) => (
              <button
                key={p.id}
                onClick={() => patch({ edgeProfile: p.id, enabled: true })}
                className={`py-1 rounded border text-[8px] font-bold uppercase transition-colors ${
                  cfg.edgeProfile === p.id ? chipOn : chipOff
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>

          {(cfg.edgeProfile === "fillet" || cfg.edgeProfile === "both") && (
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[8px] uppercase">
                <span className={muted}>Fillet Radius</span>
                <span className="font-bold tabular-nums">R{cfg.filletRadiusMm.toFixed(2)} mm</span>
              </div>
              <input
                type="range"
                min={0.3}
                max={3.5}
                step={0.1}
                value={cfg.filletRadiusMm}
                onChange={(e) => patch({ filletRadiusMm: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
          )}

          {(cfg.edgeProfile === "chamfer" || cfg.edgeProfile === "both") && (
            <div className="space-y-1.5">
              <label className="block space-y-0.5">
                <div className="flex justify-between text-[8px] uppercase">
                  <span className={muted}>Chamfer Depth</span>
                  <span className="font-bold tabular-nums">{cfg.chamferDepthMm.toFixed(2)} mm</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={3.5}
                  step={0.1}
                  value={cfg.chamferDepthMm}
                  onChange={(e) => patch({ chamferDepthMm: Number(e.target.value) })}
                  className={`w-full h-1.5 ${sliderAccent}`}
                />
              </label>
              <label className="block space-y-0.5">
                <div className="flex justify-between text-[8px] uppercase">
                  <span className={muted}>Chamfer Angle</span>
                  <span className="font-bold tabular-nums">{cfg.chamferAngleDeg}°</span>
                </div>
                <input
                  type="range"
                  min={30}
                  max={60}
                  step={5}
                  value={cfg.chamferAngleDeg}
                  onChange={(e) => patch({ chamferAngleDeg: Number(e.target.value) })}
                  className={`w-full h-1.5 ${sliderAccent}`}
                />
              </label>
            </div>
          )}
        </div>

        {/* CNC Pocketing Strategy */}
        <div className="space-y-1.5">
          <div className={`text-[8px] uppercase font-bold ${muted}`}>CNC Pocketing Style</div>
          <div className="grid grid-cols-2 gap-1">
            {POCKET_STYLES.map((st) => (
              <button
                key={st.id}
                onClick={() => patch({ pocketStyle: st.id, enabled: true })}
                title={st.hint}
                className={`py-1.5 px-1.5 rounded border text-[8px] font-bold uppercase transition-colors ${
                  cfg.pocketStyle === st.id ? chipOn : chipOff
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <label className="block space-y-0.5">
            <div className="flex justify-between text-[8px] uppercase">
              <span className={muted}>Z Stepdown</span>
              <span className="font-bold tabular-nums">{cfg.stepdownMm.toFixed(1)} mm</span>
            </div>
            <input
              type="range"
              min={0.5}
              max={4.0}
              step={0.1}
              value={cfg.stepdownMm}
              onChange={(e) => patch({ stepdownMm: Number(e.target.value) })}
              className={`w-full h-1.5 ${sliderAccent}`}
            />
          </label>

          <div className="grid grid-cols-2 gap-1 pt-0.5">
            <button
              onClick={() => patch({ finishSpringPass: !cfg.finishSpringPass })}
              className={`py-1 rounded border text-[8px] font-bold uppercase ${
                cfg.finishSpringPass ? chipOn : chipOff
              }`}
            >
              Spring Pass {cfg.finishSpringPass ? "ON" : "OFF"}
            </button>
            <button
              onClick={() => patch({ showPocketPreview: !cfg.showPocketPreview })}
              className={`py-1 rounded border text-[8px] font-bold uppercase ${
                cfg.showPocketPreview ? chipOn : chipOff
              }`}
            >
              Path Preview {cfg.showPocketPreview ? "ON" : "OFF"}
            </button>
          </div>

          {onOpenCncSim && (
            <button
              onClick={onOpenCncSim}
              className={`w-full py-1.5 rounded border text-[8.5px] font-bold uppercase transition-colors ${chipOn}`}
            >
              Simulate Hole in CNC
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
