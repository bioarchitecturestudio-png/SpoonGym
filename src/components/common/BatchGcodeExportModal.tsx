import React, { useMemo, useState } from "react";
import {
  Archive,
  Check,
  Copy,
  FileDown,
  FileSpreadsheet,
  Layers,
  PauseCircle,
  X,
} from "lucide-react";
import {
  buildBatchMultiOriginGcode,
  downloadBatchGcodeFile,
  GcodeFinishStrategy,
  GcodeOriginMode,
  GcodePostProcessor,
  GcodeSequence,
  getPostProcessorExtension,
} from "../../analysis/gcodeToolpathEngine";
import { CncCalculatorInput } from "../../analysis/cncMachiningCalculator";
import {
  CustomStockItem,
  DesignParameters,
  GeometryPath,
} from "../../types/design";
import { getWoodSwatchHex } from "../../geometry/tableCustomItems3D";
import {
  BatchQueueGcodeOptions,
  buildSequencedBatchQueueGcode,
  exportBatchProductionZip,
} from "../../export/batchPackageZipExporter";
import {
  auditCarvingFit,
  findBestCarvingPlane,
} from "../../geometry/engravingPlaneEngine";
import { useDesignStore } from "../../state/useDesignStore";

interface BatchGcodeExportModalProps {
  stocks: CustomStockItem[];
  params: DesignParameters;
  topGeometry?: GeometryPath;
  baseCncInput: CncCalculatorInput;
  initialPostProcessor: GcodePostProcessor;
  initialSequence: GcodeSequence;
  initialFinishStrategy: GcodeFinishStrategy;
  originMode: GcodeOriginMode;
  dustCollector: boolean;
  midX: number;
  projectName: string;
  isLightStage: boolean;
  isWarmMineral: boolean;
  onRequestExport?: (label: string, proceed: () => void) => void;
  onClose: () => void;
}

const POST_OPTIONS: Array<{ id: GcodePostProcessor; label: string }> = [
  { id: "grbl", label: "GRBL" },
  { id: "mach3", label: "Mach3" },
  { id: "masso", label: "MASSO" },
  { id: "linuxcnc", label: "LinuxCNC" },
  { id: "marlin", label: "Marlin" },
];

