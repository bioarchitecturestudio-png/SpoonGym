import React, { useRef, useState, useEffect, useCallback } from "react";
import { UTENSIL_PRESETS } from "../../presets/utensilPresets";
import { UtensilPreset } from "../../types/design";
import { bubbleAudio } from "../../utils/bubbleAudio";
import {
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Layers,
  Check,
  Flame,
  Utensils,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

interface PresetsButtonBarProps {
  activePresetId?: string | null;
  onSelectPreset: (presetId: string) => void;
  onOpenModal?: () => void;
  variant?: "viewport" | "modal" | "compact";
  className?: string;
  showCategoryTabs?: boolean;
}

// Icon mapper for utensil presets
const getPresetIcon = (preset: UtensilPreset): string => {
  const name = preset.name.toLowerCase();
  const category = (preset.category || "").toLowerCase();
  if (name.includes("bread") || name.includes("baguette")) return "🥖";
  if (name.includes("pizza") || name.includes("roman") || name.includes("pala")) return "🍕";
  if (name.includes("miche") || name.includes("boule") || name.includes("sourdough")) return "🍞";
  if (category.includes("peel")) return "🪵";
  if (name.includes("ladle") || category.includes("ladle")) return "🥣";
  if (name.includes("brewery") || name.includes("beer")) return "🍺";
  if (name.includes("carnitas") || name.includes("paddle")) return "🥘";
  if (name.includes("mole") || name.includes("sauce")) return "🍲";
  if (name.includes("tasting") || name.includes("spoon")) return "🥄";
  if (name.includes("honey")) return "🍯";
  return "🪵";
};

export const PresetsButtonBar: React.FC<PresetsButtonBarProps> = ({
  activePresetId,
  onSelectPreset,
  onOpenModal,
  variant = "viewport",
  className = "",
  showCategoryTabs = true,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);

  // Categories extracted from presets
  const categories = ["ALL", "BAKERY PEEL", "SPOON", "LADLE", "PADDLE", "SPECIALTY"];

  // Filter presets by category
  const filteredPresets = UTENSIL_PRESETS.filter((p) => {
    if (selectedCategory === "ALL") return true;
    const cat = (p.category || "").toUpperCase();
    const name = p.name.toUpperCase();
    if (selectedCategory === "BAKERY PEEL") return cat.includes("PEEL") || name.includes("PEEL");
    if (selectedCategory === "SPOON") return (cat.includes("SPOON") || name.includes("SPOON")) && !cat.includes("PEEL");
    if (selectedCategory === "LADLE") return cat.includes("LADLE") || name.includes("LADLE");
    if (selectedCategory === "PADDLE") return cat.includes("PADDLE") || name.includes("PADDLE");
    if (selectedCategory === "SPECIALTY") return cat.includes("SPECIALTY") || cat.includes("BREWERY") || cat.includes("INDUSTRIAL") || name.includes("BREWERY") || name.includes("HONEY");
    return true;
  });

  // Check scroll positions to show/hide scroll chevrons and gradient masks
  const checkScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const { scrollLeft, scrollWidth, clientWidth } = el;
    setCanScrollLeft(scrollLeft > 6);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 6);
  }, []);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    checkScroll();

    el.addEventListener("scroll", checkScroll, { passive: true });
    window.addEventListener("resize", checkScroll);

    return () => {
      el.removeEventListener("scroll", checkScroll);
      window.removeEventListener("resize", checkScroll);
    };
  }, [checkScroll, filteredPresets]);

  // Scroll active preset into center view when preset changes or mounts
  useEffect(() => {
    if (!activePresetId || !scrollContainerRef.current) return;
    const activeButton = scrollContainerRef.current.querySelector(
      `[data-preset-id="${activePresetId}"]`
    ) as HTMLElement | null;

    if (activeButton) {
      activeButton.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  }, [activePresetId, selectedCategory]);

  const handleScroll = (direction: "left" | "right") => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const scrollAmount = Math.max(220, Math.floor(el.clientWidth * 0.65));
    el.scrollBy({
      left: direction === "left" ? -scrollAmount : scrollAmount,
      behavior: "smooth",
    });
    bubbleAudio.playClick();
  };

  const handleSelect = (presetId: string) => {
    bubbleAudio.playBubbleSnap();
    onSelectPreset(presetId);
  };

  // Viewport floating ribbon style
  const isViewport = variant === "viewport";

  return (
    <section
      id="presets-button-bar"
      aria-label="Utensil Presets Selection Bar"
      className={`relative select-none ${
        isViewport
          ? "bg-[#0B0F19]/95 backdrop-blur-xl border border-slate-700/70 rounded-2xl shadow-[0_8px_32px_rgba(0,0,0,0.6)] px-2 py-2"
          : "bg-[#101726]/80 border border-slate-800 rounded-xl p-2"
      } ${className}`}
    >
      {/* Top Header Bar: Title, Category Pills & Expand/Collapse Toggle */}
      <div className="flex items-center justify-between gap-2 px-1.5 pb-1.5 border-b border-slate-800/80">
        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-1.5 text-amber-400 font-mono text-xs font-bold uppercase tracking-wider">
            <Layers className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden sm:inline">Archetype Presets</span>
            <span className="sm:hidden">Presets</span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono border border-amber-500/30">
              {filteredPresets.length}
            </span>
          </div>
        </div>

        {/* Categories Bar: Horizontal scroll on mobile touch screens */}
        {showCategoryTabs && !isCollapsed && (
          <div
            id="presets-categories-bar"
            className="flex items-center gap-1 overflow-x-auto scrollbar-none touch-pan-x overscroll-x-contain py-0.5 px-1 max-w-[65%] sm:max-w-none"
          >
            {categories.map((cat) => (
              <button
                key={cat}
                id={`cat-btn-${cat.toLowerCase().replace(/\s+/g, "-")}`}
                onClick={() => {
                  setSelectedCategory(cat);
                  bubbleAudio.playClick();
                }}
                className={`min-h-[32px] sm:min-h-[28px] px-2.5 py-1 rounded-lg text-[11px] font-mono font-bold uppercase tracking-wider whitespace-nowrap transition-all touch-manipulation active:scale-95 ${
                  selectedCategory === cat
                    ? "bg-amber-500 text-slate-950 shadow-[0_0_10px_rgba(245,158,11,0.4)]"
                    : "bg-slate-900/90 text-slate-300 border border-slate-800 hover:text-white hover:border-slate-700"
                }`}
              >
                {cat === "BAKERY PEEL" ? "PEELS" : cat}
              </button>
            ))}
          </div>
        )}

        {/* Action Controls: Library Modal Opener & Collapse Toggle */}
        <div className="flex items-center gap-1 shrink-0">
          {onOpenModal && (
            <button
              id="btn-presets-open-modal"
              onClick={() => {
                bubbleAudio.playClick();
                onOpenModal();
              }}
              className="min-h-[36px] sm:min-h-[30px] px-2.5 py-1 bg-blue-600/20 hover:bg-blue-600/30 text-blue-300 border border-blue-500/40 rounded-lg text-[11px] font-mono font-bold flex items-center gap-1 transition-all touch-manipulation active:scale-95"
              title="Open Complete Utensil Archetype Library"
            >
              <Sparkles className="w-3 h-3 text-blue-400" />
              <span className="hidden sm:inline">Browse Library</span>
              <span className="sm:hidden">All</span>
            </button>
          )}

          {isViewport && (
            <button
              id="btn-toggle-presets-bar"
              onClick={() => setIsCollapsed((prev) => !prev)}
              className="min-h-[36px] sm:min-h-[30px] px-2 py-1 bg-slate-800/80 hover:bg-slate-700 text-slate-300 rounded-lg text-xs transition-colors touch-manipulation active:scale-95"
              title={isCollapsed ? "Expand Presets Bar" : "Collapse Presets Bar"}
              aria-expanded={!isCollapsed}
            >
              {isCollapsed ? (
                <ChevronDown className="w-4 h-4 text-amber-400" />
              ) : (
                <ChevronUp className="w-4 h-4 text-slate-400" />
              )}
            </button>
          )}
        </div>
      </div>

      {/* Main Presets Button Bar Carousel */}
      {!isCollapsed && (
        <div className="relative mt-2 flex items-center">
          {/* Left Scroll Navigation Chevron (Accessible on desktop, fades on scroll boundary) */}
          <button
            id="btn-scroll-presets-left"
            onClick={() => handleScroll("left")}
            disabled={!canScrollLeft}
            aria-label="Scroll presets left"
            className={`absolute left-0 z-20 min-h-[44px] min-w-[36px] sm:min-w-[40px] h-[calc(100%-8px)] flex items-center justify-center bg-gradient-to-r from-[#0B0F19] via-[#0B0F19]/90 to-transparent text-amber-400 hover:text-white transition-opacity duration-200 rounded-l-xl ${
              canScrollLeft ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
          >
            <span className="p-1 rounded-full bg-slate-900/90 border border-slate-700/80 shadow-md">
              <ChevronLeft className="w-4 h-4" />
            </span>
          </button>

          {/* Left Gradient Edge Cue for horizontal scroll indication */}
          {canScrollLeft && (
            <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-[#0B0F19] to-transparent z-10" />
          )}

          {/* Scrollable Container Optimized for Touch Screens */}
          <div
            ref={scrollContainerRef}
            id="presets-scroll-track"
            tabIndex={0}
            aria-label="Horizontal list of utensil presets"
            className="flex items-center gap-2 overflow-x-auto scroll-smooth overscroll-x-contain touch-pan-x select-none scrollbar-none py-1 px-1.5 w-full snap-x snap-proximity"
            style={{
              WebkitOverflowScrolling: "touch",
            }}
          >
            {filteredPresets.map((preset) => {
              const isActive = preset.id === activePresetId;
              const emojiIcon = getPresetIcon(preset);
              const totalLen = preset.parameters.overallLength || 0;
              const bowlW = preset.parameters.maximumWidth || preset.parameters.bowlWidth || 0;

              return (
                <button
                  key={preset.id}
                  id={`preset-card-${preset.id}`}
                  data-preset-id={preset.id}
                  onClick={() => handleSelect(preset.id)}
                  aria-pressed={isActive}
                  className={`group relative flex items-center gap-2.5 min-h-[44px] sm:min-h-[46px] px-3.5 py-1.5 rounded-xl border text-left transition-all duration-150 shrink-0 touch-manipulation snap-start cursor-pointer active:scale-95 ${
                    isActive
                      ? "bg-amber-500/20 text-white border-amber-400 shadow-[0_0_16px_rgba(245,158,11,0.35)] ring-1 ring-amber-400/60"
                      : "bg-[#111827]/90 text-slate-300 border-slate-700/70 hover:border-slate-500 hover:bg-[#1F2937]/90 hover:text-white"
                  }`}
                  title={`${preset.name} — ${preset.tagline || ""}`}
                >
                  {/* Archetype Icon & Status Indicator */}
                  <div className="relative flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900/90 border border-slate-700/80 text-base shrink-0 shadow-inner group-hover:scale-105 transition-transform">
                    <span>{emojiIcon}</span>
                    {isActive && (
                      <span className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-amber-400 text-slate-950 rounded-full flex items-center justify-center text-[8px] font-black shadow-sm">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>

                  {/* Preset Label & Specs */}
                  <div className="flex flex-col min-w-[120px] max-w-[200px]">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`text-xs font-bold font-mono tracking-tight whitespace-nowrap truncate ${
                          isActive ? "text-amber-300" : "text-slate-200 group-hover:text-white"
                        }`}
                      >
                        {preset.name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                      <span className="whitespace-nowrap">
                        {totalLen > 0 ? `${totalLen}mm` : ""}
                        {bowlW > 0 ? ` × ${bowlW}mm` : ""}
                      </span>
                      {preset.parameters.bladeShape && (
                        <span className="hidden md:inline px-1 py-0.2 rounded bg-slate-800 text-[9px] text-slate-300 uppercase">
                          {preset.parameters.bladeShape.replace("_", " ")}
                        </span>
                      )}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Gradient Edge Cue for horizontal scroll indication */}
          {canScrollRight && (
            <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[#0B0F19] to-transparent z-10" />
          )}

          {/* Right Scroll Navigation Chevron (Accessible on desktop, fades on scroll boundary) */}
          <button
            id="btn-scroll-presets-right"
            onClick={() => handleScroll("right")}
            disabled={!canScrollRight}
            aria-label="Scroll presets right"
            className={`absolute right-0 z-20 min-h-[44px] min-w-[36px] sm:min-w-[40px] h-[calc(100%-8px)] flex items-center justify-center bg-gradient-to-l from-[#0B0F19] via-[#0B0F19]/90 to-transparent text-amber-400 hover:text-white transition-opacity duration-200 rounded-r-xl ${
              canScrollRight ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
            }`}
          >
            <span className="p-1 rounded-full bg-slate-900/90 border border-slate-700/80 shadow-md">
              <ChevronRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      )}
    </section>
  );
};
