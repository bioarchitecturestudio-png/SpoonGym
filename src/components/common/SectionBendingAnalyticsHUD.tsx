import React, { useRef } from "react";
import { X, AlertTriangle, CheckCircle2 } from "lucide-react";
import {
  getStressRampCssGradient,
  StressSimulationConfig,
  StressSimulationResult,
} from "../../analysis/stressField3D";

interface SectionBendingAnalyticsHUDProps {
  sim: StressSimulationResult;
  config: StressSimulationConfig;
  isLightStage: boolean;
  onChangeSectionT: (t: number) => void;
  onClose: () => void;
}

export const SectionBendingAnalyticsHUD: React.FC<SectionBendingAnalyticsHUDProps> = ({
  sim,
  config,
  isLightStage,
  onChangeSectionT,
  onClose,
}) => {
  const chartRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef(false);

  const sec = sim.activeSection;
  const isRisky = sec.safetyFactor < config.targetSafetyFactor;

  const updateFromClientX = (clientX: number) => {
    const svg = chartRef.current;
    if (!svg) return;
    const rect = svg.getBoundingClientRect();
    if (rect.width <= 1) return;
    const padL = 8;
    const padR = 8;
    const raw = (clientX - rect.left - padL) / Math.max(1, rect.width - padL - padR);
    const clamped = Math.max(0.05, Math.min(0.95, raw));
    onChangeSectionT(Number(clamped.toFixed(3)));
  };

  // Longitudinal SVG Bending Chart dimensions
  const cw = 264;
  const ch = 84;
  const pL = 8;
  const pR = 8;
  const pT = 10;
  const pB = 14;
  const plotW = cw - pL - pR;
  const plotH = ch - pT - pB;

  const maxStressScale = Math.max(sim.allowableMpa * 1.25, sim.peakVonMisesMpa * 1.08, 12);
  const maxMomentScale = Math.max(sim.maxMomentNmm * 1.08, 100);

  const stressPathPts = sim.stations
    .map((st, idx) => {
      const x = pL + st.u * plotW;
      const y = pT + plotH * (1 - Math.min(1, st.equivalentStressMpa / maxStressScale));
      return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const momentPathPts = sim.stations
    .map((st, idx) => {
      const x = pL + st.u * plotW;
      const y = pT + plotH * (1 - Math.min(1, st.momentNmm / maxMomentScale));
      return `${idx === 0 ? "M" : "L"} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(" ");

  const allowY = pT + plotH * (1 - Math.min(1, sim.allowableMpa / maxStressScale));
  const cursorX = pL + config.sectionT * plotW;
  const cursorY = pT + plotH * (1 - Math.min(1, sec.equivalentStressMpa / maxStressScale));

  // Cross-section SVG geometry (bowl U-shape vs handle ellipse)
  const sw = 264;
  const sh = 78;
  const sxCenter = 74;
  const syMid = 39;
  const maxSecDrawW = 92;
  const maxSecDrawH = 44;
  const widthScale = Math.min(1, Math.max(0.32, sec.widthMm / 54));
  const thickScale = Math.min(1, Math.max(0.28, sec.thicknessMm / 18));
  const halfDrawW = (maxSecDrawW * widthScale) * 0.5;
  const halfDrawH = (maxSecDrawH * thickScale) * 0.5;

  const isBowlZone = sec.zone === "bowl";
  const sectionPath = isBowlZone
    ? `M ${sxCenter - halfDrawW} ${syMid - halfDrawH * 0.72}
       Q ${sxCenter} ${syMid + halfDrawH * 0.45} ${sxCenter + halfDrawW} ${syMid - halfDrawH * 0.72}
       L ${sxCenter + halfDrawW * 0.92} ${syMid + halfDrawH * 0.25}
       Q ${sxCenter} ${syMid + halfDrawH * 1.18} ${sxCenter - halfDrawW * 0.92} ${syMid + halfDrawH * 0.25} Z`
    : `M ${sxCenter - halfDrawW} ${syMid}
       C ${sxCenter - halfDrawW} ${syMid - halfDrawH * 1.28}, ${sxCenter + halfDrawW} ${syMid - halfDrawH * 1.28}, ${sxCenter + halfDrawW} ${syMid}
       C ${sxCenter + halfDrawW} ${syMid + halfDrawH * 1.28}, ${sxCenter - halfDrawW} ${syMid + halfDrawH * 1.28}, ${sxCenter - halfDrawW} ${syMid} Z`;

  // Triangular bending stress distribution diagram (right side of SVG)
  const bxZero = 192;
  const maxArrow = 46;
  const stressMagNorm = Math.max(0.18, Math.min(1, sec.bendingStressMpa / maxStressScale));
  const arrowLen = maxArrow * stressMagNorm;

  // Legend labels by metric
  const legendLabels =
    config.metric === "signed_bending"
      ? [
          `-${sim.peakSignedMpa} MPa`,
          "0 NA",
          `+${sim.peakSignedMpa} MPa`,
        ]
      : config.metric === "safety_factor"
      ? [
          `≥${(config.targetSafetyFactor * 2).toFixed(1)}×`,
          `${config.targetSafetyFactor.toFixed(1)}×`,
          "<1.0×",
        ]
      : [
          "0 MPa",
          `${Math.round(maxStressScale * 0.5)} MPa`,
          `${Math.round(maxStressScale)} MPa`,
        ];

  // Adaptive hyper-white transparent styling (NO backdrop-blur over WebGL)
  const panelClass = isLightStage
    ? "bg-white/82 border border-slate-900/12 text-slate-900 shadow-[0_10px_32px_rgba(15,23,42,0.08)]"
    : "bg-white/[0.08] border border-white/20 text-white shadow-[0_12px_36px_rgba(0,0,0,0.45)]";
  const hairline = isLightStage ? "border-slate-900/10" : "border-white/15";
  const muted = isLightStage ? "text-slate-500" : "text-slate-300/80";
  const axisStroke = isLightStage ? "rgba(15,23,42,0.16)" : "rgba(255,255,255,0.22)";
  const curveStroke = isLightStage ? "#0f172a" : "#f8fafc";
  const momentStroke = isLightStage ? "rgba(2,132,199,0.55)" : "rgba(125,211,252,0.65)";

  return (
    <aside
      id="section-bending-analytics-hud"
      aria-label="Section Bending Stress Analytics"
      className={`fixed right-3 bottom-[68px] z-20 w-[288px] max-w-[calc(100vw-1.5rem)] rounded-xl p-3 font-mono text-[10px] space-y-2.5 select-none ${panelClass}`}
    >
      {/* Header */}
      <div className={`flex items-center justify-between gap-2 pb-1.5 border-b ${hairline}`}>
        <div className="min-w-0">
          <div className="text-[10px] font-bold uppercase tracking-[0.14em] truncate">
            Section Bending Analytics
          </div>
          <div className={`text-[9px] tabular-nums flex items-center gap-1.5 ${muted}`}>
            <span>{sim.base.woodSpeciesName}</span>
            <span aria-hidden="true">·</span>
            <span>E {sim.youngsGpa} GPa</span>
            <span aria-hidden="true">·</span>
            <span>{config.loadN} N</span>
          </div>
        </div>
        <button
          onClick={onClose}
          className={`p-1 rounded transition-colors ${
            isLightStage ? "hover:bg-slate-900/8 text-slate-500" : "hover:bg-white/12 text-slate-300"
          }`}
          title="Close analytics panel"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Heatmap Color Legend Bar */}
      <div className="space-y-1">
        <div
          className={`h-2 w-full rounded-sm border ${hairline}`}
          style={{ background: getStressRampCssGradient(config.ramp) }}
        />
        <div className={`flex justify-between text-[9px] tabular-nums ${muted}`}>
          <span>{legendLabels[0]}</span>
          <span>{legendLabels[1]}</span>
          <span>{legendLabels[2]}</span>
        </div>
      </div>

      {/* Interactive Longitudinal Stress & Moment Chart */}
      <div className="space-y-1">
        <div className={`flex items-center justify-between text-[9px] ${muted}`}>
          <span className="uppercase tracking-wider">Bending σ(x) &amp; M(x)</span>
          <span className="tabular-nums font-bold">
            x = {sec.x.toFixed(0)} mm ({Math.round(config.sectionT * 100)}%)
          </span>
        </div>
        <svg
          ref={chartRef}
          viewBox={`0 0 ${cw} ${ch}`}
          className={`w-full h-[84px] rounded border cursor-ew-resize ${hairline} ${
            isLightStage ? "bg-slate-900/[0.025]" : "bg-black/20"
          }`}
          onPointerDown={(e) => {
            draggingRef.current = true;
            (e.currentTarget as Element).setPointerCapture(e.pointerId);
            updateFromClientX(e.clientX);
          }}
          onPointerMove={(e) => {
            if (!draggingRef.current) return;
            updateFromClientX(e.clientX);
          }}
          onPointerUp={() => {
            draggingRef.current = false;
          }}
        >
          {/* Allowable stress limit line */}
          <line
            x1={pL}
            y1={allowY}
            x2={cw - pR}
            y2={allowY}
            stroke="rgba(239,68,68,0.6)"
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <text
            x={cw - pR - 2}
            y={Math.max(9, allowY - 3)}
            textAnchor="end"
            fontSize="7"
            fill="rgba(239,68,68,0.85)"
          >
            allow {sim.allowableMpa}
          </text>

          {/* Bending moment M(x) dashed curve */}
          <path d={momentPathPts} fill="none" stroke={momentStroke} strokeWidth="1.2" strokeDasharray="3 2" />

          {/* Equivalent Von Mises stress curve */}
          <path d={stressPathPts} fill="none" stroke={curveStroke} strokeWidth="1.7" />

          {/* Baseline axis */}
          <line x1={pL} y1={pT + plotH} x2={cw - pR} y2={pT + plotH} stroke={axisStroke} strokeWidth="1" />

          {/* Active section cursor */}
          <line
            x1={cursorX}
            y1={pT - 2}
            x2={cursorX}
            y2={pT + plotH + 2}
            stroke="#0284c7"
            strokeWidth="1.4"
          />
          <circle
            cx={cursorX}
            cy={cursorY}
            r="3"
            fill={isRisky ? "#ef4444" : "#0284c7"}
            stroke="#ffffff"
            strokeWidth="1"
          />

          {/* Zone axis ticks */}
          <text x={pL + 2} y={ch - 3} fontSize="7" fill={isLightStage ? "#64748b" : "#94a3b8"}>
            Bowl
          </text>
          <text
            x={pL + plotW * 0.5}
            y={ch - 3}
            textAnchor="middle"
            fontSize="7"
            fill={isLightStage ? "#64748b" : "#94a3b8"}
          >
            Neck
          </text>
          <text
            x={cw - pR - 2}
            y={ch - 3}
            textAnchor="end"
            fontSize="7"
            fill={isLightStage ? "#64748b" : "#94a3b8"}
          >
            Handle
          </text>
        </svg>
      </div>

      {/* Cross-Section Bending Stress Distribution Diagram */}
      <div className="space-y-1">
        <div className={`flex items-center justify-between text-[9px] ${muted}`}>
          <span className="uppercase tracking-wider">Cross Section · {sec.zone}</span>
          <span className={`tabular-nums flex items-center gap-1 font-bold ${isRisky ? "text-rose-500" : isLightStage ? "text-emerald-700" : "text-emerald-300"}`}>
            {isRisky ? <AlertTriangle className="w-2.5 h-2.5" /> : <CheckCircle2 className="w-2.5 h-2.5" />}
            SF {sec.safetyFactor.toFixed(1)}×
          </span>
        </div>

        <svg
          viewBox={`0 0 ${sw} ${sh}`}
          className={`w-full h-[78px] rounded border ${hairline} ${
            isLightStage ? "bg-slate-900/[0.025]" : "bg-black/20"
          }`}
        >
          <defs>
            <linearGradient id="secFiberGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#ef4444" stopOpacity="0.65" />
              <stop offset="50%" stopColor="#f8fafc" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#0284c7" stopOpacity="0.65" />
            </linearGradient>
          </defs>

          {/* True Cross Section Profile */}
          <path
            d={sectionPath}
            fill="url(#secFiberGrad)"
            stroke={curveStroke}
            strokeWidth="1.35"
          />

          {/* Neutral axis across both profile and stress diagram */}
          <line
            x1="10"
            y1={syMid}
            x2={sw - 10}
            y2={syMid}
            stroke={axisStroke}
            strokeDasharray="3 3"
            strokeWidth="1"
          />
          <text x="12" y={syMid - 3} fontSize="6.8" fill={isLightStage ? "#64748b" : "#94a3b8"}>
            NA
          </text>

          {/* Dimensions */}
          <text x={sxCenter} y={sh - 5} textAnchor="middle" fontSize="7" fill={isLightStage ? "#334155" : "#cbd5e1"}>
            b {sec.effectiveWidthMm.toFixed(1)} × t {sec.thicknessMm.toFixed(1)} mm
          </text>

          {/* Signed Bending Stress Bowtie (Tension Top / Compression Bottom) */}
          <line x1={bxZero} y1={12} x2={bxZero} y2={sh - 12} stroke={axisStroke} strokeWidth="1" />
          <polygon
            points={`${bxZero},${syMid} ${bxZero + arrowLen},${syMid - halfDrawH} ${bxZero},${syMid - halfDrawH}`}
            fill="rgba(239,68,68,0.28)"
            stroke="#ef4444"
            strokeWidth="1"
          />
          <polygon
            points={`${bxZero},${syMid} ${bxZero - arrowLen * 0.92},${syMid + halfDrawH} ${bxZero},${syMid + halfDrawH}`}
            fill="rgba(2,132,199,0.28)"
            stroke="#0284c7"
            strokeWidth="1"
          />
          <text
            x={bxZero + 4}
            y={Math.max(10, syMid - halfDrawH - 3)}
            fontSize="6.8"
            fill="#ef4444"
          >
            +σ {sec.maxTensionMpa.toFixed(1)}
          </text>
          <text
            x={bxZero - 4}
            y={Math.min(sh - 4, syMid + halfDrawH + 8)}
            textAnchor="end"
            fontSize="6.8"
            fill="#0284c7"
          >
            -σ {Math.abs(sec.maxCompressionMpa).toFixed(1)}
          </text>
        </svg>
      </div>

      {/* Unboxed Tabular Engineering Readout Grid */}
      <div className={`grid grid-cols-3 gap-x-2 gap-y-1.5 pt-1.5 border-t tabular-nums ${hairline}`}>
        <div>
          <div className={`text-[8.5px] uppercase ${muted}`}>Von Mises</div>
          <div className="text-[11px] font-bold">{sec.equivalentStressMpa.toFixed(1)} MPa</div>
        </div>
        <div>
          <div className={`text-[8.5px] uppercase ${muted}`}>Shear τ</div>
          <div className="text-[11px] font-bold">{sec.shearStressMpa.toFixed(1)} MPa</div>
        </div>
        <div>
          <div className={`text-[8.5px] uppercase ${muted}`}>Deflect δ</div>
          <div className="text-[11px] font-bold">{Math.abs(sec.deflectionMm).toFixed(2)} mm</div>
        </div>
        <div>
          <div className={`text-[8.5px] uppercase ${muted}`}>Moment M</div>
          <div className="text-[11px] font-bold">{Math.round(sec.momentNmm)} N·mm</div>
        </div>
        <div>
          <div className={`text-[8.5px] uppercase ${muted}`}>Modulus Z</div>
          <div className="text-[11px] font-bold">{sec.sectionModulusZMm3.toFixed(0)} mm³</div>
        </div>
        <div>
          <div className={`text-[8.5px] uppercase ${muted}`}>Inertia Ixx</div>
          <div className="text-[11px] font-bold">{Math.round(sec.inertiaIxxMm4)} mm⁴</div>
        </div>
      </div>
    </aside>
  );
};
