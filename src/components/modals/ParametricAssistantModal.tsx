import React, { useState, useMemo } from "react";
import { X, ArrowLeft, ArrowRight, Check, Dices, GitBranch } from "lucide-react";
import { useDesignStore } from "../../state/useDesignStore";
import {
  DesignParameters,
  SurfacePatternMode,
  SurfacePatternZone,
  WoodFinish,
} from "../../types/design";
import { getDefaultSurfacePattern } from "../../geometry/surfacePatternEngine";
import { getDefaultSculptState } from "../../geometry/sculptMeshEngine";

interface TreeAnswers {
  useCase: "dining" | "serving" | "ladle" | "tasting" | "paddle" | "sculptural";
  material: WoodFinish;
  patternMode: SurfacePatternMode;
  patternZone: SurfacePatternZone;
  blockThicknessMm: number;
  carveDepthMm: number;
  seed: number;
}

const USE_CASES: Array<{
  id: TreeAnswers["useCase"];
  title: string;
  desc: string;
  preset: Partial<DesignParameters>;
}> = [
  {
    id: "dining",
    title: "Dining & Eating",
    desc: "Balanced ergonomic grip with shallow smooth bowl.",
    preset: { overallLength: 195, bowlLength: 56, bowlWidth: 42, bowlDepth: 11, neckWidth: 12, handleWidth: 16, handleThickness: 10, wallThickness: 2.8, curvature: 45 },
  },
  {
    id: "serving",
    title: "Serving Spoon",
    desc: "Generous deep scoop with extended leverage handle.",
    preset: { overallLength: 280, bowlLength: 82, bowlWidth: 62, bowlDepth: 18, neckWidth: 16, handleWidth: 22, handleThickness: 14, wallThickness: 3.6, curvature: 55 },
  },
  {
    id: "ladle",
    title: "Deep Ladle",
    desc: "High-volume cavity with reinforced curved neck.",
    preset: { overallLength: 310, bowlLength: 78, bowlWidth: 74, bowlDepth: 28, neckWidth: 18, handleWidth: 22, handleThickness: 16, wallThickness: 4.0, curvature: 68 },
  },
  {
    id: "tasting",
    title: "Minimal Tasting",
    desc: "Precision slender profile for coffee, spices, or tea.",
    preset: { overallLength: 148, bowlLength: 42, bowlWidth: 28, bowlDepth: 8, neckWidth: 9, handleWidth: 12, handleThickness: 7, wallThickness: 2.4, curvature: 35 },
  },
  {
    id: "paddle",
    title: "Kitchen / Mixing Paddle",
    desc: "Flat wide blade with thick durable spine.",
    preset: { overallLength: 360, bowlLength: 105, bowlWidth: 68, bowlDepth: 5, neckWidth: 24, handleWidth: 28, handleThickness: 16, wallThickness: 4.5, curvature: 18, bladeShape: "rectangular" },
  },
  {
    id: "sculptural",
    title: "Posthuman Art Piece",
    desc: "Dramatic organic proportions primed for carved reliefs.",
    preset: { overallLength: 255, bowlLength: 74, bowlWidth: 58, bowlDepth: 16, neckWidth: 11, handleWidth: 26, handleThickness: 14, wallThickness: 3.2, curvature: 78 },
  },
];

const MATERIALS: Array<{ id: WoodFinish; name: string; note: string }> = [
  { id: "wood_walnut", name: "Black Walnut", note: "Dense dark hardwood · crisp CNC relief" },
  { id: "wood_maple", name: "Hard Maple", note: "Tight pale grain · ideal for fine lines" },
  { id: "wood_cherry", name: "Cherry", note: "Warm satin finish · balanced carving" },
  { id: "wood_olive", name: "Olivewood", note: "High figure · bold differential growth" },
  { id: "wood_ash", name: "White Ash", note: "Strong flexible neck · lightweight" },
  { id: "technical", name: "Polymer / Composite", note: "Uniform block · ultra-fine tolerances" },
];

