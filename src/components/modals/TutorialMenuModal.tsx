import React, { useState } from "react";
import { useDesignStore } from "../../state/useDesignStore";
import { useLanguage } from "../../state/useLanguage";
import {
  X,
  BookOpen,
  Layers,
  Sliders,
  Maximize2,
  Minimize2,
  Circle,
  Type,
  Download,
  Flame,
  Eraser,
  Sparkles,
  Search,
  CheckCircle2,
  ArrowRight,
  HelpCircle,
  Cpu,
  Compass,
  CornerDownRight,
  ShieldCheck,
  MousePointer,
  Move,
  RotateCw,
  Eye,
  FileCode2,
  Activity,
  Zap,
  AlertTriangle,
} from "lucide-react";

interface TutorialMenuModalProps {
  isOpen?: boolean;
  onClose?: () => void;
}

export const TutorialMenuModal: React.FC<TutorialMenuModalProps> = ({
  isOpen: propIsOpen,
  onClose: propOnClose,
}) => {
  const {
    isTutorialModalOpen,
    setTutorialModalOpen,
    setPresetModalOpen,
    setHolesModalOpen,
    setCustomizationModalOpen,
    setExportModalOpen,
    setQuoteModalOpen,
    eraseAllHoles,
    design,
  } = useDesignStore();
  const { language } = useLanguage();

  const isOpen = propIsOpen !== undefined ? propIsOpen : isTutorialModalOpen;
  const onClose = propOnClose || (() => setTutorialModalOpen(false));

  const [activeTab, setActiveTab] = useState<
    "quickstart" | "presets_and_erase" | "pressure_analysis" | "spline_cad" | "holes_studio" | "typography" | "woods_finishes" | "export_cnc" | "shortcuts"
  >("quickstart");
  const [searchQuery, setSearchQuery] = useState("");
  const [erasedToast, setErasedToast] = useState(false);

  if (!isOpen) return null;

  const currentHolesCount =
    (design.parameters.hasHangingHole ? 1 : 0) +
    (design.parameters.hasSlots ? 1 : 0) +
    (design.parameters.customPerforations || []).length;

  const handleQuickErase = () => {
    eraseAllHoles();
    setErasedToast(true);
    setTimeout(() => setErasedToast(false), 3000);
  };

  const tabs = [
    {
      id: "quickstart",
      icon: Compass,
      label: language === "es" ? "Inicio Rápido" : "Quick Start",
      badge: "6 Steps",
    },
    {
      id: "presets_and_erase",
      icon: Layers,
      label: language === "es" ? "Plantillas y Borrar Orificios" : "Presets & Erase Holes",
      badge: "Tool",
    },
    {
      id: "pressure_analysis",
      icon: Activity,
      label: language === "es" ? "Análisis de Presión y Durabilidad" : "Pressure & Durability FEA",
      badge: "NEW",
    },
    {
      id: "spline_cad",
      icon: MousePointer,
      label: language === "es" ? "CAD y Curvas Bézier" : "2D Spline & CAD",
    },
    {
      id: "holes_studio",
      icon: Eraser,
      label: language === "es" ? "Taller de Orificios (Fillets)" : "Holes & Fillets",
    },
    {
      id: "typography",
      icon: Type,
      label: language === "es" ? "Grabado y Tipografía" : "Handle Inscription",
    },
    {
      id: "woods_finishes",
      icon: Flame,
      label: language === "es" ? "Maderas y Acabados" : "Woods & Finishes",
    },
    {
      id: "export_cnc",
      icon: FileCode2,
      label: language === "es" ? "Exportación DXF y Fabricación" : "CNC DXF & Production",
    },
    {
      id: "shortcuts",
      icon: HelpCircle,
      label: language === "es" ? "Atajos de Teclado" : "Hotkeys & Shortcuts",
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/85 backdrop-blur-md animate-fadeIn select-none">
      <div
        id="spoon-generator-tutorial-menu"
        className="bg-[#121214] border border-stone-750 w-full max-w-6xl h-[90vh] max-h-[850px] rounded-2xl shadow-2xl flex flex-col overflow-hidden text-stone-100"
      >
        {/* Header - TITLE EXPLICITLY "Spoon Generator" without Safker */}
        <div className="px-6 py-4 border-b border-stone-800 bg-[#161619] flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-500/50 flex items-center justify-center text-amber-400 shadow-inner">
              <BookOpen className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg sm:text-xl font-black font-sans tracking-wide text-white">
                  SpoonGym
                </h2>
                <span className="bg-amber-400/15 border border-amber-400/40 text-amber-300 font-mono text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider">
                  Generative spoon generator
                </span>
              </div>
              <p className="text-xs text-stone-400 font-mono">
                {language === "es"
                  ? "Manual completo de diseño generativo, curvas CAD, perforaciones, grabado láser y mecanizado CNC"
                  : "Complete parametric guide for utensil architecture, Bézier spline sculpting, holes studio & CNC milling"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Quick Erase Indicator & Action */}
            <div className="hidden lg:flex items-center gap-2 bg-stone-900 border border-stone-800 px-3 py-1.5 rounded-xl text-xs font-mono">
              <span className="text-stone-400">
                {language === "es" ? "Orificios actuales:" : "Current holes:"}
              </span>
              <span
                className={`font-bold px-2 py-0.5 rounded ${
                  currentHolesCount > 0
                    ? "bg-amber-500/20 text-amber-300 border border-amber-500/40"
                    : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                }`}
              >
                {currentHolesCount} {currentHolesCount === 1 ? "hole" : "holes"}
              </span>

              {currentHolesCount > 0 && (
                <button
                  onClick={handleQuickErase}
                  className="ml-1 px-2.5 py-1 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/50 text-rose-300 font-bold text-[11px] flex items-center gap-1 transition-all active:scale-95"
                  title="Erase all holes from current utensil"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>{language === "es" ? "Borrar orificios" : "Erase holes"}</span>
                </button>
              )}
            </div>

            <button
              onClick={onClose}
              className="p-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-stone-400 hover:text-white border border-stone-750 transition-colors"
              title="Close Tutorial"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Toast confirmation */}
        {erasedToast && (
          <div className="bg-emerald-600 text-white px-4 py-2 text-xs font-mono font-bold flex items-center justify-between border-b border-emerald-700 animate-fadeIn">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" />
              {language === "es"
                ? "¡Todos los orificios, ranuras y perforaciones de la plantilla han sido eliminados!"
                : "All preset holes, drainage slots, and perforations have been erased! Utensil is now solid wood."}
            </span>
            <button onClick={() => setErasedToast(false)} className="text-white/80 hover:text-white">
              ✕
            </button>
          </div>
        )}

        {/* Body: Sidebar Tabs + Content Area */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Navigation Sidebar */}
          <div className="w-full md:w-72 bg-[#101013] border-b md:border-b-0 md:border-r border-stone-800 p-3 overflow-y-auto shrink-0 flex md:flex-col gap-1.5 custom-scrollbar">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-stone-400 px-3 py-1 hidden md:block">
              {language === "es" ? "Temas del Manual" : "Tutorial Topics"}
            </div>

            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id as any)}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl font-mono text-xs font-medium flex items-center justify-between transition-all ${
                    isActive
                      ? "bg-amber-500/20 border border-amber-500/50 text-amber-300 font-bold shadow-sm"
                      : "text-stone-300 hover:bg-stone-850 hover:text-white border border-transparent"
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? "text-amber-400" : "text-stone-400"
                      }`}
                    />
                    <span className="truncate">{tab.label}</span>
                  </div>
                  {tab.badge && (
                    <span
                      className={`text-[9px] px-1.5 py-0.5 rounded font-bold uppercase ${
                        isActive
                          ? "bg-amber-400 text-stone-950"
                          : "bg-stone-800 text-stone-400"
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}

            {/* Direct Tool Box in Sidebar */}
            <div className="mt-auto hidden md:block pt-3 border-t border-stone-850 space-y-2">
              <div className="p-3 rounded-xl bg-stone-900/80 border border-stone-800 text-xs">
                <div className="flex items-center gap-1.5 text-amber-400 font-mono font-bold text-[11px] mb-1">
                  <Eraser className="w-3.5 h-3.5" />
                  <span>{language === "es" ? "Herramienta Rápida" : "Quick Utility"}</span>
                </div>
                <p className="text-[11px] text-stone-400 leading-snug mb-2 font-mono">
                  {language === "es"
                    ? "¿Quieres el utensilio sólido sin orificios?"
                    : "Need a continuous solid blank without holes?"}
                </p>
                <button
                  onClick={handleQuickErase}
                  className="w-full py-1.5 px-2.5 rounded-lg bg-stone-800 hover:bg-rose-600/30 text-rose-300 hover:text-rose-200 border border-stone-700 hover:border-rose-500/50 font-mono text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all"
                >
                  <Eraser className="w-3.5 h-3.5" />
                  <span>{language === "es" ? "Borrar Orificios Ahora" : "Erase Holes Now"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Content Pane */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-7 bg-[#141417] text-stone-200 custom-scrollbar">
            {/* TAB 1: QUICK START */}
            {activeTab === "quickstart" && (
              <div className="space-y-6 max-w-4xl animate-fadeIn">
                <div className="space-y-1">
                  <h3 className="text-xl font-bold font-sans text-white flex items-center gap-2">
                    <Compass className="w-5 h-5 text-amber-400" />
                    <span>
                      {language === "es"
                        ? "Flujo de Creación en 6 Pasos"
                        : "6-Step Generative Workflow Overview"}
                    </span>
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-400 font-mono">
                    {language === "es"
                      ? "Aprende cómo transformar una idea en un utensilio de cocina listo para corte CNC en minutos."
                      : "Learn how to transform an idea into a CNC-milled wooden culinary tool in minutes."}
                  </p>
                </div>

                {/* Step cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Step 1 */}
                  <div className="p-4 rounded-xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/30">
                        STEP 1
                      </span>
                      <Layers className="w-4 h-4 text-stone-500" />
                    </div>
                    <h4 className="font-bold text-white text-sm">
                      {language === "es" ? "1. Elige una Plantilla Arquetípica" : "1. Select Utensil Archetype Preset"}
                    </h4>
                    <p className="text-xs text-stone-400 leading-relaxed font-sans">
                      {language === "es"
                        ? "Comienza con más de 15 arquetipos probados: Cucharas de chef, palas de masa, removedores de cerveza, palas de arroz, cucharones y cucharas nórdicas."
                        : "Start with 15+ mathematically vetted templates: Chef's Spoons, Baker's Peels, Honey Dippers, Brewing Paddles, and Scandinavian ladles."}
                    </p>
                    <button
                      onClick={() => {
                        onClose();
                        setPresetModalOpen(true);
                      }}
                      className="text-xs font-mono font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 pt-1"
                    >
                      <span>{language === "es" ? "Abrir Biblioteca de Plantillas" : "Open Presets Library"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Step 2 - ERASE HOLES FOCUS */}
                  <div className="p-4 rounded-xl bg-gradient-to-br from-amber-950/20 to-stone-900 border border-amber-500/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded border border-amber-500/50">
                        STEP 2 • TOOL
                      </span>
                      <Eraser className="w-4 h-4 text-amber-400" />
                    </div>
                    <h4 className="font-bold text-white text-sm flex items-center gap-1.5">
                      <span>{language === "es" ? "2. Borrar Orificios de la Plantilla" : "2. Erase Holes from Preset"}</span>
                    </h4>
                    <p className="text-xs text-stone-300 leading-relaxed font-sans">
                      {language === "es"
                        ? "Muchas plantillas incluyen ranuras de escurrido o agujero para cordón. Usa la nueva herramienta 'Borrar Orificios' con 1 clic para tener madera sólida y continua."
                        : "Many presets ship with hanging holes or drainage slots. Use our dedicated Erase Holes tool to strip all perforations and create a pristine solid utensil."}
                    </p>
                    <button
                      onClick={handleQuickErase}
                      className="text-xs font-mono font-bold text-rose-300 hover:text-rose-200 flex items-center gap-1 pt-1"
                    >
                      <span>{language === "es" ? "Borrar orificios del modelo actual" : "Erase holes from current model"}</span>
                      <Eraser className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Step 3 */}
                  <div className="p-4 rounded-xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/30">
                        STEP 3
                      </span>
                      <Sliders className="w-4 h-4 text-stone-500" />
                    </div>
                    <h4 className="font-bold text-white text-sm">
                      {language === "es" ? "3. Ajusta Dimensiones Ergonómicas" : "3. Adjust Parametric Dimensions"}
                    </h4>
                    <p className="text-xs text-stone-400 leading-relaxed font-sans">
                      {language === "es"
                        ? "En el panel de Parámetros, ajusta longitud del mango, ancho y profundidad de cuenco, curvatura y grosor de pared en tiempo real."
                        : "Tune bowl width, length, depth, camber curve, handle taper, and wall thickness via precision numerical sliders."}
                    </p>
                  </div>

                  {/* Step 4 */}
                  <div className="p-4 rounded-xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/30">
                        STEP 4
                      </span>
                      <MousePointer className="w-4 h-4 text-stone-500" />
                    </div>
                    <h4 className="font-bold text-white text-sm">
                      {language === "es" ? "4. Esculpe Curvas Bézier en 2D" : "4. Sculpt 2D Bézier Splines"}
                    </h4>
                    <p className="text-xs text-stone-400 leading-relaxed font-sans">
                      {language === "es"
                        ? "Haz clic y arrastra nodos de control en la vista de planta (XY) o perfil (XZ). Modifica manivelas tangenciales con simetría bilateral activada."
                        : "Click and drag spline control points in Top View (XY) or Profile View (XZ). Adjust tangent handles for hydrodynamic curvature."}
                    </p>
                  </div>

                  {/* Step 5 */}
                  <div className="p-4 rounded-xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/30">
                        STEP 5
                      </span>
                      <Type className="w-4 h-4 text-stone-500" />
                    </div>
                    <h4 className="font-bold text-white text-sm">
                      {language === "es" ? "5. Graba Tipografía en el Mango" : "5. Add Personalized Inscription"}
                    </h4>
                    <p className="text-xs text-stone-400 leading-relaxed font-sans">
                      {language === "es"
                        ? "Agrega tu marca, monograma o año con 10 fuentes tipográficas de diseño. Elige entre Marcado Láser quemado o Tallado V-Carve CNC 3D con relieve."
                        : "Inscribe your maker's mark or dedication with 10 typography styles. Select between charred Laser Marking or 3D CNC V-Carving."}
                    </p>
                    <button
                      onClick={() => {
                        onClose();
                        setCustomizationModalOpen(true);
                      }}
                      className="text-xs font-mono font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 pt-1"
                    >
                      <span>{language === "es" ? "Abrir Taller Tipográfico" : "Open Inscription Studio"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Step 6 */}
                  <div className="p-4 rounded-xl bg-stone-900/90 border border-stone-800 hover:border-amber-500/40 transition-all space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono font-bold text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/30">
                        STEP 6
                      </span>
                      <Download className="w-4 h-4 text-stone-500" />
                    </div>
                    <h4 className="font-bold text-white text-sm">
                      {language === "es" ? "6. Exporta DXF / Cotiza Fabricación" : "6. Export DXF & Request Fabrication"}
                    </h4>
                    <p className="text-xs text-stone-400 leading-relaxed font-sans">
                      {language === "es"
                        ? "Genera vectores DXF escala 1:1 con capas separadas de corte y grabado, o envía tu orden al centro de maquinado para cotización y despacho."
                        : "Download 1:1 scale CNC vector files (DXF/SVG) or dispatch automated manufacturing packages to certified fabrication facilities."}
                    </p>
                    <button
                      onClick={() => {
                        onClose();
                        setExportModalOpen(true);
                      }}
                      className="text-xs font-mono font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1 pt-1"
                    >
                      <span>{language === "es" ? "Abrir Exportador CNC" : "Open CNC Exporter"}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: PRESETS & ERASE HOLES TOOL */}
            {activeTab === "presets_and_erase" && (
              <div className="space-y-6 max-w-4xl animate-fadeIn">
                <div className="space-y-1">
                  <h3 className="text-xl font-bold font-sans text-white flex items-center gap-2">
                    <Eraser className="w-5 h-5 text-amber-400" />
                    <span>
                      {language === "es"
                        ? "Herramienta: Borrar Orificios de las Plantillas"
                        : "Tool: Erase Holes from Utensil Presets"}
                    </span>
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-400 font-mono">
                    {language === "es"
                      ? "Aprende cómo funcionan los orificios en las plantillas y cómo eliminarlos con un solo clic."
                      : "Understand how holes are configured in archetypes and how to wipe them clean with one click."}
                  </p>
                </div>

                {/* Hero Feature Box */}
                <div className="p-5 rounded-2xl bg-gradient-to-br from-stone-900 to-amber-950/30 border border-amber-500/40 space-y-4">
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded border border-amber-400/30">
                        NEW TOOL HIGHLIGHT
                      </span>
                      <h4 className="text-lg font-bold text-white mt-1">
                        {language === "es"
                          ? "Limpieza Instantánea de Orificios (Solid Wood Purge)"
                          : "Instant Hole Removal for Solid Wood Blanks"}
                      </h4>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center text-amber-400">
                      <Eraser className="w-5 h-5" />
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed">
                    {language === "es"
                      ? "Varias plantillas de utensilios (como la Pala Cervecera, Colador o Cucharas Clásicas) vienen de fábrica con orificios de aireación, ranuras de escurrido en el cuenco o una perforación para colgar con lazo de cuero en el extremo del mango. Si buscas un utensilio completamente sólido, puedes usar la herramienta de borrado sin tener que desmarcar casilla por casilla."
                      : "Several built-in utensil presets (such as Brewery Paddles, Honey Dippers, and Chef Spoons) automatically generate drainage slots in the bowl, hanging lace holes at the butt, or aeration perforations. If your project requires an uninterrupted solid wooden blank, the Erase Holes tool strips every single aperture in a single operation."}
                  </p>

                  <div className="p-3 bg-stone-950/80 rounded-xl border border-stone-800 flex flex-col sm:flex-row items-center justify-between gap-3">
                    <div className="text-xs font-mono">
                      <span className="text-stone-400 block text-[10px] uppercase font-bold">
                        {language === "es" ? "ESTADO DEL UTENSILIO ACTUAL" : "CURRENT UTENSIL STATE"}
                      </span>
                      <span className="text-white font-bold">
                        {currentHolesCount > 0
                          ? `${currentHolesCount} hole(s) active on this model`
                          : "Solid wood (0 holes active)"}
                      </span>
                    </div>

                    <button
                      onClick={handleQuickErase}
                      disabled={currentHolesCount === 0}
                      className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 transition-all shadow-md ${
                        currentHolesCount > 0
                          ? "bg-rose-600 hover:bg-rose-500 text-white active:scale-95 cursor-pointer"
                          : "bg-stone-800 text-stone-500 cursor-not-allowed border border-stone-750"
                      }`}
                    >
                      <Eraser className="w-4 h-4" />
                      <span>
                        {language === "es"
                          ? "Ejecutar: Borrar Todos los Orificios"
                          : "Execute: Erase All Preset Holes"}
                      </span>
                    </button>
                  </div>
                </div>

                {/* Where to find this tool */}
                <div className="space-y-3">
                  <h4 className="font-bold text-white text-sm font-mono uppercase tracking-wider text-amber-400">
                    {language === "es"
                      ? "¿Dónde encontrar la herramienta de borrado?"
                      : "Where to Access the Erase Holes Tool"}
                  </h4>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="p-3.5 rounded-xl bg-stone-900 border border-stone-800 space-y-1">
                      <div className="text-amber-400 font-mono font-bold text-xs">
                        1. Panel de Parámetros
                      </div>
                      <p className="text-xs text-stone-400 leading-relaxed">
                        {language === "es"
                          ? "Bajo la sección 'Perforación y Colgador' y 'Orificios y Filetes CAD', presiona el botón 'Borrar Todos los Orificios'."
                          : "Under the 'Holes & Fillet Tool' section on the left sidebar, click the prominent red 'Erase Holes from Preset' button."}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-stone-900 border border-stone-800 space-y-1">
                      <div className="text-amber-400 font-mono font-bold text-xs">
                        2. Taller de Orificios (CAD)
                      </div>
                      <p className="text-xs text-stone-400 leading-relaxed">
                        {language === "es"
                          ? "Dentro de la ventana modal del generador de orificios, la barra superior incluye la acción 'Borrar Orificios de Plantilla'."
                          : "Inside the Holes & Fillet Generator modal, the top toolbar provides a direct 'Erase Preset Holes' action."}
                      </p>
                    </div>

                    <div className="p-3.5 rounded-xl bg-stone-900 border border-stone-800 space-y-1">
                      <div className="text-amber-400 font-mono font-bold text-xs">
                        3. Menú Superior de la Barra
                      </div>
                      <p className="text-xs text-stone-400 leading-relaxed">
                        {language === "es"
                          ? "En el botón rápido de 'Orificios' o dentro del menú de diseño para ejecución instantánea."
                          : "Available directly from the top workbench bar and tutorial quick-action buttons."}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: PRESSURE & DURABILITY FEA ANALYSIS */}
            {activeTab === "pressure_analysis" && (
              <div className="space-y-6 max-w-4xl animate-fadeIn">
                <div className="space-y-1">
                  <h3 className="text-xl font-bold font-sans text-white flex items-center gap-2">
                    <Activity className="w-5 h-5 text-amber-400" />
                    <span>
                      {language === "es"
                        ? "Análisis de Presión y Mapa de Calor de Durabilidad"
                        : "Pressure-Point Analysis & Durability Heatmap (FEA)"}
                    </span>
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-400 font-mono">
                    {language === "es"
                      ? "Simulación física de tensiones mecánicas según la teoría de viga en voladizo (Euler-Bernoulli) y resistencia elástica de la madera."
                      : "Mechanical stress simulation predicting bending moments, shear, and Von Mises equivalent stress along bowl and handle."}
                  </p>
                </div>

                {/* Main Feature Highlight */}
                <div className="p-5 rounded-2xl bg-gradient-to-r from-red-950/40 via-amber-950/30 to-stone-900 border border-amber-500/30 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <span className="text-[11px] font-mono font-bold text-amber-400 uppercase tracking-widest">
                        {language === "es" ? "Superposición en Tiempo Real" : "Real-Time Structural Overlay"}
                      </span>
                      <h4 className="text-base font-bold text-white">
                        {language === "es"
                          ? "¿Cómo funciona el Mapa de Calor de Presión?"
                          : "How the Durability Heatmap Identifies Weak Zones"}
                      </h4>
                    </div>
                    <button
                      onClick={() => {
                        onClose();
                        if (!design.displaySettings.showPressureAnalysis) {
                          useDesignStore.getState().togglePressureAnalysis();
                        }
                      }}
                      className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 font-mono font-bold text-xs flex items-center gap-2 transition-all shadow-lg shadow-amber-500/20 active:scale-95 shrink-0"
                    >
                      <Activity className="w-4 h-4" />
                      <span>{language === "es" ? "Activar Mapa de Calor Ahora" : "Activate Heatmap Overlay"}</span>
                    </button>
                  </div>

                  <p className="text-xs sm:text-sm text-stone-300 leading-relaxed font-sans">
                    {language === "es"
                      ? "Cuando se aplica una fuerza en la punta del cuenco (p. ej. al revolver masa espesa o levantar alimentos densos), el momento flector se acumula a lo largo del vástago, concentrándose en el cuello y la transición al mango. El simulador analiza 75 estaciones a lo largo del utensilio, teniendo en cuenta perforaciones y orificios que reducen el área de sección transversal."
                      : "When culinary leverage is applied at the bowl scoop, bending moments multiply along the utensil shank toward the chef's grip fulcrum. The engine evaluates 75 longitudinal stations calculating modulus of rupture (MOR), section moment of inertia, and perforation stress concentrations."}
                  </p>

                  {/* Stress Spectrum Legend */}
                  <div className="pt-2 border-t border-stone-850 space-y-2">
                    <span className="text-[11px] font-mono font-bold text-stone-300">
                      {language === "es" ? "Espectro de Color de Tensión:" : "Finite Element Stress Color Scale:"}
                    </span>
                    <div className="h-3 rounded-full bg-gradient-to-r from-cyan-400 via-emerald-400 via-amber-400 via-rose-500 to-red-600 shadow-inner" />
                    <div className="flex items-center justify-between text-[10px] font-mono text-stone-400">
                      <span className="text-cyan-400 font-bold">0-25% Safe (Cyan)</span>
                      <span className="text-emerald-400 font-bold">25-50% Nominal (Green)</span>
                      <span className="text-amber-400 font-bold">50-75% Caution (Yellow)</span>
                      <span className="text-rose-400 font-bold">75-90% High (Orange)</span>
                      <span className="text-red-500 font-bold">&gt;90% Critical Risk (Red)</span>
                    </div>
                  </div>
                </div>

                {/* Practical Recommendations Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-stone-900/90 border border-stone-800 space-y-2">
                    <div className="flex items-center gap-2 text-amber-400 font-mono font-bold text-xs">
                      <Zap className="w-4 h-4" />
                      <span>{language === "es" ? "1. Reforzar Grosor en el Cuello" : "1. Reinforce Neck Thickness"}</span>
                    </div>
                    <p className="text-xs text-stone-400 leading-relaxed font-sans">
                      {language === "es"
                        ? "El cuello (transición cuenco-mango) experimenta el mayor esfuerzo cortante y flexión combinada. Si el mapa muestra amarillo o rojo, aumenta el 'Grosor de Pared' a 3.5-5.0 mm o el 'Grosor del Mango' a 12-16 mm."
                        : "The throat transition experiences peak combined bending and shear. If color turns amber or red, increase Wall Thickness to 3.5-5.0 mm or Handle Thickness to 12-16 mm."}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-stone-900/90 border border-stone-800 space-y-2">
                    <div className="flex items-center gap-2 text-rose-400 font-mono font-bold text-xs">
                      <AlertTriangle className="w-4 h-4" />
                      <span>{language === "es" ? "2. Efecto de Orificios en Durabilidad" : "2. Perforation Stress Multiplier"}</span>
                    </div>
                    <p className="text-xs text-stone-400 leading-relaxed font-sans">
                      {language === "es"
                        ? "Las ranuras o perforaciones en áreas de alta tensión reducen el ancho efectivo resistente. Usa la herramienta 'Borrar Orificios' o aumenta el grosor local para contrarrestar la pérdida de resistencia."
                        : "Slots or hanging holes located inside bending zones reduce effective cross-sectional width. Use the 'Erase Preset Holes' tool or thicken material locally."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: SPLINE CAD */}
            {activeTab === "spline_cad" && (
              <div className="space-y-6 max-w-4xl animate-fadeIn">
                <div className="space-y-1">
                  <h3 className="text-xl font-bold font-sans text-white flex items-center gap-2">
                    <MousePointer className="w-5 h-5 text-amber-400" />
                    <span>
                      {language === "es"
                        ? "Modelado CAD 2D y Curvas Bézier"
                        : "2D Bézier Splines & Planar CAD Controls"}
                    </span>
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-400 font-mono">
                    {language === "es"
                      ? "Guía para manipular puntos de anclaje, manivelas tangenciales y simetría bilateral."
                      : "Master control points, tangent vector handles, and bilateral parametric symmetry."}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-stone-900 border border-stone-800 space-y-2">
                    <h4 className="font-bold text-white text-sm font-mono text-amber-400">
                      {language === "es" ? "Vistas de Trabajo (Plan View vs Profile)" : "Projection Workspaces"}
                    </h4>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {language === "es"
                        ? "• Vista Superior (Planta XY): Define la silueta del cuenco, el estrechamiento del cuello y el agarre del mango.\n• Vista de Perfil (Alzado XZ): Modifica la profundidad del cuenco, la curvatura del mango (camber) y la pendiente de entrada del cuello."
                        : "• Top View (XY Plan): Defines utensil perimeter, bowl contour, neck taper, and handle grip flare.\n• Profile View (XZ Elevation): Modifies spoon concavity, longitudinal camber, and thumb-rest transitions."}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-stone-900 border border-stone-800 space-y-2">
                    <h4 className="font-bold text-white text-sm font-mono text-amber-400">
                      {language === "es" ? "Manipulación de Nodos y Manivelas" : "Anchor Nodes & Tangent Handles"}
                    </h4>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {language === "es"
                        ? "Al hacer clic en un punto de control, aparecen sus manivelas Bézier (In y Out). Arrastrar las manivelas ajusta la aceleración y curvatura de la madera. Si la Simetría Bilateral está activada, el lado opuesto se reflejará matemáticamente de forma automática."
                        : "Click any node to reveal its In and Out tangent handles. Pulling handles alters curve tension without moving the anchor node. With Bilateral Symmetry active, any modification automatically mirrors across the centerline axis."}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-stone-900 border border-stone-800 space-y-2">
                    <h4 className="font-bold text-white text-sm font-mono text-amber-400">
                      {language === "es" ? "Micro-Ajuste con Nudge (0.5mm / 1mm)" : "Precision Nudge Arrows"}
                    </h4>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {language === "es"
                        ? "Para tolerancias finas de maquinado, selecciona un punto y usa los botones de micro-desplazamiento en el panel flotante de Coordenadas para mover 0.5 mm o 1.0 mm en X e Y."
                        : "For sub-millimeter precision, select a node and use the directional Nudge buttons in the Point Inspector to bump coordinates by 0.5mm or 1.0mm."}
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: HOLES & FILLETS STUDIO */}
            {activeTab === "holes_studio" && (
              <div className="space-y-6 max-w-4xl animate-fadeIn">
                <div className="space-y-1">
                  <h3 className="text-xl font-bold font-sans text-white flex items-center gap-2">
                    <Circle className="w-5 h-5 text-amber-400" />
                    <span>
                      {language === "es"
                        ? "Taller de Orificios y Filetes CAD Continuos"
                        : "Holes, Slots & Continuous CAD Fillets"}
                    </span>
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-400 font-mono">
                    {language === "es"
                      ? "Crea ranuras para palas de cerveza, coladores o patrones hexagonales sin esquinas vivas que atrapen comida."
                      : "Create brewing mash slots, aerator matrices, and colander perforations with food-safe rounded fillets."}
                  </p>
                </div>

                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-stone-900 border border-stone-800 space-y-2">
                    <h4 className="font-bold text-white text-sm font-mono text-amber-400">
                      {language === "es" ? "Fileteado CAD Continuo (Fillet Curves)" : "Smooth Corner Fillets"}
                    </h4>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {language === "es"
                        ? "En utensilios de cocina de madera, las esquinas puntiagudas acumulan masa y rompen la veta de la madera. El motor de fileteado calcula empalmes tangenciales con radio configurable (2mm a 10mm) para un flujo de líquido suave y fácil limpieza."
                        : "Sharp internal corners in wooden spoons trap food particles and cause stress fractures along grain lines. Our CAD fillet algorithm generates mathematically tangent circular arcs on every vertex, ensuring food safety and structural durability."}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-stone-900 border border-stone-850 space-y-2">
                    <h4 className="font-bold text-white text-sm font-mono text-amber-400">
                      {language === "es" ? "¿Cómo borrar orificios creados?" : "How to Erase or Clear Holes"}
                    </h4>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {language === "es"
                        ? "Puedes eliminar orificios individuales desde la lista de perforaciones o hacer clic en 'Borrar Todos los Orificios de Plantilla' para restaurar la pieza como un bloque de madera macizo."
                        : "You can delete individual holes via the trash icon in the Holes Studio, or wipe every preset perforation at once using the 'Erase Preset Holes' tool."}
                    </p>

                    <div className="pt-2 flex items-center gap-3">
                      <button
                        onClick={() => {
                          onClose();
                          setHolesModalOpen(true);
                        }}
                        className="px-3.5 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold flex items-center gap-1.5"
                      >
                        <CornerDownRight className="w-3.5 h-3.5" />
                        <span>{language === "es" ? "Abrir Generador de Orificios" : "Open Holes Studio"}</span>
                      </button>

                      <button
                        onClick={handleQuickErase}
                        className="px-3.5 py-2 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/50 text-rose-300 font-mono text-xs font-bold flex items-center gap-1.5"
                      >
                        <Eraser className="w-3.5 h-3.5" />
                        <span>{language === "es" ? "Borrar orificios activos" : "Erase active holes"}</span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 5: TYPOGRAPHY & INSCRIPTION */}
            {activeTab === "typography" && (
              <div className="space-y-6 max-w-4xl animate-fadeIn">
                <div className="space-y-1">
                  <h3 className="text-xl font-bold font-sans text-white flex items-center gap-2">
                    <Type className="w-5 h-5 text-amber-400" />
                    <span>
                      {language === "es"
                        ? "Personalización de Mango y Tipografía"
                        : "Handle Typography & Inscription Studio"}
                    </span>
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-400 font-mono">
                    {language === "es"
                      ? "Graba texto, números de serie y dedicatorias mediante láser o fresado CNC V-Carve."
                      : "Engrave maker marks, batch codes, or names using laser burning or 3D V-carve relief."}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-stone-900 border border-stone-800 space-y-2">
                    <div className="text-xs font-mono font-bold text-amber-400 uppercase">
                      1. Marcado Láser (Charred Finish)
                    </div>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {language === "es"
                        ? "Quema superficial por CO2 que crea un oscurecimiento negro contrastante sin comprometer el grosor estructural del mango."
                        : "Superficial thermal carbonization using high-precision laser marking, producing a high-contrast dark char."}
                    </p>
                  </div>

                  <div className="p-4 rounded-xl bg-stone-900 border border-stone-800 space-y-2">
                    <div className="text-xs font-mono font-bold text-amber-400 uppercase">
                      2. Tallado CNC V-Carve (3D Relief)
                    </div>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {language === "es"
                        ? "Tallado físico con fresa en V de 60° o 90° que excava relieve tridimensional en la madera con sombras naturales."
                        : "True 3D chiseled relief gouged with a 60°/90° V-bit, creating tactile tactile grooves with shadow depth."}
                    </p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-stone-900/60 border border-stone-800 space-y-2">
                  <h4 className="font-bold text-white text-sm font-mono text-amber-400">
                    {language === "es" ? "Zonas de Alineación del Mango" : "Handle Zones"}
                  </h4>
                  <p className="text-xs text-stone-300 leading-relaxed">
                    {language === "es"
                      ? "• Cuello / Garganta (Upper Neck): Cerca de la transición del cuenco.\n• Agarre Central (Mid Grip): La zona ergonómica principal.\n• Extremo Posterior (Butt End): Junto a la perforación de colgado."
                      : "• Upper Neck: Near bowl transition.\n• Mid Handle: Centered along main ergonomic grip.\n• Butt End: Near hanging hole."}
                  </p>

                  <button
                    onClick={() => {
                      onClose();
                      setCustomizationModalOpen(true);
                    }}
                    className="mt-2 px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold flex items-center gap-2"
                  >
                    <Type className="w-3.5 h-3.5" />
                    <span>{language === "es" ? "Abrir Estudio de Tipografía" : "Open Inscription Studio"}</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 6: WOODS & FINISHES */}
            {activeTab === "woods_finishes" && (
              <div className="space-y-6 max-w-4xl animate-fadeIn">
                <div className="space-y-1">
                  <h3 className="text-xl font-bold font-sans text-white flex items-center gap-2">
                    <Flame className="w-5 h-5 text-amber-400" />
                    <span>
                      {language === "es"
                        ? "Especies de Madera y Acabados Orgánicos"
                        : "Wood Species & Food-Safe Finishes"}
                    </span>
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-400 font-mono">
                    {language === "es"
                      ? "Selección de maderas duras no tóxicas con poro cerrado y aceites curados de grado culinario."
                      : "Curated closed-grain hardwoods and organic food-contact protective sealants."}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {[
                    {
                      name: "American Black Walnut",
                      char: language === "es" ? "Nogal Negro" : "Black Walnut",
                      desc: language === "es" ? "Veta oscura de lujo, resistente a la humedad y suave al tacto." : "Deep chocolate tones, superior dimensional stability.",
                    },
                    {
                      name: "Hard Rock Maple",
                      char: language === "es" ? "Arce Duro" : "Sugar Maple",
                      desc: language === "es" ? "El estándar de oro para tablas y cucharas culinarias. Poro ultra cerrado." : "The culinary gold standard. Tight pores, antibacterial.",
                    },
                    {
                      name: "Mediterranean Olive",
                      char: language === "es" ? "Olivo Silvestre" : "Olivewood",
                      desc: language === "es" ? "Veteado caótico espectacular y alta densidad con aceites naturales." : "Vibrant marbled grain, naturally antimicrobial and oily.",
                    },
                    {
                      name: "European Beech",
                      char: language === "es" ? "Haya Europea" : "Beechwood",
                      desc: language === "es" ? "Tono neutro rosado, gran resistencia al astillado y desgaste." : "Neutral pinkish-tan tone, splinter-resistant.",
                    },
                    {
                      name: "Wild Black Cherry",
                      char: language === "es" ? "Cerezo Silvestre" : "Wild Cherry",
                      desc: language === "es" ? "Tono cálido ámbar rojizo que oscurece con la luz del sol." : "Warm amber-red hues, oxidizes beautifully over time.",
                    },
                    {
                      name: "White Oak",
                      char: language === "es" ? "Roble Blanco" : "White Oak",
                      desc: language === "es" ? "Fibras con tilosis natural que sellan el paso del agua." : "Tyloses-packed cellular structure blocks moisture.",
                    },
                  ].map((w, idx) => (
                    <div key={idx} className="p-3.5 rounded-xl bg-stone-900 border border-stone-800 space-y-1">
                      <div className="font-bold text-white text-xs">{w.name}</div>
                      <div className="text-[10px] font-mono text-amber-400 font-bold">{w.char}</div>
                      <p className="text-[11px] text-stone-400 leading-snug">{w.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 7: EXPORT & CNC */}
            {activeTab === "export_cnc" && (
              <div className="space-y-6 max-w-4xl animate-fadeIn">
                <div className="space-y-1">
                  <h3 className="text-xl font-bold font-sans text-white flex items-center gap-2">
                    <FileCode2 className="w-5 h-5 text-amber-400" />
                    <span>
                      {language === "es"
                        ? "Exportación DXF/SVG y Fabricación Digital"
                        : "CNC DXF/SVG Export & Digital Fabrication"}
                    </span>
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-400 font-mono">
                    {language === "es"
                      ? "Vectores listos para fresadoras CNC de 3/5 ejes, cortadoras láser y centros certificados."
                      : "Production-ready vector geometry for 3/5-axis CNC mills, laser cutters, and fabrication quotes."}
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="p-4 rounded-xl bg-stone-900 border border-stone-800 space-y-2">
                    <h4 className="font-bold text-white text-sm font-mono text-amber-400">
                      Capas DXF Estructuradas (CAD/CAM Industry Standard)
                    </h4>
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {language === "es"
                        ? "El archivo .DXF exportado separa automáticamente las geometrías en capas estandarizadas:\n• CUT_GEOMETRY: Silueta exterior del utensilio y polilíneas de orificios fileteados.\n• ENGRAVE_TEXT: Trayectorias para grabado láser o ranurado CNC del mango.\n• STOCK_BOUNDS: Dimensiones del tocho de madera requerido."
                        : "Our DXF generator outputs multi-layer AC1009/R12 files compatible with Vectric, Fusion 360, Rhino, and LightBurn:\n• CUT_GEOMETRY: Utensil boundary & filleted perforations.\n• ENGRAVE_TEXT: Centerlines and vectors for laser or CNC v-bit carving.\n• STOCK_BOUNDS: Raw wood billet bounding envelope."}
                    </p>
                  </div>

                  <div className="pt-2 flex items-center gap-3">
                    <button
                      onClick={() => {
                        onClose();
                        setExportModalOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 font-mono text-xs font-bold flex items-center gap-2"
                    >
                      <Download className="w-4 h-4" />
                      <span>{language === "es" ? "Abrir Descarga de Archivos" : "Open Export Center"}</span>
                    </button>

                    <button
                      onClick={() => {
                        onClose();
                        setQuoteModalOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-300 font-mono text-xs font-bold flex items-center gap-2"
                    >
                      <Cpu className="w-4 h-4" />
                      <span>{language === "es" ? "Cotizar con Centro de Fabricación" : "Quote with Certified Facility"}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 8: SHORTCUTS */}
            {activeTab === "shortcuts" && (
              <div className="space-y-6 max-w-4xl animate-fadeIn">
                <div className="space-y-1">
                  <h3 className="text-xl font-bold font-sans text-white flex items-center gap-2">
                    <HelpCircle className="w-5 h-5 text-amber-400" />
                    <span>
                      {language === "es"
                        ? "Atajos de Teclado y Gestos Rápidos"
                        : "Keyboard Hotkeys & Navigation Guide"}
                    </span>
                  </h3>
                  <p className="text-xs sm:text-sm text-stone-400 font-mono">
                    {language === "es"
                      ? "Acelera tu flujo de trabajo con comandos de navegación directa."
                      : "Accelerate your modelling speed with rapid CAD hotkeys."}
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {[
                    { key: "Space + Drag", action: language === "es" ? "Desplazar vista (Pan)" : "Pan 2D Canvas" },
                    { key: "Mouse Wheel", action: language === "es" ? "Zoom acercar/alejar" : "Zoom In / Out" },
                    { key: "Ctrl + Z", action: language === "es" ? "Deshacer última acción" : "Undo Transformation" },
                    { key: "Ctrl + Y", action: language === "es" ? "Rehacer transformación" : "Redo Transformation" },
                    { key: "Ctrl + S", action: language === "es" ? "Guardar versión de diseño" : "Save Design Version" },
                    { key: "H", action: language === "es" ? "Borrar orificios de la plantilla" : "Erase Holes Tool" },
                    { key: "1 / 2 / 3", action: language === "es" ? "Vistas Planta / Perfil / 2.5D" : "Toggle Views (Top/Profile/2.5D)" },
                    { key: "G", action: language === "es" ? "Alternar cuadrícula (Grid)" : "Toggle Grid Overlay" },
                    { key: "D", action: language === "es" ? "Alternar cotas y dimensiones" : "Toggle Dimension Readouts" },
                    { key: "Esc", action: language === "es" ? "Cerrar ventanas y modales" : "Close Open Modals" },
                  ].map((hk, i) => (
                    <div
                      key={i}
                      className="p-3 rounded-xl bg-stone-900 border border-stone-800 flex items-center justify-between"
                    >
                      <span className="text-xs text-stone-300 font-mono">{hk.action}</span>
                      <kbd className="px-2.5 py-1 bg-stone-950 text-amber-400 border border-stone-750 rounded-lg text-xs font-mono font-bold shadow-inner">
                        {hk.key}
                      </kbd>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-stone-800 bg-[#161619] flex items-center justify-between text-xs font-mono text-stone-400 shrink-0">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_rgba(52,211,153,0.8)]" />
            <span>SPOONGYM — GENERATIVE SPOON GENERATOR ENGINE</span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab("presets_and_erase")}
              className="text-amber-400 hover:underline flex items-center gap-1 font-bold"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>{language === "es" ? "Ver herramienta borrar orificios" : "Erase Holes Tool Info"}</span>
            </button>
            <span>•</span>
            <button onClick={onClose} className="hover:text-white transition-colors">
              {language === "es" ? "Cerrar" : "Close"} [ESC]
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
