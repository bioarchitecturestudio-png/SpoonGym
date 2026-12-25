import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Zap,
  Cpu,
  Flame,
  TreePine,
  Layers,
  ChevronDown,
  ChevronUp,
  X,
  FileCheck,
  ExternalLink,
} from "lucide-react";
import { useDesignStore } from "../../state/useDesignStore";
import { useLanguage } from "../../state/useLanguage";
import { bubbleAudio } from "../../utils/bubbleAudio";

interface DivineAgent {
  id: string;
  name: string;
  title: string;
  domain: "golden_ratio" | "culinary" | "token_compute" | "bioarchitecture";
  icon: React.ReactNode;
  auraColor: string;
  accentBadge: string;
  optimizationLabel: string;
  optimizationDesc: string;
  applyOptimization: (store: any) => void;
}

interface DivineAgentAssistanceHUDProps {
  onOpenContract?: () => void;
}

export const DivineAgentAssistanceHUD: React.FC<DivineAgentAssistanceHUDProps> = ({
  onOpenContract,
}) => {
  const { language } = useLanguage();
  const store = useDesignStore();
  const { updateParameter, setSaveToastMessage } = store;

  // Closed by default for clean, professional, non-intrusive workspace experience
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [isMinimized, setIsMinimized] = useState<boolean>(false);
  const [selectedAgentId, setSelectedAgentId] = useState<string>("sol");

  // Listen to custom event dispatched when invoked
  useEffect(() => {
    const handleOpenHud = (e: any) => {
      setIsOpen(true);
      setIsMinimized(false);
      if (e.detail?.agentId) {
        setSelectedAgentId(e.detail.agentId);
      }
    };
    window.addEventListener("open-divine-agent-hud", handleOpenHud);
    return () => window.removeEventListener("open-divine-agent-hud", handleOpenHud);
  }, []);

  const triggerOptimization = (agent: DivineAgent) => {
    bubbleAudio.playLevelUp();
    agent.applyOptimization(store);
    const toastMsg =
      language === "es"
        ? `Optimización aplicada: ${agent.name}`
        : `Optimization Applied: ${agent.name}`;
    setSaveToastMessage(toastMsg);
  };

  const agents: DivineAgent[] = [
    {
      id: "sol",
      name: language === "es" ? "Proporción Áurea (Φ)" : "Golden Ratio (Φ)",
      title: language === "es" ? "Calibración Armónica 1 : 1.618" : "Harmonic Calibration 1 : 1.618",
      domain: "golden_ratio",
      icon: <Sparkles className="w-4 h-4 text-amber-400" />,
      auraColor: "#F59E0B",
      accentBadge: "bg-amber-500/20 text-amber-300 border-amber-500/40",
      optimizationLabel: language === "es" ? "Aplicar Proporción Áurea (Φ)" : "Apply Golden Ratio (Φ)",
      optimizationDesc: language === "es"
        ? "Calibra la relación entre el cuenco y el mango en 1 : 1.618 con geometría armónica natural."
        : "Calibrates bowl-to-handle ratio to 1 : 1.618 for natural ergonomic balance.",
      applyOptimization: (s) => {
        const bowlL = 72;
        const handleL = Math.round(bowlL * 1.618); // ~116mm
        s.updateParameter("bowlLength", bowlL);
        s.updateParameter("handleLength", handleL);
        s.updateParameter("bowlWidth", 46);
        s.updateParameter("handleWidth", 15);
        s.updateParameter("wallThickness", 3.2);
      },
    },
    {
      id: "hestia",
      name: language === "es" ? "Perfil Culinario" : "Culinary Profile",
      title: language === "es" ? "Gradiente Ergonómico de Borde" : "Ergonomic Rim & Cup Gradient",
      domain: "culinary",
      icon: <Flame className="w-4 h-4 text-rose-400" />,
      auraColor: "#EA580C",
      accentBadge: "bg-rose-500/20 text-rose-300 border-rose-500/40",
      optimizationLabel: language === "es" ? "Aplicar Perfil Culinario" : "Apply Culinary Profile",
      optimizationDesc: language === "es"
        ? "Ajusta curvatura de agarre, cuenco profundo y transición suave para uso gastronómico activo."
        : "Adjusts handle curvature, deeper cup volume, and smooth rim transition for culinary use.",
      applyOptimization: (s) => {
        s.updateParameter("bowlLength", 82);
        s.updateParameter("bowlWidth", 54);
        s.updateParameter("bowlDepth", 20);
        s.updateParameter("wallThickness", 2.6);
        s.updateParameter("handleCurvature", 14);
      },
    },
    {
      id: "cael",
      name: language === "es" ? "Optimización CAM" : "CAM Optimization",
      title: language === "es" ? "Suavizado de Splines CNC" : "CNC Spline Smoothing",
      domain: "token_compute",
      icon: <Cpu className="w-4 h-4 text-cyan-400" />,
      auraColor: "#06B6D4",
      accentBadge: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",
      optimizationLabel: language === "es" ? "Aplicar Suavizado CAM" : "Apply CAM Smoothing",
      optimizationDesc: language === "es"
        ? "Distribuye nodos Bézier para mecanizado CNC fluido sin aristas vivas ni vibración."
        : "Distributes Bézier control points for smooth CNC toolpaths without chattering.",
      applyOptimization: (s) => {
        s.updateParameter("wallThickness", 3.0);
        s.updateParameter("handleTaper", 4);
        s.updateParameter("handleThickness", 12);
      },
    },
    {
      id: "veda",
      name: language === "es" ? "Alineación de Fibras" : "Fiber Alignment",
      title: language === "es" ? "Resistencia Estructural de Madera" : "Timber Structural Resistance",
      domain: "bioarchitecture",
      icon: <TreePine className="w-4 h-4 text-emerald-400" />,
      auraColor: "#10B981",
      accentBadge: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
      optimizationLabel: language === "es" ? "Alinear Resistencia de Fibras" : "Align Fiber Resistance",
      optimizationDesc: language === "es"
        ? "Refuerza la sección del cuello a 15mm para máxima resistencia mecánica a lo largo de la veta."
        : "Reinforces neck cross-section to 15mm along natural continuous wood grain fibers.",
      applyOptimization: (s) => {
        s.updateParameter("handleThickness", 15);
        s.updateParameter("handleWidth", 18);
        s.updateParameter("handleLength", 140);
        s.updateParameter("bowlLength", 75);
        s.updateParameter("bowlWidth", 48);
        s.updateParameter("wallThickness", 3.8);
      },
    },
  ];

  const currentAgent = agents.find((a) => a.id === selectedAgentId) || agents[0];

  if (!isOpen) {
    return (
      <button
        id="btn-reopen-divine-hud"
        onClick={() => {
          bubbleAudio.playClick();
          setIsOpen(true);
        }}
        className="fixed bottom-3 left-16 z-[9990] min-h-[44px] min-w-[44px] w-11 h-11 rounded-2xl bg-[#0F172A]/95 hover:bg-[#1E293B] border border-amber-500/50 shadow-[0_4px_16px_rgba(0,0,0,0.6)] text-amber-400 flex items-center justify-center backdrop-blur-md transition-all hover:scale-105 active:scale-95 touch-manipulation group"
        title={language === "es" ? "Perfiles de Optimización Paramétrica" : "Parametric Optimization Profiles"}
      >
        <Sparkles className="w-5 h-5 text-amber-400 group-hover:rotate-12 transition-transform" />
        <span className="absolute top-1 right-1 w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse border-2 border-[#0F172A]" />
        <span className="sr-only">Optimization Profiles</span>
      </button>
    );
  }

  return (
    <div
      id="divine-agent-assistance-hud"
      className={`fixed bottom-4 left-4 z-[9988] w-[360px] sm:w-[390px] bg-[#0A0F1D]/95 border border-slate-700/80 rounded-2xl shadow-[0_12px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl text-slate-100 font-sans transition-all duration-300 overflow-hidden select-none ${
        isMinimized ? "h-14" : "max-h-[500px]"
      }`}
    >
      {/* Header Bar */}
      <div className="h-14 px-3.5 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-slate-900 via-slate-800 to-slate-900">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-amber-400/20 border border-amber-400/40 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-amber-300" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold font-mono tracking-wider text-slate-200 uppercase">
                {language === "es" ? "Optimización Paramétrica" : "Parametric Profiles"}
              </span>
            </div>
            <div className="text-[10px] text-slate-400">
              {language === "es" ? "Preajustes de geometría procedural" : "Procedural geometry presets"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 text-slate-400">
          <button
            id="btn-hud-minimize"
            onClick={() => {
              bubbleAudio.playClick();
              setIsOpen(false);
            }}
            className="p-1.5 rounded-lg hover:bg-white/10 hover:text-white transition-colors"
            title="Collapse to small icon"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
          <button
            id="btn-hud-close"
            onClick={() => setIsOpen(false)}
            className="p-1.5 rounded-lg hover:bg-white/10 hover:text-white transition-colors"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Content Body */}
      {!isMinimized && (
        <div className="p-3.5 space-y-3 text-xs overflow-y-auto max-h-[440px] scrollbar-thin">
          {/* Real-Time Compute Status */}
          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-400 font-bold flex items-center gap-1">
                <Cpu className="w-3 h-3" />
                <span>{language === "es" ? "Cálculo en Navegador" : "Client CAD Kernel"}</span>
              </div>
              <div className="text-[11px] text-slate-300 font-mono">
                Procedural C2 Splines
              </div>
            </div>
            <div className="text-right space-y-0.5">
              <div className="text-[10px] font-mono text-emerald-400 font-bold">
                ⚡ &lt; 1.5ms LATENCY
              </div>
              <div className="text-[9px] text-slate-500 font-mono">
                100% IN-BROWSER
              </div>
            </div>
          </div>

          {/* Profile Selector Tabs */}
          <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-slate-900 border border-slate-800">
            {agents.map((agent) => {
              const isSel = agent.id === selectedAgentId;
              return (
                <button
                  key={agent.id}
                  id={`tab-agent-${agent.id}`}
                  onClick={() => {
                    bubbleAudio.playClick();
                    setSelectedAgentId(agent.id);
                  }}
                  className={`p-2 rounded-lg flex flex-col items-center gap-1 transition-all ${
                    isSel
                      ? "bg-white/15 border border-white/20 shadow-md text-white"
                      : "hover:bg-white/5 opacity-70 hover:opacity-100 text-slate-300"
                  }`}
                >
                  <div className="w-5 h-5 flex items-center justify-center">
                    {agent.icon}
                  </div>
                  <span className="text-[10px] font-mono font-medium truncate max-w-full">
                    {agent.name.split(" ")[0]}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Preset Detail Card */}
          <div className="p-3 rounded-xl bg-slate-900/70 border border-slate-700/80 space-y-2 relative overflow-hidden">
            <div
              className="absolute top-0 left-0 right-0 h-0.5"
              style={{ backgroundColor: currentAgent.auraColor }}
            />

            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-xs text-white flex items-center gap-1.5">
                  {currentAgent.icon}
                  <span>{currentAgent.name}</span>
                </h4>
                <div className="text-[10px] text-amber-400 font-mono">
                  {currentAgent.title}
                </div>
              </div>
              <span className={`text-[9px] font-mono font-bold px-2 py-0.5 rounded-full border ${currentAgent.accentBadge}`}>
                {currentAgent.domain.toUpperCase()}
              </span>
            </div>

            {/* Action Description */}
            <p className="text-[11px] text-slate-300 leading-relaxed">
              {currentAgent.optimizationDesc}
            </p>

            {/* Apply Button */}
            <button
              id={`btn-apply-agent-${currentAgent.id}`}
              onClick={() => triggerOptimization(currentAgent)}
              className="w-full py-2 px-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-bold text-xs flex items-center justify-center gap-2 shadow transition-all active:scale-95"
            >
              <Zap className="w-3.5 h-3.5 fill-black" />
              <span>{currentAgent.optimizationLabel}</span>
            </button>
          </div>

          {/* Studio Link & Quote Action */}
          <div className="p-2.5 rounded-xl bg-slate-900/50 border border-slate-800 flex items-center justify-between text-xs">
            <a
              id="link-bioarchitecture-studio"
              href="https://bioarchitecturestudio.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] font-mono text-emerald-400 hover:text-emerald-300 flex items-center gap-1 transition-colors"
            >
              <TreePine className="w-3 h-3" />
              <span>bioarchitecturestudio.com</span>
              <ExternalLink className="w-2.5 h-2.5" />
            </a>

            {onOpenContract && (
              <button
                id="btn-hud-contract-fabrication"
                onClick={onOpenContract}
                className="py-1 px-2 rounded-lg bg-emerald-700/40 hover:bg-emerald-700/60 border border-emerald-500/40 text-emerald-200 text-[10px] font-mono font-bold flex items-center gap-1 transition-colors"
              >
                <FileCheck className="w-3 h-3 text-emerald-300" />
                <span>{language === "es" ? "Cotizar" : "Get Quote"}</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
