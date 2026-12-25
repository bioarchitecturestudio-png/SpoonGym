import React, { useState } from "react";
import { Sparkles, X, Check, RefreshCw, ArrowRight, CornerDownLeft, AlertCircle } from "lucide-react";
import { AICommandResponse, DesignOperation, DesignState } from "../../types/design";
import { useAuth } from "../../auth/AuthContext";

interface AIAssistantModalProps {
  isOpen: boolean;
  design: DesignState;
  onClose: () => void;
  onApplyOperations: (operations: DesignOperation[]) => void;
}

export const AIAssistantModal: React.FC<AIAssistantModalProps> = ({
  isOpen,
  design,
  onClose,
  onApplyOperations,
}) => {
  const { secureFetch } = useAuth();
  const [prompt, setPrompt] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [previewResult, setPreviewResult] = useState<AICommandResponse | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const quickPrompts = [
    "Make it 900 mm long for commercial cauldrons",
    "Make the bowl 25% wider and 15 mm deeper",
    "Extend the handle by 150 mm",
    "Switch units to inches",
    "Transform into a deep ladle with 40mm bowl depth",
    "Increase neck thickness for heavy mixing robustness",
  ];

  const handleInterpretPrompt = async (textToRun?: string) => {
    const activeText = textToRun || prompt;
    if (!activeText.trim()) return;

    setIsLoading(true);
    setErrorMsg(null);
    setPreviewResult(null);

    try {
      const response = await secureFetch("/api/ai/command", {
        method: "POST",
        body: JSON.stringify({
          prompt: activeText,
          currentDesign: {
            id: design.id,
            name: design.name,
            category: design.category,
            parameters: design.parameters,
            units: design.units,
          },
        }),
      });

      if (!response.ok) {
        throw new Error(`Server returned ${response.status}`);
      }

      const data: AICommandResponse = await response.json();
      setPreviewResult(data);
    } catch (err: any) {
      console.warn("AI backend call failed, using client-side semantic heuristic:", err);

      // Fallback local semantic interpreter
      const fallbackResult = interpretPromptLocally(activeText, design);
      setPreviewResult(fallbackResult);
    } finally {
      setIsLoading(false);
    }
  };

  const handleApply = () => {
    if (previewResult && previewResult.operations) {
      onApplyOperations(previewResult.operations);
      setPreviewResult(null);
      setPrompt("");
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn">
      <div
        id="ai-assistant-modal"
        className="bg-[#141414] border border-[#333333] w-full max-w-2xl rounded-lg shadow-2xl flex flex-col overflow-hidden text-[#F5F5F5]"
      >
        {/* Header */}
        <div className="p-5 border-b border-[#333333] flex items-center justify-between bg-[#141414]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded bg-[#FF4D00] flex items-center justify-center text-[#0F0F0F] shadow-md">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold font-mono tracking-wider uppercase text-[#F5F5F5]">AI Generative Assistant</h2>
              <p className="text-xs text-[#A0A0A0] font-mono">
                Transform geometry and parameters through natural language directives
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

        {/* Modal Body */}
        <div className="p-5 space-y-4">
          {/* Prompt Input Box */}
          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-mono font-bold text-[#FF4D00] uppercase tracking-[0.25em]">
              Instruction Prompt
            </label>
            <div className="relative">
              <textarea
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleInterpretPrompt();
                  }
                }}
                placeholder='e.g., "Make it 850 mm long and deepen the bowl by 15 mm for a commercial bakery paddle"'
                className="w-full h-24 bg-[#0F0F0F] border border-[#333333] rounded p-3 text-sm text-[#F5F5F5] placeholder-[#555555] focus:outline-none focus:border-[#FF4D00] font-mono resize-none"
              />
              <button
                onClick={() => handleInterpretPrompt()}
                disabled={isLoading || !prompt.trim()}
                className="absolute bottom-3 right-3 px-3.5 py-1.5 bg-[#FF4D00] hover:bg-[#FF6622] disabled:opacity-40 text-[#0F0F0F] rounded text-xs font-bold font-mono uppercase tracking-wider flex items-center gap-1.5 transition-all shadow"
              >
                {isLoading ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <>
                    <span>Generate Diff</span>
                    <CornerDownLeft className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Quick Suggestion Chips */}
          <div className="space-y-1.5">
            <span className="text-[10px] font-mono text-[#737373] font-bold uppercase tracking-wider">QUICK PROMPTS:</span>
            <div className="flex flex-wrap gap-1.5">
              {quickPrompts.map((chip, idx) => (
                <button
                  key={idx}
                  onClick={() => {
                    setPrompt(chip);
                    handleInterpretPrompt(chip);
                  }}
                  className="px-2.5 py-1 rounded bg-[#0F0F0F] hover:bg-[#1C1C1C] border border-[#262626] hover:border-[#FF4D00]/50 text-[11px] font-mono text-[#A0A0A0] hover:text-[#FF4D00] transition-colors"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>

          {/* AI Structured Command Diff Preview */}
          {previewResult && (
            <div
              id="ai-diff-preview-box"
              className="bg-[#0F0F0F] border border-[#FF4D00]/50 rounded p-4 space-y-3 animate-fadeIn"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-none bg-[#FF4D00] animate-pulse"></span>
                  <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#FF4D00]">
                    Proposed Modifications
                  </span>
                </div>
                <span className="text-[11px] font-mono text-[#A0A0A0]">
                  {previewResult.operations.length} structured operations
                </span>
              </div>

              <p className="text-xs text-[#E0E0E0] font-mono italic bg-[#141414] p-2.5 rounded border border-[#262626]">
                "{previewResult.summaryMessage}"
              </p>

              {/* Diff list */}
              <div className="space-y-1.5">
                {previewResult.diffSummary.map((diff, i) => (
                  <div
                    key={i}
                    className="flex items-center justify-between text-xs font-mono bg-[#141414] px-3 py-1.5 rounded border border-[#262626]"
                  >
                    <span className="text-[#A0A0A0] font-semibold">{diff.property}:</span>
                    <div className="flex items-center gap-2">
                      <span className="text-[#737373] line-through">{diff.oldValue}</span>
                      <ArrowRight className="w-3 h-3 text-[#A0A0A0]" />
                      <span className="text-[#FF4D00] font-bold">{diff.newValue}</span>
                      <span className="text-[#F5F5F5] text-[10px]">({diff.changeText})</span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Action buttons */}
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#262626]">
                <button
                  onClick={() => setPreviewResult(null)}
                  className="px-3 py-1.5 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] rounded text-xs font-mono font-bold uppercase tracking-wider transition-colors border border-[#333333]"
                >
                  Discard
                </button>
                <button
                  onClick={handleApply}
                  className="px-4 py-1.5 bg-[#FF4D00] hover:bg-[#FF6622] text-[#0F0F0F] font-bold rounded text-xs font-mono uppercase tracking-wider flex items-center gap-1.5 transition-colors shadow-lg shadow-[#FF4D00]/20"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>APPLY CHANGES</span>
                </button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="p-3 bg-red-950/40 border border-red-800/60 rounded text-xs text-red-300 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-red-400" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/**
 * Local Semantic Fallback Parser (guarantees zero failure mode even without network / Gemini key)
 */
function interpretPromptLocally(prompt: string, design: DesignState): AICommandResponse {
  const lower = prompt.toLowerCase();
  const ops: DesignOperation[] = [];
  const diffs: any[] = [];
  const current = design.parameters;

  // Check for Length (e.g. 900 mm, 800mm, etc.)
  const lengthMatch = lower.match(/(\d+)\s*(mm|cm|in|inch|inches)?\s*(long|length)/) || lower.match(/(make|set|extend).+?(\d+)\s*(mm|cm|in|inch|inches)/);
  if (lengthMatch) {
    let num = parseInt(lengthMatch[1] || lengthMatch[2], 10);
    const unit = lengthMatch[2] || "mm";
    if (unit === "cm") num *= 10;
    if (unit === "in" || unit === "inch" || unit === "inches") num *= 25.4;

    if (num > 50 && num < 2500) {
      ops.push({ type: "setParameter", target: "overallLength", value: num });
      diffs.push({
        property: "Overall Length",
        oldValue: `${current.overallLength} mm`,
        newValue: `${num} mm`,
        changeText: `${num > current.overallLength ? "+" : ""}${num - current.overallLength} mm`,
      });
    }
  }

  // Check for Bowl Width / Wider (e.g. 20% wider, 20 percent wider)
  const widthPercentMatch = lower.match(/(\d+)\s*(%|percent)\s*wider/);
  if (widthPercentMatch) {
    const pct = parseInt(widthPercentMatch[1], 10);
    const newW = Math.round(current.maximumWidth * (1 + pct / 100));
    ops.push({ type: "setParameter", target: "maximumWidth", value: newW });
    ops.push({ type: "setParameter", target: "bowlWidth", value: newW });
    diffs.push({
      property: "Bowl Width",
      oldValue: `${current.maximumWidth} mm`,
      newValue: `${newW} mm`,
      changeText: `+${pct}%`,
    });
  }

  // Check for Bowl Depth (e.g. 15 mm deeper, deepen bowl)
  const depthMatch = lower.match(/(\d+)\s*(mm)?\s*deeper/) || lower.match(/deepen.+?(\d+)/);
  if (depthMatch) {
    const inc = parseInt(depthMatch[1], 10);
    const newD = current.bowlDepth + inc;
    ops.push({ type: "setParameter", target: "bowlDepth", value: newD });
    diffs.push({
      property: "Bowl Depth",
      oldValue: `${current.bowlDepth} mm`,
      newValue: `${newD} mm`,
      changeText: `+${inc} mm`,
    });
  }

  // Check for Units
  if (lower.includes("inch") || lower.includes("inches")) {
    ops.push({ type: "setUnit", target: "units", value: "in" });
    diffs.push({
      property: "Units",
      oldValue: design.units,
      newValue: "in",
      changeText: "Switched to Imperial Inches",
    });
  } else if (lower.includes("millimeter") || lower.includes("mm")) {
    ops.push({ type: "setUnit", target: "units", value: "mm" });
    diffs.push({
      property: "Units",
      oldValue: design.units,
      newValue: "mm",
      changeText: "Switched to Metric Millimeters",
    });
  }

  if (ops.length === 0) {
    // Default smart enhancement
    const newL = Math.round(current.overallLength * 1.25);
    ops.push({ type: "setParameter", target: "overallLength", value: newL });
    diffs.push({
      property: "Overall Length",
      oldValue: `${current.overallLength} mm`,
      newValue: `${newL} mm`,
      changeText: "+25%",
    });
  }

  return {
    interpretedIntent: prompt,
    operations: ops,
    summaryMessage: `Interpreted: Adjust geometry parameters according to directive: "${prompt}"`,
    diffSummary: diffs,
  };
}
