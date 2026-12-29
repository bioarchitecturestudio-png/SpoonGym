import React from "react";
import { RotateCcw, X } from "lucide-react";
import {
  DEFAULT_VIEWPORT_QUALITY,
  FOCAL_LENGTH_PRESETS,
  focalLengthMmToFovDeg,
  VIEW_TRANSFORM_LABELS,
  VIEWPORT_QUALITY_PRESETS,
  ViewportAnisotropy,
  ViewportPixelScaleMode,
  ViewportQualityConfig,
  ViewportQualityPresetId,
  ViewportShadowRes,
} from "../../viewport/viewportQuality";

interface ViewportQualityPopoverProps {
  config: ViewportQualityConfig;
  bufferWidth: number;
  bufferHeight: number;
  effectiveDpr: number;
  isSoftwareGl: boolean;
  isLightStage: boolean;
  isWarmMineral: boolean;
  onChange: (patch: Partial<ViewportQualityConfig>) => void;
  onApplyPreset: (preset: Exclude<ViewportQualityPresetId, "custom">) => void;
  onClose: () => void;
}

const SCALE_OPTIONS: Array<{ id: ViewportPixelScaleMode; label: string }> = [
  { id: "auto", label: "Auto" },
  { id: "0.5", label: "0.5×" },
  { id: "0.75", label: "0.75×" },
  { id: "1.0", label: "1×" },
  { id: "1.5", label: "1.5×" },
  { id: "2.0", label: "2×" },
  { id: "2.5", label: "2.5×" },
];

const SHADOW_OPTIONS: Array<{ id: ViewportShadowRes; label: string }> = [
  { id: 0, label: "Off" },
  { id: 1024, label: "1K" },
  { id: 2048, label: "2K" },
  { id: 4096, label: "4K" },
];

const ANISO_OPTIONS: ViewportAnisotropy[] = [1, 4, 8, 16];

