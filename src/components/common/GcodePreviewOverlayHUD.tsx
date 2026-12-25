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
} from "lucide-react";
import {
  downloadGcodeFile,
  GcodeMove,
  GcodePassType,
  GcodePassVisibility,
  GcodeProgram,
  GcodeSequence,
} from "../../analysis/gcodeToolpathEngine";
import {
  CuttingSimStats,
  CuttingStockStyle,
} from "../../geometry/cncCuttingSim3D";

interface GcodePreviewOverlayHUDProps {
  program: GcodeProgram;
  activeIndex: number;
  isPlaying: boolean;
  speed: 1 | 4 | 12;
  sequence: GcodeSequence;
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
  onToggleVisibility: (key: keyof GcodePassVisibility) => void;
  // Animated Cutting Simulation Mode
  cuttingSimEnabled: boolean;
  stockStyle: CuttingStockStyle;
  showChips: boolean;
  cuttingStats: CuttingSimStats | null;
  onToggleCuttingSim: () => void;
  onChangeStockStyle: (style: CuttingStockStyle) => void;
  onToggleChips: () => void;
  onClose: () => void;
}

const PASS_COLORS: Record<GcodePassType, string> = {
  rough: "#d97706",
  semi: "#0284c7",
  finish: "#3b312d",
  cutout: "#059669",
};

