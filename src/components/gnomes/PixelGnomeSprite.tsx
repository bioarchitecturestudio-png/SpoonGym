import React from "react";
import { WoodlandSpriteEntity } from "./gnomeTypes";

interface WoodlandSpriteProps {
  sprite: WoodlandSpriteEntity;
  onClick: () => void;
}

export const PixelGnomeSprite: React.FC<WoodlandSpriteProps> = ({ sprite, onClick }) => {
  // If inside hive portal or dormant, do not render
  if (sprite.insidePortal) return null;

  const isLeft = sprite.facing === "left";
  const frameIdx = sprite.frame % 12;
  const isClimbing = sprite.action === "climbing";
  const isMenuPerching = sprite.action === "menu_perching";
  const isPortalEntering = sprite.action === "portal_entering";
  const isPortalHolding = sprite.action === "portal_holding";
  const isClicked = (sprite.clickReactTimer || 0) > 0;

  // Dynamic animation classes for special state events
  const dynamicAnimationClass = isPortalEntering
    ? "scale-50 opacity-50 rotate-45 transition-transform duration-300"
    : isPortalHolding
    ? "scale-110 drop-shadow-[0_0_20px_rgba(251,191,36,0.95)] animate-pulse"
    : isClicked
    ? "animate-bounce scale-125"
    : "";

  // Smooth, gentle honeybee hovering motion
  const hoverY = Math.sin(frameIdx * 0.52) * 2.8;
  const hoverTilt = Math.sin(frameIdx * 0.35) * 4;

  const auraColor = sprite.divineAuraColor || "#F59E0B";

  return (
    <div
      id={`bee-sprite-${sprite.id}`}
      onClick={(e) => {
        e.stopPropagation();
        onClick();
      }}
      className={`absolute cursor-pointer select-none group ${dynamicAnimationClass}`}
      style={{
        left: 0,
        top: 0,
        transform: `translate3d(${Math.round(sprite.x)}px, ${Math.round(sprite.y + hoverY)}px, 0) translate(-50%, -100%) ${
          sprite.rotationDeg !== undefined
            ? `rotate(${sprite.rotationDeg}deg) scaleX(${isLeft ? -1 : 1})`
            : isClimbing
            ? `scaleX(${isLeft ? -1 : 1}) rotate(${isLeft ? 12 : -12}deg)`
            : `scaleX(${isLeft ? -1 : 1}) rotate(${hoverTilt}deg)`
        }`,
        willChange: "transform",
        zIndex: isClicked || isPortalHolding ? 9998 : 9990,
      }}
      title={`${sprite.name}`}
    >
      {/* Radiant Pollen Dust Sparkles */}
      <div
        className="absolute -top-1 left-1/2 -translate-x-1/2 pointer-events-none opacity-80"
        style={{ transform: `scaleX(${isLeft ? -1 : 1})` }}
      >
        <span className="absolute -left-4 -top-3 w-1.5 h-1.5 rounded-full bg-amber-300 animate-ping" />
        <span
          className="absolute left-3 -top-5 w-1 h-1 rounded-full bg-amber-400 animate-pulse"
          style={{ animationDuration: "1.2s" }}
        />
        <span
          className="absolute -left-2 -top-6 w-1 h-1 rounded-full bg-yellow-200 animate-pulse"
          style={{ animationDuration: "1.8s" }}
        />
      </div>

      {/* MAIN KIND WORKER BEE SVG - Warm, Caring, Divine Axis of Existence */}
      <svg
        width="44"
        height="48"
        viewBox="0 0 44 48"
        className="filter drop-shadow-[0_4px_12px_rgba(0,0,0,0.55)] group-hover:scale-110 transition-transform duration-200"
      >
        <defs>
          {/* Warm Golden Honey Glow */}
          <radialGradient id={`honeyGlow_${sprite.id}`} cx="50%" cy="45%" r="50%">
            <stop offset="0%" stopColor={auraColor} stopOpacity="0.5" />
            <stop offset="65%" stopColor={auraColor} stopOpacity="0.15" />
            <stop offset="100%" stopColor={auraColor} stopOpacity="0" />
          </radialGradient>

          {/* Abdomen Honeycomb Amber Gradient */}
          <linearGradient id={`beeBodyGrad_${sprite.id}`} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#F59E0B" />
            <stop offset="45%" stopColor="#FBBF24" />
            <stop offset="100%" stopColor="#D97706" />
          </linearGradient>

          {/* Translucent Gossamer Wing Gradient */}
          <linearGradient id={`wingGlow_${sprite.id}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E0F2FE" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#BAE6FD" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#FDE047" stopOpacity="0.4" />
          </linearGradient>

          {/* Golden Pollen Orb Gradient */}
          <radialGradient id="pollenOrb" cx="35%" cy="35%" r="65%">
            <stop offset="0%" stopColor="#FEF08A" />
            <stop offset="60%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </radialGradient>
        </defs>

        {/* 1. Divine Aura Sphere */}
        <circle
          cx="22"
          cy="24"
          r="19"
          fill={`url(#honeyGlow_${sprite.id})`}
          className="animate-pulse"
        />

        {/* 2. Sacred Hexagonal Honeycomb Halo (The Geometric Axis of Life) */}
        <g transform="translate(22, 10)">
          {/* Sacred Hexagon Path */}
          <polygon
            points="0,-8 6.9,-4 6.9,4 0,8 -6.9,4 -6.9,-4"
            fill="none"
            stroke="#FDE047"
            strokeWidth="1.1"
            strokeDasharray="3 1.5"
            opacity="0.85"
            className="animate-spin"
            style={{ transformOrigin: "0px 0px", animationDuration: "16s" }}
          />
          {/* Inner Golden Ratio Ring */}
          <ellipse
            cx="0"
            cy="0"
            rx="4.5"
            ry="2.2"
            fill="none"
            stroke="#38BDF8"
            strokeWidth="0.8"
            opacity="0.7"
          />
          {/* Micro Starlight Pollen Node */}
          <circle cx="0" cy="-8" r="1" fill="#FFFBEB" />
        </g>

        {/* 3. Translucent Gossamer Bee Wings (Rapid Flutter Animation) */}
        <g transform="translate(22, 18)">
          {/* Left Wing */}
          <g transform={`rotate(${-28 + Math.sin(frameIdx * 1.8) * 22} -4 0)`}>
            <ellipse
              cx="-11"
              cy="-6"
              rx="11"
              ry="5.5"
              fill={`url(#wingGlow_${sprite.id})`}
              stroke="#BAE6FD"
              strokeWidth="0.75"
            />
            {/* Hexagonal Wing Veins */}
            <path
              d="M-17 -6 Q-11 -8 -5 -6 Q-11 -4 -17 -6"
              stroke="#93C5FD"
              strokeWidth="0.5"
              fill="none"
              opacity="0.65"
            />
          </g>

          {/* Right Wing */}
          <g transform={`rotate(${28 - Math.sin(frameIdx * 1.8) * 22} 4 0)`}>
            <ellipse
              cx="11"
              cy="-6"
              rx="11"
              ry="5.5"
              fill={`url(#wingGlow_${sprite.id})`}
              stroke="#BAE6FD"
              strokeWidth="0.75"
            />
            {/* Hexagonal Wing Veins */}
            <path
              d="M17 -6 Q11 -8 5 -6 Q11 -4 17 -6"
              stroke="#93C5FD"
              strokeWidth="0.5"
              fill="none"
              opacity="0.65"
            />
          </g>
        </g>

        {/* 4. Honeybee Abdomen (Striped, Plump, Warm, Loving) */}
        <g>
          {/* Base Golden Abdomen Oval */}
          <ellipse
            cx="22"
            cy="31"
            rx="11"
            ry="12"
            fill={`url(#beeBodyGrad_${sprite.id})`}
            stroke="#92400E"
            strokeWidth="0.9"
          />

          {/* Espresso Velvet Stripes */}
          <path
            d="M13 26 Q22 28.5 31 26 Q22 31 13 26 Z"
            fill="#27180D"
          />
          <path
            d="M13 32 Q22 34.5 31 32 Q22 37 13 32 Z"
            fill="#27180D"
          />
          <path
            d="M16 38 Q22 40.5 28 38 Q22 42.5 16 38 Z"
            fill="#27180D"
          />

          {/* Kind Bee Stinger (Rounded, friendly, golden honey droplet tip - never aggressive) */}
          <ellipse
            cx="22"
            cy="43.5"
            rx="2.2"
            ry="1.4"
            fill="#F59E0B"
            stroke="#B45309"
            strokeWidth="0.5"
          />
          <circle cx="22" cy="44.2" r="0.8" fill="#FEF08A" />
        </g>

        {/* 5. Fluffy Golden Nectar Collar (Velvet Bee Fur) */}
        <g>
          <ellipse
            cx="22"
            cy="21"
            rx="10.5"
            ry="5"
            fill="#FEF08A"
            stroke="#F59E0B"
            strokeWidth="0.9"
          />
          {/* Fluff Texture */}
          <path
            d="M14 21 Q16 23 18 21 Q20 23 22 21 Q24 23 26 21 Q28 23 30 21"
            stroke="#D97706"
            strokeWidth="0.8"
            fill="none"
          />
        </g>

        {/* 6. Friendly Bee Head with Kind, Warm Expression */}
        <g>
          {/* Head Base */}
          <ellipse
            cx="22"
            cy="16"
            rx="8.5"
            ry="7.5"
            fill="#F59E0B"
            stroke="#B45309"
            strokeWidth="0.8"
          />

          {/* Rosy Peach Cheeks (Pure Kindness) */}
          <circle cx="16" cy="18" r="2.2" fill="#FB7185" opacity="0.65" />
          <circle cx="28" cy="18" r="2.2" fill="#FB7185" opacity="0.65" />

          {/* Kind, Big, Friendly Eyes with Twinkling Highlights */}
          {/* Left Eye */}
          <ellipse cx="18" cy="15" rx="2.4" ry="3" fill="#1C1917" />
          <circle cx="17.3" cy="14" r="1" fill="#FFFFFF" />
          <circle cx="18.8" cy="16.2" r="0.5" fill="#FFFFFF" />

          {/* Right Eye */}
          <ellipse cx="26" cy="15" rx="2.4" ry="3" fill="#1C1917" />
          <circle cx="25.3" cy="14" r="1" fill="#FFFFFF" />
          <circle cx="26.8" cy="16.2" r="0.5" fill="#FFFFFF" />

          {/* Sweet Smiling Mouth (Kind & Welcoming) */}
          <path
            d="M20 18.2 Q22 20.2 24 18.2"
            stroke="#78350F"
            strokeWidth="1"
            strokeLinecap="round"
            fill="none"
          />

          {/* Delicate Antennae with Glowing Pollen Orbs */}
          {/* Left Antenna */}
          <path
            d="M19 10 Q16 5 13 6"
            stroke="#27180D"
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="12.5" cy="5.5" r="1.8" fill="url(#pollenOrb)" className="animate-pulse" />

          {/* Right Antenna */}
          <path
            d="M25 10 Q28 5 31 6"
            stroke="#27180D"
            strokeWidth="1.2"
            strokeLinecap="round"
            fill="none"
          />
          <circle cx="31.5" cy="5.5" r="1.8" fill="url(#pollenOrb)" className="animate-pulse" />
        </g>

        {/* 7. Miniature Artisan Honey-Dipper / Tasting Spoon */}
        {sprite.hasSpoon && !isClimbing && (
          <g
            transform={
              isMenuPerching
                ? "rotate(-10 22 28)"
                : `rotate(${Math.sin(frameIdx * 0.4) * 8 - 14} 22 28)`
            }
          >
            {/* Wooden Handle */}
            <line
              x1="30"
              y1="16"
              x2="35"
              y2="38"
              stroke="#B45309"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            {/* Carved Honey Dipper Grooves / Spoon Head */}
            <ellipse cx="30" cy="16" rx="3.8" ry="2.6" fill="#FDE047" stroke="#92400E" strokeWidth="0.75" />
            <circle cx="30" cy="14" r="1.8" fill="#F59E0B" />
            <circle cx="30" cy="18" r="1.8" fill="#F59E0B" />
            {/* Golden Drop of Nectar */}
            <circle cx="30" cy="19.5" r="1.1" fill="#FEF08A" />
          </g>
        )}

        {/* 8. Little Kind Paws */}
        <circle cx="17" cy="24" r="1.5" fill="#27180D" />
        <circle cx="27" cy="24" r="1.5" fill="#27180D" />
      </svg>
    </div>
  );
};

export const DivineBeeSprite = PixelGnomeSprite;
