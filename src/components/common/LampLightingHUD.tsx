import React from "react";
import { RotateCcw, Sun, X } from "lucide-react";
import { StudioLampConfig } from "../../types/design";
import {
  DEFAULT_STUDIO_LAMP_CONFIG,
  LAMP_POSE_PRESETS,
} from "../../geometry/tablePresets";
import { LampLiveTelemetry } from "../../geometry/virtualWoodcraftStage";
import { MoodPresetsStrip, StudioMoodPreset } from "./MoodPresetsStrip";

interface LampLightingHUDProps {
  lampConfig: StudioLampConfig;
  telemetry: LampLiveTelemetry | null;
  isLightStage: boolean;
  isWarmMineral: boolean;
  activeMoodId?: string | null;
  onSelectMood?: (preset: StudioMoodPreset) => void;
  onChange: (next: StudioLampConfig) => void;
  onClose: () => void;
}

export const LampLightingHUD: React.FC<LampLightingHUDProps> = ({
  lampConfig,
  telemetry,
  isLightStage,
  isWarmMineral,
  activeMoodId = null,
  onSelectMood,
  onChange,
  onClose,
}) => {
  const cfg = { ...DEFAULT_STUDIO_LAMP_CONFIG, ...lampConfig };

  const patch = (partial: Partial<StudioLampConfig>) => {
    onChange({ ...cfg, presetId: "custom", ...partial });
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
    ? "accent-[#b57b4a]"
    : isLightStage
      ? "accent-slate-900"
      : "accent-amber-400";

  const subCardCls = isLightStage ? "bg-slate-900/[0.04]" : "bg-white/[0.05]";

  return (
    <aside
      aria-label="Articulated Workshop Lamp and Lighting Toolset"
      className={`fixed left-3 top-[56px] z-30 w-[312px] max-w-[calc(100vw-1.5rem)] max-h-[78vh] flex flex-col rounded-xl font-mono overflow-hidden ${panelCls}`}
    >
      <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <Sun className="w-3.5 h-3.5" />
          <span className="text-[10px] font-bold uppercase tracking-[0.14em]">
            Lamp &amp; Optics
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => onChange({ ...DEFAULT_STUDIO_LAMP_CONFIG })}
            className={`p-1 rounded-lg transition-colors ${
              isLightStage ? "hover:bg-black/[0.06]" : "hover:bg-white/12"
            }`}
            title="Reset lamp to Hero Left pose"
          >
            <RotateCcw className="w-3 h-3" />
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
        {/* Live Inverse-Square Physical Telemetry */}
        {telemetry && (
          <div className={`px-2.5 py-1.5 rounded-lg grid grid-cols-4 gap-1 text-center ${subCardCls}`}>
            <div>
              <div className={`text-[7px] uppercase ${muted}`}>Dist</div>
              <div className="font-bold tabular-nums">{telemetry.distanceMm}</div>
            </div>
            <div>
              <div className={`text-[7px] uppercase ${muted}`}>Output</div>
              <div className="font-bold tabular-nums">{telemetry.effectiveIntensityPct}%</div>
            </div>
            <div>
              <div className={`text-[7px] uppercase ${muted}`}>Cone</div>
              <div className="font-bold tabular-nums">{telemetry.coneAngleDeg}°</div>
            </div>
            <div>
              <div className={`text-[7px] uppercase ${muted}`}>Temp</div>
              <div className="font-bold inline-flex items-center gap-1 tabular-nums">
                <span
                  className="w-2 h-2 rounded-full border border-black/20"
                  style={{ backgroundColor: telemetry.colorHex }}
                />
                {Math.round(cfg.colorTempK / 100) / 10}K
              </div>
            </div>
          </div>
        )}

        {/* Side-by-side Lighting & Camera Moods */}
        {onSelectMood && (
          <div className="space-y-1">
            <div className={`text-[8px] uppercase font-bold ${muted}`}>Scene Moods (Lamp + Camera)</div>
            <MoodPresetsStrip
              activeMoodId={activeMoodId}
              isLightStage={isLightStage}
              isWarmMineral={isWarmMineral}
              compact
              onSelectMood={onSelectMood}
            />
          </div>
        )}

        {/* Pose Presets */}
        <div className="space-y-1">
          <div className={`text-[8px] uppercase font-bold ${muted}`}>Lamp Pose Presets</div>
          <div className="grid grid-cols-3 gap-1">
            {LAMP_POSE_PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => onChange({ ...p.config })}
                title={p.hint}
                className={`py-1 px-1 rounded border text-[8px] font-bold uppercase transition-colors truncate ${
                  cfg.presetId === p.id ? chipOn : chipOff
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Base & Articulated Arm Kinematics */}
        <div className="space-y-2">
          <div className={`text-[8px] uppercase font-bold ${muted}`}>Articulation &amp; Length</div>

          <label className="block space-y-0.5">
            <div className="flex justify-between text-[8px] uppercase">
              <span className={muted}>Orbit Azimuth</span>
              <span className="font-bold tabular-nums">{cfg.baseAzimuthDeg}°</span>
            </div>
            <input
              type="range"
              min={-180}
              max={180}
              step={2}
              value={cfg.baseAzimuthDeg}
              onChange={(e) => patch({ baseAzimuthDeg: Number(e.target.value) })}
              className={`w-full h-1.5 ${sliderAccent}`}
            />
          </label>

          <label className="block space-y-0.5">
            <div className="flex justify-between text-[8px] uppercase">
              <span className={muted}>Base Distance</span>
              <span className="font-bold tabular-nums">{cfg.baseRadiusMm} mm</span>
            </div>
            <input
              type="range"
              min={150}
              max={295}
              step={2}
              value={cfg.baseRadiusMm}
              onChange={(e) => patch({ baseRadiusMm: Number(e.target.value) })}
              className={`w-full h-1.5 ${sliderAccent}`}
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Lower Len</span>
                <span className="font-bold tabular-nums">{cfg.lowerArmLenMm}</span>
              </div>
              <input
                type="range"
                min={70}
                max={190}
                step={2}
                value={cfg.lowerArmLenMm}
                onChange={(e) => patch({ lowerArmLenMm: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Lower Pitch</span>
                <span className="font-bold tabular-nums">{cfg.lowerArmPitchDeg}°</span>
              </div>
              <input
                type="range"
                min={26}
                max={88}
                step={1}
                value={cfg.lowerArmPitchDeg}
                onChange={(e) => patch({ lowerArmPitchDeg: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Upper Len</span>
                <span className="font-bold tabular-nums">{cfg.upperArmLenMm}</span>
              </div>
              <input
                type="range"
                min={55}
                max={200}
                step={2}
                value={cfg.upperArmLenMm}
                onChange={(e) => patch({ upperArmLenMm: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Upper Pitch</span>
                <span className="font-bold tabular-nums">{cfg.upperArmPitchDeg}°</span>
              </div>
              <input
                type="range"
                min={-40}
                max={68}
                step={1}
                value={cfg.upperArmPitchDeg}
                onChange={(e) => patch({ upperArmPitchDeg: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Aim X</span>
                <span className="font-bold tabular-nums">{cfg.aimTargetX} mm</span>
              </div>
              <input
                type="range"
                min={-120}
                max={120}
                step={2}
                value={cfg.aimTargetX}
                onChange={(e) => patch({ aimTargetX: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Aim Z</span>
                <span className="font-bold tabular-nums">{cfg.aimTargetZ} mm</span>
              </div>
              <input
                type="range"
                min={-80}
                max={80}
                step={2}
                value={cfg.aimTargetZ}
                onChange={(e) => patch({ aimTargetZ: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
          </div>
        </div>

        {/* Optical & Physical Lighting Controls */}
        <div className="space-y-2">
          <div className={`text-[8px] uppercase font-bold ${muted}`}>Optical Beam &amp; Color</div>

          <label className="block space-y-0.5">
            <div className="flex justify-between text-[8px] uppercase">
              <span className={muted}>Color Temp</span>
              <span className="font-bold tabular-nums">{cfg.colorTempK} K</span>
            </div>
            <input
              type="range"
              min={2400}
              max={6500}
              step={100}
              value={cfg.colorTempK}
              onChange={(e) => patch({ colorTempK: Number(e.target.value) })}
              className="w-full h-1.5 rounded-lg"
              style={{
                background: "linear-gradient(90deg, #ff9d42, #ffe0b0, #ffffff, #cde5ff)",
              }}
            />
          </label>

          <label className="block space-y-0.5">
            <div className="flex justify-between text-[8px] uppercase">
              <span className={muted}>Dimmer</span>
              <span className="font-bold tabular-nums">{cfg.dimmerPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={cfg.dimmerPct}
              onChange={(e) => patch({ dimmerPct: Number(e.target.value) })}
              className={`w-full h-1.5 ${sliderAccent}`}
            />
          </label>

          <label className="block space-y-0.5">
            <div className="flex justify-between text-[8px] uppercase">
              <span className={muted}>Focus (Flood ↔ Spot)</span>
              <span className="font-bold tabular-nums">{cfg.beamFocusPct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              step={2}
              value={cfg.beamFocusPct}
              onChange={(e) => patch({ beamFocusPct: Number(e.target.value) })}
              className={`w-full h-1.5 ${sliderAccent}`}
            />
          </label>

          <label className="block space-y-0.5">
            <div className="flex justify-between text-[8px] uppercase">
              <span className={muted}>Relic Cool Bounce</span>
              <span className="font-bold tabular-nums">{cfg.relicBouncePct}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={200}
              step={5}
              value={cfg.relicBouncePct}
              onChange={(e) => patch({ relicBouncePct: Number(e.target.value) })}
              className={`w-full h-1.5 ${sliderAccent}`}
            />
          </label>

          <div className="grid grid-cols-2 gap-1 pt-0.5">
            <button
              onClick={() => patch({ showBeamCone: !cfg.showBeamCone })}
              className={`py-1 rounded border text-[8px] font-bold uppercase ${
                cfg.showBeamCone ? chipOn : chipOff
              }`}
            >
              Light Cone {cfg.showBeamCone ? "ON" : "OFF"}
            </button>
            <button
              onClick={() => patch({ autoAimSpoon: !cfg.autoAimSpoon })}
              className={`py-1 rounded border text-[8px] font-bold uppercase ${
                cfg.autoAimSpoon ? chipOn : chipOff
              }`}
            >
              Auto-Aim {cfg.autoAimSpoon ? "ON" : "OFF"}
            </button>
          </div>
        </div>

        {/* Real Studio Softbox & Scene Lighting Rig */}
        <div className="space-y-2 pt-1 border-t border-current/10">
          <div className={`text-[8px] uppercase font-bold ${muted}`}>Studio Softbox &amp; Scene Rig</div>

          <div className="grid grid-cols-4 gap-1">
            {(
              [
                { id: "balanced", label: "Balanced" },
                { id: "softbox", label: "Softbox" },
                { id: "raking", label: "Raking" },
                { id: "dramatic", label: "Dramatic" },
              ] as const
            ).map((m) => (
              <button
                key={m.id}
                onClick={() => onChange({ ...cfg, lightingRigMode: m.id })}
                className={`py-1 px-1 rounded border text-[7.5px] font-bold uppercase transition-colors truncate ${
                  (cfg.lightingRigMode ?? "balanced") === m.id ? chipOn : chipOff
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Overhead Box</span>
                <span className="font-bold tabular-nums">{cfg.overheadSoftboxPct ?? 100}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={cfg.overheadSoftboxPct ?? 100}
                onChange={(e) => patch({ overheadSoftboxPct: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Side Strip</span>
                <span className="font-bold tabular-nums">{cfg.sideStripPct ?? 100}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={cfg.sideStripPct ?? 100}
                onChange={(e) => patch({ sideStripPct: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
          </div>

          <label className="block space-y-0.5">
            <div className="flex justify-between text-[8px] uppercase">
              <span className={muted}>Environment IBL</span>
              <span className="font-bold tabular-nums">{cfg.envIblPct ?? 100}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={150}
              step={5}
              value={cfg.envIblPct ?? 100}
              onChange={(e) => patch({ envIblPct: Number(e.target.value) })}
              className={`w-full h-1.5 ${sliderAccent}`}
            />
          </label>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Ambient</span>
                <span className="font-bold tabular-nums">{cfg.ambientPct ?? 100}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={cfg.ambientPct ?? 100}
                onChange={(e) => patch({ ambientPct: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Key Light</span>
                <span className="font-bold tabular-nums">{cfg.keyLightPct ?? 100}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={cfg.keyLightPct ?? 100}
                onChange={(e) => patch({ keyLightPct: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Cool Fill</span>
                <span className="font-bold tabular-nums">{cfg.fillLightPct ?? 100}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={cfg.fillLightPct ?? 100}
                onChange={(e) => patch({ fillLightPct: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
            <label className="block space-y-0.5">
              <div className="flex justify-between text-[7.5px] uppercase">
                <span className={muted}>Rim Edge</span>
                <span className="font-bold tabular-nums">{cfg.rimLightPct ?? 100}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={200}
                step={5}
                value={cfg.rimLightPct ?? 100}
                onChange={(e) => patch({ rimLightPct: Number(e.target.value) })}
                className={`w-full h-1.5 ${sliderAccent}`}
              />
            </label>
          </div>
        </div>
      </div>
    </aside>
  );
};
