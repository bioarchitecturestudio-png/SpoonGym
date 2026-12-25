import React, { useState, useMemo } from "react";
import { useDesignStore } from "../../state/useDesignStore";
import { useLanguage } from "../../state/useLanguage";
import {
  HandleCustomization,
  TextCustomizationAlignment,
  TextCustomizationTechnique,
  TextCustomizationVAlign,
  TextCustomizationZone,
  TextCharFinish,
} from "../../types/design";
import {
  TYPOGRAPHY_LIBRARY,
  TypographyCategory,
  getTypographyFont,
} from "../../typography/typographyLibrary";
import {
  Type,
  Flame,
  Wrench,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Sliders,
  Sparkles,
  Maximize2,
  X,
  Check,
  Search,
  RotateCw,
  Sun,
  Eye,
  Layers,
} from "lucide-react";

export const HandleCustomizationModal: React.FC = () => {
  const {
    design,
    isCustomizationModalOpen,
    setCustomizationModalOpen,
    updateHandleCustomization,
  } = useDesignStore();
  const { language } = useLanguage();

  const parameters = design.parameters;
  const customization = parameters.handleCustomization || {
    enabled: true,
    text: "SAFKER • ATELIER",
    technique: "laser_marked",
    fontId: "font_playfair",
    fontFamily: "'Playfair Display', serif",
    fontSizeMm: 6,
    letterSpacingMm: 1.5,
    alignment: "center",
    verticalAlign: "center",
    zone: "mid_handle",
    offsetX: 0,
    offsetY: 0,
    rotationDeg: 0,
    carveDepthMm: 1.0,
    charFinish: "charred_black",
    isUppercase: false,
    isItalic: false,
    isBold: false,
  };

  const [selectedCategory, setSelectedCategory] = useState<TypographyCategory>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [lightAngle, setLightAngle] = useState(45); // For 3D carved bevel shadow angle

  const activeFont = useMemo(() => {
    return getTypographyFont(customization.fontId);
  }, [customization.fontId]);

  const filteredFonts = useMemo(() => {
    return TYPOGRAPHY_LIBRARY.filter((f) => {
      const matchesCat =
        selectedCategory === "all" || f.category === selectedCategory;
      const matchesSearch =
        !searchQuery ||
        f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.tagline.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCat && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  if (!isCustomizationModalOpen) return null;

  const handleSelectFont = (fontId: string) => {
    const font = getTypographyFont(fontId);
    updateHandleCustomization({
      fontId: font.id,
      fontFamily: font.family,
      letterSpacingMm: font.defaultLetterSpacing,
    });
  };

  const displayText = customization.isUppercase
    ? customization.text.toUpperCase()
    : customization.text;

  // Handle dimensional proportions
  const handleLength = parameters.handleLength || 150;
  const handleWidth = parameters.handleWidth || 20;

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-6 select-none animate-fadeIn">
      <div className="bg-[#0B0F19] text-[#F8FAFC] border border-amber-500/40 rounded-2xl w-full max-w-6xl h-[92vh] flex flex-col shadow-2xl overflow-hidden font-mono">
        {/* Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-slate-900/60">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-500/40 flex items-center justify-center text-amber-400">
              <Type className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold text-amber-300">
                {language === "es"
                  ? "Personalización de Mango: Grabado Láser o Tallado (CNC Carve)"
                  : "Handle Customization: Laser Marked or Carved (CNC Studio)"}
              </h2>
              <p className="text-xs text-slate-400">
                {language === "es"
                  ? "Biblioteca tipográfica, justificación, espaciado entre letras y previsualización artesanal"
                  : "Typography library, letter spacing, alignment tools & high-magnification preview"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 cursor-pointer text-xs">
              <span className="text-slate-300 font-bold">
                {language === "es" ? "Habilitar en Cuchara:" : "Enable on Spoon:"}
              </span>
              <input
                type="checkbox"
                checked={customization.enabled}
                onChange={(e) =>
                  updateHandleCustomization({ enabled: e.target.checked })
                }
                className="w-4 h-4 rounded accent-amber-500 cursor-pointer"
              />
            </label>

            <button
              onClick={() => setCustomizationModalOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Main 2-Column Studio Layout */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          {/* Left Column: Customization Controls & Typography Library */}
          <div className="w-full lg:w-[480px] border-b lg:border-b-0 lg:border-r border-white/10 p-4 overflow-y-auto space-y-4 bg-slate-950/40 custom-scrollbar">
            {/* Custom Text Input */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs font-bold text-slate-300">
                <span>{language === "es" ? "Texto Personalizado:" : "Custom Inscription Text:"}</span>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() =>
                      updateHandleCustomization({
                        isUppercase: !customization.isUppercase,
                      })
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] border transition-all ${
                      customization.isUppercase
                        ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                        : "bg-slate-900 border-slate-800 text-slate-400"
                    }`}
                  >
                    AA
                  </button>
                  <button
                    onClick={() =>
                      updateHandleCustomization({ isBold: !customization.isBold })
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border transition-all ${
                      customization.isBold
                        ? "bg-amber-500/20 border-amber-500 text-amber-300"
                        : "bg-slate-900 border-slate-800 text-slate-400"
                    }`}
                  >
                    B
                  </button>
                  <button
                    onClick={() =>
                      updateHandleCustomization({ isItalic: !customization.isItalic })
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] italic border transition-all ${
                      customization.isItalic
                        ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                        : "bg-slate-900 border-slate-800 text-slate-400"
                    }`}
                  >
                    I
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={customization.text}
                onChange={(e) =>
                  updateHandleCustomization({ text: e.target.value })
                }
                placeholder="e.g. SAFKER SOLUCIONES • 2026"
                className="w-full bg-slate-900 border border-amber-500/50 rounded-xl px-3 py-2 text-sm text-amber-300 font-bold tracking-wider focus:outline-none focus:ring-2 focus:ring-amber-500/40"
              />
            </div>

            {/* Technique Switcher: Laser Marked vs Carved */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-300">
                {language === "es" ? "Técnica de Fabricación:" : "Manufacturing Technique:"}
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() =>
                    updateHandleCustomization({ technique: "laser_marked" })
                  }
                  className={`p-2.5 rounded-xl border flex items-center gap-2.5 transition-all ${
                    customization.technique === "laser_marked"
                      ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold shadow-md shadow-amber-500/10"
                      : "bg-slate-900/80 border-slate-800 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                  <div className="text-left truncate">
                    <div className="text-xs">
                      {language === "es" ? "Grabado Láser" : "Laser Marked"}
                    </div>
                    <div className="text-[10px] text-slate-400 font-normal truncate">
                      {language === "es" ? "Tostado térmico" : "Charred Wood Finish"}
                    </div>
                  </div>
                </button>

                <button
                  onClick={() =>
                    updateHandleCustomization({ technique: "carved" })
                  }
                  className={`p-2.5 rounded-xl border flex items-center gap-2.5 transition-all ${
                    customization.technique === "carved"
                      ? "bg-blue-500/20 border-blue-500 text-blue-300 font-bold shadow-md shadow-blue-500/10"
                      : "bg-slate-900/80 border-slate-800 text-slate-400 hover:border-slate-700"
                  }`}
                >
                  <Wrench className="w-4 h-4 text-cyan-400 shrink-0" />
                  <div className="text-left truncate">
                    <div className="text-xs">
                      {language === "es" ? "Tallado (CNC Carve)" : "Carved (V-Bit CNC)"}
                    </div>
                    <div className="text-[10px] text-slate-400 font-normal truncate">
                      {language === "es" ? "Bisel en bajorrelieve" : "3D Chiseled Deboss"}
                    </div>
                  </div>
                </button>
              </div>
            </div>

            {/* Technique Specific Options */}
            {customization.technique === "carved" ? (
              <div className="p-2.5 rounded-xl bg-blue-950/20 border border-blue-500/30 space-y-2">
                <div className="flex justify-between text-xs">
                  <span className="text-blue-300 font-bold">
                    {language === "es" ? "Profundidad de Tallado:" : "Carving Depth:"}
                  </span>
                  <span className="text-cyan-400 font-bold">
                    {customization.carveDepthMm} mm
                  </span>
                </div>
                <input
                  type="range"
                  min="0.2"
                  max="3.0"
                  step="0.1"
                  value={customization.carveDepthMm}
                  onChange={(e) =>
                    updateHandleCustomization({
                      carveDepthMm: parseFloat(e.target.value),
                    })
                  }
                  className="w-full h-1.5 bg-slate-800 rounded appearance-none accent-cyan-500"
                />
              </div>
            ) : (
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400">
                  {language === "es" ? "Tonalidad del Tostado Láser:" : "Laser Char Tone:"}
                </label>
                <div className="grid grid-cols-3 gap-1 text-[10px]">
                  {[
                    { id: "charred_black", name: "Charred Black" },
                    { id: "amber_toast", name: "Amber Toast" },
                    { id: "deep_carbon", name: "Deep Carbon" },
                  ].map((f) => (
                    <button
                      key={f.id}
                      onClick={() =>
                        updateHandleCustomization({
                          charFinish: f.id as TextCharFinish,
                        })
                      }
                      className={`py-1 rounded border text-center truncate ${
                        customization.charFinish === f.id
                          ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                          : "bg-slate-900 border-slate-800 text-slate-400"
                      }`}
                    >
                      {f.name}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Justification & Alignment Tools */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="text-xs font-bold text-amber-400">
                {language === "es" ? "Herramientas de Alineación y Justificación:" : "Justification & Alignment:"}
              </div>

              <div className="grid grid-cols-2 gap-2">
                {/* Horizontal Alignment / Justification */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">
                    {language === "es" ? "Justificación Horizontal:" : "Horizontal Align:"}
                  </label>
                  <div className="grid grid-cols-3 gap-1">
                    {[
                      { id: "left", icon: AlignLeft, label: "Left" },
                      { id: "center", icon: AlignCenter, label: "Center" },
                      { id: "right", icon: AlignRight, label: "Right" },
                    ].map((align) => {
                      const Icon = align.icon;
                      return (
                        <button
                          key={align.id}
                          onClick={() =>
                            updateHandleCustomization({
                              alignment: align.id as TextCustomizationAlignment,
                            })
                          }
                          className={`py-1.5 rounded border flex items-center justify-center transition-all ${
                            customization.alignment === align.id
                              ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                              : "bg-slate-900 border-slate-800 text-slate-400"
                          }`}
                          title={`Align ${align.label}`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Vertical Alignment */}
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400">
                    {language === "es" ? "Alineación Vertical:" : "Vertical Align:"}
                  </label>
                  <div className="grid grid-cols-3 gap-1 text-[10px]">
                    {[
                      { id: "top", label: "Top" },
                      { id: "center", label: "Mid" },
                      { id: "bottom", label: "Bot" },
                    ].map((v) => (
                      <button
                        key={v.id}
                        onClick={() =>
                          updateHandleCustomization({
                            verticalAlign: v.id as TextCustomizationVAlign,
                          })
                        }
                        className={`py-1 rounded border text-center transition-all ${
                          customization.verticalAlign === v.id
                            ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                            : "bg-slate-900 border-slate-800 text-slate-400"
                        }`}
                      >
                        {v.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Placement Zone Quick Selectors */}
              <div className="space-y-1 pt-1">
                <label className="text-[10px] text-slate-400">
                  {language === "es" ? "Zona del Mango:" : "Handle Placement Zone:"}
                </label>
                <div className="grid grid-cols-3 gap-1 text-[10px]">
                  {[
                    { id: "upper_grip", label: language === "es" ? "Cuello / Grip" : "Upper Grip" },
                    { id: "mid_handle", label: language === "es" ? "Centro Mango" : "Mid Handle" },
                    { id: "butt_end", label: language === "es" ? "Extremo Final" : "Butt End" },
                  ].map((z) => (
                    <button
                      key={z.id}
                      onClick={() =>
                        updateHandleCustomization({
                          zone: z.id as TextCustomizationZone,
                          offsetX: 0,
                        })
                      }
                      className={`py-1 rounded border text-center transition-all ${
                        customization.zone === z.id
                          ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                          : "bg-slate-900 border-slate-800 text-slate-400"
                      }`}
                    >
                      {z.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* 🌟 DISTANCE BETWEEN LETTERS (TRACKING / KERNING) */}
            <div className="p-3 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-amber-300">
                  {language === "es" ? "Distancia entre Letras (Tracking):" : "Distance Between Letters (Tracking):"}
                </span>
                <span className="font-mono text-amber-400 font-bold">
                  {customization.letterSpacingMm.toFixed(1)} mm
                </span>
              </div>
              <input
                type="range"
                min="-0.5"
                max="10.0"
                step="0.2"
                value={customization.letterSpacingMm}
                onChange={(e) =>
                  updateHandleCustomization({
                    letterSpacingMm: parseFloat(e.target.value),
                  })
                }
                className="w-full h-1.5 bg-slate-800 rounded appearance-none accent-amber-500"
              />
              <div className="flex justify-between text-[9px] text-slate-500">
                <span>Tight (-0.5 mm)</span>
                <span>Standard (1.2 mm)</span>
                <span>Expansive (+10 mm)</span>
              </div>
            </div>

            {/* Font Size & Rotation Sliders */}
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>{language === "es" ? "Tamaño:" : "Font Size:"}</span>
                  <span className="text-amber-400">{customization.fontSizeMm} mm</span>
                </div>
                <input
                  type="range"
                  min="3"
                  max="16"
                  step="0.5"
                  value={customization.fontSizeMm}
                  onChange={(e) =>
                    updateHandleCustomization({
                      fontSizeMm: parseFloat(e.target.value),
                    })
                  }
                  className="w-full h-1 bg-slate-800 rounded appearance-none accent-amber-500"
                />
              </div>

              <div className="space-y-1">
                <div className="flex justify-between text-[10px] text-slate-400">
                  <span>{language === "es" ? "Ángulo / Rotación:" : "Rotation:"}</span>
                  <span className="text-amber-400">{customization.rotationDeg}°</span>
                </div>
                <input
                  type="range"
                  min="-90"
                  max="90"
                  step="5"
                  value={customization.rotationDeg}
                  onChange={(e) =>
                    updateHandleCustomization({
                      rotationDeg: parseFloat(e.target.value),
                    })
                  }
                  className="w-full h-1 bg-slate-800 rounded appearance-none accent-amber-500"
                />
              </div>
            </div>

            {/* 🌟 TYPOGRAPHY LIBRARY BROWSER */}
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <div className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                  <Type className="w-3.5 h-3.5" />
                  <span>{language === "es" ? "Biblioteca Tipográfica:" : "Typography Library:"}</span>
                </div>
                <span className="text-[10px] text-slate-400">
                  {filteredFonts.length} {language === "es" ? "fuentes" : "fonts"}
                </span>
              </div>

              {/* Search Bar */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  placeholder={language === "es" ? "Buscar fuente o estilo..." : "Search fonts or styles..."}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-800 rounded-lg pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-amber-500/40"
                />
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1 overflow-x-auto pb-1 text-[10px]">
                {[
                  { id: "all", label: "All" },
                  { id: "serif", label: "Serif" },
                  { id: "sans", label: "Sans" },
                  { id: "mono", label: "Mono" },
                  { id: "script", label: "Script" },
                  { id: "vintage", label: "Vintage" },
                  { id: "stencil", label: "Stencil" },
                ].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setSelectedCategory(c.id as TypographyCategory)}
                    className={`px-2 py-0.5 rounded-full border whitespace-nowrap transition-all ${
                      selectedCategory === c.id
                        ? "bg-amber-500/20 border-amber-500 text-amber-300 font-bold"
                        : "bg-slate-900 border-slate-800 text-slate-400 hover:text-slate-200"
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              {/* Font Cards List */}
              <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1 custom-scrollbar">
                {filteredFonts.map((font) => {
                  const isSelected = font.id === customization.fontId;
                  return (
                    <div
                      key={font.id}
                      onClick={() => handleSelectFont(font.id)}
                      className={`p-2.5 rounded-xl border cursor-pointer transition-all ${
                        isSelected
                          ? "bg-amber-500/20 border-amber-500 shadow-md shadow-amber-500/10"
                          : "bg-slate-900/60 border-slate-800/80 hover:border-slate-700"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-200">
                          {font.name}
                        </span>
                        <span className="text-[9px] px-1.5 py-0.5 bg-black/40 rounded text-amber-400/80 font-mono">
                          {font.category}
                        </span>
                      </div>

                      {/* Live Typography Preview Line */}
                      <div
                        className="py-1 text-sm text-amber-200 truncate"
                        style={{ fontFamily: font.family }}
                      >
                        {font.samplePhrase}
                      </div>

                      <div className="text-[10px] text-slate-400 truncate">
                        {font.description}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right Column: High-Magnification Realistic Preview Stage */}
          <div className="flex-1 flex flex-col bg-[#05070e] relative overflow-hidden">
            {/* Toolbar */}
            <div className="h-10 border-b border-white/10 px-4 flex items-center justify-between text-xs text-slate-400 bg-slate-950/60 z-10">
              <div className="flex items-center gap-2">
                <span className="text-amber-400 font-bold">
                  {language === "es" ? "VISTA PREVIA DE ALTA DEFINICIÓN" : "HIGH-RES HANDLE PREVIEW"}
                </span>
                <span className="text-[11px] text-slate-500">
                  {customization.technique === "laser_marked"
                    ? "Laser Thermal Toasting"
                    : `CNC V-Bit Carve (${customization.carveDepthMm}mm)`}
                </span>
              </div>

              {/* Light Angle Slider for 3D Carve specular reflection */}
              {customization.technique === "carved" && (
                <div className="flex items-center gap-2 text-[11px]">
                  <Sun className="w-3.5 h-3.5 text-amber-400" />
                  <span>{language === "es" ? "Luz 3D:" : "Light Angle:"}</span>
                  <input
                    type="range"
                    min="0"
                    max="360"
                    value={lightAngle}
                    onChange={(e) => setLightAngle(parseInt(e.target.value, 10))}
                    className="w-16 h-1 bg-slate-800 rounded appearance-none accent-amber-500"
                  />
                </div>
              )}
            </div>

            {/* High Magnification SVG Canvas */}
            <div className="flex-1 flex items-center justify-center p-6 relative">
              <svg
                viewBox={`-20 -40 ${handleLength + 40} 80`}
                className="w-full h-full max-h-[440px]"
                preserveAspectRatio="xMidYMid meet"
              >
                <defs>
                  {/* Organic Wood Grain Texture */}
                  <linearGradient id="handleWoodGrain" x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor="#451a03" />
                    <stop offset="25%" stopColor="#78350f" />
                    <stop offset="50%" stopColor="#92400e" />
                    <stop offset="75%" stopColor="#78350f" />
                    <stop offset="100%" stopColor="#451a03" />
                  </linearGradient>

                  {/* Laser Scorch Heat Halo Filter */}
                  <filter id="laserScorchGlow" x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur in="SourceGraphic" stdDeviation="0.8" result="blur" />
                    <feColorMatrix
                      type="matrix"
                      values="0 0 0 0 0.5  0 0 0 0 0.2  0 0 0 0 0.05  0 0 0 0.8 0"
                    />
                    <feMerge>
                      <feMergeNode />
                      <feMergeNode in="SourceGraphic" />
                    </feMerge>
                  </filter>
                </defs>

                {/* Spoon Handle Vector Contour */}
                <g id="preview-handle-body">
                  {/* Shadow */}
                  <rect
                    x="0"
                    y={-handleWidth / 2 + 1}
                    width={handleLength}
                    height={handleWidth}
                    rx={handleWidth / 4}
                    fill="rgba(0,0,0,0.5)"
                  />
                  {/* Handle Body */}
                  <rect
                    x="0"
                    y={-handleWidth / 2}
                    width={handleLength}
                    height={handleWidth}
                    rx={handleWidth / 4}
                    fill="url(#handleWoodGrain)"
                    stroke="#b45309"
                    strokeWidth="0.8"
                  />

                  {/* Wood Grain Lines */}
                  {Array.from({ length: 6 }).map((_, i) => (
                    <path
                      key={i}
                      d={`M 0 ${-handleWidth / 2 + (i + 1) * (handleWidth / 7)} Q ${
                        handleLength * 0.5
                      } ${-handleWidth / 2 + (i + 1) * (handleWidth / 7) + (i % 2 === 0 ? 1 : -1)} ${handleLength} ${
                        -handleWidth / 2 + (i + 1) * (handleWidth / 7)
                      }`}
                      fill="none"
                      stroke="rgba(0,0,0,0.12)"
                      strokeWidth="0.4"
                    />
                  ))}
                </g>

                {/* Handle Center Datum */}
                <line
                  x1="-10"
                  y1="0"
                  x2={handleLength + 10}
                  y2="0"
                  stroke="rgba(59, 130, 246, 0.4)"
                  strokeWidth="0.4"
                  strokeDasharray="3,2"
                />

                {/* Handle Inscribed Text Group */}
                {customization.enabled && displayText && (
                  <g
                    transform={`translate(${
                      customization.zone === "upper_grip"
                        ? handleLength * 0.25 + customization.offsetX
                        : customization.zone === "butt_end"
                        ? handleLength * 0.75 + customization.offsetX
                        : handleLength * 0.5 + customization.offsetX
                    }, ${customization.offsetY}) rotate(${customization.rotationDeg})`}
                  >
                    {customization.technique === "laser_marked" ? (
                      /* --- LASER MARKED FINISH --- */
                      <g id="laser-text-layer">
                        {/* Heat Charring Scorch Halo */}
                        <text
                          x="0"
                          y="0"
                          textAnchor={
                            customization.alignment === "left"
                              ? "start"
                              : customization.alignment === "right"
                              ? "end"
                              : "middle"
                          }
                          dominantBaseline={
                            customization.verticalAlign === "top"
                              ? "hanging"
                              : customization.verticalAlign === "bottom"
                              ? "baseline"
                              : "central"
                          }
                          fontFamily={customization.fontFamily}
                          fontSize={`${customization.fontSizeMm}px`}
                          fontWeight={customization.isBold ? "bold" : "normal"}
                          fontStyle={customization.isItalic ? "italic" : "normal"}
                          fill="#451a03"
                          stroke="#78350f"
                          strokeWidth="0.6"
                          opacity="0.8"
                          filter="url(#laserScorchGlow)"
                          style={{
                            letterSpacing: `${customization.letterSpacingMm}px`,
                          }}
                        >
                          {displayText}
                        </text>

                        {/* Crisp Deeply Charred Core */}
                        <text
                          x="0"
                          y="0"
                          textAnchor={
                            customization.alignment === "left"
                              ? "start"
                              : customization.alignment === "right"
                              ? "end"
                              : "middle"
                          }
                          dominantBaseline={
                            customization.verticalAlign === "top"
                              ? "hanging"
                              : customization.verticalAlign === "bottom"
                              ? "baseline"
                              : "central"
                          }
                          fontFamily={customization.fontFamily}
                          fontSize={`${customization.fontSizeMm}px`}
                          fontWeight={customization.isBold ? "bold" : "normal"}
                          fontStyle={customization.isItalic ? "italic" : "normal"}
                          fill={
                            customization.charFinish === "amber_toast"
                              ? "#78350f"
                              : customization.charFinish === "deep_carbon"
                              ? "#09090b"
                              : "#1a0f08"
                          }
                          style={{
                            letterSpacing: `${customization.letterSpacingMm}px`,
                          }}
                        >
                          {displayText}
                        </text>
                      </g>
                    ) : (
                      /* --- CARVED 3D FINISH --- */
                      <g id="carved-text-layer">
                        {/* 3D Chisel Specular Highlight (Upper Bevel) */}
                        <text
                          x={-0.3 * Math.cos((lightAngle * Math.PI) / 180)}
                          y={-0.3 * Math.sin((lightAngle * Math.PI) / 180)}
                          textAnchor={
                            customization.alignment === "left"
                              ? "start"
                              : customization.alignment === "right"
                              ? "end"
                              : "middle"
                          }
                          dominantBaseline={
                            customization.verticalAlign === "top"
                              ? "hanging"
                              : customization.verticalAlign === "bottom"
                              ? "baseline"
                              : "central"
                          }
                          fontFamily={customization.fontFamily}
                          fontSize={`${customization.fontSizeMm}px`}
                          fontWeight={customization.isBold ? "bold" : "normal"}
                          fontStyle={customization.isItalic ? "italic" : "normal"}
                          fill="rgba(255, 255, 255, 0.45)"
                          style={{
                            letterSpacing: `${customization.letterSpacingMm}px`,
                          }}
                        >
                          {displayText}
                        </text>

                        {/* 3D Chisel Pocket Drop Shadow (Lower Bevel) */}
                        <text
                          x={0.4 * Math.cos((lightAngle * Math.PI) / 180)}
                          y={0.4 * Math.sin((lightAngle * Math.PI) / 180)}
                          textAnchor={
                            customization.alignment === "left"
                              ? "start"
                              : customization.alignment === "right"
                              ? "end"
                              : "middle"
                          }
                          dominantBaseline={
                            customization.verticalAlign === "top"
                              ? "hanging"
                              : customization.verticalAlign === "bottom"
                              ? "baseline"
                              : "central"
                          }
                          fontFamily={customization.fontFamily}
                          fontSize={`${customization.fontSizeMm}px`}
                          fontWeight={customization.isBold ? "bold" : "normal"}
                          fontStyle={customization.isItalic ? "italic" : "normal"}
                          fill="rgba(0, 0, 0, 0.85)"
                          style={{
                            letterSpacing: `${customization.letterSpacingMm}px`,
                          }}
                        >
                          {displayText}
                        </text>

                        {/* Core Carved Base Pocket */}
                        <text
                          x="0"
                          y="0"
                          textAnchor={
                            customization.alignment === "left"
                              ? "start"
                              : customization.alignment === "right"
                              ? "end"
                              : "middle"
                          }
                          dominantBaseline={
                            customization.verticalAlign === "top"
                              ? "hanging"
                              : customization.verticalAlign === "bottom"
                              ? "baseline"
                              : "central"
                          }
                          fontFamily={customization.fontFamily}
                          fontSize={`${customization.fontSizeMm}px`}
                          fontWeight={customization.isBold ? "bold" : "normal"}
                          fontStyle={customization.isItalic ? "italic" : "normal"}
                          fill="#261204"
                          style={{
                            letterSpacing: `${customization.letterSpacingMm}px`,
                          }}
                        >
                          {displayText}
                        </text>
                      </g>
                    )}
                  </g>
                )}

                {/* Dimension Callouts on Handle */}
                <g id="dimension-callouts" className="pointer-events-none">
                  {/* Handle Width Callout */}
                  <line
                    x1="-5"
                    y1={-handleWidth / 2}
                    x2="-5"
                    y2={handleWidth / 2}
                    stroke="#f59e0b"
                    strokeWidth="0.4"
                  />
                  <text
                    x="-8"
                    y="0"
                    textAnchor="middle"
                    fill="#f59e0b"
                    fontSize="3"
                    fontFamily="monospace"
                    transform="rotate(-90 -8 0)"
                  >
                    {handleWidth} mm
                  </text>
                </g>
              </svg>
            </div>

            {/* Bottom Status Bar */}
            <div className="h-10 border-t border-white/10 px-4 flex items-center justify-between text-xs bg-slate-950/60">
              <span className="text-slate-400 text-[11px]">
                Font: <strong className="text-amber-300">{activeFont.name}</strong> • Letter Spacing:{" "}
                <strong className="text-amber-300">{customization.letterSpacingMm.toFixed(1)} mm</strong>
              </span>

              <button
                onClick={() => setCustomizationModalOpen(false)}
                className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition-all shadow-md active:scale-95"
              >
                <Check className="w-3.5 h-3.5" />
                <span>{language === "es" ? "Aplicar a Cuchara" : "Apply to Spoon"}</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
