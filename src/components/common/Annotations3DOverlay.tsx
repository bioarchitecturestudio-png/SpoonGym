import React, { useState } from "react";
import { Plus, Trash2, X } from "lucide-react";
import {
  AnnotationCategory,
  SpoonAnnotation3D,
  SpoonFabricationMetrics,
} from "../../analysis/spoonFabricationMetrics";

export interface ProjectedAnnotation {
  annotation: SpoonAnnotation3D;
  ax: number;
  ay: number;
  lx: number;
  ly: number;
  visible: boolean;
}

interface Annotations3DOverlayProps {
  projected: ProjectedAnnotation[];
  metrics: SpoonFabricationMetrics;
  isLightStage: boolean;
  isWarmMineral: boolean;
  bottomOffsetClass?: string;
  categoryFilter: Record<AnnotationCategory, boolean>;
  onToggleCategory: (cat: AnnotationCategory) => void;
  onAddCustom: (title: string, note: string) => void;
  onDeleteCustom: (id: string) => void;
  onClose: () => void;
}

const CAT_ACCENT: Record<AnnotationCategory, { light: string; warm: string; dark: string; tag: string }> = {
  geometry: { light: "#0f172a", warm: "#3b312d", dark: "#f8fafc", tag: "GEO" },
  material: { light: "#0369a1", warm: "#9b5b47", dark: "#7dd3fc", tag: "MAT" },
  fabrication: { light: "#047857", warm: "#4f7a65", dark: "#6ee7b7", tag: "FAB" },
  custom: { light: "#b45309", warm: "#a16207", dark: "#fcd34d", tag: "PIN" },
};

