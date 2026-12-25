import React, { useEffect, useState } from "react";

interface OpeningPresentationProps {
  onComplete?: () => void;
}

export const OpeningPresentation: React.FC<OpeningPresentationProps> = ({
  onComplete,
}) => {
  const [phase, setPhase] = useState<"intro" | "fade" | "done">(() => {
    if (typeof window !== "undefined") {
      if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
        return "done";
      }
    }
    return "intro";
  });

  useEffect(() => {
    if (phase === "done") return;

    const fadeTimer = window.setTimeout(() => {
      setPhase("fade");
    }, 900);

    const doneTimer = window.setTimeout(() => {
      setPhase("done");
      onComplete?.();
    }, 1550);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [phase, onComplete]);

  if (phase === "done") return null;

  const dismiss = () => {
    setPhase("done");
    onComplete?.();
  };

  return (
    <div
      id="opening-presentation-overlay"
      onClick={dismiss}
      className={`fixed inset-0 z-[100080] flex items-center justify-center pointer-events-auto cursor-pointer transition-opacity duration-700 ease-out ${
        phase === "fade" ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      style={{
        background:
          "radial-gradient(circle at 50% 50%, rgba(255, 255, 255, 0.14) 0%, rgba(243, 246, 250, 0.42) 55%, rgba(226, 234, 244, 0.72) 100%)",
      }}
      aria-label="Opening presentation"
    >
      <div className="relative flex flex-col items-center gap-3 px-9 py-6 text-center select-none">
        {/* Hairline optical reticle corners */}
        <span className="absolute top-0 left-0 w-4 h-4 border-t border-l border-slate-900/45" />
        <span className="absolute top-0 right-0 w-4 h-4 border-t border-r border-slate-900/45" />
        <span className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-slate-900/45" />
        <span className="absolute bottom-0 right-0 w-4 h-4 border-b border-r border-slate-900/45" />

        <div className="text-[10px] font-mono uppercase tracking-[0.42em] text-slate-600">
          BioArchitecture Studio
        </div>
        <h1 className="text-2xl sm:text-4xl font-mono font-bold uppercase tracking-[0.26em] text-slate-950">
          Spoon Generator
        </h1>
        <div className="w-40 h-px bg-gradient-to-r from-transparent via-slate-900/50 to-transparent" />
        <div className="text-[9.5px] font-mono uppercase tracking-[0.28em] text-slate-500">
          Parametric 3D · Vector &amp; CNC Pipeline
        </div>
      </div>
    </div>
  );
};
