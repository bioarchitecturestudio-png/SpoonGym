import React, { useEffect, useMemo, useState } from "react";
import {
  Folder,
  FolderOpen,
  GitBranch,
  BookmarkPlus,
  RotateCcw,
  ChevronRight,
  ChevronDown,
  X,
  Box,
  PenTool,
  FileDown,
  Sliders,
  Layers,
  Circle,
} from "lucide-react";
import {
  useDesignStore,
  DesignHistoryEntry,
  HistoryCategory,
} from "../../state/useDesignStore";

interface TreeNode extends DesignHistoryEntry {
  children: TreeNode[];
}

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
  preset: { tag: "PROJ", color: "text-emerald-700" },
  vector: { tag: "VEC", color: "text-sky-700" },
  pattern: { tag: "PAT", color: "text-amber-700" },
  sculpt: { tag: "3D", color: "text-slate-800" },
  concavity: { tag: "CAV", color: "text-indigo-700" },
  ai: { tag: "AI", color: "text-teal-700" },
  snapshot: { tag: "PIN", color: "text-slate-600" },
};

function getBranchBorder(branchName: string, isLight: boolean): string {
  if (isLight) {
    return branchName === "main" ? "border-slate-900/20" : "border-sky-600/40";
  }
  return branchName === "main" ? "border-white/25" : "border-sky-300/45";
}

