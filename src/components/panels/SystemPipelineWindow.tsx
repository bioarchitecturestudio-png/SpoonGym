import React from "react";
import { useDesignStore } from "../../state/useDesignStore";
import { useLanguage } from "../../state/useLanguage";
import { FABRICATION_CENTERS } from "../../facilities/facilityData";
import {
  Sparkles,
  Sliders,
  FileCode,
  Layers,
  Building2,
  Mail,
  Truck,
  CheckCircle2,
  ArrowRight,
  Boxes,
} from "lucide-react";

export const SystemPipelineWindow: React.FC = () => {
  const store = useDesignStore();
  const { design } = store;
  const { language } = useLanguage();

  return (
    <div className="flex flex-col h-full bg-[#0B0F19] text-[#F8FAFC] font-mono select-none overflow-y-auto custom-scrollbar p-3.5 space-y-4">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-900/40 via-purple-900/30 to-pink-900/30 border border-white/10 rounded-xl p-3.5 flex items-center justify-between shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-pink-500/20 text-pink-400 border border-pink-500/30">
            <Boxes className="w-5 h-5" />
          </div>
          <div>
            <div className="text-sm font-bold uppercase tracking-wider text-pink-300">
              {language === "es"
                ? "Arquitectura del Sistema de Fabricación"
                : "Manufacturing System Architecture"}
            </div>
            <div className="text-xs text-slate-300 mt-0.5">
              {language === "es"
                ? "Flujo integral desde el modelo paramétrico hasta la entrega final en taller"
                : "End-to-end pipeline from parametric CAD state to factory delivery"}
            </div>
          </div>
        </div>

        <div className="px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-400 flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span>PIPELINE READY</span>
        </div>
      </div>

      {/* Interactive 6-Stage Pipeline Diagram */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {[
          {
            num: "01",
            title: language === "es" ? "STOCK Y PRENSAS L" : "STOCK & L-CLAMPS",
            meta: `${design.manufacturingMetadata.boundingBox.length}×${design.manufacturingMetadata.boundingBox.width}×${design.manufacturingMetadata.boundingBox.depth} mm`,
            desc:
              language === "es"
                ? "Bloques regulares o secciones de rama con corteza y prensas de triplay 12/18 mm."
                : "Rectangular blanks or cylindrical bark-branch sections with 12/18 mm plywood L-clamps.",
            cta: language === "es" ? "Configurar Prensas" : "Open Clamps",
            onClick: () => store.requestPipelineJump("stock"),
            accent: "text-amber-300 border-amber-500/30 bg-amber-500/10 hover:bg-amber-500/20",
          },
          {
            num: "02",
            title: language === "es" ? "VECTOR 2D (1:1)" : "VECTOR 2D (1:1)",
            meta: `${design.topGeometry.points.length} top · ${design.frontGeometry.points.length} front pts`,
            desc:
              language === "es"
                ? "Curvas Bézier superior y frontal sincronizadas directamente con la malla 3D."
                : "Top & Front Bézier curves synchronized directly with the 3D sculpt volume.",
            cta: language === "es" ? "Editar Vector 2D" : "Edit 2D Profile",
            onClick: () => store.setViewMode("top"),
            accent: "text-blue-300 border-blue-500/30 bg-blue-500/10 hover:bg-blue-500/20",
          },
          {
            num: "03",
            title: language === "es" ? "ESCULTURA 3D QUAD" : "3D QUAD SCULPT",
            meta: `Seed #${design.parameters.surfacePattern?.seed ?? 4072} · ${(design.parameters.surfacePattern?.mode || "hybrid").replace("_", " ")}`,
            desc:
              language === "es"
                ? "Subdivisión Catmull-Clark sin polos y texturas de líneas paralelas / iso-contorno."
                : "Pole-free Catmull-Clark quad subdivision with parallel & contour-iso line textures.",
            cta: language === "es" ? "Abrir Escultura 3D" : "Open 3D Sculpt",
            onClick: () => store.requestPipelineJump("sculpt"),
            accent: "text-cyan-300 border-cyan-500/30 bg-cyan-500/10 hover:bg-cyan-500/20",
          },
          {
            num: "04",
            title: language === "es" ? "SIMULACIÓN Y OPT." : "SIM & OPTIMIZE",
            meta: design.displaySettings.renderStyle.replace("wood_", "").toUpperCase(),
            desc:
              language === "es"
                ? "Esfuerzo Euler-Bernoulli, ángulo de veta Hankinson y optimización de material."
                : "Euler-Bernoulli stress FEA, Hankinson grain angle, and material optimization.",
            cta: language === "es" ? "Ver Simulación" : "Run Simulation",
            onClick: () => store.requestPipelineJump("sim"),
            accent: "text-purple-300 border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20",
          },
          {
            num: "05",
            title: language === "es" ? "MACH3 CAM" : "MACH3 CAM",
            meta: "Seq A/B · Screw Check",
            desc:
              language === "es"
                ? "Trayectorias, chequeo de colisión con tornillos en rojo y comentarios en .tap."
                : "Toolpaths, bright-red screw collision checks, and clearance warnings in .tap.",
            cta: language === "es" ? "Abrir Mach3 Lab" : "Open Mach3 Lab",
            onClick: () => store.requestPipelineJump("cam"),
            accent: "text-emerald-300 border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20",
          },
          {
            num: "06",
            title: language === "es" ? "PAQUETE EXPORTACIÓN" : "EXPORT PACK",
            meta: ".STL · 2 SVG · .TAP · PDF",
            desc:
              language === "es"
                ? "Descarga .stl, los 2 diagramas SVG/DXF, G-code Seq A/B, PDF y .zip completo."
                : "Export binary .stl, 2 SVG/DXF diagrams, Seq A/B G-code, PDF sheet & full .zip.",
            cta: language === "es" ? "Abrir Exportación" : "Open Export Pack",
            onClick: () => store.setExportModalOpen(true),
            accent: "text-pink-300 border-pink-500/30 bg-pink-500/10 hover:bg-pink-500/20",
          },
        ].map((stage) => (
          <div
            key={stage.num}
            className="p-3 bg-slate-900/70 border border-slate-800 rounded-xl flex flex-col justify-between gap-2"
          >
            <div className="space-y-1">
              <div className="text-[11px] font-bold uppercase tracking-wider flex items-center justify-between text-slate-200">
                <span>
                  <span className="text-cyan-400 mr-1.5">{stage.num}</span>
                  {stage.title}
                </span>
              </div>
              <div className="text-[10px] text-slate-400 font-mono">{stage.meta}</div>
              <p className="text-[11px] text-slate-300 font-sans leading-snug">{stage.desc}</p>
            </div>
            <button
              onClick={stage.onClick}
              className={`mt-1 px-2.5 py-1.5 rounded-lg border text-[10px] font-bold uppercase tracking-wider transition-colors flex items-center justify-between ${stage.accent}`}
            >
              <span>{stage.cta}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Facility Recommender & SAFKER Center */}
      <div className="p-4 bg-gradient-to-b from-slate-900 to-[#0F172A] border border-blue-500/20 rounded-xl space-y-3">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <div className="flex items-center gap-2">
            <Building2 className="w-4 h-4 text-blue-400" />
            <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-slate-200">
              {language === "es"
                ? "Centro de Fabricación Primario (Recomendador)"
                : "Primary Fabrication Center (Matcher)"}
            </span>
          </div>
          <span className="text-xs font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-0.5 rounded-full border border-emerald-500/20">
            CERTIFIED PARTNER
          </span>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <div className="text-base font-bold text-white">SAFKER Soluciones</div>
            <div className="text-xs sm:text-sm text-slate-300 mt-0.5">
              Coacalco, Estado de México • CNC 3/5-Axis & Vacuum Curing Kilns
            </div>
          </div>
          <button
            onClick={() => store.setQuoteModalOpen(true)}
            className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs sm:text-sm font-bold uppercase tracking-wider shadow-lg flex items-center gap-1.5 transition-all self-start sm:self-auto"
          >
            <Mail className="w-4 h-4" />
            <span>{language === "es" ? "Iniciar Cotización" : "Launch Quote"}</span>
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
          <div className="p-2.5 bg-slate-800/50 rounded-lg text-center">
            <div className="text-xs text-slate-400 uppercase font-semibold">Service Level</div>
            <div className="text-xs sm:text-sm font-bold text-amber-300 mt-0.5">
              {design.manufacturingMetadata.recommendedServiceLevel}
            </div>
          </div>
          <div className="p-2.5 bg-slate-800/50 rounded-lg text-center">
            <div className="text-xs text-slate-400 uppercase font-semibold">Lead Time</div>
            <div className="text-xs sm:text-sm font-bold text-emerald-300 mt-0.5">3-5 Days</div>
          </div>
          <div className="p-2.5 bg-slate-800/50 rounded-lg text-center">
            <div className="text-xs text-slate-400 uppercase font-semibold">Delivery Zone</div>
            <div className="text-xs sm:text-sm font-bold text-blue-300 mt-0.5">Mexico & Express Int.</div>
          </div>
          <div className="p-2.5 bg-slate-800/50 rounded-lg text-center">
            <div className="text-xs text-slate-400 uppercase font-semibold">Production Status</div>
            <div className="text-xs sm:text-sm font-bold text-purple-300 mt-0.5">Ready for Dispatch</div>
          </div>
        </div>
      </div>

      {/* Production & Delivery Pipeline Steps */}
      <div className="p-3 bg-slate-900/60 border border-slate-800 rounded-xl space-y-2">
        <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
          <Truck className="w-3.5 h-3.5 text-emerald-400" />
          <span>
            {language === "es"
              ? "Etapas de Fabricación y Entrega"
              : "Fabrication & Delivery Workflow"}
          </span>
        </div>

        <div className="space-y-1.5 text-xs">
          <div className="flex items-center gap-2 p-1.5 rounded-lg bg-slate-800/40 text-slate-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              1. <strong>Design Package Generation:</strong> SVG paths, CNC DXF vectors & JSON specs.
            </span>
          </div>
          <div className="flex items-center gap-2 p-1.5 rounded-lg bg-slate-800/40 text-slate-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              2. <strong>Facility Dispatch (Email):</strong> Sent to SAFKER Soluciones or selected regional lab.
            </span>
          </div>
          <div className="flex items-center gap-2 p-1.5 rounded-lg bg-slate-800/40 text-slate-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              3. <strong>Production & QC:</strong> Multi-axis CNC roughing, fine dishing, botanical oil curing.
            </span>
          </div>
          <div className="flex items-center gap-2 p-1.5 rounded-lg bg-slate-800/40 text-slate-300">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>
              4. <strong>Packaging & Delivery:</strong> Inspected, laser-marked, boxed, and freighted.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
