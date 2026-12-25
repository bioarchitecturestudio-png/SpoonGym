import React, { useState } from "react";
import { DesignParameters, UnitType, WoodFinish } from "../../types/design";
import { MM_TO_INCH, INCH_TO_MM } from "../../dimensions/dimensionEngine";
import { WOOD_SPECIES_LIST, getWoodSpecies } from "../../materials/woodSpecies";
import { Sliders, Sparkles, Shield, Anchor, Trees, Info, Maximize2, Link2, Unlink, Box, Scale, Circle, Type, Flame, Wrench, CornerDownRight, Eraser, Trash2, CheckCircle2 } from "lucide-react";
import { useLanguage } from "../../state/useLanguage";
import { useDesignStore } from "../../state/useDesignStore";

interface ParametersPanelProps {
  parameters: DesignParameters;
  units: UnitType;
  renderStyle?: WoodFinish;
  onUpdateParameter: (key: keyof DesignParameters, value: any) => void;
  onSelectRenderStyle?: (style: WoodFinish) => void;
  onOpenAiAssistant: () => void;
}

export const ParametersPanel: React.FC<ParametersPanelProps> = ({
  parameters,
  units,
  renderStyle = "wood_walnut",
  onUpdateParameter,
  onSelectRenderStyle,
  onOpenAiAssistant,
}) => {
  const { language, t } = useLanguage();
  const updateSpoonDimension = useDesignStore((s) => s.updateSpoonDimension);
  const setHolesModalOpen = useDesignStore((s) => s.setHolesModalOpen);
  const setCustomizationModalOpen = useDesignStore((s) => s.setCustomizationModalOpen);
  const updateHandleCustomization = useDesignStore((s) => s.updateHandleCustomization);
  const eraseAllHoles = useDesignStore((s) => s.eraseAllHoles);
  const eraseSpecificHoles = useDesignStore((s) => s.eraseSpecificHoles);

  const totalHolesCount =
    (parameters.hasHangingHole ? 1 : 0) +
    (parameters.hasSlots ? 1 : 0) +
    (parameters.customPerforations || []).length;
  const isInch = units === "in";
  const factor = isInch ? MM_TO_INCH : 1;
  const suffix = isInch ? ' "' : " mm";
  const activeSpecies = getWoodSpecies(renderStyle as WoodFinish);

  const [lockAspect, setLockAspect] = useState(false);

  const overallLength = parameters.overallLength || (parameters.bowlLength + parameters.handleLength);
  const maxWidth = parameters.bowlWidth || 45;
  const maxDepth = parameters.maxDepth || 14;

  const renderSlider = (
    label: string,
    key: keyof DesignParameters,
    minMm: number,
    maxMm: number,
    stepMm = 1,
    tooltip?: string
  ) => {
    const rawValMm = typeof parameters?.[key] === "number" ? (parameters[key] as number) : minMm;
    const displayVal = Number(((rawValMm ?? minMm) * factor).toFixed(isInch ? 2 : 0));
    const minVal = Number(((minMm ?? 10) * factor).toFixed(isInch ? 1 : 0));
    const maxVal = Number(((maxMm ?? 100) * factor).toFixed(isInch ? 1 : 0));
    const stepVal = isInch ? 0.05 : stepMm;

    return (
      <div className="flex flex-col gap-1.5 py-1.5 border-b border-slate-800/80 last:border-0">
        <div className="flex items-center justify-between text-xs">
          <span className="text-slate-300 font-medium tracking-wide" title={tooltip}>
            {label}
          </span>
          <div className="flex items-center gap-1">
            <input
              type="number"
              value={displayVal}
              step={stepVal}
              onChange={(e) => {
                const num = parseFloat(e.target.value);
                if (!isNaN(num)) {
                  const mm = isInch ? num * INCH_TO_MM : num;
                  onUpdateParameter(key, Math.max(minMm, Math.min(maxMm, mm)));
                }
              }}
              className="w-16 bg-slate-900 border border-slate-700 rounded-md px-1.5 py-0.5 text-amber-400 font-mono text-xs font-bold text-right focus:border-amber-400 focus:outline-none transition-colors"
            />
            <span className="text-slate-500 font-mono text-[10px] w-6">{suffix}</span>
          </div>
        </div>

        <input
          type="range"
          min={minVal}
          max={maxVal}
          step={stepVal}
          value={displayVal}
          onChange={(e) => {
            const num = parseFloat(e.target.value);
            const mm = isInch ? num * INCH_TO_MM : num;
            onUpdateParameter(key, mm);
          }}
          className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500 hover:accent-amber-400 transition-all"
        />
      </div>
    );
  };

  return (
    <div className="flex flex-col h-full bg-[#0B0F19] text-[#F8FAFC] font-sans select-none overflow-y-auto custom-scrollbar p-3.5 space-y-3.5">
      {/* AI Assistant Callout */}
      <button
        id="btn-open-ai-assistant"
        onClick={onOpenAiAssistant}
        className="w-full flex items-center justify-between px-3 py-2 bg-gradient-to-r from-purple-900/40 via-purple-800/30 to-blue-900/40 hover:from-purple-800/60 hover:to-blue-800/60 border border-purple-500/40 rounded-xl transition-all shadow-md group text-left"
      >
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-purple-500/20 text-purple-300">
            <Sparkles className="w-4 h-4 text-purple-400 animate-pulse" />
          </div>
          <div>
            <div className="text-xs font-bold text-purple-200">
              {language === "es" ? "Asistente IA Paramétrico" : "AI Parametric Assistant"}
            </div>
            <div className="text-[10px] text-purple-300/70">
              {language === "es"
                ? "Describe tu cuchara en lenguaje natural"
                : "Generate utensil geometries via prompt"}
            </div>
          </div>
        </div>
        <span className="text-[10px] font-mono font-bold text-purple-300 bg-purple-950/80 px-2 py-0.5 rounded-full border border-purple-500/30 group-hover:border-purple-400">
          PROMPT
        </span>
      </button>

      {/* 📐 GENERAL DIMENSION CONTROL HUB (X, Y, Z SEPARATE) */}
      <div className="bg-slate-900/90 border border-amber-500/30 rounded-xl p-3 space-y-2.5 shadow-md">
        <div className="flex items-center justify-between pb-1.5 border-b border-slate-800">
          <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-amber-400 uppercase tracking-wider">
            <Box className="w-3.5 h-3.5" />
            <span>{language === "es" ? "Control General XYZ" : "XYZ Dimension Hub"}</span>
          </div>

          {/* Proportional Lock Button */}
          <button
            onClick={() => setLockAspect((prev) => !prev)}
            className={`flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-mono font-bold border transition-colors ${
              lockAspect
                ? "bg-amber-500/20 text-amber-300 border-amber-500/50"
                : "bg-slate-800 text-slate-400 border-slate-700 hover:text-slate-200"
            }`}
            title={lockAspect ? "Proportional Scaling Locked" : "Independent XYZ Scaling"}
          >
            {lockAspect ? <Link2 className="w-3 h-3 text-amber-400" /> : <Unlink className="w-3 h-3" />}
            <span>{lockAspect ? "LOCKED" : "FREE"}</span>
          </button>
        </div>

        {/* X Dimension (Total Length) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-red-400 font-bold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-red-500" />
              <span>X (Length):</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => updateSpoonDimension("x", overallLength - 10, lockAspect)}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-mono"
              >
                -10
              </button>
              <input
                type="number"
                value={Number((overallLength * factor).toFixed(isInch ? 2 : 0))}
                onChange={(e) => {
                  const num = parseFloat(e.target.value);
                  if (!isNaN(num)) {
                    const mm = isInch ? num * INCH_TO_MM : num;
                    updateSpoonDimension("x", mm, lockAspect);
                  }
                }}
                className="w-14 bg-slate-950 border border-slate-700 rounded px-1 text-red-300 font-mono text-xs font-bold text-right"
              />
              <span className="text-slate-500 text-[10px]">{suffix}</span>
              <button
                onClick={() => updateSpoonDimension("x", overallLength + 10, lockAspect)}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-mono"
              >
                +10
              </button>
            </div>
          </div>
          <input
            type="range"
            min={Number((70 * factor).toFixed(0))}
            max={Number((450 * factor).toFixed(0))}
            value={Number((overallLength * factor).toFixed(0))}
            onChange={(e) => {
              const num = parseFloat(e.target.value);
              const mm = isInch ? num * INCH_TO_MM : num;
              updateSpoonDimension("x", mm, lockAspect);
            }}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-red-500"
          />
        </div>

        {/* Y Dimension (Max Bowl Width) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-emerald-400 font-bold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>Y (Width):</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => updateSpoonDimension("y", maxWidth - 5, lockAspect)}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-mono"
              >
                -5
              </button>
              <input
                type="number"
                value={Number((maxWidth * factor).toFixed(isInch ? 2 : 0))}
                onChange={(e) => {
                  const num = parseFloat(e.target.value);
                  if (!isNaN(num)) {
                    const mm = isInch ? num * INCH_TO_MM : num;
                    updateSpoonDimension("y", mm, lockAspect);
                  }
                }}
                className="w-14 bg-slate-950 border border-slate-700 rounded px-1 text-emerald-300 font-mono text-xs font-bold text-right"
              />
              <span className="text-slate-500 text-[10px]">{suffix}</span>
              <button
                onClick={() => updateSpoonDimension("y", maxWidth + 5, lockAspect)}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-mono"
              >
                +5
              </button>
            </div>
          </div>
          <input
            type="range"
            min={Number((15 * factor).toFixed(0))}
            max={Number((150 * factor).toFixed(0))}
            value={Number((maxWidth * factor).toFixed(0))}
            onChange={(e) => {
              const num = parseFloat(e.target.value);
              const mm = isInch ? num * INCH_TO_MM : num;
              updateSpoonDimension("y", mm, lockAspect);
            }}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-500"
          />
        </div>

        {/* Z Dimension (Depth & Thickness) */}
        <div className="space-y-1">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-blue-400 font-bold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-blue-500" />
              <span>Z (Depth):</span>
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={() => updateSpoonDimension("z", maxDepth - 2, lockAspect)}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-mono"
              >
                -2
              </button>
              <input
                type="number"
                value={Number((maxDepth * factor).toFixed(isInch ? 2 : 0))}
                onChange={(e) => {
                  const num = parseFloat(e.target.value);
                  if (!isNaN(num)) {
                    const mm = isInch ? num * INCH_TO_MM : num;
                    updateSpoonDimension("z", mm, lockAspect);
                  }
                }}
                className="w-14 bg-slate-950 border border-slate-700 rounded px-1 text-blue-300 font-mono text-xs font-bold text-right"
              />
              <span className="text-slate-500 text-[10px]">{suffix}</span>
              <button
                onClick={() => updateSpoonDimension("z", maxDepth + 2, lockAspect)}
                className="px-1.5 py-0.5 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-[10px] font-mono"
              >
                +2
              </button>
            </div>
          </div>
          <input
            type="range"
            min={Number((4 * factor).toFixed(0))}
            max={Number((60 * factor).toFixed(0))}
            value={Number((maxDepth * factor).toFixed(0))}
            onChange={(e) => {
              const num = parseFloat(e.target.value);
              const mm = isInch ? num * INCH_TO_MM : num;
              updateSpoonDimension("z", mm, lockAspect);
            }}
            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-blue-500"
          />
        </div>

        {/* Quick Utensil Size Standards */}
        <div className="pt-2 border-t border-slate-800">
          <div className="text-[10px] font-mono text-slate-400 mb-1.5 flex items-center gap-1">
            <Scale className="w-3 h-3 text-amber-400" />
            <span>{language === "es" ? "Estándares de Tamaño:" : "Utensil Standards:"}</span>
          </div>
          <div className="grid grid-cols-3 gap-1 text-[10px] font-mono">
            <button
              onClick={() => updateSpoonDimension("x", 115, false)}
              className="px-1.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-center truncate"
            >
              Demitasse (115)
            </button>
            <button
              onClick={() => updateSpoonDimension("x", 150, false)}
              className="px-1.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-center truncate"
            >
              Teaspoon (150)
            </button>
            <button
              onClick={() => updateSpoonDimension("x", 195, false)}
              className="px-1.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-center truncate"
            >
              Tablespoon (195)
            </button>
            <button
              onClick={() => updateSpoonDimension("x", 280, false)}
              className="px-1.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-center truncate"
            >
              Ladle (280)
            </button>
            <button
              onClick={() => updateSpoonDimension("x", 360, false)}
              className="px-1.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded text-center truncate col-span-2"
            >
              Brewing Paddle (360mm)
            </button>
          </div>
        </div>
      </div>

      {/* Section 1: Bowl Geometry */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-amber-400 uppercase tracking-wider pb-1 border-b border-slate-800">
          <Sliders className="w-3.5 h-3.5" />
          <span>{t.bowlSection}</span>
        </div>
        {renderSlider(t.bowlLength, "bowlLength", 30, 700, 1)}
        {renderSlider(t.bowlWidth, "bowlWidth", 20, 500, 1)}
        {renderSlider(t.bowlDepth, "bowlDepth", 1, 60, 0.5)}

        {/* Blade Shape Selector (For Bakery Peels & Specialty Spoons) */}
        <div className="pt-2 border-t border-slate-800">
          <label className="text-[11px] font-mono text-slate-300 font-medium block mb-1">
            {language === "es" ? "Geometría de Pala / Cuenco:" : "Blade / Bowl Profile Shape:"}
          </label>
          <div className="grid grid-cols-2 gap-1 text-[10px] font-mono">
            {[
              { id: "oval", name: language === "es" ? "Ovalado / Batard" : "Oval / Batard" },
              { id: "rectangular", name: language === "es" ? "Rectangular (Pala)" : "Rectangular (Pala)" },
              { id: "round_boule", name: language === "es" ? "Redondo (Boule)" : "Round Boule" },
              { id: "long_loader", name: language === "es" ? "Cargador Múltiple" : "Multi Loader" },
            ].map((shape) => (
              <button
                key={shape.id}
                onClick={() => onUpdateParameter("bladeShape", shape.id)}
                className={`px-2 py-1.5 rounded border text-left truncate transition-colors ${
                  (parameters.bladeShape || "oval") === shape.id
                    ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                    : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200"
                }`}
              >
                {shape.name}
              </button>
            ))}
          </div>
        </div>

        {/* Leading Chisel Bevel Angle (For bread loading edge) */}
        {renderSlider(
          language === "es" ? "Bisel de Entrada (Pala)" : "Leading Edge Bevel",
          "leadingBevelAngleDeg",
          0,
          35,
          1,
          "Chisel angle ground at the peel nose for effortless bread loading"
        )}
      </div>

      {/* Section 2: Handle Geometry */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3 space-y-1">
        <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-amber-400 uppercase tracking-wider pb-1 border-b border-slate-800">
          <Anchor className="w-3.5 h-3.5" />
          <span>{t.handleSection}</span>
        </div>
        {renderSlider(t.handleLength, "handleLength", 40, 1400, 1)}
        {renderSlider(t.handleWidth, "handleWidth", 6, 80, 0.5)}
        {renderSlider(t.handleThickness, "handleThickness", 4, 40, 0.5)}
        {renderSlider(t.handleCurvature, "curvature", 0, 100, 1)}
        {renderSlider(t.handleTaper, "taper", 0, 100, 1)}
      </div>

      {/* Section 2.5: Hanging Perforation & Lanyard Lace (Wall Hang / Easy Grab) */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between text-xs font-mono font-bold text-amber-400 uppercase tracking-wider pb-1 border-b border-slate-800">
          <div className="flex items-center gap-1.5">
            <Shield className="w-3.5 h-3.5" />
            <span>{language === "es" ? "Perforación y Colgador" : "Hanging Hole & Lace"}</span>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={parameters.hasHangingHole ?? true}
              onChange={(e) => onUpdateParameter("hasHangingHole", e.target.checked)}
              className="sr-only peer"
            />
            <div className="w-8 h-4 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-amber-500"></div>
          </label>
        </div>

        {parameters.hasHangingHole && (
          <div className="space-y-1 pt-1">
            {renderSlider(
              language === "es" ? "Diámetro Perforación" : "Hole Diameter",
              "hangingHoleDiameter",
              6,
              28,
              1
            )}
            {renderSlider(
              language === "es" ? "Distancia al Extremo" : "Offset From Butt",
              "hangingHoleOffset",
              10,
              80,
              1
            )}

            {/* Lanyard / Grab Lace Material */}
            <div className="pt-2 border-t border-slate-800">
              <label className="text-[11px] font-mono text-slate-300 font-medium block mb-1">
                {language === "es" ? "Lazo de Agarre / Cordón:" : "Hanging Lace / Lanyard:"}
              </label>
              <div className="grid grid-cols-2 gap-1 text-[10px] font-mono">
                {[
                  { id: "leather_lace", name: language === "es" ? "Cuero Natural" : "Leather Lace" },
                  { id: "hemp_cord", name: language === "es" ? "Cáñamo Rústico" : "Hemp Cord" },
                  { id: "twine", name: language === "es" ? "Bramante / Yute" : "Jute Twine" },
                  { id: "brass_grommet", name: language === "es" ? "Ojillo de Latón" : "Brass Eyelet" },
                  { id: "none", name: language === "es" ? "Sin Cordón (Hoyo solo)" : "Hole Only (No lace)" },
                ].map((lanyard) => (
                  <button
                    key={lanyard.id}
                    onClick={() => onUpdateParameter("hangingLanyard", lanyard.id)}
                    className={`px-2 py-1.5 rounded border text-left truncate transition-colors ${
                      (parameters.hangingLanyard || "leather_lace") === lanyard.id
                        ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                        : "bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {lanyard.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Lace Color Palette Picker */}
            {(parameters.hangingLanyard || "leather_lace") !== "none" && (
              <div className="pt-2 border-t border-slate-800/80 space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-[11px] font-mono text-amber-400 font-bold flex items-center gap-1.5">
                    <span
                      className="w-3 h-3 rounded-full border border-white/30 shadow-inner"
                      style={{ backgroundColor: parameters.hangingLaceColor || "#b45309" }}
                    />
                    <span>{language === "es" ? "Color del Lazo / Cordón:" : "Lace & Cord Color:"}</span>
                  </label>
                  <input
                    type="color"
                    value={parameters.hangingLaceColor || "#b45309"}
                    onChange={(e) => onUpdateParameter("hangingLaceColor", e.target.value)}
                    className="w-6 h-6 rounded border border-slate-700 bg-slate-900 cursor-pointer"
                    title="Pick custom hex lace color"
                  />
                </div>

                {/* Swatches */}
                <div className="grid grid-cols-5 gap-1 pt-1">
                  {[
                    { hex: "#b45309", name: "Cognac Amber" },
                    { hex: "#854d0e", name: "Saddle Tan" },
                    { hex: "#3e2723", name: "Dark Espresso" },
                    { hex: "#9a3412", name: "Terracotta" },
                    { hex: "#1e3a8a", name: "Navy Blue" },
                    { hex: "#15803d", name: "Forest Sage" },
                    { hex: "#991b1b", name: "Crimson" },
                    { hex: "#d97706", name: "Golden Malt" },
                    { hex: "#334155", name: "Slate Cord" },
                    { hex: "#eab308", name: "Brass Gold" },
                  ].map((swatch) => (
                    <button
                      key={swatch.hex}
                      onClick={() => onUpdateParameter("hangingLaceColor", swatch.hex)}
                      title={swatch.name}
                      className={`h-6 rounded flex items-center justify-center border transition-all ${
                        (parameters.hangingLaceColor || "#b45309") === swatch.hex
                          ? "ring-2 ring-amber-400 border-white scale-105"
                          : "border-slate-800 hover:scale-105 opacity-80 hover:opacity-100"
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    >
                      {(parameters.hangingLaceColor || "#b45309") === swatch.hex && (
                        <span className="w-1.5 h-1.5 rounded-full bg-white shadow" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 🌟 Section 2.7: Holes Generator & Fillet Curves Tool (Brewing, Drainage, Aeration) */}
      <div className="bg-slate-900/60 border border-amber-500/30 rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between text-xs font-mono font-bold text-amber-400 uppercase tracking-wider pb-1 border-b border-slate-800">
          <div className="flex items-center gap-1.5">
            <Circle className="w-3.5 h-3.5" />
            <span>{language === "es" ? "Orificios y Filetes CAD" : "Holes & Fillet Tool"}</span>
          </div>
          <span className="text-[10px] text-amber-400 font-mono">
            {(parameters.customPerforations || []).length} {language === "es" ? "activos" : "active"}
          </span>
        </div>

        <p className="text-[11px] text-slate-400 leading-snug">
          {language === "es"
            ? "Crea orificios para palas de cerveza y coladores. Dibuja polilíneas/polígonos por centro y redondea esquinas con fileteado CAD."
            : "Parametric hole generator for brewing paddles. Define polygons by center and apply continuous corner fillets."}
        </p>

        <button
          onClick={() => setHolesModalOpen(true)}
          className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-600/30 to-amber-500/20 hover:from-amber-600/40 hover:to-amber-500/30 border border-amber-500/50 text-amber-300 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm group"
        >
          <CornerDownRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
          <span>{language === "es" ? "Abrir Generador de Orificios (Fillet CAD)" : "Open Holes & Fillet Generator Studio"}</span>
        </button>
      </div>

      {/* 🌟 Section 2.75: Erase Preset Holes Tool (Clean Solid Wood Blank) */}
      <div className={`rounded-xl p-3 space-y-2 border transition-all ${
        totalHolesCount > 0
          ? "bg-rose-950/15 border-rose-500/30"
          : "bg-slate-900/40 border-slate-800"
      }`}>
        <div className="flex items-center justify-between text-xs font-mono font-bold uppercase tracking-wider pb-1 border-b border-slate-800/80">
          <div className="flex items-center gap-1.5 text-rose-300">
            <Eraser className="w-3.5 h-3.5 text-rose-400" />
            <span>{language === "es" ? "Borrar Orificios de Plantilla" : "Erase Preset Holes Tool"}</span>
          </div>
          <span className={`text-[10px] font-mono px-2 py-0.5 rounded font-bold ${
            totalHolesCount > 0
              ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
              : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
          }`}>
            {totalHolesCount > 0 ? `${totalHolesCount} active` : "Solid Wood"}
          </span>
        </div>

        <p className="text-[11px] text-slate-400 leading-snug">
          {language === "es"
            ? "Elimina orificios de colgado, ranuras de escurrido y perforaciones de la plantilla actual para obtener una cuchara sólida de madera maciza."
            : "Strip all preset drainage slots, hanging butt holes, and CAD perforations in one click for a continuous solid wood utensil."}
        </p>

        {totalHolesCount > 0 ? (
          <div className="space-y-2 pt-1">
            <button
              onClick={eraseAllHoles}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-rose-600/30 to-rose-700/20 hover:from-rose-600/40 hover:to-rose-700/30 border border-rose-500/50 text-rose-200 hover:text-white font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm active:scale-95 cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>{language === "es" ? "Borrar Todos los Orificios (Madera Sólida)" : "Erase All Preset Holes (Clean Solid Blank)"}</span>
            </button>

            {/* Granular Erase Chips */}
            <div className="flex flex-wrap gap-1.5 pt-1">
              {parameters.hasHangingHole && (
                <button
                  onClick={() => eraseSpecificHoles("hanging")}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-900/40 text-slate-300 hover:text-rose-200 border border-slate-700 hover:border-rose-500/40 text-[10px] font-mono flex items-center gap-1 transition-colors"
                  title="Remove hanging butt hole only"
                >
                  <Trash2 className="w-3 h-3 text-rose-400" />
                  <span>{language === "es" ? "Quitar Colgador" : "Erase Hanging Hole"}</span>
                </button>
              )}

              {parameters.hasSlots && (
                <button
                  onClick={() => eraseSpecificHoles("slots")}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-900/40 text-slate-300 hover:text-rose-200 border border-slate-700 hover:border-rose-500/40 text-[10px] font-mono flex items-center gap-1 transition-colors"
                  title="Remove bowl slots only"
                >
                  <Trash2 className="w-3 h-3 text-rose-400" />
                  <span>{language === "es" ? "Quitar Ranuras Cuenco" : "Erase Bowl Slots"}</span>
                </button>
              )}

              {(parameters.customPerforations || []).length > 0 && (
                <button
                  onClick={() => eraseSpecificHoles("perforations")}
                  className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-rose-900/40 text-slate-300 hover:text-rose-200 border border-slate-700 hover:border-rose-500/40 text-[10px] font-mono flex items-center gap-1 transition-colors"
                  title="Clear custom CAD perforations only"
                >
                  <Trash2 className="w-3 h-3 text-rose-400" />
                  <span>{language === "es" ? "Quitar Perforaciones CAD" : "Erase CAD Perforations"}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-[11px] font-mono">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span>{language === "es" ? "Utensilio sólido sin orificios (Veta pura)" : "Pure solid wood — 0 holes on preset"}</span>
          </div>
        )}
      </div>

      {/* 🌟 Section 2.8: Handle Customization (Laser Marked or Carved) */}
      <div className="bg-slate-900/60 border border-amber-500/30 rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between text-xs font-mono font-bold text-amber-400 uppercase tracking-wider pb-1 border-b border-slate-800">
          <div className="flex items-center gap-1.5">
            <Type className="w-3.5 h-3.5" />
            <span>{language === "es" ? "Personalización de Mango" : "Handle Customization"}</span>
          </div>
          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={parameters.handleCustomization?.enabled ?? true}
              onChange={(e) =>
                updateHandleCustomization({ enabled: e.target.checked })
              }
              className="sr-only peer"
            />
            <div className="w-8 h-4 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-amber-500"></div>
          </label>
        </div>

        {parameters.handleCustomization?.enabled && (
          <div className="space-y-2 pt-1">
            {/* Live Text Preview Box */}
            <div className="p-2 rounded-lg bg-slate-950 border border-slate-800 flex items-center justify-between">
              <div className="truncate">
                <div className="text-[10px] text-slate-500">
                  {parameters.handleCustomization?.technique === "laser_marked"
                    ? "Grabado Láser"
                    : "Tallado CNC"}
                </div>
                <div
                  className="text-xs font-bold text-amber-300 truncate"
                  style={{
                    fontFamily:
                      parameters.handleCustomization?.fontFamily || "serif",
                  }}
                >
                  {parameters.handleCustomization?.text || "SAFKER • ATELIER"}
                </div>
              </div>
              <span className="text-[9px] px-1.5 py-0.5 bg-amber-500/10 border border-amber-500/30 text-amber-400 rounded">
                {parameters.handleCustomization?.letterSpacingMm || 1.5}mm track
              </span>
            </div>

            <button
              onClick={() => setCustomizationModalOpen(true)}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-blue-600/20 to-purple-600/20 hover:from-blue-600/30 hover:to-purple-600/30 border border-blue-500/40 text-blue-200 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-sm"
            >
              <Sliders className="w-3.5 h-3.5 text-blue-400" />
              <span>{language === "es" ? "Abrir Estudio de Tipografía y Grabado" : "Open Typography & Inscription Studio"}</span>
            </button>
          </div>
        )}
      </div>

      {/* Section 3: Wood Species & Materials */}
      <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-3 space-y-2">
        <div className="flex items-center justify-between text-xs font-mono font-bold text-amber-400 uppercase tracking-wider pb-1 border-b border-slate-800">
          <div className="flex items-center gap-1.5">
            <Trees className="w-3.5 h-3.5" />
            <span>{t.materialSection}</span>
          </div>
          <span className="text-[10px] text-slate-400">{activeSpecies.name}</span>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          {WOOD_SPECIES_LIST.map((sp) => {
            const isSelected = renderStyle === sp.id;
            return (
              <button
                key={sp.id}
                onClick={() => {
                  if (onSelectRenderStyle) onSelectRenderStyle(sp.id);
                }}
                className={`flex items-center gap-2 p-2 rounded-lg border text-left transition-all ${
                  isSelected
                    ? "bg-amber-500/15 border-amber-500 text-amber-300 shadow-sm"
                    : "bg-slate-950/60 border-slate-800 hover:border-slate-700 text-slate-300"
                }`}
              >
                <div
                  className="w-3.5 h-3.5 rounded-full shrink-0 border border-black/40"
                  style={{ backgroundColor: sp.swatchHex }}
                />
                <div className="truncate">
                  <div className="text-[11px] font-bold truncate">{sp.name}</div>
                  <div className="text-[9px] text-slate-500">{sp.densityGcm3} g/cm³</div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};

