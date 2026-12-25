import React, { useState } from "react";
import { Box, FileDown, Layers, Package, X, Check } from "lucide-react";
import { ExportMeshStats } from "../../export/mesh3DExportEngine";
import { SpoonFabricationMetrics } from "../../analysis/spoonFabricationMetrics";
import { HankinsonGrainStrength } from "../../geometry/grainFlow3D";

interface Export3DShopPackModalProps {
  projectName: string;
  meshStats: ExportMeshStats;
  fabMetrics: SpoonFabricationMetrics;
  grainStrength: HankinsonGrainStrength;
  hasPatternRelief: boolean;
  isLightStage: boolean;
  isWarmMineral: boolean;
  onExportStl: () => void;
  onExportObj: (includeRelief: boolean) => void;
  onExport3mf: () => Promise<void>;
  onExportShopPack: (includeRelief: boolean) => Promise<void>;
  onExportTechnicalPdf?: () => void;
  onClose: () => void;
}

export const Export3DShopPackModal: React.FC<Export3DShopPackModalProps> = ({
  projectName,
  meshStats,
  fabMetrics,
  grainStrength,
  hasPatternRelief,
  isLightStage,
  isWarmMineral,
  onExportStl,
  onExportObj,
  onExport3mf,
  onExportShopPack,
  onExportTechnicalPdf,
  onClose,
}) => {
  const [includeRelief, setIncludeRelief] = useState(hasPatternRelief);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [doneKey, setDoneKey] = useState<string | null>(null);

  const runAction = async (key: string, fn: () => void | Promise<void>) => {
    setBusyKey(key);
    try {
      await fn();
      setDoneKey(key);
      window.setTimeout(() => setDoneKey((cur) => (cur === key ? null : cur)), 1800);
    } finally {
      setBusyKey(null);
    }
  };

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/95 border border-[#3b312d]/16 text-[#2d2522] shadow-[0_14px_40px_rgba(59,49,45,0.14)]"
      : "bg-white/94 border border-slate-900/14 text-slate-900 shadow-[0_14px_40px_rgba(15,23,42,0.14)]"
    : "bg-[#0d1524]/94 border border-white/20 text-white shadow-[0_16px_44px_rgba(0,0,0,0.52)]";

  const hairline = isLightStage
    ? isWarmMineral
      ? "border-[#3b312d]/12"
      : "border-slate-900/10"
    : "border-white/15";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-slate-300/80";

  const btnCls = isLightStage
    ? isWarmMineral
      ? "bg-white/80 hover:bg-white border border-[#3b312d]/14 text-[#2d2522]"
      : "bg-slate-50 hover:bg-white border border-slate-900/12 text-slate-900"
    : "bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-white";

  const primaryCls = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d] hover:bg-[#2a221f] text-[#faf7f4] border border-[#3b312d]"
      : "bg-slate-900 hover:bg-slate-800 text-white border border-slate-900"
    : "bg-white hover:bg-slate-100 text-slate-950 border border-white";

  return (
    <aside
      aria-label="Export 3D Mesh and CNC Shop Pack"
      className={`fixed right-3 top-[56px] z-30 w-[332px] max-w-[calc(100vw-1.5rem)] rounded-xl p-3.5 font-mono text-[10px] space-y-3 select-none ${panelCls}`}
    >
      {/* Header */}
      <div className={`flex items-start justify-between gap-2 pb-2 border-b ${hairline}`}>
        <div>
          <div className="text-[10.5px] font-bold uppercase tracking-[0.14em]">
            Export 3D &amp; Shop Pack
          </div>
          <div className={`text-[9px] truncate ${muted}`}>
            {projectName} · mm · Z-Up CAD Frame
          </div>
        </div>
        <button
          onClick={onClose}
          className={`p-1 rounded transition-colors ${
            isLightStage ? "hover:bg-black/8" : "hover:bg-white/12"
          }`}
          title="Close export panel"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Live Geometry & Fabrication Snapshot */}
      <div className={`grid grid-cols-3 gap-x-2 gap-y-1.5 pb-2 border-b tabular-nums ${hairline}`}>
        <div>
          <div className={`text-[8px] uppercase ${muted}`}>Triangles</div>
          <div className="text-[11px] font-bold">{meshStats.triangles.toLocaleString()}</div>
        </div>
        <div>
          <div className={`text-[8px] uppercase ${muted}`}>Volume</div>
          <div className="text-[11px] font-bold">{fabMetrics.volumeCm3} cm³</div>
        </div>
        <div>
          <div className={`text-[8px] uppercase ${muted}`}>Mass</div>
          <div className="text-[11px] font-bold">{fabMetrics.massGrams} g</div>
        </div>
        <div className="col-span-2">
          <div className={`text-[8px] uppercase ${muted}`}>Span (L × W × H)</div>
          <div className="text-[10.5px] font-bold">
            {meshStats.bboxMm.l} × {meshStats.bboxMm.w} × {meshStats.bboxMm.h} mm
          </div>
        </div>
        <div>
          <div className={`text-[8px] uppercase ${muted}`}>Grain MOR</div>
          <div className="text-[10.5px] font-bold">{Math.round(grainStrength.retentionPct)}%</div>
        </div>
      </div>

      {/* Optional Relief Mesh Inclusion Toggle */}
      <label className="flex items-center justify-between gap-2 cursor-pointer text-[9.5px]">
        <span className="flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 opacity-70" />
          <span>Include 3D pattern relief (OBJ / ZIP)</span>
        </span>
        <input
          type="checkbox"
          checked={includeRelief}
          onChange={(e) => setIncludeRelief(e.target.checked)}
          className={isWarmMineral ? "accent-[#3b312d]" : isLightStage ? "accent-slate-900" : "accent-white"}
        />
      </label>

      {/* Format Buttons */}
      <div className="space-y-1.5">
        <button
          onClick={() => runAction("stl", onExportStl)}
          disabled={busyKey !== null}
          className={`w-full rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${btnCls}`}
        >
          <div className="flex items-center gap-2 text-left">
            <Box className="w-3.5 h-3.5 shrink-0" />
            <div>
              <div className="font-bold text-[10px]">Binary STL (.stl)</div>
              <div className={`text-[8.5px] font-sans ${muted}`}>
                Watertight mesh for CAM &amp; 3D printing
              </div>
            </div>
          </div>
          {doneKey === "stl" ? (
            <Check className="w-3.5 h-3.5 text-emerald-500" />
          ) : (
            <FileDown className="w-3.5 h-3.5 opacity-65" />
          )}
        </button>

        <button
          onClick={() => runAction("obj", () => onExportObj(includeRelief))}
          disabled={busyKey !== null}
          className={`w-full rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${btnCls}`}
        >
          <div className="flex items-center gap-2 text-left">
            <Layers className="w-3.5 h-3.5 shrink-0" />
            <div>
              <div className="font-bold text-[10px]">Wavefront OBJ (.obj)</div>
              <div className={`text-[8.5px] font-sans ${muted}`}>
                Welded normals, UVs &amp; optional relief layer
              </div>
            </div>
          </div>
          {doneKey === "obj" ? (
            <Check className="w-3.5 h-3.5 text-emerald-500" />
          ) : (
            <FileDown className="w-3.5 h-3.5 opacity-65" />
          )}
        </button>

        <button
          onClick={() => runAction("3mf", onExport3mf)}
          disabled={busyKey !== null}
          className={`w-full rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${btnCls}`}
        >
          <div className="flex items-center gap-2 text-left">
            <Box className="w-3.5 h-3.5 shrink-0" />
            <div>
              <div className="font-bold text-[10px]">3MF Archive (.3mf)</div>
              <div className={`text-[8.5px] font-sans ${muted}`}>
                PrusaSlicer / Bambu / Fusion w/ wood color
              </div>
            </div>
          </div>
          {doneKey === "3mf" ? (
            <Check className="w-3.5 h-3.5 text-emerald-500" />
          ) : (
            <FileDown className="w-3.5 h-3.5 opacity-65" />
          )}
        </button>

        <button
          onClick={() => runAction("zip", () => onExportShopPack(includeRelief))}
          disabled={busyKey !== null}
          className={`w-full rounded-lg px-2.5 py-2.5 flex items-center justify-between gap-2 transition-colors ${primaryCls}`}
        >
          <div className="flex items-center gap-2 text-left">
            <Package className="w-4 h-4 shrink-0" />
            <div>
              <div className="font-bold text-[10.5px]">CNC Shop Pack (.zip)</div>
              <div className="text-[8.5px] font-sans opacity-80">
                STL + OBJ + 3MF + Seq A/B .nc + SVG/DXF + Setup Sheet
              </div>
            </div>
          </div>
          {doneKey === "zip" ? (
            <Check className="w-4 h-4 text-emerald-400" />
          ) : (
            <span className="text-[8.5px] uppercase font-bold">
              {busyKey === "zip" ? "..." : "ZIP"}
            </span>
          )}
        </button>

        {onExportTechnicalPdf && (
          <button
            onClick={() => runAction("pdf", onExportTechnicalPdf)}
            disabled={busyKey !== null}
            className={`w-full rounded-lg px-2.5 py-2 flex items-center justify-between gap-2 transition-colors ${btnCls}`}
          >
            <div className="flex items-center gap-2 text-left">
              <FileDown className="w-3.5 h-3.5 shrink-0" />
              <div>
                <div className="font-bold text-[10px]">Technical Engineering PDF (.pdf)</div>
                <div className={`text-[8.5px] font-sans ${muted}`}>
                  4-page annotated views, bending/Pareto graphs &amp; CNC sheet
                </div>
              </div>
            </div>
            {doneKey === "pdf" ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <span className="text-[8.5px] uppercase font-bold opacity-70">PDF</span>
            )}
          </button>
        )}
      </div>
    </aside>
  );
};