export const ViewportQualityPopover: React.FC<ViewportQualityPopoverProps> = ({
  config,
  bufferWidth,
  bufferHeight,
  effectiveDpr,
  isSoftwareGl,
  isLightStage,
  isWarmMineral,
  onChange,
  onApplyPreset,
  onClose,
}) => {
  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2] border border-[#3b312d]/12 text-[#2d2522] shadow-[0_14px_38px_rgba(59,49,45,0.14)]"
      : "bg-white border border-slate-900/10 text-slate-900 shadow-[0_14px_38px_rgba(15,23,42,0.12)]"
    : "bg-[#0d1524] border border-white/14 text-slate-100 shadow-[0_18px_46px_rgba(0,0,0,0.52)]";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-slate-300/75";

  const hairline = isLightStage
    ? isWarmMineral
      ? "border-[#3b312d]/8"
      : "border-slate-900/8"
    : "border-white/10";

  const chipOn = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d] text-[#faf7f4]"
      : "bg-slate-900 text-white"
    : "bg-white text-slate-950";

  const chipOff = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d]/[0.05] text-[#5a4d47] hover:bg-[#3b312d]/[0.1]"
      : "bg-slate-900/[0.045] text-slate-600 hover:bg-slate-900/[0.09]"
    : "bg-white/[0.07] text-slate-300 hover:bg-white/[0.13]";

  const rangeAccent = isWarmMineral
    ? "accent-[#3b312d]"
    : isLightStage
      ? "accent-slate-900"
      : "accent-white";

  const fovDeg = focalLengthMmToFovDeg(config.focalLengthMm);

  return (
    <div
      className={`fixed bottom-16 right-4 z-40 w-[308px] max-w-[calc(100vw-2rem)] rounded-2xl p-3.5 font-mono text-[10px] space-y-3 select-none ${panelCls}`}
      role="dialog"
      aria-label="Viewport Resolution and Color Management"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header */}
      <div className={`flex items-center justify-between gap-2 pb-2 border-b ${hairline}`}>
        <div>
          <div className="text-[10.5px] font-bold uppercase tracking-[0.12em]">
            Viewport &amp; Color
          </div>
          <div className={`text-[9px] tabular-nums ${muted}`}>
            {bufferWidth}×{bufferHeight} px · {effectiveDpr.toFixed(2)}× DPR · {fovDeg.toFixed(1)}°
          </div>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          <button
            onClick={() => onChange(DEFAULT_VIEWPORT_QUALITY)}
            className={`p-1 rounded transition-colors ${chipOff}`}
            title="Reset to Blender Studio defaults (AgX · 50mm · 2K)"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            onClick={onClose}
            className={`p-1 rounded transition-colors ${chipOff}`}
            title="Close viewport settings"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="space-y-1">
        <div className={`text-[8.5px] uppercase font-bold ${muted}`}>Quality Preset</div>
        <div className="grid grid-cols-4 gap-1">
          {(["draft", "balanced", "studio", "ultra"] as const).map((id) => (
            <button
              key={id}
              onClick={() => onApplyPreset(id)}
              title={VIEWPORT_QUALITY_PRESETS[id].subtitle}
              className={`py-1 rounded-md text-[9.5px] font-bold transition-colors whitespace-nowrap ${
                config.preset === id ? chipOn : chipOff
              }`}
            >
              {VIEWPORT_QUALITY_PRESETS[id].label}
            </button>
          ))}
        </div>
      </div>

      {/* Resolution / Pixel Size */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[8.5px] uppercase font-bold ${muted}`}>
            Pixel Scale (DPR)
          </span>
          <label className="flex items-center gap-1.5 cursor-pointer text-[9px]">
            <input
              type="checkbox"
              checked={config.dynamicOrbitScale}
              onChange={(e) => onChange({ dynamicOrbitScale: e.target.checked, preset: "custom" })}
              className={rangeAccent}
            />
            <span className={muted}>Smooth Orbit</span>
          </label>
        </div>
        <div className="grid grid-cols-7 gap-0.5">
          {SCALE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              onClick={() => onChange({ pixelScale: opt.id, preset: "custom" })}
              className={`py-1 rounded text-[8.5px] font-bold tabular-nums transition-colors ${
                config.pixelScale === opt.id ? chipOn : chipOff
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
        {isSoftwareGl && (
          <div className="text-[8.5px] text-amber-700">
            Software WebGL detected — pixel ratio safely locked to 1.0×.
          </div>
        )}
      </div>

      {/* Color Management (Blender 4.x View Transform) */}
      <div className="space-y-1.5">
        <div className={`text-[8.5px] uppercase font-bold ${muted}`}>
          View Transform
        </div>
        <div className="grid grid-cols-4 gap-1">
          {VIEW_TRANSFORM_LABELS.map((vt) => (
            <button
              key={vt.id}
              onClick={() => onChange({ viewTransform: vt.id, preset: "custom" })}
              title={vt.hint}
              className={`py-1 rounded-md text-[9.5px] font-bold transition-colors ${
                config.viewTransform === vt.id ? chipOn : chipOff
              }`}
            >
              {vt.label}
            </button>
          ))}
        </div>
        <label className="block space-y-0.5 pt-0.5">
          <div className={`flex justify-between text-[8.5px] ${muted}`}>
            <span className="uppercase font-bold">Exposure</span>
            <span className="tabular-nums font-bold">
              {config.exposureEv >= 0 ? "+" : ""}
              {config.exposureEv.toFixed(2)} EV
            </span>
          </div>
          <input
            type="range"
            min={-1.5}
            max={1.5}
            step={0.05}
            value={config.exposureEv}
            onChange={(e) =>
              onChange({ exposureEv: parseFloat(e.target.value), preset: "custom" })
            }
            className={`w-full h-1 cursor-pointer ${rangeAccent}`}
          />
        </label>
      </div>

      {/* Shadows & Anisotropic Filtering */}
      <div className="grid grid-cols-2 gap-2.5">
        <div className="space-y-1">
          <div className={`text-[8.5px] uppercase font-bold ${muted}`}>Shadow Map</div>
          <div className="grid grid-cols-4 gap-0.5">
            {SHADOW_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                onClick={() => onChange({ shadowMapRes: opt.id, preset: "custom" })}
                className={`py-1 rounded text-[8.5px] font-bold tabular-nums ${
                  config.shadowMapRes === opt.id ? chipOn : chipOff
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
        <div className="space-y-1">
          <div className={`text-[8.5px] uppercase font-bold ${muted}`}>Anisotropy</div>
          <div className="grid grid-cols-4 gap-0.5">
            {ANISO_OPTIONS.map((val) => (
              <button
                key={val}
                onClick={() => onChange({ anisotropy: val, preset: "custom" })}
                className={`py-1 rounded text-[8.5px] font-bold tabular-nums ${
                  config.anisotropy === val ? chipOn : chipOff
                }`}
              >
                {val}×
              </button>
            ))}
          </div>
        </div>
      </div>

      <label className="block space-y-0.5">
        <div className={`flex justify-between text-[8.5px] ${muted}`}>
          <span className="uppercase font-bold">Shadow Softness</span>
          <span className="tabular-nums font-bold">{config.shadowRadius.toFixed(1)} px</span>
        </div>
        <input
          type="range"
          min={0.5}
          max={5.0}
          step={0.25}
          disabled={config.shadowMapRes === 0}
          value={config.shadowRadius}
          onChange={(e) =>
            onChange({ shadowRadius: parseFloat(e.target.value), preset: "custom" })
          }
          className={`w-full h-1 cursor-pointer disabled:opacity-40 ${rangeAccent}`}
        />
      </label>

      {/* Camera Focal Length (Blender 36×24mm full-frame sensor) */}
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[8.5px]">
          <span className={`uppercase font-bold ${muted}`}>Lens (36mm Sensor)</span>
          <span className={`tabular-nums font-bold ${muted}`}>{config.focalLengthMm} mm</span>
        </div>
        <div className="grid grid-cols-4 gap-1">
          {FOCAL_LENGTH_PRESETS.map((mm) => (
            <button
              key={mm}
              onClick={() => onChange({ focalLengthMm: mm })}
              className={`py-1 rounded-md text-[9.5px] font-bold tabular-nums ${
                Math.abs(config.focalLengthMm - mm) < 1 ? chipOn : chipOff
              }`}
            >
              {mm}mm
            </button>
          ))}
        </div>
      </div>

      {/* Perspective Grid Overlay (Blender Floor & Axes) */}
      <div className={`pt-2 border-t space-y-2 ${hairline}`}>
        <div className="flex items-center justify-between gap-2">
          <span className={`text-[8.5px] uppercase font-bold ${muted}`}>
            Perspective Grid
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onChange({ gridAxisColors: !config.gridAxisColors })}
              className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold transition-colors ${
                config.gridAxisColors ? chipOn : chipOff
              }`}
              title="Color-code X (red), Z (blue), and vertical Y (green) axes"
            >
              RGB Axes
            </button>
            <button
              onClick={() => onChange({ showPerspectiveGrid: !config.showPerspectiveGrid })}
              className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold transition-colors ${
                config.showPerspectiveGrid ? chipOn : chipOff
              }`}
            >
              {config.showPerspectiveGrid ? "On" : "Off"}
            </button>
          </div>
        </div>

        {config.showPerspectiveGrid && (
          <div className="space-y-1.5">
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <div className={`text-[8px] uppercase font-bold ${muted}`}>Subdiv</div>
                <div className="grid grid-cols-5 gap-0.5">
                  {[2, 4, 5, 8, 10].map((sub) => (
                    <button
                      key={sub}
                      onClick={() => onChange({ gridSubdivisions: sub })}
                      className={`py-0.5 rounded text-[8px] font-bold tabular-nums ${
                        config.gridSubdivisions === sub ? chipOn : chipOff
                      }`}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                <div className={`text-[8px] uppercase font-bold ${muted}`}>Cell (mm)</div>
                <div className="grid grid-cols-4 gap-0.5">
                  {[20, 25, 50, 100].map((mm) => (
                    <button
                      key={mm}
                      onClick={() => onChange({ gridMajorSpacingMm: mm })}
                      className={`py-0.5 rounded text-[8px] font-bold tabular-nums ${
                        config.gridMajorSpacingMm === mm ? chipOn : chipOff
                      }`}
                    >
                      {mm}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <label className="block space-y-0.5">
              <div className={`flex justify-between text-[8.5px] ${muted}`}>
                <span className="uppercase font-bold">Grid Opacity</span>
                <span className="tabular-nums font-bold">
                  {Math.round(config.gridOpacity * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0.15}
                max={1.0}
                step={0.05}
                value={config.gridOpacity}
                onChange={(e) => onChange({ gridOpacity: parseFloat(e.target.value) })}
                className={`w-full h-1 cursor-pointer ${rangeAccent}`}
              />
            </label>
          </div>
        )}
      </div>
    </div>
  );
};