export const BatchGcodeExportModal: React.FC<BatchGcodeExportModalProps> = ({
  stocks,
  params,
  topGeometry,
  baseCncInput,
  initialPostProcessor,
  initialSequence,
  initialFinishStrategy,
  originMode,
  dustCollector,
  midX,
  projectName,
  isLightStage,
  isWarmMineral,
  onRequestExport,
  onClose,
}) => {
  const { batchQueue, batchName, setBatchModalOpen } = useDesignStore();
  const hasQueue = batchQueue.length > 0;

  const [postProcessor, setPostProcessor] =
    useState<GcodePostProcessor>(initialPostProcessor);
  const [safeZMm, setSafeZMm] = useState(6);
  const [engravingDepthMm, setEngravingDepthMm] = useState(0.85);
  const [feedMmMin, setFeedMmMin] = useState(900);
  const [plungeMmMin, setPlungeMmMin] = useState(300);
  const [rpm, setRpm] = useState(baseCncInput.spindleRpm || 16000);
  const [dwellSec, setDwellSec] = useState(1.5);
  const [pauseBetweenSpoons, setPauseBetweenSpoons] = useState(true);
  const [spindleOffAtPause, setSpindleOffAtPause] = useState(true);
  const [pauseNote, setPauseNote] = useState("Swap blank on G54 stock");
  const [selectedQueueIds, setSelectedQueueIds] = useState<string[]>(() =>
    batchQueue.map((item) => item.id)
  );
  const [copied, setCopied] = useState(false);
  const [isZipping, setIsZipping] = useState(false);

  const activeQueueItems = useMemo(() => {
    const selected = batchQueue.filter((it) => selectedQueueIds.includes(it.id));
    return selected.length > 0 ? selected : batchQueue;
  }, [batchQueue, selectedQueueIds]);

  const queueOptions: BatchQueueGcodeOptions = useMemo(
    () => ({
      postProcessor,
      safeZMm,
      engravingDepthMm,
      feedMmMin,
      plungeMmMin,
      rpm,
      dwellSec,
      pauseBetweenSpoons,
      spindleOffAtPause,
      pauseNote,
      dustCollector,
    }),
    [
      postProcessor,
      safeZMm,
      engravingDepthMm,
      feedMmMin,
      plungeMmMin,
      rpm,
      dwellSec,
      pauseBetweenSpoons,
      spindleOffAtPause,
      pauseNote,
      dustCollector,
    ]
  );

  const fitMap = useMemo(() => {
    const map = new Map<string, boolean>();
    for (const item of batchQueue) {
      const plane = findBestCarvingPlane(
        item.parameters,
        topGeometry,
        item.region,
        item.surface
      );
      map.set(
        item.id,
        auditCarvingFit(item.inscription, item.parameters.handleCustomization, plane).fits
      );
    }
    return map;
  }, [batchQueue, topGeometry]);

  const overflowCount = useMemo(
    () => activeQueueItems.filter((it) => fitMap.get(it.id) === false).length,
    [activeQueueItems, fitMap]
  );

  const sequencedQueueResult = useMemo(() => {
    if (!hasQueue) return null;
    return buildSequencedBatchQueueGcode(
      batchName || projectName || "Spoon Batch",
      activeQueueItems,
      topGeometry,
      queueOptions
    );
  }, [hasQueue, batchName, projectName, activeQueueItems, topGeometry, queueOptions]);

  // Fallback for single centered stock when no spreadsheet queue is loaded
  const singleStockFallback = useMemo(() => {
    if (hasQueue) return null;
    const primary = stocks.slice(0, 1);
    return buildBatchMultiOriginGcode(
      primary,
      params,
      topGeometry,
      baseCncInput,
      initialSequence,
      midX,
      {
        postProcessor,
        finishStrategy: initialFinishStrategy,
        originMode,
        dustCollector,
        selectedStockIds: primary.map((s) => s.id),
        pauseBetweenOrigins: false,
        pauseBeforeFirstStock: false,
        spindleOffAtPause,
        emitG10ShiftHeaders: false,
        customPauseNote: pauseNote,
        defaultDwellSec: dwellSec,
        perStockDwellSec: {},
        spindleRampEnabled: true,
        spindleRampSteps: 3,
        spindleRampDurationSec: 2.5,
      }
    );
  }, [
    hasQueue,
    stocks,
    params,
    topGeometry,
    baseCncInput,
    initialSequence,
    midX,
    postProcessor,
    initialFinishStrategy,
    originMode,
    dustCollector,
    spindleOffAtPause,
    pauseNote,
    dwellSec,
  ]);

  const ext = getPostProcessorExtension(postProcessor);
  const fullGcodeText = hasQueue
    ? sequencedQueueResult?.code ?? ""
    : singleStockFallback?.gcodeText ?? "";
  const previewLines = useMemo(
    () => fullGcodeText.split("\n").slice(0, 180),
    [fullGcodeText]
  );
  const pauseCount = hasQueue && pauseBetweenSpoons ? Math.max(0, activeQueueItems.length - 1) : 0;
  const estMinutes = hasQueue
    ? sequencedQueueResult?.estimatedMinutes ?? 0
    : singleStockFallback?.estTotalMinutes ?? 0;

  const toggleQueueItem = (id: string) => {
    setSelectedQueueIds((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((x) => x !== id) : prev;
      }
      return [...prev, id];
    });
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(fullGcodeText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be restricted inside sandboxed iframe
    }
  };

  const downloadSequencedNc = () => {
    if (!hasQueue && singleStockFallback) {
      downloadBatchGcodeFile(singleStockFallback, projectName);
      onClose();
      return;
    }
    const slug = (batchName || projectName || "spoon_queue")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^_+|_+$/g, "");
    const blob = new Blob([fullGcodeText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${slug}_g54_${activeQueueItems.length}_spoons.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    onClose();
  };

  const handleExportNc = () => {
    const label = hasQueue
      ? `Export Ordered Queue ${postProcessor.toUpperCase()} (${activeQueueItems.length} spoons on G54, ${pauseCount} M0 swaps)`
      : `Export Active Spoon ${postProcessor.toUpperCase()} (G54 centered stock)`;
    if (onRequestExport) {
      onRequestExport(label, downloadSequencedNc);
    } else {
      downloadSequencedNc();
    }
  };

  const handleExportZip = async () => {
    if (!hasQueue || isZipping) return;
    setIsZipping(true);
    try {
      await exportBatchProductionZip(
        batchName || projectName || "Spoon Batch",
        activeQueueItems,
        topGeometry,
        queueOptions
      );
    } finally {
      setIsZipping(false);
    }
  };

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/96 border border-[#3b312d]/10 text-[#2d2522] shadow-[0_20px_56px_rgba(59,49,45,0.16)]"
      : "bg-white/96 border border-slate-900/10 text-slate-900 shadow-[0_20px_56px_rgba(15,23,42,0.14)]"
    : "bg-[#0d1524]/96 border border-white/12 text-slate-100 shadow-[0_24px_64px_rgba(0,0,0,0.56)]";

  const hairline = isLightStage
    ? isWarmMineral
      ? "border-[#3b312d]/8"
      : "border-slate-900/8"
    : "border-white/10";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-slate-300/75";

  const chipOn = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d] text-[#faf7f4]"
      : "bg-slate-900 text-white"
    : "bg-white/92 text-slate-950";

  const chipOff = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d]/[0.05] text-[#5a4d47] hover:bg-[#3b312d]/[0.1]"
      : "bg-slate-900/[0.045] text-slate-600 hover:bg-slate-900/[0.09]"
    : "bg-white/[0.07] text-slate-300 hover:bg-white/[0.13]";

  const inputCls = isLightStage
    ? "bg-white border border-slate-900/10 text-slate-900 rounded px-2 py-1 text-[10px] tabular-nums focus:outline-none"
    : "bg-white/[0.07] border border-white/12 text-white rounded px-2 py-1 text-[10px] tabular-nums focus:outline-none";

  const codeBg = isLightStage
    ? "bg-slate-900 text-slate-200"
    : "bg-black/45 text-slate-200";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/38"
      role="dialog"
      aria-modal="true"
      aria-label="Ordered Spoon Queue G-Code Export"
      onClick={onClose}
    >
      <div
        className={`w-[min(96vw,920px)] max-h-[90vh] flex flex-col rounded-2xl font-mono overflow-hidden ${panelCls}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={`px-4 pt-3.5 pb-2.5 border-b flex items-center justify-between gap-3 shrink-0 ${hairline}`}>
          <div className="flex items-center gap-2 min-w-0">
            <Layers className="w-4 h-4 shrink-0 opacity-75" />
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-[0.12em] truncate">
                {hasQueue
                  ? `Batch Queue G-Code · ${batchName || "Production Queue"}`
                  : "Single-Stock G54 G-Code Export"}
              </div>
              <div className={`text-[9px] tabular-nums truncate ${muted}`}>
                {hasQueue
                  ? `${activeQueueItems.length} of ${batchQueue.length} ordered spoons · G54 centered billet · ${pauseCount} M0 swap${pauseCount === 1 ? "" : "s"} · ~${estMinutes.toFixed(1)} min`
                  : `No spreadsheet queue loaded · exporting active spoon on G54 · ~${estMinutes.toFixed(1)} min`}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className={`p-1 rounded transition-colors ${isLightStage ? "hover:bg-black/8" : "hover:bg-white/12"}`}
            title="Close batch export modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Overflow advisory banner */}
        {overflowCount > 0 && (
          <div className="px-4 py-1.5 bg-amber-500/14 text-amber-800 dark:text-amber-200 text-[9.5px] flex items-center justify-between gap-2 shrink-0">
            <span>
              {overflowCount} selected spoon{overflowCount === 1 ? "" : "s"} exceed the best flat plane width. Run Auto-Fit in the Batch Queue before cutting.
            </span>
            <button
              onClick={() => {
                onClose();
                setBatchModalOpen(true);
              }}
              className="px-2 py-0.5 rounded bg-amber-700/15 hover:bg-amber-700/25 font-bold whitespace-nowrap shrink-0"
            >
              Open Queue
            </button>
          </div>
        )}

        {/* Body */}
        <div className="grid grid-cols-1 md:grid-cols-[364px_1fr] flex-1 min-h-0 overflow-hidden">
          {/* Left column: Machining settings + ordered spoon list */}
          <div className="p-3.5 overflow-y-auto space-y-3.5 text-[9.5px]">
            <div className="space-y-1.5">
              <div className={`text-[8.5px] uppercase font-bold ${muted}`}>
                Controller Post
              </div>
              <div className="flex flex-wrap gap-1">
                {POST_OPTIONS.map((p) => (
                  <button
                    key={p.id}
                    onClick={() => setPostProcessor(p.id)}
                    className={`px-2 py-1 rounded text-[9px] font-bold whitespace-nowrap shrink-0 ${
                      postProcessor === p.id ? chipOn : chipOff
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <label className="space-y-0.5">
                <span className={`text-[7.5px] uppercase ${muted}`}>Safe Z (mm)</span>
                <input
                  type="number"
                  min={2}
                  max={40}
                  step={1}
                  value={safeZMm}
                  onChange={(e) => setSafeZMm(Math.max(2, Number(e.target.value) || 6))}
                  className={`${inputCls} w-full`}
                />
              </label>
              <label className="space-y-0.5">
                <span className={`text-[7.5px] uppercase ${muted}`}>Depth (mm)</span>
                <input
                  type="number"
                  min={0.15}
                  max={3}
                  step={0.05}
                  value={engravingDepthMm}
                  onChange={(e) =>
                    setEngravingDepthMm(Math.max(0.15, Number(e.target.value) || 0.85))
                  }
                  className={`${inputCls} w-full`}
                />
              </label>
              <label className="space-y-0.5">
                <span className={`text-[7.5px] uppercase ${muted}`}>Dwell (s)</span>
                <input
                  type="number"
                  min={0}
                  max={10}
                  step={0.5}
                  value={dwellSec}
                  onChange={(e) => setDwellSec(Math.max(0, Number(e.target.value) || 0))}
                  className={`${inputCls} w-full`}
                />
              </label>
              <label className="space-y-0.5">
                <span className={`text-[7.5px] uppercase ${muted}`}>Feed mm/m</span>
                <input
                  type="number"
                  min={150}
                  max={4000}
                  step={50}
                  value={feedMmMin}
                  onChange={(e) => setFeedMmMin(Math.max(150, Number(e.target.value) || 900))}
                  className={`${inputCls} w-full`}
                />
              </label>
              <label className="space-y-0.5">
                <span className={`text-[7.5px] uppercase ${muted}`}>Plunge</span>
                <input
                  type="number"
                  min={80}
                  max={1500}
                  step={20}
                  value={plungeMmMin}
                  onChange={(e) => setPlungeMmMin(Math.max(80, Number(e.target.value) || 300))}
                  className={`${inputCls} w-full`}
                />
              </label>
              <label className="space-y-0.5">
                <span className={`text-[7.5px] uppercase ${muted}`}>RPM</span>
                <input
                  type="number"
                  min={6000}
                  max={24000}
                  step={500}
                  value={rpm}
                  onChange={(e) => setRpm(Math.max(6000, Number(e.target.value) || 16000))}
                  className={`${inputCls} w-full`}
                />
              </label>
            </div>

            {/* M0 Blank-Swap Pause Controls */}
            <div className="space-y-1.5 pt-1">
              <div className={`text-[8.5px] uppercase font-bold flex items-center gap-1 ${muted}`}>
                <PauseCircle className="w-3 h-3" />
                <span>G54 Blank-Swap Pauses</span>
              </div>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span>Insert M0 pause between spoons</span>
                <input
                  type="checkbox"
                  checked={pauseBetweenSpoons}
                  onChange={(e) => setPauseBetweenSpoons(e.target.checked)}
                  className={isLightStage ? "accent-slate-900" : "accent-white"}
                />
              </label>
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span>Spindle off (M5) during swap</span>
                <input
                  type="checkbox"
                  checked={spindleOffAtPause}
                  onChange={(e) => setSpindleOffAtPause(e.target.checked)}
                  className={isLightStage ? "accent-slate-900" : "accent-white"}
                />
              </label>
              <label className="block space-y-0.5">
                <span className={`text-[7.5px] uppercase ${muted}`}>Operator Prompt</span>
                <input
                  type="text"
                  maxLength={72}
                  value={pauseNote}
                  onChange={(e) => setPauseNote(e.target.value)}
                  className={`${inputCls} w-full`}
                />
              </label>
            </div>

            {/* Ordered Queue Checklist */}
            {hasQueue ? (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between">
                  <span className={`text-[8.5px] uppercase font-bold ${muted}`}>
                    Ordered Spoons ({activeQueueItems.length}/{batchQueue.length})
                  </span>
                  <div className="flex items-center gap-1.5 text-[8px]">
                    <button
                      onClick={() => setSelectedQueueIds(batchQueue.map((i) => i.id))}
                      className="underline opacity-75 hover:opacity-100"
                    >
                      All
                    </button>
                    <button
                      onClick={() =>
                        setSelectedQueueIds(batchQueue.slice(0, 1).map((i) => i.id))
                      }
                      className="underline opacity-75 hover:opacity-100"
                    >
                      First
                    </button>
                  </div>
                </div>
                <div className="space-y-1 max-h-[220px] overflow-y-auto pr-0.5">
                  {batchQueue.map((item) => {
                    const checked = selectedQueueIds.includes(item.id);
                    const fits = fitMap.get(item.id) !== false;
                    return (
                      <label
                        key={item.id}
                        className={`flex items-center gap-2 px-2 py-1.5 rounded-lg cursor-pointer transition-colors ${
                          checked
                            ? isLightStage
                              ? "bg-slate-900/[0.045]"
                              : "bg-white/[0.08]"
                            : "opacity-50"
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleQueueItem(item.id)}
                          className={isLightStage ? "accent-slate-900" : "accent-white"}
                        />
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: getWoodSwatchHex(item.woodId) }}
                        />
                        <span className="tabular-nums text-[8.5px] font-bold opacity-65 shrink-0">
                          {String(item.orderIndex).padStart(2, "0")}
                        </span>
                        <span className="truncate font-semibold flex-1">
                          {item.inscription}
                        </span>
                        <span
                          className={`text-[8px] shrink-0 ${
                            !fits ? "text-amber-700 font-bold" : muted
                          }`}
                        >
                          {!fits ? "Fit!" : item.technique === "carved" ? "CNC" : "Laser"}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div
                className={`p-3 rounded-xl space-y-2 ${
                  isLightStage ? "bg-black/[0.035]" : "bg-white/[0.05]"
                }`}
              >
                <div className="text-[10px] font-bold">
                  Want to carve 50 or 100 custom names?
                </div>
                <p className={`text-[9px] leading-relaxed ${muted}`}>
                  Import a CSV or paste rows from Excel in the Batch Queue to sequence every spoon on this single centered G54 stock with automatic M0 swaps and per-spoon ZIP export.
                </p>
                <button
                  onClick={() => {
                    onClose();
                    setBatchModalOpen(true);
                  }}
                  className={`w-full py-1.5 rounded-lg text-[9.5px] font-bold flex items-center justify-center gap-1.5 ${chipOn}`}
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  Open Spreadsheet Batch Queue
                </button>
              </div>
            )}
          </div>

          {/* Right column: Live G-code preview */}
          <div className="p-3.5 flex flex-col min-h-[260px] overflow-hidden space-y-2">
            <div className="flex items-center justify-between gap-2 text-[8.5px]">
              <span className={`uppercase font-bold ${muted}`}>
                Live Program Preview ({hasQueue ? "Sequenced G54 Queue" : "Active Spoon G54"})
              </span>
              <span className={`tabular-nums ${muted}`}>
                {fullGcodeText.split("\n").length} lines · .{ext}
              </span>
            </div>
            <div
              className={`flex-1 rounded-xl overflow-y-auto p-3 text-[8.5px] leading-relaxed tabular-nums ${codeBg}`}
            >
              {previewLines.map((line, i) => {
                const isPause = /^M0\b|\bSwap blank/i.test(line);
                const isMeta = /^\(SpoonGym Batch Item|\(Best Plane|\(Typography/i.test(line);
                const isSpindle = /^M3\s+S|^M4\s+S|^G4\b/i.test(line);
                return (
                  <div
                    key={i}
                    className={`whitespace-pre-wrap break-all px-1 rounded ${
                      isPause
                        ? "bg-amber-500/20 text-amber-200 font-bold"
                        : isMeta
                          ? "bg-cyan-500/18 text-cyan-200 font-bold"
                          : isSpindle
                            ? "bg-emerald-500/18 text-emerald-200"
                            : "text-slate-300/90"
                    }`}
                  >
                    {line || " "}
                  </div>
                );
              })}
              {fullGcodeText.split("\n").length > 180 && (
                <div className="pt-2 text-slate-400 italic">
                  … preview capped at first 180 lines (full file exports on download)
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          className={`px-4 py-3 border-t flex flex-wrap items-center justify-between gap-2 shrink-0 ${hairline}`}
        >
          <div className={`text-[9px] tabular-nums ${muted}`}>
            {hasQueue
              ? `${activeQueueItems.length} spoon${activeQueueItems.length === 1 ? "" : "s"} · ${pauseCount} M0 pause${pauseCount === 1 ? "" : "s"} · ~${estMinutes.toFixed(1)} min`
              : `G54 single stock · ~${estMinutes.toFixed(1)} min`}
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleCopy}
              className={`px-2.5 py-1.5 rounded text-[9px] font-bold uppercase flex items-center gap-1 whitespace-nowrap shrink-0 ${chipOff}`}
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
            {hasQueue && (
              <button
                onClick={handleExportZip}
                disabled={isZipping}
                className={`px-2.5 py-1.5 rounded text-[9px] font-bold uppercase flex items-center gap-1 whitespace-nowrap shrink-0 disabled:opacity-50 ${chipOff}`}
                title="Download per-spoon .nc, 1:1 mm .svg, manifest.csv & README.txt"
              >
                <Archive className="w-3 h-3" />
                <span>{isZipping ? "Zipping…" : "ZIP Pack"}</span>
              </button>
            )}
            <button
              onClick={onClose}
              className={`px-2.5 py-1.5 rounded text-[9px] font-bold uppercase whitespace-nowrap shrink-0 ${chipOff}`}
            >
              Cancel
            </button>
            <button
              onClick={handleExportNc}
              className={`px-3 py-1.5 rounded text-[9px] font-bold uppercase flex items-center gap-1.5 whitespace-nowrap shrink-0 ${chipOn}`}
            >
              <FileDown className="w-3 h-3" />
              <span>Export .{ext}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
