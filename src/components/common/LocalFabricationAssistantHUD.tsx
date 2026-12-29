import React, { useState } from "react";
import {
  CheckCircle2,
  AlertTriangle,
  Sliders,
  Copy,
  Check,
  ShieldCheck,
  Cpu,
  X,
} from "lucide-react";
import {
  AdvisorRecommendation,
  buildCompactRedactedAgentBrief,
  LocalAdvisorInput,
} from "../../analysis/localFabricationAdvisor";

interface LocalFabricationAssistantHUDProps {
  advisorInput: LocalAdvisorInput;
  recommendations: AdvisorRecommendation[];
  isLightStage: boolean;
  isWarmMineral: boolean;
  onApplyQuickFix: (
    actionKey: NonNullable<AdvisorRecommendation["actionKey"]>
  ) => void;
  onClose: () => void;
}

export const LocalFabricationAssistantHUD: React.FC<
  LocalFabricationAssistantHUDProps
> = ({
  advisorInput,
  recommendations,
  isLightStage,
  isWarmMineral,
  onApplyQuickFix,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/94 border border-[#3b312d]/8 text-[#2d2522] shadow-[0_10px_32px_rgba(59,49,45,0.08)]"
      : "bg-white/92 border border-slate-900/8 text-slate-900 shadow-[0_10px_32px_rgba(15,23,42,0.07)]"
    : "bg-[#0d1524]/92 border border-white/12 text-white shadow-[0_14px_38px_rgba(0,0,0,0.44)]";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-slate-300/75";

  const chipOn = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d] text-[#faf7f4] border-transparent"
      : "bg-slate-900 text-white border-transparent"
    : "bg-white/92 text-slate-950 border-transparent";

  const chipOff = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d]/[0.05] hover:bg-[#3b312d]/[0.1] border-transparent text-[#4a3e38]"
      : "bg-slate-900/[0.04] hover:bg-slate-900/[0.08] border-transparent text-slate-700"
    : "bg-white/[0.07] hover:bg-white/[0.14] border-transparent text-slate-200";

  const copyBrief = async () => {
    const text = buildCompactRedactedAgentBrief(advisorInput);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <aside
      aria-label="Local Zero-Token Woodcraft Fabrication Assistant"
      className={`fixed right-3 top-[56px] z-30 w-[348px] max-w-[calc(100vw-1.5rem)] max-h-[76vh] flex flex-col rounded-xl font-mono text-[10px] overflow-hidden ${panelCls}`}
    >
      <div className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Cpu className="w-3.5 h-3.5 shrink-0 opacity-75" />
          <div className="min-w-0">
            <div className="text-[10.5px] font-bold uppercase tracking-[0.12em] truncate">
              Local Fab Advisor
            </div>
            <div className={`text-[8.5px] flex items-center gap-1 ${muted}`}>
              <ShieldCheck className="w-2.5 h-2.5 text-emerald-600" />
              <span>Offline · 0 API Keys · 0 Tokens</span>
            </div>
          </div>
        </div>
        <button
          onClick={onClose}
          className={`p-1 rounded-lg transition-colors ${
            isLightStage ? "hover:bg-black/[0.06]" : "hover:bg-white/12"
          }`}
          title="Close advisor"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="px-3.5 pb-2 pt-1 space-y-2 overflow-y-auto">
        {recommendations.map((rec) => (
          <div
            key={rec.id}
            className={`rounded-xl p-2.5 space-y-1 ${
              isLightStage ? "bg-slate-900/[0.03]" : "bg-white/[0.05]"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-1.5 min-w-0">
                {rec.severity === "optimal" ? (
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                ) : rec.severity === "caution" ? (
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-500 shrink-0 mt-0.5" />
                ) : (
                  <Sliders className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div className="min-w-0">
                  <div className="text-[9.5px] font-bold leading-snug">
                    {rec.title}
                  </div>
                  <div className={`text-[9.5px] font-sans leading-snug mt-0.5 ${muted}`}>
                    {rec.detail}
                  </div>
                </div>
              </div>
            </div>
            {rec.actionKey && rec.actionLabel && (
              <div className="pt-1 flex justify-end">
                <button
                  onClick={() => onApplyQuickFix(rec.actionKey!)}
                  className={`px-2 py-0.5 rounded-lg text-[8.5px] font-bold uppercase transition-colors ${chipOff}`}
                >
                  {rec.actionLabel}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="px-3.5 pb-3.5 pt-1.5 space-y-1.5 shrink-0">
        <button
          onClick={copyBrief}
          className={`w-full rounded-lg px-2.5 py-1.5 text-[9.5px] font-bold uppercase flex items-center justify-center gap-1.5 transition-colors ${chipOn}`}
          title="Copies a privacy-redacted ~180-token JSON brief for local AI agents (Ollama, LM Studio, CLI)"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3" />
              <span>Copied Redacted Brief</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy Local Agent Brief (~180 tok)</span>
            </>
          )}
        </button>
        <div className={`text-[8px] font-sans text-center ${muted}`}>
          Personal info stripped automatically. Paste into Ollama, LM Studio, or any open agent.
        </div>
      </div>
    </aside>
  );
};
