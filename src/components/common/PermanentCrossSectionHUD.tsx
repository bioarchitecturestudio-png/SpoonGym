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
      <div className="px-3 py-2 flex items-center justify-between gap-2">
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

      {/* Live Architectural Section A–A' SVG Drawing (Calidades de Línea & Cross-Hatch) */}
      <div className={`px-2 pt-2 pb-1 ${isLightStage ? (isWarmMineral ? "bg-[#f9f7f3]" : "bg-[#fbfcfd]") : "bg-[#060d18]"}`}>
        <svg viewBox={`0 0 ${svgW} ${svgH}`} className="w-full h-[132px] block">
          <defs>
            {/* Dense 45° architectural section cut hatch for solid spoon wall */}
            <pattern
              id="sg_cut_hatch"
              width="4.5"
              height="4.5"
              patternUnits="userSpaceOnUse"
              patternTransform="rotate(45)"
            >
              <rect
                width="4.5"
                height="4.5"
                fill={
                  isLightStage
                    ? isWarmMineral
                      ? "rgba(179,154,141,0.26)"
                      : "rgba(203,213,225,0.34)"
                    : "rgba(14,116,144,0.22)"
                }
              />
              <line
                x1="0"
                y1="0"
                x2="0"
                y2="4.5"
                stroke={isLightStage ? "#1c1310" : "#e0f2fe"}
                strokeWidth="0.9"
                strokeOpacity={isLightStage ? "0.78" : "0.72"}
              />
            </pattern>
            {/* Dense cross-hatch for thin-wall alert */}
            <pattern id="sg_cut_alert" width="5" height="5" patternUnits="userSpaceOnUse">
              <rect width="5" height="5" fill="rgba(239,68,68,0.22)" />
              <path
                d="M 0 5 L 5 0 M 0 0 L 5 5"
                stroke="#dc2626"
                strokeWidth="0.85"
                strokeOpacity="0.85"
              />
            </pattern>
          </defs>

          {/* Minimal clean stock blank envelope (no grid, corner brackets, or overrun ticks) */}
          <rect
            x={stockRectX}
            y={stockRectY}
            width={stockRectW}
            height={stockRectH}
            fill="none"
            stroke={isLightStage ? "rgba(44,32,27,0.28)" : "rgba(148,163,184,0.34)"}
            strokeDasharray="4 3"
            strokeWidth="0.9"
          />

          {/* Reference Bowl Outline Ghost (0.25mm medium-fine dashed projection line) */}
          {showCompare && sectionT !== 0.22 && (
            <path
              d={buildPath(refBowl.samples)}
              fill="none"
              stroke={isLightStage ? "rgba(24,18,15,0.42)" : "rgba(148,163,184,0.5)"}
              strokeDasharray="3.5 2"
              strokeWidth="0.95"
            />
          )}

          {/* Tier 1 Refined Cut Profile: crisp outer contrast halo + 0.5mm india-ink stroke + 45° section hatch */}
          <path
            d={buildPath(cur.samples)}
            fill={thinWallWarning ? "url(#sg_cut_alert)" : "url(#sg_cut_hatch)"}
            stroke={isLightStage ? "#fbfaf7" : "#060d18"}
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
          <path
            d={buildPath(cur.samples)}
            fill={thinWallWarning ? "url(#sg_cut_alert)" : "url(#sg_cut_hatch)"}
            stroke={thinWallWarning ? "#dc2626" : isLightStage ? "#1c1512" : "#f8fafc"}
            strokeWidth="1.95"
            strokeLinejoin="round"
          />

          {/* Architectural section tag & stock dimension callout */}
          <text
            x={8}
            y={12}
            fill={isLightStage ? "#140e0c" : "#f8fafc"}
            fontSize="8"
            fontWeight="bold"
            fontFamily="monospace"
          >
            SEC A–A'
          </text>
          <text
            x={stockRectX + stockRectW - 2}
            y={Math.max(11, stockRectY - 3.5)}
            textAnchor="end"
            fill={isLightStage ? "#3b2f2a" : "#94a3b8"}
            fontSize="6.8"
            fontWeight="bold"
            fontFamily="monospace"
          >
            STOCK {stockW}×{stockT}mm
          </text>

          {/* Architectural dimension witness lines + 45° slash ticks (calidades de línea 0.18mm) */}
          <g stroke={isLightStage ? "#140e0c" : accent} strokeWidth="0.75">
            <line x1={toX(-cur.halfW)} y1={svgH - 22} x2={toX(-cur.halfW)} y2={svgH - 6} />
            <line x1={toX(cur.halfW)} y1={svgH - 22} x2={toX(cur.halfW)} y2={svgH - 6} />
            <line x1={toX(-cur.halfW) - 4} y1={svgH - 10} x2={toX(cur.halfW) + 4} y2={svgH - 10} />
            {/* 45° architectural slash ticks */}
            <line x1={toX(-cur.halfW) - 2.6} y1={svgH - 7.4} x2={toX(-cur.halfW) + 2.6} y2={svgH - 12.6} strokeWidth="1.4" />
            <line x1={toX(cur.halfW) - 2.6} y1={svgH - 7.4} x2={toX(cur.halfW) + 2.6} y2={svgH - 12.6} strokeWidth="1.4" />
          </g>
          <text
            x={cx}
            y={svgH - 2}
            textAnchor="middle"
            fill={isLightStage ? "#140e0c" : accent}
            fontSize="7.8"
            fontWeight="bold"
            fontFamily="monospace"
          >
            W {(cur.halfW * 2).toFixed(1)} mm
          </text>

        </svg>
      </div>

      {/* Live Section Metrics & Thin-Wall Alert */}
      <div className="px-3 pt-1.5 pb-1 grid grid-cols-3 gap-1.5 text-[8.5px] tabular-nums">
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
      <div className="px-3 py-2 space-y-1.5">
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
