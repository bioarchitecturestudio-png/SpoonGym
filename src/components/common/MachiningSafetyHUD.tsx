import React from "react";
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck, X } from "lucide-react";
import {
  CustomStockItem,
  DesignParameters,
  SafetyChecklistState,
} from "../../types/design";
import { CncCalculationResult } from "../../analysis/cncMachiningCalculator";
import { GcodeCollisionReport } from "../../analysis/gcodeVerificationEngine";
import { DEFAULT_SAFETY_CHECKLIST } from "../../geometry/tableCustomItems3D";

export type SafetyLevel = "pass" | "caution" | "hold";

export interface SafetyCheckItem {
  id: string;
  label: string;
  detail: string;
  level: SafetyLevel;
}

export interface MachiningSafetySummary {
  overall: SafetyLevel;
  autoChecks: SafetyCheckItem[];
  checklistDone: number;
  checklistTotal: number;
  readyToCut: boolean;
}

export function computeMachiningSafetyStatus(
  params: DesignParameters,
  activeStock: CustomStockItem | null,
  cncResult: CncCalculationResult,
  collisionReport: GcodeCollisionReport | null,
  checklist?: SafetyChecklistState
): MachiningSafetySummary {
  const stockT = activeStock?.thicknessMm ?? params.surfacePattern?.cncBlockThicknessMm ?? 32;
  const stockL = activeStock?.lengthMm ?? (params.overallLength || 220) + 28;
  const stockW = activeStock?.widthMm ?? (params.bowlWidth || 48) + 24;
  const origin = activeStock?.originCode ?? "G54";
  const spoonL = params.overallLength || 220;
  const spoonW = params.bowlWidth || 48;
  const spoonD = Math.max(8, (params.bowlDepth || 14) + (params.handleThickness || 6) * 0.5);

  const marginZ = stockT - spoonD;
  const marginX = stockL - spoonL;
  const marginW = stockW - spoonW;

  const autoChecks: SafetyCheckItem[] = [];

  // 1. Stock envelope & floor clearance
  if (marginZ < 2 || marginX < 6 || marginW < 6) {
    autoChecks.push({
      id: "stock_margin",
      label: "Stock Envelope",
      detail: `Tight margin (ΔL ${marginX.toFixed(0)} · ΔW ${marginW.toFixed(0)} · ΔZ ${marginZ.toFixed(1)} mm)`,
      level: "hold",
    });
  } else if (marginZ < 5 || marginX < 14 || marginW < 12) {
    autoChecks.push({
      id: "stock_margin",
      label: "Stock Envelope",
      detail: `Low clearance (ΔZ ${marginZ.toFixed(1)} mm floor)`,
      level: "caution",
    });
  } else {
    autoChecks.push({
      id: "stock_margin",
      label: "Stock Envelope",
      detail: `Safe stock margin (ΔZ +${marginZ.toFixed(1)} mm)`,
      level: "pass",
    });
  }

  // 2. Clamp / floor / rapid collisions
  if (collisionReport) {
    const totalHits = collisionReport.events.length;
    if (totalHits > 0) {
      autoChecks.push({
        id: "collisions",
        label: "Collision Guard",
        detail: `${totalHits} path conflict${totalHits === 1 ? "" : "s"} (${collisionReport.clampHits} clamp, ${collisionReport.floorHits} floor, ${collisionReport.rapidStrikes} rapid, ${collisionReport.gouges} gouge)`,
        level: "hold",
      });
    } else {
      autoChecks.push({
        id: "collisions",
        label: "Collision Guard",
        detail: `Clear of clamps, bed & rapid plunges`,
        level: "pass",
      });
    }
  } else {
    autoChecks.push({
      id: "collisions",
      label: "Collision Guard",
      detail: `Open Mach3 Sim to verify live toolpath`,
      level: "caution",
    });
  }

  // 3. Chipload, burning, chatter & spindle load
  if (cncResult.spindleLoadPct > 95) {
    autoChecks.push({
      id: "spindle",
      label: "Spindle & Chipload",
      detail: `Overload (${cncResult.spindleLoadPct.toFixed(0)}%) — reduce feed or depth`,
      level: "hold",
    });
  } else if (cncResult.qualityStatus !== "optimal") {
    autoChecks.push({
      id: "spindle",
      label: "Spindle & Chipload",
      detail: `${cncResult.qualityLabel} (${cncResult.effectiveChiploadMm.toFixed(3)} mm/tooth)`,
      level: "caution",
    });
  } else {
    autoChecks.push({
      id: "spindle",
      label: "Spindle & Chipload",
      detail: `Optimal chipload (${cncResult.effectiveChiploadMm.toFixed(3)} mm/tooth)`,
      level: "pass",
    });
  }

  // 4. Workholding & Dust Extraction
  const clampStyle = activeStock?.clampStyle ?? "corner_l";
  const dustOn = activeStock?.machining?.dustCollectorOn ?? true;
  if (clampStyle === "none") {
    autoChecks.push({
      id: "holding",
      label: `Origin ${origin} & Clamps`,
      detail: `No clamps assigned — add fixtures before cutting`,
      level: "hold",
    });
  } else if (!dustOn) {
    autoChecks.push({
      id: "holding",
      label: `Origin ${origin} & Clamps`,
      detail: `Dust collector (M8) disabled — hardwood dust hazard`,
      level: "caution",
    });
  } else {
    autoChecks.push({
      id: "holding",
      label: `Origin ${origin} & Clamps`,
      detail: `${clampStyle.replace("_", " ")} · dust extraction active`,
      level: "pass",
    });
  }

  const cl = checklist ?? DEFAULT_SAFETY_CHECKLIST;
  const checklistDone = [
    cl.ppeDust,
    cl.clampsChecked,
    cl.originZeroed,
    cl.colletTorqued,
    cl.dryRunClear,
  ].filter(Boolean).length;
  const checklistTotal = 5;

  const hasHold = autoChecks.some((c) => c.level === "hold");
  const hasCaution = autoChecks.some((c) => c.level === "caution");
  const overall: SafetyLevel = hasHold ? "hold" : hasCaution ? "caution" : "pass";

  return {
    overall,
    autoChecks,
    checklistDone,
    checklistTotal,
    readyToCut: !hasHold && checklistDone === checklistTotal,
  };
}

