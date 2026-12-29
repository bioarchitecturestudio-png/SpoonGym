import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  FileSpreadsheet,
  LayoutGrid,
  List,
  Minimize2,
  Search,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useDesignStore } from "../../state/useDesignStore";
import {
  GeometryPath,
  HandleCustomization,
  WoodFinish,
} from "../../types/design";
import {
  BatchItemStatus,
  BatchSpoonItem,
  BatchSpreadsheetColumnMap,
  ParsedSpreadsheetTable,
} from "../../types/batch";
import {
  auditCarvingFit,
  autoFitCarvingToPlane,
  DEFAULT_HANDLE_CUSTOMIZATION,
  findBestCarvingPlane,
  VECTOR_PRESETS,
  VectorPresetId,
} from "../../geometry/engravingPlaneEngine";
import {
  buildBatchItemsFromTable,
  createSampleBatchCsv,
  exportBatchItemsToCsv,
  parseSpreadsheetText,
} from "../../utils/spreadsheetBatchParser";
import {
  drawBatchSpoonSchematic,
  exportBatchAuditPdf,
} from "../../export/batchAuditPdfExporter";
import { exportBatchProductionZip } from "../../export/batchPackageZipExporter";

type AuditTab = "array" | "queue" | "import";

const WOOD_OPTIONS: Array<{ id: WoodFinish; label: string }> = [
  { id: "wood_walnut", label: "Walnut" },
  { id: "wood_cherry", label: "Cherry" },
  { id: "wood_maple", label: "Maple" },
  { id: "wood_oak", label: "Oak" },
  { id: "wood_ash", label: "Ash" },
  { id: "wood_olive", label: "Olive" },
];

const SchematicTileCanvas: React.FC<{
  item: BatchSpoonItem;
  topGeometry?: GeometryPath;
  isLight: boolean;
  flagged: boolean;
  selected: boolean;
  heightPx: number;
}> = ({ item, topGeometry, isLight, flagged, selected, heightPx }) => {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (!ref.current) return;
    drawBatchSpoonSchematic(ref.current, item, topGeometry, {
      isLight,
      flagged,
      selected,
    });
  }, [item, topGeometry, isLight, flagged, selected]);

  return (
    <canvas
      ref={ref}
      width={380}
      height={138}
      style={{ height: `${heightPx}px` }}
      className="w-full block"
    />
  );
};

