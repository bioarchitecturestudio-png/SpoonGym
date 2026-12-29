import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Folder,
  FolderOpen,
  GitBranch,
  GitBranchPlus,
  GitCompare,
  BookmarkPlus,
  RotateCcw,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  X,
  Box,
  PenTool,
  FileDown,
  LayoutGrid,
  Layers,
  Circle,
  Palette,
  GripHorizontal,
  Type,
} from "lucide-react";
import {
  useDesignStore,
  DesignHistoryEntry,
  HistoryCategory,
} from "../../state/useDesignStore";

interface TreeNode extends DesignHistoryEntry {
  children: TreeNode[];
}

type TreeTintId = "clear" | "terracotta" | "alabaster" | "slate" | "cyan" | "obsidian";

interface TreeThemePrefs {
  tint: TreeTintId;
  opacityPct: number; // 0 (pure floating text) .. 92 (solid card)
  showBorder: boolean;
  collapsed: boolean;
  posX: number;
  posY: number;
}

const PREFS_KEY = "bioarch_action_tree_prefs_v1";

const DEFAULT_PREFS: TreeThemePrefs = {
  tint: "clear",
  opacityPct: 14, // ultra-transparent floating default
  showBorder: true,
  collapsed: false,
  posX: 12,
  posY: 56,
};

const TINT_PRESETS: Array<{
  id: TreeTintId;
  label: string;
  rgbLight: string;
  rgbDark: string;
  swatch: string;
  accentLight: string;
  accentDark: string;
  borderRgbLight: string;
  borderRgbDark: string;
}> = [
  {
    id: "clear",
    label: "Ghost Clear",
    rgbLight: "255, 255, 255",
    rgbDark: "12, 18, 28",
    swatch: "linear-gradient(135deg, rgba(255,255,255,0.9), rgba(148,163,184,0.25))",
    accentLight: "#0f172a",
    accentDark: "#f8fafc",
    borderRgbLight: "15, 23, 42",
    borderRgbDark: "248, 250, 252",
  },
  {
    id: "terracotta",
    label: "Terracotta",
    rgbLight: "234, 218, 208",
    rgbDark: "66, 44, 38",
    swatch: "#a87462",
    accentLight: "#6f4234",
    accentDark: "#e8c2b2",
    borderRgbLight: "111, 66, 52",
    borderRgbDark: "214, 166, 146",
  },
  {
    id: "alabaster",
    label: "Alabaster",
    rgbLight: "250, 248, 246",
    rgbDark: "36, 41, 48",
    swatch: "#ece8e4",
    accentLight: "#2e2724",
    accentDark: "#f5f1ed",
    borderRgbLight: "59, 49, 45",
    borderRgbDark: "236, 232, 228",
  },
  {
    id: "slate",
    label: "Slate",
    rgbLight: "226, 232, 240",
    rgbDark: "30, 41, 59",
    swatch: "#64748b",
    accentLight: "#0f172a",
    accentDark: "#e2e8f0",
    borderRgbLight: "51, 65, 85",
    borderRgbDark: "148, 163, 184",
  },
  {
    id: "cyan",
    label: "Optical Cyan",
    rgbLight: "224, 242, 254",
    rgbDark: "12, 42, 58",
    swatch: "#0ea5e9",
    accentLight: "#0369a1",
    accentDark: "#7dd3fc",
    borderRgbLight: "2, 132, 199",
    borderRgbDark: "56, 189, 248",
  },
  {
    id: "obsidian",
    label: "Obsidian",
    rgbLight: "212, 212, 216",
    rgbDark: "14, 14, 18",
    swatch: "#1e1e24",
    accentLight: "#18181b",
    accentDark: "#fafafa",
    borderRgbLight: "24, 24, 27",
    borderRgbDark: "255, 255, 255",
  },
];

const CATEGORY_META_DARK: Record<HistoryCategory, { tag: string; color: string }> = {
  base: { tag: "BASE", color: "text-white" },
  preset: { tag: "PROJ", color: "text-emerald-300" },
  vector: { tag: "VEC", color: "text-sky-300" },
  pattern: { tag: "PAT", color: "text-amber-200" },
  sculpt: { tag: "3D", color: "text-cyan-200" },
  concavity: { tag: "CAV", color: "text-indigo-200" },
  ai: { tag: "AI", color: "text-teal-200" },
  snapshot: { tag: "PIN", color: "text-slate-200" },
};

