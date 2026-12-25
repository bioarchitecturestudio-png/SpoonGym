import React from "react";

interface GoldenRatioLogoProps {
  variant?: "compact" | "badge" | "full" | "iconOnly";
  tone?: "dark" | "light" | "mineral";
  className?: string;
}

/**
 * Minimalist architectural emblem for SpoonGym — Generative spoon generator.
 * Pure vector geometry (no blur aura, no pulsating dots, zero external assets).
 */
export const GoldenRatioLogo: React.FC<GoldenRatioLogoProps> = ({
  variant = "badge",
  tone = "dark",
  className = "",
}) => {
  const isLarge = variant === "full";
  const isSmall = variant === "compact" || variant === "iconOnly";

  const strokePrimary =
    tone === "light" ? "#1e293b" : tone === "mineral" ? "#3b312d" : "#f5efe9";
  const strokeTerracotta =
    tone === "light" ? "#9b5b47" : tone === "mineral" ? "#8a5241" : "#d0927b";
  const ringStroke =
    tone === "light" ? "rgba(15,23,42,0.18)" : tone === "mineral" ? "rgba(59,49,45,0.22)" : "rgba(245,239,233,0.22)";
  const textPrimary =
    tone === "light" ? "text-slate-900" : tone === "mineral" ? "text-[#2d2522]" : "text-[#f5efe9]";
  const textMuted =
    tone === "light" ? "text-slate-500" : tone === "mineral" ? "text-[#7a6b63]" : "text-[#b6a69c]";

  return (
    <div
      id="spoongym-brand-logo"
      className={`relative flex items-center select-none ${className}`}
    >
      <svg
        viewBox="0 0 64 64"
        className={`${
          isSmall ? "w-7 h-7" : isLarge ? "w-14 h-14" : "w-8 h-8"
        } shrink-0`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        {/* Minimalist golden-ratio caliper outer frame */}
        <circle cx="32" cy="32" r="28" stroke={ringStroke} strokeWidth="1.2" />
        <circle cx="32" cy="32" r="19" stroke={strokeTerracotta} strokeWidth="0.9" strokeOpacity="0.45" />
        {/* Hairline registration crosshairs */}
        <line x1="32" y1="2" x2="32" y2="8" stroke={strokeTerracotta} strokeWidth="1" strokeOpacity="0.7" />
        <line x1="32" y1="56" x2="32" y2="62" stroke={strokeTerracotta} strokeWidth="1" strokeOpacity="0.7" />
        <line x1="2" y1="32" x2="8" y2="32" stroke={ringStroke} strokeWidth="1" />
        <line x1="56" y1="32" x2="62" y2="32" stroke={ringStroke} strokeWidth="1" />

        {/* Architectural spoon silhouette (tapered C1 bowl + spine) */}
        <path
          d="M 32 10
             C 40.5 10, 42.5 19, 41 26.5
             C 39.8 31.8, 35.4 34.4, 34.6 38.2
             L 35.4 51.5
             C 35.5 54, 33.8 55, 32 55
             C 30.2 55, 28.5 54, 28.6 51.5
             L 29.4 38.2
             C 28.6 34.4, 24.2 31.8, 23 26.5
             C 21.5 19, 23.5 10, 32 10 Z"
          fill={strokeTerracotta}
          fillOpacity="0.16"
          stroke={strokePrimary}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Inner bowl concavity contour arc */}
        <path
          d="M 27.6 19.5 C 27.6 14.8, 36.4 14.8, 36.4 19.5 C 36.4 24.8, 34.4 29.2, 32 30.8 C 29.6 29.2, 27.6 24.8, 27.6 19.5 Z"
          stroke={strokeTerracotta}
          strokeWidth="1.15"
        />

        {/* Registration pin hole at handle tail */}
        <circle cx="32" cy="50.5" r="1.5" stroke={strokePrimary} strokeWidth="1.1" />
      </svg>

      {variant !== "iconOnly" && (
        <div className="flex flex-col ml-2 text-left leading-none">
          <div className="flex items-baseline gap-1.5">
            <span className={`font-sans font-bold tracking-[0.1em] uppercase ${textPrimary} ${isLarge ? "text-base" : "text-[11.5px]"}`}>
              SpoonGym
            </span>
          </div>
          <span className={`font-mono uppercase tracking-[0.14em] mt-0.5 ${textMuted} ${isLarge ? "text-[9px]" : "text-[7px]"}`}>
            Generative spoon generator
          </span>
        </div>
      )}
    </div>
  );
};