export const GcodePreviewOverlayHUD: React.FC<GcodePreviewOverlayHUDProps> = ({
  program,
  activeIndex,
  isPlaying,
  speed,
  sequence,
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
  onToggleVisibility,
  cuttingSimEnabled,
  stockStyle,
  showChips,
  cuttingStats,
  onToggleCuttingSim,
  onChangeStockStyle,
  onToggleChips,
  onClose,
}) => {
  const [showCode, setShowCode] = useState(false);

  const totalMoves = Math.max(1, program.moves.length);
  const clampedIdx = Math.max(0, Math.min(totalMoves - 1, Math.round(activeIndex)));
  const activeMove: GcodeMove | undefined = program.moves[clampedIdx];
  const pct = totalMoves > 1 ? (clampedIdx / (totalMoves - 1)) * 100 : 100;

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/88 border border-[#3b312d]/14 text-[#2d2522] shadow-[0_10px_28px_rgba(59,49,45,0.09)]"
      : "bg-white/86 border border-slate-900/12 text-slate-900 shadow-[0_10px_28px_rgba(15,23,42,0.08)]"
    : "bg-white/[0.08] border border-white/20 text-white shadow-[0_12px_36px_rgba(0,0,0,0.44)]";

  const hairline = isLightStage
    ? isWarmMineral
      ? "border-[#3b312d]/10"
      : "border-slate-900/10"
    : "border-white/14";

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
      ? "bg-white/60 border-[#3b312d]/14 text-[#5e514b] hover:text-[#2d2522]"
      : "bg-white/70 border-slate-900/12 text-slate-600 hover:text-slate-950"
    : "bg-white/[0.06] border-white/15 text-slate-200 hover:text-white";

  const surroundingLines = useMemo(() => {
    if (!showCode || program.moves.length === 0) return [];
    const start = Math.max(0, clampedIdx - 3);
    const end = Math.min(program.moves.length - 1, clampedIdx + 4);
    const out: GcodeMove[] = [];
    for (let i = start; i <= end; i++) out.push(program.moves[i]);
    return out;
  }, [showCode, program.moves, clampedIdx]);

  const elapsedMin = activeMove ? (activeMove.cumTimeSec / 60).toFixed(1) : "0.0";

  return (
    <div
      className={`absolute top-[52px] left-1/2 -translate-x-1/2 z-20 w-[min(92vw,700px)] rounded-xl overflow-hidden font-mono transition-colors ${panelCls}`}
    >
      {/* Top Playback + Live Readout Strip */}
      <div className="px-2.5 py-1.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={onReset}
            className={`p-1 rounded border transition-colors ${chipOff}`}
            title="Reset to start"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
          <button
            onClick={() => onStep(-1)}
            className={`p-1 rounded border transition-colors ${chipOff}`}
            title="Previous G-code move"
          >
            <SkipBack className="w-3 h-3" />
          </button>
          <button
            onClick={onTogglePlay}
            className={`px-2 py-1 rounded border text-[10px] font-bold uppercase flex items-center gap-1 transition-colors ${chipOn}`}
            title={isPlaying ? "Pause simulation" : "Play toolpath simulation"}
          >
            {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
            <span>{isPlaying ? "Pause" : "Run"}</span>
          </button>
          <button
            onClick={() => onStep(1)}
            className={`p-1 rounded border transition-colors ${chipOff}`}
            title="Next G-code move"
          >
            <SkipForward className="w-3 h-3" />
          </button>
          <button
            onClick={onCycleSpeed}
            className={`px-1.5 py-1 rounded border text-[9.5px] font-bold tabular-nums transition-colors ${chipOff}`}
            title="Playback speed multiplier"
          >
            {speed}×
          </button>
        </div>

        {/* Live active G-code command */}
        <div className="min-w-0 flex-1 text-center px-1 hidden sm:block">
          <div className="text-[10px] font-bold truncate tabular-nums">
            {activeMove ? activeMove.gcodeText : "Ready"}
          </div>
          <div className={`text-[8.5px] tabular-nums flex items-center justify-center gap-2 ${muted}`}>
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
          </div>
        </div>

        {/* Right Actions: Seq A/B, Code Inspector, Export .nc, Close */}
        <div className="flex items-center gap-1 shrink-0">
          <div className={`flex rounded border overflow-hidden ${hairline}`}>
            {(["A", "B"] as const).map((s) => (
              <button
                key={s}
                onClick={() => onToggleSequence(s)}
                className={`px-1.5 py-0.5 text-[9.5px] font-bold transition-colors ${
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
            className={`px-2 py-1 rounded border text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors ${
              cuttingSimEnabled ? chipOn : chipOff
            }`}
            title="Toggle animated subtractive wood-removal cutting simulation"
          >
            <Box className="w-3 h-3" />
            <span className="hidden md:inline">Cut Sim</span>
          </button>
          <button
            onClick={() => setShowCode((v) => !v)}
            className={`px-1.5 py-1 rounded border text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors ${
              showCode ? chipOn : chipOff
            }`}
            title="Inspect surrounding G-code lines"
          >
            <Code2 className="w-3 h-3" />
          </button>
          <button
            onClick={() => downloadGcodeFile(program, projectName)}
            className={`px-2 py-1 rounded border text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors ${chipOn}`}
            title="Download GRBL/LinuxCNC metric .nc G-code file"
          >
            <FileDown className="w-3 h-3" />
            <span className="hidden md:inline">.nc</span>
          </button>
          <button
            onClick={onClose}
            className={`p-1 rounded border transition-colors ${chipOff}`}
            title="Close G-code preview overlay"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Interactive Timeline Scrubber with Pass Color Bands */}
      <div className={`px-2.5 pb-1.5 pt-1 border-t ${hairline} space-y-1.5`}>
        <div className="relative flex flex-col gap-0.5">
          {/* Pass distribution strip */}
          <div className="flex h-1 w-full rounded-sm overflow-hidden opacity-75">
            {program.passSpans.map((sp) => {
              const wPct = ((sp.moveCount || 1) / totalMoves) * 100;
              return (
                <div
                  key={sp.pass}
                  style={{
                    width: `${wPct}%`,
                    backgroundColor:
                      sp.pass === "finish" && !isLightStage
                        ? "#f8fafc"
                        : sp.pass === "finish" && !isWarmMineral
                        ? "#0f172a"
                        : PASS_COLORS[sp.pass],
                  }}
                  title={`${sp.label}: ${sp.cutDistMm} mm (${sp.estMin} min)`}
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

        {/* Pass Filters + Active Progress % */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                { key: "rough", label: "Rough", dot: PASS_COLORS.rough },
                { key: "semi", label: "Semi", dot: PASS_COLORS.semi },
                {
                  key: "finish",
                  label: "Finish",
                  dot: isLightStage ? (isWarmMineral ? "#3b312d" : "#0f172a") : "#f8fafc",
                },
                { key: "cutout", label: "Cut", dot: PASS_COLORS.cutout },
                { key: "rapids", label: "G0 Rapids", dot: "#b97a6c" },
                { key: "spindle", label: "Head", dot: "#64748b" },
              ] as Array<{ key: keyof GcodePassVisibility; label: string; dot: string }>
            ).map((item) => {
              const on = visibility[item.key];
              return (
                <button
                  key={item.key}
                  onClick={() => onToggleVisibility(item.key)}
                  className={`px-1.5 py-0.5 rounded border text-[9px] font-bold uppercase flex items-center gap-1 transition-colors ${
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
          <div className={`text-[9px] font-bold tabular-nums ${muted}`}>
            {Math.round(pct)}% · {program.cutDistMm} mm
          </div>
        </div>
      </div>

      {/* Live Animated Subtractive Wood Removal Telemetry & Stock Controls */}
      {cuttingSimEnabled && cuttingStats && (
        <div
          className={`px-2.5 py-1.5 border-t flex flex-wrap items-center justify-between gap-2 text-[9px] tabular-nums ${hairline} ${
            isLightStage
              ? isWarmMineral
                ? "bg-[#eee5dc]/55"
                : "bg-slate-50/70"
              : "bg-white/[0.04]"
          }`}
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
            <div
              className={`hidden md:block w-16 h-1.5 rounded-full overflow-hidden ${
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
                className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase transition-colors ${
                  stockStyle === opt.id ? chipOn : chipOff
                }`}
                title={`Set wood billet display to ${opt.label}`}
              >
                {opt.label}
              </button>
            ))}
            <button
              onClick={onToggleChips}
              className={`px-1.5 py-0.5 rounded border text-[8.5px] font-bold uppercase flex items-center gap-1 transition-colors ${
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

      {/* Expandable Surrounding G-Code Block Inspector */}
      {showCode && (
        <div
          className={`px-2.5 py-1.5 border-t text-[9.5px] leading-relaxed max-h-36 overflow-y-auto tabular-nums ${hairline} ${
            isLightStage ? "bg-white/45" : "bg-black/25"
          }`}
        >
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
                        ? "bg-[#3b312d]/12 font-bold text-[#2d2522]"
                        : "bg-slate-900/10 font-bold text-slate-950"
                      : "bg-white/15 font-bold text-white"
                    : `${muted} hover:opacity-100 opacity-75`
                }`}
              >
                <span className="w-10 shrink-0 opacity-65">N{String(m.lineNo).padStart(4, "0")}</span>
                <span className="uppercase text-[8px] w-11 shrink-0">{m.pass}</span>
                <span className="truncate">{m.gcodeText}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