const CATEGORY_META_LIGHT: Record<HistoryCategory, { tag: string; color: string }> = {
  base: { tag: "BASE", color: "text-slate-900" },
  preset: { tag: "PROJ", color: "text-emerald-800" },
  vector: { tag: "VEC", color: "text-sky-800" },
  pattern: { tag: "PAT", color: "text-amber-800" },
  sculpt: { tag: "3D", color: "text-slate-900" },
  concavity: { tag: "CAV", color: "text-indigo-800" },
  ai: { tag: "AI", color: "text-teal-800" },
  snapshot: { tag: "PIN", color: "text-slate-700" },
};

function loadPrefs(): TreeThemePrefs {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return DEFAULT_PREFS;
    const parsed = JSON.parse(raw) as Partial<TreeThemePrefs>;
    return {
      tint: TINT_PRESETS.some((p) => p.id === parsed.tint) ? parsed.tint! : DEFAULT_PREFS.tint,
      opacityPct:
        typeof parsed.opacityPct === "number"
          ? Math.max(0, Math.min(92, parsed.opacityPct))
          : DEFAULT_PREFS.opacityPct,
      showBorder: typeof parsed.showBorder === "boolean" ? parsed.showBorder : true,
      collapsed: Boolean(parsed.collapsed),
      posX: typeof parsed.posX === "number" ? parsed.posX : DEFAULT_PREFS.posX,
      posY: typeof parsed.posY === "number" ? parsed.posY : DEFAULT_PREFS.posY,
    };
  } catch {
    return DEFAULT_PREFS;
  }
}

