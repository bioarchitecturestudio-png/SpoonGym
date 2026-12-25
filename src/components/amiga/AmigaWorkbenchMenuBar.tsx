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
      id: "tab-project",
      label: language === "es" ? "01 Proyecto" : "01 Project",
      icon: FolderOpen,
      active: false,
      onClick: () => setPresetModalOpen(true),
    },
    {
      id: "tab-vector",
      label: language === "es" ? "02 Vector 2D" : "02 Vector",
      icon: PenTool,
      active: viewMode === "top" || viewMode === "front",
      onClick: () => setViewMode(viewMode === "top" ? "front" : "top"),
    },
    {
      id: "tab-sculpt",
      label: language === "es" ? "03 3D Sculpt" : "03 3D Sculpt",
      icon: Box,
      active: viewMode === "2.5d",
      onClick: () => setViewMode("2.5d"),
    },
    {
      id: "tab-assistant",
      label: language === "es" ? "04 Asistente" : "04 Assistant",
      icon: GitBranch,
      active: false,
      onClick: () => setAssistantModalOpen(true),
    },
    {
      id: "tab-pdf",
      label: language === "es" ? "05 PDF / CNC" : "05 PDF / CNC",
      icon: FileDown,
      active: false,
      onClick: () => setPdfModalOpen(true),
    },
  ];

  return (
    <>
      <header
        id="bubble-workbench-top-bar"
        className="h-11 w-full bg-[#05080F] text-[#F1F5F9] font-mono text-xs border-b border-cyan-500/20 flex items-center justify-between gap-2 px-2.5 select-none z-[9995] relative overflow-hidden"
      >
        {/* Left: Compact Brand */}
        <div className="flex items-center gap-2 shrink-0 min-w-0">
          <GoldenRatioLogo variant="badge" />
          <span className="hidden xl:inline text-[10px] text-emerald-400 tracking-[0.14em] uppercase whitespace-nowrap border-l border-slate-800 pl-2">
            MIT Open Source
          </span>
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
            title="All Tools & System Menu"
          >
            {menuOpen ? <X className="w-3.5 h-3.5" /> : <Menu className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">Menu</span>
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
              Project &amp; Outputs
            </div>
            <MenuBtn icon={FolderOpen} label="Saved Projects Library" onClick={() => { setLibraryModalOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={FileDown} label="Export SVG / DXF / ZIP" onClick={() => { setExportModalOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={History} label="Design History Timeline" onClick={() => { setHistoryModalOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={FileCode} label="Portable Design Log (JSON)" onClick={() => { setDesignLogModalOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={QrCode} label="Fabrication QR Spec Pass" onClick={() => { setSciFiQrOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={LayoutDashboard} label="Data Dashboard & Lab" onClick={() => { setDataDashboardOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={BookOpen} label="Interactive Tutorial" onClick={() => { setTutorialModalOpen(true); setMenuOpen(false); }} />
            <MenuBtn icon={Layers} label="Toggle Pressure Heatmap" onClick={() => { togglePressureAnalysis(); setMenuOpen(false); }} />

            <div className="px-2 pt-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-amber-400 border-b border-slate-800">
              Workspace Panels
            </div>
            <div className="grid grid-cols-2 gap-1 px-1">
              {[
                { id: "parameters", label: "Parameters" },
                { id: "stats", label: "Stats" },
                { id: "gizmo", label: "Transform" },
                { id: "coords", label: "Coords" },
                { id: "pipeline", label: "Architecture" },
                { id: "sanctuary", label: "Atelier" },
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
              Reset Window Layout
            </button>

            <div className="px-2 pt-2 pb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-400 border-b border-slate-800">
              BioArchitecture Studio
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
