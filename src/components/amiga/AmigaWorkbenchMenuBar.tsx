import React, { useState, useEffect } from "react";
import { LayoutPreset, BubbleTheme } from "../../types/windowLayout";
import { bubbleAudio, ambientAudio } from "../../utils/bubbleAudio";
import { useLanguage } from "../../state/useLanguage";
import { useDesignStore } from "../../state/useDesignStore";
import { useAuth } from "../../auth/AuthContext";
import { GoldenRatioLogo } from "../common/GoldenRatioLogo";
import {
  RotateCcw,
  RotateCw,
  Save,
  Check,
  Menu,
  X,
  Compass,
  FileDown,
  GitBranch,
  Box,
  PenTool,
  FolderOpen,
  LayoutDashboard,
  QrCode,
  FileCode,
  ShieldAlert,
  User,
  Sparkles,
  Globe,
  Volume2,
  VolumeX,
  Layers,
  History,
  BookOpen,
  Activity,
  Cpu,
} from "lucide-react";

interface BubbleMenuBarProps {
  theme: BubbleTheme;
  gnomesEnabled: boolean;
  onSelectTheme: (theme: BubbleTheme) => void;
  onApplyLayout: (preset: LayoutPreset) => void;
  onToggleGnomes: () => void;
  onSpawnGnome: () => void;
  onToggleWindow: (id: string) => void;
  onOpenSanctuary: () => void;
  onOpenPipeline?: () => void;
  windowsVisible: Record<string, boolean>;
}

