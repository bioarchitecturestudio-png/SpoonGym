import React from "react";

interface GoldenRatioLogoProps {
  variant?: "compact" | "badge" | "full" | "iconOnly";
  className?: string;
}

export const GoldenRatioLogo: React.FC<GoldenRatioLogoProps> = ({
  variant = "badge",
  className = "",
}) => {
  const isLarge = variant === "full";
  const isSmall = variant === "compact" || variant === "iconOnly";

  return (
    <div
      id="woodcraft-brand-logo-container"
      className={`relative flex items-center select-none ${className}`}
    >
      {/* SVG Artisan Utensil Emblem - Enlarged Bold Craft Size */}
      <div className="relative flex items-center justify-center">
        {/* Ambient Radial Warm Amber Aura */}
        <div className="absolute -inset-2 rounded-full bg-gradient-to-r from-amber-500/30 via-yellow-400/40 to-amber-600/30 blur-md opacity-80" />

        <svg
          viewBox="0 0 100 100"
          className={`${
            isSmall
              ? "w-9 h-9"
              : isLarge
              ? "w-16 h-16"
              : "w-13 h-13 sm:w-14 sm:h-14"
          } relative z-10 transition-transform duration-300 hover:scale-105 filter drop-shadow-[0_4px_12px_rgba(245,158,11,0.5)]`}
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            {/* Rich Amber Woodgrain Gradient */}
            <linearGradient id="woodGradMain" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FEF3C7" />
              <stop offset="25%" stopColor="#FDE68A" />
              <stop offset="60%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#B45309" />
            </linearGradient>

            <radialGradient id="centerHeartGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FEF3C7" stopOpacity="0.95" />
              <stop offset="50%" stopColor="#F59E0B" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#78350F" stopOpacity="0.1" />
            </radialGradient>
          </defs>

          {/* Exterior Artisan Caliper Rings */}
          <circle cx="50" cy="50" r="46" className="stroke-amber-500/50" strokeWidth="1.6" strokeDasharray="4 3" />
          <circle cx="50" cy="50" r="32" className="stroke-amber-400/40" strokeWidth="1.2" />
          <circle cx="50" cy="50" r="14" fill="url(#centerHeartGrad)" className="stroke-amber-300/70" strokeWidth="1.2" />

          {/* Sculpted Spoon Bowl Profile */}
          <ellipse
            cx="50"
            cy="32"
            rx="14"
            ry="20"
            fill="url(#woodGradMain)"
            fillOpacity="0.4"
            stroke="url(#woodGradMain)"
            strokeWidth="2.2"
          />

          {/* Deep Bowl Ridge & Specular Highlight */}
          <path
            d="M 44 24 C 44 16, 56 16, 56 24 C 56 34, 53 43, 50 48"
            stroke="#FEF3C7"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeOpacity="0.9"
          />

          {/* Ergonomic Hand-Carved Spoon Handle with Flare */}
          <path
            d="M 47 48 
               C 47 56, 44 68, 45 80 
               C 46 88, 54 88, 55 80 
               C 56 68, 53 56, 53 48 Z"
            fill="url(#woodGradMain)"
            fillOpacity="0.55"
            stroke="url(#woodGradMain)"
            strokeWidth="2"
            strokeLinejoin="round"
          />

          {/* Tail Perforation Circle */}
          <circle cx="50" cy="78" r="3.2" fill="#0c0a09" stroke="#FEF3C7" strokeWidth="1.2" />

          {/* Center Precision Node */}
          <circle cx="50" cy="48" r="2.5" fill="#FEF3C7" className="animate-pulse" />
        </svg>
      </div>

      {/* Enlarged Brand Typography */}
      {variant !== "iconOnly" && (
        <div className="flex flex-col ml-3 text-left leading-none">
          <div className="flex items-center gap-1.5">
            <span className="font-sans font-black text-base sm:text-lg text-white tracking-wider">
              WoodCraft
            </span>
            <span className="bg-amber-500/20 border border-amber-500/50 text-amber-300 font-mono text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider">
              Atelier
            </span>
          </div>
          <span className="text-[10px] text-slate-400 font-mono tracking-wider mt-0.5 uppercase">
            Spoon Generator
          </span>
        </div>
      )}
    </div>
  );
};
