import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { STUDIO_SHORTCUT_LIST } from "../../utils/studioShortcuts";

export const WALKTHROUGH_STORAGE_KEY = "spoongym_walkthrough_done_v1";

interface QuickWalkthroughModalProps {
  isLightStage: boolean;
  isWarmMineral: boolean;
  onClose: () => void;
  onJumpToTab?: (tab: "render" | "stress" | "patterns" | "remesh") => void;
  onOpenBay?: () => void;
}

const STEPS = [
  {
    id: "stock",
    index: "01",
    title: "Stock, Bark Branches & Corner L-Clamps",
    summary:
      "Start with how the wood sits on your Mach3 table: rectangular hardwood blanks or cylindrical bark-branch sections held by 12 mm / 18 mm plywood L-clamps.",
    tips: [
      "Click 01 Stock in the top bar to tune root, mid, and tip branch diameters plus auto-skim pass.",
      "Inspect exact screw-hole coordinates and bright-red clearance warning zones before designing inside the billet.",
      "Use Bay to place multiple G54–G59 blanks across the T-slot table.",
    ],
  },
  {
    id: "sculpt",
    index: "02",
    title: "02 Vector 2D & 03 3D Quad Sculpt",
    summary:
      "Top and Front 2D Bézier edits propagate 1:1 into a pole-free Catmull-Clark subdivided quad mesh with crisp parallel and contour-iso line textures.",
    tips: [
      "Toggle 02 Vector to refine Top outline and Front elevation thickness, tip lift, and bowl depth.",
      "In 03 Sculpt, tune Subdiv Planes, Remesh density, and line texture spacing, angle, wave, and iso rings.",
      "Press 1–4 for Iso, Top, Side, and Front views, or click Focus to recenter.",
    ],
  },
  {
    id: "sim",
    index: "03",
    title: "04 Simulate & Optimize",
    summary:
      "Check structural safety before machining using Euler-Bernoulli stress, Hankinson wood grain angle, and real-time material optimization.",
    tips: [
      "Click 04 Sim to overlay stress heatmaps across real hardwood PBR finishes.",
      "Adjust grain angle (-45°..+45°), applied load, and safety factor targets.",
      "Use the Remesh & Planes tools to add neck thickness or drop unnecessary mass.",
    ],
  },
  {
    id: "export",
    index: "04",
    title: "05 Mach3 CAM & 06 Export Pack",
    summary:
      "Verify corner L-clamp screw collisions in 3D and G-code, then export the complete organized process bundle for your workshop.",
    tips: [
      "Click 05 CAM for Mach3 feeds/speeds, screw collision checks, and Seq A/B .tap files with warning comments.",
      "Click 06 Export to download binary .stl, .obj, .3mf, both SVG/DXF diagrams, G-code, PDF shop sheet, and the .zip pack.",
      "Press ? anytime to reopen this guide and shortcut reference.",
    ],
  },
];

