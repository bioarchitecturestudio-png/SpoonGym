import React, { useMemo, useState } from "react";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  RotateCcw,
  FileDown,
  Code2,
  X,
  Box,
  Sparkles,
  Copy,
  Check,
  Repeat,
  Crosshair,
  Wind,
  AlertTriangle,
  Maximize2,
  RefreshCw,
  Layers,
  ChevronLeft,
  ChevronRight,
  Upload,
  Gauge,
} from "lucide-react";
import {
  downloadGcodeFile,
  GcodeClearanceWarningContext,
  GcodeFinishStrategy,
  GcodeMove,
  GcodeOriginMode,
  GcodePassType,
  GcodePassVisibility,
  GcodePostProcessor,
  GcodeProgram,
  GcodeQualityGrade,
  GcodeSequence,
  getPostProcessorExtension,
  injectClearanceWarningsIntoGcode,
} from "../../analysis/gcodeToolpathEngine";
import {
  CuttingSimStats,
  CuttingStockStyle,
} from "../../geometry/cncCuttingSim3D";
import { GcodeColorMode } from "../../geometry/gcodePreview3D";
import { WoodFeedSafetyReport } from "../../analysis/woodFeedSafety";
import { useLanguage } from "../../state/useLanguage";

interface GcodePreviewOverlayHUDProps {
  program: GcodeProgram;
  activeIndex: number;
  isPlaying: boolean;
  speed: 1 | 4 | 12;
  sequence: GcodeSequence;
  postProcessor: GcodePostProcessor;
  finishStrategy: GcodeFinishStrategy;
  originMode: GcodeOriginMode;
  dustCollector: boolean;
  colorMode: GcodeColorMode;
  loopPlayback: boolean;
  visibility: GcodePassVisibility;
  isLightStage: boolean;
  isWarmMineral: boolean;
  projectName: string;
  onTogglePlay: () => void;
  onSeek: (index: number) => void;
  onStep: (delta: number) => void;
  onReset: () => void;
  onCycleSpeed: () => void;
  onToggleSequence: (seq: GcodeSequence) => void;
  onChangePostProcessor: (post: GcodePostProcessor) => void;
  onChangeFinishStrategy: (strategy: GcodeFinishStrategy) => void;
  onToggleOriginMode: () => void;
  onToggleDustCollector: () => void;
  onChangeColorMode: (mode: GcodeColorMode) => void;
  onToggleLoop: () => void;
  onToggleVisibility: (key: keyof GcodePassVisibility) => void;
  onFitStock: () => void;
  onResetCut: () => void;
  // Animated Cutting Simulation Mode
  cuttingSimEnabled: boolean;
  stockStyle: CuttingStockStyle;
  showChips: boolean;
  cuttingStats: CuttingSimStats | null;
  onToggleCuttingSim: () => void;
  onChangeStockStyle: (style: CuttingStockStyle) => void;
  onToggleChips: () => void;
  // Layer-by-Layer Mach3 Trace Mode
  layerTraceEnabled: boolean;
  activeLayerIndex: number;
  isolateLayer: boolean;
  showSlicePlane: boolean;
  onToggleLayerTrace: () => void;
  onSelectLayer: (layerIndex: number) => void;
  onToggleIsolateLayer: () => void;
  onToggleSlicePlane: () => void;
  onTraceActiveLayer: () => void;
  // External Import, DRO & Collision Summary
  showDro: boolean;
  onToggleDro: () => void;
  importedFileName: string | null;
  importError: string | null;
  onImportFile: (file: File) => void;
  onClearImport: () => void;
  collisionCount: number;
  collisionErrorCount: number;
  clampHitCount?: number;
  collisionReport?: GcodeClearanceWarningContext | null;
  visibleStockCount?: number;
  onAutoAvoidClamps?: () => void;
  woodFeedSafety?: WoodFeedSafetyReport;
  onAutoTuneFeeds?: (recommendedRpm: number, recommendedFeedMmMin: number) => void;
  onExportBatch?: () => void;
  onOpenPrecisionLab?: (tab?: "cam" | "scanner" | "clamps") => void;
  onRequestExport?: (proceed: () => void) => void;
  onClose: () => void;
}

const PASS_COLORS: Record<GcodePassType, string> = {
  rough: "#d97706",
  semi: "#0284c7",
  finish: "#3b312d",
  cutout: "#059669",
  hole: "#14b8a6",
  carve: "#a855f7",
};

const QUALITY_COLORS: Record<GcodeQualityGrade, string> = {
  fine: "#10b981",
  optimal: "#0284c7",
  heavy: "#f59e0b",
  risk: "#ef4444",
  rapid: "#94a3b8",
};

