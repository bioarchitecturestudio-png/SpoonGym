import React from "react";
import { StudioLampPresetId } from "../../types/design";
import { StageBackdropMode } from "../../geometry/virtualWoodcraftStage";

export interface StudioMoodPreset {
  id: string;
  label: string;
  hint: string;
  backdropMode: StageBackdropMode;
  lampPresetId: Exclude<StudioLampPresetId, "custom">;
  rigMode: "balanced" | "softbox" | "raking" | "dramatic";
  cameraView: "iso" | "top" | "side" | "front";
  swatchBg: string;
  swatchKey: string;
  swatchRim: string;
  swatchWood: string;
}

export const STUDIO_MOOD_PRESETS: StudioMoodPreset[] = [
  {
    id: "dark_shop",
    label: "Dark Shop",
    hint: "Moody night workshop with warm tungsten key & cool rim",
    backdropMode: "void",
    lampPresetId: "hero_left",
    rigMode: "balanced",
    cameraView: "iso",
    swatchBg: "#0a101b",
    swatchKey: "#e7b16a",
    swatchRim: "#38bdf8",
    swatchWood: "#6f4428",
  },
  {
    id: "dramatic_rim",
    label: "Dramatic Rim",
    hint: "Low-key gallery lighting carving spoon edges from shadow",
    backdropMode: "void",
    lampPresetId: "raking_grain",
    rigMode: "dramatic",
    cameraView: "side",
    swatchBg: "#06090f",
    swatchKey: "#d99244",
    swatchRim: "#60a5fa",
    swatchWood: "#4f2f1c",
  },
  {
    id: "raking_grain",
    label: "Raking Grain",
    hint: "Low grazing lamp emphasizing carved relief & bowl curvature",
    backdropMode: "atelier",
    lampPresetId: "raking_grain",
    rigMode: "raking",
    cameraView: "iso",
    swatchBg: "#d8cec3",
    swatchKey: "#e8a556",
    swatchRim: "#5c8ca8",
    swatchWood: "#7a4a2b",
  },
  {
    id: "warm_atelier",
    label: "Warm Atelier",
    hint: "Natural limestone-vellum bench with soft overhead box",
    backdropMode: "atelier",
    lampPresetId: "hero_left",
    rigMode: "softbox",
    cameraView: "iso",
    swatchBg: "#e6ddd2",
    swatchKey: "#fff1dc",
    swatchRim: "#b57b4a",
    swatchWood: "#8b5836",
  },
  {
    id: "top_inspect",
    label: "Top Inspect",
    hint: "Orthographic-style overhead blueprint check with even box light",
    backdropMode: "hyper_white",
    lampPresetId: "overhead_task",
    rigMode: "softbox",
    cameraView: "top",
    swatchBg: "#e6edf4",
    swatchKey: "#ffffff",
    swatchRim: "#2563eb",
    swatchWood: "#73482c",
  },
  {
    id: "bowl_check",
    label: "Bowl Check",
    hint: "Swung front-right 5000K task light for concavity inspection",
    backdropMode: "void",
    lampPresetId: "front_inspect",
    rigMode: "raking",
    cameraView: "front",
    swatchBg: "#0c1524",
    swatchKey: "#eef6ff",
    swatchRim: "#22d3ee",
    swatchWood: "#6c4228",
  },
];

interface MoodPresetsStripProps {
  activeMoodId: string | null;
  isLightStage: boolean;
  isWarmMineral: boolean;
  compact?: boolean;
  onSelectMood: (preset: StudioMoodPreset) => void;
}

export const MoodPresetsStrip: React.FC<MoodPresetsStripProps> = ({
  activeMoodId,
  isLightStage,
  isWarmMineral,
  compact = false,
  onSelectMood,
}) => {
  const cardIdle = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d]/[0.045] hover:bg-[#3b312d]/[0.09] text-[#3b312d] border-transparent"
      : "bg-slate-900/[0.04] hover:bg-slate-900/[0.09] text-slate-800 border-transparent"
    : "bg-white/[0.05] hover:bg-white/[0.11] text-slate-200 border-transparent";

  const cardActive = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d] text-[#faf7f4] border-[#3b312d]"
      : "bg-slate-900 text-white border-slate-900"
    : "bg-amber-400/20 text-amber-100 border-amber-400/70";

  return (
    <div
      className={`grid gap-1.5 ${
        compact ? "grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-6"
      }`}
    >
      {STUDIO_MOOD_PRESETS.map((p) => {
        const isActive = activeMoodId === p.id;
        return (
          <button
            key={p.id}
            onClick={() => onSelectMood(p)}
            title={p.hint}
            className={`group rounded-lg p-1.5 border text-left transition-colors font-mono ${
              isActive ? cardActive : cardIdle
            }`}
          >
            {/* Procedural miniature lighting swatch preview (zero external assets) */}
            <div
              className="relative h-9 w-full rounded overflow-hidden mb-1"
              style={{
                background: `radial-gradient(circle at 26% 24%, ${p.swatchKey}66 0%, transparent 56%), radial-gradient(circle at 86% 70%, ${p.swatchRim}55 0%, transparent 52%), ${p.swatchBg}`,
              }}
            >
              {/* Miniature spoon silhouette reflecting mood key/rim */}
              <div
                className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 flex items-center"
                aria-hidden="true"
              >
                <div
                  className="w-4 h-2.5 rounded-full"
                  style={{
                    background: `linear-gradient(125deg, ${p.swatchKey}, ${p.swatchWood})`,
                  }}
                />
                <div
                  className="w-6 h-1 -ml-0.5 rounded-r-full"
                  style={{
                    background: `linear-gradient(90deg, ${p.swatchWood}, ${p.swatchRim}88)`,
                  }}
                />
              </div>
            </div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[9px] font-bold uppercase tracking-wide truncate">
                {p.label}
              </span>
              <span className="text-[7px] uppercase opacity-65 shrink-0">
                {p.cameraView}
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
};
