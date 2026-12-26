import React, { useState } from "react";
import {
  Box,
  Check,
  Copy,
  Eye,
  EyeOff,
  LayoutGrid,
  Plus,
  SlidersHorizontal,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import {
  CustomStockItem,
  CustomTableTool,
  StockMachiningProfile,
  TableClampStyle,
  TableDeckTheme,
  TableSetupConfig,
  TableToolKind,
  WorkOffsetOrigin,
} from "../../types/design";
import {
  DEFAULT_STOCK_MACHINING,
  getToolActionMeta,
  getWoodSwatchHex,
  ORIGIN_CODES,
} from "../../geometry/tableCustomItems3D";

interface TableSetupDrawerProps {
  tableSetup: TableSetupConfig;
  isLightStage: boolean;
  isWarmMineral: boolean;
  onChange: (next: TableSetupConfig) => void;
  onTriggerToolAction?: (kind: TableToolKind) => void;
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
  onTriggerToolAction,
  onClose,
}) => {
  const [tab, setTab] = useState<"stocks" | "tools" | "deck">("stocks");
  const [expandedCncStockId, setExpandedCncStockId] = useState<string | null>(null);

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/96 border border-[#3b312d]/16 text-[#2d2522] shadow-[0_14px_40px_rgba(59,49,45,0.16)]"
      : "bg-white/96 border border-slate-900/14 text-slate-900 shadow-[0_14px_40px_rgba(15,23,42,0.14)]"
    : "bg-[#060d18]/94 border border-cyan-400/28 text-slate-100 shadow-[0_16px_46px_rgba(0,0,0,0.6)]";

  const hairline = isLightStage
    ? isWarmMineral
      ? "border-[#3b312d]/12"
      : "border-slate-900/10"
    : "border-cyan-400/18";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-cyan-200/65";

  const chipOn = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d] text-[#faf7f4] border-[#3b312d]"
      : "bg-slate-900 text-white border-slate-900"
    : "bg-cyan-400/20 text-cyan-200 border-cyan-400/55";

  const chipOff = isLightStage
    ? "bg-white/75 border-slate-900/12 text-slate-600 hover:text-slate-950"
    : "bg-white/[0.05] border-white/14 text-slate-300 hover:text-white";

  const inputCls = isLightStage
    ? "bg-white border border-slate-900/15 text-slate-900 rounded px-1.5 py-0.5 text-[9px] tabular-nums"
    : "bg-black/45 border border-cyan-400/25 text-white rounded px-1.5 py-0.5 text-[9px] tabular-nums";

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

  return (
    <aside
      aria-label="Table Bay Stocks and Toolset Manager"
      className={`fixed right-3 top-[56px] z-30 w-[346px] max-w-[calc(100vw-1.5rem)] max-h-[68vh] min-h-[220px] flex flex-col rounded-xl font-mono overflow-hidden ${panelCls}`}
    >
      {/* Header */}
      <div className={`px-3 py-2 border-b flex items-center justify-between gap-2 shrink-0 ${hairline}`}>
        <span className="text-[10px] font-bold uppercase tracking-[0.14em]">
          Table Bay · Origin Array
        </span>
        <button
          onClick={onClose}
          className={`p-0.5 rounded transition-colors ${isLightStage ? "hover:bg-black/8" : "hover:bg-white/12"}`}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Tabs */}
      <div className={`px-2.5 py-1.5 border-b flex gap-1 shrink-0 ${hairline}`}>
        {(
          [
            { id: "stocks", label: `Stocks (${tableSetup.stocks.length})`, icon: Box },
            { id: "tools", label: `Tools (${tableSetup.tools.length})`, icon: Wrench },
            { id: "deck", label: "Deck", icon: SlidersHorizontal },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex-1 py-1 rounded border text-[8.5px] font-bold uppercase flex items-center justify-center gap-1 transition-colors ${
                tab === t.id ? chipOn : chipOff
              }`}
            >
              <Icon className="w-2.5 h-2.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable Body */}
      <div className="p-2.5 overflow-y-auto space-y-2 text-[9px]">
        {tab === "stocks" && (
          <>
            <div className="flex flex-wrap gap-1">
              <button
                onClick={() => addStock()}
                className={`px-2 py-1 rounded border text-[8.5px] font-bold uppercase flex items-center gap-1 ${chipOn}`}
              >
                <Plus className="w-2.5 h-2.5" />
                Add Stock
              </button>
              <button
                onClick={autoArrangeOriginArray}
                className={`px-2 py-1 rounded border text-[8px] font-bold uppercase flex items-center gap-1 ${chipOff}`}
                title="Arrange all stocks in an orderly G54-G59 origin grid"
              >
                <LayoutGrid className="w-2.5 h-2.5" />
                Array Grid
              </button>
              <button
                onClick={() =>
                  addStock({
                    name: "Ladle Block",
                    l: 300,
                    w: 96,
                    t: 45,
                    woodId: "wood_olive",
                    toolType: "upcut_spiral",
                    dia: 8,
                  })
                }
                className={`px-2 py-1 rounded border text-[8px] font-bold uppercase ${chipOff}`}
              >
                + Ladle
              </button>
            </div>

            {tableSetup.stocks.map((s, idx) => {
              const origin = s.originCode ?? ORIGIN_CODES[idx % ORIGIN_CODES.length];
              const isVisible = s.visible !== false;
              const cnc = s.machining ?? DEFAULT_STOCK_MACHINING;
              const showCnc = expandedCncStockId === s.id;

              return (
                <div
                  key={s.id}
                  className={`p-2 rounded border space-y-1.5 transition-opacity ${hairline} ${
                    !isVisible ? "opacity-55" : ""
                  } ${
                    s.isActive
                      ? isLightStage
                        ? "bg-sky-50/75"
                        : "bg-cyan-950/35"
                      : isLightStage
                      ? "bg-black/[0.02]"
                      : "bg-white/[0.03]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0 flex-1">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/20"
                        style={{ backgroundColor: getWoodSwatchHex(s.woodId) }}
                      />
                      <select
                        value={origin}
                        onChange={(e) =>
                          updateStock(s.id, { originCode: e.target.value as WorkOffsetOrigin })
                        }
                        className={`${inputCls} w-[46px] font-bold shrink-0`}
                        title="Work Offset Origin"
                      >
                        {ORIGIN_CODES.map((code) => (
                          <option key={code} value={code}>
                            {code}
                          </option>
                        ))}
                      </select>
                      <input
                        value={s.name}
                        onChange={(e) => updateStock(s.id, { name: e.target.value.slice(0, 32) })}
                        className={`${inputCls} w-full font-bold min-w-0`}
                      />
                    </div>
                    <button
                      onClick={() => setActiveStock(s.id)}
                      className={`px-1.5 py-0.5 rounded border text-[7.5px] font-bold uppercase flex items-center gap-0.5 shrink-0 ${
                        s.isActive ? chipOn : chipOff
                      }`}
                    >
                      {s.isActive && <Check className="w-2.5 h-2.5" />}
                      {s.isActive ? "Active" : "Use"}
                    </button>
                    <button
                      onClick={() => updateStock(s.id, { visible: !isVisible })}
                      className={`p-0.5 rounded border ${isVisible ? chipOff : chipOn}`}
                      title={isVisible ? "Hide stock from table" : "Show stock on table"}
                    >
                      {isVisible ? <Eye className="w-2.5 h-2.5" /> : <EyeOff className="w-2.5 h-2.5" />}
                    </button>
                    <button
                      onClick={() => duplicateStock(s)}
                      className={`p-0.5 rounded border ${chipOff}`}
                      title="Duplicate stock blank"
                    >
                      <Copy className="w-2.5 h-2.5" />
                    </button>
                    <button
                      onClick={() => removeStock(s.id)}
                      disabled={tableSetup.stocks.length <= 1}
                      className={`p-0.5 rounded border disabled:opacity-30 ${chipOff}`}
                      title="Remove stock"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>L mm</span>
                      <input
                        type="number"
                        min={60}
                        max={600}
                        value={s.lengthMm}
                        onChange={(e) =>
                          updateStock(s.id, {
                            lengthMm: Math.max(60, Math.min(600, Number(e.target.value) || 200)),
                          })
                        }
                        className={`${inputCls} w-full`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>W mm</span>
                      <input
                        type="number"
                        min={24}
                        max={320}
                        value={s.widthMm}
                        onChange={(e) =>
                          updateStock(s.id, {
                            widthMm: Math.max(24, Math.min(320, Number(e.target.value) || 64)),
                          })
                        }
                        className={`${inputCls} w-full`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>H mm</span>
                      <input
                        type="number"
                        min={12}
                        max={120}
                        value={s.thicknessMm}
                        onChange={(e) =>
                          updateStock(s.id, {
                            thicknessMm: Math.max(12, Math.min(120, Number(e.target.value) || 30)),
                          })
                        }
                        className={`${inputCls} w-full`}
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-1">
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>Species</span>
                      <select
                        value={s.woodId}
                        onChange={(e) => updateStock(s.id, { woodId: e.target.value })}
                        className={`${inputCls} w-full`}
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
                        onChange={(e) =>
                          updateStock(s.id, { clampStyle: e.target.value as TableClampStyle })
                        }
                        className={`${inputCls} w-full`}
                      >
                        <option value="corner_l">Corner L</option>
                        <option value="low_profile">Low-Profile</option>
                        <option value="vacuum">Vacuum Pod</option>
                        <option value="none">None</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-1">
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>X mm</span>
                      <input
                        type="number"
                        step={5}
                        value={s.offsetX}
                        onChange={(e) => updateStock(s.id, { offsetX: Number(e.target.value) || 0 })}
                        className={`${inputCls} w-full`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>Z mm</span>
                      <input
                        type="number"
                        step={5}
                        value={s.offsetZ}
                        onChange={(e) => updateStock(s.id, { offsetZ: Number(e.target.value) || 0 })}
                        className={`${inputCls} w-full`}
                      />
                    </label>
                    <label className="space-y-0.5">
                      <span className={`text-[7.5px] uppercase ${muted}`}>Rot °</span>
                      <input
                        type="number"
                        step={5}
                        value={s.rotationDeg}
                        onChange={(e) =>
                          updateStock(s.id, { rotationDeg: Number(e.target.value) || 0 })
                        }
                        className={`${inputCls} w-full`}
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
                    <div className={`p-1.5 rounded border space-y-1.5 ${hairline}`}>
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
                      <div className="grid grid-cols-2 gap-1">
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
                          <span className={`text-[7px] uppercase ${muted}`}>Feed mm/m</span>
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
                          className="accent-cyan-400"
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}

        {tab === "tools" && (
          <>
            <div className={`text-[8px] leading-snug ${muted}`}>
              Click any tool directly on the 3D table—or launch it here—to deploy its workspace.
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
              return (
                <div
                  key={t.id}
                  className={`p-2 rounded border space-y-1.5 ${hairline} ${
                    isLightStage ? "bg-black/[0.02]" : "bg-white/[0.03]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <button
                      onClick={() => onTriggerToolAction?.(t.kind)}
                      className="font-bold truncate text-left hover:underline underline-offset-2"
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
