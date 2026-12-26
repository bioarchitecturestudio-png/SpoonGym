import React, { useMemo, useState } from "react";
import { AlertTriangle, Layers, ScanLine, X } from "lucide-react";
import { CustomStockItem, DesignParameters, GeometryPath } from "../../types/design";
import { evaluateSpoonSurfaceHeight } from "../../geometry/sculptMeshEngine";

interface PermanentCrossSectionHUDProps {
  params: DesignParameters;
  topGeometry?: GeometryPath;
  activeStock: CustomStockItem | null;
  sectionT: number;
  isLightStage: boolean;
  isWarmMineral: boolean;
  bottomOffsetClass: string;
  onChangeSectionT: (t: number) => void;
  onClose: () => void;
}

interface SectionSample {
  lat: number;
  yTop: number;
  yBot: number;
}

function sampleCrossSection(
  t: number,
  params: DesignParameters,
  topGeometry?: GeometryPath
): {
  samples: SectionSample[];
  halfW: number;
  minThick: number;
  maxThick: number;
  depthMm: number;
  yMin: number;
  yMax: number;
} {
  const L = Math.max(80, params.overallLength || 220);
  const x = Math.max(0.5, Math.min(L - 0.5, t * L));
  const centerTop = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, "upper");
  const halfW = Math.max(3, centerTop.halfW);
  const N = 32;
  const samples: SectionSample[] = [];
  let minThick = Infinity;
  let maxThick = 0;
  let yMin = Infinity;
  let yMax = -Infinity;

  for (let i = 0; i <= N; i++) {
    const u = -1 + (i / N) * 2;
    const lat = u * halfW;
    const sU = evaluateSpoonSurfaceHeight(x, lat, params, topGeometry, "upper");
    const sL = evaluateSpoonSurfaceHeight(x, lat, params, topGeometry, "lower");
    const yTop = Math.max(sU.y, sL.y);
    const yBot = Math.min(sU.y, sL.y);
    const th = yTop - yBot;
    if (Math.abs(u) < 0.88 && th < minThick) minThick = th;
    if (th > maxThick) maxThick = th;
    if (yBot < yMin) yMin = yBot;
    if (yTop > yMax) yMax = yTop;
    samples.push({ lat, yTop, yBot });
  }

  const centerBot = evaluateSpoonSurfaceHeight(x, 0, params, topGeometry, "lower");
  const rimTop = evaluateSpoonSurfaceHeight(x, halfW * 0.94, params, topGeometry, "upper");
  const depthMm = Math.max(0, rimTop.y - centerTop.y);
  void centerBot;

  return {
    samples,
    halfW,
    minThick: Number.isFinite(minThick) ? minThick : 0,
    maxThick,
    depthMm,
    yMin: Number.isFinite(yMin) ? yMin : -5,
    yMax: Number.isFinite(yMax) ? yMax : 5,
  };
}