export const ParametricAssistantModal: React.FC = () => {
  const {
    design,
    isAssistantModalOpen,
    setAssistantModalOpen,
    updateParametersBatch,
    setRenderStyle,
    setViewMode,
    setSaveToastMessage,
  } = useDesignStore();

  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<TreeAnswers>({
    useCase: "dining",
    material: design.displaySettings.renderStyle || "wood_walnut",
    patternMode: "hybrid",
    patternZone: "full",
    blockThicknessMm: 32,
    carveDepthMm: 0.9,
    seed: design.parameters.surfacePattern?.seed ?? 4072,
  });

  const decisionSummary = useMemo(() => {
    const uc = USE_CASES.find((u) => u.id === answers.useCase)!;
    const mat = MATERIALS.find((m) => m.id === answers.material)!;
    return { uc, mat };
  }, [answers]);

  if (!isAssistantModalOpen) return null;

  const steps = ["Use Case", "Material", "Carved Pattern", "CNC Block", "Apply"];

  const handleApplyTree = () => {
    const basePreset = decisionSummary.uc.preset;
    const pattern = {
      ...getDefaultSurfacePattern(answers.seed),
      enabled: answers.patternMode !== "none",
      seed: answers.seed,
      mode: answers.patternMode,
      zone: answers.patternZone,
      cncBlockThicknessMm: answers.blockThicknessMm,
      carveDepthMm: answers.carveDepthMm,
    };

    updateParametersBatch({
      ...basePreset,
      handleLength: Math.max(40, (basePreset.overallLength || 220) - (basePreset.bowlLength || 65)),
      maximumWidth: Math.max(basePreset.bowlWidth || 46, basePreset.handleWidth || 18),
      surfacePattern: pattern,
      sculptState: getDefaultSculptState(),
    });
    setRenderStyle(answers.material);
    setViewMode("2.5d");
    setAssistantModalOpen(false);
    setSaveToastMessage(`Decision tree applied: ${decisionSummary.uc.title} · Seed #${answers.seed}`);
  };

  return (
    <div className="fixed inset-0 z-[100050] bg-black/80 flex items-center justify-center p-4 font-mono">
      <div className="w-full max-w-2xl bg-[#070B12] border border-cyan-500/35 rounded-xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#0A101B] border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <GitBranch className="w-4 h-4 text-cyan-400" />
            <div>
              <h2 className="text-sm font-bold tracking-[0.14em] text-cyan-300 uppercase">
                Parametric Decision Tree Assistant
              </h2>
              <p className="text-[11px] text-slate-400 font-sans">
                Deterministic branching guide to configure geometry, surface relief, and CNC stock.
              </p>
            </div>
          </div>
          <button
            onClick={() => setAssistantModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="grid grid-cols-5 border-b border-slate-800 bg-[#05080F]">
          {steps.map((label, idx) => (
            <button
              key={label}
              onClick={() => setStep(idx)}
              className={`py-2 text-[10px] font-bold uppercase tracking-wider border-b-2 transition-colors ${
                step === idx
                  ? "border-cyan-400 text-cyan-300 bg-cyan-500/5"
                  : idx < step
                  ? "border-emerald-500/60 text-emerald-400"
                  : "border-transparent text-slate-500 hover:text-slate-300"
              }`}
            >
              0{idx + 1} · {label}
            </button>
          ))}
        </div>

        {/* Branch Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {step === 0 && (
            <div className="space-y-3">
              <div className="text-xs text-slate-300 font-sans">
                1. What primary function should this spoon fulfill?
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {USE_CASES.map((uc) => {
                  const active = answers.useCase === uc.id;
                  return (
                    <button
                      key={uc.id}
                      onClick={() => setAnswers((a) => ({ ...a, useCase: uc.id }))}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        active
                          ? "bg-cyan-500/10 border-cyan-400 text-white"
                          : "bg-[#0B101B] border-slate-800 text-slate-300 hover:border-slate-600"
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between">
                        <span>{uc.title}</span>
                        {active && <Check className="w-3.5 h-3.5 text-cyan-400" />}
                      </div>
                      <p className="text-[11px] text-slate-400 font-sans mt-1">{uc.desc}</p>
                      <div className="text-[10px] text-cyan-400/90 mt-2 tabular-nums">
                        {uc.preset.overallLength}×{uc.preset.bowlWidth}×{uc.preset.bowlDepth} mm
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <div className="text-xs text-slate-300 font-sans">
                2. Select the solid stock material for 3-axis machining:
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {MATERIALS.map((mat) => {
                  const active = answers.material === mat.id;
                  return (
                    <button
                      key={mat.id}
                      onClick={() => setAnswers((a) => ({ ...a, material: mat.id }))}
                      className={`p-3 rounded-lg border text-left transition-colors ${
                        active
                          ? "bg-amber-500/10 border-amber-400 text-white"
                          : "bg-[#0B101B] border-slate-800 text-slate-300 hover:border-slate-600"
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center justify-between">
                        <span>{mat.name}</span>
                        {active && <Check className="w-3.5 h-3.5 text-amber-400" />}
                      </div>
                      <p className="text-[11px] text-slate-400 font-sans mt-1">{mat.note}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="text-xs text-slate-300 font-sans">
                3. Choose procedural 2D vector carving mapped onto the curved spoon surface:
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: "parallel", label: "Parallel Lines", desc: "Clean harmonic machining ridges" },
                  { id: "differential_growth", label: "Differential Growth", desc: "Organic meandering relief curve" },
                  { id: "hybrid", label: "Hybrid Vector", desc: "Combines parallel + growth layers" },
                  { id: "none", label: "Pure Smooth", desc: "No surface engraving vector paths" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    onClick={() => setAnswers((a) => ({ ...a, patternMode: opt.id as SurfacePatternMode }))}
                    className={`p-3 rounded-lg border text-left transition-colors ${
                      answers.patternMode === opt.id
                        ? "bg-cyan-500/10 border-cyan-400 text-white"
                        : "bg-[#0B101B] border-slate-800 text-slate-300 hover:border-slate-600"
                    }`}
                  >
                    <div className="text-xs font-bold">{opt.label}</div>
                    <p className="text-[11px] text-slate-400 font-sans mt-1">{opt.desc}</p>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2">
                {(["bowl", "handle", "full"] as SurfacePatternZone[]).map((z) => (
                  <button
                    key={z}
                    onClick={() => setAnswers((a) => ({ ...a, patternZone: z }))}
                    className={`py-2 rounded border text-xs font-bold uppercase ${
                      answers.patternZone === z
                        ? "bg-amber-500/15 border-amber-400 text-amber-300"
                        : "bg-[#0B101B] border-slate-800 text-slate-400 hover:text-white"
                    }`}
                  >
                    Zone: {z}
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="text-xs text-slate-300 font-sans">
                4. Configure CNC double-sequence block thickness, carve depth, and procedural seed:
              </div>
              <div className="space-y-3 bg-[#0B101B] border border-slate-800 rounded-lg p-4">
                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">STOCK BLOCK THICKNESS</span>
                    <span className="text-cyan-300 font-bold tabular-nums">{answers.blockThicknessMm} mm</span>
                  </div>
                  <input
                    type="range"
                    min="20"
                    max="60"
                    step="1"
                    value={answers.blockThicknessMm}
                    onChange={(e) => setAnswers((a) => ({ ...a, blockThicknessMm: Number(e.target.value) }))}
                    className="w-full accent-cyan-400"
                  />
                </label>

                <label className="block space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-400">RELIEF CARVE DEPTH</span>
                    <span className="text-amber-300 font-bold tabular-nums">{answers.carveDepthMm.toFixed(1)} mm</span>
                  </div>
                  <input
                    type="range"
                    min="0.3"
                    max="2.5"
                    step="0.1"
                    value={answers.carveDepthMm}
                    onChange={(e) => setAnswers((a) => ({ ...a, carveDepthMm: Number(e.target.value) }))}
                    className="w-full accent-amber-400"
                  />
                </label>

                <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-3">
                  <span className="text-xs text-slate-400">PROCEDURAL SEED</span>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      value={answers.seed}
                      onChange={(e) => setAnswers((a) => ({ ...a, seed: Math.max(1, parseInt(e.target.value, 10) || 1) }))}
                      className="w-24 bg-[#05080F] border border-slate-700 rounded px-2 py-1 text-xs text-amber-300 font-bold text-center tabular-nums"
                    />
                    <button
                      onClick={() => setAnswers((a) => ({ ...a, seed: Math.floor(1000 + Math.random() * 89999) }))}
                      className="px-2.5 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 border border-cyan-500/40 text-cyan-300 text-xs flex items-center gap-1"
                    >
                      <Dices className="w-3.5 h-3.5" />
                      <span>Roll</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-3">
              <div className="text-xs text-slate-300 font-sans">
                5. Review decision-tree output before launching the open 3D sculpt viewport:
              </div>
              <div className="bg-[#0B101B] border border-cyan-500/30 rounded-lg divide-y divide-slate-800 text-xs">
                {[
                  ["Use Case", decisionSummary.uc.title],
                  ["Dimensions", `${decisionSummary.uc.preset.overallLength} × ${decisionSummary.uc.preset.bowlWidth} × ${decisionSummary.uc.preset.bowlDepth} mm`],
                  ["Material Block", `${decisionSummary.mat.name} (${answers.blockThicknessMm}mm thick)`],
                  ["Surface Vector", `${answers.patternMode.replace("_", " ").toUpperCase()} · ${answers.patternZone.toUpperCase()}`],
                  ["Carve Depth", `${answers.carveDepthMm.toFixed(1)} mm`],
                  ["Deterministic Seed", `#${answers.seed}`],
                ].map(([k, v]) => (
                  <div key={k} className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-slate-400 uppercase text-[11px]">{k}</span>
                    <span className="text-slate-100 font-bold tabular-nums">{v}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 bg-[#0A101B] border-t border-slate-800 flex items-center justify-between">
          <button
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            disabled={step === 0}
            className="px-3 py-1.5 rounded-lg border border-slate-700 text-slate-300 hover:text-white disabled:opacity-30 text-xs font-bold flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </button>

          {step < steps.length - 1 ? (
            <button
              onClick={() => setStep((s) => Math.min(steps.length - 1, s + 1))}
              className="px-4 py-1.5 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold flex items-center gap-1.5"
            >
              <span>Next</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={handleApplyTree}
              className="px-4 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Generate &amp; Open 3D Sculpt</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
