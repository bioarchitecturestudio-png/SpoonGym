import React, { useState } from "react";
import { UTENSIL_PRESETS } from "../../presets/utensilPresets";
import { ProductCategory, UtensilPreset } from "../../types/design";
import { X, Layers, Sparkles, Check, ArrowRight, TreeDeciduous, Utensils, Eraser } from "lucide-react";
import { useDesignStore } from "../../state/useDesignStore";
import { PresetsButtonBar } from "../common/PresetsButtonBar";

interface PresetSelectorModalProps {
  isOpen: boolean;
  activePresetId: string;
  onClose: () => void;
  onSelectPreset: (presetId: string) => void;
}

export const PresetSelectorModal: React.FC<PresetSelectorModalProps> = ({
  isOpen,
  activePresetId,
  onClose,
  onSelectPreset,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [stripHolesOnLoad, setStripHolesOnLoad] = useState<boolean>(false);
  const eraseAllHoles = useDesignStore((s) => s.eraseAllHoles);

  if (!isOpen) return null;

  const handleSelectWithHoleOption = (presetId: string) => {
    onSelectPreset(presetId);
    if (stripHolesOnLoad) {
      setTimeout(() => {
        eraseAllHoles();
      }, 50);
    }
  };

  const categories = ["ALL", "SPOONS", "LADLES", "PADDLES & VATS", "CUSTOM"];

  const filteredPresets = UTENSIL_PRESETS.filter((preset) => {
    if (selectedCategory === "ALL") return true;
    if (selectedCategory === "SPOONS") return preset.category.includes("SPOON");
    if (selectedCategory === "LADLES") return preset.category.includes("LADLE");
    if (selectedCategory === "PADDLES & VATS")
      return (
        preset.category.includes("PADDLE") ||
        preset.category.includes("BREWERY") ||
        preset.category.includes("INDUSTRIAL")
      );
    if (selectedCategory === "CUSTOM") return preset.category === "CUSTOM";
    return true;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div
        id="preset-library-modal"
        className="bg-[#141414] border border-[#333333] w-full max-w-5xl max-h-[90vh] rounded-lg shadow-2xl flex flex-col overflow-hidden text-[#F5F5F5]"
      >
        {/* Modal Header */}
        <div className="p-5 border-b border-[#333333] flex items-center justify-between bg-[#141414]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-[#FF4D00] flex items-center justify-center text-[#0F0F0F] shadow-md">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-mono tracking-wider uppercase text-[#F5F5F5]">Utensil Archetype Library</h2>
              <p className="text-xs text-[#A0A0A0] font-mono">
                Choose a data-driven generative foundation to start customizing
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded bg-[#1C1C1C] hover:bg-[#282828] text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors border border-[#333333]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Category Filters & Hole Erasing Controls */}
        <div className="px-4 sm:px-5 py-3 border-b border-[#262626] bg-[#0F0F0F] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          {/* Horizontally Scrollable Category Bar with Touch Optimization */}
          <div
            id="preset-modal-categories"
            className="flex items-center gap-1.5 overflow-x-auto scroll-smooth overscroll-x-contain touch-pan-x scrollbar-none py-1 -mx-1 px-1"
            style={{ WebkitOverflowScrolling: "touch" }}
          >
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`min-h-[44px] sm:min-h-[36px] px-3.5 py-2 sm:py-1.5 rounded-xl text-xs font-mono font-bold uppercase tracking-wider whitespace-nowrap transition-all touch-manipulation active:scale-95 ${
                  selectedCategory === cat
                    ? "bg-[#FF4D00] text-[#0F0F0F] shadow-[0_0_12px_rgba(255,77,0,0.4)]"
                    : "bg-[#1C1C1C] text-[#A0A0A0] border border-[#333333] hover:text-[#F5F5F5] hover:bg-[#282828]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Quick Erase Preset Holes Tool */}
          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0 pt-1 sm:pt-0 border-t sm:border-t-0 border-[#222]">
            <label className="flex items-center gap-2 text-xs font-mono text-slate-300 cursor-pointer select-none bg-[#1C1C1C] px-3 py-2 min-h-[44px] sm:min-h-[36px] rounded-xl border border-[#333333] hover:border-amber-500/50 touch-manipulation">
              <input
                type="checkbox"
                checked={stripHolesOnLoad}
                onChange={(e) => setStripHolesOnLoad(e.target.checked)}
                className="w-4 h-4 rounded accent-[#FF4D00]"
              />
              <span className="text-[11px] font-bold whitespace-nowrap">Erase Holes on Load</span>
            </label>

            <button
              onClick={() => eraseAllHoles()}
              className="px-3 py-2 min-h-[44px] sm:min-h-[36px] rounded-xl bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/40 text-xs font-mono font-bold flex items-center gap-1.5 transition-colors cursor-pointer touch-manipulation active:scale-95 shrink-0"
              title="Erase all hanging holes, slots and perforations from current design"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span className="whitespace-nowrap">Erase Holes</span>
            </button>
          </div>
        </div>

        {/* 🧭 HORIZONTALLY SCROLLABLE PRESETS BUTTON BAR (TOUCH OPTIMIZED CAROUSEL) */}
        <div className="px-4 sm:px-5 py-2.5 bg-[#090D16] border-b border-[#262626]">
          <PresetsButtonBar
            activePresetId={activePresetId}
            onSelectPreset={handleSelectWithHoleOption}
            variant="modal"
            showCategoryTabs={false}
          />
        </div>

        {/* Presets Grid */}
        <div className="flex-1 overflow-y-auto p-5 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 custom-scrollbar">
          {filteredPresets.map((preset) => {
            const isActive = preset.id === activePresetId;

            return (
              <div
                key={preset.id}
                onClick={() => handleSelectWithHoleOption(preset.id)}
                className={`group relative rounded border p-4 flex flex-col justify-between cursor-pointer transition-all duration-200 ${
                  isActive
                    ? "bg-[#FF4D00]/10 border-[#FF4D00] ring-1 ring-[#FF4D00]"
                    : "bg-[#0F0F0F] border-[#262626] hover:border-[#FF4D00]/60 hover:bg-[#1A1A1A]"
                }`}
              >
                <div>
                  {/* Category Badge & Active Tag */}
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-mono uppercase tracking-widest font-bold px-2 py-0.5 rounded bg-[#1C1C1C] text-[#FF4D00] border border-[#333333]">
                      {preset.category}
                    </span>
                    {isActive && (
                      <span className="flex items-center gap-1 text-[10px] font-mono text-[#FF4D00] font-bold bg-[#FF4D00]/10 px-2 py-0.5 rounded border border-[#FF4D00]/40">
                        <Check className="w-3 h-3" /> ACTIVE
                      </span>
                    )}
                  </div>

                  <h3 className="font-bold text-[#F5F5F5] text-base font-mono uppercase tracking-wide group-hover:text-[#FF4D00] transition-colors">
                    {preset.name}
                  </h3>
                  <p className="text-xs text-[#A0A0A0] mt-1 line-clamp-2 leading-relaxed">
                    {preset.tagline}
                  </p>

                  {/* Dimension Specs Quick Readout */}
                  <div className="grid grid-cols-3 gap-2 my-3 p-2 rounded bg-[#141414] border border-[#262626] text-[11px] font-mono text-[#F5F5F5]">
                    <div>
                      <span className="text-[#737373] block text-[9px] uppercase font-bold tracking-wider">LENGTH</span>
                      <span className="font-bold">{preset.parameters.overallLength} mm</span>
                    </div>
                    <div>
                      <span className="text-[#737373] block text-[9px] uppercase font-bold tracking-wider">WIDTH</span>
                      <span className="font-bold">{preset.parameters.maximumWidth} mm</span>
                    </div>
                    <div>
                      <span className="text-[#737373] block text-[9px] uppercase font-bold tracking-wider">DEPTH</span>
                      <span className="font-bold">{preset.parameters.bowlDepth} mm</span>
                    </div>
                  </div>

                  {/* Recommended Woods */}
                  <div className="flex items-center gap-1 text-[11px] text-[#A0A0A0] font-mono">
                    <TreeDeciduous className="w-3.5 h-3.5 text-[#FF4D00] shrink-0" />
                    <span className="truncate">{preset.recommendedWoods.join(", ")}</span>
                  </div>
                </div>

                {/* Card Footer Action */}
                <div className="pt-4 mt-3 border-t border-[#262626] flex items-center justify-between">
                  <span className="text-[10px] text-[#737373] font-mono uppercase font-bold">
                    {preset.recommendedServiceLevels[0]}
                  </span>
                  <div className="flex items-center gap-2">
                    {(preset.parameters.hasHangingHole || preset.parameters.hasSlots || (preset.parameters.customPerforations && preset.parameters.customPerforations.length > 0)) && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelectPreset(preset.id);
                          setTimeout(() => eraseAllHoles(), 50);
                        }}
                        className="flex items-center gap-1 text-[10px] font-mono font-bold uppercase px-2 py-1 rounded bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-500/40 hover:border-rose-400 transition-colors cursor-pointer"
                        title="Load this archetype without holes (Solid Wood)"
                      >
                        <Eraser className="w-3 h-3 text-rose-400" />
                        <span>Solid</span>
                      </button>
                    )}
                    <button className="flex items-center gap-1 text-xs font-mono font-bold uppercase tracking-wider text-[#FF4D00] group-hover:translate-x-0.5 transition-transform">
                      <span>Load Archetype</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-[#333333] bg-[#0F0F0F] flex items-center justify-between text-xs text-[#A0A0A0] font-mono">
          <span>TOTAL PRESETS: {UTENSIL_PRESETS.length}</span>
          <span>PARAMETRIC BÉZIER GEOMETRY AUTO-GENERATES UPON LOADING</span>
        </div>
      </div>
    </div>
  );
};
