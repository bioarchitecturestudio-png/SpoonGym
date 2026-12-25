import React from "react";
import { ControlPoint, UnitType } from "../../types/design";
import { MM_TO_INCH, INCH_TO_MM } from "../../dimensions/dimensionEngine";
import { Crosshair, MapPin } from "lucide-react";

interface CoordinateBarProps {
  activePoint: ControlPoint | null;
  cursorCoord: { x: number; y: number } | null;
  units: UnitType;
  onUpdateCoordinate?: (x: number, y: number, z: number) => void;
}

export const CoordinateBar: React.FC<CoordinateBarProps> = ({
  activePoint,
  cursorCoord,
  units,
  onUpdateCoordinate,
}) => {
  const displayX = activePoint?.x ?? cursorCoord?.x ?? 0;
  const displayY = activePoint?.y ?? cursorCoord?.y ?? 0;
  const displayZ = activePoint?.z ?? 0;

  const unitFactor = units === "in" ? MM_TO_INCH : 1;
  const unitSuffix = units === "in" ? '"' : " mm";

  const handleXChange = (valStr: string) => {
    const num = parseFloat(valStr);
    if (!isNaN(num) && activePoint && onUpdateCoordinate) {
      const mmVal = units === "in" ? num * INCH_TO_MM : num;
      onUpdateCoordinate(mmVal, activePoint.y, activePoint.z);
    }
  };

  const handleYChange = (valStr: string) => {
    const num = parseFloat(valStr);
    if (!isNaN(num) && activePoint && onUpdateCoordinate) {
      const mmVal = units === "in" ? num * INCH_TO_MM : num;
      onUpdateCoordinate(activePoint.x, mmVal, activePoint.z);
    }
  };

  return (
    <div
      id="coordinate-bar"
      className="bg-[#101726]/90 border border-slate-700/60 rounded-xl px-3.5 py-2 shadow-inner flex items-center gap-3 text-xs font-mono select-none shrink-0"
    >
      {/* Datum / Target Indicator */}
      <div className="flex items-center gap-1.5 text-slate-200">
        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_#06b6d4]"></span>
        <span className="font-bold text-cyan-300 tracking-wider text-[11px] whitespace-nowrap">
          {activePoint ? `PT: ${activePoint.id}` : "DATUM REF"}
        </span>
      </div>

      <div className="h-4 w-px bg-slate-700/80"></div>

      {/* X coordinate */}
      <div className="flex items-center gap-1">
        <span className="text-red-400 font-bold text-xs">X:</span>
        {activePoint && onUpdateCoordinate ? (
          <input
            type="number"
            value={Number((displayX * unitFactor).toFixed(2))}
            onChange={(e) => handleXChange(e.target.value)}
            className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2 py-0.5 text-white font-mono focus:border-cyan-400 focus:outline-none text-right font-bold text-xs shadow-sm"
          />
        ) : (
          <span className="text-white font-bold min-w-[3.5rem] text-right">
            {(displayX * unitFactor).toFixed(1)}
          </span>
        )}
        <span className="text-slate-400 text-[10px]">{unitSuffix}</span>
      </div>

      {/* Y coordinate */}
      <div className="flex items-center gap-1">
        <span className="text-emerald-400 font-bold text-xs">Y:</span>
        {activePoint && onUpdateCoordinate ? (
          <input
            type="number"
            value={Number((displayY * unitFactor).toFixed(2))}
            onChange={(e) => handleYChange(e.target.value)}
            className="w-20 bg-slate-900 border border-slate-700 rounded-lg px-2 py-0.5 text-white font-mono focus:border-cyan-400 focus:outline-none text-right font-bold text-xs shadow-sm"
          />
        ) : (
          <span className="text-white font-bold min-w-[3.5rem] text-right">
            {(displayY * unitFactor).toFixed(1)}
          </span>
        )}
        <span className="text-slate-400 text-[10px]">{unitSuffix}</span>
      </div>

      {/* Z coordinate */}
      <div className="flex items-center gap-1">
        <span className="text-blue-400 font-bold text-xs">Z:</span>
        <span className="text-white font-bold min-w-[2.5rem] text-right">
          {(displayZ * unitFactor).toFixed(1)}
        </span>
        <span className="text-slate-400 text-[10px]">{unitSuffix}</span>
      </div>
    </div>
  );
};
