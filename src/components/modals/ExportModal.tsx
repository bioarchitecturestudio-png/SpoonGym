import React, { useState } from "react";
import { DesignState } from "../../types/design";
import { ambientAudio } from "../../utils/ambientCompanionAudio";
import {
  downloadSvgFile,
  downloadDxfFile,
  downloadCncDoubleSequenceSvg,
  downloadCncDoubleSequenceDxf,
  downloadJsonFile,
  downloadSculptStlFile,
  downloadSculptObjFile,
  downloadSculpt3mfFile,
  downloadGcodeTapFile,
  downloadMach3ShopSheetForDesign,
  downloadManufacturingZipPackage,
} from "../../export/exportEngine";
import {
  FileDown,
  X,
  FileCode,
  FileText,
  Archive,
  Layers,
  Box,
  Cpu,
} from "lucide-react";

interface ExportModalProps {
  isOpen: boolean;
  design: DesignState;
  onClose: () => void;
}

type ExportKey =
  | "zip"
  | "stl"
  | "obj"
  | "3mf"
  | "svg"
  | "svg_dims"
  | "svg_2seq"
  | "dxf"
  | "dxf_2seq"
  | "tap_a"
  | "tap_b"
  | "pdf_shop"
  | "json";

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, design, onClose }) => {
  const [busyKey, setBusyKey] = useState<ExportKey | null>(null);

  if (!isOpen) return null;

  const handleDownload = async (type: ExportKey) => {
    ambientAudio.playDesignExport();
    setBusyKey(type);
    try {
      if (type === "zip") {
        await downloadManufacturingZipPackage(design);
      } else if (type === "stl") {
        downloadSculptStlFile(design);
      } else if (type === "obj") {
        downloadSculptObjFile(design);
      } else if (type === "3mf") {
        await downloadSculpt3mfFile(design);
      } else if (type === "svg") {
        downloadSvgFile(design, false);
      } else if (type === "svg_dims") {
        downloadSvgFile(design, true);
      } else if (type === "svg_2seq") {
        downloadCncDoubleSequenceSvg(design);
      } else if (type === "dxf") {
        downloadDxfFile(design);
      } else if (type === "dxf_2seq") {
        downloadCncDoubleSequenceDxf(design);
      } else if (type === "tap_a") {
        downloadGcodeTapFile(design, "A");
      } else if (type === "tap_b") {
        downloadGcodeTapFile(design, "B");
      } else if (type === "pdf_shop") {
        await downloadMach3ShopSheetForDesign(design);
      } else if (type === "json") {
        downloadJsonFile(design);
      }
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[100040] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div
        id="export-manufacturing-modal"
        className="bg-[#141414] border border-[#333333] w-full max-w-3xl max-h-[90vh] rounded-lg shadow-2xl flex flex-col overflow-hidden text-[#F5F5F5]"
      >
        {/* Header */}
        <div className="p-4 border-b border-[#333333] flex items-center justify-between bg-[#141414] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-[#FF4D00] flex items-center justify-center text-[#0F0F0F] shadow-md">
              <FileDown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold font-mono tracking-wider uppercase text-[#F5F5F5]">
                06 · Export Process Package
              </h2>
              <p className="text-xs text-[#A0A0A0] font-mono">
                Binary .STL quads, both CNC diagrams (SVG/DXF), Mach3 .tap G-code, PDF shop sheet & full .zip
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded bg-[#1C1C1C] hover:bg-[#282828] text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors border border-[#333333]"
            aria-label="Close export modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 space-y-4 overflow-y-auto flex-1">
          {/* Complete ZIP Package Hero Button */}
          <button
            type="button"
            disabled={busyKey !== null}
            onClick={() => handleDownload("zip")}
            className="w-full text-left p-4 rounded border border-[#FF4D00] bg-[#FF4D00]/10 hover:bg-[#FF4D00]/20 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-all group shadow-lg shadow-[#FF4D00]/5"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded bg-[#FF4D00] text-[#0F0F0F] flex items-center justify-center font-bold shrink-0">
                <Archive className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-[#F5F5F5] font-mono text-sm uppercase tracking-wide group-hover:text-[#FF4D00] transition-colors flex flex-wrap items-center gap-1.5">
                  <span>Complete Manufacturing ZIP (01–05 Folders)</span>
                  <span className="text-[10px] font-mono font-bold bg-[#FF4D00] text-[#0F0F0F] px-1.5 py-0.5 rounded">
                    FULL PACK
                  </span>
                </h3>
                <p className="text-xs text-[#A0A0A0] mt-0.5 font-mono">
                  Fixtures JSON · 2 Diagrams (SVG + DXF) · Quad .STL / .OBJ / .3MF · Mach3 Seq A &amp; B .tap · PDF Sheet · README
                </p>
              </div>
            </div>

            <span className="px-3.5 py-2 bg-[#FF4D00] group-hover:bg-[#FF6622] text-[#0F0F0F] font-bold rounded text-xs font-mono uppercase tracking-wider shadow shrink-0 text-center">
              {busyKey === "zip" ? "Packaging..." : "DOWNLOAD .ZIP"}
            </span>
          </button>

          {/* 3D Mesh Exports */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono font-bold text-[#FF4D00] uppercase tracking-[0.2em]">
              03 · 3D Quad-Subdivided Mesh (Watertight, Z-Up mm)
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                onClick={() => handleDownload("stl")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2">
                  <Box className="w-4 h-4 text-[#FF4D00]" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00]">
                      BINARY .STL
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Pole-free quad subdiv</div>
                  </div>
                </div>
                <FileDown className="w-3.5 h-3.5 text-[#737373]" />
              </button>
              <button
                onClick={() => handleDownload("obj")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2">
                  <Box className="w-4 h-4 text-cyan-400" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00]">
                      WAVEFRONT .OBJ
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">CAD / Blender ready</div>
                  </div>
                </div>
                <FileDown className="w-3.5 h-3.5 text-[#737373]" />
              </button>
              <button
                onClick={() => handleDownload("3mf")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2">
                  <Box className="w-4 h-4 text-emerald-400" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00]">
                      {busyKey === "3mf" ? "BUILDING..." : "CAD .3MF"}
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Units embedded (mm)</div>
                  </div>
                </div>
                <FileDown className="w-3.5 h-3.5 text-[#737373]" />
              </button>
            </div>
          </div>

          {/* 2 Diagrams & CAD Vectors */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono font-bold text-[#FF4D00] uppercase tracking-[0.2em]">
              02 · Both Fabrication Diagrams &amp; Layered CAD Vectors
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => handleDownload("svg_dims")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-[#F5F5F5]" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      Diagram 1 · Dimensioned Drawing SVG
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Engineering dimensions &amp; scale</div>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[#737373]" />
              </button>

              <button
                onClick={() => handleDownload("svg_2seq")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-cyan-400" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      Diagram 2 · 2-Seq CNC Flip SVG
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Seq A/B, pins &amp; line textures</div>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[#737373]" />
              </button>

              <button
                onClick={() => handleDownload("dxf_2seq")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-[#FF4D00]" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      Layered 2-Seq CNC DXF (R12)
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">STOCK, PINS, PARALLEL, CONTOUR_ISO</div>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[#737373]" />
              </button>

              <button
                onClick={() => handleDownload("svg")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <FileCode className="w-4 h-4 text-[#A0A0A0]" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      Clean Outline SVG + Single DXF
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Pure 1:1 Bézier silhouette</div>
                  </div>
                </div>
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDownload("dxf");
                  }}
                  className="text-[10px] font-mono font-bold px-2 py-1 rounded bg-[#1C1C1C] hover:bg-[#FF4D00] hover:text-[#0F0F0F] border border-[#333333]"
                >
                  .DXF
                </span>
              </button>
            </div>
          </div>

          {/* Mach3 G-Code & Documentation */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono font-bold text-[#FF4D00] uppercase tracking-[0.2em]">
              04–05 · Mach3 G-Code (.TAP) &amp; Process Documentation
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => handleDownload("tap_a")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Cpu className="w-4 h-4 text-emerald-400" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      Mach3 Seq A G-Code (.TAP)
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Top bowl + screw collision comments</div>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[#737373]" />
              </button>

              <button
                onClick={() => handleDownload("tap_b")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Cpu className="w-4 h-4 text-amber-400" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      Mach3 Seq B G-Code (.TAP)
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Flipped back face relief</div>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[#737373]" />
              </button>

              <button
                onClick={() => handleDownload("pdf_shop")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-cyan-400" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      {busyKey === "pdf_shop" ? "Generating PDF..." : "Mach3 Shop Sheet PDF"}
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Letter traveler (ENG / ESP-MX)</div>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[#737373]" />
              </button>

              <button
                onClick={() => handleDownload("json")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <FileCode className="w-4 h-4 text-[#A0A0A0]" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      Parametric JSON State
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Full canonical DesignState</div>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[#737373]" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3.5 border-t border-[#333333] bg-[#0F0F0F] flex items-center justify-between text-xs text-[#A0A0A0] font-mono shrink-0">
          <span>DESIGN: {design.id}</span>
          <span>ISO 2768-M · POLE-FREE QUAD SUBDIV · Z-UP MM</span>
        </div>
      </div>
    </div>
  );
};
