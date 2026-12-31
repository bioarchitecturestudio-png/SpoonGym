import React, { useRef, useState } from "react";
import {
  Box,
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  LayoutGrid,
  Lock,
  Plus,
  SlidersHorizontal,
  Trash2,
  Unlock,
  Upload,
  Wrench,
  X,
} from "lucide-react";
import {
  CustomCncToolItem,
  CustomStockItem,
  CustomTableTool,
  StockMachiningProfile,
  TableClampStyle,
  TableDeckTheme,
  TableSetupConfig,
  TableToolKind,
  WorkOffsetOrigin,
} from "../../types/design";
import { DEFAULT_CUSTOM_CNC_TOOLS } from "../../analysis/cncMachiningCalculator";
import {
  DEFAULT_STOCK_MACHINING,
  getToolActionMeta,
  getWoodSwatchHex,
  ORIGIN_CODES,
  ToolActionMeta,
} from "../../geometry/tableCustomItems3D";
import {
  applyTableSetupPreset,
  TABLE_SETUP_PRESETS,
} from "../../geometry/tablePresets";
import { computePlywoodLClampHoleCoords } from "../../geometry/clampScrewZones3D";

interface TableSetupDrawerProps {
  tableSetup: TableSetupConfig;
  isLightStage: boolean;
  isWarmMineral: boolean;
  activeToolActions?: Set<ToolActionMeta["action"]>;
  onChange: (next: TableSetupConfig) => void;
  onTriggerToolAction?: (kind: TableToolKind) => void;
  onOpenBatchExport?: () => void;
  onOpenPrecisionLab?: (tab: "cam" | "scanner" | "clamps") => void;
  onClose: () => void;
}

const WOOD_OPTIONS = [
  { id: "wood_walnut", label: "Walnut" },
  { id: "wood_cherry", label: "Cherry" },
  { id: "wood_maple", label: "Maple" },
  { id: "wood_olive", label: "Olivewood" },
  { id: "wood_ash", label: "White Ash" },
  { id: "wood_oak", label: "White Oak" },
  { id: "wood_beech", label: "Beech" },
  { id: "wood_ebony", label: "Ebony" },
];

const MACHINE_OPTIONS: Array<{ id: StockMachiningProfile["machineId"]; label: string }> = [
  { id: "desktop_3018", label: "3018 Micro" },
  { id: "hobby_belt", label: "Belt Router" },
  { id: "prosumer_leadscrew", label: "Ballscrew" },
  { id: "industrial_vfd", label: "Industrial VFD" },
];

const BIT_OPTIONS: Array<{ id: StockMachiningProfile["toolType"]; label: string }> = [
  { id: "ball_nose", label: "Ball Nose" },
  { id: "tapered_ball", label: "Tapered Ball" },
  { id: "upcut_spiral", label: "Upcut Spiral" },
  { id: "downcut_spiral", label: "Downcut Spiral" },
  { id: "compression", label: "Compression" },
  { id: "v_bit", label: "V-Bit" },
];

const TOOL_KINDS: Array<{ id: TableToolKind; label: string }> = [
  { id: "caliper", label: "Vernier Caliper" },
  { id: "carving_knife", label: "Sloyd Knife" },
  { id: "hook_knife", label: "Hook Knife" },
  { id: "ball_nose", label: "Ball-Nose Mill" },
  { id: "end_mill", label: "End Mill Set" },
  { id: "v_bit", label: "V-Bit Set" },
  { id: "dowel_jig", label: "Flip Dowel Jig" },
  { id: "square", label: "Machinist Square" },
  { id: "sandpaper_pad", label: "Sanding Block" },
  { id: "brass_compass", label: "Brass Compass" },
];

