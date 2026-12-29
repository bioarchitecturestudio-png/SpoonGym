import React, { useMemo, useRef, useState } from "react";
import {
  Crosshair,
  GripHorizontal,
  Layers,
  Shapes,
  Type,
  Upload,
  X,
} from "lucide-react";
import {
  DesignParameters,
  GeometryPath,
  HandleCustomization,
  TextCharFinish,
} from "../../types/design";
import {
  auditCarvingFit,
  DEFAULT_HANDLE_CUSTOMIZATION,
  EngravingRegion,
  EngravingSurface,
  findBestCarvingPlane,
  VECTOR_PRESETS,
  VectorPresetId,
} from "../../geometry/engravingPlaneEngine";

interface EngravingInserterHUDProps {
  params: DesignParameters;
  topGeometry?: GeometryPath;
  isLightStage: boolean;
  isWarmMineral: boolean;
  onUpdate: (patch: Partial<HandleCustomization>) => void;
  onOpenBatchQueue: () => void;
  onClose: () => void;
}

const FONT_OPTIONS = [
  { id: "font_playfair", label: "Playfair Serif", family: "'Playfair Display', Georgia, serif" },
  { id: "font_cormorant", label: "Cormorant", family: "'Cormorant Garamond', Georgia, serif" },
  { id: "font_jakarta", label: "Jakarta Sans", family: "'Plus Jakarta Sans', sans-serif" },
  { id: "font_mono", label: "Drafting Mono", family: "'JetBrains Mono', monospace" },
];

const FINISH_OPTIONS: Array<{ id: TextCharFinish; label: string }> = [
  { id: "charred_black", label: "Charred" },
  { id: "amber_toast", label: "Amber" },
  { id: "deep_carbon", label: "Carbon" },
  { id: "gold_inlay", label: "Gold Inlay" },
  { id: "raw_chisel", label: "Raw Chisel" },
];