export const BatchArrayAuditModal: React.FC = () => {
  const {
    design,
    historyEntries,
    activeHistoryNodeId,
    batchQueue,
    batchName,
    isBatchModalOpen,
    setBatchModalOpen,
    setBatchQueue,
    updateBatchItem,
    autoFitBatchQueue,
    reorderBatchItem,
    removeBatchItem,
    loadBatchItemToLab,
  } = useDesignStore();

  const [tab, setTab] = useState<AuditTab>(() =>
    batchQueue.length > 0 ? "array" : "import"
  );
  const [cols, setCols] = useState<number>(6);
  const [tileZoom, setTileZoom] = useState<"s" | "m" | "l">("m");
  const [statusFilter, setStatusFilter] = useState<"all" | BatchItemStatus>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isZipping, setIsZipping] = useState(false);
  const [fitFeedback, setFitFeedback] = useState<string | null>(null);

  // Import state
  const [rawCsv, setRawCsv] = useState<string>(() => createSampleBatchCsv("event_50"));
  const [batchTitleDraft, setBatchTitleDraft] = useState("Event Edition");
  const [originNodeId, setOriginNodeId] = useState<string>(activeHistoryNodeId);
  const [defaultRegion, setDefaultRegion] = useState<"handle" | "head">("handle");
  const [defaultSurface, setDefaultSurface] = useState<"upper" | "lower">("upper");
  const [defaultTechnique, setDefaultTechnique] =
    useState<HandleCustomization["technique"]>("carved");
  const [defaultVector, setDefaultVector] = useState<VectorPresetId>("none");
  const [defaultWood, setDefaultWood] = useState<WoodFinish>(
    design.displaySettings.renderStyle || "wood_walnut"
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const isLight =
    typeof document === "undefined" ||
    document.documentElement.dataset.studioPolarity !== "dark";

  useEffect(() => {
    if (isBatchModalOpen) {
      setOriginNodeId(activeHistoryNodeId);
      if (batchQueue.length > 0 && tab === "import") {
        setTab("array");
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isBatchModalOpen]);

  const parsedTable: ParsedSpreadsheetTable = useMemo(
    () => parseSpreadsheetText(rawCsv),
    [rawCsv]
  );
  const [colMapOverride, setColMapOverride] =
    useState<Partial<BatchSpreadsheetColumnMap>>({});
  const activeColMap: BatchSpreadsheetColumnMap = useMemo(
    () => ({ ...parsedTable.suggestedMap, ...colMapOverride }),
    [parsedTable.suggestedMap, colMapOverride]
  );

  // Fit audit map for every item in the live queue
  const fitMap = useMemo(() => {
    const map = new Map<string, ReturnType<typeof auditCarvingFit>>();
    for (const item of batchQueue) {
      const plane = findBestCarvingPlane(
        item.parameters,
        design.topGeometry,
        item.region,
        item.surface
      );
      map.set(
        item.id,
        auditCarvingFit(item.inscription, item.parameters.handleCustomization, plane)
      );
    }
    return map;
  }, [batchQueue, design.topGeometry]);

  const stats = useMemo(() => {
    let flagged = 0;
    let approved = 0;
    for (const it of batchQueue) {
      if (it.status === "approved") approved++;
      if (!fitMap.get(it.id)?.fits || it.status === "flagged") flagged++;
    }
    return { total: batchQueue.length, flagged, approved };
  }, [batchQueue, fitMap]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return batchQueue.filter((it) => {
      if (statusFilter === "flagged") {
        if (it.status !== "flagged" && fitMap.get(it.id)?.fits !== false) return false;
      } else if (statusFilter !== "all" && it.status !== statusFilter) {
        return false;
      }
      if (q) {
        return (
          it.inscription.toLowerCase().includes(q) ||
          it.sku.toLowerCase().includes(q) ||
          it.woodId.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [batchQueue, statusFilter, searchQuery, fitMap]);

  const selectedItem = useMemo(
    () => batchQueue.find((it) => it.id === selectedId) ?? null,
    [batchQueue, selectedId]
  );

  if (!isBatchModalOpen) return null;

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setRawCsv(reader.result);
        setColMapOverride({});
        setBatchTitleDraft(file.name.replace(/\.(csv|tsv|txt)$/i, ""));
      }
    };
    reader.readAsText(file);
  };

  const handleGenerateQueue = () => {
    const originNode =
      historyEntries.find((e) => e.id === originNodeId) ??
      historyEntries.find((e) => e.id === activeHistoryNodeId) ??
      historyEntries[0];
    if (!originNode) return;

    const generated = buildBatchItemsFromTable({
      table: parsedTable,
      columnMap: activeColMap,
      originParams: originNode.design.parameters,
      originTopGeometry: originNode.design.topGeometry,
      originNodeId: originNode.id,
      originNodeLabel: originNode.action,
      branchName: batchTitleDraft.trim() || "Batch Edition",
      defaultWoodId: defaultWood,
      defaultRegion,
      defaultSurface,
      defaultTechnique,
      defaultVectorPreset: defaultVector,
    });
    setBatchQueue(generated, batchTitleDraft.trim() || "Batch Edition", originNode.id);
    setSelectedId(generated[0]?.id ?? null);
    setTab("array");
  };

  const handleDownloadCsv = () => {
    const csv = exportBatchItemsToCsv(batchQueue);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `spoongym-batch-${batchQueue.length}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleApproveAllValid = () => {
    for (const it of batchQueue) {
      if (fitMap.get(it.id)?.fits !== false) {
        updateBatchItem(it.id, { status: "approved" });
      }
    }
  };

  const handleAutoFitFlagged = () => {
    const count = autoFitBatchQueue(design.topGeometry);
    setFitFeedback(count > 0 ? `Fitted ${count} name${count === 1 ? "" : "s"}` : "All fit");
    setTimeout(() => setFitFeedback(null), 2600);
  };

  const handleAutoFitSingle = (item: BatchSpoonItem) => {
    const plane = findBestCarvingPlane(
      item.parameters,
      design.topGeometry,
      item.region,
      item.surface
    );
    const res = autoFitCarvingToPlane(
      item.inscription,
      item.parameters.handleCustomization,
      plane
    );
    if (!res.changed) return;
    updateBatchItem(item.id, {
      parameters: {
        ...item.parameters,
        handleCustomization: {
          ...DEFAULT_HANDLE_CUSTOMIZATION,
          ...(item.parameters.handleCustomization ?? {}),
          enabled: true,
          text: item.inscription,
          targetRegion: item.region,
          surfaceSide: item.surface,
          technique: item.technique,
          fontSizeMm: res.fontSizeMm,
          letterSpacingMm: res.letterSpacingMm,
        },
      },
    });
  };

  const handleExportZip = async () => {
    if (batchQueue.length === 0 || isZipping) return;
    setIsZipping(true);
    try {
      await exportBatchProductionZip(batchName, batchQueue, design.topGeometry, {
        postProcessor: "grbl",
        safeZMm: 6,
        engravingDepthMm: 0.85,
        feedMmMin: 900,
        plungeMmMin: 300,
        rpm: 16000,
        dwellSec: 1.5,
        pauseBetweenSpoons: true,
        spindleOffAtPause: true,
        pauseNote: "Swap blank on G54 stock",
        dustCollector: true,
      });
    } finally {
      setIsZipping(false);
    }
  };

  const shellCls = isLight
    ? "bg-[#f6f4ef] text-[#1c1815]"
    : "bg-[#0a101b] text-slate-100";
  const borderCls = isLight ? "border-black/[0.08]" : "border-white/10";
  const muted = isLight ? "text-[#6e655d]" : "text-slate-400";
  const btnOn = isLight
    ? "bg-[#1c1815] text-[#faf8f4]"
    : "bg-white text-slate-950";
  const btnOff = isLight
    ? "bg-black/[0.045] text-[#453d37] hover:bg-black/[0.09]"
    : "bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]";
  const inputCls = isLight
    ? "bg-white border border-black/10 text-[#1c1815] rounded-lg px-2.5 py-1.5 text-[11px] focus:outline-none"
    : "bg-white/[0.07] border border-white/12 text-white rounded-lg px-2.5 py-1.5 text-[11px] focus:outline-none";

  const heightPx = tileZoom === "s" ? 68 : tileZoom === "m" ? 96 : 132;

  return (
    <div
      className="fixed inset-0 z-[9980] flex flex-col select-none"
      style={{ backgroundColor: isLight ? "#f6f4ef" : "#0a101b" }}
    >
      <div className={`w-full h-full flex flex-col ${shellCls}`}>
        {/* Clean 3-Zone Top Bar */}
        <header className={`flex items-center justify-between gap-8 px-5 py-3 border-b ${borderCls} shrink-0`}>
          <div className="flex items-baseline gap-3 min-w-0">
            <h2 className="text-[15px] font-semibold tracking-tight whitespace-nowrap shrink-0">
              {batchName || "Production Queue"}
            </h2>
            <span className={`text-[11px] tabular-nums whitespace-nowrap hidden md:inline ${muted}`}>
              {stats.total} spoons · {stats.approved} approved · {stats.flagged} check
            </span>
          </div>

          <nav className="flex items-center gap-1 shrink-0">
            {(
              [
                { id: "array", label: "Schematic Array", icon: LayoutGrid },
                { id: "queue", label: "Queue Table", icon: List },
                { id: "import", label: "Import Spreadsheet", icon: FileSpreadsheet },
              ] as const
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  onClick={() => setTab(t.id)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                    tab === t.id ? btnOn : btnOff
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {batchQueue.length > 0 && (
              <>
                <button
                  onClick={handleExportZip}
                  disabled={isZipping}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 disabled:opacity-50 ${btnOff}`}
                  title="Download ZIP containing per-spoon G-code (.nc), 1:1 CAD SVG files, manifest.csv & README"
                >
                  <Archive className="w-3.5 h-3.5" />
                  {isZipping ? "Zipping..." : "Export ZIP"}
                </button>
                <button
                  onClick={() => exportBatchAuditPdf(batchName, batchQueue, design.topGeometry)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 ${btnOn}`}
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Audit PDF
                </button>
              </>
            )}
            <button
              onClick={() => setBatchModalOpen(false)}
              className={`p-1.5 rounded-lg transition-colors ${btnOff}`}
              title="Close Production Queue"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Body */}
        <div className="flex-1 flex min-h-0 overflow-hidden">
          {tab === "array" && (
            <>
              <div className="flex-1 flex flex-col min-w-0">
                {/* Filter & Grid Density Strip */}
                <div className={`px-5 py-2.5 border-b ${borderCls} flex flex-wrap items-center justify-between gap-3 shrink-0`}>
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="relative">
                      <Search className={`w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 ${muted}`} />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search name or SKU..."
                        className={`${inputCls} pl-8 w-48`}
                      />
                    </div>
                    {(["all", "queued", "flagged", "approved"] as const).map((st) => (
                      <button
                        key={st}
                        onClick={() => setStatusFilter(st)}
                        className={`px-2.5 py-1 rounded-md text-[10.5px] font-medium capitalize whitespace-nowrap ${
                          statusFilter === st ? btnOn : btnOff
                        }`}
                      >
                        {st}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1 text-[10.5px]">
                      <span className={muted}>Cols</span>
                      {[4, 6, 8, 10].map((n) => (
                        <button
                          key={n}
                          onClick={() => setCols(n)}
                          className={`w-7 py-1 rounded text-[10px] font-medium tabular-nums ${
                            cols === n ? btnOn : btnOff
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1 text-[10.5px]">
                      <span className={muted}>Scale</span>
                      {(["s", "m", "l"] as const).map((z) => (
                        <button
                          key={z}
                          onClick={() => setTileZoom(z)}
                          className={`w-7 py-1 rounded text-[10px] font-medium uppercase ${
                            tileZoom === z ? btnOn : btnOff
                          }`}
                        >
                          {z}
                        </button>
                      ))}
                    </div>
                    {batchQueue.length > 0 && (
                      <>
                        <button
                          onClick={handleAutoFitFlagged}
                          className={`px-2.5 py-1 rounded-md text-[10.5px] font-medium flex items-center gap-1 whitespace-nowrap ${
                            stats.flagged > 0
                              ? isLight
                                ? "bg-amber-700/12 text-amber-800 hover:bg-amber-700/20"
                                : "bg-amber-400/20 text-amber-200 hover:bg-amber-400/30"
                              : btnOff
                          }`}
                          title="Shrink font size first (to 2.6mm), then tighten letter spacing to fit overflowing names"
                        >
                          <Minimize2 className="w-3 h-3" />
                          {fitFeedback ?? "Auto-Fit Flagged"}
                        </button>
                        <button
                          onClick={handleApproveAllValid}
                          className={`px-2.5 py-1 rounded-md text-[10.5px] font-medium flex items-center gap-1 whitespace-nowrap ${btnOff}`}
                        >
                          <Check className="w-3 h-3" />
                          Approve Fit
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* High-Density Schematic Grid */}
                <div className="flex-1 overflow-y-auto p-5">
                  {batchQueue.length === 0 ? (
                    <div className="h-full flex flex-col items-center justify-center text-center gap-3">
                      <p className={`text-[13px] max-w-md ${muted}`}>
                        No production batch generated yet. Import a CSV or paste a spreadsheet list to preview every custom carved spoon in one schematic array.
                      </p>
                      <button
                        onClick={() => setTab("import")}
                        className={`px-4 py-2 rounded-xl text-[12px] font-semibold ${btnOn}`}
                      >
                        Import Spreadsheet List
                      </button>
                    </div>
                  ) : (
                    <div
                      style={{
                        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                      }}
                      className="grid gap-3"
                    >
                      {filteredItems.map((item) => {
                        const fit = fitMap.get(item.id);
                        const isFlagged = fit ? !fit.fits : false;
                        const isSel = selectedId === item.id;
                        return (
                          <button
                            key={item.id}
                            onClick={() => setSelectedId(item.id)}
                            className={`text-left rounded-xl overflow-hidden transition-all border ${
                              isSel
                                ? isLight
                                  ? "border-[#1c1815] ring-1 ring-[#1c1815]/30"
                                  : "border-white ring-1 ring-white/30"
                                : isFlagged
                                  ? "border-amber-600/70"
                                  : isLight
                                    ? "border-black/[0.08] hover:border-black/25"
                                    : "border-white/10 hover:border-white/30"
                            } ${isLight ? "bg-white" : "bg-[#101827]"}`}
                          >
                            <div className={`px-2 py-1 flex items-center justify-between text-[9.5px] tabular-nums border-b ${borderCls}`}>
                              <span className="font-semibold truncate">
                                {String(item.orderIndex).padStart(2, "0")} · {item.sku}
                              </span>
                              <span
                                className={
                                  isFlagged
                                    ? "text-amber-700 font-semibold"
                                    : item.status === "approved"
                                      ? isLight
                                        ? "text-emerald-700 font-semibold"
                                        : "text-emerald-300 font-semibold"
                                      : muted
                                }
                              >
                                {isFlagged ? "Check" : item.status === "approved" ? "OK" : item.region}
                              </span>
                            </div>
                            <SchematicTileCanvas
                              item={item}
                              topGeometry={design.topGeometry}
                              isLight={isLight}
                              flagged={isFlagged}
                              selected={isSel}
                              heightPx={heightPx}
                            />
                            <div className={`px-2 py-1.5 border-t ${borderCls}`}>
                              <div className="text-[11px] font-medium truncate">
                                {item.inscription}
                              </div>
                              <div className={`text-[9.5px] truncate ${muted}`}>
                                {item.technique === "carved" ? "CNC" : "Laser"} ·{" "}
                                {item.woodId.replace("wood_", "")}
                                {isFlagged && fit ? ` · ${fit.reason}` : ""}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              {/* Right Audit Inspector */}
              {selectedItem && (
                <aside className={`w-[280px] shrink-0 border-l ${borderCls} p-4 overflow-y-auto space-y-4`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className={`text-[10px] tabular-nums ${muted}`}>
                        Queue #{selectedItem.orderIndex} · {selectedItem.sku}
                      </div>
                      <h3 className="text-[14px] font-semibold mt-0.5">
                        {selectedItem.inscription}
                      </h3>
                    </div>
                    <button
                      onClick={() => setSelectedId(null)}
                      className={`p-1 rounded ${btnOff}`}
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className={`rounded-xl overflow-hidden border ${borderCls}`}>
                    <SchematicTileCanvas
                      item={selectedItem}
                      topGeometry={design.topGeometry}
                      isLight={isLight}
                      flagged={fitMap.get(selectedItem.id)?.fits === false}
                      selected
                      heightPx={104}
                    />
                  </div>

                  <div className="space-y-2.5">
                    <label className="block space-y-1">
                      <span className={`text-[10px] font-medium ${muted}`}>Inscription</span>
                      <input
                        value={selectedItem.inscription}
                        onChange={(e) =>
                          updateBatchItem(selectedItem.id, { inscription: e.target.value })
                        }
                        className={`${inputCls} w-full`}
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1">
                        <span className={`text-[10px] font-medium ${muted}`}>Zone</span>
                        <select
                          value={selectedItem.region}
                          onChange={(e) =>
                            updateBatchItem(selectedItem.id, {
                              region: e.target.value as "handle" | "head",
                            })
                          }
                          className={`${inputCls} w-full`}
                        >
                          <option value="handle">Handle</option>
                          <option value="head">Head / Bowl</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className={`text-[10px] font-medium ${muted}`}>Method</span>
                        <select
                          value={selectedItem.technique}
                          onChange={(e) =>
                            updateBatchItem(selectedItem.id, {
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
                    <div className="grid grid-cols-2 gap-2">
                      <label className="space-y-1">
                        <span className={`text-[10px] font-medium ${muted}`}>Wood</span>
                        <select
                          value={selectedItem.woodId}
                          onChange={(e) =>
                            updateBatchItem(selectedItem.id, {
                              woodId: e.target.value as WoodFinish,
                            })
                          }
                          className={`${inputCls} w-full`}
                        >
                          {WOOD_OPTIONS.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className={`text-[10px] font-medium ${muted}`}>Audit Status</span>
                        <select
                          value={selectedItem.status}
                          onChange={(e) =>
                            updateBatchItem(selectedItem.id, {
                              status: e.target.value as BatchItemStatus,
                            })
                          }
                          className={`${inputCls} w-full`}
                        >
                          <option value="queued">Queued</option>
                          <option value="audited">Audited</option>
                          <option value="flagged">Flagged</option>
                          <option value="approved">Approved</option>
                        </select>
                      </label>
                    </div>

                    {fitMap.get(selectedItem.id) && (
                      <div className="pt-1 space-y-1.5">
                        <div className={`text-[10.5px] tabular-nums flex items-center justify-between gap-2 ${muted}`}>
                          <span>
                            Fit:{" "}
                            <span
                              className={
                                fitMap.get(selectedItem.id)!.fits
                                  ? "font-medium"
                                  : "text-amber-700 font-semibold"
                              }
                            >
                              {fitMap.get(selectedItem.id)!.reason}
                            </span>
                          </span>
                          <span className="text-[9.5px] shrink-0">
                            {(selectedItem.parameters.handleCustomization?.fontSizeMm ?? 5.2).toFixed(1)}mm
                          </span>
                        </div>
                        {fitMap.get(selectedItem.id)!.fits === false && (
                          <button
                            onClick={() => handleAutoFitSingle(selectedItem)}
                            className={`w-full py-1.5 rounded-lg text-[10.5px] font-semibold flex items-center justify-center gap-1.5 ${
                              isLight
                                ? "bg-amber-700/14 text-amber-900 hover:bg-amber-700/22"
                                : "bg-amber-400/20 text-amber-100 hover:bg-amber-400/30"
                            }`}
                          >
                            <Minimize2 className="w-3 h-3" />
                            Auto-Fit to Plane
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => loadBatchItemToLab(selectedItem.id)}
                    className={`w-full py-2 rounded-xl text-[11px] font-semibold ${btnOn}`}
                  >
                    Open on Single-Stock Lab
                  </button>
                </aside>
              )}
            </>
          )}

          {tab === "queue" && (
            <div className="flex-1 flex flex-col min-w-0">
              <div className={`px-5 py-2.5 border-b ${borderCls} flex items-center justify-between`}>
                <span className={`text-[11px] tabular-nums ${muted}`}>
                  Ordered production sequence · {batchQueue.length} entries
                </span>
                {batchQueue.length > 0 && (
                  <button
                    onClick={handleDownloadCsv}
                    className={`px-3 py-1 rounded-lg text-[10.5px] font-medium flex items-center gap-1.5 ${btnOff}`}
                  >
                    <Download className="w-3 h-3" />
                    Export CSV
                  </button>
                )}
              </div>
              <div className="flex-1 overflow-y-auto px-5 py-3">
                {batchQueue.length === 0 ? (
                  <div className={`py-20 text-center text-[12px] ${muted}`}>
                    Import a spreadsheet to populate the ordered queue.
                  </div>
                ) : (
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead>
                      <tr className={`border-b ${borderCls} ${muted} text-[10px]`}>
                        <th className="py-2 pr-3 font-medium">#</th>
                        <th className="py-2 pr-3 font-medium">SKU</th>
                        <th className="py-2 pr-3 font-medium">Inscription</th>
                        <th className="py-2 pr-3 font-medium">Zone</th>
                        <th className="py-2 pr-3 font-medium">Method</th>
                        <th className="py-2 pr-3 font-medium">Wood</th>
                        <th className="py-2 pr-3 font-medium">Fit Check</th>
                        <th className="py-2 pr-3 font-medium">Status</th>
                        <th className="py-2 text-right font-medium">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {batchQueue.map((item) => {
                        const fit = fitMap.get(item.id);
                        return (
                          <tr
                            key={item.id}
                            className={`border-b ${borderCls} ${isLight ? "hover:bg-black/[0.02]" : "hover:bg-white/[0.03]"}`}
                          >
                            <td className="py-1.5 pr-3 tabular-nums font-medium">
                              {String(item.orderIndex).padStart(2, "0")}
                            </td>
                            <td className={`py-1.5 pr-3 tabular-nums ${muted}`}>{item.sku}</td>
                            <td className="py-1.5 pr-3">
                              <input
                                value={item.inscription}
                                onChange={(e) =>
                                  updateBatchItem(item.id, { inscription: e.target.value })
                                }
                                className={`${inputCls} py-1 w-48`}
                              />
                            </td>
                            <td className="py-1.5 pr-3 capitalize">{item.region}</td>
                            <td className="py-1.5 pr-3">
                              {item.technique === "carved" ? "CNC Carved" : "Laser"}
                            </td>
                            <td className="py-1.5 pr-3 capitalize">
                              {item.woodId.replace("wood_", "")}
                            </td>
                            <td
                              className={`py-1.5 pr-3 tabular-nums ${
                                fit?.fits === false ? "text-amber-700 font-semibold" : muted
                              }`}
                            >
                              {fit?.reason ?? "OK"}
                            </td>
                            <td className="py-1.5 pr-3 capitalize">{item.status}</td>
                            <td className="py-1.5 text-right whitespace-nowrap">
                              <button
                                onClick={() => reorderBatchItem(item.id, "up")}
                                className={`p-1 rounded mr-0.5 ${btnOff}`}
                                title="Move earlier"
                              >
                                <ArrowUp className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => reorderBatchItem(item.id, "down")}
                                className={`p-1 rounded mr-0.5 ${btnOff}`}
                                title="Move later"
                              >
                                <ArrowDown className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => loadBatchItemToLab(item.id)}
                                className={`px-2 py-1 rounded text-[10px] font-medium mr-0.5 ${btnOff}`}
                              >
                                Load
                              </button>
                              <button
                                onClick={() => removeBatchItem(item.id)}
                                className={`p-1 rounded ${btnOff}`}
                                title="Remove from queue"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {tab === "import" && (
            <div className="flex-1 overflow-y-auto p-6">
              <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-5 gap-6">
                {/* Left: Spreadsheet Input */}
                <div className="lg:col-span-3 space-y-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h3 className="text-[14px] font-semibold">
                        Spreadsheet List (CSV / TSV / Paste from Excel)
                      </h3>
                      <p className={`text-[11px] ${muted}`}>
                        Rows are converted in exact order into customized spoons branched from your chosen Action Tree moment.
                      </p>
                    </div>
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1.5 ${btnOff}`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Upload CSV
                    </button>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.tsv,.txt"
                      className="hidden"
                      onChange={handleFileUpload}
                    />
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`text-[10.5px] ${muted}`}>Templates:</span>
                    {(
                      [
                        { id: "studio_12", label: "12 Studio Pieces" },
                        { id: "event_50", label: "50 Event Spoons" },
                        { id: "edition_100", label: "100 Edition Batch" },
                      ] as const
                    ).map((tpl) => (
                      <button
                        key={tpl.id}
                        onClick={() => {
                          setRawCsv(createSampleBatchCsv(tpl.id));
                          setColMapOverride({});
                          setBatchTitleDraft(tpl.label);
                        }}
                        className={`px-2.5 py-1 rounded-md text-[10.5px] font-medium ${btnOff}`}
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>

                  <textarea
                    value={rawCsv}
                    onChange={(e) => {
                      setRawCsv(e.target.value);
                      setColMapOverride({});
                    }}
                    rows={12}
                    placeholder="SKU,Name,Qty,Region,Technique,Wood,Notes"
                    className={`${inputCls} w-full font-mono text-[10.5px] leading-relaxed`}
                  />

                  <div className={`text-[10.5px] tabular-nums ${muted}`}>
                    Detected {parsedTable.headers.length} columns · {parsedTable.rows.length} rows ready
                  </div>
                </div>

                {/* Right: Branch Origin & Defaults */}
                <div className="lg:col-span-2 space-y-4">
                  <div className="space-y-3">
                    <h3 className="text-[14px] font-semibold">Batch Branch &amp; Defaults</h3>
                    <label className="block space-y-1">
                      <span className={`text-[10.5px] font-medium ${muted}`}>Batch / Branch Name</span>
                      <input
                        value={batchTitleDraft}
                        onChange={(e) => setBatchTitleDraft(e.target.value)}
                        className={`${inputCls} w-full`}
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className={`text-[10.5px] font-medium ${muted}`}>
                        Origin Moment from Action Tree
                      </span>
                      <select
                        value={originNodeId}
                        onChange={(e) => setOriginNodeId(e.target.value)}
                        className={`${inputCls} w-full`}
                      >
                        {historyEntries.map((h) => (
                          <option key={h.id} value={h.id}>
                            {h.branchName} · {h.action}
                          </option>
                        ))}
                      </select>
                    </label>

                    <div className="grid grid-cols-2 gap-2.5">
                      <label className="space-y-1">
                        <span className={`text-[10.5px] font-medium ${muted}`}>Default Zone</span>
                        <select
                          value={defaultRegion}
                          onChange={(e) => setDefaultRegion(e.target.value as "handle" | "head")}
                          className={`${inputCls} w-full`}
                        >
                          <option value="handle">Handle (Best Plane)</option>
                          <option value="head">Head / Bowl</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className={`text-[10.5px] font-medium ${muted}`}>Surface Side</span>
                        <select
                          value={defaultSurface}
                          onChange={(e) => setDefaultSurface(e.target.value as "upper" | "lower")}
                          className={`${inputCls} w-full`}
                        >
                          <option value="upper">Top Face</option>
                          <option value="lower">Underside</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className={`text-[10.5px] font-medium ${muted}`}>Default Method</span>
                        <select
                          value={defaultTechnique}
                          onChange={(e) =>
                            setDefaultTechnique(e.target.value as HandleCustomization["technique"])
                          }
                          className={`${inputCls} w-full`}
                        >
                          <option value="carved">CNC Carved</option>
                          <option value="laser_marked">Laser Burned</option>
                        </select>
                      </label>
                      <label className="space-y-1">
                        <span className={`text-[10.5px] font-medium ${muted}`}>Default Wood</span>
                        <select
                          value={defaultWood}
                          onChange={(e) => setDefaultWood(e.target.value as WoodFinish)}
                          className={`${inputCls} w-full`}
                        >
                          {WOOD_OPTIONS.map((w) => (
                            <option key={w.id} value={w.id}>
                              {w.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    </div>

                    <label className="block space-y-1">
                      <span className={`text-[10.5px] font-medium ${muted}`}>
                        Optional Vector Emblem (All Spoons)
                      </span>
                      <select
                        value={defaultVector}
                        onChange={(e) => setDefaultVector(e.target.value as VectorPresetId)}
                        className={`${inputCls} w-full`}
                      >
                        {VECTOR_PRESETS.map((v) => (
                          <option key={v.id} value={v.id}>
                            {v.label}
                          </option>
                        ))}
                      </select>
                    </label>

                    {parsedTable.headers.length > 0 && (
                      <div className={`pt-2 border-t ${borderCls} space-y-2`}>
                        <span className={`text-[10px] font-semibold ${muted}`}>
                          Column Mapping
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          <label className="space-y-0.5">
                            <span className={`text-[9.5px] ${muted}`}>Name / Text</span>
                            <select
                              value={activeColMap.inscription}
                              onChange={(e) =>
                                setColMapOverride((p) => ({
                                  ...p,
                                  inscription: Number(e.target.value),
                                }))
                              }
                              className={`${inputCls} w-full py-1`}
                            >
                              {parsedTable.headers.map((h, i) => (
                                <option key={i} value={i}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </label>
                          <label className="space-y-0.5">
                            <span className={`text-[9.5px] ${muted}`}>Qty</span>
                            <select
                              value={activeColMap.quantity}
                              onChange={(e) =>
                                setColMapOverride((p) => ({
                                  ...p,
                                  quantity: Number(e.target.value),
                                }))
                              }
                              className={`${inputCls} w-full py-1`}
                            >
                              <option value={-1}>Always 1</option>
                              {parsedTable.headers.map((h, i) => (
                                <option key={i} value={i}>
                                  {h}
                                </option>
                              ))}
                            </select>
                          </label>
                        </div>
                      </div>
                    )}
                  </div>

                  <button
                    onClick={handleGenerateQueue}
                    disabled={parsedTable.rows.length === 0}
                    className={`w-full py-2.5 rounded-xl text-[12px] font-semibold disabled:opacity-40 ${btnOn}`}
                  >
                    Generate Batch Queue ({parsedTable.rows.length} rows)
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
