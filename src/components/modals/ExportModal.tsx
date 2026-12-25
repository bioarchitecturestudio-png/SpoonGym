import React, { useState } from "react";
import { DesignState } from "../../types/design";
import { ambientAudio } from "../../utils/ambientCompanionAudio";
import {
  downloadSvgFile,
  downloadDxfFile,
  downloadJsonFile,
  downloadManufacturingZipPackage,
} from "../../export/exportEngine";
import {
  FileDown,
  X,
  CheckCircle2,
  FileCode,
  FileText,
  Archive,
  Layers,
  Sparkles,
} from "lucide-react";

interface ExportModalProps {
  isOpen: boolean;
  design: DesignState;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, design, onClose }) => {
  const [isZipping, setIsZipping] = useState(false);
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleDownload = async (type: "svg" | "svg_dims" | "dxf" | "json" | "zip") => {
    setDownloadedFile(type);
    ambientAudio.playDesignExport();
    if (type === "svg") {
      downloadSvgFile(design, false);
    } else if (type === "svg_dims") {
      downloadSvgFile(design, true);
    } else if (type === "dxf") {
      downloadDxfFile(design);
    } else if (type === "json") {
      downloadJsonFile(design);
    } else if (type === "zip") {
      setIsZipping(true);
      await downloadManufacturingZipPackage(design);
      setIsZipping(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div
        id="export-manufacturing-modal"
        className="bg-[#141414] border border-[#333333] w-full max-w-2xl rounded-lg shadow-2xl flex flex-col overflow-hidden text-[#F5F5F5]"
      >
        {/* Header */}
        <div className="p-5 border-b border-[#333333] flex items-center justify-between bg-[#141414]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-[#FF4D00] flex items-center justify-center text-[#0F0F0F] shadow-md">
              <FileDown className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-mono tracking-wider uppercase text-[#F5F5F5]">Export Manufacturing Package</h2>
              <p className="text-xs text-[#A0A0A0] font-mono">
                Direct export to CNC CAM, laser cutter vector paths, and CAD archives
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded bg-[#1C1C1C] hover:bg-[#282828] text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors border border-[#333333]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4">
          {/* Complete ZIP Package Hero Button */}
          <div
            onClick={() => handleDownload("zip")}
            className="p-4 rounded border border-[#FF4D00] bg-[#FF4D00]/10 hover:bg-[#FF4D00]/20 cursor-pointer flex items-center justify-between transition-all group shadow-lg shadow-[#FF4D00]/5"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded bg-[#FF4D00] text-[#0F0F0F] flex items-center justify-center font-bold">
                <Archive className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-[#F5F5F5] font-mono text-sm uppercase tracking-wide group-hover:text-[#FF4D00] transition-colors flex items-center gap-1.5">
                  <span>Complete Manufacturing ZIP Package</span>
                  <span className="text-[10px] font-mono font-bold bg-[#FF4D00] text-[#0F0F0F] px-1.5 py-0.2 rounded">
                    RECOMMENDED
                  </span>
                </h3>
                <p className="text-xs text-[#A0A0A0] mt-0.5 font-mono">
                  Includes SVG vector, dimensioned drawings, AutoCAD DXF for CNC, JSON state, and README.
                </p>
              </div>
            </div>

            <button
              disabled={isZipping}
              className="px-3.5 py-2 bg-[#FF4D00] hover:bg-[#FF6622] text-[#0F0F0F] font-bold rounded text-xs font-mono uppercase tracking-wider shadow"
            >
              {isZipping ? "Packaging..." : "DOWNLOAD .ZIP"}
            </button>
          </div>

          {/* Individual Format Exports */}
          <div className="space-y-2">
            <span className="text-[10px] font-mono font-bold text-[#FF4D00] uppercase tracking-[0.2em]">
              Individual Format Downloads
            </span>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {/* Clean SVG */}
              <button
                onClick={() => handleDownload("svg")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <FileCode className="w-4 h-4 text-[#FF4D00]" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      Standard SVG Vector
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Pure Bézier outline for lasers & CAM</div>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[#737373] group-hover:text-[#F5F5F5]" />
              </button>

              {/* Dimensioned SVG */}
              <button
                onClick={() => handleDownload("svg_dims")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <FileText className="w-4 h-4 text-[#F5F5F5]" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      Technical Drawing SVG
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Includes engineering dimensions</div>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[#737373] group-hover:text-[#F5F5F5]" />
              </button>

              {/* AutoCAD DXF */}
              <button
                onClick={() => handleDownload("dxf")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <Layers className="w-4 h-4 text-[#FF4D00]" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      AutoCAD DXF File
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">R12/2000 Polyline for CNC mills</div>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[#737373] group-hover:text-[#F5F5F5]" />
              </button>

              {/* JSON State */}
              <button
                onClick={() => handleDownload("json")}
                className="p-3 bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 rounded text-left flex items-center justify-between group transition-all"
              >
                <div className="flex items-center gap-2.5">
                  <FileCode className="w-4 h-4 text-[#A0A0A0]" />
                  <div>
                    <div className="text-xs font-bold font-mono text-[#F5F5F5] group-hover:text-[#FF4D00] uppercase">
                      Parametric JSON Schema
                    </div>
                    <div className="text-[10px] text-[#737373] font-mono">Complete canonical DesignState</div>
                  </div>
                </div>
                <FileDown className="w-4 h-4 text-[#737373] group-hover:text-[#F5F5F5]" />
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#333333] bg-[#0F0F0F] flex items-center justify-between text-xs text-[#A0A0A0] font-mono">
          <span>DESIGN: {design.id}</span>
          <span>TARGET STANDARD: ISO 2768-M (CNC WOODWORKING)</span>
        </div>
      </div>
    </div>
  );
};
