import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  Download,
  GripHorizontal,
  Lock,
  Palette,
  Unlock,
  X,
} from "lucide-react";
import { CustomStockItem, DesignParameters, GeometryPath } from "../../types/design";
import {
  CNC_MACHINE_PRESETS,
  CNC_TOOL_PROFILES,
  CncCalculationResult,
  CncCalculatorInput,
} from "../../analysis/cncMachiningCalculator";
import { SpoonFabricationMetrics } from "../../analysis/spoonFabricationMetrics";
import { StressSimulationResult } from "../../analysis/stressField3D";
import { WoodStructuralRecord } from "../../materials/woodStructuralDataset";
import {
  drawFrontViewSchematic,
  drawSectionViewSchematic,
  drawSideViewSchematic,
  drawTopViewSchematic,
  exportSpecSheetPdf,
  getSchematicPalette,
  sampleSpoonOrthographicViews,
} from "../../export/pdfSpecSheetExporter";

type SpecTintId = "paper" | "clear" | "slate" | "obsidian";

interface SpecWindowPrefs {
  tint: SpecTintId;
  opacityPct: number;
  showBorder: boolean;
  collapsed: boolean;
  posX: number;
  posY: number;
}

const PREFS_KEY = "spoongym_floating_spec_prefs_v1";

const DEFAULT_PREFS: SpecWindowPrefs = {
  tint: "paper",
  opacityPct: 90,
  showBorder: true,
  collapsed: false,
  posX: -1, // sentinel: auto-anchor top-right inside viewport on first render
  posY: 56,
};

const TINTS: Array<{
  id: SpecTintId;
  label: string;
  rgbLight: string;
  rgbDark: string;
  swatch: string;
}> = [
  { id: "paper", label: "Paper", rgbLight: "252, 250, 246", rgbDark: "12, 20, 32", swatch: "#f5f1ea" },
  { id: "clear", label: "Glass", rgbLight: "255, 255, 255", rgbDark: "10, 16, 26", swatch: "linear-gradient(135deg,#fff,#cbd5e1)" },
  { id: "slate", label: "Slate", rgbLight: "234, 240, 246", rgbDark: "24, 34, 48", swatch: "#64748b" },
  { id: "obsidian", label: "Dark", rgbLight: "226, 226, 230", rgbDark: "12, 12, 16", swatch: "#1e1e24" },
];