export const Annotations3DOverlay: React.FC<Annotations3DOverlayProps> = ({
  projected,
  metrics,
  isLightStage,
  isWarmMineral,
  bottomOffsetClass = "bottom-[58px]",
  categoryFilter,
  onToggleCategory,
  onAddCustom,
  onDeleteCustom,
  onClose,
}) => {
  const [adding, setAdding] = useState(false);
  const [newTitle, setNewTitle] = useState("Quality Check");
  const [newNote, setNewNote] = useState("Sand 180 -> 320 grit");

  const getAccent = (cat: AnnotationCategory) =>
    isLightStage ? (isWarmMineral ? CAT_ACCENT[cat].warm : CAT_ACCENT[cat].light) : CAT_ACCENT[cat].dark;

  const visibleItems = projected.filter(
    (p) => p.visible && p.annotation.enabled && categoryFilter[p.annotation.category]
  );

  const calloutBg = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/88 border-[#3b312d]/16 text-[#2d2522]"
      : "bg-white/86 border-slate-900/15 text-slate-900"
    : "bg-[#0c1421]/82 border-white/22 text-white";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-slate-300/80";

  const chipOn = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d] text-[#faf7f4] border-[#3b312d]"
      : "bg-slate-900 text-white border-slate-900"
    : "bg-white/95 text-slate-950 border-white";

  const chipOff = isLightStage
    ? isWarmMineral
      ? "bg-white/60 border-[#3b312d]/14 text-[#5e514b]"
      : "bg-white/70 border-slate-900/12 text-slate-600"
    : "bg-white/[0.06] border-white/15 text-slate-200";

  return (
    <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden font-mono select-none">
      {/* Crisp Architectural SVG Leader Lines & Anchor Dots */}
      <svg className="w-full h-full absolute inset-0">
        {visibleItems.map((item) => {
          const stroke = getAccent(item.annotation.category);
          const midX = item.ax + (item.lx - item.ax) * 0.45;
          return (
            <g key={item.annotation.id} opacity={0.82}>
              <polyline
                points={`${item.ax},${item.ay} ${midX},${item.ly} ${item.lx},${item.ly}`}
                fill="none"
                stroke={stroke}
                strokeWidth="1"
              />
              <circle
                cx={item.ax}
                cy={item.ay}
                r="3.2"
                fill={isLightStage ? "#faf8f6" : "#0b1120"}
                stroke={stroke}
                strokeWidth="1.4"
              />
              <circle cx={item.ax} cy={item.ay} r="1.2" fill={stroke} />
            </g>
          );
        })}
      </svg>

      {/* Projected Floating 3D Callout Tags */}
      {visibleItems.map((item) => {
        const ann = item.annotation;
        const accent = getAccent(ann.category);
        const alignRight = item.lx < item.ax;
        return (
          <div
            key={ann.id}
            style={{
              left: `${item.lx}px`,
              top: `${item.ly}px`,
              transform: alignRight ? "translate(-100%, -50%)" : "translate(0%, -50%)",
            }}
            className={`absolute pointer-events-auto rounded-lg border px-2 py-1 shadow-sm max-w-[164px] transition-opacity ${calloutBg}`}
          >
            <div className="flex items-center justify-between gap-2">
              <span
                className="text-[7.5px] font-bold uppercase tracking-[0.12em]"
                style={{ color: accent }}
              >
                {CAT_ACCENT[ann.category].tag} · {ann.title}
              </span>
              {ann.category === "custom" && (
                <button
                  onClick={() => onDeleteCustom(ann.id)}
                  className="opacity-55 hover:opacity-100 text-rose-500"
                  title="Remove custom pin"
                >
                  <Trash2 className="w-2.5 h-2.5" />
                </button>
              )}
            </div>
            <div className="text-[10.5px] font-bold tabular-nums leading-tight">
              {ann.primaryValue}
            </div>
            <div className={`text-[8px] leading-snug font-sans ${muted}`}>{ann.detail}</div>
          </div>
        );
      })}

      {/* Compact Material & Fabrication Summary Strip (auto-positioned away from bottom dock) */}
      <div
        className={`pointer-events-auto fixed left-1/2 -translate-x-1/2 ${bottomOffsetClass} z-20 rounded-xl border px-2.5 py-1.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[9px] shadow-sm transition-all duration-200 ${calloutBg}`}
      >
        <div className="flex items-center gap-2 tabular-nums">
          <span>
            <strong className="uppercase opacity-65 mr-1">Vol</strong>
            <strong>{metrics.volumeCm3} cm³</strong>
          </span>
          <span aria-hidden="true" className="opacity-30">|</span>
          <span>
            <strong className="uppercase opacity-65 mr-1">Mass</strong>
            <strong>{metrics.massGrams} g</strong>
          </span>
          <span aria-hidden="true" className="opacity-30">|</span>
          <span>
            <strong className="uppercase opacity-65 mr-1">Area</strong>
            <strong>{metrics.surfaceAreaCm2} cm²</strong>
          </span>
          <span aria-hidden="true" className="opacity-30 hidden sm:inline">|</span>
          <span className="hidden sm:inline">
            <strong className="uppercase opacity-65 mr-1">Waste</strong>
            <strong>{metrics.wastePct}%</strong>
          </span>
        </div>

        <div className="flex items-center gap-1">
          {(["geometry", "material", "fabrication", "custom"] as AnnotationCategory[]).map((cat) => (
            <button
              key={cat}
              onClick={() => onToggleCategory(cat)}
              className={`px-1.5 py-0.5 rounded border text-[8px] font-bold uppercase ${
                categoryFilter[cat] ? chipOn : chipOff
              }`}
            >
              {CAT_ACCENT[cat].tag}
            </button>
          ))}
          <button
            onClick={() => setAdding((v) => !v)}
            className={`px-1.5 py-0.5 rounded border text-[8px] font-bold uppercase flex items-center gap-0.5 ${
              adding ? chipOn : chipOff
            }`}
            title="Add custom 3D annotation pin"
          >
            <Plus className="w-2.5 h-2.5" /> Pin
          </button>
          <button
            onClick={onClose}
            className={`p-0.5 rounded border ${chipOff}`}
            title="Hide 3D annotations"
          >
            <X className="w-2.5 h-2.5" />
          </button>
        </div>

        {adding && (
          <div className="w-full pt-1.5 mt-0.5 border-t border-current/10 flex flex-wrap items-center gap-1.5">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Label"
              className={`px-1.5 py-0.5 rounded border text-[9px] w-28 bg-transparent ${muted}`}
            />
            <input
              type="text"
              value={newNote}
              onChange={(e) => setNewNote(e.target.value)}
              placeholder="Fabrication / sanding note"
              className={`px-1.5 py-0.5 rounded border text-[9px] flex-1 min-w-[140px] bg-transparent ${muted}`}
            />
            <button
              onClick={() => {
                if (!newTitle.trim()) return;
                onAddCustom(newTitle.trim(), newNote.trim());
                setAdding(false);
                setNewTitle("Note");
                setNewNote("");
              }}
              className={`px-2 py-0.5 rounded border text-[8.5px] font-bold uppercase ${chipOn}`}
            >
              Place
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
