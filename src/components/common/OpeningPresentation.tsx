import React, { useEffect, useState } from "react";
import { GoldenRatioLogo } from "./GoldenRatioLogo";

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
          "radial-gradient(circle at 50% 50%, rgba(248, 245, 242, 0.25) 0%, rgba(243, 239, 235, 0.56) 55%, rgba(230, 224, 218, 0.82) 100%)",
      }}
      aria-label="Opening presentation"
    >
      <div className="relative flex flex-col items-center gap-3 px-9 py-6 text-center select-none">
        {/* Hairline optical reticle corners */}
        <span className="absolute top-0 left-0 w-4 h-4 border-t border-l border-[#3b312d]/45" />
        <span className="absolute top-0 right-0 w-4 h-4 border-t border-r border-[#3b312d]/45" />
        <span className="absolute bottom-0 left-0 w-4 h-4 border-b border-l border-[#3b312d]/45" />
        <span className="absolute bottom-0 right-0 w-4 h-4 border-b border-r border-[#3b312d]/45" />

        <GoldenRatioLogo variant="iconOnly" tone="mineral" className="scale-125 mb-1" />

        <div className="text-[10px] font-mono uppercase tracking-[0.38em] text-[#6d5d55]">
          Local Woodcraft · Open Source
        </div>
        <h1 className="text-2xl sm:text-4xl font-mono font-bold uppercase tracking-[0.26em] text-[#2d2522]">
          SpoonGym
        </h1>
        <div className="w-40 h-px bg-gradient-to-r from-transparent via-[#3b312d]/45 to-transparent" />
        <div className="text-[9.5px] font-mono uppercase tracking-[0.28em] text-[#7a6b63]">
          Generative spoon generator · TopoMesh &amp; 3-Axis CNC
        </div>
      </div>
    </div>
  );
};