export const QuickWalkthroughModal: React.FC<QuickWalkthroughModalProps> = ({
  isLightStage,
  isWarmMineral,
  onClose,
  onJumpToTab,
  onOpenBay,
}) => {
  const [stepIdx, setStepIdx] = useState(0);
  const step = STEPS[stepIdx];
  const isLast = stepIdx === STEPS.length - 1;

  const markDoneAndClose = () => {
    try {
      window.localStorage.setItem(WALKTHROUGH_STORAGE_KEY, "1");
    } catch {
      // Ignore storage failures in restricted contexts
    }
    onClose();
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        markDoneAndClose();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setStepIdx((i) => Math.min(STEPS.length - 1, i + 1));
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setStepIdx((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/96 border border-[#3b312d]/8 text-[#2d2522] shadow-[0_18px_48px_rgba(59,49,45,0.14)]"
      : "bg-white/96 border border-slate-900/8 text-slate-900 shadow-[0_18px_48px_rgba(15,23,42,0.12)]"
    : "bg-[#0d1524]/95 border border-white/12 text-slate-100 shadow-[0_20px_56px_rgba(0,0,0,0.52)]";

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
      ? "bg-[#3b312d]/[0.05] text-[#4a3e38] hover:bg-[#3b312d]/[0.1] border-transparent"
      : "bg-slate-900/[0.04] text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.08] border-transparent"
    : "bg-white/[0.07] text-slate-200 hover:text-white hover:bg-white/[0.14] border-transparent";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/35"
      role="dialog"
      aria-modal="true"
      aria-label="Quick Maker Guide"
      onClick={markDoneAndClose}
    >
      <div
        className={`w-[min(94vw,460px)] rounded-2xl p-5 font-mono space-y-4 ${panelCls}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className={`text-[9px] uppercase tracking-[0.16em] font-bold tabular-nums ${muted}`}>
              Quick Guide · {step.index} / 0{STEPS.length}
            </div>
            <h2 className="text-[14px] font-bold tracking-tight leading-tight">
              {step.title}
            </h2>
          </div>
          <button
            onClick={markDoneAndClose}
            className={`p-1 rounded-lg transition-colors ${chipOff}`}
            aria-label="Close guide"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Step Indicator Bars */}
        <div className="flex gap-1.5" aria-hidden="true">
          {STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setStepIdx(idx)}
              className={`h-1 flex-1 rounded-full transition-colors ${
                idx === stepIdx
                  ? isLightStage
                    ? isWarmMineral
                      ? "bg-[#3b312d]"
                      : "bg-slate-900"
                    : "bg-white"
                  : isLightStage
                  ? "bg-slate-900/12"
                  : "bg-white/18"
              }`}
            />
          ))}
        </div>

        {/* Step Content */}
        <div className="space-y-3">
          <p className={`text-[11px] font-sans leading-relaxed ${muted}`}>
            {step.summary}
          </p>

          <ul className="space-y-1.5 font-sans text-[11px] leading-snug">
            {step.tips.map((tip, i) => (
              <li key={i} className="flex items-start gap-2">
                <span className={`font-mono text-[9px] mt-0.5 tabular-nums opacity-55`}>
                  0{i + 1}
                </span>
                <span>{tip}</span>
              </li>
            ))}
          </ul>

          {/* Live Shortcut Cheatsheet on Step 4 */}
          {step.id === "shortcuts" && (
            <div
              className={`rounded-xl p-3 space-y-1.5 ${
                isLightStage
                  ? isWarmMineral
                    ? "bg-[#3b312d]/[0.04]"
                    : "bg-slate-900/[0.03]"
                  : "bg-white/[0.05]"
              }`}
            >
              <div className={`text-[8.5px] uppercase tracking-[0.14em] font-bold ${muted}`}>
                Keyboard Shortcuts
              </div>
              <div className="grid grid-cols-1 gap-1 text-[9.5px]">
                {STUDIO_SHORTCUT_LIST.map((sc) => (
                  <div key={sc.keys} className="flex items-center justify-between gap-2">
                    <span className={`font-sans ${muted}`}>{sc.label}</span>
                    <kbd
                      className={`px-1.5 py-0.5 rounded font-mono text-[8.5px] font-bold whitespace-nowrap shrink-0 ${
                        isLightStage ? "bg-white/90 text-slate-800 shadow-[0_1px_2px_rgba(15,23,42,0.06)]" : "bg-white/10 text-white"
                      }`}
                    >
                      {sc.keys}
                    </kbd>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Contextual Jump Action */}
          {step.id === "material" && onJumpToTab && (
            <button
              onClick={() => {
                onJumpToTab("stress");
                markDoneAndClose();
              }}
              className={`px-2.5 py-1.5 rounded-lg text-[9.5px] font-bold uppercase transition-colors ${chipOff}`}
            >
              Open Stress &amp; Grain Hub →
            </button>
          )}
          {step.id === "bay" && onOpenBay && (
            <button
              onClick={() => {
                onOpenBay();
                markDoneAndClose();
              }}
              className={`px-2.5 py-1.5 rounded-lg text-[9.5px] font-bold uppercase transition-colors ${chipOff}`}
            >
              Open Table Bay →
            </button>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            disabled={stepIdx === 0}
            className={`px-2.5 py-1.5 rounded-lg text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors disabled:opacity-30 ${chipOff}`}
          >
            <ChevronLeft className="w-3 h-3" />
            <span>Back</span>
          </button>

          <button
            onClick={isLast ? markDoneAndClose : () => setStepIdx((i) => i + 1)}
            className={`px-3 py-1.5 rounded-lg text-[9.5px] font-bold uppercase flex items-center gap-1 transition-colors ${chipOn}`}
          >
            <span>{isLast ? "Done" : "Next"}</span>
            {!isLast && <ChevronRight className="w-3 h-3" />}
          </button>
        </div>
      </div>
    </div>
  );
};
