import React from "react";
import { ViewMode } from "../../types/design";

interface XYZOrientationWidgetProps {
  viewMode: ViewMode;
  onSelectView: (mode: ViewMode) => void;
}

export const XYZOrientationWidget: React.FC<XYZOrientationWidgetProps> = ({
  viewMode,
  onSelectView,
}) => {
  return (
    <div
      id="xyz-orientation-widget"
      className="bg-[#141414]/95 backdrop-blur-md border border-[#333333] rounded-lg p-1.5 shadow-2xl flex flex-col items-center gap-1 select-none"
    >
      <div className="text-[9px] font-mono tracking-[0.15em] text-[#F5F5F5] font-bold uppercase">
        Orientation
      </div>

      {/* Interactive 3D Cube / Axis Visualizer */}
      <div className="relative w-12 h-12 flex items-center justify-center">
        <svg viewBox="-40 -40 80 80" className="w-full h-full overflow-visible">
          {/* Subtle bounding sphere / circle */}
          <circle cx="0" cy="0" r="26" fill="none" stroke="#333333" strokeWidth="0.8" strokeDasharray="2,2" />

          {/* X Axis (Length - Vermilion / Orange) */}
          <g
            className="cursor-pointer group"
            onClick={() => onSelectView("top")}
          >
            <line x1="0" y1="0" x2="24" y2="0" stroke="#FF4D00" strokeWidth="2" strokeLinecap="round" />
            <polygon points="24,-3 30,0 24,3" fill="#FF4D00" />
            <circle cx="28" cy="0" r="5" fill="#FF4D00" className="opacity-0 group-hover:opacity-30 transition-opacity" />
            <text x="34" y="3" fill="#FF4D00" fontSize="8" fontFamily="monospace" fontWeight="bold">X</text>
          </g>

          {/* Y Axis (Width - White) */}
          <g
            className="cursor-pointer group"
            onClick={() => onSelectView("top")}
          >
            <line x1="0" y1="0" x2="0" y2="-24" stroke="#F5F5F5" strokeWidth="2" strokeLinecap="round" />
            <polygon points="-3,-24 0,-30 3,-24" fill="#F5F5F5" />
            <circle cx="0" cy="-28" r="5" fill="#F5F5F5" className="opacity-0 group-hover:opacity-30 transition-opacity" />
            <text x="0" y="-33" fill="#F5F5F5" fontSize="8" fontFamily="monospace" fontWeight="bold" textAnchor="middle">Y</text>
          </g>

          {/* Z Axis (Depth - Gray) */}
          <g
            className="cursor-pointer group"
            onClick={() => onSelectView("front")}
          >
            <line x1="0" y1="0" x2="-16" y2="16" stroke="#A0A0A0" strokeWidth="2" strokeLinecap="round" />
            <polygon points="-14,19 -22,22 -19,14" fill="#A0A0A0" />
            <circle cx="-20" cy="20" r="5" fill="#A0A0A0" className="opacity-0 group-hover:opacity-30 transition-opacity" />
            <text x="-26" y="24" fill="#A0A0A0" fontSize="8" fontFamily="monospace" fontWeight="bold">Z</text>
          </g>

          {/* Center Origin Dot */}
          <circle cx="0" cy="0" r="2.5" fill="#FF4D00" />
        </svg>
      </div>

      {/* Direct View Mode Buttons */}
      <div className="grid grid-cols-3 gap-1 w-full text-[9px] font-mono">
        <button
          id="btn-view-top"
          onClick={() => onSelectView("top")}
          className={`px-1 py-0.5 rounded font-bold tracking-wider transition-all ${
            viewMode === "top"
              ? "bg-[#FF4D00] text-[#0F0F0F]"
              : "bg-[#0F0F0F] text-[#A0A0A0] border border-[#262626] hover:text-[#F5F5F5] hover:bg-[#1A1A1A]"
          }`}
          title="Top Plan View (X/Y)"
        >
          TOP
        </button>
        <button
          id="btn-view-front"
          onClick={() => onSelectView("front")}
          className={`px-1 py-0.5 rounded font-bold tracking-wider transition-all ${
            viewMode === "front"
              ? "bg-[#FF4D00] text-[#0F0F0F]"
              : "bg-[#0F0F0F] text-[#A0A0A0] border border-[#262626] hover:text-[#F5F5F5] hover:bg-[#1A1A1A]"
          }`}
          title="Front Profile View (X/Z)"
        >
          FRONT
        </button>
        <button
          id="btn-view-25d"
          onClick={() => onSelectView("2.5d")}
          className={`px-1 py-0.5 rounded font-bold tracking-wider transition-all ${
            viewMode === "2.5d"
              ? "bg-[#FF4D00] text-[#0F0F0F]"
              : "bg-[#0F0F0F] text-[#A0A0A0] border border-[#262626] hover:text-[#F5F5F5] hover:bg-[#1A1A1A]"
          }`}
          title="High-Efficiency 3D Shader Viewport with Gyro Orb"
        >
          3D SHADER
        </button>
      </div>
    </div>
  );
};