export const EngravingInserterHUD: React.FC<EngravingInserterHUDProps> = ({
  params,
  topGeometry,
  isLightStage,
  isWarmMineral,
  onUpdate,
  onOpenBatchQueue,
  onClose,
}) => {
  const c: HandleCustomization = {
    ...DEFAULT_HANDLE_CUSTOMIZATION,
    ...(params.handleCustomization ?? {}),
  };

  const [pos, setPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== "undefined" ? Math.max(268, window.innerWidth - 336) : 920,
    y: 60,
  }));
  const dragRef = useRef<{ active: boolean; ox: number; oy: number }>({
    active: false,
    ox: 0,
    oy: 0,
  });
  const fileRef = useRef<HTMLInputElement | null>(null);

  const region: EngravingRegion = c.targetRegion ?? "handle";
  const surface: EngravingSurface = c.surfaceSide ?? "upper";

  const bestPlane = useMemo(
    () => findBestCarvingPlane(params, topGeometry, region, surface),
    [params, topGeometry, region, surface]
  );

  const fitAudit = useMemo(
    () => auditCarvingFit(c.text, c, bestPlane),
    [c, bestPlane]
  );

  const startDrag = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, input, select")) return;
    e.preventDefault();
    dragRef.current = {
      active: true,
      ox: e.clientX - pos.x,
      oy: e.clientY - pos.y,
    };
    const onMove = (ev: PointerEvent) => {
      if (!dragRef.current.active) return;
      setPos({
        x: Math.max(8, Math.min(window.innerWidth - 260, ev.clientX - dragRef.current.ox)),
        y: Math.max(44, Math.min(window.innerHeight - 80, ev.clientY - dragRef.current.oy)),
      });
    };
    const onUp = () => {
      dragRef.current.active = false;
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
  };

  const handleSvgUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      if (result) {
        onUpdate({
          enabled: true,
          contentType: c.contentType === "text" ? "both" : c.contentType ?? "vector",
          vectorPreset: "custom_svg",
          customSvgDataUrl: result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/96 border border-[#3b312d]/12 text-[#2d2522] shadow-[0_12px_36px_rgba(59,49,45,0.12)]"
      : "bg-white/96 border border-slate-900/10 text-slate-900 shadow-[0_12px_36px_rgba(15,23,42,0.1)]"
    : "bg-[#0d1524]/96 border border-white/14 text-slate-100 shadow-[0_16px_42px_rgba(0,0,0,0.48)]";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-slate-300/75";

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

  const inputCls = isLightStage
    ? "bg-white border border-slate-900/10 text-slate-900 rounded-md px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-slate-900/30"
    : "bg-white/[0.07] border border-white/12 text-white rounded-md px-2 py-1 text-[11px] focus:outline-none focus:ring-1 focus:ring-white/30";

  return (
    <aside
      aria-label="Text and Vector Carving Inserter"
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
      className={`fixed z-40 w-[308px] max-w-[calc(100vw-1rem)] max-h-[calc(100vh-5.5rem)] rounded-2xl flex flex-col overflow-hidden text-[11px] select-none ${panelCls}`}
    >
      {/* Drag Header */}
      <div
        onPointerDown={startDrag}
        className={`flex items-center justify-between gap-2 px-3 py-2 cursor-grab active:cursor-grabbing border-b ${
          isLightStage ? "border-black/[0.07]" : "border-white/10"
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <GripHorizontal className="w-3.5 h-3.5 opacity-45 shrink-0" />
          <Type className="w-3.5 h-3.5 opacity-80 shrink-0" />
          <span className="font-semibold text-[11.5px] tracking-tight truncate">
            Carve &amp; Engrave
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => onUpdate({ enabled: !c.enabled })}
            className={`px-2 py-0.5 rounded-md text-[10px] font-medium transition-colors whitespace-nowrap ${
              c.enabled ? chipOn : chipOff
            }`}
          >
            {c.enabled ? "Visible" : "Enable"}
          </button>
          <button
            onClick={onClose}
            className={`p-1 rounded-md transition-colors ${isLightStage ? "hover:bg-black/[0.06]" : "hover:bg-white/10"}`}
            title="Close Carving Inserter"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="p-3 overflow-y-auto space-y-3">
        {/* Best Plane Zone Solver */}
        <div className={`p-2.5 rounded-xl space-y-2 ${isLightStage ? "bg-black/[0.03]" : "bg-white/[0.045]"}`}>
          <div className="flex items-center justify-between gap-1.5">
            <span className={`text-[10px] font-semibold ${muted}`}>
              Target Plane Zone
            </span>
            <button
              onClick={() => onUpdate({ showPlaneGuide: !c.showPlaneGuide, enabled: true })}
              className={`px-2 py-0.5 rounded text-[9.5px] font-medium transition-colors whitespace-nowrap ${
                c.showPlaneGuide ? chipOn : chipOff
              }`}
            >
              {c.showPlaneGuide ? "Guide On" : "Show Guide"}
            </button>
          </div>

          <div className="flex gap-1">
            {(
              [
                { id: "handle", label: "Handle" },
                { id: "head", label: "Head / Bowl" },
                { id: "auto", label: "Auto Best" },
              ] as Array<{ id: EngravingRegion; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() =>
                  onUpdate({
                    enabled: true,
                    targetRegion: opt.id,
                    autoBestPlane: true,
                    offsetX: 0,
                    offsetY: 0,
                  })
                }
                className={`flex-1 py-1 rounded-md text-[10px] font-medium transition-colors whitespace-nowrap ${
                  region === opt.id ? chipOn : chipOff
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-1.5">
            <div className="flex gap-1 flex-1">
              {(["upper", "lower"] as EngravingSurface[]).map((side) => (
                <button
                  key={side}
                  onClick={() => onUpdate({ enabled: true, surfaceSide: side })}
                  className={`flex-1 py-1 rounded-md text-[10px] font-medium transition-colors ${
                    surface === side ? chipOn : chipOff
                  }`}
                >
                  {side === "upper" ? "Top Face" : "Underside"}
                </button>
              ))}
            </div>
            <button
              onClick={() =>
                onUpdate({
                  enabled: true,
                  autoBestPlane: true,
                  offsetX: 0,
                  offsetY: 0,
                  showPlaneGuide: true,
                })
              }
              className={`px-2 py-1 rounded-md text-[10px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ${chipOn}`}
              title="Re-center carving directly onto the flattest surface plane"
            >
              <Crosshair className="w-3 h-3" />
              Best Plane
            </button>
          </div>

          {/* Live Plane Readout */}
          <div className={`flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] tabular-nums ${muted}`}>
            <span>{bestPlane.region === "handle" ? "Handle" : "Head"}</span>
            <span>·</span>
            <span>
              {bestPlane.flatLengthMm} × {bestPlane.flatWidthMm} mm
            </span>
            <span>·</span>
            <span>{bestPlane.slopeAbsDeg.toFixed(1)}° slope</span>
            <span>·</span>
            <span className="font-medium">{bestPlane.flatnessLabel}</span>
          </div>
        </div>

        {/* Content Mode: Text / Vector / Both */}
        <div className="flex gap-1">
          {(
            [
              { id: "text", label: "Text", icon: Type },
              { id: "vector", label: "Vector", icon: Shapes },
              { id: "both", label: "Both", icon: Layers },
            ] as const
          ).map((m) => {
            const Icon = m.icon;
            const active = (c.contentType ?? "text") === m.id;
            return (
              <button
                key={m.id}
                onClick={() => onUpdate({ enabled: true, contentType: m.id })}
                className={`flex-1 py-1.5 rounded-lg text-[10.5px] font-medium flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                  active ? chipOn : chipOff
                }`}
              >
                <Icon className="w-3 h-3" />
                {m.label}
              </button>
            );
          })}
        </div>

        {/* Text Input & Typography */}
        {(c.contentType ?? "text") !== "vector" && (
          <div className="space-y-2">
            <label className="block space-y-1">
              <div className="flex items-center justify-between text-[10px]">
                <span className={`font-semibold ${muted}`}>Inscription Text</span>
                <span
                  className={`tabular-nums font-medium ${
                    fitAudit.fits
                      ? muted
                      : isLightStage
                        ? "text-amber-700"
                        : "text-amber-300"
                  }`}
                >
                  {fitAudit.reason}
                </span>
              </div>
              <input
                type="text"
                value={c.text}
                placeholder="e.g. Elena · 2026"
                onChange={(e) => onUpdate({ enabled: true, text: e.target.value })}
                className={`${inputCls} w-full`}
              />
            </label>

            <div className="grid grid-cols-2 gap-1.5">
              <label className="space-y-0.5">
                <span className={`text-[9.5px] ${muted}`}>Font</span>
                <select
                  value={c.fontId}
                  onChange={(e) => {
                    const f = FONT_OPTIONS.find((x) => x.id === e.target.value) ?? FONT_OPTIONS[0];
                    onUpdate({ enabled: true, fontId: f.id, fontFamily: f.family });
                  }}
                  className={`${inputCls} w-full`}
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="space-y-0.5">
                <span className={`text-[9.5px] ${muted}`}>Technique</span>
                <select
                  value={c.technique}
                  onChange={(e) =>
                    onUpdate({
                      enabled: true,
                      technique: e.target.value as HandleCustomization["technique"],
                    })
                  }
                  className={`${inputCls} w-full`}
                >
                  <option value="carved">CNC Carved</option>
                  <option value="laser_marked">Laser Burned</option>
                </select>
              </label>
            </div>

            <div className="flex gap-1">
              <button
                onClick={() => onUpdate({ isUppercase: !c.isUppercase })}
                className={`flex-1 py-1 rounded text-[10px] font-medium ${c.isUppercase ? chipOn : chipOff}`}
              >
                AA
              </button>
              <button
                onClick={() => onUpdate({ isBold: !c.isBold })}
                className={`flex-1 py-1 rounded text-[10px] font-bold ${c.isBold ? chipOn : chipOff}`}
              >
                B
              </button>
              <button
                onClick={() => onUpdate({ isItalic: !c.isItalic })}
                className={`flex-1 py-1 rounded text-[10px] italic ${c.isItalic ? chipOn : chipOff}`}
              >
                I
              </button>
              <select
                value={c.charFinish}
                onChange={(e) =>
                  onUpdate({ charFinish: e.target.value as TextCharFinish })
                }
                className={`${inputCls} flex-[2]`}
              >
                {FINISH_OPTIONS.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Vector Emblem Picker */}
        {(c.contentType ?? "text") !== "text" && (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className={`text-[10px] font-semibold ${muted}`}>Vector Emblem</span>
              <button
                onClick={() => fileRef.current?.click()}
                className={`px-2 py-0.5 rounded text-[9.5px] font-medium flex items-center gap-1 ${chipOff}`}
              >
                <Upload className="w-2.5 h-2.5" />
                Upload SVG
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".svg,image/svg+xml"
                className="hidden"
                onChange={handleSvgUpload}
              />
            </div>
            <div className="grid grid-cols-3 gap-1">
              {VECTOR_PRESETS.map((vp) => (
                <button
                  key={vp.id}
                  onClick={() =>
                    onUpdate({
                      enabled: true,
                      vectorPreset: vp.id as VectorPresetId,
                    })
                  }
                  className={`py-1 px-1.5 rounded-md text-[9.5px] font-medium truncate transition-colors ${
                    (c.vectorPreset ?? "none") === vp.id ? chipOn : chipOff
                  }`}
                >
                  {vp.label.split(" ").pop()}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Fine Geometry Sliders */}
        <div className="grid grid-cols-2 gap-x-2.5 gap-y-2 pt-1 border-t border-current/10">
          <label className="space-y-0.5">
            <div className={`flex justify-between text-[9.5px] tabular-nums ${muted}`}>
              <span>Size</span>
              <span>{(c.fontSizeMm || 5.2).toFixed(1)} mm</span>
            </div>
            <input
              type="range"
              min={2.5}
              max={14}
              step={0.2}
              value={c.fontSizeMm || 5.2}
              onChange={(e) => onUpdate({ enabled: true, fontSizeMm: Number(e.target.value) })}
              className="w-full h-1 accent-current cursor-pointer"
            />
          </label>
          <label className="space-y-0.5">
            <div className={`flex justify-between text-[9.5px] tabular-nums ${muted}`}>
              <span>Spacing</span>
              <span>{(c.letterSpacingMm || 0.9).toFixed(1)} mm</span>
            </div>
            <input
              type="range"
              min={-0.3}
              max={4}
              step={0.1}
              value={c.letterSpacingMm || 0.9}
              onChange={(e) => onUpdate({ enabled: true, letterSpacingMm: Number(e.target.value) })}
              className="w-full h-1 accent-current cursor-pointer"
            />
          </label>
          <label className="space-y-0.5">
            <div className={`flex justify-between text-[9.5px] tabular-nums ${muted}`}>
              <span>Offset X</span>
              <span>{(c.offsetX || 0).toFixed(0)} mm</span>
            </div>
            <input
              type="range"
              min={-40}
              max={40}
              step={1}
              value={c.offsetX || 0}
              onChange={(e) =>
                onUpdate({ enabled: true, autoBestPlane: false, offsetX: Number(e.target.value) })
              }
              className="w-full h-1 accent-current cursor-pointer"
            />
          </label>
          <label className="space-y-0.5">
            <div className={`flex justify-between text-[9.5px] tabular-nums ${muted}`}>
              <span>Angle</span>
              <span>{(c.rotationDeg || 0).toFixed(0)}°</span>
            </div>
            <input
              type="range"
              min={-90}
              max={90}
              step={5}
              value={c.rotationDeg || 0}
              onChange={(e) => onUpdate({ enabled: true, rotationDeg: Number(e.target.value) })}
              className="w-full h-1 accent-current cursor-pointer"
            />
          </label>
        </div>

        {/* Multiply via Spreadsheet Batch */}
        <button
          onClick={onOpenBatchQueue}
          className={`w-full py-2 rounded-xl text-[11px] font-semibold transition-colors ${chipOn}`}
        >
          Multiply Across Batch Spreadsheet
        </button>
      </div>
    </aside>
  );
};
