import React, { useMemo, useState } from "react";
import { X, Dices, FileDown, Check, Layers, ArrowRight } from "lucide-react";
import { useDesignStore } from "../../state/useDesignStore";
import {
  downloadProceduralSelectionPdf,
  generateProceduralVariants,
  ProceduralVariant,
} from "../../export/proceduralPdfGenerator";
import { polylineToSvgD } from "../../geometry/surfacePatternEngine";
import {
  downloadCncDoubleSequenceDxf,
  downloadCncDoubleSequenceSvg,
} from "../../export/exportEngine";

export const ProceduralPdfModal: React.FC = () => {
  const {
    design,
    isPdfModalOpen,
    setPdfModalOpen,
    updateParametersBatch,
    setSaveToastMessage,
  } = useDesignStore();

  const [seed, setSeed] = useState<number>(design.parameters.surfacePattern?.seed ?? 4072);
  const [selectedIds, setSelectedIds] = useState<Record<number, boolean>>({
    1: true,
    2: true,
    3: true,
    4: false,
    5: false,
    6: true,
  });

  const variants = useMemo(() => {
    if (!isPdfModalOpen) return [];
    return generateProceduralVariants(design, seed);
  }, [design, seed, isPdfModalOpen]);

  if (!isPdfModalOpen) return null;

  const selectedVariants = variants.filter((v) => selectedIds[v.index]);

  const toggleSelect = (idx: number) => {
    setSelectedIds((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const applyVariant = (v: ProceduralVariant) => {
    updateParametersBatch({
      ...v.parameters,
      surfacePattern: v.patternConfig,
    });
    setSaveToastMessage(`Applied ${v.label} (Seed #${v.seed})`);
  };

  const handleDownloadPdf = () => {
    if (selectedVariants.length === 0) return;
    downloadProceduralSelectionPdf(design, seed, selectedVariants);
    setSaveToastMessage(`Downloaded PDF with ${selectedVariants.length} procedural outputs`);
  };

  const randomizeSeed = () => {
    setSeed(Math.floor(1000 + Math.random() * 89999));
  };

  return (
    <div className="fixed inset-0 z-[100050] bg-black/80 flex items-center justify-center p-4 font-mono">
      <div className="w-full max-w-5xl max-h-[90vh] bg-[#070B12] border border-cyan-500/35 rounded-xl flex flex-col overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#0A101B] border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-sm font-bold tracking-[0.14em] text-cyan-300 uppercase">
              Procedural Output Sheet &amp; PDF Generator
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5 font-sans">
              Control the deterministic seed, select variants, and export double-sequence 3-axis CNC vector plates.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {/* Seed Control */}
            <div className="flex items-center gap-1.5 bg-[#05080F] border border-slate-700 rounded-lg px-2 py-1">
              <span className="text-[10px] text-slate-400 uppercase">SEED</span>
              <button
                onClick={() => setSeed((s) => Math.max(1, s - 1))}
                className="px-1.5 text-slate-300 hover:text-cyan-300 text-xs"
                title="Previous seed"
              >
                −
              </button>
              <input
                type="number"
                value={seed}
                onChange={(e) => setSeed(Math.max(1, parseInt(e.target.value, 10) || 1))}
                className="w-20 bg-transparent text-center text-xs font-bold text-amber-300 focus:outline-none tabular-nums"
              />
              <button
                onClick={() => setSeed((s) => s + 1)}
                className="px-1.5 text-slate-300 hover:text-cyan-300 text-xs"
                title="Next seed"
              >
                +
              </button>
              <button
                onClick={randomizeSeed}
                className="ml-1 p-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/30"
                title="Randomize Seed"
              >
                <Dices className="w-3.5 h-3.5" />
              </button>
            </div>

            <button
              onClick={() => setPdfModalOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
              aria-label="Close"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Variant Selection Grid */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {variants.map((v) => {
            const isSelected = Boolean(selectedIds[v.index]);
            const { blockBounds, contour2D, polylines2D, registrationPins } = v.patternResult;
            const vb = `${blockBounds.minX - 6} ${blockBounds.minY - 6} ${blockBounds.width + 12} ${blockBounds.height + 12}`;

            return (
              <div
                key={v.id}
                className={`rounded-lg border transition-colors overflow-hidden flex flex-col bg-[#0B101B] ${
                  isSelected
                    ? "border-cyan-400/70"
                    : "border-slate-800 hover:border-slate-700"
                }`}
              >
                {/* Live Technical SVG Vector Preview */}
                <button
                  onClick={() => toggleSelect(v.index)}
                  className="relative w-full aspect-[16/9] bg-[#05080F] border-b border-slate-800/80 p-2 text-left"
                >
                  <svg viewBox={vb} className="w-full h-full">
                    <rect
                      x={blockBounds.minX}
                      y={blockBounds.minY}
                      width={blockBounds.width}
                      height={blockBounds.height}
                      fill="none"
                      stroke="#334155"
                      strokeWidth="0.6"
                      strokeDasharray="3,2"
                    />
                    {registrationPins.map((p) => (
                      <circle
                        key={p.label}
                        cx={p.x}
                        cy={p.y}
                        r={p.r}
                        fill="none"
                        stroke="#ef4444"
                        strokeWidth="0.7"
                      />
                    ))}
                    {polylines2D.map((pl, idx) => (
                      <path
                        key={idx}
                        d={polylineToSvgD(pl.points, pl.closed)}
                        fill="none"
                        stroke={pl.kind === "parallel" ? "#22d3ee" : "#f59e0b"}
                        strokeWidth={pl.kind === "parallel" ? "0.55" : "0.85"}
                        opacity={pl.kind === "parallel" ? 0.8 : 0.95}
                      />
                    ))}
                    <path
                      d={polylineToSvgD(contour2D, true)}
                      fill="none"
                      stroke="#f8fafc"
                      strokeWidth="1.2"
                    />
                  </svg>

                  <div
                    className={`absolute top-2 right-2 w-5 h-5 rounded flex items-center justify-center border ${
                      isSelected
                        ? "bg-cyan-400 border-cyan-300 text-slate-950"
                        : "bg-slate-900/90 border-slate-600 text-transparent"
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </div>
                </button>

                {/* Metadata & Actions */}
                <div className="p-3 space-y-2 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-100">{v.label}</span>
                      <span className="text-[10px] text-amber-300 tabular-nums">#{v.seed}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 font-sans mt-0.5">{v.subtitle}</p>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-2 border-t border-slate-800/80 tabular-nums">
                    <span>
                      {v.parameters.overallLength}×{v.parameters.bowlWidth}×{v.parameters.bowlDepth}mm
                    </span>
                    <span className="text-cyan-400">{v.patternResult.stats.parallelCount}L · {v.patternResult.stats.growthNodeCount}N</span>
                  </div>

                  <div className="flex gap-1.5 pt-1">
                    <button
                      onClick={() => toggleSelect(v.index)}
                      className={`flex-1 py-1.5 rounded text-[10px] font-bold border transition-colors ${
                        isSelected
                          ? "bg-cyan-500/15 border-cyan-500/50 text-cyan-300"
                          : "bg-slate-900 border-slate-700 text-slate-300 hover:text-white"
                      }`}
                    >
                      {isSelected ? "INCLUDED" : "SELECT"}
                    </button>
                    <button
                      onClick={() => {
                        applyVariant(v);
                        setPdfModalOpen(false);
                      }}
                      className="px-2.5 py-1.5 rounded text-[10px] font-bold bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 flex items-center gap-1 transition-colors"
                      title="Load this variant into the active 3D viewport"
                    >
                      <span>USE</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-[#0A101B] border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 text-[11px] text-slate-400">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>
              <strong className="text-slate-100">{selectedVariants.length}</strong> / {variants.length} selected for PDF
            </span>
            <button
              onClick={() => setSelectedIds({ 1: true, 2: true, 3: true, 4: true, 5: true, 6: true })}
              className="text-cyan-400 hover:underline"
            >
              All
            </button>
            <button
              onClick={() => setSelectedIds({})}
              className="text-slate-400 hover:text-white hover:underline"
            >
              None
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => downloadCncDoubleSequenceSvg(design)}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold transition-colors"
            >
              CNC 2-Seq SVG
            </button>
            <button
              onClick={() => downloadCncDoubleSequenceDxf(design)}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold transition-colors"
            >
              CNC 2-Seq DXF
            </button>
            <button
              onClick={handleDownloadPdf}
              disabled={selectedVariants.length === 0}
              className="px-4 py-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 disabled:opacity-40 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Download PDF ({selectedVariants.length})</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
