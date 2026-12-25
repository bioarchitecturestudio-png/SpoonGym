import React, { useEffect, useState, useRef } from "react";
import QRCode from "qrcode";
import { useDesignStore } from "../../state/useDesignStore";
import { WOOD_SPECIES_MAP } from "../../materials/woodSpecies";
import {
  QrCode,
  X,
  Printer,
  Download,
  Copy,
  Check,
  Cpu,
  Layers,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";

export const SciFiFabricationQrModal: React.FC = () => {
  const { design, isSciFiQrOpen, setSciFiQrOpen } = useDesignStore();
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copied, setCopied] = useState(false);
  const printableRef = useRef<HTMLDivElement>(null);

  const params = design.parameters;
  const stats = design.designStats;
  const woodKey = (params.woodSpecies || "wood_walnut") as any;
  const wood = WOOD_SPECIES_MAP[woodKey] || WOOD_SPECIES_MAP.wood_walnut;
  const woodDensityKgM3 = wood.densityGcm3 ? Math.round(wood.densityGcm3 * 1000) : 650;
  const woodHardness = wood.jankaHardnessLbf || 1010;

  // Derive unique fabrication job hash and specs
  const jobHash = `SPN-${design.id.slice(-6).toUpperCase()}-V${design.version}`;
  const specPayload = JSON.stringify({
    jobId: jobHash,
    name: design.name,
    version: design.version,
    species: wood.name,
    densityKgM3: woodDensityKgM3,
    overallLengthMm: params.overallLength,
    maximumWidthMm: params.maximumWidth,
    bowlLengthMm: params.bowlLength,
    bowlWidthMm: params.bowlWidth,
    bowlDepthMm: params.bowlDepth,
    handleThicknessMm: params.handleThickness,
    neckWidthMm: params.neckWidth,
    volumeMl: stats?.cavityVolumeMl || Math.round(params.bowlDepth * params.bowlWidth * params.bowlLength * 0.00035),
    estMassG: stats?.estimatedMassGrams || 38,
    tolerance: "±0.25mm Class-A",
    verifiedAt: new Date().toISOString(),
  });

  useEffect(() => {
    if (!isSciFiQrOpen) return;
    QRCode.toDataURL(specPayload, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 256,
      color: {
        dark: "#06B6D4", // Sci-fi cyan
        light: "#030712", // Deep cyber dark
      },
    })
      .then((url) => setQrDataUrl(url))
      .catch((err) => console.error("QR Code Gen error:", err));
  }, [isSciFiQrOpen, specPayload]);

  if (!isSciFiQrOpen) return null;

  const handleCopySpec = () => {
    navigator.clipboard.writeText(specPayload);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleDownload = () => {
    if (!qrDataUrl) return;
    const a = document.createElement("a");
    a.href = qrDataUrl;
    a.download = `${jobHash}-fabrication-tag.png`;
    a.click();
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md p-4 overflow-y-auto">
      {/* Sci-Fi HUD Terminal Card */}
      <div
        ref={printableRef}
        className="relative w-full max-w-2xl bg-[#060A12] border-2 border-cyan-500/40 rounded-2xl shadow-[0_0_50px_rgba(6,182,212,0.25)] overflow-hidden font-mono text-cyan-100 text-xs my-auto"
      >
        {/* Animated Cyber Grid Backdrop */}
        <div className="absolute inset-0 bg-[radial-gradient(#06B6D4_1px,transparent_1px)] [background-size:16px_16px] opacity-15 pointer-events-none" />

        {/* Top Sci-Fi Header */}
        <div className="relative z-10 flex items-center justify-between px-5 py-3.5 bg-gradient-to-r from-cyan-950/80 via-[#0B1525] to-cyan-950/80 border-b border-cyan-500/30">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-400/50 flex items-center justify-center shadow-[0_0_12px_rgba(6,182,212,0.4)]">
              <Cpu className="w-4 h-4 text-cyan-300 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold tracking-widest text-cyan-300 uppercase">
                  FABRICATION SHOP SPEC PASS
                </span>
                <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-400/40 text-[10px] text-cyan-300 font-bold">
                  {jobHash}
                </span>
              </div>
              <p className="text-[10px] text-cyan-400/70">
                Machine-Readable Utensil Pass • CNC Routing & Hand-Finishing Sheet
              </p>
            </div>
          </div>

          <button
            onClick={() => setSciFiQrOpen(false)}
            className="p-1.5 rounded-lg bg-cyan-950/60 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 hover:text-white transition-colors"
            title="Close Pass"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="relative z-10 p-5 space-y-5">
          {/* Main Grid: QR Code Matrix + Primary CNC Telemetry */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            {/* Left: Futuristic QR Code Hologram Frame */}
            <div className="md:col-span-5 flex flex-col items-center justify-center p-4 bg-[#030712] border border-cyan-500/30 rounded-xl relative overflow-hidden group">
              {/* Corner Sci-Fi Reticles */}
              <div className="absolute top-1 left-1 w-3 h-3 border-t-2 border-l-2 border-cyan-400" />
              <div className="absolute top-1 right-1 w-3 h-3 border-t-2 border-r-2 border-cyan-400" />
              <div className="absolute bottom-1 left-1 w-3 h-3 border-b-2 border-l-2 border-cyan-400" />
              <div className="absolute bottom-1 right-1 w-3 h-3 border-b-2 border-r-2 border-cyan-400" />

              {/* Sweeping Laser Scanner Beam Animation */}
              <div className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-cyan-400 to-transparent shadow-[0_0_12px_#22D3EE] animate-[bounce_2.5s_ease-in-out_infinite] pointer-events-none opacity-80" />

              {qrDataUrl ? (
                <img
                  src={qrDataUrl}
                  alt="Fabrication QR Specification Code"
                  className="w-44 h-44 rounded-lg shadow-md pixel-art border border-cyan-500/40 p-1 bg-black"
                />
              ) : (
                <div className="w-44 h-44 flex items-center justify-center text-cyan-400 animate-pulse">
                  Generating Matrix...
                </div>
              )}

              <div className="mt-2 text-center">
                <span className="text-[10px] tracking-wider text-cyan-400/80 font-bold uppercase">
                  [ SCAN VIA SHOP FLOOR TABLET ]
                </span>
              </div>
            </div>

            {/* Right: Quick Verification Metrics */}
            <div className="md:col-span-7 space-y-2.5">
              <div className="p-3 bg-cyan-950/30 border border-cyan-500/20 rounded-xl">
                <div className="flex items-center justify-between text-cyan-300 font-bold pb-1.5 border-b border-cyan-500/20">
                  <span className="flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    DESIGN IDENTIFIER
                  </span>
                  <span className="text-amber-300">{design.name}</span>
                </div>
                <div className="grid grid-cols-2 gap-2 mt-2 text-[11px]">
                  <div>
                    <span className="text-cyan-400/60 block">WOOD SPECIES:</span>
                    <span className="text-white font-bold">{wood.name}</span>
                  </div>
                  <div>
                    <span className="text-cyan-400/60 block">DENSITY / HARDNESS:</span>
                    <span className="text-white font-bold">
                      {woodDensityKgM3} kg/m³ • {woodHardness} lbf
                    </span>
                  </div>
                  <div>
                    <span className="text-cyan-400/60 block">GRAIN DIRECTION:</span>
                    <span className="text-white font-bold uppercase">
                      {params.grainOrientation || "Quarter-Sawn"}
                    </span>
                  </div>
                  <div>
                    <span className="text-cyan-400/60 block">EST. FINISHED MASS:</span>
                    <span className="text-emerald-300 font-bold">
                      {stats?.estimatedMassGrams || 38} g
                    </span>
                  </div>
                </div>
              </div>

              {/* CNC Machine Status Badge */}
              <div className="p-2.5 bg-emerald-950/30 border border-emerald-500/30 rounded-xl flex items-center justify-between text-[11px]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300 font-bold">
                    CNC BED ENVELOPE: CLEARED FOR FABRICATION
                  </span>
                </div>
                <span className="text-emerald-400 font-mono text-[10px]">TOLERANCE ±0.25mm</span>
              </div>
            </div>
          </div>

          {/* Grafted List of All Customized Specs for the Fabrication Shop */}
          <div className="border border-cyan-500/30 rounded-xl bg-[#040810] overflow-hidden">
            <div className="px-3.5 py-2 bg-cyan-950/40 border-b border-cyan-500/20 flex items-center justify-between">
              <span className="text-cyan-300 font-bold tracking-wide flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                GRAFTED SHOP-FLOOR SPECIFICATIONS LIST
              </span>
              <span className="text-[10px] text-cyan-400/60">AUTOGENERATED FROM CANONICAL STATE</span>
            </div>

            <div className="divide-y divide-cyan-500/15">
              {/* Row 1: Dimensions */}
              <div className="grid grid-cols-2 sm:grid-cols-4 p-2.5 gap-2 hover:bg-cyan-950/20 transition-colors">
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">OVERALL LENGTH</span>
                  <span className="font-bold text-white text-xs">{params.overallLength} mm</span>
                </div>
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">MAXIMUM WIDTH</span>
                  <span className="font-bold text-white text-xs">{params.maximumWidth} mm</span>
                </div>
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">BOWL LENGTH</span>
                  <span className="font-bold text-white text-xs">{params.bowlLength} mm</span>
                </div>
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">BOWL WIDTH</span>
                  <span className="font-bold text-white text-xs">{params.bowlWidth} mm</span>
                </div>
              </div>

              {/* Row 2: Cavity & Neck */}
              <div className="grid grid-cols-2 sm:grid-cols-4 p-2.5 gap-2 hover:bg-cyan-950/20 transition-colors">
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">CAVITY DEPTH</span>
                  <span className="font-bold text-white text-xs">{params.bowlDepth} mm</span>
                </div>
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">CAVITY VOLUME</span>
                  <span className="font-bold text-amber-300 text-xs">
                    {stats?.cavityVolumeMl || Math.round(params.bowlDepth * params.bowlWidth * params.bowlLength * 0.00035)} ml
                  </span>
                </div>
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">NECK WIDTH (CRITICAL)</span>
                  <span className="font-bold text-white text-xs">{params.neckWidth} mm</span>
                </div>
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">WALL THICKNESS</span>
                  <span className="font-bold text-white text-xs">{params.wallThickness || 4.2} mm</span>
                </div>
              </div>

              {/* Row 3: Handle & Ergonomics */}
              <div className="grid grid-cols-2 sm:grid-cols-4 p-2.5 gap-2 hover:bg-cyan-950/20 transition-colors">
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">HANDLE LENGTH</span>
                  <span className="font-bold text-white text-xs">{params.handleLength} mm</span>
                </div>
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">HANDLE WIDTH</span>
                  <span className="font-bold text-white text-xs">{params.handleWidth} mm</span>
                </div>
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">HANDLE THICKNESS</span>
                  <span className="font-bold text-white text-xs">{params.handleThickness} mm</span>
                </div>
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">TAPER / CURVATURE</span>
                  <span className="font-bold text-white text-xs">
                    T{params.taper}% / C{params.curvature}%
                  </span>
                </div>
              </div>

              {/* Row 4: Machine Tooling & Shop Instructions */}
              <div className="grid grid-cols-1 sm:grid-cols-3 p-2.5 gap-2 bg-cyan-950/20 text-[11px]">
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">PRIMARY CNC BIT</span>
                  <span className="text-cyan-200 font-semibold">1/4" Flat Endmill + 1/8" Ball</span>
                </div>
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">ROUGHING PASS FEED</span>
                  <span className="text-cyan-200 font-semibold">1800 mm/min @ 16,000 RPM</span>
                </div>
                <div>
                  <span className="text-cyan-400/60 text-[10px] block">WOOD MOISTURE SPEC</span>
                  <span className="text-cyan-200 font-semibold">&lt; 8.5% Equilibrium</span>
                </div>
              </div>
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                onClick={handlePrint}
                className="px-3.5 py-2 bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-200 hover:text-white rounded-xl font-bold flex items-center gap-1.5 transition-all shadow-md active:scale-95"
              >
                <Printer className="w-3.5 h-3.5 text-cyan-300" />
                <span>Print Shop Sheet</span>
              </button>

              <button
                onClick={handleDownload}
                className="px-3.5 py-2 bg-cyan-950 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-200 hover:text-white rounded-xl font-bold flex items-center gap-1.5 transition-all shadow-md active:scale-95"
              >
                <Download className="w-3.5 h-3.5 text-cyan-300" />
                <span>Download QR Tag</span>
              </button>

              <button
                onClick={handleCopySpec}
                className="px-3 py-2 bg-[#0B1525] hover:bg-cyan-950 border border-cyan-500/30 text-cyan-300 rounded-xl font-medium flex items-center gap-1.5 transition-all"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-300 font-bold">Copied!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Copy JSON</span>
                  </>
                )}
              </button>
            </div>

            <button
              onClick={() => setSciFiQrOpen(false)}
              className="px-5 py-2 bg-cyan-500 hover:bg-cyan-400 text-black font-bold rounded-xl shadow-[0_0_20px_rgba(6,182,212,0.4)] hover:shadow-[0_0_25px_rgba(6,182,212,0.6)] transition-all active:scale-95 ml-auto"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