interface MachiningSafetyHUDProps {
  activeStock: CustomStockItem | null;
  summary: MachiningSafetySummary;
  checklist: SafetyChecklistState;
  isLightStage: boolean;
  isWarmMineral: boolean;
  onToggleCheck: (key: keyof SafetyChecklistState) => void;
  onResetChecklist: () => void;
  onOpenMach3Verify: () => void;
  onClose: () => void;
}

const CHECK_LABELS: Array<{ key: keyof SafetyChecklistState; label: string }> = [
  { key: "ppeDust", label: "Eye/ear PPE & dust extraction (M8) ready" },
  { key: "clampsChecked", label: "Clamps torqued & stock flat on spoilboard" },
  { key: "originZeroed", label: "XY & Z-probe zeroed on active origin" },
  { key: "colletTorqued", label: "CNC bit seated cleanly & collet torqued" },
  { key: "dryRunClear", label: "Air-cut dry run clears clamps & bed" },
];

export const MachiningSafetyHUD: React.FC<MachiningSafetyHUDProps> = ({
  activeStock,
  summary,
  checklist,
  isLightStage,
  isWarmMineral,
  onToggleCheck,
  onResetChecklist,
  onOpenMach3Verify,
  onClose,
}) => {
  const origin = activeStock?.originCode ?? "G54";

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/96 border border-[#3b312d]/16 text-[#2d2522] shadow-[0_14px_40px_rgba(59,49,45,0.16)]"
      : "bg-white/96 border border-slate-900/14 text-slate-900 shadow-[0_14px_40px_rgba(15,23,42,0.14)]"
    : "bg-[#060d18]/94 border border-cyan-400/28 text-slate-100 shadow-[0_16px_46px_rgba(0,0,0,0.62)]";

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

  const badgeTone =
    summary.readyToCut
      ? "bg-emerald-500/18 text-emerald-500 border-emerald-500/45"
      : summary.overall === "hold"
      ? "bg-red-500/18 text-red-400 border-red-500/45"
      : "bg-amber-500/18 text-amber-400 border-amber-500/45";

  return (
    <aside
      aria-label="Machining Safety Procedures"
      className={`fixed right-3 top-[56px] z-30 w-[318px] max-w-[calc(100vw-1.5rem)] max-h-[78vh] flex flex-col rounded-xl font-mono overflow-hidden ${panelCls}`}
    >
      <div className={`px-3 py-2 border-b flex items-center justify-between gap-2 shrink-0 ${hairline}`}>
        <div className="flex items-center gap-1.5 min-w-0">
          {summary.overall === "hold" ? (
            <ShieldAlert className="w-3.5 h-3.5 text-red-400 shrink-0" />
          ) : (
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          )}
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] truncate">
            Safety · {origin}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`px-1.5 py-0.5 rounded border text-[8px] font-bold uppercase ${badgeTone}`}>
            {summary.readyToCut
              ? "Ready"
              : summary.overall === "hold"
              ? "Hold"
              : "Check"}
          </span>
          <button
            onClick={onClose}
            className={`p-0.5 rounded transition-colors ${isLightStage ? "hover:bg-black/8" : "hover:bg-white/12"}`}
            title="Close Safety panel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="p-2.5 overflow-y-auto space-y-2.5 text-[9px]">
        {/* Automated Live Interlocks */}
        <div className="space-y-1">
          <div className={`text-[8px] uppercase font-bold ${muted}`}>
            Automated Interlocks
          </div>
          {summary.autoChecks.map((item) => (
            <div
              key={item.id}
              className={`px-2 py-1.5 rounded border flex items-start gap-2 ${hairline} ${
                item.level === "hold"
                  ? "bg-red-500/10"
                  : item.level === "caution"
                  ? "bg-amber-500/10"
                  : isLightStage
                  ? "bg-emerald-50/70"
                  : "bg-emerald-950/24"
              }`}
            >
              {item.level === "hold" ? (
                <ShieldAlert className="w-3 h-3 text-red-400 shrink-0 mt-0.5" />
              ) : item.level === "caution" ? (
                <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0 mt-0.5" />
              ) : (
                <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <div className="font-bold leading-tight">{item.label}</div>
                <div className={`text-[8px] leading-snug mt-0.5 ${muted}`}>
                  {item.detail}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Operator Pre-Flight Sign-Off */}
        <div className={`pt-2 border-t space-y-1.5 ${hairline}`}>
          <div className="flex items-center justify-between">
            <span className={`text-[8px] uppercase font-bold ${muted}`}>
              Pre-Flight Sign-Off ({summary.checklistDone}/{summary.checklistTotal})
            </span>
            <button
              onClick={onResetChecklist}
              className={`text-[8px] uppercase underline underline-offset-2 ${muted} hover:opacity-100`}
            >
              Reset
            </button>
          </div>
          {CHECK_LABELS.map((c) => {
            const checked = Boolean(checklist[c.key]);
            return (
              <label
                key={c.key}
                className={`flex items-start gap-2 px-2 py-1.5 rounded border cursor-pointer transition-colors ${hairline} ${
                  checked
                    ? isLightStage
                      ? "bg-emerald-50/80"
                      : "bg-emerald-950/28"
                    : isLightStage
                    ? "bg-black/[0.02] hover:bg-black/[0.04]"
                    : "bg-white/[0.03] hover:bg-white/[0.06]"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggleCheck(c.key)}
                  className="mt-0.5 accent-emerald-500"
                />
                <span className={`leading-snug ${checked ? "font-bold" : ""}`}>
                  {c.label}
                </span>
              </label>
            );
          })}
        </div>

        <button
          onClick={onOpenMach3Verify}
          className={`w-full py-1.5 rounded border text-[8.5px] font-bold uppercase transition-colors ${
            isLightStage
              ? "bg-slate-900 text-white border-slate-900 hover:bg-slate-800"
              : "bg-cyan-400/20 text-cyan-200 border-cyan-400/55 hover:bg-cyan-400/30"
          }`}
        >
          Run Mach3 Collision Trace ({origin})
        </button>
      </div>
    </aside>
  );
};