function loadPrefs(): SpecWindowPrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const p = JSON.parse(raw) as Partial<SpecWindowPrefs>;
    return {
      tint: TINTS.some((t) => t.id === p.tint) ? p.tint! : DEFAULT_PREFS.tint,
      opacityPct:
        typeof p.opacityPct === "number" ? Math.max(20, Math.min(98, p.opacityPct)) : DEFAULT_PREFS.opacityPct,
      showBorder: typeof p.showBorder === "boolean" ? p.showBorder : true,
      collapsed: Boolean(p.collapsed),
      posX: typeof p.posX === "number" ? p.posX : -1,
      posY: typeof p.posY === "number" ? p.posY : DEFAULT_PREFS.posY,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

interface FloatingSpecSheetHUDProps {
  designName: string;
  params: DesignParameters;
  topGeometry?: GeometryPath;
  sectionT: number;
  stocks: CustomStockItem[];
  activeStock: CustomStockItem | null;
  allLocked: boolean;
  wood: WoodStructuralRecord;
  grainAngleDeg: number;
  cncInput: CncCalculatorInput;
  cncResult: CncCalculationResult | null;
  fabMetrics: SpoonFabricationMetrics;
  stressSim: StressSimulationResult | null;
  isLightStage: boolean;
  isWarmMineral: boolean;
  onChangeSectionT: (t: number) => void;
  onToggleLockAll: () => void;
  onClose: () => void;
}

const VIEW_W = 172;
const VIEW_H = 98;

export const FloatingSpecSheetHUD: React.FC<FloatingSpecSheetHUDProps> = ({
  designName,
  params,
  topGeometry,
  sectionT,
  stocks,
  activeStock,
  allLocked,
  wood,
  grainAngleDeg,
  cncInput,
  cncResult,
  fabMetrics,
  stressSim,
  isLightStage,
  isWarmMineral,
  onChangeSectionT,
  onToggleLockAll,
  onClose,
}) => {
  const [prefs, setPrefs] = useState<SpecWindowPrefs>(() => {
    const loaded = loadPrefs();
    if (loaded.posX < 0 && typeof window !== "undefined") {
      return { ...loaded, posX: Math.max(12, window.innerWidth - 388) };
    }
    return loaded;
  });
  const [tab, setTab] = useState<"material" | "fab" | "stocks">("fab");
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [pdfNotice, setPdfNotice] = useState<string | null>(null);

  const topCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sideCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const frontCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const secCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const dragRef = useRef<{ active: boolean; offsetX: number; offsetY: number }>({
    active: false,
    offsetX: 0,
    offsetY: 0,
  });
  const containerRef = useRef<HTMLElement | null>(null);

  const updatePrefs = (patch: Partial<SpecWindowPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore quota errors
      }
      return next;
    });
  };

  useEffect(() => {
    const onResize = () => {
      setPrefs((prev) => {
        const w = 376;
        const maxX = Math.max(8, window.innerWidth - w - 8);
        const maxY = Math.max(44, window.innerHeight - 64);
        const nx = Math.max(8, Math.min(maxX, prev.posX < 0 ? maxX : prev.posX));
        const ny = Math.max(44, Math.min(maxY, prev.posY));
        if (nx === prev.posX && ny === prev.posY) return prev;
        return { ...prev, posX: nx, posY: ny };
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const w = containerRef.current?.offsetWidth || 376;
      const maxX = Math.max(8, window.innerWidth - Math.min(w, 376) - 8);
      const maxY = Math.max(44, window.innerHeight - 56);
      const nx = Math.max(8, Math.min(maxX, e.clientX - dragRef.current.offsetX));
      const ny = Math.max(44, Math.min(maxY, e.clientY - dragRef.current.offsetY));
      setPrefs((prev) => ({ ...prev, posX: nx, posY: ny }));
    };
    const onUp = () => {
      if (!dragRef.current.active) return;
      dragRef.current.active = false;
      setPrefs((prev) => {
        try {
          localStorage.setItem(PREFS_KEY, JSON.stringify(prev));
        } catch {
          // ignore
        }
        return prev;
      });
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  const startDrag = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest("button, input")) return;
    e.preventDefault();
    dragRef.current = {
      active: true,
      offsetX: e.clientX - Math.max(8, prefs.posX),
      offsetY: e.clientY - prefs.posY,
    };
  };

  const sample = useMemo(
    () => sampleSpoonOrthographicViews(params, topGeometry, sectionT, activeStock),
    [params, topGeometry, sectionT, activeStock]
  );

  const palMode = !isLightStage ? "dark" : isWarmMineral ? "mineral" : "light";
  const pal = useMemo(() => getSchematicPalette(palMode), [palMode]);

  // Live re-render of all 4 schematic orthographic CAD views whenever design/section/theme changes
  useEffect(() => {
    if (prefs.collapsed) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const drawInto = (
      canvas: HTMLCanvasElement | null,
      fn: (ctx: CanvasRenderingContext2D, cw: number, ch: number) => void
    ) => {
      if (!canvas) return;
      const cw = Math.round(VIEW_W * dpr);
      const ch = Math.round(VIEW_H * dpr);
      if (canvas.width !== cw || canvas.height !== ch) {
        canvas.width = cw;
        canvas.height = ch;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.save();
      ctx.scale(dpr, dpr);
      fn(ctx, VIEW_W, VIEW_H);
      ctx.restore();
    };
    drawInto(topCanvasRef.current, (ctx, cw, ch) =>
      drawTopViewSchematic(ctx, cw, ch, sample, grainAngleDeg, pal, 1)
    );
    drawInto(sideCanvasRef.current, (ctx, cw, ch) =>
      drawSideViewSchematic(ctx, cw, ch, sample, pal, 1)
    );
    drawInto(frontCanvasRef.current, (ctx, cw, ch) =>
      drawFrontViewSchematic(ctx, cw, ch, sample, pal, 1)
    );
    drawInto(secCanvasRef.current, (ctx, cw, ch) =>
      drawSectionViewSchematic(ctx, cw, ch, sample, sectionT, pal, 1)
    );
  }, [sample, grainAngleDeg, sectionT, pal, prefs.collapsed]);

  const handleSavePdf = () => {
    const filename = exportSpecSheetPdf({
      designName,
      params,
      topGeometry,
      sectionT,
      stocks,
      activeStock,
      allLocked,
      wood,
      grainAngleDeg,
      cncInput,
      cncResult,
      fabMetrics,
      stressSim,
    });
    setPdfNotice(`Saved ${filename}`);
    window.setTimeout(() => setPdfNotice(null), 3200);
  };

  const activeTint = TINTS.find((t) => t.id === prefs.tint) || TINTS[0];
  const bgRgb = isLightStage ? activeTint.rgbLight : activeTint.rgbDark;
  const alpha = prefs.opacityPct / 100;

  const surfaceStyle: React.CSSProperties = {
    backgroundColor: `rgba(${bgRgb}, ${alpha.toFixed(2)})`,
    borderColor: prefs.showBorder
      ? isLightStage
        ? "rgba(28, 39, 53, 0.14)"
        : "rgba(226, 232, 240, 0.16)"
      : "transparent",
    borderWidth: "1px",
    borderStyle: "solid",
    boxShadow: isLightStage
      ? "0 10px 30px rgba(15, 23, 42, 0.08)"
      : "0 14px 36px rgba(0, 0, 0, 0.42)",
  };

  const textStrong = isLightStage ? "text-slate-900" : "text-slate-100";
  const textMuted = isLightStage ? "text-slate-500" : "text-slate-300/75";
  const tileBg = isLightStage ? "bg-slate-900/[0.03]" : "bg-white/[0.04]";
  const iconBtn = isLightStage
    ? "hover:bg-slate-900/10 text-slate-700 hover:text-slate-950"
    : "hover:bg-white/14 text-slate-200 hover:text-white";
  const tabOn = isLightStage
    ? "bg-slate-900 text-white"
    : "bg-white/95 text-slate-950";
  const tabOff = isLightStage
    ? "text-slate-600 hover:bg-slate-900/[0.06]"
    : "text-slate-300 hover:bg-white/[0.08]";

  const grainRet = stressSim?.grainStrength.retentionPct ?? 100;
  const effMor = stressSim?.grainStrength.effMorMpa ?? wood.morMpa;
  const peakStress = stressSim?.peakVonMisesMpa ?? 0;
  const sf = peakStress > 0.05 ? effMor / peakStress : 99;
  const toolProfile = CNC_TOOL_PROFILES[cncInput.toolType];
  const machine = CNC_MACHINE_PRESETS[cncInput.machineId];
  const stickout = activeStock?.machining?.stickoutMm ?? cncInput.stickoutMm ?? 22;
  const originCode = activeStock?.originCode ?? "G54";

  const Kv: React.FC<{ label: string; value: string; warn?: boolean }> = ({
    label,
    value,
    warn,
  }) => (
    <div className="flex items-center justify-between gap-2 py-0.5 text-[9.5px] tabular-nums">
      <span className={`uppercase tracking-wider truncate ${textMuted}`}>{label}</span>
      <span
        className={`font-bold whitespace-nowrap ${
          warn ? (isLightStage ? "text-rose-700" : "text-rose-300") : textStrong
        }`}
      >
        {value}
      </span>
    </div>
  );

  return (
    <aside
      ref={containerRef}
      id="floating-spec-sheet-hud"
      aria-label="Live CAD Spec Sheet"
      style={{ left: `${Math.max(8, prefs.posX)}px`, top: `${prefs.posY}px` }}
      className={`fixed z-30 ${
        prefs.collapsed ? "w-auto" : "w-[376px]"
      } max-w-[calc(100vw-1rem)] max-h-[calc(100vh-5rem)] flex flex-col font-mono select-none`}
    >
      <div
        style={surfaceStyle}
        className={`flex flex-col max-h-full rounded-2xl px-2.5 py-2 ${textStrong}`}
      >
        {/* Draggable Header Bar (styled after ActionHistoryTreeHUD) */}
        <div
          onPointerDown={startDrag}
          className={`flex items-center justify-between gap-1.5 cursor-grab active:cursor-grabbing ${
            prefs.collapsed ? "" : "pb-1.5"
          }`}
          title="Drag to reposition Spec Sheet"
        >
          <div className="flex items-center gap-1.5 min-w-0">
            <GripHorizontal className="w-3 h-3 shrink-0 opacity-45" />
            <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] truncate">
              Spec Sheet
            </span>
            <span className={`text-[8.5px] font-bold tabular-nums shrink-0 ${textMuted}`}>
              {originCode}
            </span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={handleSavePdf}
              className={`px-1.5 py-0.5 rounded flex items-center gap-1 text-[8.5px] font-bold uppercase transition-colors ${tabOn}`}
              title="Download Top, Side, Front & Section A–A with full specs as a single PDF"
            >
              <Download className="w-2.5 h-2.5" />
              PDF
            </button>
            <button
              onClick={onToggleLockAll}
              className={`p-1 rounded transition-colors ${iconBtn} ${
                allLocked ? (isLightStage ? "bg-slate-900/12" : "bg-white/15") : ""
              }`}
              title={
                allLocked
                  ? "Stocks & clamps locked — click to unlock"
                  : "Lock all stocks & clamps"
              }
            >
              {allLocked ? <Lock className="w-3 h-3" /> : <Unlock className="w-3 h-3" />}
            </button>
            <button
              onClick={() => setShowStyleMenu((v) => !v)}
              className={`p-1 rounded transition-colors ${iconBtn}`}
              title="Adjust window tint & transparency"
            >
              <Palette className="w-3 h-3" />
            </button>
            <button
              onClick={() => updatePrefs({ collapsed: !prefs.collapsed })}
              className={`p-1 rounded transition-colors ${iconBtn}`}
              title={prefs.collapsed ? "Expand Spec Sheet" : "Collapse Spec Sheet"}
            >
              {prefs.collapsed ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronUp className="w-3 h-3" />
              )}
            </button>
            <button
              onClick={onClose}
              className={`p-1 rounded transition-colors ${iconBtn}`}
              title="Hide Spec Sheet"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Optional Tint & Transparency Drawer */}
        {showStyleMenu && !prefs.collapsed && (
          <div className={`mb-2 p-2 rounded-xl space-y-1.5 ${tileBg}`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {TINTS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => updatePrefs({ tint: t.id })}
                    style={{ background: t.swatch }}
                    title={t.label}
                    className={`w-4 h-4 rounded-full border ${
                      prefs.tint === t.id
                        ? "scale-110 border-slate-900"
                        : "border-black/20"
                    }`}
                  />
                ))}
              </div>
              <button
                onClick={() => updatePrefs({ showBorder: !prefs.showBorder })}
                className={`px-1.5 py-0.5 rounded text-[8px] font-bold uppercase ${tabOff}`}
              >
                {prefs.showBorder ? "Frame" : "Frameless"}
              </button>
            </div>
            <label className="flex items-center gap-2 text-[8.5px]">
              <span className={`uppercase ${textMuted}`}>Opacity</span>
              <input
                type="range"
                min={25}
                max={98}
                step={2}
                value={prefs.opacityPct}
                onChange={(e) => updatePrefs({ opacityPct: parseInt(e.target.value, 10) })}
                className={`flex-1 h-1 cursor-pointer ${
                  isLightStage ? "accent-slate-900" : "accent-white"
                }`}
              />
              <span className="tabular-nums font-bold w-7 text-right">{prefs.opacityPct}%</span>
            </label>
          </div>
        )}

        {!prefs.collapsed && (
          <div className="overflow-y-auto space-y-2 pr-0.5">
            {/* Live 2×2 Orthographic Schematic Views (Top, Side, Front, Section A–A) */}
            <div className="grid grid-cols-2 gap-1.5">
              <div className={`rounded-xl overflow-hidden ${tileBg}`}>
                <canvas
                  ref={topCanvasRef}
                  style={{ width: `${VIEW_W}px`, height: `${VIEW_H}px` }}
                  className="w-full h-auto block"
                />
              </div>
              <div className={`rounded-xl overflow-hidden ${tileBg}`}>
                <canvas
                  ref={sideCanvasRef}
                  style={{ width: `${VIEW_W}px`, height: `${VIEW_H}px` }}
                  className="w-full h-auto block"
                />
              </div>
              <div className={`rounded-xl overflow-hidden ${tileBg}`}>
                <canvas
                  ref={frontCanvasRef}
                  style={{ width: `${VIEW_W}px`, height: `${VIEW_H}px` }}
                  className="w-full h-auto block"
                />
              </div>
              <div className={`rounded-xl overflow-hidden ${tileBg}`}>
                <canvas
                  ref={secCanvasRef}
                  style={{ width: `${VIEW_W}px`, height: `${VIEW_H}px` }}
                  className="w-full h-auto block"
                />
              </div>
            </div>

            {/* Live Section A–A Station Scrubber */}
            <label className={`flex items-center gap-2 px-2 py-1 rounded-lg ${tileBg}`}>
              <span className={`text-[8.5px] font-bold uppercase whitespace-nowrap ${textMuted}`}>
                Cut A–A
              </span>
              <input
                type="range"
                min={0.05}
                max={0.95}
                step={0.01}
                value={sectionT}
                onChange={(e) => onChangeSectionT(parseFloat(e.target.value))}
                className={`flex-1 h-1 cursor-pointer ${
                  isLightStage ? "accent-slate-900" : "accent-white"
                }`}
              />
              <span className="text-[9px] font-bold tabular-nums w-12 text-right">
                {sample.sectionX.toFixed(0)}mm
              </span>
            </label>

            {/* Clean Spec Tabs */}
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "fab", label: "Fabrication" },
                  { id: "material", label: "Material" },
                  { id: "stocks", label: `Stocks (${stocks.length})` },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`flex-1 py-1 rounded-lg text-[8.5px] font-bold uppercase tracking-wider transition-colors whitespace-nowrap ${
                    tab === t.id ? tabOn : tabOff
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Spec Values Body */}
            <div className={`rounded-xl px-2.5 py-2 space-y-0.5 ${tileBg}`}>
              {tab === "material" && (
                <>
                  <div className="flex items-center justify-between gap-2 pb-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                        style={{ backgroundColor: wood.swatchHex }}
                      />
                      <span className="text-[10px] font-bold truncate">{wood.name}</span>
                    </div>
                    <span className={`text-[8px] italic truncate ${textMuted}`}>
                      {wood.botanicalName}
                    </span>
                  </div>
                  <Kv label="Density" value={`${wood.densityKgM3} kg/m³`} />
                  <Kv label="Janka" value={`${wood.jankaLbf} lbf`} />
                  <Kv label="Modulus E_L" value={`${wood.moeLongGpa.toFixed(1)} GPa`} />
                  <Kv
                    label="Grain Angle"
                    value={`${grainAngleDeg >= 0 ? "+" : ""}${grainAngleDeg.toFixed(0)}°`}
                  />
                  <Kv
                    label="Eff. MOR"
                    value={`${effMor.toFixed(1)} MPa (${Math.round(grainRet)}%)`}
                    warn={grainRet < 78}
                  />
                  <Kv label="Peak Stress" value={`${peakStress.toFixed(1)} MPa`} />
                  <Kv
                    label="Safety Factor"
                    value={sf >= 50 ? "50+×" : `${sf.toFixed(2)}×`}
                    warn={sf < 1.5}
                  />
                  <Kv label="Finish Grit" value={wood.recommendedFinishGrit} />
                  <Kv
                    label="Tear-out / Burn"
                    value={`${wood.tearOutRisk.toUpperCase()} / ${wood.burnSensitivity.toUpperCase()}`}
                  />
                </>
              )}

              {tab === "fab" && (
                <>
                  <Kv label="Origin / Lock" value={`${originCode} · ${allLocked ? "LOCKED" : "FREE"}`} />
                  <Kv
                    label="Blank L×W×T"
                    value={`${sample.stockL}×${sample.stockW}×${sample.stockT} mm`}
                  />
                  <Kv
                    label="Clamp Style"
                    value={sample.clampStyle.replace("_", " ").toUpperCase()}
                  />
                  <Kv
                    label="Cutter"
                    value={`Ø${cncInput.toolDiameterMm.toFixed(2)} ${toolProfile.shortLabel}`}
                  />
                  <Kv label="Flutes / Stickout" value={`${cncInput.flutes}F · ${stickout} mm`} />
                  <Kv
                    label="Spindle / Feed"
                    value={`${cncInput.rpm.toLocaleString()} RPM · ${cncInput.feedMmMin}`}
                  />
                  <Kv
                    label="Stepover / Scallop"
                    value={`${cncInput.stepoverPct}% · ${
                      cncResult ? `${cncResult.scallopHeightUm.toFixed(1)} µm` : "—"
                    }`}
                  />
                  <Kv
                    label="Est. Cycle"
                    value={cncResult ? `${cncResult.estTotalMinutes.toFixed(1)} min` : "—"}
                  />
                  <Kv
                    label="Deflection / Rig"
                    value={`${
                      cncResult ? `${cncResult.toolDeflectionMm.toFixed(3)} mm` : "—"
                    } · ${machine.shortName}`}
                    warn={cncResult?.deflectionStatus === "high"}
                  />
                  <Kv
                    label="Mass / Volume"
                    value={`${fabMetrics.massGrams.toFixed(0)} g · ${fabMetrics.volumeCm3.toFixed(1)} cm³`}
                  />
                </>
              )}

              {tab === "stocks" && (
                <div className="space-y-1">
                  {stocks.map((st, idx) => {
                    const isLk = Boolean(st.locked || allLocked);
                    return (
                      <div
                        key={st.id}
                        className="flex items-center justify-between gap-2 text-[9px] tabular-nums py-0.5"
                      >
                        <div className="min-w-0 truncate">
                          <span className="font-bold">
                            {st.originCode ?? `G${54 + (idx % 6)}`}
                          </span>{" "}
                          <span className={textMuted}>{st.name}</span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className={textMuted}>
                            {st.lengthMm}×{st.widthMm}×{st.thicknessMm}
                          </span>
                          {isLk && <Lock className="w-2.5 h-2.5 opacity-75" />}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {pdfNotice && (
              <div className={`text-[9px] text-center font-bold ${textMuted}`}>
                {pdfNotice}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