export const ActionHistoryTreeHUD: React.FC = () => {
  const {
    historyEntries,
    activeHistoryNodeId,
    isHistoryTreeOpen,
    design,
    jumpToHistoryNode,
    resetToBaseNode,
    captureSnapshot,
    setHistoryTreeOpen,
    setPresetModalOpen,
    setViewMode,
    setAssistantModalOpen,
    setPdfModalOpen,
  } = useDesignStore();

  const [baseExpanded, setBaseExpanded] = useState(true);
  const [branchFilter, setBranchFilter] = useState<string>("all");
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [isLight, setIsLight] = useState<boolean>(() => {
    if (typeof document === "undefined") return true;
    return document.documentElement.dataset.studioPolarity !== "dark";
  });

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

  const categoryMeta = isLightEffective ? CATEGORY_META_LIGHT : CATEGORY_META_DARK;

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
    const borderClass = getBranchBorder(node.branchName, isLightEffective);

    const rowStyle = isActive
      ? isLightEffective
        ? "bg-slate-900 text-white"
        : "bg-white/95 text-slate-950"
      : isLightEffective
      ? "hover:bg-slate-900/[0.06] text-slate-800 hover:text-slate-950"
      : "hover:bg-white/[0.09] text-slate-100 hover:text-white";

    return (
      <div key={node.id} className="relative select-none">
        <div
          className={`group flex items-center gap-1.5 pl-1 pr-1.5 py-1 rounded transition-colors cursor-pointer ${rowStyle}`}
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
                  isActive ? "fill-current" : "fill-current opacity-40"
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

          <span
            className={`text-[8.5px] font-bold tracking-[0.08em] uppercase shrink-0 ${
              isActive ? "opacity-75" : meta.color
            }`}
          >
            {meta.tag}
          </span>
        </div>

        {hasChildren && !isCollapsed && (
          <div className={`ml-[10px] pl-2.5 border-l ${borderClass} space-y-0.5 mt-0.5 relative`}>
            {node.children.map((child) => {
              if (!nodeMatchesFilter(child)) return null;
              const childIsFork = child.branchName !== node.branchName;
              return (
                <div key={child.id} className="relative">
                  <span
                    className={`pointer-events-none absolute -left-2.5 top-[11px] w-2 border-t ${
                      childIsFork
                        ? isLightEffective
                          ? "border-sky-600/55"
                          : "border-sky-300/65"
                        : borderClass
                    }`}
                  />
                  {childIsFork && (
                    <div
                      className={`flex items-center gap-1 pl-1 pt-0.5 text-[8.5px] uppercase tracking-[0.12em] font-bold ${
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
    { id: "tree", label: "Tree", icon: Sliders, active: false, onClick: () => setAssistantModalOpen(true) },
    { id: "pdf", label: "PDF", icon: FileDown, active: false, onClick: () => setPdfModalOpen(true) },
  ];

  const shellClass = isLightEffective
    ? "bg-white/70 border border-slate-900/12 text-slate-900 shadow-[0_8px_28px_rgba(15,23,42,0.06)]"
    : "bg-white/[0.07] border border-white/18 text-white shadow-[0_10px_30px_rgba(0,0,0,0.35)]";

  const hairlineClass = isLightEffective ? "border-slate-900/10" : "border-white/15";
  const mutedText = isLightEffective ? "text-slate-500" : "text-slate-300/75";

  return (
    <aside
      id="action-history-tree-hud"
      aria-label="Action History Tree"
      className="fixed left-3 top-14 z-30 w-58 max-w-[calc(100vw-1.5rem)] max-h-[calc(100vh-8.5rem)] flex flex-col font-mono text-[11px] pointer-events-none select-none"
    >
      {/* Hyper-white transparent floating glass panel (NO backdrop-blur over WebGL) */}
      <div className={`pointer-events-auto flex flex-col max-h-full px-2 py-2 rounded-xl transition-colors duration-200 ${shellClass}`}>
        <div className={`flex items-center justify-between gap-1 pb-1.5 border-b ${hairlineClass}`}>
          <div className="flex items-center gap-1.5 min-w-0">
            <GitBranch className="w-3.5 h-3.5 shrink-0 opacity-80" />
            <span className="text-[9.5px] font-bold uppercase tracking-[0.14em] truncate">
              Action Tree
            </span>
            <span className={`text-[9px] tabular-nums shrink-0 ${mutedText}`}>
              {totalNodes}
            </span>
          </div>
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={() => captureSnapshot()}
              className={`p-1 rounded transition-colors ${
                isLightEffective ? "hover:bg-slate-900/8 text-slate-700" : "hover:bg-white/12 text-slate-200"
              }`}
              title="Pin Snapshot on Active Branch"
            >
              <BookmarkPlus className="w-3 h-3" />
            </button>
            <button
              onClick={resetToBaseNode}
              className={`p-1 rounded transition-colors ${
                isLightEffective ? "hover:bg-slate-900/8 text-slate-700" : "hover:bg-white/12 text-slate-200"
              }`}
              title="Return to Root Base Spoon"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
            <button
              onClick={() => setHistoryTreeOpen(false)}
              className={`p-1 rounded transition-colors ${
                isLightEffective ? "hover:bg-slate-900/8 text-slate-500" : "hover:bg-white/12 text-slate-300"
              }`}
              title="Hide Action Tree"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>

        {branches.length > 1 && (
          <div className="flex items-center gap-1 flex-wrap pt-1.5 pb-1">
            <button
              onClick={() => setBranchFilter("all")}
              className={`px-1.5 py-0.5 text-[8.5px] uppercase tracking-wider font-bold rounded transition-colors ${
                branchFilter === "all"
                  ? isLightEffective
                    ? "bg-slate-900 text-white"
                    : "bg-white/95 text-slate-950"
                  : mutedText
              }`}
            >
              all
            </button>
            {branches.map((b) => (
              <button
                key={b}
                onClick={() => setBranchFilter(b)}
                className={`px-1.5 py-0.5 text-[8.5px] uppercase tracking-wider font-bold rounded transition-colors ${
                  branchFilter === b
                    ? isLightEffective
                      ? "bg-sky-700 text-white"
                      : "bg-sky-300 text-slate-950"
                    : mutedText
                }`}
              >
                {b}
              </button>
            ))}
          </div>
        )}

        <div className="overflow-y-auto pr-0.5 py-1.5 space-y-0.5 max-h-[46vh]">
          <button
            onClick={() => setBaseExpanded((v) => !v)}
            className={`w-full flex items-center gap-1.5 px-1 py-1 rounded text-left transition-colors ${
              isLightEffective ? "hover:bg-slate-900/[0.05]" : "hover:bg-white/[0.08]"
            }`}
          >
            {baseExpanded ? (
              <FolderOpen className="w-3.5 h-3.5 shrink-0 opacity-80" />
            ) : (
              <Folder className="w-3.5 h-3.5 shrink-0 opacity-80" />
            )}
            <span className="text-[9.5px] font-bold uppercase tracking-[0.12em] truncate flex-1">
              Root / Base Spoon
            </span>
          </button>

          {baseExpanded && (
            <div className={`ml-2 pl-2 border-l ${hairlineClass} space-y-0.5 mt-0.5`}>
              {roots.map((rootNode) => renderNode(rootNode, 0))}
            </div>
          )}
        </div>

        <div className={`pt-1.5 mt-0.5 border-t ${hairlineClass} flex items-center justify-between gap-0.5`}>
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
                    ? "text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.06]"
                    : "text-slate-300/85 hover:text-white hover:bg-white/[0.09]"
                }`}
                title={`Pipeline step: ${step.label}`}
              >
                <Icon className="w-3 h-3" />
                <span className="text-[8px] font-bold uppercase tracking-wider leading-none">
                  {step.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
};