export const GcodePreviewOverlayHUD: React.FC<GcodePreviewOverlayHUDProps> = ({
  program,
  activeIndex,
  isPlaying,
  speed,
  sequence,
  postProcessor,
  finishStrategy,
  originMode,
  dustCollector,
  colorMode,
  loopPlayback,
  visibility,
  isLightStage,
  isWarmMineral,
  projectName,
  onTogglePlay,
  onSeek,
  onStep,
  onReset,
  onCycleSpeed,
  onToggleSequence,
  onChangePostProcessor,
  onChangeFinishStrategy,
  onToggleOriginMode,
  onToggleDustCollector,
  onChangeColorMode,
  onToggleLoop,
  onToggleVisibility,
  onFitStock,
  onResetCut,
  cuttingSimEnabled,
  stockStyle,
  showChips,
  cuttingStats,
  onToggleCuttingSim,
  onChangeStockStyle,
  onToggleChips,
  layerTraceEnabled,
  activeLayerIndex,
  isolateLayer,
  showSlicePlane,
  onToggleLayerTrace,
  onSelectLayer,
  onToggleIsolateLayer,
  onToggleSlicePlane,
  onTraceActiveLayer,
  showDro,
  onToggleDro,
  importedFileName,
  importError,
  onImportFile,
  onClearImport,
  collisionCount,
  collisionErrorCount,
  clampHitCount = 0,
  collisionReport,
  visibleStockCount = 1,
  onAutoAvoidClamps,
  woodFeedSafety,
  onAutoTuneFeeds,
  onExportBatch,
  onOpenPrecisionLab,
  onRequestExport,
  onClose,
}) => {
  const { language } = useLanguage();
  const isEs = language === "es";
  const [showCode, setShowCode] = useState(false);
  const [codeFilter, setCodeFilter] = useState<"all" | GcodePassType>("all");
  const fileInputRef = React.useRef<HTMLInputElement | null>(null);
  const [copied, setCopied] = useState(false);

  const totalMoves = Math.max(1, program.moves.length);
  const clampedIdx = Math.max(0, Math.min(totalMoves - 1, Math.round(activeIndex)));
  const activeMove: GcodeMove | undefined = program.moves[clampedIdx];
  const pct = totalMoves > 1 ? (clampedIdx / (totalMoves - 1)) * 100 : 100;

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/94 border border-[#3b312d]/8 text-[#2d2522] shadow-[0_8px_28px_rgba(59,49,45,0.08)]"
      : "bg-white/92 border border-slate-900/8 text-slate-900 shadow-[0_8px_28px_rgba(15,23,42,0.07)]"
    : "bg-[#0d1524]/92 border border-white/12 text-white shadow-[0_14px_38px_rgba(0,0,0,0.44)]";

  const hairline = isLightStage
    ? isWarmMineral
      ? "border-[#3b312d]/6"
      : "border-slate-900/6"
    : "border-white/8";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-slate-300/75";

  const chipOn = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d] text-[#faf7f4] border-transparent"
      : "bg-slate-900 text-white border-transparent"
    : "bg-white/92 text-slate-950 border-transparent";

  const chipOff = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d]/[0.045] border-transparent text-[#5e514b] hover:text-[#2d2522] hover:bg-[#3b312d]/[0.09]"
      : "bg-slate-900/[0.04] border-transparent text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.08]"
    : "bg-white/[0.06] border-transparent text-slate-200 hover:text-white hover:bg-white/[0.12]";

  const subBarBg = isLightStage
    ? isWarmMineral
      ? "bg-[#eee5dc]/35"
      : "bg-slate-900/[0.02]"
    : "bg-white/[0.03]";

  const surroundingLines = useMemo(() => {
    if (!showCode || program.moves.length === 0) return [];
    const pool =
      codeFilter === "all"
        ? program.moves
        : program.moves.filter((m) => m.pass === codeFilter);
    if (pool.length === 0) return [];
    if (codeFilter === "all") {
      const start = Math.max(0, clampedIdx - 4);
      const end = Math.min(pool.length - 1, clampedIdx + 5);
      return pool.slice(start, end + 1);
    }
    // Find nearest move in filtered pass around current cursor
    let nearest = 0;
    for (let i = 0; i < pool.length; i++) {
      if (pool[i].index >= clampedIdx) {
        nearest = i;
        break;
      }
      nearest = i;
    }
    const start = Math.max(0, nearest - 3);
    const end = Math.min(pool.length - 1, nearest + 6);
    return pool.slice(start, end + 1);
  }, [showCode, codeFilter, program.moves, clampedIdx]);

  const handleCopyGcode = async () => {
    try {
      const effClearance = collisionReport ?? program.clearanceAudit ?? null;
      const text = effClearance
        ? injectClearanceWarningsIntoGcode(program.gcodeText, program.postProcessor, effClearance, {
            stockBounds: program.stockBounds,
            originMode: program.originMode,
          })
        : program.gcodeText;
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard API may be blocked in restricted iframe contexts
    }
  };

  const elapsedMin = activeMove ? (activeMove.cumTimeSec / 60).toFixed(1) : "0.0";
  const exportExt = `.${getPostProcessorExtension(postProcessor)}`;

  return (
    <div
      className={`absolute top-[52px] left-1/2 -translate-x-1/2 z-20 w-[min(95vw,820px)] rounded-xl overflow-hidden font-mono transition-colors ${panelCls}`}
    >
      {/* 1. Primary Playback + Live Readout + Sequence/Export Strip */}
      <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onReset}
            className={`p-1 rounded border transition-colors whitespace-nowrap shrink-0 ${chipOff}`}
            title="Reset playback cursor to start"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            onClick={() => onStep(-1)}
            className={`p-1 rounded border transition-colors whitespace-nowrap shrink-0 ${chipOff}`}
            title="Previous G-code move"
          >
            <SkipBack className="w-3 h-3" />
          </button>
          <button
            onClick={onTogglePlay}
            className={`px-2 py-1 rounded border text-[10px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${chipOn}`}
            title={isPlaying ? "Pause simulation" : "Play toolpath simulation"}
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? "Pause" : "Run"}</span>
          </button>
          <button
            onClick={() => onStep(1)}
            className={`p-1 rounded border transition-colors whitespace-nowrap shrink-0 ${chipOff}`}
            title="Next G-code move"
          >
            <SkipForward className="w-3 h-3" />
          </button>
          <button
            onClick={onCycleSpeed}
            className={`px-1.5 py-1 rounded border text-[9.5px] font-bold tabular-nums transition-colors whitespace-nowrap shrink-0 ${chipOff}`}
            title="Playback speed multiplier"
          >
            {speed}×
          </button>
          <button
            onClick={onToggleLoop}
            className={`p-1 rounded border transition-colors whitespace-nowrap shrink-0 ${
              loopPlayback ? chipOn : chipOff
            }`}
            title={loopPlayback ? "Loop playback enabled" : "Enable loop playback"}
          >
            <Repeat className="w-3 h-3" />
          </button>
        </div>

        {/* Live active G-code command */}
        <div className="min-w-0 flex-1 text-center px-1 hidden sm:block">
          <div className="text-[10px] font-bold truncate tabular-nums">
            {activeMove ? activeMove.gcodeText : "Ready"}
          </div>
          <div className={`text-[8.5px] tabular-nums flex items-center justify-center gap-1.5 ${muted}`}>
            <span>
              N{activeMove ? String(activeMove.lineNo).padStart(4, "0") : "0000"}/{program.totalLines}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {elapsedMin}/{program.estMinutes} min
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Z {program.zMinMm}..{program.zMaxMm}mm
            </span>
            {activeMove && activeMove.kind !== "rapid" && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 font-bold">
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: QUALITY_COLORS[activeMove.qualityGrade] }}
                  />
                  {activeMove.scallopUm}µm
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right Actions: Seq A/B, Cut Sim, Code, Copy, Export, Close */}
        <div className="flex items-center gap-1 shrink-0">
          <div className={`flex rounded border overflow-hidden ${hairline}`}>
            {(["A", "B"] as const).map((s) => (
              <button
                key={s}
                onClick={() => onToggleSequence(s)}
                className={`px-1.5 py-0.5 text-[9.5px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  sequence === s ? chipOn : chipOff
                }`}
                title={s === "A" ? "Sequence A: Top Bowl" : "Sequence B: Flipped Back"}
              >
                {s}
              </button>
            ))}
          </div>
          <button
            onClick={onToggleCuttingSim}
            className={`px-2 py-1 rounded border text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              cuttingSimEnabled ? chipOn : chipOff
            }`}
            title="Toggle animated subtractive wood-removal cutting simulation"
          >
            <Box className="w-3 h-3" />
            <span className="hidden md:inline">Cut Sim</span>
          </button>
          <button
            onClick={onToggleDro}
            className={`px-1.5 py-1 rounded border text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              showDro ? chipOn : chipOff
            }`}
            title="Toggle floating Mach3 DRO readout, feed override, and collision checker"
          >
            <Gauge className="w-3 h-3" />
            <span className="hidden lg:inline">DRO</span>
            {collisionCount > 0 && (
              <span
                className={`px-1 rounded text-[7.5px] font-bold tabular-nums ${
                  collisionErrorCount > 0
                    ? "bg-red-500 text-white"
                    : "bg-amber-500 text-slate-950"
                }`}
              >
                {collisionCount}
              </span>
            )}
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".tap,.nc,.ngc,.gcode,.txt"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportFile(f);
              e.target.value = "";
            }}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className={`px-1.5 py-1 rounded border text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              importedFileName ? chipOn : chipOff
            }`}
            title="Import external Mach3 (.tap) or GRBL (.nc/.gcode) toolpath file to trace and verify"
          >
            <Upload className="w-3 h-3" />
            <span className="hidden xl:inline">Import</span>
          </button>
          <button
            onClick={() => setShowCode((v) => !v)}
            className={`px-1.5 py-1 rounded border text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              showCode ? chipOn : chipOff
            }`}
            title="Inspect surrounding G-code lines and quality diagnostics"
          >
            <Code2 className="w-3 h-3" />
          </button>
          <button
            onClick={handleCopyGcode}
            className={`px-1.5 py-1 rounded border text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              copied ? chipOn : chipOff
            }`}
            title="Copy full G-code program to clipboard"
          >
            {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
          </button>
          <button
            onClick={() => {
              const doExport = () => downloadGcodeFile(program, projectName, collisionReport);
              if (onRequestExport) onRequestExport(doExport);
              else doExport();
            }}
            className={`px-2 py-1 rounded border text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${chipOn}`}
            title={`Download ${postProcessor.toUpperCase()} metric ${exportExt} G-code file`}
          >
            <FileDown className="w-3 h-3" />
            <span className="hidden md:inline">{exportExt}</span>
          </button>
          {onOpenPrecisionLab && (
            <button
              onClick={() => onOpenPrecisionLab("cam")}
              className={`px-1.5 py-1 rounded border text-[9px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                isLightStage
                  ? "bg-amber-600/12 border-amber-700/25 text-amber-900 hover:bg-amber-600/22"
                  : "bg-amber-500/18 border-amber-400/45 text-amber-200 hover:bg-amber-500/28"
              }`}
              title="Open Mach3 Multi-Op Tooling, Tolerances, 3D Stock Scanner & Plywood Clamp Generator"
            >
              <Sparkles className="w-3 h-3" />
              <span className="hidden lg:inline">{isEs ? "Lab Mach3" : "Mach3 Lab"}</span>
            </button>
          )}
          {onExportBatch && (
            <button
              onClick={onExportBatch}
              className={`px-1.5 py-1 rounded border text-[9px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${chipOff}`}
              title={`Open Batch G54–G59 G-code export modal (${visibleStockCount} visible stock${visibleStockCount === 1 ? "" : "s"})`}
            >
              <Layers className="w-3 h-3" />
              <span className="hidden lg:inline">{isEs ? `Lote(${visibleStockCount})` : `Batch(${visibleStockCount})`}</span>
            </button>
          )}
          <button
            onClick={onClose}
            className={`p-1 rounded border transition-colors whitespace-nowrap shrink-0 ${chipOff}`}
            title="Close G-code preview overlay"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Imported External G-Code File Banner */}
      {(importedFileName || importError) && (
        <div
          className={`px-2.5 py-1 border-t flex items-center justify-between gap-2 text-[8.5px] ${hairline} ${
            importError
              ? "bg-red-500/15 text-red-500"
              : isLightStage
              ? "bg-sky-50/90 text-sky-900"
              : "bg-sky-950/50 text-sky-200"
          }`}
        >
          <span className="truncate font-bold">
            {importError
              ? `Import failed: ${importError}`
              : `External file loaded: ${importedFileName} (${program.moves.length} moves · ${program.layers.length} slices)`}
          </span>
          <button
            onClick={onClearImport}
            className={`px-1.5 py-0.5 rounded border text-[8px] font-bold uppercase whitespace-nowrap shrink-0 ${chipOff}`}
          >
            {importError ? "Dismiss" : "Use Generated"}
          </button>
        </div>
      )}

      {/* 2. Post-Processor, Finish Strategy & Color Quality Map Bar */}
      <div className={`px-2.5 py-1 border-t flex flex-wrap items-center justify-between gap-2 ${hairline} ${subBarBg}`}>
        <div className="flex flex-wrap items-center gap-2">
          {/* Post-Processor */}
          <div className="flex items-center gap-0.5">
            <span className={`text-[8px] uppercase font-bold mr-1 ${muted}`}>Post</span>
            {(
              [
                { id: "grbl", label: "GRBL" },
                { id: "mach3", label: "Mach3" },
                { id: "masso", label: "MASSO" },
                { id: "linuxcnc", label: "LinuxCNC" },
                { id: "marlin", label: "Marlin" },
              ] as Array<{ id: GcodePostProcessor; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => onChangePostProcessor(opt.id)}
                className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  postProcessor === opt.id ? chipOn : chipOff
                }`}
                title={`Emit ${opt.label} controller G-code syntax`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {/* Finish Strategy */}
          <div className="flex items-center gap-0.5">
            <span className={`text-[8px] uppercase font-bold mr-1 ${muted}`}>Finish</span>
            {(
              [
                { id: "raster", label: "Raster" },
                { id: "cross", label: "Cross" },
                { id: "contour", label: "Contour" },
              ] as Array<{ id: GcodeFinishStrategy; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => onChangeFinishStrategy(opt.id)}
                className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  finishStrategy === opt.id ? chipOn : chipOff
                }`}
                title={`Use ${opt.label} finishing toolpath strategy`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quality Color Mode + Legend */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex items-center gap-0.5">
            <span className={`text-[8px] uppercase font-bold mr-1 ${muted}`}>View</span>
            {(
              [
                { id: "pass", label: "Pass" },
                { id: "quality", label: "Quality" },
                { id: "feed", label: "Feed" },
                { id: "depth", label: "Z-Depth" },
              ] as Array<{ id: GcodeColorMode; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => onChangeColorMode(opt.id)}
                className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold transition-colors whitespace-nowrap shrink-0 ${
                  colorMode === opt.id ? chipOn : chipOff
                }`}
                title={`Color toolpath segments by ${opt.label}`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {colorMode === "quality" && (
            <div className={`hidden lg:flex items-center gap-1.5 text-[8px] tabular-nums ${muted}`}>
              {(
                [
                  { k: "fine", l: "Fine" },
                  { k: "optimal", l: "Opt" },
                  { k: "heavy", l: "Heavy" },
                  { k: "risk", l: "Risk" },
                ] as Array<{ k: GcodeQualityGrade; l: string }>
              ).map((g) => (
                <span key={g.k} className="inline-flex items-center gap-0.5">
                  <span
                    className="w-1.5 h-1.5 rounded-full"
                    style={{ backgroundColor: QUALITY_COLORS[g.k] }}
                  />
                  {g.l}
                </span>
              ))}
            </div>
          )}
          {colorMode === "feed" && (
            <div className={`hidden lg:flex items-center gap-1 text-[8px] tabular-nums ${muted}`}>
              <span>{program.minFeedMmMin}</span>
              <span
                className="w-10 h-1.5 rounded-sm"
                style={{
                  background: "linear-gradient(90deg, #3b82f6, #10b981, #f59e0b, #ef4444)",
                }}
              />
              <span>{program.maxFeedMmMin} mm/m</span>
            </div>
          )}
          {colorMode === "depth" && (
            <div className={`hidden lg:flex items-center gap-1 text-[8px] tabular-nums ${muted}`}>
              <span>{program.zMinMm}</span>
              <span
                className="w-10 h-1.5 rounded-sm"
                style={{
                  background: "linear-gradient(90deg, #ef4444, #f59e0b, #06b6d4)",
                }}
              />
              <span>{program.zMaxMm} mm</span>
            </div>
          )}

          {/* Layer-by-Layer Mach3 Trace Mode Toggle */}
          <button
            onClick={onToggleLayerTrace}
            className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
              layerTraceEnabled ? chipOn : chipOff
            }`}
            title="Toggle Mach3 layer-by-layer toolpath trace across the wood stock"
          >
            <Layers className="w-2.5 h-2.5" />
            <span>Trace</span>
          </button>
        </div>
      </div>

      {/* 2b. Interactive Mach3 Layer-by-Layer Trace Deck */}
      {layerTraceEnabled && program.layers.length > 0 && (() => {
        const totalLayers = program.layers.length;
        const safeIdx = Math.max(0, Math.min(totalLayers - 1, activeLayerIndex));
        const curLayer = program.layers[safeIdx];
        const passDot =
          curLayer.pass === "rough"
            ? "#d97706"
            : curLayer.pass === "semi"
            ? "#0284c7"
            : curLayer.pass === "cutout"
            ? "#059669"
            : isLightStage
            ? "#0d9488"
            : "#10b981";
        const layerProgress =
          clampedIdx < curLayer.startIndex
            ? 0
            : clampedIdx >= curLayer.endIndex
            ? 100
            : Math.round(
                ((clampedIdx - curLayer.startIndex + 1) /
                  Math.max(1, curLayer.moveCount)) *
                  100
              );
        return (
          <div
            className={`px-2.5 py-1.5 border-t space-y-1.5 ${hairline} ${
              isLightStage
                ? isWarmMineral
                  ? "bg-[#e7efe9]/70"
                  : "bg-emerald-50/75"
                : "bg-emerald-950/35"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  onClick={() => onSelectLayer(Math.max(0, safeIdx - 1))}
                  disabled={safeIdx <= 0}
                  className={`p-0.5 rounded border transition-colors disabled:opacity-35 ${chipOff}`}
                  title="Previous Z-layer slice"
                >
                  <ChevronLeft className="w-3 h-3" />
                </button>
                <span
                  className="w-2 h-2 rounded-sm shrink-0"
                  style={{ backgroundColor: passDot }}
                />
                <span className="text-[9.5px] font-bold uppercase tabular-nums whitespace-nowrap">
                  L{safeIdx + 1}/{totalLayers} · {curLayer.label}
                </span>
                <span className={`text-[8.5px] tabular-nums whitespace-nowrap ${muted}`}>
                  Z {curLayer.zMm.toFixed(2)} mm · {curLayer.cutDistMm} mm · {layerProgress}%
                </span>
                <button
                  onClick={() => onSelectLayer(Math.min(totalLayers - 1, safeIdx + 1))}
                  disabled={safeIdx >= totalLayers - 1}
                  className={`p-0.5 rounded border transition-colors disabled:opacity-35 ${chipOff}`}
                  title="Next Z-layer slice"
                >
                  <ChevronRight className="w-3 h-3" />
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={onTraceActiveLayer}
                  className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${chipOn}`}
                  title="Replay trace across the active layer"
                >
                  <Play className="w-2.5 h-2.5" />
                  <span>Trace Layer</span>
                </button>
                <button
                  onClick={onToggleIsolateLayer}
                  className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
                    isolateLayer ? chipOn : chipOff
                  }`}
                  title={
                    isolateLayer
                      ? "Showing only the active layer slice"
                      : "Stacking completed layers beneath the active slice"
                  }
                >
                  {isolateLayer ? "Isolate" : "Stack"}
                </button>
                <button
                  onClick={onToggleSlicePlane}
                  className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
                    showSlicePlane ? chipOn : chipOff
                  }`}
                  title="Toggle translucent Z-slice cutting plane across the wood stock"
                >
                  Z-Plane
                </button>
              </div>
            </div>

            {/* Clickable Layer-by-Layer Strip */}
            <div className="flex items-center gap-1">
              {program.layers.map((lay) => {
                const isAct = lay.index === safeIdx;
                const isDone = lay.index < safeIdx;
                const col =
                  lay.pass === "rough"
                    ? "#d97706"
                    : lay.pass === "semi"
                    ? "#0284c7"
                    : lay.pass === "cutout"
                    ? "#059669"
                    : isLightStage
                    ? "#0d9488"
                    : "#10b981";
                return (
                  <button
                    key={lay.index}
                    type="button"
                    onClick={() => onSelectLayer(lay.index)}
                    className={`flex-1 h-2.5 rounded-sm transition-all cursor-pointer border ${
                      isAct
                        ? isLightStage
                          ? "border-slate-900 scale-y-125"
                          : "border-white scale-y-125"
                        : "border-transparent hover:opacity-100"
                    }`}
                    style={{
                      backgroundColor: col,
                      opacity: isAct ? 1 : isDone ? 0.62 : 0.24,
                    }}
                    title={`L${lay.index + 1}: ${lay.label} (Z ${lay.zMm.toFixed(2)} mm · ${lay.moveCount} moves)`}
                    aria-label={`Select layer ${lay.index + 1}: ${lay.label}`}
                  />
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* 3. Clickable Timeline Scrubber with Pass Distribution Jump Bar */}
      <div className={`px-2.5 pb-1.5 pt-1 border-t ${hairline} space-y-1.5`}>
        <div className="relative flex flex-col gap-0.5">
          <div className="flex h-2 w-full rounded-sm overflow-hidden">
            {program.passSpans.map((sp, idx) => {
              const wPct = ((sp.moveCount || 1) / totalMoves) * 100;
              return (
                <button
                  key={`${sp.pass}-${sp.startIndex}-${idx}`}
                  type="button"
                  onClick={() => onSeek(sp.startIndex)}
                  style={{
                    width: `${wPct}%`,
                    backgroundColor:
                      sp.pass === "finish" && !isLightStage
                        ? "#f8fafc"
                        : sp.pass === "finish" && !isWarmMineral
                        ? "#0f172a"
                        : PASS_COLORS[sp.pass],
                  }}
                  className="h-full opacity-80 hover:opacity-100 transition-opacity border-r border-black/15 last:border-r-0 cursor-pointer"
                  title={`Jump to ${sp.label}: ${sp.cutDistMm} mm (${sp.estMin} min)`}
                  aria-label={`Jump to ${sp.label}`}
                />
              );
            })}
          </div>
          <input
            type="range"
            min={0}
            max={Math.max(0, program.moves.length - 1)}
            step={1}
            value={clampedIdx}
            onChange={(e) => onSeek(parseInt(e.target.value, 10))}
            className={`w-full h-1.5 cursor-pointer ${
              isWarmMineral ? "accent-[#8a5f52]" : isLightStage ? "accent-slate-900" : "accent-white"
            }`}
            aria-label="Scrub G-code toolpath progress"
          />
        </div>

        {/* Pass Filters + Machining Table Tools */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { key: "rough", label: "Rough", dot: PASS_COLORS.rough },
                { key: "semi", label: "Semi", dot: PASS_COLORS.semi },
                {
                  key: "finish",
                  label: isEs ? "Acab" : "Finish",
                  dot: isLightStage ? (isWarmMineral ? "#3b312d" : "#0f172a") : "#f8fafc",
                },
                { key: "cutout", label: isEs ? "Corte" : "Cut", dot: PASS_COLORS.cutout },
                { key: "hole", label: isEs ? "Orif" : "Hole", dot: PASS_COLORS.hole },
                { key: "carve", label: isEs ? "Grab" : "Carve", dot: PASS_COLORS.carve },
                { key: "rapids", label: "G0", dot: "#b97a6c" },
                { key: "spindle", label: isEs ? "Hus" : "Head", dot: "#64748b" },
                { key: "clamps", label: isEs ? "Prens" : "Clamps", dot: "#d4a46a" },
                ...(program.indexPins?.flipInPlace
                  ? [{ key: "flipJig" as keyof GcodePassVisibility, label: isEs ? "Guía A/B" : "Flip Jig", dot: "#22d3ee" }]
                  : []),
                { key: "zDrop", label: "Z-Drop", dot: "#38bdf8" },
              ] as Array<{ key: keyof GcodePassVisibility; label: string; dot: string }>
            ).map((item) => {
              const on = item.key === "flipJig" ? (visibility.flipJig ?? visibility.clamps) : visibility[item.key];
              return (
                <button
                  key={item.key}
                  onClick={() => onToggleVisibility(item.key)}
                  className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                    on ? chipOn : chipOff
                  }`}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{
                      backgroundColor: item.dot,
                      opacity: on ? 1 : 0.45,
                    }}
                  />
                  {item.label}
                </button>
              );
            })}
          </div>

          {/* Table Tools: G54, M8 Dust, Fit Stock, Reset Cut */}
          <div className="flex flex-wrap items-center gap-1">
            <button
              onClick={onToggleOriginMode}
              className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${chipOff}`}
              title={`Toggle G54 work origin (currently ${originMode})`}
            >
              <Crosshair className="w-2.5 h-2.5" />
              <span>G54 {originMode === "corner" ? "Corner" : "Center"}</span>
            </button>
            <button
              onClick={onToggleDustCollector}
              className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                dustCollector ? chipOn : chipOff
              }`}
              title="Emit M8/M9 dust collector relay commands"
            >
              <Wind className="w-2.5 h-2.5" />
              <span>M8</span>
            </button>
            <button
              onClick={onFitStock}
              className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${chipOff}`}
              title="Frame camera to machining stock and clamps"
            >
              <Maximize2 className="w-2.5 h-2.5" />
              <span>Fit</span>
            </button>
            <button
              onClick={onResetCut}
              className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${chipOff}`}
              title="Reset cut simulation and rewind toolpath"
            >
              <RefreshCw className="w-2.5 h-2.5" />
              <span>Re-cut</span>
            </button>
          </div>
        </div>
      </div>

      {/* 4b. Real-Time Wood Chip Load & Feed Rate Safety Strip */}
      {woodFeedSafety && (
        <div
          className={`px-2.5 py-1 border-t flex items-center justify-between gap-2 text-[8.5px] font-mono tabular-nums ${hairline} ${
            woodFeedSafety.status === "optimal"
              ? isLightStage
                ? "bg-emerald-50/75 text-emerald-950"
                : "bg-emerald-950/35 text-emerald-200"
              : woodFeedSafety.status === "overload" || woodFeedSafety.status === "burn_risk"
              ? isLightStage
                ? "bg-red-50/85 text-red-950"
                : "bg-red-950/45 text-red-200"
              : isLightStage
              ? "bg-amber-50/85 text-amber-950"
              : "bg-amber-950/45 text-amber-200"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Gauge className="w-3 h-3 shrink-0" />
            <span className="font-bold uppercase whitespace-nowrap shrink-0">
              {woodFeedSafety.badgeLabel}
            </span>
            <span className="truncate opacity-85">
              CL {woodFeedSafety.chipLoadMm.toFixed(3)} mm/t ({woodFeedSafety.minIdealMm.toFixed(3)}–{woodFeedSafety.maxIdealMm.toFixed(3)}) · {woodFeedSafety.surfaceSpeedMMin} m/min · {woodFeedSafety.woodName} ({woodFeedSafety.hardnessTier})
            </span>
          </div>
          {woodFeedSafety.status !== "optimal" && onAutoTuneFeeds && (
            <button
              onClick={() =>
                onAutoTuneFeeds(
                  woodFeedSafety.recommendedRpm,
                  woodFeedSafety.recommendedFeedMmMin
                )
              }
              className="px-1.5 py-0.5 rounded border border-current/35 bg-current/10 hover:bg-current/20 text-[8px] font-bold uppercase whitespace-nowrap shrink-0"
              title={`Auto-tune to ${woodFeedSafety.recommendedRpm} RPM / ${woodFeedSafety.recommendedFeedMmMin} mm/min for ${woodFeedSafety.woodName}`}
            >
              Auto-Tune {woodFeedSafety.recommendedFeedMmMin}
            </button>
          )}
        </div>
      )}

      {/* 4. Pre-flight Warnings Strip */}
      {(program.warnings.length > 0 || (clampHitCount > 0 && onAutoAvoidClamps)) && (
        <div
          className={`px-2.5 py-1 border-t flex items-center justify-between gap-2 text-[8.5px] ${hairline} ${
            clampHitCount > 0
              ? isLightStage
                ? "bg-red-50/90 text-red-900"
                : "bg-red-950/55 text-red-200"
              : isLightStage
              ? "bg-amber-50/90 text-amber-900"
              : "bg-amber-950/55 text-amber-200"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <AlertTriangle className="w-3 h-3 shrink-0" />
            <div className="truncate font-semibold">
              {clampHitCount > 0
                ? `${clampHitCount} clamp conflict${clampHitCount === 1 ? "" : "s"} detected — raise clearance plane to clear fixtures.`
                : program.warnings.join(" · ")}
            </div>
          </div>
          {clampHitCount > 0 && onAutoAvoidClamps && (
            <button
              onClick={onAutoAvoidClamps}
              className="px-1.5 py-0.5 rounded border border-red-400/60 bg-red-500/20 hover:bg-red-500/35 text-[8px] font-bold uppercase whitespace-nowrap shrink-0"
              title="Automatically lift moves over clamp envelopes to a safe Z clearance plane"
            >
              Auto-Avoid Clamps
            </button>
          )}
        </div>
      )}

      {/* 5. Live Animated Subtractive Wood Removal Telemetry & Stock Controls */}
      {cuttingSimEnabled && cuttingStats && (
        <div
          className={`px-2.5 py-1.5 border-t flex flex-wrap items-center justify-between gap-2 text-[9px] tabular-nums ${hairline} ${subBarBg}`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span
              className="w-2 h-2 rounded-sm shrink-0"
              style={{
                backgroundColor:
                  cuttingStats.activePass === "finish" && !isLightStage
                    ? "#f8fafc"
                    : cuttingStats.activePass === "finish" && !isWarmMineral
                    ? "#0f172a"
                    : PASS_COLORS[cuttingStats.activePass],
              }}
            />
            <span className="font-bold uppercase whitespace-nowrap">
              {cuttingStats.activePassLabel}
            </span>
            <span className={`hidden sm:inline ${muted}`} aria-hidden="true">
              ·
            </span>
            <span className="font-bold whitespace-nowrap">
              -{cuttingStats.removedVolCm3.toFixed(1)} cm³
            </span>
            <span className={muted}>
              ({cuttingStats.removalPct.toFixed(1)}% of{" "}
              {cuttingStats.totalStockVolCm3.toFixed(0)} cm³)
            </span>
            <span className={`hidden md:inline ${muted}`}>
              · Avg {program.avgScallopUm}µm · G0 {program.rapidPct}%
            </span>
            <div
              className={`hidden md:block w-14 h-1.5 rounded-full overflow-hidden ${
                isLightStage ? "bg-black/10" : "bg-white/15"
              }`}
              title={`Remaining stock: ${cuttingStats.remainingVolCm3.toFixed(1)} cm³`}
            >
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${Math.min(100, cuttingStats.removalPct)}%`,
                  backgroundColor: isWarmMineral ? "#8a5f52" : "#0284c7",
                }}
              />
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <span className={`text-[8.5px] font-bold mr-1 ${muted}`}>
              {Math.round(pct)}% · {program.cutDistMm} mm
            </span>
            {(
              [
                { id: "solid", label: "Solid" },
                { id: "xray", label: "X-Ray" },
                { id: "ghost", label: "Ghost" },
              ] as Array<{ id: CuttingStockStyle; label: string }>
            ).map((opt) => (
              <button
                key={opt.id}
                onClick={() => onChangeStockStyle(opt.id)}
                className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
                  stockStyle === opt.id ? chipOn : chipOff
                }`}
                title={`Set wood billet display to ${opt.label}`}
              >
                {opt.label}
              </button>
            ))}
            <button
              onClick={onToggleChips}
              className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 ${
                showChips ? chipOn : chipOff
              }`}
              title="Toggle flying wood chip & sawdust particles during cutting"
            >
              <Sparkles className="w-2.5 h-2.5" />
              <span>Chips</span>
            </button>
          </div>
        </div>
      )}

      {/* 6. Expandable G-Code Block Inspector with Pass Filter & Per-Move Quality Diagnostics */}
      {showCode && (
        <div
          className={`border-t text-[9px] tabular-nums ${hairline} ${
            isLightStage ? "bg-white/60" : "bg-black/35"
          }`}
        >
          <div className={`px-2.5 py-1 border-b flex flex-wrap items-center justify-between gap-2 ${hairline}`}>
            <div className="flex items-center gap-1">
              {(["all", "rough", "semi", "finish", "cutout", "hole", "carve"] as const).map((f) => (
                <button
                  key={f}
                  onClick={() => setCodeFilter(f)}
                  className={`px-1.5 py-0.5 rounded border text-[8px] font-bold uppercase transition-colors whitespace-nowrap shrink-0 ${
                    codeFilter === f ? chipOn : chipOff
                  }`}
                >
                  {f === "cutout" ? "Cut" : f}
                </button>
              ))}
            </div>
            <div className={`text-[8px] uppercase ${muted}`}>
              Block · Pass · Command · Feed · Chip · Scallop
            </div>
          </div>

          <div className="px-2 py-1 max-h-40 overflow-y-auto leading-relaxed">
            {surroundingLines.map((m) => {
              const isCur = m.index === clampedIdx;
              return (
                <button
                  key={m.index}
                  onClick={() => onSeek(m.index)}
                  className={`w-full text-left flex items-center gap-2 px-1.5 py-0.5 rounded transition-colors ${
                    isCur
                      ? isLightStage
                        ? isWarmMineral
                          ? "bg-[#3b312d]/14 font-bold text-[#2d2522]"
                          : "bg-slate-900/10 font-bold text-slate-950"
                        : "bg-white/15 font-bold text-white"
                      : `${muted} hover:opacity-100 opacity-80`
                  }`}
                >
                  <span className="w-10 shrink-0 opacity-65">
                    N{String(m.lineNo).padStart(4, "0")}
                  </span>
                  <span className="uppercase text-[8px] w-11 shrink-0">{m.pass}</span>
                  <span className="truncate flex-1">{m.gcodeText}</span>
                  <span className="w-12 text-right shrink-0 opacity-80">
                    F{Math.round(m.feedMmMin)}
                  </span>
                  <span className="w-12 text-right shrink-0 hidden sm:inline opacity-80">
                    {m.kind === "rapid" ? "—" : `${m.chiploadMm.toFixed(3)}`}
                  </span>
                  <span className="w-14 text-right shrink-0 inline-flex items-center justify-end gap-1">
                    <span
                      className="w-1.5 h-1.5 rounded-full shrink-0"
                      style={{ backgroundColor: QUALITY_COLORS[m.qualityGrade] }}
                    />
                    {m.kind === "rapid" ? "G0" : `${m.scallopUm}µm`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
