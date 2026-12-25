import React, { useState, useRef, useEffect } from "react";
import { HabitatWorkstationEntity, HabitatType } from "./gnomeTypes";
import { bubbleAudio } from "../../utils/bubbleAudio";
import { Hammer, Sparkles, Flame, Gauge, Wrench, Compass, Droplet, Home, ChevronUp, Trash2, Zap, Play, GripHorizontal } from "lucide-react";
import { useLanguage } from "../../state/useLanguage";
import { useHabitatStore } from "../../state/useHabitatStore";

interface PixelHabitatWorkstationProps {
  habitat: HabitatWorkstationEntity;
  onInteract: (habitatId: string, actionKey?: string) => void;
  onUpgrade?: (habitatId: string) => void;
  onRemove?: (habitatId: string) => void;
  onAssignGnome?: (habitatId: string) => void;
}

export const PixelHabitatWorkstation: React.FC<PixelHabitatWorkstationProps> = ({
  habitat,
  onInteract,
  onUpgrade,
  onRemove,
  onAssignGnome,
}) => {
  const { language } = useLanguage();
  const updateHabitatPosition = useHabitatStore((s) => s.updateHabitatPosition);
  const [showMenu, setShowMenu] = useState(false);
  const [isTriggering, setIsTriggering] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const dragOffsetRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const isBuilding = habitat.status === "building" || habitat.constructionProgress < 100;

  // Handle Drag-to-Move Gnome Station
  const handleDragStart = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsDragging(true);
    dragOffsetRef.current = {
      x: e.clientX - habitat.x,
      y: e.clientY - habitat.y,
    };
  };

  useEffect(() => {
    if (!isDragging) return;

    const handleMouseMove = (e: MouseEvent) => {
      const newX = Math.max(30, Math.min(window.innerWidth - 60, e.clientX - dragOffsetRef.current.x));
      const newY = Math.max(50, Math.min(window.innerHeight - 30, e.clientY - dragOffsetRef.current.y));
      updateHabitatPosition(habitat.id, newX, newY);
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", handleMouseUp);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", handleMouseUp);
    };
  }, [isDragging, habitat.id, updateHabitatPosition]);

  const handleToolClick = (e: React.MouseEvent, actionKey?: string) => {
    e.stopPropagation();
    setIsTriggering(true);
    if (habitat.type === "steam_forge") {
      bubbleAudio.playSteamHiss();
    } else if (habitat.type === "whittling_bench") {
      bubbleAudio.playWoodChip();
    } else if (habitat.type === "botanical_oiler") {
      bubbleAudio.playOilBuff();
    } else if (habitat.type === "caliper_tower") {
      bubbleAudio.playClick();
    } else {
      bubbleAudio.playGnomeCelebrate();
    }

    onInteract(habitat.id, actionKey);
    setTimeout(() => setIsTriggering(false), 900);
  };

  // Render specific animated pixel/vector workstation
  const renderStationVisual = () => {
    if (isBuilding) {
      return (
        <div className="relative flex flex-col items-center">
          {/* Scaffolding and Hammering Animation */}
          <div className="w-16 h-12 relative flex items-center justify-center">
            {/* Scaffolding wood poles */}
            <svg width="56" height="40" viewBox="0 0 56 40" className="drop-shadow-md">
              <line x1="8" y1="36" x2="8" y2="4" stroke="#8D6E63" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="48" y1="36" x2="48" y2="4" stroke="#8D6E63" strokeWidth="2.5" strokeLinecap="round" />
              <line x1="4" y1="12" x2="52" y2="12" stroke="#BCAAA4" strokeWidth="2" strokeDasharray="3,2" />
              <line x1="4" y1="28" x2="52" y2="28" stroke="#BCAAA4" strokeWidth="2" strokeDasharray="3,2" />
              <line x1="8" y1="4" x2="48" y2="36" stroke="#D7CCC8" strokeWidth="1.2" strokeDasharray="2,2" />

              {/* Animated Hammer */}
              <g
                transform="translate(28, 16)"
                className="animate-bounce"
              >
                <line x1="0" y1="0" x2="-8" y2="-8" stroke="#795548" strokeWidth="2" />
                <rect x="-12" y="-12" width="7" height="5" rx="1" fill="#90A4AE" stroke="#37474F" strokeWidth="0.8" />
              </g>
            </svg>
          </div>

          {/* Construction Progress Bar */}
          <div className="w-16 bg-[#1B271F] border border-[#4CAF50]/50 rounded-full h-2 overflow-hidden shadow-inner mt-0.5">
            <div
              className="bg-gradient-to-r from-amber-400 to-emerald-400 h-full transition-all duration-300"
              style={{ width: `${habitat.constructionProgress}%` }}
            />
          </div>
          <span className="text-[9px] font-mono font-bold text-amber-300 drop-shadow mt-0.5">
            {language === "es" ? "Construyendo..." : "Building..."} {habitat.constructionProgress}%
          </span>
        </div>
      );
    }

    switch (habitat.type) {
      case "whittling_bench":
        return (
          <div className={`relative group ${isTriggering ? "scale-105" : ""} transition-transform`}>
            <svg width="68" height="46" viewBox="0 0 68 46" className="drop-shadow-lg">
              {/* Workbench Surface */}
              <rect x="10" y="24" width="48" height="7" rx="1.5" fill="#8D6E63" stroke="#4E342E" strokeWidth="1" />
              {/* Bench Legs */}
              <rect x="13" y="31" width="4" height="13" rx="1" fill="#5D4037" />
              <rect x="51" y="31" width="4" height="13" rx="1" fill="#5D4037" />
              <line x1="15" y1="38" x2="53" y2="38" stroke="#3E2723" strokeWidth="1.5" />

              {/* Wooden Spoon Blank in Vise */}
              <g transform="translate(18, 17)">
                <ellipse cx="6" cy="6" rx="5" ry="3.5" fill="#D7CCC8" stroke="#5D4037" strokeWidth="0.8" />
                <rect x="9" y="4.8" width="16" height="2.4" rx="1" fill="#D7CCC8" stroke="#5D4037" strokeWidth="0.8" />
              </g>

              {/* Brass Vise Clamp */}
              <rect x="12" y="16" width="7" height="9" rx="1" fill="#FFA000" stroke="#E65100" strokeWidth="0.8" />
              <circle cx="9.5" cy="20.5" r="2" fill="#FFB74D" stroke="#E65100" strokeWidth="0.6" />

              {/* Animated Whittling Drawknife Tool */}
              <g
                className="transition-transform"
                transform={isTriggering ? "translate(34, 18) rotate(-15)" : "translate(32, 19)"}
              >
                <line x1="-8" y1="0" x2="8" y2="0" stroke="#B0BEC5" strokeWidth="2.2" strokeLinecap="round" />
                <rect x="-11" y="-1.5" width="3" height="3" rx="0.5" fill="#5D4037" />
                <rect x="8" y="-1.5" width="3" height="3" rx="0.5" fill="#5D4037" />
              </g>

              {/* Wood Shavings Pile */}
              <circle cx="48" cy="23" r="2" fill="#D7CCC8" />
              <circle cx="51" cy="22" r="1.5" fill="#BCAAA4" />
              <circle cx="53" cy="23.5" r="1.8" fill="#FFE0B2" />

              {/* Oil Lantern with flickering glow */}
              <g transform="translate(56, 12)">
                <circle cx="4" cy="7" r="4.5" fill="#FFD54F" opacity="0.3" className="animate-pulse" />
                <rect x="2" y="4" width="4" height="6" rx="1" fill="#FFE082" stroke="#5D4037" strokeWidth="0.6" />
                <circle cx="4" cy="7" r="1.2" fill="#FF6F00" />
                <line x1="4" y1="2" x2="4" y2="4" stroke="#3E2723" strokeWidth="0.8" />
              </g>
            </svg>
          </div>
        );

      case "steam_forge":
        return (
          <div className={`relative group ${isTriggering ? "scale-105" : ""} transition-transform`}>
            <svg width="68" height="48" viewBox="0 0 68 48" className="drop-shadow-lg">
              {/* Kiln Stone Oven Base */}
              <path d="M12 44 L14 26 C14 22 20 20 34 20 C48 20 54 22 54 26 L56 44 Z" fill="#455A64" stroke="#263238" strokeWidth="1" />

              {/* Glowing Charcoal Fire Chamber */}
              <ellipse cx="34" cy="38" rx="12" ry="5" fill="#D84315" />
              <ellipse cx="34" cy="38" rx="8" ry="3" fill="#FF6F00" className="animate-pulse" />
              <circle cx="33" cy="37" r="2.5" fill="#FFF9C4" />

              {/* Copper Boiler Dome */}
              <path d="M22 22 C22 14 46 14 46 22 Z" fill="#D84315" stroke="#BF360C" strokeWidth="1" />
              <ellipse cx="34" cy="22" rx="12" ry="2" fill="#BF360C" />

              {/* Copper Steam Pipes */}
              <path d="M42 16 Q52 14 52 24" stroke="#D84315" strokeWidth="2.5" fill="none" />
              <circle cx="52" cy="24" r="2.5" fill="#FFA000" />

              {/* Animated Steam Clouds */}
              <g className="animate-pulse">
                <circle cx="34" cy="10" r="4.5" fill="#ECEFF1" opacity="0.8" />
                <circle cx="38" cy="6" r="3.5" fill="#CFD8DC" opacity="0.6" />
                <circle cx="30" cy="5" r="3" fill="#ECEFF1" opacity="0.7" />
              </g>

              {/* Mini Pressure Gauge with dial */}
              <g transform="translate(16, 12)">
                <circle cx="4" cy="4" r="4" fill="#FAFAFA" stroke="#BF360C" strokeWidth="0.8" />
                <line x1="4" y1="4" x2="6.5" y2="2.5" stroke="#D50000" strokeWidth="0.8" strokeLinecap="round" />
              </g>

              {/* Wooden Tongs leaning on oven */}
              <line x1="56" y1="44" x2="62" y2="28" stroke="#8D6E63" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          </div>
        );

      case "caliper_tower":
        return (
          <div className={`relative group ${isTriggering ? "scale-105" : ""} transition-transform`}>
            <svg width="68" height="48" viewBox="0 0 68 48" className="drop-shadow-lg">
              {/* Drafting Desk Board */}
              <polygon points="8,44 14,24 54,24 60,44" fill="#8D6E63" stroke="#4E342E" strokeWidth="1" />
              <rect x="18" y="27" width="32" height="14" rx="1" fill="#FFF9C4" stroke="#8D6E63" strokeWidth="0.6" />

              {/* Blueprint Grid Lines on paper */}
              <line x1="22" y1="30" x2="46" y2="30" stroke="#0288D1" strokeWidth="0.5" strokeDasharray="1,1" />
              <line x1="22" y1="34" x2="46" y2="34" stroke="#0288D1" strokeWidth="0.5" strokeDasharray="1,1" />
              <line x1="22" y1="38" x2="46" y2="38" stroke="#0288D1" strokeWidth="0.5" strokeDasharray="1,1" />

              {/* Brass Vernier Caliper Rig */}
              <g transform="translate(24, 12)">
                {/* Main Caliper Beam */}
                <rect x="0" y="2" width="28" height="3" rx="0.5" fill="#FFA000" stroke="#FF6F00" strokeWidth="0.6" />
                {/* Fixed Jaw */}
                <rect x="0" y="2" width="3" height="12" rx="0.5" fill="#FFA000" stroke="#FF6F00" strokeWidth="0.6" />
                {/* Sliding Caliper Jaw */}
                <g
                  transform={isTriggering ? "translate(14, 0)" : "translate(10, 0)"}
                  className="transition-transform duration-300"
                >
                  <rect x="0" y="0.5" width="4" height="14" rx="0.8" fill="#FFB74D" stroke="#E65100" strokeWidth="0.6" />
                  <circle cx="2" cy="3.5" r="1.5" fill="#D50000" />
                </g>
              </g>

              {/* Brass Magnifying Lens with glass glare */}
              <g transform="translate(10, 10)">
                <circle cx="5" cy="5" r="5" fill="#E0F7FA" opacity="0.75" stroke="#FFA000" strokeWidth="1" />
                <path d="M2.5 3 Q4 2 6 3" stroke="#FFFFFF" strokeWidth="0.8" fill="none" />
                <line x1="9" y1="9" x2="14" y2="15" stroke="#5D4037" strokeWidth="1.8" strokeLinecap="round" />
              </g>

              {/* Ink Bottle & Feather Quill */}
              <rect x="52" y="32" width="4" height="5" rx="0.8" fill="#263238" />
              <line x1="54" y1="32" x2="60" y2="20" stroke="#EEEEEE" strokeWidth="1.2" strokeLinecap="round" />
            </svg>
          </div>
        );

      case "botanical_oiler":
        return (
          <div className={`relative group ${isTriggering ? "scale-105" : ""} transition-transform`}>
            <svg width="68" height="48" viewBox="0 0 68 48" className="drop-shadow-lg">
              {/* Timber Curing Table */}
              <rect x="10" y="26" width="48" height="6" rx="1.5" fill="#6D4C41" stroke="#3E2723" strokeWidth="1" />
              <rect x="14" y="32" width="4" height="12" fill="#4E342E" />
              <rect x="50" y="32" width="4" height="12" fill="#4E342E" />

              {/* Amber Linseed & Walnut Oil Bottles */}
              <g transform="translate(14, 14)">
                {/* Bottle 1: Linseed */}
                <rect x="0" y="4" width="6" height="8" rx="1" fill="#FF8F00" opacity="0.9" stroke="#E65100" strokeWidth="0.6" />
                <rect x="1.5" y="1" width="3" height="3" rx="0.5" fill="#8D6E63" />
                {/* Bottle 2: Walnut Oil */}
                <rect x="8" y="2" width="7" height="10" rx="1" fill="#5D4037" opacity="0.9" stroke="#3E2723" strokeWidth="0.6" />
                <rect x="10" y="-1" width="3" height="3" rx="0.5" fill="#8D6E63" />
              </g>

              {/* Beeswax Honeycomb Block */}
              <polygon points="32,23 37,20 42,23 42,26 37,29 32,26" fill="#FFD54F" stroke="#FFA000" strokeWidth="0.6" />

              {/* Rotating Buffing Wheel with Glint */}
              <g transform="translate(50, 18)">
                <circle cx="6" cy="6" r="6" fill="#D7CCC8" stroke="#8D6E63" strokeWidth="0.8" className={isTriggering ? "animate-spin" : ""} />
                <circle cx="6" cy="6" r="2" fill="#5D4037" />
                {/* Sparkle Glint */}
                <circle cx="8" cy="4" r="1" fill="#FFFFFF" className="animate-ping" />
              </g>

              {/* Polishing Cloth Drapery */}
              <path d="M26 26 Q30 34 36 26" fill="#ECEFF1" stroke="#B0BEC5" strokeWidth="0.6" />
            </svg>
          </div>
        );

      case "acorn_cottage":
      default:
        return (
          <div className={`relative group ${isTriggering ? "scale-105" : ""} transition-transform`}>
            <svg width="68" height="50" viewBox="0 0 68 50" className="drop-shadow-lg">
              {/* Moss Ground Base */}
              <ellipse cx="34" cy="44" rx="24" ry="4" fill="#2E7D32" />

              {/* Birch Wood Cottage Body */}
              <rect x="18" y="22" width="32" height="20" rx="2" fill="#EFEBE9" stroke="#5D4037" strokeWidth="1" />
              {/* Birch Bark Horizontal Lines */}
              <line x1="20" y1="27" x2="26" y2="27" stroke="#8D6E63" strokeWidth="0.8" />
              <line x1="42" y1="31" x2="48" y2="31" stroke="#8D6E63" strokeWidth="0.8" />

              {/* Arch Wooden Door */}
              <path d="M30 42 L30 32 C30 29 38 29 38 32 L38 42 Z" fill="#5D4037" stroke="#3E2723" strokeWidth="0.8" />
              <circle cx="36.5" cy="36" r="0.8" fill="#FFD54F" />

              {/* Cozy Amber Window with Crosspane */}
              <rect x="21" y="27" width="6" height="6" rx="1" fill="#FFE082" stroke="#5D4037" strokeWidth="0.6" />
              <line x1="24" y1="27" x2="24" y2="33" stroke="#5D4037" strokeWidth="0.5" />
              <line x1="21" y1="30" x2="27" y2="30" stroke="#5D4037" strokeWidth="0.5" />

              {/* Acorn Cap Thatched Roof */}
              <path
                d="M12 24 C12 8 56 8 56 24 Z"
                fill="#4E342E"
                stroke="#2B2D42"
                strokeWidth="1"
              />
              {/* Acorn Cap Texture Scales */}
              <circle cx="22" cy="18" r="2.5" fill="#3E2723" />
              <circle cx="34" cy="14" r="3" fill="#3E2723" />
              <circle cx="46" cy="18" r="2.5" fill="#3E2723" />

              {/* Roof Stem Chimney with Tea Smoke */}
              <rect x="32" y="4" width="4" height="7" rx="1" fill="#6D4C41" stroke="#3E2723" strokeWidth="0.6" />
              <g className="animate-pulse">
                <circle cx="34" cy="1" r="2.5" fill="#ECEFF1" opacity="0.8" />
                <circle cx="36" cy="-3" r="3.2" fill="#ECEFF1" opacity="0.6" />
              </g>

              {/* Firefly Lantern on Curved Twig */}
              <path d="M49 24 Q56 20 54 28" stroke="#5D4037" strokeWidth="1.2" fill="none" />
              <circle cx="54" cy="30" r="2.2" fill="#FFEB3B" opacity="0.9" className="animate-pulse" />
              <circle cx="54" cy="30" r="0.8" fill="#FFFFFF" />
            </svg>
          </div>
        );
    }
  };

  return (
    <div
      id={`habitat-${habitat.id}`}
      onClick={() => setShowMenu((prev) => !prev)}
      className={`absolute select-none z-[9988] transition-all group ${
        isDragging ? "cursor-grabbing opacity-90 scale-105" : "cursor-pointer"
      }`}
      style={{
        left: `${habitat.x}px`,
        top: `${habitat.y}px`,
        transform: "translate(-50%, -100%)",
      }}
    >
      {/* ⠿ DRAG & MOVE GRIP HANDLE */}
      <div
        onMouseDown={handleDragStart}
        className="absolute -top-3.5 left-1/2 -translate-x-1/2 bg-stone-900/90 hover:bg-amber-600/90 text-stone-400 hover:text-white px-1.5 py-0.5 rounded text-[8px] font-mono font-bold flex items-center gap-0.5 border border-stone-700 shadow-md cursor-grab active:cursor-grabbing opacity-70 group-hover:opacity-100 transition-opacity z-40"
        title="Click & Drag to Move Gnome Station anywhere!"
      >
        <GripHorizontal className="w-2.5 h-2.5" />
        <span>MOVE</span>
      </div>

      {/* Super Condensed Floating Action / Speech Badge */}
      {habitat.lastActionMessage && (
        <div className="absolute -top-7 left-1/2 -translate-x-1/2 bg-[#0B1A12]/95 text-[#A5D6A7] border border-[#4CAF50]/80 font-mono text-[8px] font-bold px-1.5 py-0.2 rounded shadow-[0_2px_8px_rgba(0,0,0,0.8)] whitespace-nowrap pointer-events-none flex items-center gap-1 z-30 animate-bounce">
          <Sparkles className="w-2 h-2 text-amber-300" />
          <span>{habitat.lastActionMessage}</span>
        </div>
      )}

      {/* Level Star Badge */}
      <div className="absolute top-0 right-1 bg-amber-500/90 text-black font-bold text-[7px] px-1 py-0.2 rounded shadow font-mono border border-amber-300">
        Lv.{habitat.level}
      </div>

      {/* Station Name Label Pill (Super-condensed) */}
      <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-[#121A15]/90 border border-emerald-500/40 text-[8px] text-emerald-200 font-mono px-1.5 py-0.2 rounded shadow-md whitespace-nowrap flex items-center gap-1">
        <span className="w-1 h-1 rounded-full bg-emerald-400 animate-pulse" />
        <span className="truncate max-w-[80px]">{habitat.name.split(" ")[0]}</span>
      </div>

      {/* Main Vector / Pixel Art Station */}
      {renderStationVisual()}

      {/* Quick Interactive Tool Menu Popup on Click */}
      {showMenu && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="absolute bottom-full left-1/2 -translate-x-1/2 mb-3 bg-[#0B1510] border border-emerald-500/60 rounded-xl p-2.5 shadow-[0_12px_28px_rgba(0,0,0,0.85)] w-56 text-white font-mono z-50 animate-fadeIn backdrop-blur-md"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-emerald-800/60 pb-1.5 mb-2">
            <div className="flex items-center gap-1.5">
              <div className="p-1 rounded bg-emerald-500/20 text-emerald-300">
                {habitat.type === "whittling_bench" ? (
                  <Wrench className="w-3 h-3" />
                ) : habitat.type === "steam_forge" ? (
                  <Flame className="w-3 h-3 text-amber-400" />
                ) : habitat.type === "caliper_tower" ? (
                  <Compass className="w-3 h-3 text-blue-400" />
                ) : habitat.type === "botanical_oiler" ? (
                  <Droplet className="w-3 h-3 text-yellow-400" />
                ) : (
                  <Home className="w-3 h-3 text-emerald-300" />
                )}
              </div>
              <div>
                <div className="text-[11px] font-bold text-emerald-200">{habitat.name}</div>
                <div className="text-[9px] text-emerald-400/70">
                  {habitat.assignedGnomeName
                    ? `${language === "es" ? "Operado por" : "Crafted by"} ${habitat.assignedGnomeName}`
                    : language === "es" ? "Artesano en camino" : "Open Workstation"}
                </div>
              </div>
            </div>

            <button
              onClick={() => setShowMenu(false)}
              className="text-slate-400 hover:text-white text-xs px-1"
            >
              ✕
            </button>
          </div>

          {/* Interactive Tool Actions */}
          <div className="space-y-1.5">
            {habitat.type === "whittling_bench" && (
              <>
                <button
                  onClick={(e) => handleToolClick(e, "whittle_mini_spoon")}
                  className="w-full py-1 px-2 rounded-lg bg-emerald-800/40 hover:bg-emerald-700/60 border border-emerald-600/40 text-[10px] flex items-center justify-between font-bold text-emerald-100 transition-colors"
                >
                  <span className="flex items-center gap-1">
                    <Wrench className="w-3 h-3 text-amber-400" />
                    <span>{language === "es" ? "Tallar Mini Cuchara" : "Whittle Mini Spoon"}</span>
                  </span>
                  <span className="text-amber-300">+Acorn</span>
                </button>

                <button
                  onClick={(e) => handleToolClick(e, "drawknife_plane")}
                  className="w-full py-1 px-2 rounded-lg bg-emerald-800/40 hover:bg-emerald-700/60 border border-emerald-600/40 text-[10px] flex items-center justify-between font-bold text-emerald-100 transition-colors"
                >
                  <span className="flex items-center gap-1">
                    <Wrench className="w-3 h-3 text-amber-400" />
                    <span>{language === "es" ? "Cepillar Viruta de Roble" : "Plane Oak Shavings"}</span>
                  </span>
                  <span className="text-amber-300">🪵</span>
                </button>
              </>
            )}

            {habitat.type === "steam_forge" && (
              <>
                <button
                  onClick={(e) => handleToolClick(e, "steam_bend_twig")}
                  className="w-full py-1 px-2 rounded-lg bg-amber-950/60 hover:bg-amber-900/80 border border-amber-500/40 text-[10px] flex items-center justify-between font-bold text-amber-100 transition-colors"
                >
                  <span className="flex items-center gap-1">
                    <Flame className="w-3 h-3 text-red-400" />
                    <span>{language === "es" ? "Curvar Rama con Vapor" : "Steam-Bend Twig"}</span>
                  </span>
                  <span className="text-amber-300">♨️</span>
                </button>

                <button
                  onClick={(e) => handleToolClick(e, "forge_acorn_cap")}
                  className="w-full py-1 px-2 rounded-lg bg-amber-950/60 hover:bg-amber-900/80 border border-amber-500/40 text-[10px] flex items-center justify-between font-bold text-amber-100 transition-colors"
                >
                  <span className="flex items-center gap-1">
                    <Flame className="w-3 h-3 text-red-400" />
                    <span>{language === "es" ? "Templar Cuenco de Bellota" : "Temper Acorn Ladle"}</span>
                  </span>
                  <span className="text-amber-300">🥣</span>
                </button>
              </>
            )}

            {habitat.type === "caliper_tower" && (
              <>
                <button
                  onClick={(e) => handleToolClick(e, "measure_grain_density")}
                  className="w-full py-1 px-2 rounded-lg bg-blue-950/60 hover:bg-blue-900/80 border border-blue-500/40 text-[10px] flex items-center justify-between font-bold text-blue-100 transition-colors"
                >
                  <span className="flex items-center gap-1">
                    <Compass className="w-3 h-3 text-cyan-300" />
                    <span>{language === "es" ? "Medir Veta de Pino" : "Verify Grain Alignment"}</span>
                  </span>
                  <span className="text-cyan-300">100%</span>
                </button>

                <button
                  onClick={(e) => handleToolClick(e, "caliper_micrometer_check")}
                  className="w-full py-1 px-2 rounded-lg bg-blue-950/60 hover:bg-blue-900/80 border border-blue-500/40 text-[10px] flex items-center justify-between font-bold text-blue-100 transition-colors"
                >
                  <span className="flex items-center gap-1">
                    <Compass className="w-3 h-3 text-cyan-300" />
                    <span>{language === "es" ? "Calibrar Micrómetro" : "Calibrate Micrometer"}</span>
                  </span>
                  <span className="text-cyan-300">📐</span>
                </button>
              </>
            )}

            {habitat.type === "botanical_oiler" && (
              <button
                onClick={(e) => handleToolClick(e, "polish_amber_crystal")}
                className="w-full py-1.5 px-2 rounded-lg bg-yellow-950/60 hover:bg-yellow-900/80 border border-yellow-500/40 text-[10px] flex items-center justify-between font-bold text-amber-100 transition-colors"
              >
                <span className="flex items-center gap-1">
                  <Droplet className="w-3.5 h-3.5 text-amber-400" />
                  <span>{language === "es" ? "Pulir Ámbar con Linaza" : "Linseed Amber Polish"}</span>
                </span>
                <Sparkles className="w-3 h-3 text-amber-300" />
              </button>
            )}

            {habitat.type === "acorn_cottage" && (
              <button
                onClick={(e) => handleToolClick(e, "brew_woodland_tea")}
                className="w-full py-1.5 px-2 rounded-lg bg-emerald-900/60 hover:bg-emerald-800/80 border border-emerald-500/40 text-[10px] flex items-center justify-between font-bold text-emerald-100 transition-colors"
              >
                <span className="flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                  <span>{language === "es" ? "Hervir Té de Bellota y Miel" : "Brew Acorn & Honey Tea"}</span>
                </span>
                <span className="text-amber-300">🍵</span>
              </button>
            )}

            {/* General Tool Operate Button */}
            <button
              onClick={(e) => handleToolClick(e)}
              className="w-full py-1.5 px-2 bg-gradient-to-r from-emerald-600 to-amber-600 hover:from-emerald-500 hover:to-amber-500 text-black font-bold text-[10px] rounded-lg shadow flex items-center justify-center gap-1.5 uppercase tracking-wider"
            >
              <Zap className="w-3 h-3" />
              <span>{language === "es" ? "Operar Taller Artesanal" : "Operate Artisan Workstation"}</span>
            </button>
          </div>

          {/* Footer actions: Upgrade & Remove */}
          <div className="flex items-center justify-between pt-2 mt-2 border-t border-emerald-900/60 text-[9px]">
            {onUpgrade && habitat.level < 3 && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  bubbleAudio.playLevelUp ? bubbleAudio.playLevelUp() : bubbleAudio.playClick();
                  onUpgrade(habitat.id);
                }}
                className="flex items-center gap-1 text-amber-300 hover:text-white"
              >
                <ChevronUp className="w-3 h-3" />
                <span>{language === "es" ? "Mejorar (Lv." + (habitat.level + 1) + ")" : "Upgrade (Lv." + (habitat.level + 1) + ")"}</span>
              </button>
            )}

            {onRemove && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  bubbleAudio.playClick();
                  onRemove(habitat.id);
                }}
                className="flex items-center gap-1 text-red-400 hover:text-red-200 ml-auto"
              >
                <Trash2 className="w-3 h-3" />
                <span>{language === "es" ? "Desmontar" : "Dismantle"}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
