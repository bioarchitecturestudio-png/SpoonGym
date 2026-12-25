import React from "react";
import { useDesignStore, DesignHistoryEntry } from "../../state/useDesignStore";
import { useLanguage } from "../../state/useLanguage";
import { bubbleAudio } from "../../utils/bubbleAudio";
import {
  History,
  RotateCcw,
  RotateCw,
  Clock,
  CheckCircle2,
  ArrowLeftRight,
  Sparkles,
  Layers,
  X,
  Play,
  Save,
} from "lucide-react";

export const DesignHistoryModal: React.FC = () => {
  const {
    isHistoryModalOpen,
    setHistoryModalOpen,
    historyEntries,
    historyIndex,
    jumpToHistoryEntry,
    undo,
    redo,
    undoStack,
    redoStack,
    design,
    saveCurrentDesign,
  } = useDesignStore();

  const { language } = useLanguage();

  if (!isHistoryModalOpen) return null;

  return (
    <div
      id="design-history-modal-overlay"
      className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={() => setHistoryModalOpen(false)}
    >
      <div
        id="design-history-modal-content"
        className="w-full max-w-2xl bg-[#0F172A] border border-amber-500/30 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh] text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 bg-[#1E293B] border-b border-slate-700 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-amber-500/20 border border-amber-500/40 rounded-xl text-amber-400">
              <History className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold font-sans text-amber-300">
                {language === "es" ? "Historial de Transformaciones" : "Design Transformation History"}
              </h2>
              <p className="text-xs text-slate-400 font-mono">
                {language === "es"
                  ? "Rastree, inspeccione y restaure cualquier paso en la evolución del diseño"
                  : "Trace, inspect, and step back into any phase of design evolution"}
              </p>
            </div>
          </div>

          <button
            onClick={() => {
              bubbleAudio.playClick();
              setHistoryModalOpen(false);
            }}
            className="p-1.5 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Controls Bar: Undo, Redo, Save */}
        <div className="px-5 py-2.5 bg-slate-900/90 border-b border-slate-800 flex items-center justify-between text-xs font-mono">
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                bubbleAudio.playClick();
                undo();
              }}
              disabled={undoStack.length === 0}
              className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all ${
                undoStack.length > 0
                  ? "bg-slate-800 hover:bg-amber-500/20 border-slate-700 text-amber-300 hover:border-amber-400/50 cursor-pointer"
                  : "bg-slate-900/50 border-slate-800 text-slate-600 cursor-not-allowed"
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{language === "es" ? "Deshacer" : "Undo"}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/40 text-slate-400">
                {undoStack.length}
              </span>
            </button>

            <button
              onClick={() => {
                bubbleAudio.playClick();
                redo();
              }}
              disabled={redoStack.length === 0}
              className={`px-3 py-1.5 rounded-lg border flex items-center gap-1.5 transition-all ${
                redoStack.length > 0
                  ? "bg-slate-800 hover:bg-amber-500/20 border-slate-700 text-amber-300 hover:border-amber-400/50 cursor-pointer"
                  : "bg-slate-900/50 border-slate-800 text-slate-600 cursor-not-allowed"
              }`}
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>{language === "es" ? "Rehacer" : "Redo"}</span>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/40 text-slate-400">
                {redoStack.length}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                bubbleAudio.playSaveSuccess();
                saveCurrentDesign();
              }}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center gap-1.5 transition-all shadow-md"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{language === "es" ? "Guardar Diseño (v" + design.version + ")" : "Save Design (v" + design.version + ")"}</span>
            </button>
          </div>
        </div>

        {/* History Entries Timeline List */}
        <div className="flex-1 overflow-y-auto p-5 space-y-2.5 custom-scrollbar">
          {historyEntries.length === 0 ? (
            <div className="text-center py-12 text-slate-500 font-mono text-xs">
              {language === "es" ? "No hay registros históricos aún" : "No history steps recorded yet"}
            </div>
          ) : (
            historyEntries.map((entry, idx) => {
              const isCurrent = idx === historyIndex;
              return (
                <div
                  key={entry.id || idx}
                  className={`p-3.5 rounded-xl border transition-all flex items-center justify-between ${
                    isCurrent
                      ? "bg-amber-500/15 border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.2)]"
                      : "bg-slate-900/80 border-slate-800 hover:border-slate-700 hover:bg-slate-850"
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`p-2 rounded-lg font-mono text-xs font-bold ${
                        isCurrent
                          ? "bg-amber-400 text-black shadow-md"
                          : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      #{historyEntries.length - idx}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-slate-100 font-sans">
                          {entry.action || "Transformation"}
                        </span>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3 text-amber-400" />
                            {language === "es" ? "ACTUAL" : "CURRENT"}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-300 font-mono mt-0.5">
                        {entry.description || "Geometry parameters updated"}
                      </p>

                      <div className="flex items-center gap-3 mt-1.5 text-[10px] text-slate-500 font-mono">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {entry.timestamp}
                        </span>
                        <span>•</span>
                        <span>
                          {entry.design.topGeometry.points.length} {language === "es" ? "puntos" : "points"}
                        </span>
                        <span>•</span>
                        <span>
                          {entry.design.parameters.overallLength}mm × {entry.design.parameters.bowlWidth}mm
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      bubbleAudio.playClick();
                      jumpToHistoryEntry(idx);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 transition-all ${
                      isCurrent
                        ? "bg-amber-400/20 text-amber-300 border border-amber-400/30 cursor-default"
                        : "bg-slate-800 hover:bg-amber-500 hover:text-black text-slate-200 border border-slate-700"
                    }`}
                  >
                    <Play className="w-3 h-3" />
                    <span>{isCurrent ? (language === "es" ? "Viendo" : "Active") : (language === "es" ? "Restaurar" : "Jump To")}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-[#1E293B] border-t border-slate-700 flex items-center justify-between text-xs font-mono text-slate-400">
          <div>
            <span>
              {language === "es" ? "Total de instantáneas: " : "Recorded snapshots: "}
            </span>
            <span className="text-amber-400 font-bold">{historyEntries.length}</span>
          </div>
          <button
            onClick={() => setHistoryModalOpen(false)}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg transition-colors"
          >
            {language === "es" ? "Cerrar" : "Close"}
          </button>
        </div>
      </div>
    </div>
  );
};
