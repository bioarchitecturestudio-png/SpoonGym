import React from "react";
import { GnomePortal } from "./gnomeTypes";

interface PixelGnomePortalProps {
  portal: GnomePortal;
}

export const PixelGnomePortal: React.FC<PixelGnomePortalProps> = ({ portal }) => {
  const isFading = portal.status === "fading" || portal.status === "closing";
  const isAppearing = portal.status === "appearing";
  const isHeldOpen = portal.status === "held_open" || portal.isHeldOpen;

  if (portal.status === "dormant") return null;

  return (
    <div
      id={`single-gnome-portal-${portal.id}`}
      className={`absolute select-none pointer-events-none z-[9986] transition-all duration-500 ease-out ${
        isFading
          ? "opacity-0 scale-0 rotate-180"
          : isAppearing
          ? "opacity-90 scale-90"
          : isHeldOpen
          ? "opacity-100 scale-125 drop-shadow-[0_0_24px_rgba(251,191,36,0.85)]"
          : "opacity-100 scale-100"
      }`}
      style={{
        left: `${portal.x}px`,
        top: `${portal.y}px`,
        transform: "translate(-50%, -50%)",
      }}
    >
      {/* Ambient Outer Radiant Flare when Held Open */}
      {isHeldOpen && (
        <div className="absolute -inset-6 rounded-full bg-gradient-to-r from-amber-400/30 via-cyan-400/35 to-fuchsia-500/30 blur-lg animate-pulse" />
      )}

      {/* Center Portal Orb */}
      <div className="w-16 h-16 rounded-full flex items-center justify-center relative drop-shadow-[0_0_16px_rgba(56,189,248,0.6)]">
        <svg width="64" height="64" viewBox="0 0 64 64" className="overflow-visible">
          <defs>
            <radialGradient id={`portalGrad_${portal.id}`} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.95" />
              <stop
                offset="35%"
                stopColor={isHeldOpen ? "#FBBF24" : portal.color || "#38BDF8"}
                stopOpacity="0.9"
              />
              <stop offset="70%" stopColor="#A855F7" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#0F172A" stopOpacity="0" />
            </radialGradient>

            <filter id={`portalGlow_${portal.id}`} x="-30%" y="-30%" width="160%" height="160%">
              <feGaussianBlur stdDeviation="2" result="blur" />
              <feComposite in="SourceGraphic" in2="blur" operator="over" />
            </filter>
          </defs>

          {/* Outer Rotating Runes & Tetris Glyph Ring */}
          <g
            className={`origin-center ${
              isHeldOpen ? "animate-[spin_4s_linear_infinite]" : "animate-[spin_9s_linear_infinite]"
            }`}
            opacity="0.8"
          >
            <circle
              cx="32"
              cy="32"
              r="26"
              fill="none"
              stroke={isHeldOpen ? "#FBBF24" : portal.color || "#38BDF8"}
              strokeWidth={isHeldOpen ? "2" : "1.4"}
              strokeDasharray="5 3 2 3"
            />
            {/* Classic Tetris Color Orbs around perimeter */}
            <circle cx="32" cy="6" r="2" fill="#00F0F0" />
            <circle cx="58" cy="32" r="2" fill="#F0F000" />
            <circle cx="32" cy="58" r="2" fill="#A000F0" />
            <circle cx="6" cy="32" r="2" fill="#00F000" />
            <circle cx="50" cy="14" r="1.8" fill="#F00000" />
            <circle cx="14" cy="50" r="1.8" fill="#0000F0" />
            <circle cx="50" cy="50" r="1.8" fill="#F0A000" />
          </g>

          {/* Inner Counter-Rotating Vortex Ring */}
          <g
            className={`origin-center ${
              isHeldOpen
                ? "animate-[spin_3s_linear_infinite_reverse]"
                : "animate-[spin_6s_linear_infinite_reverse]"
            }`}
          >
            <ellipse
              cx="32"
              cy="32"
              rx="18"
              ry="11"
              fill="none"
              stroke={isHeldOpen ? "#FEF08A" : "#C084FC"}
              strokeWidth="1.6"
              strokeDasharray="6 3"
              transform="rotate(35 32 32)"
            />
            <ellipse
              cx="32"
              cy="32"
              rx="18"
              ry="11"
              fill="none"
              stroke={portal.color || "#38BDF8"}
              strokeWidth="1.2"
              strokeDasharray="4 4"
              transform="rotate(-50 32 32)"
            />
          </g>

          {/* Center Glowing Singularity Core */}
          <circle
            cx="32"
            cy="32"
            r={isHeldOpen ? "15" : "13"}
            fill={`url(#portalGrad_${portal.id})`}
            filter={`url(#portalGlow_${portal.id})`}
            className="animate-pulse"
          />

          {/* Stardust Orbiters */}
          <g transform={`rotate(${portal.pulsePhase || 0} 32 32)`}>
            <circle cx="44" cy="32" r="1.8" fill="#FFFFFF" className="animate-ping" />
            <circle cx="20" cy="32" r="1.5" fill="#FDE047" />
            <circle cx="32" cy="20" r="1.5" fill="#38BDF8" />
            <circle cx="32" cy="44" r="1.5" fill="#F472B6" />
          </g>
        </svg>

        {/* Portal Status Pill: Shows "PORTAL OPEN" or Gnomes Inside Count */}
        <div className="absolute -bottom-3.5 bg-black/90 border border-amber-400/80 rounded-full px-2 py-0.5 text-[9px] font-mono font-bold text-amber-300 flex items-center gap-1 shadow-lg whitespace-nowrap">
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              isHeldOpen ? "bg-amber-400 animate-ping" : "bg-cyan-400 animate-pulse"
            }`}
          />
          <span>
            {isHeldOpen
              ? portal.gnomesInsideCount !== undefined && portal.totalGnomesTarget !== undefined
                ? `PORTAL HELD • ${portal.gnomesInsideCount}/${portal.totalGnomesTarget}`
                : "PORTAL HELD OPEN ✦"
              : "CHASE PORTAL ✦"}
          </span>
        </div>
      </div>
    </div>
  );
};