export const AmigaWorkbenchMenuBar: React.FC<BubbleMenuBarProps> = ({
  gnomesEnabled,
  onApplyLayout,
  onToggleGnomes,
  onToggleWindow,
  onOpenPipeline,
  windowsVisible,
}) => {
  const { language, toggleLanguage } = useLanguage();
  const { user, isAuthenticated, isAdmin } = useAuth();
  const {
    design,
    undo,
    redo,
    undoStack,
    redoStack,
    saveCurrentDesign,
    saveToastMessage,
    setViewMode,
    setPresetModalOpen,
    setLibraryModalOpen,
    setHistoryModalOpen,
    setAssistantModalOpen,
    setPdfModalOpen,
    setExportModalOpen,
    setHistoryTreeOpen,
    isHistoryTreeOpen,
    setDataDashboardOpen,
    setSciFiQrOpen,
    setDesignLogModalOpen,
    setAdminModalOpen,
    setAuthModalOpen,
    setPremiumModalOpen,
    setTutorialModalOpen,
    togglePressureAnalysis,
    requestPipelineJump,
  } = useDesignStore();

  const [menuOpen, setMenuOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(bubbleAudio.isSoundEnabled());

  useEffect(() => {
    return ambientAudio.subscribe((settings) => {
      setSoundOn(!settings.isMuted);
    });
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const toggleSound = () => {
    const next = !soundOn;
    setSoundOn(next);
    ambientAudio.setMuted(!next);
    if (next) ambientAudio.playGnomeHum();
  };

  const viewMode = design.displaySettings.viewMode;

  const navTabs = [
    {
      id: "tab-stock",
      label: language === "es" ? "01 Stock" : "01 Stock",
      title: language === "es" ? "Material, ramas con corteza y prensas en L (12/18 mm)" : "Stock, bark branches & 12/18 mm corner L-clamps",
      icon: Layers,
      active: false,
      onClick: () => requestPipelineJump("stock"),
    },
    {
      id: "tab-vector",
      label: language === "es" ? "02 Vector" : "02 Vector",
      title: language === "es" ? "Perfil 2D superior y frontal sincronizado 1:1 con 3D" : "2D Top & Front Bézier vectors synced 1:1 with 3D",
      icon: PenTool,
      active: viewMode === "top" || viewMode === "front",
      onClick: () => setViewMode(viewMode === "top" ? "front" : "top"),
    },
    {
      id: "tab-sculpt",
      label: language === "es" ? "03 Sculpt" : "03 Sculpt",
      title: language === "es" ? "Escultura 3D Quad Catmull-Clark y texturas de líneas" : "3D quad sculpt, planes & line texture patterning",
      icon: Box,
      active: viewMode === "2.5d",
      onClick: () => requestPipelineJump("sculpt"),
    },
    {
      id: "tab-sim",
      label: language === "es" ? "04 Sim" : "04 Sim",
      title: language === "es" ? "Simulación de esfuerzo, veta y optimización de material" : "Stress FEA, grain angle & material optimization",
      icon: Activity,
      active: false,
      onClick: () => requestPipelineJump("sim"),
    },
    {
      id: "tab-cam",
      label: language === "es" ? "05 CAM" : "05 CAM",
      title: language === "es" ? "Mach3 CAM, colisión con tornillos y G-code .tap" : "Mach3 CAM, screw collision checks & .tap G-code",
      icon: Cpu,
      active: false,
      onClick: () => requestPipelineJump("cam"),
    },
    {
      id: "tab-export",
      label: language === "es" ? "06 Export" : "06 Export",
      title: language === "es" ? "Paquete completo: .stl, 2 diagramas, G-code, PDF y .zip" : "Full export pack: .stl, 2 diagrams, G-code, PDF & .zip",
      icon: FileDown,
      active: false,
      onClick: () => setExportModalOpen(true),
    },
  ];

  return (
    <>
      <header
        id="bubble-workbench-top-bar"
        className="h-11 w-full bg-[#05080F] text-[#F1F5F9] font-mono text-xs border-b border-cyan-500/20 flex items-center justify-between gap-2 px-2.5 select-none z-[9995] relative overflow-hidden"
      >
        {/* Left: Compact Brand (MIT license moved discreetly to footer) */}
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          <GoldenRatioLogo variant="badge" />
        </div>

        {/* Center: Always-Visible Packed Workflow Tabs */}
        <nav
          aria-label="Primary workspace navigation"
          className="flex items-center justify-center gap-1 min-w-0 flex-1 overflow-hidden"
        >
          {navTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                id={tab.id}
                onClick={() => {
                  bubbleAudio.playClick();
                  tab.onClick();
                }}
                className={`h-7 px-2 lg:px-3 rounded border text-[11px] font-bold tracking-wide flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  tab.active
                    ? "bg-cyan-500/15 border-cyan-400/70 text-cyan-300"
                    : "bg-[#0B101B] border-slate-800 text-slate-300 hover:border-slate-600 hover:text-white"
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Right: Minimal Utility Cluster */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            id="btn-menu-undo"
            onClick={() => {
              bubbleAudio.playClick();
              undo();
            }}
            disabled={undoStack.length === 0}
            className="hidden md:flex w-7 h-7 items-center justify-center rounded border border-slate-800 bg-[#0B101B] text-slate-300 hover:text-cyan-300 disabled:opacity-30"
            title="Undo (Ctrl+Z)"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            id="btn-menu-redo"
            onClick={() => {
              bubbleAudio.playClick();
              redo();
            }}
            disabled={redoStack.length === 0}
            className="hidden md:flex w-7 h-7 items-center justify-center rounded border border-slate-800 bg-[#0B101B] text-slate-300 hover:text-cyan-300 disabled:opacity-30"
            title="Redo (Ctrl+Y)"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>

          <button
            id="btn-menu-save-design"
            onClick={() => {
              bubbleAudio.playSaveSuccess();
              saveCurrentDesign();
            }}
            className="h-7 px-2.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/50 text-emerald-300 text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0"
            title="Save Design (Ctrl+S)"
          >
            <Save className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">v{design.version}</span>
          </button>

          <button
            id="btn-toggle-history-tree"
            onClick={() => setHistoryTreeOpen(!isHistoryTreeOpen)}
            className={`h-7 px-2 rounded border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 ${
              isHistoryTreeOpen
                ? "bg-cyan-500/15 border-cyan-400/60 text-cyan-300"
                : "bg-[#0B101B] border-slate-800 text-slate-300 hover:text-white"
            }`}
            title="Toggle Floating Action History Tree"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span className="hidden lg:inline">Tree</span>
          </button>

          {/* Always-visible ENG / ESP (México) segmented toggle */}
          <div
            id="btn-header-lang-switch"
            className="flex items-center h-7 rounded border border-slate-800 bg-[#0B101B] overflow-hidden shrink-0"
            role="group"
            aria-label={language === "es" ? "Selector de idioma" : "Language selector"}
          >
            <button
              onClick={() => {
                if (language !== "en") {
                  bubbleAudio.playClick();
                  toggleLanguage();
                }
              }}
              className={`h-full px-1.5 text-[10px] font-bold transition-colors ${
                language === "en"
                  ? "bg-cyan-500/20 text-cyan-300"
                  : "text-slate-500 hover:text-slate-200"
              }`}
              title="English"
            >
              ENG
            </button>
            <button
              onClick={() => {
                if (language !== "es") {
                  bubbleAudio.playClick();
                  toggleLanguage();
                }
              }}
              className={`h-full px-1.5 text-[10px] font-bold transition-colors border-l border-slate-800 ${
                language === "es"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "text-slate-500 hover:text-slate-200"
              }`}
              title="Español (México)"
            >
              ESP
            </button>
          </div>

          <button
            id="btn-open-system-menu"
            onClick={(e) => {
              e.stopPropagation();
              bubbleAudio.playClick();
              setMenuOpen((prev) => !prev);
            }}
            className={`h-7 px-2 rounded border text-[11px] font-bold flex items-center gap-1 whitespace-nowrap shrink-0 ${
              menuOpen
                ? "bg-cyan-400 text-slate-950 border-cyan-300"
                : "bg-[#0B101B] border-slate-700 text-slate-200 hover:border-cyan-400/60"
            }`}
            title={language === "es" ? "Todas las herramientas y menú" : "All Tools & System Menu"}
          >
            {menuOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{language === "es" ? "Menú" : "Menu"}</span>
          </button>
        </div>

        {/* Save Toast */}
        {saveToastMessage && (
          <div className="fixed top-13 left-1/2 -translate-x-1/2 z-[100060] px-3.5 py-1.5 bg-[#0A1914] border border-emerald-400/60 text-emerald-300 rounded-lg shadow-2xl font-mono text-xs font-bold flex items-center gap-2 pointer-events-none">
            <Check className="w-3.5 h-3.5" />
            <span>{saveToastMessage}</span>
          </div>
        )}
      </header>

      {/* Compact Packed System Drawer */}
      {menuOpen && (
        <>
          <div
            className="fixed inset-0 z-[99990] bg-black/45"
            onClick={() => setMenuOpen(false)}
          />
          <div
            id="system-dropdown-menu"
            className="fixed top-12 right-2.5 z-[99999] w-72 max-h-[82vh] overflow-y-auto bg-[#070B12] border border-cyan-500/35 rounded-xl shadow-2xl p-2 font-mono text-xs space-y-1.5"
          >
            <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-400 border-b border-slate-800">
              {language === "es" ? "Proyecto y Salidas" : "Project & Outputs"}
            </div>
            <MenuBtn icon={FolderOpen} label={language === "es" ? "Biblioteca de Proyectos" : "Saved Projects Library"} onClick={() => { setLibraryModalOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={FileDown} label={language === "es" ? "Exportar SVG / DXF / ZIP" : "Export SVG / DXF / ZIP"} onClick={() => { setExportModalOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={History} label={language === "es" ? "Historial de Diseño" : "Design History Timeline"} onClick={() => { setHistoryModalOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={FileCode} label={language === "es" ? "Bitácora JSON Portable" : "Portable Design Log (JSON)"} onClick={() => { setDesignLogModalOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={QrCode} label={language === "es" ? "Pase QR de Fabricación" : "Fabrication QR Spec Pass"} onClick={() => { setSciFiQrOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={LayoutDashboard} label={language === "es" ? "Tablero de Datos y Lab" : "Data Dashboard & Lab"} onClick={() => { setDataDashboardOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={BookOpen} label={language === "es" ? "Tutorial Interactivo" : "Interactive Tutorial"} onClick={() => { setTutorialModalOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={Layers} label={language === "es" ? "Mapa de Calor de Presión" : "Toggle Pressure Heatmap"} onClick={() => { togglePressureAnalysis(); setMenuOpen(false); }} />

            <div className="px-2 pt-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400 border-b border-slate-800">
              {language === "es" ? "Paneles de Trabajo" : "Workspace Panels"}
            </div>
            <div className="grid grid-cols-2 gap-1 px-1">
              {[
                { id: "parameters", label: language === "es" ? "Parámetros" : "Parameters" },
                { id: "stats", label: language === "es" ? "Estadísticas" : "Stats" },
                { id: "gizmo", label: language === "es" ? "Transformar" : "Transform" },
                { id: "coords", label: language === "es" ? "Coordenadas" : "Coords" },
                { id: "pipeline", label: language === "es" ? "Arquitectura" : "Architecture" },
                { id: "sanctuary", label: language === "es" ? "Taller" : "Atelier" },
              ].map((w) => (
                <button
                  key={w.id}
                  onClick={() => {
                    if (w.id === "pipeline" && onOpenPipeline) onOpenPipeline();
                    else onToggleWindow(w.id);
                    setMenuOpen(false);
                  }}
                  className={`px-2 py-1.5 rounded text-[10px] font-bold border text-left transition-colors ${
                    windowsVisible[w.id]
                      ? "bg-cyan-500/15 border-cyan-500/40 text-cyan-300"
                      : "bg-[#0B101B] border-slate-800 text-slate-400 hover:text-white"
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
            <button
              onClick={() => { onApplyLayout("default"); setMenuOpen(false); }}
              className="w-full px-2.5 py-1.5 rounded bg-[#0B101B] hover:bg-slate-800 border border-slate-800 text-slate-300 text-[10px] font-bold uppercase"
            >
              {language === "es" ? "Restablecer Ventanas" : "Reset Window Layout"}
            </button>

            <div className="px-2 pt-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-400 border-b border-slate-800">
              SpoonGym
            </div>
            <MenuBtn
              icon={Sparkles}
              label={language === "es" ? "Solicitar Desarrollo Premium" : "Request Bespoke Service"}
              accent="text-amber-300"
              onClick={() => { setPremiumModalOpen(true); setMenuOpen(false); }}
            />
            {isAdmin && (
              <MenuBtn
                icon={ShieldAlert}
                label="Admin Operations Portal"
                accent="text-rose-300"
                onClick={() => { setAdminModalOpen(true); setMenuOpen(false); }}
              />
            )}
            <MenuBtn
              icon={User}
              label={isAuthenticated ? `${user?.email?.split("@")[0]} (${user?.role || "USER"})` : "Sign In / Account"}
              onClick={() => { setAuthModalOpen(true); setMenuOpen(false); }}
            />

            <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-1.5 px-1">
              <button
                onClick={toggleLanguage}
                className="flex-1 py-1.5 rounded bg-[#0B101B] border border-slate-800 text-slate-300 hover:text-white text-[10px] font-bold flex items-center justify-center gap-1"
              >
                <Globe className="w-3 h-3 text-cyan-400" />
                <span>{language === "en" ? "EN / ES" : "ES / EN"}</span>
              </button>
              <button
                onClick={toggleSound}
                className="flex-1 py-1.5 rounded bg-[#0B101B] border border-slate-800 text-slate-300 hover:text-white text-[10px] font-bold flex items-center justify-center gap-1"
              >
                {soundOn ? <Volume2 className="w-3 h-3 text-emerald-400" /> : <VolumeX className="w-3 h-3 text-rose-400" />}
                <span>{soundOn ? "Audio" : "Muted"}</span>
              </button>
              <button
                onClick={onToggleGnomes}
                className="flex-1 py-1.5 rounded bg-[#0B101B] border border-slate-800 text-slate-300 hover:text-white text-[10px] font-bold"
              >
                {gnomesEnabled ? "Bots ON" : "Bots OFF"}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
};

const MenuBtn: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  accent?: string;
}> = ({ icon: Icon, label, onClick, accent = "text-slate-200" }) => (
  <button
    onClick={onClick}
    className={`w-full px-2.5 py-1.5 rounded hover:bg-cyan-500/10 flex items-center gap-2 text-left transition-colors ${accent}`}
  >
    <Icon className="w-3.5 h-3.5 shrink-0 opacity-80" />
    <span className="truncate">{label}</span>
  </button>
);