export const PermanentCrossSectionHUD: React.FC<PermanentCrossSectionHUDProps> = ({
  params,
  topGeometry,
  activeStock,
  sectionT,
  isLightStage,
  isWarmMineral,
  bottomOffsetClass,
  onChangeSectionT,
  onClose,
}) => {
  const [showCompare, setShowCompare] = useState(true);

  const cur = useMemo(
    () => sampleCrossSection(sectionT, params, topGeometry),
    [sectionT, params, topGeometry]
  );
  const refBowl = useMemo(
    () => sampleCrossSection(0.22, params, topGeometry),
    [params, topGeometry]
  );

  const stockW = activeStock?.widthMm ?? Math.round((params.bowlWidth || 48) + 24);
  const stockT = activeStock?.thicknessMm ?? Math.round(params.surfacePattern?.cncBlockThicknessMm || 32);

  // SVG Blueprint Coordinate Mapping
  const svgW = 280;
  const svgH = 128;
  const padX = 20;
  const padY = 18;
  const worldW = Math.max(stockW + 10, cur.halfW * 2 + 16, refBowl.halfW * 2 + 16);
  const worldH = Math.max(stockT + 8, (cur.yMax - cur.yMin) + 18);
  const scale = Math.min((svgW - padX * 2) / worldW, (svgH - padY * 2) / worldH);
  const cx = svgW * 0.5;
  const cy = svgH * 0.52;
  const stockMidY = 0;

  const toX = (lat: number) => cx + lat * scale;
  const toY = (y: number) => cy - (y - stockMidY) * scale;

  const buildPath = (samples: SectionSample[]) => {
    if (samples.length === 0) return "";
    const top = samples
      .map((s, i) => `${i === 0 ? "M" : "L"}${toX(s.lat).toFixed(1)},${toY(s.yTop).toFixed(1)}`)
      .join(" ");
    const bot = [...samples]
      .reverse()
      .map((s) => `L${toX(s.lat).toFixed(1)},${toY(s.yBot).toFixed(1)}`)
      .join(" ");
    return `${top} ${bot} Z`;
  };

  const stockRectX = toX(-stockW * 0.5);
  const stockRectY = toY(stockT * 0.5);
  const stockRectW = stockW * scale;
  const stockRectH = stockT * scale;

  const thinWallWarning = cur.minThick < 2.6;
  const posMm = Math.round(sectionT * (params.overallLength || 220));
  const zoneLabel = sectionT < 0.34 ? "BOWL" : sectionT < 0.54 ? "NECK" : "HANDLE";

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/94 border border-[#3b312d]/16 text-[#2d2522] shadow-[0_14px_38px_rgba(59,49,45,0.14)]"
      : "bg-white/94 border border-slate-900/14 text-slate-900 shadow-[0_14px_38px_rgba(15,23,42,0.12)]"
    : "bg-[#060d18]/92 border border-cyan-400/28 text-slate-100 shadow-[0_16px_44px_rgba(0,0,0,0.58)]";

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

  const accent = isLightStage
    ? isWarmMineral
      ? "#9b5b47"
      : "#0284c7"
    : "#22d3ee";

  const chipOff = isLightStage
    ? "bg-white/75 border-slate-900/12 text-slate-600 hover:text-slate-950"
    : "bg-white/[0.05] border-cyan-400/20 text-cyan-100/80 hover:text-white";

  return (
    <aside
      aria-label="Permanent Cross-Section Cockpit Window"
      className={`fixed right-3 ${bottomOffsetClass} z-20 w-[300px] max-w-[calc(100vw-1.5rem)] rounded-xl font-mono overflow-hidden ${panelCls}`}
    >
      {/* Header */}
      <div className={`px-3 py-1.5 border-b flex items-center justify-between gap-2 ${hairline}`}>
        <div className="flex items-center gap-1.5 min-w-0">
          <ScanLine className="w-3.5 h-3.5 shrink-0" style={{ color: accent }} />
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] whitespace-nowrap">
            Section View
          </span>
          <span className={`text-[8.5px] font-bold tabular-nums ${muted}`}>
            {zoneLabel} · {posMm}mm
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() => setShowCompare((v) => !v)}
            className={`px-1.5 py-0.5 rounded border text-[7.5px] font-bold uppercase flex items-center gap-0.5 transition-colors ${
              showCompare
                ? isLightStage
                  ? "bg-slate-900 text-white border-slate-900"
                  : "bg-cyan-400/20 text-cyan-200 border-cyan-400/55"
                : chipOff
            }`}
            title="Overlay reference Bowl max section"
          >
            <Layers className="w-2.5 h-2.5" />
            Ref
          </button>
          <button
            onClick={onClose}
            className={`p-0.5 rounded transition-colors ${isLightStage ? "hover:bg-black/8" : "hover:bg-white/12"}`}
            title="Hide Section View window"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* Live Blueprint SVG Cross-Section */}
      <div className={`px-2 pt-2 pb-1 ${isLightStage ? "bg-white/55" : "bg-black/35"}`}>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-[128px] block">
          {/* Fine cockpit grid */}
          <defs>
            <pattern id="sg_sec_grid" width="16" height="16" patternUnits="userSpaceOnUse">
              <path
                d="M 16 0 L 0 0 0 16"
                fill="none"
                stroke={isLightStage ? "rgba(15,23,42,0.06)" : "rgba(34,211,238,0.09)"}
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width={svgW} height={svgH} fill="url(#sg_sec_grid)" />

          {/* Centerline datum axis */}
          <line
            x1={cx}
            y1={6}
            x2={cx}
            y2={svgH - 6}
            stroke={isLightStage ? "rgba(15,23,42,0.2)" : "rgba(34,211,238,0.25)"}
            strokeDasharray="3 3"
            strokeWidth="0.8"
          />

          {/* Active stock blank envelope */}
          <rect
            x={stockRectX}
            y={stockRectY}
            width={stockRectW}
            height={stockRectH}
            fill={isLightStage ? "rgba(120,80,45,0.05)" : "rgba(34,211,238,0.04)"}
            stroke={isLightStage ? "rgba(120,80,45,0.45)" : "rgba(148,163,184,0.45)"}
            strokeDasharray="4 3"
            strokeWidth="1"
          />

          {/* Reference Bowl Outline Ghost */}
          {showCompare && sectionT !== 0.22 && (
            <path
              d={buildPath(refBowl.samples)}
              fill="none"
              stroke={isLightStage ? "rgba(15,23,42,0.28)" : "rgba(148,163,184,0.35)"}
              strokeDasharray="3 2"
              strokeWidth="1"
            />
          )}

          {/* Active Spoon Cross-Section Fill */}
          <path
            d={buildPath(cur.samples)}
            fill={
              thinWallWarning
                ? "rgba(239,68,68,0.24)"
                : isLightStage
                ? isWarmMineral
                  ? "rgba(155,91,71,0.22)"
                  : "rgba(2,132,199,0.20)"
                : "rgba(34,211,238,0.22)"
            }
            stroke={thinWallWarning ? "#ef4444" : accent}
            strokeWidth="1.6"
          />

          {/* Stock dimension tag */}
          <text
            x={stockRectX + 4}
            y={Math.max(10, stockRectY - 3)}
            fill={isLightStage ? "#64748b" : "#94a3b8"}
            fontSize="7.5"
            fontFamily="monospace"
          >
            STOCK {stockW}×{stockT}mm
          </text>

          {/* Width caliper bar */}
          <line
            x1={toX(-cur.halfW)}
            y1={svgH - 9}
            x2={toX(cur.halfW)}
            y2={svgH - 9}
            stroke={accent}
            strokeWidth="1"
          />
          <text
            x={cx}
            y={svgH - 2}
            textAnchor="middle"
            fill={accent}
            fontSize="8"
            fontWeight="bold"
            fontFamily="monospace"
          >
            W {(cur.halfW * 2).toFixed(1)} mm
          </text>
        </svg>
      </div>

      {/* Live Section Metrics & Thin-Wall Alert */}
      <div className={`px-2.5 py-1.5 border-t grid grid-cols-3 gap-1.5 text-[8.5px] tabular-nums ${hairline}`}>
        <div>
          <div className={`text-[7.5px] uppercase ${muted}`}>Min Wall</div>
          <div className={`font-bold flex items-center gap-0.5 ${thinWallWarning ? "text-red-500" : ""}`}>
            {thinWallWarning && <AlertTriangle className="w-2.5 h-2.5 shrink-0" />}
            {cur.minThick.toFixed(1)} mm
          </div>
        </div>
        <div>
          <div className={`text-[7.5px] uppercase ${muted}`}>Max Thick</div>
          <div className="font-bold">{cur.maxThick.toFixed(1)} mm</div>
        </div>
        <div>
          <div className={`text-[7.5px] uppercase ${muted}`}>Scoop</div>
          <div className="font-bold">{cur.depthMm.toFixed(1)} mm</div>
        </div>
      </div>

      {/* Interactive Longitudinal Slice Scrubber + Quick Zone Jumps */}
      <div className={`px-2.5 py-2 border-t space-y-1.5 ${hairline}`}>
        <div className="flex items-center justify-between gap-1">
          {(
            [
              { label: "Bowl", t: 0.22 },
              { label: "Neck", t: 0.44 },
              { label: "Grip", t: 0.78 },
            ] as const
          ).map((z) => (
            <button
              key={z.label}
              onClick={() => onChangeSectionT(z.t)}
              className={`flex-1 py-0.5 rounded border text-[8px] font-bold uppercase transition-colors ${
                Math.abs(sectionT - z.t) < 0.06
                  ? isLightStage
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-cyan-400/20 text-cyan-200 border-cyan-400/55"
                  : chipOff
              }`}
            >
              {z.label}
            </button>
          ))}
        </div>
        <input
          type="range"
          min={0.04}
          max={0.96}
          step={0.01}
          value={sectionT}
          onChange={(e) => onChangeSectionT(parseFloat(e.target.value))}
          className={`w-full h-1 cursor-pointer ${
            isWarmMineral ? "accent-[#8a5f52]" : isLightStage ? "accent-slate-900" : "accent-cyan-400"
          }`}
          aria-label="Move permanent cross-section slice position along spoon"
        />
      </div>
    </aside>
  );
};
