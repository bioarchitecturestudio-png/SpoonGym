import React, { useState } from "react";
import { ChevronRight, ChevronDown, X, Compass, CheckCircle2 } from "lucide-react";
import { useDesignStore } from "../../state/useDesignStore";

export const PipelineHintHelper: React.FC = () => {
  const {
    design,
    isPipelineHelperOpen,
    setPipelineHelperOpen,
    setPresetModalOpen,
    setLibraryModalOpen,
    setViewMode,
    setAssistantModalOpen,
    setPdfModalOpen,
    setExportModalOpen,
  } = useDesignStore();

  const [collapsed, setCollapsed] = useState(false);

  if (!isPipelineHelperOpen) return null;

  const steps = [
    {
      num: "01",
      title: "Generate Project",
      hint: "Pick a base spoon preset or blank",
      done: Boolean(design.presetId),
      action: () => setPresetModalOpen(true),
    },
    {
      num: "02",
      title: "Add Base Features",
      hint: "Preselect dims, bowl depth, wood",
      done: design.version >= 1 && design.parameters.overallLength > 0,
      action: () => setViewMode("top"),
    },
    {
      num: "03",
      title: "Load / Edit Saved",
      hint: "Open saved library or tune 2D handles",
      done: design.status === "CUSTOMIZED" || design.status === "VALIDATED",
      action: () => setLibraryModalOpen(true),
    },
    {
      num: "04",
      title: "Review Tools",
      hint: "Check concavity, stress & dimensions",
      done: Boolean(design.parameters.spoonConcavity?.enabled),
      action: () => setViewMode("front"),
    },
    {
      num: "05",
      title: "Parametric Generator",
      hint: "Decision tree, parallel & growth vectors",
      done: Boolean(design.parameters.surfacePattern?.enabled),
      action: () => setAssistantModalOpen(true),
    },
    {
      num: "06",
      title: "3D Sculpt & Planes",
      hint: "Pull, push, pinch & trim in 3D view",
      done: design.displaySettings.viewMode === "2.5d",
      action: () => setViewMode("2.5d"),
    },
    {
      num: "07",
      title: "CNC Vectors & PDF",
      hint: "Double-sequence SVG/DXF + seeded PDF",
      done: false,
      action: () => setPdfModalOpen(true),
    },
  ];

  return (
    <div
      id="pipeline-hint-helper"
      className="fixed left-3 bottom-20 z-[60] w-60 bg-[#070B12]/94 border border-cyan-500/30 rounded-lg shadow-2xl font-mono overflow-hidden"
    >
      <div className="flex items-center justify-between px-3 py-2 bg-[#0A101B] border-b border-slate-800">
        <button
          onClick={() => setCollapsed((c) => !c)}
          className="flex items-center gap-1.5 text-[10px] font-bold tracking-[0.14em] text-cyan-300 uppercase"
        >
          <Compass className="w-3.5 h-3.5" />
          <span>Workflow Pipeline</span>
          {collapsed ? <ChevronRight className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </button>
        <button
          onClick={() => setPipelineHelperOpen(false)}
          className="text-slate-500 hover:text-white p-0.5"
          title="Hide Pipeline Guide"
        >
          <X className="w-3 h-3" />
        </button>
      </div>

      {!collapsed && (
        <div className="divide-y divide-slate-800/70">
          {steps.map((s) => (
            <button
              key={s.num}
              onClick={s.action}
              className="w-full px-3 py-2 text-left hover:bg-cyan-500/10 transition-colors flex items-start gap-2.5 group"
            >
              <span
                className={`text-[10px] font-bold tabular-nums mt-0.5 ${
                  s.done ? "text-emerald-400" : "text-cyan-400"
                }`}
              >
                {s.num}
              </span>
              <div className="min-w-0 flex-1">
                <div className="text-[11px] font-bold text-slate-100 group-hover:text-cyan-300 flex items-center justify-between">
                  <span className="truncate">{s.title}</span>
                  {s.done && <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />}
                </div>
                <div className="text-[10px] text-slate-400 font-sans truncate">{s.hint}</div>
              </div>
            </button>
          ))}
          <div className="px-3 py-1.5 bg-[#05080F] flex items-center justify-between">
            <button
              onClick={() => setExportModalOpen(true)}
              className="text-[10px] text-slate-400 hover:text-cyan-300 uppercase font-bold"
            >
              All Exports →
            </button>
            <button
              onClick={() => setPdfModalOpen(true)}
              className="text-[10px] text-amber-300 hover:text-amber-200 uppercase font-bold"
            >
              Seed PDF
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
