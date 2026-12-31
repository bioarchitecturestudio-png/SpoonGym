import React, { useState } from "react";
import { ChevronRight, ChevronDown, X, Compass, CheckCircle2 } from "lucide-react";
import { useDesignStore } from "../../state/useDesignStore";

export const PipelineHintHelper: React.FC = () => {
  const {
    design,
    isPipelineHelperOpen,
    setPipelineHelperOpen,
    setViewMode,
    setPdfModalOpen,
    setExportModalOpen,
    requestPipelineJump,
  } = useDesignStore();

  const [collapsed, setCollapsed] = useState(false);

  if (!isPipelineHelperOpen) return null;

  const steps = [
    {
      num: "01",
      title: "Stock & L-Clamps",
      hint: "Block or bark branch + 12/18mm clamps",
      done: Boolean(design.manufacturingMetadata?.boundingBox?.length),
      action: () => requestPipelineJump("stock"),
    },
    {
      num: "02",
      title: "Vector 2D Profile",
      hint: "Edit Top & Front Bézier synced to 3D",
      done: design.topGeometry.points.length >= 4 && design.frontGeometry.points.length >= 4,
      action: () => setViewMode(design.displaySettings.viewMode === "top" ? "front" : "top"),
    },
    {
      num: "03",
      title: "3D Sculpt & Lines",
      hint: "Quad Catmull-Clark + line textures",
      done: design.displaySettings.viewMode === "2.5d",
      action: () => requestPipelineJump("sculpt"),
    },
    {
      num: "04",
      title: "Simulate & Optimize",
      hint: "Stress FEA, grain angle & mass tuning",
      done: Boolean(design.parameters.surfacePattern?.enabled),
      action: () => requestPipelineJump("sim"),
    },
    {
      num: "05",
      title: "Mach3 CAM & Screws",
      hint: "Toolpaths, screw clearance & .tap",
      done: false,
      action: () => requestPipelineJump("cam"),
    },
    {
      num: "06",
      title: "Full Export Pack",
      hint: ".stl, 2 diagrams, G-code, PDF & .zip",
      done: false,
      action: () => setExportModalOpen(true),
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
