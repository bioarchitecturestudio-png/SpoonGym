import React, { useEffect, useState } from "react";
import { DesignState } from "../../types/design";
import { getAllSavedDesigns, deleteDesignFromDb, saveDesignToDb } from "../../storage/indexedDb";
import { Bookmark, X, Trash2, Copy, Play, Plus, Clock, CheckCircle } from "lucide-react";

interface DesignLibraryModalProps {
  isOpen: boolean;
  activeDesignId: string;
  onClose: () => void;
  onLoadDesign: (design: DesignState) => void;
  onNewDesign: () => void;
}

export const DesignLibraryModal: React.FC<DesignLibraryModalProps> = ({
  isOpen,
  activeDesignId,
  onClose,
  onLoadDesign,
  onNewDesign,
}) => {
  const [savedDesigns, setSavedDesigns] = useState<DesignState[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchDesigns = async () => {
    setIsLoading(true);
    const list = await getAllSavedDesigns();
    setSavedDesigns(list);
    setIsLoading(false);
  };

  useEffect(() => {
    if (isOpen) {
      fetchDesigns();
    }
  }, [isOpen]);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (confirm("Are you sure you want to delete this custom design?")) {
      await deleteDesignFromDb(id);
      await fetchDesigns();
    }
  };

  const handleDuplicate = async (design: DesignState, e: React.MouseEvent) => {
    e.stopPropagation();
    const year = new Date().getFullYear();
    const randomId = Math.floor(1000 + Math.random() * 9000);
    const copy: DesignState = {
      ...JSON.parse(JSON.stringify(design)),
      id: `SPN-${year}-${randomId}`,
      name: `${design.name} (Copy)`,
      version: 1,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    await saveDesignToDb(copy);
    await fetchDesigns();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div
        id="design-library-modal"
        className="bg-[#141414] border border-[#333333] w-full max-w-4xl max-h-[85vh] rounded-lg shadow-2xl flex flex-col overflow-hidden text-[#F5F5F5]"
      >
        {/* Header */}
        <div className="p-5 border-b border-[#333333] flex items-center justify-between bg-[#141414]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-[#FF4D00] flex items-center justify-center text-[#0F0F0F] shadow-md">
              <Bookmark className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-mono tracking-wider uppercase text-[#F5F5F5]">Saved Design Studio</h2>
              <p className="text-xs text-[#A0A0A0] font-mono">
                Manage your personalized, client-specific utensil variations
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                onNewDesign();
                onClose();
              }}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#FF4D00] hover:bg-[#FF6622] text-[#0F0F0F] rounded text-xs font-bold font-mono uppercase tracking-wider transition-colors shadow"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>NEW DESIGN</span>
            </button>

            <button
              onClick={onClose}
              className="p-2 rounded bg-[#1C1C1C] hover:bg-[#282828] text-[#A0A0A0] hover:text-[#F5F5F5] transition-colors border border-[#333333]"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 custom-scrollbar">
          {isLoading ? (
            <div className="flex items-center justify-center h-48 text-[#A0A0A0] font-mono text-sm">
              Loading local repository...
            </div>
          ) : savedDesigns.length === 0 ? (
            <div className="text-center py-12 space-y-3">
              <p className="text-[#A0A0A0] font-mono text-sm">No saved customer designs in local workspace yet.</p>
              <button
                onClick={() => {
                  onNewDesign();
                  onClose();
                }}
                className="px-4 py-2 bg-[#FF4D00] text-[#0F0F0F] font-bold rounded text-xs font-mono uppercase tracking-wider"
              >
                Create First Custom Utensil
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {savedDesigns.map((d) => {
                const isActive = d.id === activeDesignId;

                return (
                  <div
                    key={d.id}
                    onClick={() => {
                      onLoadDesign(d);
                      onClose();
                    }}
                    className={`rounded border p-4 flex flex-col justify-between cursor-pointer transition-all ${
                      isActive
                        ? "bg-[#FF4D00]/10 border-[#FF4D00] ring-1 ring-[#FF4D00]"
                        : "bg-[#0F0F0F] border-[#262626] hover:border-[#FF4D00]/50 hover:bg-[#1A1A1A]"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-[10px] font-mono text-[#FF4D00] font-bold bg-[#1C1C1C] px-2 py-0.5 rounded border border-[#333333] uppercase">
                          {d.id} (v{d.version})
                        </span>
                        {isActive && (
                          <span className="flex items-center gap-1 text-[10px] font-mono text-[#FF4D00] font-bold bg-[#FF4D00]/10 px-2 py-0.5 rounded border border-[#FF4D00]/30">
                            <CheckCircle className="w-3 h-3" /> ACTIVE
                          </span>
                        )}
                      </div>

                      <h3 className="font-bold text-[#F5F5F5] text-base font-mono uppercase tracking-wide">{d.name}</h3>

                      {/* Specs */}
                      <div className="grid grid-cols-3 gap-2 my-2.5 p-2 rounded bg-[#141414] text-[11px] font-mono text-[#F5F5F5] border border-[#262626]">
                        <div>
                          <span className="text-[#737373] block text-[9px] font-bold uppercase">LENGTH</span>
                          <span className="font-bold">{d.parameters.overallLength} mm</span>
                        </div>
                        <div>
                          <span className="text-[#737373] block text-[9px] font-bold uppercase">WIDTH</span>
                          <span className="font-bold">{d.parameters.maximumWidth} mm</span>
                        </div>
                        <div>
                          <span className="text-[#737373] block text-[9px] font-bold uppercase">CATEGORY</span>
                          <span className="truncate block font-bold">{d.category}</span>
                        </div>
                      </div>
                    </div>

                    {/* Footer Actions */}
                    <div className="pt-3 mt-2 border-t border-[#262626] flex items-center justify-between">
                      <div className="flex items-center gap-1 text-[10px] text-[#737373] font-mono">
                        <Clock className="w-3 h-3" />
                        <span>{new Date(d.updatedAt).toLocaleDateString()}</span>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={(e) => handleDuplicate(d, e)}
                          className="p-1.5 rounded bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] border border-[#333333] transition-colors"
                          title="Duplicate Design"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={(e) => handleDelete(d.id, e)}
                          className="p-1.5 rounded bg-[#1C1C1C] hover:bg-red-900/60 text-[#A0A0A0] hover:text-red-300 border border-[#333333] transition-colors"
                          title="Delete Design"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