export const ActionHistoryTreeHUD: React.FC = () => {
  const {
    historyEntries,
    activeHistoryNodeId,
    compareHistoryNodeId,
    compareMode,
    isHistoryTreeOpen,
    design,
    jumpToHistoryNode,
    setCompareHistoryNodeId,
    setCompareMode,
    forkBranchFromNode,
    resetToBaseNode,
    captureSnapshot,
    setHistoryTreeOpen,
    setPresetModalOpen,
    setViewMode,
    setEngravingHudOpen,
    isEngravingHudOpen,
    setBatchModalOpen,
    batchQueue,
    setPdfModalOpen,
  } = useDesignStore();

  const [prefs, setPrefs] = useState<TreeThemePrefs>(loadPrefs);
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const [baseExpanded, setBaseExpanded] = useState(true);
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [forkingNodeId, setForkingNodeId] = useState<string | null>(null);
  const [forkNameDraft, setForkNameDraft] = useState("");
  const [isLight, setIsLight] = useState<boolean>(() => {
    if (typeof document === "undefined") return true;
    return document.documentElement.dataset.studioPolarity !== "dark";
  });

  const dragRef = useRef<{
    active: boolean;
    offsetX: number;
    offsetY: number;
  }>({ active: false, offsetX: 0, offsetY: 0 });
  const containerRef = useRef<HTMLElement | null>(null);

  const updatePrefs = (patch: Partial<TreeThemePrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  useEffect(() => {
    const syncPolarity = (ev: Event) => {
      const detail = (ev as CustomEvent<string>).detail;
      if (detail === "light" || detail === "dark") {
        setIsLight(detail === "light");
      }
    };
    window.addEventListener("studio-polarity-change", syncPolarity);
    return () => window.removeEventListener("studio-polarity-change", syncPolarity);
  }, []);

  // Clamp window inside viewport when resized
  useEffect(() => {
    const onResize = () => {
      setPrefs((prev) => {
        const maxX = Math.max(8, window.innerWidth - 220);
        const maxY = Math.max(44, window.innerHeight - 68);
        const nx = Math.max(8, Math.min(maxX, prev.posX));
        const ny = Math.max(44, Math.min(maxY, prev.posY));
        if (nx === prev.posX && ny === prev.posY) return prev;
        return { ...prev, posX: nx, posY: ny };
      });
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  // Dragging handlers using pointer capture on document
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      if (!dragRef.current.active) return;
      const w = containerRef.current?.offsetWidth || 236;
      const maxX = Math.max(8, window.innerWidth - Math.min(w, 236) - 8);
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
      offsetX: e.clientX - prefs.posX,
      offsetY: e.clientY - prefs.posY,
    };
  };

  const { roots, branches, totalNodes } = useMemo(() => {
    const ordered = [...historyEntries].sort((a, b) => a.createdAtMs - b.createdAtMs);
    const map = new Map<string, TreeNode>();
    const branchSet = new Set<string>();

    for (const entry of ordered) {
      map.set(entry.id, { ...entry, children: [] });
      branchSet.add(entry.branchName || "main");
    }

    const rootList: TreeNode[] = [];
    for (const entry of ordered) {
      const node = map.get(entry.id)!;
      if (entry.parentId && map.has(entry.parentId) && entry.parentId !== entry.id) {
        map.get(entry.parentId)!.children.push(node);
      } else {
        rootList.push(node);
      }
    }

    return {
      roots: rootList,
      branches: Array.from(branchSet),
      totalNodes: ordered.length,
    };
  }, [historyEntries]);

  if (!isHistoryTreeOpen) return null;

  const isLightEffective =
    design.displaySettings.viewMode === "2.5d" ? isLight : false;

  const activeTint = TINT_PRESETS.find((t) => t.id === prefs.tint) || TINT_PRESETS[0];
  const bgRgb = isLightEffective ? activeTint.rgbLight : activeTint.rgbDark;
  const borderRgb = isLightEffective ? activeTint.borderRgbLight : activeTint.borderRgbDark;
  const alpha = prefs.opacityPct / 100;
  const borderAlpha = prefs.showBorder
    ? Math.max(0.14, Math.min(0.32, 0.14 + alpha * 0.16))
    : 0;

  const surfaceStyle: React.CSSProperties = {
    backgroundColor: `rgba(${bgRgb}, ${alpha.toFixed(2)})`,
    borderColor: prefs.showBorder ? `rgba(${borderRgb}, ${borderAlpha.toFixed(2)})` : "transparent",
    borderWidth: "1px",
    borderStyle: "solid",
    boxShadow:
      alpha > 0.28
        ? isLightEffective
          ? `0 8px 28px rgba(15, 23, 42, ${(alpha * 0.1).toFixed(3)})`
          : `0 10px 30px rgba(0, 0, 0, ${(alpha * 0.35).toFixed(3)})`
        : "none",
  };

  const categoryMeta = isLightEffective ? CATEGORY_META_LIGHT : CATEGORY_META_DARK;
  const textStrong = isLightEffective ? "text-slate-900" : "text-white";
  const textMuted = isLightEffective ? "text-slate-600" : "text-slate-300/80";
  const hairlineStyle: React.CSSProperties = {
    borderColor: `rgba(${borderRgb}, ${isLightEffective ? "0.14" : "0.18"})`,
  };
  const activeRowBg = isLightEffective
    ? `rgba(${borderRgb}, 0.88)`
    : "rgba(255, 255, 255, 0.92)";
  const activeRowText = isLightEffective ? "#faf8f6" : "#0b1120";

  const toggleCollapse = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const nodeMatchesFilter = (node: TreeNode): boolean => {
    if (branchFilter === "all") return true;
    if (node.isBase || node.branchName === branchFilter) return true;
    return node.children.some(nodeMatchesFilter);
  };

  const renderNode = (node: TreeNode, depth: number): React.ReactNode => {
    if (!nodeMatchesFilter(node)) return null;
    const isActive = node.id === activeHistoryNodeId;
    const hasChildren = node.children.length > 0;
    const isCollapsed = !!collapsedIds[node.id];
    const meta = categoryMeta[node.category] || categoryMeta.snapshot;
    const isBranchSplit = node.children.length > 1;
    const branchBorder =
      node.branchName === "main"
        ? `rgba(${borderRgb}, 0.25)`
        : isLightEffective
        ? "rgba(2, 132, 199, 0.45)"
        : "rgba(125, 211, 252, 0.5)";

    return (
      <div key={node.id} className="relative select-none">
        <div
          className={`group flex items-center gap-1.5 pl-1 pr-1.5 py-0.5 rounded transition-colors cursor-pointer ${
            !isActive
              ? isLightEffective
                ? "hover:bg-slate-900/[0.06] text-slate-900"
                : "hover:bg-white/[0.1] text-slate-100"
              : ""
          }`}
          style={
            isActive
              ? { backgroundColor: activeRowBg, color: activeRowText }
              : undefined
          }
          onClick={() => jumpToHistoryNode(node.id)}
          title={`${node.action} — ${node.description} (${node.branchName} @ ${node.timestamp})`}
        >
          {hasChildren ? (
            <button
              onClick={(e) => toggleCollapse(node.id, e)}
              className="w-3.5 h-3.5 flex items-center justify-center opacity-70 hover:opacity-100 shrink-0"
              title={isCollapsed ? "Expand branch" : "Collapse branch"}
            >
              {isCollapsed ? (
                <ChevronRight className="w-3 h-3" />
              ) : (
                <ChevronDown className="w-3 h-3" />
              )}
            </button>
          ) : (
            <span className="w-3.5 h-3.5 flex items-center justify-center shrink-0">
              <Circle
                className={`w-1.5 h-1.5 ${
                  isActive ? "fill-current" : "fill-current opacity-45"
                }`}
              />
            </span>
          )}

          <span className="text-[10.5px] font-medium tracking-tight truncate flex-1">
            {node.action}
          </span>

          {isBranchSplit && (
            <GitBranch
              className={`w-2.5 h-2.5 shrink-0 ${
                isActive ? "opacity-80" : isLightEffective ? "text-sky-700" : "text-sky-300"
              }`}
            />
          )}

          {!isActive && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                setCompareHistoryNodeId(node.id);
              }}
              className={`p-0.5 rounded transition-opacity shrink-0 ${
                compareHistoryNodeId === node.id
                  ? isLightEffective
                    ? "opacity-100 bg-sky-700 text-white"
                    : "opacity-100 bg-sky-400 text-slate-950"
                  : isLightEffective
                    ? "opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-slate-900/12"
                    : "opacity-0 group-hover:opacity-100 focus:opacity-100 hover:bg-white/18"
              }`}
              title={
                compareHistoryNodeId === node.id
                  ? "Stop comparing this branch in 3D"
                  : "Compare this branch as a 3D ghost overlay"
              }
            >
              <GitCompare className="w-2.5 h-2.5" />
            </button>
          )}

          <button
            onClick={(e) => {
              e.stopPropagation();
              setForkingNodeId(forkingNodeId === node.id ? null : node.id);
              setForkNameDraft(`edition-${branches.length + 1}`);
            }}
            className={`p-0.5 rounded opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity shrink-0 ${
              isActive
                ? "hover:bg-black/15"
                : isLightEffective
                  ? "hover:bg-slate-900/12"
                  : "hover:bg-white/18"
            }`}
            title="Fork a new branch instance from this moment"
          >
            <GitBranchPlus className="w-2.5 h-2.5" />
          </button>

          <span
            className={`text-[8px] font-bold tracking-[0.08em] uppercase shrink-0 ${
              isActive ? "opacity-75" : meta.color
            }`}
          >
            {meta.tag}
          </span>
        </div>

        {forkingNodeId === node.id && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              e.stopPropagation();
              forkBranchFromNode(node.id, forkNameDraft);
              setForkingNodeId(null);
              setForkNameDraft("");
            }}
            onClick={(e) => e.stopPropagation()}
            className="ml-4 mr-1 my-1 flex items-center gap-1"
          >
            <input
              type="text"
              autoFocus
              value={forkNameDraft}
              onChange={(e) => setForkNameDraft(e.target.value)}
              placeholder="Branch name..."
              className={`flex-1 min-w-0 px-1.5 py-0.5 rounded text-[9.5px] focus:outline-none ${
                isLightEffective
                  ? "bg-white border border-slate-900/18 text-slate-900"
                  : "bg-white/10 border border-white/20 text-white"
              }`}
            />
            <button
              type="submit"
              className={`px-1.5 py-0.5 rounded text-[8.5px] font-bold shrink-0 ${
                isLightEffective
                  ? "bg-slate-900 text-white"
                  : "bg-white text-slate-950"
              }`}
            >
              Fork
            </button>
          </form>
        )}

        {hasChildren && !isCollapsed && (
          <div
            className="ml-[10px] pl-2.5 border-l space-y-0.5 mt-0.5 relative"
            style={{ borderColor: branchBorder }}
          >
            {node.children.map((child) => {
              if (!nodeMatchesFilter(child)) return null;
              const childIsFork = child.branchName !== node.branchName;
              return (
                <div key={child.id} className="relative">
                  <span
                    className="pointer-events-none absolute -left-2.5 top-[10px] w-2 border-t"
                    style={{
                      borderColor: childIsFork
                        ? isLightEffective
                          ? "rgba(2,132,199,0.55)"
                          : "rgba(125,211,252,0.65)"
                        : branchBorder,
                    }}
                  />
                  {childIsFork && (
                    <div
                      className={`flex items-center gap-1 pl-1 pt-0.5 text-[8px] uppercase tracking-[0.12em] font-bold ${
                        isLightEffective ? "text-sky-700" : "text-sky-200"
                      }`}
                    >
                      <GitBranch className="w-2.5 h-2.5" />
                      <span>{child.branchName}</span>
                    </div>
                  )}
                  {renderNode(child, depth + 1)}
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  };

  const viewMode = design.displaySettings.viewMode;
  const activeStep = viewMode === "2.5d" ? "sculpt" : "vector";

  const pipelineActions = [
    { id: "preset", label: "Base", icon: Layers, active: false, onClick: () => setPresetModalOpen(true) },
    { id: "vector", label: "2D", icon: PenTool, active: activeStep === "vector", onClick: () => setViewMode("top") },
    { id: "sculpt", label: "3D", icon: Box, active: activeStep === "sculpt", onClick: () => setViewMode("2.5d") },
    { id: "carve", label: "Carve", icon: Type, active: isEngravingHudOpen, onClick: () => setEngravingHudOpen(!isEngravingHudOpen) },
    {
      id: "batch",
      label: batchQueue.length > 0 ? `Q:${batchQueue.length}` : "Batch",
      icon: LayoutGrid,
      active: false,
      onClick: () => setBatchModalOpen(true),
    },
    { id: "pdf", label: "PDF", icon: FileDown, active: false, onClick: () => setPdfModalOpen(true) },
  ];

  const iconBtnCls = isLightEffective
    ? "hover:bg-slate-900/10 text-slate-700 hover:text-slate-950"
    : "hover:bg-white/14 text-slate-200 hover:text-white";

  return (
    <aside
      ref={containerRef}
      id="action-history-tree-hud"
      aria-label="Action History Tree"
      style={{
        left: `${prefs.posX}px`,
        top: `${prefs.posY}px`,
      }}
      className={`fixed z-30 ${
        prefs.collapsed ? "w-auto" : "w-[238px]"
      } max-w-[calc(100vw-1rem)] max-h-[calc(100vh-6rem)] flex flex-col font-mono text-[11px] select-none`}
    >
      {/* Pure transparent / customizable floating panel (zero backdrop-filter over WebGL) */}
      <div
        style={surfaceStyle}
        className={`flex flex-col max-h-full px-2 py-1.5 rounded-xl transition-shadow duration-150 ${textStrong}`}
      >
        {/* Draggable Header Bar */}
        <div
          onPointerDown={startDrag}
          className={`flex items-center justify-between gap-1.5 cursor-grab active:cursor-grabbing ${
            prefs.collapsed ? "" : "pb-1.5 border-b"
          }`}
          style={prefs.collapsed ? undefined : hairlineStyle}
          title="Drag to reposition Action Tree"
        >
          <div className="flex items-center gap-1 min-w-0">
            <GripHorizontal className={`w-3 h-3 shrink-0 opacity-45`} />
            <GitBranch className="w-3 h-3 shrink-0 opacity-85" />
            <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] truncate">
              Action Tree
            </span>
            <span className={`text-[8.5px] tabular-nums shrink-0 ${textMuted}`}>
              {totalNodes}
            </span>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => setShowStyleMenu((v) => !v)}
              className={`p-1 rounded transition-colors ${iconBtnCls} ${
                showStyleMenu ? (isLightEffective ? "bg-slate-900/12" : "bg-white/15") : ""
              }`}
              title="Customize color & transparency"
            >
              <Palette className="w-3 h-3" />
            </button>
            {!prefs.collapsed && (
              <>
                <button
                  onClick={() => captureSnapshot()}
                  className={`p-1 rounded transition-colors ${iconBtnCls}`}
                  title="Pin Snapshot on Active Branch"
                >
                  <BookmarkPlus className="w-3 h-3" />
                </button>
                <button
                  onClick={resetToBaseNode}
                  className={`p-1 rounded transition-colors ${iconBtnCls}`}
                  title="Return to Root Base Spoon"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </>
            )}
            <button
              onClick={() => updatePrefs({ collapsed: !prefs.collapsed })}
              className={`p-1 rounded transition-colors ${iconBtnCls}`}
              title={prefs.collapsed ? "Expand Action Tree" : "Collapse Action Tree"}
            >
              {prefs.collapsed ? (
                <ChevronDown className="w-3 h-3" />
              ) : (
                <ChevronUp className="w-3 h-3" />
              )}
            </button>
            <button
              onClick={() => setHistoryTreeOpen(false)}
              className={`p-1 rounded transition-colors ${iconBtnCls}`}
              title="Hide Action Tree"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Customization Drawer (Window Tint Color, Transparency Level & Border) */}
        {showStyleMenu && (
          <div
            className="pt-1.5 pb-2 border-b space-y-2"
            style={hairlineStyle}
          >
            <div className="flex items-center justify-between gap-1">
              <span className={`text-[8.5px] uppercase tracking-wider font-bold ${textMuted}`}>
                Window Tint
              </span>
              <button
                onClick={() => updatePrefs({ posX: DEFAULT_PREFS.posX, posY: DEFAULT_PREFS.posY })}
                className={`text-[8px] uppercase font-bold underline opacity-75 hover:opacity-100 ${textMuted}`}
              >
                Reset Pos
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              {TINT_PRESETS.map((preset) => {
                const selected = prefs.tint === preset.id;
                return (
                  <button
                    key={preset.id}
                    onClick={() => updatePrefs({ tint: preset.id })}
                    title={preset.label}
                    style={{ background: preset.swatch }}
                    className={`w-5 h-5 rounded-full border transition-transform ${
                      selected
                        ? isLightEffective
                          ? "scale-110 border-slate-900 ring-1 ring-slate-900/40"
                          : "scale-110 border-white ring-1 ring-white/50"
                        : "border-black/20 hover:scale-105"
                    }`}
                  />
                );
              })}
            </div>

            <label className="block space-y-0.5">
              <div className={`flex justify-between text-[8.5px] ${textMuted}`}>
                <span className="uppercase tracking-wider font-bold">Transparency</span>
                <span className="tabular-nums font-bold">{100 - prefs.opacityPct}% clear</span>
              </div>
              <input
                type="range"
                min={0}
                max={92}
                step={2}
                value={prefs.opacityPct}
                onChange={(e) => updatePrefs({ opacityPct: parseInt(e.target.value, 10) })}
                className={`w-full h-1 cursor-pointer ${
                  isLightEffective ? "accent-slate-900" : "accent-white"
                }`}
              />
            </label>

            <div className="flex items-center justify-between text-[8.5px]">
              <button
                onClick={() => updatePrefs({ showBorder: !prefs.showBorder })}
                className={`px-2 py-0.5 rounded border text-[8.5px] uppercase font-bold transition-colors ${
                  prefs.showBorder
                    ? isLightEffective
                      ? "bg-slate-900 text-white border-slate-900"
                      : "bg-white text-slate-950 border-white"
                    : `${textMuted} border-current/25`
                }`}
              >
                {prefs.showBorder ? "Frame On" : "Frameless"}
              </button>
              <button
                onClick={() => updatePrefs({ opacityPct: 0, showBorder: false, tint: "clear" })}
                className={`px-2 py-0.5 rounded text-[8.5px] uppercase font-bold ${textMuted} hover:opacity-100`}
              >
                Pure Float
              </button>
            </div>
          </div>
        )}

        {/* Collapsible Tree Content */}
        {!prefs.collapsed && (
          <>
            {branches.length > 1 && (
              <div className="flex items-center gap-1 flex-wrap pt-1.5 pb-0.5">
                <button
                  onClick={() => setBranchFilter("all")}
                  className={`px-1.5 py-0.5 text-[8px] uppercase tracking-wider font-bold rounded transition-colors ${
                    branchFilter === "all"
                      ? isLightEffective
                        ? "bg-slate-900 text-white"
                        : "bg-white/95 text-slate-950"
                      : textMuted
                  }`}
                >
                  all
                </button>
                {branches.map((b) => (
                  <button
                    key={b}
                    onClick={() => setBranchFilter(b)}
                    className={`px-1.5 py-0.5 text-[8px] uppercase tracking-wider font-bold rounded transition-colors ${
                      branchFilter === b
                        ? isLightEffective
                          ? "bg-sky-700 text-white"
                          : "bg-sky-300 text-slate-950"
                        : textMuted
                    }`}
                  >
                    {b}
                  </button>
                ))}
              </div>
            )}

            {compareHistoryNodeId && (() => {
              const cmpNode = historyEntries.find((e) => e.id === compareHistoryNodeId);
              if (!cmpNode) return null;
              return (
                <div
                  className={`mt-1.5 px-1.5 py-1 rounded-lg flex items-center justify-between gap-1 text-[8.5px] ${
                    isLightEffective
                      ? "bg-sky-700/10 text-sky-900"
                      : "bg-sky-400/15 text-sky-100"
                  }`}
                >
                  <span className="truncate font-semibold min-w-0">
                    Cmp: {cmpNode.action}
                  </span>
                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      onClick={() => setCompareMode("overlay")}
                      className={`px-1 py-0.5 rounded text-[7.5px] font-bold uppercase ${
                        compareMode === "overlay"
                          ? isLightEffective
                            ? "bg-sky-700 text-white"
                            : "bg-sky-300 text-slate-950"
                          : "opacity-70 hover:opacity-100"
                      }`}
                    >
                      Ovl
                    </button>
                    <button
                      onClick={() => setCompareMode("side_by_side")}
                      className={`px-1 py-0.5 rounded text-[7.5px] font-bold uppercase ${
                        compareMode === "side_by_side"
                          ? isLightEffective
                            ? "bg-sky-700 text-white"
                            : "bg-sky-300 text-slate-950"
                          : "opacity-70 hover:opacity-100"
                      }`}
                    >
                      Side
                    </button>
                    <button
                      onClick={() => setCompareHistoryNodeId(null)}
                      className="p-0.5 rounded opacity-70 hover:opacity-100"
                      title="Clear comparison"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </div>
                </div>
              );
            })()}

            <div className="overflow-y-auto pr-0.5 py-1.5 space-y-0.5 max-h-[46vh]">
              <button
                onClick={() => setBaseExpanded((v) => !v)}
                className={`w-full flex items-center gap-1.5 px-1 py-0.5 rounded text-left transition-colors ${
                  isLightEffective ? "hover:bg-slate-900/[0.06]" : "hover:bg-white/[0.1]"
                }`}
              >
                {baseExpanded ? (
                  <FolderOpen className="w-3.5 h-3.5 shrink-0 opacity-85" />
                ) : (
                  <Folder className="w-3.5 h-3.5 shrink-0 opacity-85" />
                )}
                <span className="text-[9px] font-bold uppercase tracking-[0.12em] truncate flex-1">
                  Root / Base Spoon
                </span>
              </button>

              {baseExpanded && (
                <div
                  className="ml-2 pl-2 border-l space-y-0.5 mt-0.5"
                  style={{ borderColor: `rgba(${borderRgb}, 0.22)` }}
                >
                  {roots.map((rootNode) => renderNode(rootNode, 0))}
                </div>
              )}
            </div>

            <div
              className="pt-1.5 mt-0.5 border-t flex items-center justify-between gap-0.5"
              style={hairlineStyle}
            >
              {pipelineActions.map((step) => {
                const Icon = step.icon;
                return (
                  <button
                    key={step.id}
                    onClick={step.onClick}
                    className={`flex-1 py-1 px-0.5 rounded flex flex-col items-center gap-0.5 transition-colors ${
                      step.active
                        ? isLightEffective
                          ? "bg-slate-900 text-white"
                          : "bg-white/95 text-slate-950"
                        : isLightEffective
                        ? "text-slate-700 hover:text-slate-950 hover:bg-slate-900/[0.06]"
                        : "text-slate-200 hover:text-white hover:bg-white/[0.1]"
                    }`}
                    title={`Pipeline step: ${step.label}`}
                  >
                    <Icon className="w-3 h-3" />
                    <span className="text-[7.5px] font-bold uppercase tracking-wider leading-none">
                      {step.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>
    </aside>
  );
};
