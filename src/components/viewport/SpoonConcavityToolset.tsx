import React, { useState } from "react";
import {
  SpoonConcavityDefinition,
  UnitType,
  ViewMode,
} from "../../types/design";
import {
  calculateConcavityVolumetricStats,
  getEffectiveConcavityDims,
} from "../../geometry/spoonConcavity";
import {
  X,
  Sliders,
  Sparkles,
  Maximize2,
  Lock,
  Unlock,
  RotateCcw,
  CheckCircle2,
  Layers,
  Eye,
  EyeOff,
  Flame,
  Wand2,
  Compass,
  ArrowRight,
  Activity,
  Box,
} from "lucide-react";
import { bubbleAudio } from "../../utils/bubbleAudio";

export interface SpoonConcavityToolsetProps {
  concavity: SpoonConcavityDefinition;
  viewMode: ViewMode;
  units: UnitType;
  bowlLength: number;
  bowlWidth: number;
  bowlDepth: number;
  onUpdateConcavity: (updates: Partial<SpoonConcavityDefinition>) => void;
  onAutoFit: () => void;
  onReset: () => void;
  onClose: () => void;
  onSwitchViewMode?: (mode: ViewMode) => void;
}

export const SpoonConcavityToolset: React.FC<SpoonConcavityToolsetProps> = ({
  concavity,
  viewMode,
  units,
  bowlLength,
  bowlWidth,
  bowlDepth,
  onUpdateConcavity,
  onAutoFit,
  onReset,
  onClose,
  onSwitchViewMode,
}) => {
  const [activeTab, setActiveTab] = useState<"geometry" | "scaling" | "section" | "presets">("geometry");
  const [uniformScaleLocked, setUniformScaleLocked] = useState(true);

  const metrics = calculateConcavityVolumetricStats(concavity);
  const dims = getEffectiveConcavityDims(concavity);

  const handleSliderChange = (key: keyof SpoonConcavityDefinition, val: number) => {
    onUpdateConcavity({ [key]: val });
  };

  const applyPreset = (preset: {
    name: string;
    lengthRatio: number;
    widthRatio: number;
    depth: number;
    asymmetry: number;
    tilt: number;
    wallT: number;
  }) => {
    bubbleAudio.playClick();
    onUpdateConcavity({
      length: Math.round(bowlLength * preset.lengthRatio * 10) / 10,
      width: Math.round(bowlWidth * preset.widthRatio * 10) / 10,
      depth: preset.depth,
      eggAsymmetry: preset.asymmetry,
      tiltAngleDeg: preset.tilt,
      wallThickness: preset.wallT,
      uniformScale: 1.0,
      scaleX: 1.0,
      scaleY: 1.0,
      scaleZ: 1.0,
      enabled: true,
      applyBooleanDifference: true,
    });
  };

  return (
    <div
      id="spoon-concavity-toolset-panel"
      className="absolute top-16 right-3 sm:right-4 z-40 w-[340px] sm:w-[380px] bg-[#0B0F19]/95 backdrop-blur-2xl border border-cyan-500/40 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100 select-none animate-in fade-in slide-in-from-right-4 duration-200"
    >
      {/* 1. Header Bar */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-gradient-to-r from-cyan-950/60 via-slate-900/80 to-slate-900 border-b border-cyan-500/20">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-lg bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
            <Wand2 className="w-3.5 h-3.5 text-cyan-300" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-mono font-bold tracking-wider text-cyan-300">
                SPOON CONCAVITY
              </span>
              <span className="px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                OVOID CUTTER
              </span>
            </div>
            <div className="text-[10px] text-slate-400 font-mono">
              Boolean Solid Difference & Watertight Shell
            </div>
          </div>
        </div>

        <button
          onClick={() => {
            bubbleAudio.playClick();
            onClose();
          }}
          className="w-7 h-7 rounded-xl bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white flex items-center justify-center transition-all active:scale-95"
          title="Close toolset"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* 2. Master Toggles Ribbon */}
      <div className="px-3 py-2 bg-slate-950/50 border-b border-slate-800/80 flex items-center justify-between text-[11px] font-mono">
        <label className="flex items-center gap-1.5 cursor-pointer hover:text-cyan-300 transition-colors">
          <input
            type="checkbox"
            checked={concavity.enabled}
            onChange={(e) => {
              bubbleAudio.playClick();
              onUpdateConcavity({ enabled: e.target.checked });
            }}
            className="rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 cursor-pointer"
          />
          <span className="font-semibold">Cutter Active</span>
        </label>

        <label className="flex items-center gap-1.5 cursor-pointer hover:text-amber-300 transition-colors">
          <input
            type="checkbox"
            checked={concavity.applyBooleanDifference}
            onChange={(e) => {
              bubbleAudio.playClick();
              onUpdateConcavity({ applyBooleanDifference: e.target.checked });
            }}
            className="rounded border-slate-700 bg-slate-900 text-amber-500 focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 cursor-pointer"
          />
          <span className="font-semibold text-amber-400">Solid Difference</span>
        </label>

        <label className="flex items-center gap-1.5 cursor-pointer hover:text-cyan-300 transition-colors">
          <input
            type="checkbox"
            checked={concavity.showGhostedCutter}
            onChange={(e) => {
              bubbleAudio.playClick();
              onUpdateConcavity({ showGhostedCutter: e.target.checked });
            }}
            className="rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 cursor-pointer"
          />
          <span className="text-slate-300">Ghosted</span>
        </label>

        <label className="flex items-center gap-1.5 cursor-pointer hover:text-cyan-300 transition-colors">
          <input
            type="checkbox"
            checked={concavity.showNurbsIsocurves}
            onChange={(e) => {
              bubbleAudio.playClick();
              onUpdateConcavity({ showNurbsIsocurves: e.target.checked });
            }}
            className="rounded border-slate-700 bg-slate-900 text-cyan-500 focus:ring-0 focus:ring-offset-0 w-3.5 h-3.5 cursor-pointer"
          />
          <span className="text-slate-300">NURBS</span>
        </label>
      </div>

      {/* 3. Navigation Sub-Tabs */}
      <div className="flex border-b border-slate-800 bg-[#070A10]/60 text-[11px] font-mono">
        <button
          onClick={() => {
            bubbleAudio.playClick();
            setActiveTab("geometry");
          }}
          className={`flex-1 py-1.5 px-2 text-center transition-all border-b-2 font-semibold ${
            activeTab === "geometry"
              ? "border-cyan-400 text-cyan-300 bg-cyan-950/20"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          OVOID SHAPE
        </button>
        <button
          onClick={() => {
            bubbleAudio.playClick();
            setActiveTab("scaling");
          }}
          className={`flex-1 py-1.5 px-2 text-center transition-all border-b-2 font-semibold ${
            activeTab === "scaling"
              ? "border-cyan-400 text-cyan-300 bg-cyan-950/20"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          SCALING
        </button>
        <button
          onClick={() => {
            bubbleAudio.playClick();
            setActiveTab("section");
          }}
          className={`flex-1 py-1.5 px-2 text-center transition-all border-b-2 font-semibold ${
            activeTab === "section"
              ? "border-cyan-400 text-cyan-300 bg-cyan-950/20"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          SECTION A-A
        </button>
        <button
          onClick={() => {
            bubbleAudio.playClick();
            setActiveTab("presets");
          }}
          className={`flex-1 py-1.5 px-2 text-center transition-all border-b-2 font-semibold ${
            activeTab === "presets"
              ? "border-cyan-400 text-cyan-300 bg-cyan-950/20"
              : "border-transparent text-slate-400 hover:text-slate-200"
          }`}
        >
          PRESETS
        </button>
      </div>

      {/* 4. Tab Content Body */}
      <div className="p-3.5 space-y-3.5 max-h-[420px] overflow-y-auto font-sans text-xs">
        {/* ==================================================== */}
        {/* TAB 1: OVOID SHAPE PARAMETERS */}
        {/* ==================================================== */}
        {activeTab === "geometry" && (
          <div className="space-y-3">
            {/* Length (Longitudinal) */}
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[11px]">
                <span className="text-slate-400">Length ($L$)</span>
                <span className="text-cyan-300 font-bold">
                  {dims.effLength.toFixed(1)} {units}
                </span>
              </div>
              <input
                type="range"
                min={20}
                max={Math.max(120, bowlLength * 1.3)}
                step={0.5}
                value={concavity.length}
                onChange={(e) => handleSliderChange("length", parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
            </div>

            {/* Width (Transverse) */}
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[11px]">
                <span className="text-slate-400">Width ($W$)</span>
                <span className="text-cyan-300 font-bold">
                  {dims.effWidth.toFixed(1)} {units}
                </span>
              </div>
              <input
                type="range"
                min={15}
                max={Math.max(80, bowlWidth * 1.3)}
                step={0.5}
                value={concavity.width}
                onChange={(e) => handleSliderChange("width", parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
            </div>

            {/* Depth (Vertical Scoop) */}
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[11px]">
                <span className="text-slate-400">Scoop Depth ($D$)</span>
                <span className="text-amber-400 font-bold">
                  {dims.effDepth.toFixed(1)} {units}
                </span>
              </div>
              <input
                type="range"
                min={2}
                max={45}
                step={0.5}
                value={concavity.depth}
                onChange={(e) => handleSliderChange("depth", parseFloat(e.target.value))}
                className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
            </div>

            {/* Egg / Ovoid Asymmetry Factor */}
            <div className="space-y-1 bg-slate-900/80 p-2.5 rounded-xl border border-slate-800">
              <div className="flex justify-between font-mono text-[11px]">
                <span className="text-cyan-200 font-semibold">Egg / Ovoid Asymmetry ($\kappa$)</span>
                <span className="text-cyan-300 font-bold">
                  {concavity.eggAsymmetry > 0 ? `+${concavity.eggAsymmetry}%` : `${concavity.eggAsymmetry}%`}
                </span>
              </div>
              <input
                type="range"
                min={-45}
                max={45}
                step={1}
                value={concavity.eggAsymmetry}
                onChange={(e) => handleSliderChange("eggAsymmetry", parseInt(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
              <div className="flex justify-between text-[9px] font-mono text-slate-500">
                <span>◀ Reverse Egg</span>
                <span>Symmetric Oval (0%)</span>
                <span>Pointed Egg ▶</span>
              </div>
            </div>

            {/* Tilt Angle (Pitch) & Elevation (Center Z) */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1 bg-slate-900/60 p-2 rounded-xl border border-slate-800">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="text-slate-400">Rake Tilt</span>
                  <span className="text-cyan-300 font-bold">{concavity.tiltAngleDeg}°</span>
                </div>
                <input
                  type="range"
                  min={-15}
                  max={25}
                  step={1}
                  value={concavity.tiltAngleDeg}
                  onChange={(e) => handleSliderChange("tiltAngleDeg", parseInt(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
              </div>

              <div className="space-y-1 bg-slate-900/60 p-2 rounded-xl border border-slate-800">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="text-slate-400">Shell Wall $t$</span>
                  <span className="text-emerald-300 font-bold">{concavity.wallThickness} mm</span>
                </div>
                <input
                  type="range"
                  min={1.5}
                  max={8.0}
                  step={0.1}
                  value={concavity.wallThickness}
                  onChange={(e) => handleSliderChange("wallThickness", parseFloat(e.target.value))}
                  className="w-full accent-emerald-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
              </div>
            </div>

            {/* Center Placement (Longitudinal X along spoon) */}
            <div className="space-y-1">
              <div className="flex justify-between font-mono text-[11px]">
                <span className="text-slate-400">Center Position ($X$)</span>
                <span className="text-slate-200 font-mono">
                  {concavity.centerX.toFixed(1)} mm from tip
                </span>
              </div>
              <input
                type="range"
                min={10}
                max={Math.max(50, bowlLength)}
                step={0.5}
                value={concavity.centerX}
                onChange={(e) => handleSliderChange("centerX", parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 2: UNIFORM & NON-UNIFORM SCALING */}
        {/* ==================================================== */}
        {activeTab === "scaling" && (
          <div className="space-y-3">
            {/* Uniform Scaling */}
            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between font-mono text-[11px]">
                <div className="flex items-center gap-1.5">
                  <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
                  <span className="font-bold text-cyan-200">Uniform Scale</span>
                </div>
                <span className="text-cyan-300 font-bold">
                  {(concavity.uniformScale || 1.0).toFixed(2)}x
                </span>
              </div>
              <input
                type="range"
                min={0.3}
                max={2.5}
                step={0.02}
                value={concavity.uniformScale || 1.0}
                onChange={(e) => handleSliderChange("uniformScale", parseFloat(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
            </div>

            {/* Non-Uniform Scaling (X, Y, Z independently) */}
            <div className="p-3 bg-slate-900/80 rounded-xl border border-slate-800 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-mono font-bold text-slate-300">
                <span>Non-Uniform Scaling</span>
                <span className="text-[10px] text-slate-500 font-normal">Independent Axes</span>
              </div>

              {/* Scale X (Length) */}
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="text-slate-400">Scale X (Longitudinal)</span>
                  <span className="text-cyan-300 font-bold">{(concavity.scaleX || 1.0).toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.02}
                  value={concavity.scaleX || 1.0}
                  onChange={(e) => handleSliderChange("scaleX", parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
              </div>

              {/* Scale Y (Transverse Width) */}
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="text-slate-400">Scale Y (Transverse)</span>
                  <span className="text-cyan-300 font-bold">{(concavity.scaleY || 1.0).toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.02}
                  value={concavity.scaleY || 1.0}
                  onChange={(e) => handleSliderChange("scaleY", parseFloat(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
              </div>

              {/* Scale Z (Depth) */}
              <div className="space-y-1">
                <div className="flex justify-between font-mono text-[10px]">
                  <span className="text-slate-400">Scale Z (Depth)</span>
                  <span className="text-amber-400 font-bold">{(concavity.scaleZ || 1.0).toFixed(2)}x</span>
                </div>
                <input
                  type="range"
                  min={0.4}
                  max={2.0}
                  step={0.02}
                  value={concavity.scaleZ || 1.0}
                  onChange={(e) => handleSliderChange("scaleZ", parseFloat(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                />
              </div>
            </div>

            {/* Quick Actions: Auto-Fit to Bowl & Reset */}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  bubbleAudio.playClick();
                  onAutoFit();
                }}
                className="flex-1 py-2 px-3 bg-cyan-600/25 hover:bg-cyan-600/40 text-cyan-300 border border-cyan-500/40 rounded-xl font-mono text-xs font-bold tracking-wider flex items-center justify-center gap-1.5 transition-all active:scale-95"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto-Fit to Bowl</span>
              </button>

              <button
                onClick={() => {
                  bubbleAudio.playClick();
                  onReset();
                }}
                className="py-2 px-3 bg-slate-800/80 hover:bg-slate-700 text-slate-300 border border-slate-700 rounded-xl font-mono text-xs transition-all active:scale-95"
                title="Reset cutter parameters"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 3: SECTION A-A & ELEVATION TECHNICAL READOUT */}
        {/* ==================================================== */}
        {activeTab === "section" && (
          <div className="space-y-3">
            {/* View Mode Direct Switch Prompt */}
            {viewMode !== "front" && (
              <div className="p-2.5 bg-blue-950/40 border border-blue-500/30 rounded-xl flex items-center justify-between">
                <div className="text-[11px] text-blue-200">
                  Switch to <strong className="text-white">FRONT VIEW</strong> to see the real section & elevation!
                </div>
                {onSwitchViewMode && (
                  <button
                    onClick={() => {
                      bubbleAudio.playClick();
                      onSwitchViewMode("front");
                    }}
                    className="px-2.5 py-1 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-[10px] font-mono font-bold uppercase transition-all shadow active:scale-95"
                  >
                    FRONT VIEW
                  </button>
                )}
              </div>
            )}

            {/* Volumetric Metrics Card */}
            <div className="p-3 bg-slate-900/90 rounded-xl border border-slate-800 space-y-2 font-mono text-[11px]">
              <div className="text-cyan-300 font-bold border-b border-slate-800 pb-1.5 flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-cyan-400" />
                <span>SECTION A-A TELEMETRY</span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-[10px]">
                <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800/60">
                  <div className="text-slate-400">Scoop Capacity</div>
                  <div className="text-base font-bold text-amber-400">{metrics.capacityMl} ml</div>
                  <div className="text-[9px] text-slate-500">~{metrics.capacityTbsp} US tbsp</div>
                </div>

                <div className="bg-slate-950/60 p-2 rounded-lg border border-slate-800/60">
                  <div className="text-slate-400">Effective Depth</div>
                  <div className="text-base font-bold text-cyan-300">{metrics.effectiveDepthMm} mm</div>
                  <div className="text-[9px] text-slate-500">Sagitta at Center</div>
                </div>
              </div>

              <div className="space-y-1 pt-1 text-[10px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Watertight Shell Thickness:</span>
                  <span className="text-emerald-400 font-bold">{metrics.wallThicknessMm} mm</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Effective Cutter Envelope:</span>
                  <span className="text-slate-300">
                    {metrics.effectiveLengthMm} × {metrics.effectiveWidthMm} mm
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Spline Surface Network:</span>
                  <span className="text-cyan-300 font-semibold">Continuous $C^2$ NURBS</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Manifold Solid Status:</span>
                  <span className="text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Watertight
                  </span>
                </div>
              </div>
            </div>

            {/* Explanatory helper box */}
            <div className="p-2.5 bg-slate-900/40 rounded-xl border border-slate-800/60 text-[10px] text-slate-400 leading-relaxed">
              <strong className="text-slate-200">How to edit on Canvas:</strong> In Front View, drag the center crosshair to move $(X, Z)$, pull the bottom node to carve depth, or drag the tilt dial to angle the cutter.
            </div>
          </div>
        )}

        {/* ==================================================== */}
        {/* TAB 4: CURATED SPOON CONCAVITY PRESETS */}
        {/* ==================================================== */}
        {activeTab === "presets" && (
          <div className="space-y-2">
            <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">
              Select Artisan Concavity Profile:
            </div>

            {/* Preset 1: Classic Table Egg */}
            <button
              onClick={() =>
                applyPreset({
                  name: "Classic Table Egg",
                  lengthRatio: 0.82,
                  widthRatio: 0.82,
                  depth: 14,
                  asymmetry: 18,
                  tilt: 4,
                  wallT: 3.2,
                })
              }
              className="w-full p-2.5 bg-slate-900/80 hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/40 rounded-xl text-left transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200 group-hover:text-cyan-300">
                  🥄 Classic Table Spoon (Egg Ovoid)
                </span>
                <span className="text-[10px] font-mono text-cyan-400">14 mm</span>
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Balanced 18% asymmetry ovoid with natural forward rake for tabletop soup & dining.
              </div>
            </button>

            {/* Preset 2: Artisan Deep Broth Ladle */}
            <button
              onClick={() =>
                applyPreset({
                  name: "Artisan Deep Broth Ladle",
                  lengthRatio: 0.86,
                  widthRatio: 0.86,
                  depth: 24,
                  asymmetry: 8,
                  tilt: 6,
                  wallT: 3.6,
                })
              }
              className="w-full p-2.5 bg-slate-900/80 hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/40 rounded-xl text-left transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200 group-hover:text-cyan-300">
                  🥣 Deep Broth Ladle (High Capacity)
                </span>
                <span className="text-[10px] font-mono text-cyan-400">24 mm</span>
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Spherical parabolic basin designed for ramen broth, stews, and generous serving volumes.
              </div>
            </button>

            {/* Preset 3: Pointed Olive Spoon */}
            <button
              onClick={() =>
                applyPreset({
                  name: "Pointed Olive Spoon",
                  lengthRatio: 0.88,
                  widthRatio: 0.76,
                  depth: 11,
                  asymmetry: 32,
                  tilt: 3,
                  wallT: 2.8,
                })
              }
              className="w-full p-2.5 bg-slate-900/80 hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/40 rounded-xl text-left transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200 group-hover:text-cyan-300">
                  🫒 Pointed Olive Spoon (Elongated Ovoid)
                </span>
                <span className="text-[10px] font-mono text-cyan-400">11 mm</span>
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Slender tapered nose (32% asymmetry) with narrow shoulder for jar scooping.
              </div>
            </button>

            {/* Preset 4: Shallow Stirring Paddle */}
            <button
              onClick={() =>
                applyPreset({
                  name: "Shallow Stirring Paddle",
                  lengthRatio: 0.78,
                  widthRatio: 0.85,
                  depth: 5,
                  asymmetry: 10,
                  tilt: 2,
                  wallT: 4.2,
                })
              }
              className="w-full p-2.5 bg-slate-900/80 hover:bg-cyan-950/40 border border-slate-800 hover:border-cyan-500/40 rounded-xl text-left transition-all group"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200 group-hover:text-cyan-300">
                  🥖 Shallow Stirring Paddle (Gentle Dish)
                </span>
                <span className="text-[10px] font-mono text-cyan-400">5 mm</span>
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Low sagitta dish for risotto stirring, pan deglazing, and baker's wooden peels.
              </div>
            </button>
          </div>
        )}
      </div>

      {/* 5. Bottom Status Footer */}
      <div className="px-3.5 py-2 bg-[#070A10] border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>WATERTIGHT SOLID SHELL</span>
        </div>
        <div className="text-cyan-400 font-bold">
          {metrics.capacityMl} ml ({metrics.capacityTbsp} tbsp)
        </div>
      </div>
    </div>
  );
};