export const TableSetupDrawer: React.FC<TableSetupDrawerProps> = ({
  tableSetup,
  isLightStage,
  isWarmMineral,
  onChange,
  activeToolActions,
  onTriggerToolAction,
  onOpenBatchExport,
  onOpenPrecisionLab,
  onClose,
}) => {
  const [tab, setTab] = useState<"stocks" | "bits" | "tools" | "deck">("stocks");
  const [expandedCncStockId, setExpandedCncStockId] = useState<string | null>(null);
  const [copiedClampId, setCopiedClampId] = useState<string | null>(null);
  const [bitImportMsg, setBitImportMsg] = useState<string | null>(null);
  const bitFileInputRef = useRef<HTMLInputElement | null>(null);
  const customTools: CustomCncToolItem[] =
    tableSetup.customTools && tableSetup.customTools.length > 0
      ? tableSetup.customTools
      : DEFAULT_CUSTOM_CNC_TOOLS;

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/94 border border-[#3b312d]/8 text-[#2d2522] shadow-[0_10px_32px_rgba(59,49,45,0.08)]"
      : "bg-white/92 border border-slate-900/8 text-slate-900 shadow-[0_10px_32px_rgba(15,23,42,0.07)]"
    : "bg-[#0d1524]/92 border border-white/12 text-slate-100 shadow-[0_14px_38px_rgba(0,0,0,0.44)]";

  const hairline = "border-transparent";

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
      ? "bg-[#3b312d]/[0.045] border-transparent text-[#5a4d47] hover:text-[#2d2522] hover:bg-[#3b312d]/[0.09]"
      : "bg-slate-900/[0.04] border-transparent text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.08]"
    : "bg-white/[0.06] border-transparent text-slate-300 hover:text-white hover:bg-white/[0.12]";

  const inputCls = isLightStage
    ? "bg-white/90 border border-slate-900/8 text-slate-900 rounded px-1.5 py-0.5 text-[9px] tabular-nums"
    : "bg-white/[0.07] border border-white/10 text-white rounded px-1.5 py-0.5 text-[9px] tabular-nums";

  const updateStock = (id: string, patch: Partial<CustomStockItem>) => {
    onChange({
      ...tableSetup,
      stocks: tableSetup.stocks.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    });
  };

  const updateStockMachining = (id: string, patch: Partial<StockMachiningProfile>) => {
    onChange({
      ...tableSetup,
      stocks: tableSetup.stocks.map((s) =>
        s.id === id
          ? {
              ...s,
              machining: {
                ...(s.machining ?? DEFAULT_STOCK_MACHINING),
                ...patch,
              },
            }
          : s
      ),
    });
  };

  const setActiveStock = (id: string) => {
    onChange({
      ...tableSetup,
      stocks: tableSetup.stocks.map((s) => ({
        ...s,
        isActive: s.id === id,
        visible: s.id === id ? true : s.visible,
      })),
    });
  };

  const autoArrangeOriginArray = () => {
    const gapZ = 34;
    const gapX = 36;
    const maxCols = 2;
    const arranged = tableSetup.stocks.map((s, idx) => {
      if (s.locked || tableSetup.lockStocksAndClamps) return s;
      const col = idx % maxCols;
      const row = Math.floor(idx / maxCols);
      return {
        ...s,
        originCode: ORIGIN_CODES[idx % ORIGIN_CODES.length],
        offsetX: col === 0 ? 0 : s.lengthMm + gapX,
        offsetZ: -row * (Math.max(s.widthMm, 82) + gapZ),
        rotationDeg: 0,
      };
    });
    onChange({ ...tableSetup, stocks: arranged });
  };

  const addStock = (preset?: {
    name: string;
    l: number;
    w: number;
    t: number;
    woodId: string;
    toolType?: StockMachiningProfile["toolType"];
    dia?: number;
  }) => {
    const idx = tableSetup.stocks.length;
    const origin = ORIGIN_CODES[idx % ORIGIN_CODES.length];
    const item: CustomStockItem = {
      id: `stock_${Date.now()}`,
      name: preset?.name ?? `Stock Blank ${idx + 1}`,
      woodId: preset?.woodId ?? "wood_cherry",
      lengthMm: preset?.l ?? 240,
      widthMm: preset?.w ?? 68,
      thicknessMm: preset?.t ?? 30,
      offsetX: 0,
      offsetZ: idx % 2 === 0 ? -115 : 115,
      rotationDeg: 0,
      isActive: false,
      visible: true,
      originCode: origin,
      clampStyle: "low_profile",
      machining: {
        ...DEFAULT_STOCK_MACHINING,
        toolType: preset?.toolType ?? "ball_nose",
        toolDiameterMm: preset?.dia ?? 6.35,
      },
    };
    onChange({ ...tableSetup, stocks: [...tableSetup.stocks, item] });
  };

  const duplicateStock = (src: CustomStockItem) => {
    const origin = ORIGIN_CODES[tableSetup.stocks.length % ORIGIN_CODES.length];
    const copy: CustomStockItem = {
      ...src,
      id: `stock_${Date.now()}`,
      name: `${src.name} Copy`,
      originCode: origin,
      offsetZ: src.offsetZ + src.widthMm + 28,
      isActive: false,
      visible: true,
      machining: src.machining ? { ...src.machining } : { ...DEFAULT_STOCK_MACHINING },
    };
    onChange({ ...tableSetup, stocks: [...tableSetup.stocks, copy] });
  };

  const removeStock = (id: string) => {
    if (tableSetup.stocks.length <= 1) return;
    const remaining = tableSetup.stocks.filter((s) => s.id !== id);
    if (!remaining.some((s) => s.isActive)) {
      remaining[0].isActive = true;
      remaining[0].visible = true;
    }
    onChange({ ...tableSetup, stocks: remaining });
  };

  const addTool = (kind: TableToolKind) => {
    const meta = TOOL_KINDS.find((k) => k.id === kind);
    const next: CustomTableTool = {
      id: `tool_${Date.now()}`,
      name: meta?.label ?? kind,
      kind,
      offsetX: ((tableSetup.tools.length % 3) - 1) * 75,
      offsetZ: 105,
      rotationDeg: 0,
      visible: true,
    };
    onChange({ ...tableSetup, tools: [...tableSetup.tools, next] });
  };

  const updateTool = (id: string, patch: Partial<CustomTableTool>) => {
    onChange({
      ...tableSetup,
      tools: tableSetup.tools.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    });
  };

  const removeTool = (id: string) => {
    onChange({
      ...tableSetup,
      tools: tableSetup.tools.filter((t) => t.id !== id),
    });
  };

  const updateCustomTools = (next: CustomCncToolItem[]) => {
    onChange({ ...tableSetup, customTools: next });
  };

  const addCustomBit = () => {
    const bit: CustomCncToolItem = {
      id: `bit_${Date.now()}`,
      name: `Custom Bit ${customTools.length + 1}`,
      toolType: "ball_nose",
      toolDiameterMm: 3.175,
      shankDiameterMm: 6.35,
      fluteLengthMm: 16,
      stickoutMm: 24,
      flutes: 2,
      recommendedRpm: 16000,
      recommendedFeedMmMin: 1800,
    };
    updateCustomTools([...customTools, bit]);
  };

  const updateCustomBit = (id: string, patch: Partial<CustomCncToolItem>) => {
    updateCustomTools(
      customTools.map((b) => (b.id === id ? { ...b, ...patch } : b))
    );
  };

  const removeCustomBit = (id: string) => {
    if (customTools.length <= 1) return;
    updateCustomTools(customTools.filter((b) => b.id !== id));
  };

  const assignBitToActiveStock = (bit: CustomCncToolItem) => {
    onChange({
      ...tableSetup,
      stocks: tableSetup.stocks.map((s) =>
        s.isActive
          ? {
              ...s,
              machining: {
                ...(s.machining ?? DEFAULT_STOCK_MACHINING),
                customToolId: bit.id,
                toolType: bit.toolType,
                toolDiameterMm: bit.toolDiameterMm,
                flutes: bit.flutes,
                stickoutMm: bit.stickoutMm,
                fluteLengthMm: bit.fluteLengthMm,
                ...(bit.recommendedRpm ? { rpm: bit.recommendedRpm } : {}),
                ...(bit.recommendedFeedMmMin ? { feedMmMin: bit.recommendedFeedMmMin } : {}),
              },
            }
          : s
      ),
    });
    setBitImportMsg(`Assigned ${bit.name} to active stock.`);
    setTimeout(() => setBitImportMsg(null), 2000);
  };

  const handleExportBitsJson = () => {
    const blob = new Blob([JSON.stringify(customTools, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "spoongym_tool_library.json";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportBitsJson = async (file: File) => {
    try {
      if (file.size > 256 * 1024) throw new Error("File too large (max 256 KB).");
      const parsed = JSON.parse(await file.text());
      if (!Array.isArray(parsed)) throw new Error("Expected JSON array of tools.");
      const validTypes = new Set([
        "ball_nose",
        "tapered_ball",
        "upcut_spiral",
        "downcut_spiral",
        "compression",
        "v_bit",
      ]);
      const sanitized: CustomCncToolItem[] = parsed
        .slice(0, 64)
        .filter((row): row is Record<string, unknown> => Boolean(row && typeof row === "object"))
        .map((row, i) => ({
          id: `imp_${Date.now()}_${i}`,
          name: String(row.name ?? `Bit ${i + 1}`).slice(0, 32),
          toolType: validTypes.has(String(row.toolType))
            ? (row.toolType as CustomCncToolItem["toolType"])
            : "ball_nose",
          toolDiameterMm: Math.max(0.5, Math.min(25.4, Number(row.toolDiameterMm) || 6.35)),
          shankDiameterMm: Math.max(3, Math.min(25.4, Number(row.shankDiameterMm) || 6.35)),
          fluteLengthMm: Math.max(4, Math.min(80, Number(row.fluteLengthMm) || 18)),
          stickoutMm: Math.max(8, Math.min(80, Number(row.stickoutMm) || 24)),
          flutes: Math.max(1, Math.min(4, Math.round(Number(row.flutes) || 2))),
          recommendedRpm: row.recommendedRpm ? Math.max(3000, Math.min(30000, Number(row.recommendedRpm))) : undefined,
          recommendedFeedMmMin: row.recommendedFeedMmMin
            ? Math.max(100, Math.min(12000, Number(row.recommendedFeedMmMin)))
            : undefined,
        }));
      if (sanitized.length === 0) throw new Error("No valid bits found.");
      updateCustomTools(sanitized);
      setBitImportMsg(`Imported ${sanitized.length} custom bits.`);
      setTimeout(() => setBitImportMsg(null), 2400);
    } catch (err) {
      setBitImportMsg(err instanceof Error ? err.message : "Invalid tool JSON.");
      setTimeout(() => setBitImportMsg(null), 3000);
    }
  };

  return (
    <aside
      aria-label="Table Bay Stocks and Toolset Manager"
      className={`fixed right-3 top-[56px] z-30 w-[346px] max-w-[calc(100vw-1.5rem)] max-h-[68vh] min-h-[220px] flex flex-col rounded-xl font-mono overflow-hidden ${panelCls}`}
    >
      {/* Header */}
      <div className="px-3.5 pt-3 pb-1.5 flex items-center justify-between gap-2 shrink-0">
        <span className="text-[10px] font-bold uppercase tracking-[0.14em]">
          Spoon Table Lab
        </span>
        <button
          onClick={onClose}
          className={`p-1 rounded-lg transition-colors ${isLightStage ? "hover:bg-black/[0.06]" : "hover:bg-white/12"}`}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Tabs */}
      <div className="px-3 pb-2 flex gap-1 shrink-0">
        {(
          [
            { id: "stocks", label: `Stock`, icon: Box },
            { id: "bits", label: `Bits (${customTools.length})`, icon: Wrench },
            { id: "tools", label: `Tools`, icon: LayoutGrid },
            { id: "deck", label: "Deck", icon: SlidersHorizontal },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-1 rounded border text-[8px] font-bold uppercase flex items-center justify-center gap-1 transition-colors whitespace-nowrap ${
                tab === t.id ? chipOn : chipOff
              }`}
            >
              <Icon className="w-2.5 h-2.5 shrink-0" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="p-2.5 overflow-y-auto space-y-2 text-[9px]">
        {onOpenPrecisionLab && (
          <div className="grid grid-cols-3 gap-1 pb-1.5 border-b border-current/10">
            <button
              onClick={() => onOpenPrecisionLab("cam")}
              className={`py-1.5 px-1 rounded border text-[7.5px] font-bold uppercase ${chipOff}`}
              title="Mach3 Multi-Op Tooling & Tolerances"
            >
              Mach3 Lab
            </button>
            <button
              onClick={() => onOpenPrecisionLab("scanner")}
              className={`py-1.5 px-1 rounded border text-[7.5px] font-bold uppercase ${chipOff}`}
              title="Scan 3D Branch Stock Volume (STL/OBJ)"
            >
              Scan Stock
            </button>
            <button
              onClick={() => onOpenPrecisionLab("clamps")}
              className={`py-1.5 px-1 rounded border text-[7.5px] font-bold uppercase ${chipOff}`}
              title="Generate CNC Plywood Clamps"
            >
              Ply Clamps
            </button>
          </div>
        )}
        {tab === "stocks" && (
          <>
            <div className="flex items-center justify-between gap-1.5 pb-1">
              <div className="flex flex-col">
                <span className="text-[9.5px] font-bold tracking-tight">
                  Single Stock Lab
                </span>
                <span className={`text-[7.5px] ${muted}`}>
                  Centered G54 billet · equipped bench toolset
                </span>
              </div>
              <div className="flex items-center gap-1">
                {onOpenBatchExport && (
                  <button
                    onClick={onOpenBatchExport}
                    className={`px-2 py-1 rounded border text-[8px] font-bold uppercase flex items-center gap-1 ${chipOff}`}
                    title="Open batch G-code export"
                  >
                    <Download className="w-2.5 h-2.5" />
                    Export
                  </button>
                )}
                <button
                  onClick={() =>
                    onChange({
                      ...tableSetup,
                      lockStocksAndClamps: !tableSetup.lockStocksAndClamps,
                    })
                  }
                  className={`px-2 py-1 rounded border text-[8px] font-bold uppercase flex items-center gap-1 ${
                    tableSetup.lockStocksAndClamps ? chipOn : chipOff
                  }`}
                  title={
                    tableSetup.lockStocksAndClamps
                      ? "Unlock stock & clamps"
                      : "Lock stock & clamps against accidental moves"
                  }
                >
                  {tableSetup.lockStocksAndClamps ? (
                    <Lock className="w-2.5 h-2.5" />
                  ) : (
                    <Unlock className="w-2.5 h-2.5" />
                  )}
                  {tableSetup.lockStocksAndClamps ? "Locked" : "Lock"}
                </button>
              </div>
            </div>

            {tableSetup.stocks.slice(0, 1).map((s) => {
              const isVisible = s.visible !== false;
              const isLocked = Boolean(s.locked || tableSetup.lockStocksAndClamps);
              const cnc = s.machining ?? DEFAULT_STOCK_MACHINING;
              const showCnc = expandedCncStockId === s.id;

              return (
                <div
                  key={s.id}
                  className={`p-2.5 rounded-xl space-y-2 transition-opacity ${
                    !isVisible ? "opacity-55" : ""
                  } ${
                    isLightStage ? "bg-slate-900/[0.045]" : "bg-white/[0.07]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                        style={{ backgroundColor: getWoodSwatchHex(s.woodId) }}
                      />
                      <span className={`text-[8px] font-bold tabular-nums shrink-0 ${muted}`}>
                        G54
                      </span>
                      <input
                        value={s.name}
                        disabled={isLocked}
                        onChange={(e) => updateStock(s.id, { name: e.target.value.slice(0, 32) })}
                        className={`${inputCls} w-full font-bold min-w-0 disabled:opacity-60`}
                      />
                    </div>
                    <button
                      onClick={() => updateStock(s.id, { visible: !isVisible })}
                      className={`p-1 rounded border ${isVisible ? chipOff : chipOn}`}
                      title={isVisible ? "Hide stock from table" : "Show stock on table"}
                    >
                      {isVisible ? <Eye className="w-2.5 h-2.5" /> : <EyeOff className="w-2.5 h-2.5" />}
                    </button>
                  </div>

                  <div className={`grid grid-cols-3 gap-1 ${isLocked ? "opacity-60" : ""}`}>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>L mm</span>
                      <input
                        type="number"
                        min={60}
                        max={600}
                        disabled={isLocked}
                        value={s.lengthMm}
                        onChange={(e) =>
                          updateStock(s.id, {
                            lengthMm: Math.max(60, Math.min(600, Number(e.target.value) || 200)),
                          })
                        }
                        className={`${inputCls} w-full disabled:cursor-not-allowed`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>W mm</span>
                      <input
                        type="number"
                        min={24}
                        max={320}
                        disabled={isLocked}
                        value={s.widthMm}
                        onChange={(e) =>
                          updateStock(s.id, {
                            widthMm: Math.max(24, Math.min(320, Number(e.target.value) || 64)),
                          })
                        }
                        className={`${inputCls} w-full disabled:cursor-not-allowed`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>H mm</span>
                      <input
                        type="number"
                        min={12}
                        max={120}
                        disabled={isLocked}
                        value={s.thicknessMm}
                        onChange={(e) =>
                          updateStock(s.id, {
                            thicknessMm: Math.max(12, Math.min(120, Number(e.target.value) || 30)),
                          })
                        }
                        className={`${inputCls} w-full disabled:cursor-not-allowed`}
                      />
                    </label>
                  </div>

                  <div className={`grid grid-cols-2 gap-1 ${isLocked ? "opacity-60" : ""}`}>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>Species</span>
                      <select
                        value={s.woodId}
                        disabled={isLocked}
                        onChange={(e) => updateStock(s.id, { woodId: e.target.value })}
                        className={`${inputCls} w-full disabled:cursor-not-allowed`}
                      >
                        {WOOD_OPTIONS.map((w) => (
                          <option key={w.id} value={w.id}>
                            {w.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>Clamp</span>
                      <select
                        value={s.clampStyle}
                        disabled={isLocked}
                        onChange={(e) =>
                          updateStock(s.id, { clampStyle: e.target.value as TableClampStyle })
                        }
                        className={`${inputCls} w-full disabled:cursor-not-allowed`}
                      >
                        <option value="corner_l">Corner L</option>
                        <option value="low_profile">Low-Profile</option>
                        <option value="vacuum">Vacuum Pod</option>
                        <option value="none">None</option>
                      </select>
                    </label>
                  </div>

                  {/* 12 mm / 18 mm Interlocking Plywood L-Clamp Fixture & Exact Screw Hole Coords */}
                  {s.clampStyle === "corner_l" && (() => {
                    const pCfg = s.clampConfig;
                    const holeSpecs = pCfg
                      ? computePlywoodLClampHoleCoords(s.lengthMm, s.widthMm, s.thicknessMm, pCfg)
                      : null;
                    const ensureCfg = (ply: 12 | 18) =>
                      updateStock(s.id, {
                        clampConfig: {
                          plywoodThicknessMm: ply,
                          screwInsetMm: pCfg?.screwInsetMm ?? 18,
                          screwDepthMm: pCfg?.screwDepthMm ?? 20,
                          includeGusset: pCfg?.includeGusset ?? true,
                          cylindricalBark: pCfg?.cylindricalBark ?? false,
                          showHoleCoords: pCfg?.showHoleCoords ?? true,
                        },
                      });
                    const copyHoleCoords = async () => {
                      if (!holeSpecs) return;
                      const header = `${s.originCode ?? "G54"} ${s.name} — ${holeSpecs[0].plywoodThicknessMm}mm Plywood L-Clamps (Pilot Ø${holeSpecs[0].pilotDrillMm}mm, CS Ø${holeSpecs[0].countersinkMm}mm)`;
                      const rows = holeSpecs.map(
                        (sp) =>
                          `${sp.label}: Table(X${sp.tableScrew.cncX.toFixed(1)}, Y${sp.tableScrew.cncY.toFixed(1)}) | Stock S1(X${sp.stockScrews[0].cncX.toFixed(1)}, Y${sp.stockScrews[0].cncY.toFixed(1)}, Z${sp.stockScrews[0].cncZ.toFixed(1)}) S2(X${sp.stockScrews[1].cncX.toFixed(1)}, Y${sp.stockScrews[1].cncY.toFixed(1)}, Z${sp.stockScrews[1].cncZ.toFixed(1)})`
                      );
                      try {
                        await navigator.clipboard.writeText([header, ...rows].join("\n"));
                        setCopiedClampId(s.id);
                        setTimeout(() => setCopiedClampId(null), 1600);
                      } catch {
                        // Clipboard blocked in restricted iframe
                      }
                    };
                    return (
                      <div
                        className={`p-2 rounded-lg space-y-1.5 border ${
                          isLightStage
                            ? "bg-amber-50/70 border-amber-700/20"
                            : "bg-amber-500/[0.06] border-amber-400/25"
                        } ${isLocked ? "opacity-60" : ""}`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className={`text-[7.5px] font-bold uppercase ${isLightStage ? "text-amber-900" : "text-amber-300"}`}>
                            Mach3 L-Clamp Fixture
                          </span>
                          <div className="flex items-center gap-0.5">
                            <button
                              disabled={isLocked}
                              onClick={() => updateStock(s.id, { clampConfig: undefined })}
                              className={`px-1.5 py-0.5 rounded border text-[7px] font-bold uppercase ${
                                !pCfg ? chipOn : chipOff
                              }`}
                              title="Anodized aluminum corner L-clamp"
                            >
                              Alum
                            </button>
                            <button
                              disabled={isLocked}
                              onClick={() => ensureCfg(12)}
                              className={`px-1.5 py-0.5 rounded border text-[7px] font-bold uppercase ${
                                pCfg?.plywoodThicknessMm === 12 ? chipOn : chipOff
                              }`}
                              title="12 mm 9-ply birch/pine plywood corner L-clamps"
                            >
                              12mm
                            </button>
                            <button
                              disabled={isLocked}
                              onClick={() => ensureCfg(18)}
                              className={`px-1.5 py-0.5 rounded border text-[7px] font-bold uppercase ${
                                pCfg?.plywoodThicknessMm === 18 ? chipOn : chipOff
                              }`}
                              title="18 mm 13-ply hardwood plywood corner L-clamps"
                            >
                              18mm
                            </button>
                          </div>
                        </div>

                        {pCfg && holeSpecs && (
                          <>
                            <div className="grid grid-cols-2 gap-1">
                              <label className="space-y-0.5">
                                <span className={`text-[6.5px] uppercase ${muted}`}>Inset X mm</span>
                                <input
                                  type="number"
                                  min={8}
                                  max={60}
                                  step={1}
                                  disabled={isLocked}
                                  value={pCfg.screwInsetMm}
                                  onChange={(e) =>
                                    updateStock(s.id, {
                                      clampConfig: {
                                        ...pCfg,
                                        screwInsetMm: Math.max(8, Math.min(60, Number(e.target.value) || 18)),
                                      },
                                    })
                                  }
                                  className={`${inputCls} w-full`}
                                />
                              </label>
                              <label className="space-y-0.5">
                                <span className={`text-[6.5px] uppercase ${muted}`}>Depth mm</span>
                                <input
                                  type="number"
                                  min={8}
                                  max={40}
                                  step={1}
                                  disabled={isLocked}
                                  value={pCfg.screwDepthMm}
                                  onChange={(e) =>
                                    updateStock(s.id, {
                                      clampConfig: {
                                        ...pCfg,
                                        screwDepthMm: Math.max(8, Math.min(40, Number(e.target.value) || 20)),
                                      },
                                    })
                                  }
                                  className={`${inputCls} w-full`}
                                />
                              </label>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-1 text-[7px]">
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isLocked}
                                  checked={pCfg.cylindricalBark}
                                  onChange={(e) =>
                                    updateStock(s.id, {
                                      clampConfig: { ...pCfg, cylindricalBark: e.target.checked },
                                    })
                                  }
                                  className="accent-amber-400"
                                />
                                <span>Bark</span>
                              </label>
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isLocked}
                                  checked={pCfg.includeGusset}
                                  onChange={(e) =>
                                    updateStock(s.id, {
                                      clampConfig: { ...pCfg, includeGusset: e.target.checked },
                                    })
                                  }
                                  className="accent-amber-400"
                                />
                                <span>90° Gusset</span>
                              </label>
                              <label className="flex items-center gap-1 cursor-pointer">
                                <input
                                  type="checkbox"
                                  disabled={isLocked}
                                  checked={pCfg.showHoleCoords !== false}
                                  onChange={(e) =>
                                    updateStock(s.id, {
                                      clampConfig: { ...pCfg, showHoleCoords: e.target.checked },
                                    })
                                  }
                                  className="accent-sky-400"
                                />
                                <span>3D Coords</span>
                              </label>
                            </div>

                            <div
                              className={`rounded border p-1.5 space-y-1 font-mono text-[6.8px] tabular-nums ${
                                isLightStage
                                  ? "bg-white/75 border-amber-800/15 text-slate-800"
                                  : "bg-[#060e1c]/90 border-white/10 text-slate-200"
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className={`font-bold uppercase ${isLightStage ? "text-amber-900" : "text-amber-300"}`}>
                                  {s.originCode ?? "G54"} Hole Coords · Ø{holeSpecs[0].pilotDrillMm.toFixed(1)} / CS Ø{holeSpecs[0].countersinkMm.toFixed(1)}
                                </span>
                                <button
                                  onClick={copyHoleCoords}
                                  className={`px-1 py-0.5 rounded border text-[6.5px] font-bold uppercase flex items-center gap-0.5 ${chipOff}`}
                                  title="Copy exact Mach3 screw hole coordinates"
                                >
                                  {copiedClampId === s.id ? (
                                    <Check className="w-2.5 h-2.5 text-emerald-400" />
                                  ) : (
                                    <Copy className="w-2.5 h-2.5" />
                                  )}
                                  {copiedClampId === s.id ? "Copied" : "Copy"}
                                </button>
                              </div>
                              <div className="grid grid-cols-[20px_1fr_1fr] gap-x-1 gap-y-0.5">
                                <span className={muted}>Cor</span>
                                <span className={muted}>Table (X,Y)</span>
                                <span className={muted}>Stock S1/S2 (X,Z)</span>
                                {holeSpecs.map((sp) => (
                                  <React.Fragment key={sp.label}>
                                    <span className="font-bold text-amber-400">{sp.label}</span>
                                    <span>
                                      {sp.tableScrew.cncX.toFixed(1)},{sp.tableScrew.cncY.toFixed(1)}
                                    </span>
                                    <span>
                                      {sp.stockScrews[0].cncX.toFixed(0)}/{sp.stockScrews[1].cncX.toFixed(0)} · Z
                                      {Math.abs(sp.stockScrews[0].cncZ - sp.stockScrews[1].cncZ) > 0.2
                                        ? `${sp.stockScrews[0].cncZ.toFixed(0)}/${sp.stockScrews[1].cncZ.toFixed(0)}`
                                        : sp.stockScrews[0].cncZ.toFixed(1)}
                                    </span>
                                  </React.Fragment>
                                ))}
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    );
                  })()}

                  <div className={`grid grid-cols-3 gap-1 ${isLocked ? "opacity-60" : ""}`}>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>X mm</span>
                      <input
                        type="number"
                        step={5}
                        disabled={isLocked}
                        value={s.offsetX}
                        onChange={(e) => updateStock(s.id, { offsetX: Number(e.target.value) || 0 })}
                        className={`${inputCls} w-full disabled:cursor-not-allowed`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>Z mm</span>
                      <input
                        type="number"
                        step={5}
                        disabled={isLocked}
                        value={s.offsetZ}
                        onChange={(e) => updateStock(s.id, { offsetZ: Number(e.target.value) || 0 })}
                        className={`${inputCls} w-full disabled:cursor-not-allowed`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>Rot °</span>
                      <input
                        type="number"
                        step={5}
                        disabled={isLocked}
                        value={s.rotationDeg}
                        onChange={(e) =>
                          updateStock(s.id, { rotationDeg: Number(e.target.value) || 0 })
                        }
                        className={`${inputCls} w-full disabled:cursor-not-allowed`}
                      />
                    </label>
                  </div>

                  {/* Expandable Per-Stock CNC Bit & Machining Configuration */}
                  <button
                    onClick={() => setExpandedCncStockId(showCnc ? null : s.id)}
                    className={`w-full py-1 px-2 rounded border text-[7.5px] font-bold uppercase flex items-center justify-between ${
                      showCnc ? chipOn : chipOff
                    }`}
                  >
                    <span>
                      CNC Bit · {cnc.toolDiameterMm}mm {cnc.toolType.replace("_", " ")}
                    </span>
                    <span>{showCnc ? "Hide" : `${cnc.rpm} RPM`}</span>
                  </button>

                  {showCnc && (
                    <div className={`p-2 rounded-lg space-y-1.5 ${isLightStage ? "bg-white/60" : "bg-white/[0.04]"}`}>
                      <div className="grid grid-cols-2 gap-1">
                        <label className="space-y-0.5">
                          <span className={`text-[7px] uppercase ${muted}`}>Machine</span>
                          <select
                            value={cnc.machineId}
                            onChange={(e) =>
                              updateStockMachining(s.id, {
                                machineId: e.target.value as StockMachiningProfile["machineId"],
                              })
                            }
                            className={`${inputCls} w-full`}
                          >
                            {MACHINE_OPTIONS.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </label>
                        <label className="space-y-0.5">
                          <span className={`text-[7px] uppercase ${muted}`}>CNC Bit</span>
                          <select
                            value={cnc.toolType}
                            onChange={(e) =>
                              updateStockMachining(s.id, {
                                toolType: e.target.value as StockMachiningProfile["toolType"],
                              })
                            }
                            className={`${inputCls} w-full`}
                          >
                            {BIT_OPTIONS.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.label}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <label className="space-y-0.5">
                          <span className={`text-[7px] uppercase ${muted}`}>Dia mm</span>
                          <input
                            type="number"
                            step={0.25}
                            min={0.5}
                            max={25}
                            value={cnc.toolDiameterMm}
                            onChange={(e) =>
                              updateStockMachining(s.id, {
                                toolDiameterMm: Math.max(0.5, Number(e.target.value) || 6.35),
                              })
                            }
                            className={`${inputCls} w-full`}
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className={`text-[7px] uppercase ${muted}`}>Flutes</span>
                          <input
                            type="number"
                            min={1}
                            max={4}
                            value={cnc.flutes}
                            onChange={(e) =>
                              updateStockMachining(s.id, {
                                flutes: Math.max(1, Math.min(4, Number(e.target.value) || 2)),
                              })
                            }
                            className={`${inputCls} w-full`}
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className={`text-[7px] uppercase ${muted}`}>Step %</span>
                          <input
                            type="number"
                            min={4}
                            max={60}
                            value={cnc.stepoverPct}
                            onChange={(e) =>
                              updateStockMachining(s.id, {
                                stepoverPct: Math.max(4, Math.min(60, Number(e.target.value) || 12)),
                              })
                            }
                            className={`${inputCls} w-full`}
                          />
                        </label>
                      </div>
                      <div className="grid grid-cols-3 gap-1">
                        <label className="space-y-0.5">
                          <span className={`text-[7px] uppercase ${muted}`}>RPM</span>
                          <input
                            type="number"
                            step={500}
                            min={3000}
                            max={30000}
                            value={cnc.rpm}
                            onChange={(e) =>
                              updateStockMachining(s.id, {
                                rpm: Math.max(3000, Number(e.target.value) || 16000),
                              })
                            }
                            className={`${inputCls} w-full`}
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className={`text-[7px] uppercase ${muted}`}>Feed</span>
                          <input
                            type="number"
                            step={100}
                            min={100}
                            max={12000}
                            value={cnc.feedMmMin}
                            onChange={(e) =>
                              updateStockMachining(s.id, {
                                feedMmMin: Math.max(100, Number(e.target.value) || 1800),
                              })
                            }
                            className={`${inputCls} w-full`}
                          />
                        </label>
                        <label className="space-y-0.5">
                          <span className={`text-[7px] uppercase ${muted}`}>Stickout</span>
                          <input
                            type="number"
                            step={1}
                            min={8}
                            max={80}
                            value={cnc.stickoutMm ?? 22}
                            onChange={(e) =>
                              updateStockMachining(s.id, {
                                stickoutMm: Math.max(8, Math.min(80, Number(e.target.value) || 22)),
                              })
                            }
                            className={`${inputCls} w-full`}
                            title="Tool stickout below ER collet in mm (drives deflection & collet collision check)"
                          />
                        </label>
                      </div>
                      <label className="flex items-center justify-between pt-0.5 cursor-pointer">
                        <span className={`text-[7.5px] uppercase ${muted}`}>
                          Dust Collector (M8)
                        </span>
                        <input
                          type="checkbox"
                          checked={cnc.dustCollectorOn !== false}
                          onChange={(e) =>
                            updateStockMachining(s.id, { dustCollectorOn: e.target.checked })
                          }
                          className={isLightStage ? "accent-slate-900" : "accent-white"}
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}

        {tab === "bits" && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-1">
              <button
                onClick={addCustomBit}
                className={`px-2 py-1 rounded border text-[8px] font-bold uppercase flex items-center gap-1 ${chipOn}`}
              >
                <Plus className="w-2.5 h-2.5" />
                Add Bit
              </button>
              <input
                ref={bitFileInputRef}
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleImportBitsJson(f);
                  e.target.value = "";
                }}
              />
              <button
                onClick={() => bitFileInputRef.current?.click()}
                className={`px-1.5 py-1 rounded border text-[8px] font-bold uppercase flex items-center gap-1 ${chipOff}`}
                title="Import custom CNC tool library JSON"
              >
                <Upload className="w-2.5 h-2.5" />
                Import
              </button>
              <button
                onClick={handleExportBitsJson}
                className={`px-1.5 py-1 rounded border text-[8px] font-bold uppercase flex items-center gap-1 ${chipOff}`}
                title="Export custom CNC tool library JSON"
              >
                <Download className="w-2.5 h-2.5" />
                JSON
              </button>
            </div>
            {bitImportMsg && (
              <div className={`text-[8px] font-bold ${isLightStage ? "text-emerald-700" : "text-cyan-300"}`}>
                {bitImportMsg}
              </div>
            )}
            {customTools.map((b) => (
              <div
                key={b.id}
                className={`p-2.5 rounded-xl space-y-1.5 ${
                  isLightStage ? "bg-slate-900/[0.025]" : "bg-white/[0.04]"
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <input
                    value={b.name}
                    onChange={(e) => updateCustomBit(b.id, { name: e.target.value.slice(0, 32) })}
                    className={`${inputCls} w-full font-bold min-w-0`}
                  />
                  <button
                    onClick={() => assignBitToActiveStock(b)}
                    className={`px-1.5 py-0.5 rounded border text-[7.5px] font-bold uppercase shrink-0 ${chipOn}`}
                    title="Assign bit diameter, type, flutes & stickout to the active stock"
                  >
                    Assign
                  </button>
                  <button
                    onClick={() => removeCustomBit(b.id)}
                    disabled={customTools.length <= 1}
                    className={`p-0.5 rounded border disabled:opacity-30 ${chipOff}`}
                    title="Delete custom bit"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-1">
                  <select
                    value={b.toolType}
                    onChange={(e) =>
                      updateCustomBit(b.id, {
                        toolType: e.target.value as CustomCncToolItem["toolType"],
                      })
                    }
                    className={`${inputCls} w-full`}
                  >
                    {BIT_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <label className="flex items-center gap-1">
                    <span className={`text-[7px] uppercase shrink-0 ${muted}`}>Flutes</span>
                    <input
                      type="number"
                      min={1}
                      max={4}
                      value={b.flutes}
                      onChange={(e) =>
                        updateCustomBit(b.id, {
                          flutes: Math.max(1, Math.min(4, Number(e.target.value) || 2)),
                        })
                      }
                      className={`${inputCls} w-full`}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  <label className="space-y-0.5">
                    <span className={`text-[6.5px] uppercase ${muted}`}>Dia</span>
                    <input
                      type="number"
                      step={0.25}
                      min={0.5}
                      max={25.4}
                      value={b.toolDiameterMm}
                      onChange={(e) =>
                        updateCustomBit(b.id, {
                          toolDiameterMm: Math.max(0.5, Number(e.target.value) || 6.35),
                        })
                      }
                      className={`${inputCls} w-full`}
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className={`text-[6.5px] uppercase ${muted}`}>Shank</span>
                    <input
                      type="number"
                      step={0.25}
                      min={3}
                      max={25.4}
                      value={b.shankDiameterMm}
                      onChange={(e) =>
                        updateCustomBit(b.id, {
                          shankDiameterMm: Math.max(3, Number(e.target.value) || 6.35),
                        })
                      }
                      className={`${inputCls} w-full`}
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className={`text-[6.5px] uppercase ${muted}`}>Flute</span>
                    <input
                      type="number"
                      step={1}
                      min={4}
                      max={80}
                      value={b.fluteLengthMm}
                      onChange={(e) =>
                        updateCustomBit(b.id, {
                          fluteLengthMm: Math.max(4, Number(e.target.value) || 18),
                        })
                      }
                      className={`${inputCls} w-full`}
                    />
                  </label>
                  <label className="space-y-0.5">
                    <span className={`text-[6.5px] uppercase ${muted}`}>Stick</span>
                    <input
                      type="number"
                      step={1}
                      min={8}
                      max={80}
                      value={b.stickoutMm}
                      onChange={(e) =>
                        updateCustomBit(b.id, {
                          stickoutMm: Math.max(8, Math.min(80, Number(e.target.value) || 24)),
                        })
                      }
                      className={`${inputCls} w-full`}
                    />
                  </label>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "tools" && (
          <>
            <div className="space-y-1">
              <div className={`text-[8px] uppercase font-bold ${muted}`}>Toolset Array Mode</div>
              <div className="grid grid-cols-2 gap-1">
                <button
                  onClick={() => onChange({ ...tableSetup, toolLayoutMode: "bench" })}
                  className={`py-1 rounded border text-[8.5px] font-bold uppercase ${
                    tableSetup.toolLayoutMode !== "pegboard" ? chipOn : chipOff
                  }`}
                >
                  Free Bench
                </button>
                <button
                  onClick={() => onChange({ ...tableSetup, toolLayoutMode: "pegboard" })}
                  className={`py-1 rounded border text-[8.5px] font-bold uppercase ${
                    tableSetup.toolLayoutMode === "pegboard" ? chipOn : chipOff
                  }`}
                >
                  Pegboard Array
                </button>
              </div>
            </div>
            <div className={`text-[8px] leading-snug ${muted}`}>
              Click any tool directly on the 3D table—even in Pull or Pinch mode—to switch menus or click again to deselect.
            </div>
            <div className="flex flex-wrap gap-1">
              {TOOL_KINDS.map((tk) => (
                <button
                  key={tk.id}
                  onClick={() => addTool(tk.id)}
                  className={`px-1.5 py-0.5 rounded border text-[7.5px] font-bold uppercase ${chipOff}`}
                >
                  + {tk.label}
                </button>
              ))}
            </div>

            {tableSetup.tools.map((t) => {
              const meta = getToolActionMeta(t.kind);
              const isToolActive = Boolean(activeToolActions?.has(meta.action));
              return (
                <div
                  key={t.id}
                  className={`p-2.5 rounded-xl space-y-1.5 transition-colors ${
                    isToolActive
                      ? isLightStage
                        ? "bg-sky-600/10 ring-1 ring-sky-600/35"
                        : "bg-cyan-400/15 ring-1 ring-cyan-400/40"
                      : isLightStage
                        ? "bg-slate-900/[0.025]"
                        : "bg-white/[0.04]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <button
                      onClick={() => onTriggerToolAction?.(t.kind)}
                      className={`font-bold truncate text-left hover:underline underline-offset-2 ${
                        isToolActive ? (isLightStage ? "text-sky-700" : "text-cyan-300") : ""
                      }`}
                      title={meta.hint}
                    >
                      {t.name}
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => updateTool(t.id, { visible: !t.visible })}
                        className={`p-0.5 rounded border ${t.visible ? chipOn : chipOff}`}
                        title={t.visible ? "Hide tool" : "Show tool"}
                      >
                        {t.visible ? <Eye className="w-2.5 h-2.5" /> : <EyeOff className="w-2.5 h-2.5" />}
                      </button>
                      <button
                        onClick={() => removeTool(t.id)}
                        className={`p-0.5 rounded border ${chipOff}`}
                        title="Remove tool"
                      >
                        <Trash2 className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  </div>
                  <div className={`text-[7.5px] leading-tight ${muted}`}>{meta.hint}</div>
                  <div className="grid grid-cols-3 gap-1">
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>X mm</span>
                      <input
                        type="number"
                        step={5}
                        value={t.offsetX}
                        onChange={(e) => updateTool(t.id, { offsetX: Number(e.target.value) || 0 })}
                        className={`${inputCls} w-full`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>Z mm</span>
                      <input
                        type="number"
                        step={5}
                        value={t.offsetZ}
                        onChange={(e) => updateTool(t.id, { offsetZ: Number(e.target.value) || 0 })}
                        className={`${inputCls} w-full`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>Rot °</span>
                      <input
                        type="number"
                        step={10}
                        value={t.rotationDeg}
                        onChange={(e) =>
                          updateTool(t.id, { rotationDeg: Number(e.target.value) || 0 })
                        }
                        className={`${inputCls} w-full`}
                      />
                    </label>
                  </div>
                </div>
              );
            })}
          </>
        )}

        {tab === "deck" && (
          <div className="space-y-2.5">
            <div className="space-y-1">
              <div className={`text-[8px] uppercase font-bold ${muted}`}>Workshop Table Presets</div>
              <div className="grid grid-cols-1 gap-1">
                {TABLE_SETUP_PRESETS.map((preset) => {
                  const isActive = tableSetup.tablePresetId === preset.id;
                  return (
                    <button
                      key={preset.id}
                      onClick={() => onChange(applyTableSetupPreset(tableSetup, preset))}
                      className={`w-full px-2 py-1.5 rounded-lg border text-left transition-colors ${
                        isActive ? chipOn : chipOff
                      }`}
                    >
                      <div className="flex items-center justify-between text-[8.5px] font-bold uppercase">
                        <span>{preset.label}</span>
                        <span className="text-[7px] opacity-75">
                          {preset.toolLayoutMode === "pegboard" ? "Pegboard" : "Bench"} · {Math.round(preset.lampConfig.colorTempK / 100) / 10}K
                        </span>
                      </div>
                      <div className={`text-[7px] mt-0.5 ${isActive ? "opacity-80" : muted}`}>
                        {preset.summary}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1">
              <div className={`text-[8px] uppercase font-bold ${muted}`}>Cockpit Table Deck</div>
              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { id: "cockpit_alloy", label: "Cockpit" },
                    { id: "atelier_wood", label: "Atelier" },
                    { id: "slate_grid", label: "Slate" },
                  ] as Array<{ id: TableDeckTheme; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => onChange({ ...tableSetup, deckTheme: opt.id })}
                    className={`py-1 rounded border text-[8.5px] font-bold uppercase ${
                      tableSetup.deckTheme === opt.id ? chipOn : chipOff
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <div className={`text-[8px] uppercase font-bold ${muted}`}>Focus & Table Displays</div>
              <button
                onClick={() =>
                  onChange({
                    ...tableSetup,
                    shadeInactiveStocks: tableSetup.shadeInactiveStocks === false,
                  })
                }
                className={`w-full py-1.5 px-2 rounded border text-[8.5px] font-bold uppercase flex items-center justify-between ${
                  tableSetup.shadeInactiveStocks !== false ? chipOn : chipOff
                }`}
              >
                <span>Shade Inactive Stocks</span>
                <span>{tableSetup.shadeInactiveStocks !== false ? "ON" : "OFF"}</span>
              </button>
              <button
                onClick={() =>
                  onChange({
                    ...tableSetup,
                    snapToGrid: tableSetup.snapToGrid === false,
                  })
                }
                className={`w-full py-1.5 px-2 rounded border text-[8.5px] font-bold uppercase flex items-center justify-between ${
                  tableSetup.snapToGrid !== false ? chipOn : chipOff
                }`}
              >
                <span>Drag Snap (T-Slot 5/10mm)</span>
                <span>{tableSetup.snapToGrid !== false ? "ON" : "OFF"}</span>
              </button>
              <button
                onClick={() =>
                  onChange({ ...tableSetup, showCockpitGrid: !tableSetup.showCockpitGrid })
                }
                className={`w-full py-1.5 px-2 rounded border text-[8.5px] font-bold uppercase flex items-center justify-between ${
                  tableSetup.showCockpitGrid ? chipOn : chipOff
                }`}
              >
                <span>T-Slot Coordinate Rails</span>
                <span>{tableSetup.showCockpitGrid ? "ON" : "OFF"}</span>
              </button>
              <button
                onClick={() =>
                  onChange({ ...tableSetup, showTelemetryHud: !tableSetup.showTelemetryHud })
                }
                className={`w-full py-1.5 px-2 rounded border text-[8.5px] font-bold uppercase flex items-center justify-between ${
                  tableSetup.showTelemetryHud ? chipOn : chipOff
                }`}
              >
                <span>Telemetry HUD (Vernier)</span>
                <span>{tableSetup.showTelemetryHud ? "ON" : "OFF"}</span>
              </button>
              <button
                onClick={() =>
                  onChange({ ...tableSetup, showCrossSectionHud: !tableSetup.showCrossSectionHud })
                }
                className={`w-full py-1.5 px-2 rounded border text-[8.5px] font-bold uppercase flex items-center justify-between ${
                  tableSetup.showCrossSectionHud ? chipOn : chipOff
                }`}
              >
                <span>Section View (Square)</span>
                <span>{tableSetup.showCrossSectionHud ? "ON" : "OFF"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </aside>
  );
};
