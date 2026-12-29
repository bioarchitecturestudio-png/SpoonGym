import React from "react";
import { AlertTriangle, ShieldAlert, ShieldCheck, X } from "lucide-react";
import { MachiningSafetySummary } from "./MachiningSafetyHUD";

interface SafetyGateModalProps {
  actionLabel: string;
  originCode: string;
  summary: MachiningSafetySummary;
  isLightStage: boolean;
  isWarmMineral: boolean;
  onOpenSafety: () => void;
  onOverrideAndProceed: () => void;
  onCancel: () => void;
}

export const SafetyGateModal: React.FC<SafetyGateModalProps> = ({
  actionLabel,
  originCode,
  summary,
  isLightStage,
  isWarmMineral,
  onOpenSafety,
  onOverrideAndProceed,
  onCancel,
}) => {
  const failing = summary.autoChecks.filter((c) => c.level !== "pass");
  const missingChecklist = summary.checklistTotal - summary.checklistDone;

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/96 border border-[#3b312d]/10 text-[#2d2522] shadow-[0_20px_52px_rgba(59,49,45,0.18)]"
      : "bg-white/96 border border-slate-900/10 text-slate-900 shadow-[0_20px_52px_rgba(15,23,42,0.16)]"
    : "bg-[#0d1524]/95 border border-white/12 text-slate-100 shadow-[0_24px_60px_rgba(0,0,0,0.56)]";

  const muted = isLightStage ? "text-slate-500" : "text-slate-300/75";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/38"
      role="dialog"
      aria-modal="true"
      aria-label="Machining Safety Gate Warning"
    >
      <div className={`w-full max-w-[420px] rounded-2xl font-mono overflow-hidden ${panelCls}`}>
        <div className="px-4 pt-3.5 pb-1 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            {summary.overall === "hold" ? (
              <ShieldAlert className="w-4 h-4 text-rose-500 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
            )}
            <span className="text-[11px] font-bold uppercase tracking-[0.14em] truncate">
              Safety Check · {originCode}
            </span>
          </div>
          <button
            onClick={onCancel}
            className={`p-1 rounded-lg transition-colors ${isLightStage ? "hover:bg-black/[0.06]" : "hover:bg-white/12"}`}
            aria-label="Cancel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="p-4 pt-2 space-y-3 text-[10px]">
          <p className="leading-relaxed font-sans text-[11px] opacity-85">
            Before proceeding to <span className="font-bold font-mono text-[10px]">{actionLabel}</span>, review the
            active safety warnings or incomplete pre-flight steps below:
          </p>

          {failing.length > 0 && (
            <div className="space-y-1.5">
              {failing.map((item) => (
                <div
                  key={item.id}
                  className={`px-3 py-2 rounded-xl ${
                    item.level === "hold"
                      ? isLightStage
                        ? "bg-rose-500/[0.08]"
                        : "bg-rose-500/14"
                      : isLightStage
                      ? "bg-amber-500/[0.1]"
                      : "bg-amber-500/14"
                  }`}
                >
                  <div className="font-bold uppercase text-[9px]">{item.label}</div>
                  <div className={`text-[9px] mt-0.5 font-sans ${muted}`}>{item.detail}</div>
                </div>
              ))}
            </div>
          )}

          {missingChecklist > 0 && (
            <div className={`px-3 py-2 rounded-xl ${isLightStage ? "bg-slate-900/[0.04]" : "bg-white/[0.05]"}`}>
              <div className="font-bold uppercase text-[9px]">
                Pre-Flight Sign-Off Incomplete
              </div>
              <div className={`text-[9px] mt-0.5 font-sans ${muted}`}>
                {missingChecklist} of {summary.checklistTotal} operator checks still unchecked
                (PPE, clamps, {originCode} zero, collet, dry run).
              </div>
            </div>
          )}

          <div className="pt-1 flex flex-wrap items-center justify-end gap-1.5">
            <button
              onClick={onCancel}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-bold uppercase transition-colors ${
                isLightStage
                  ? "bg-slate-900/[0.04] text-slate-700 hover:bg-slate-900/[0.08]"
                  : "bg-white/[0.06] text-slate-200 hover:bg-white/[0.12]"
              }`}
            >
              Cancel
            </button>
            <button
              onClick={onOpenSafety}
              className={`px-3 py-1.5 rounded-lg text-[9px] font-bold uppercase flex items-center gap-1 transition-colors ${
                isLightStage
                  ? "bg-slate-900 text-white hover:bg-slate-800"
                  : "bg-white/92 text-slate-950 hover:bg-white"
              }`}
            >
              <ShieldCheck className="w-3 h-3" />
              Open Safety
            </button>
            <button
              onClick={onOverrideAndProceed}
              className="px-3 py-1.5 rounded-lg text-[9px] font-bold uppercase bg-amber-500/18 text-amber-600 dark:text-amber-300 hover:bg-amber-500/28 transition-colors"
            >
              Override &amp; Proceed
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
