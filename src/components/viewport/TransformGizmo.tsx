import React from "react";
import { Move, RotateCw, ZoomIn, ArrowLeftRight, ArrowUpDown } from "lucide-react";
import { ToolMode } from "../../types/design";

interface TransformGizmoProps {
  activeTool: ToolMode;
  onSelectTool: (tool: ToolMode) => void;
  onTranslate: (dx: number, dy: number) => void;
  onScale: (fx: number, fy: number) => void;
  onRotate: (deg: number) => void;
}

export const TransformGizmo: React.FC<TransformGizmoProps> = ({
  activeTool,
  onSelectTool,
  onTranslate,
  onScale,
  onRotate,
}) => {
  return (
    <div
      id="transform-gizmo-panel"
      className="bg-[#141414]/95 backdrop-blur-md border border-[#333333] rounded-lg p-2 shadow-2xl flex flex-col gap-2 select-none w-full font-mono"
    >
      <div className="flex items-center justify-between border-b border-[#262626] pb-1.5 px-1">
        <span className="text-xs font-mono uppercase tracking-wider text-[#F5F5F5] font-bold">
          Transform Engine
        </span>
      </div>

      {/* Tool selector buttons */}
      <div className="grid grid-cols-4 gap-1.5">
        <button
          id="btn-tool-select"
          onClick={() => onSelectTool("select")}
          className={`p-1.5 rounded flex flex-col items-center gap-1 text-xs font-mono font-bold uppercase tracking-wider transition-all ${
            activeTool === "select"
              ? "bg-[#FF4D00] text-[#0F0F0F]"
              : "bg-[#0F0F0F] text-[#A0A0A0] border border-[#262626] hover:text-[#F5F5F5] hover:bg-[#1A1A1A]"
          }`}
          title="Direct Control Point Selection"
        >
          <span className="w-2 h-2 rounded-none border border-current"></span>
          <span>Point</span>
        </button>

        <button
          id="btn-tool-move"
          onClick={() => onSelectTool("move")}
          className={`p-1.5 rounded flex flex-col items-center gap-1 text-xs font-mono font-bold uppercase tracking-wider transition-all ${
            activeTool === "move"
              ? "bg-[#FF4D00] text-[#0F0F0F]"
              : "bg-[#0F0F0F] text-[#A0A0A0] border border-[#262626] hover:text-[#F5F5F5] hover:bg-[#1A1A1A]"
          }`}
          title="Translate Geometry"
        >
          <Move className="w-3.5 h-3.5" />
          <span>Move</span>
        </button>

        <button
          id="btn-tool-scale"
          onClick={() => onSelectTool("scale")}
          className={`p-1.5 rounded flex flex-col items-center gap-1 text-xs font-mono font-bold uppercase tracking-wider transition-all ${
            activeTool === "scale"
              ? "bg-[#FF4D00] text-[#0F0F0F]"
              : "bg-[#0F0F0F] text-[#A0A0A0] border border-[#262626] hover:text-[#F5F5F5] hover:bg-[#1A1A1A]"
          }`}
          title="Scale Geometry"
        >
          <ZoomIn className="w-3.5 h-3.5" />
          <span>Scale</span>
        </button>

        <button
          id="btn-tool-rotate"
          onClick={() => onSelectTool("rotate")}
          className={`p-1.5 rounded flex flex-col items-center gap-1 text-xs font-mono font-bold uppercase tracking-wider transition-all ${
            activeTool === "rotate"
              ? "bg-[#FF4D00] text-[#0F0F0F]"
              : "bg-[#0F0F0F] text-[#A0A0A0] border border-[#262626] hover:text-[#F5F5F5] hover:bg-[#1A1A1A]"
          }`}
          title="Rotate Geometry"
        >
          <RotateCw className="w-3.5 h-3.5" />
          <span>Rot</span>
        </button>
      </div>

      {/* Quick Numeric Transform Controls */}
      <div className="bg-[#0F0F0F] rounded p-2 flex flex-col gap-1.5 text-xs font-mono border border-[#262626]">
        {/* Nudge X */}
        <div className="flex items-center justify-between">
          <span className="text-[#A0A0A0] text-xs font-bold">X NUDGE:</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onTranslate(-10, 0)}
              className="px-2 py-0.5 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] border border-[#333333] rounded active:scale-95 text-xs font-bold"
            >
              -10
            </button>
            <button
              onClick={() => onTranslate(10, 0)}
              className="px-2 py-0.5 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] border border-[#333333] rounded active:scale-95 text-xs font-bold"
            >
              +10
            </button>
          </div>
        </div>

        {/* Nudge Y */}
        <div className="flex items-center justify-between">
          <span className="text-[#A0A0A0] text-xs font-bold">Y NUDGE:</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onTranslate(0, -5)}
              className="px-2 py-0.5 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] border border-[#333333] rounded active:scale-95 text-xs font-bold"
            >
              -5
            </button>
            <button
              onClick={() => onTranslate(0, 5)}
              className="px-2 py-0.5 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] border border-[#333333] rounded active:scale-95 text-xs font-bold"
            >
              +5
            </button>
          </div>
        </div>

        {/* Scale Multiplier */}
        <div className="flex items-center justify-between pt-1 border-t border-[#262626]">
          <span className="text-[#A0A0A0] text-xs font-bold">SCALE:</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onScale(0.95, 0.95)}
              className="px-2 py-0.5 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] border border-[#333333] rounded active:scale-95 text-xs font-bold"
              title="Scale down 5%"
            >
              0.95x
            </button>
            <button
              onClick={() => onScale(1.05, 1.05)}
              className="px-2 py-0.5 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] border border-[#333333] rounded active:scale-95 text-xs font-bold"
              title="Scale up 5%"
            >
              1.05x
            </button>
          </div>
        </div>

        {/* Rotate Steps */}
        <div className="flex items-center justify-between pt-1 border-t border-[#262626]">
          <span className="text-[#A0A0A0] text-xs font-bold">ROTATE:</span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => onRotate(-5)}
              className="px-2 py-0.5 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] border border-[#333333] rounded active:scale-95 text-xs font-bold"
            >
              -5°
            </button>
            <button
              onClick={() => onRotate(5)}
              className="px-2 py-0.5 bg-[#1C1C1C] hover:bg-[#282828] text-[#F5F5F5] border border-[#333333] rounded active:scale-95 text-xs font-bold"
            >
              +5°
            </button>
            <button
              onClick={() => onRotate(90)}
              className="px-2 py-0.5 bg-[#1C1C1C] hover:bg-[#282828] text-[#FF4D00] border border-[#333333] rounded active:scale-95 text-xs font-bold"
            >
              90°
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
