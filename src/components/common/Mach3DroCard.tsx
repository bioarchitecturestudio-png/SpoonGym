import React, { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Crosshair,
  Gauge,
  RotateCcw,
  ShieldAlert,
  X,
} from "lucide-react";
import {
  GcodeMove,
  GcodeProgram,
  GcodeQualityGrade,
} from "../../analysis/gcodeToolpathEngine";
import {
  GcodeCollisionEvent,
  GcodeCollisionReport,
} from "../../analysis/gcodeVerificationEngine";
import { useLanguage } from "../../state/useLanguage";

interface Mach3DroCardProps {
  program: GcodeProgram;
  activeMove: GcodeMove | undefined;
  activeLayerIndex: number;
  layerTraceEnabled: boolean;
  feedOverridePct: number;
  collisionReport: GcodeCollisionReport | null;
  showCollisionMarkers: boolean;
  isLightStage: boolean;
  isWarmMineral: boolean;
  isImported: boolean;
  bottomOffsetClass: string;
  onChangeFeedOverride: (pct: number) => void;
  onToggleCollisionMarkers: () => void;
  onJumpToCollision: (ev: GcodeCollisionEvent) => void;
  onClose: () => void;
}

const QUALITY_DOT: Record<GcodeQualityGrade, string> = {
  fine: "#10b981",
  optimal: "#0284c7",
  heavy: "#f59e0b",
  risk: "#ef4444",
  rapid: "#94a3b8",
};

export const Mach3DroCard: React.FC<Mach3DroCardProps> = ({
  program,
  activeMove,
  activeLayerIndex,
  layerTraceEnabled,
  feedOverridePct,
  collisionReport,
  showCollisionMarkers,
  isLightStage,
  isWarmMineral,
  isImported,
  bottomOffsetClass,
  onChangeFeedOverride,
  onToggleCollisionMarkers,
  onJumpToCollision,
  onClose,
}) => {
  const { language } = useLanguage();
  const isEs = language === "es";
  const [zeroOffset, setZeroOffset] = useState({ x: 0, y: 0, z: 0 });
  const [showHitsList, setShowHitsList] = useState(false);

  const curX = (activeMove?.cncX ?? 0) - zeroOffset.x;
  const curY = (activeMove?.cncY ?? 0) - zeroOffset.y;
  const curZ = (activeMove?.cncZ ?? program.safeZMm) - zeroOffset.z;
  const hasZero = zeroOffset.x !== 0 || zeroOffset.y !== 0 || zeroOffset.z !== 0;

  const panelCls = isLightStage
    ? isWarmMineral
      ? "bg-[#f8f5f2]/94 border border-[#3b312d]/8 text-[#2d2522] shadow-[0_10px_28px_rgba(59,49,45,0.08)]"
      : "bg-white/92 border border-slate-900/8 text-slate-900 shadow-[0_10px_28px_rgba(15,23,42,0.07)]"
    : "bg-[#0d1524]/92 border border-white/12 text-white shadow-[0_14px_38px_rgba(0,0,0,0.44)]";

  const muted = isLightStage
    ? isWarmMineral
      ? "text-[#7a6b63]"
      : "text-slate-500"
    : "text-slate-300/75";

  const axisBoxCls = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d]/[0.045] border-transparent"
      : "bg-slate-900/[0.035] border-transparent"
    : "bg-white/[0.06] border-transparent";

  const chipOff = isLightStage
    ? isWarmMineral
      ? "bg-[#3b312d]/[0.045] border-transparent text-[#5e514b] hover:text-[#2d2522] hover:bg-[#3b312d]/[0.09]"
      : "bg-slate-900/[0.04] border-transparent text-slate-600 hover:text-slate-950 hover:bg-slate-900/[0.08]"
    : "bg-white/[0.06] border-transparent text-slate-200 hover:text-white hover:bg-white/[0.12]";

  const totalHits = collisionReport
    ? collisionReport.errorCount + collisionReport.warningCount
    : 0;
  const activeLayer =
    program.layers[Math.max(0, Math.min(program.layers.length - 1, activeLayerIndex))];

  return (
    <aside
      aria-label="Mach3 Digital Readout Console"
      className={`fixed left-3 ${bottomOffsetClass} z-20 w-[258px] max-w-[calc(100vw-1.5rem)] rounded-xl font-mono overflow-hidden transition-all ${panelCls}`}
    >
      {/* Header */}
      <div className="px-3 pt-2.5 pb-1 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Gauge className="w-3.5 h-3.5 shrink-0 opacity-80" />
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] whitespace-nowrap">
            {program.postProcessor === "mach3" ? "Mach3 DRO" : `${program.postProcessor.toUpperCase()} DRO`}
          </span>
          {isImported && (
            <span className={`text-[8px] font-bold uppercase px-1 rounded border ${chipOff}`}>
              File
            </span>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={() =>
              hasZero
                ? setZeroOffset({ x: 0, y: 0, z: 0 })
                : setZeroOffset({
                    x: activeMove?.cncX ?? 0,
                    y: activeMove?.cncY ?? 0,
                    z: activeMove?.cncZ ?? program.safeZMm,
                  })
            }
            className={`px-1.5 py-0.5 rounded border text-[8px] font-bold uppercase flex items-center gap-0.5 transition-colors whitespace-nowrap ${chipOff}`}
            title={hasZero ? "Restore G54 machine zero" : "Temporarily zero DRO display at current position"}
          >
            {hasZero ? <RotateCcw className="w-2.5 h-2.5" /> : <Crosshair className="w-2.5 h-2.5" />}
            <span>{hasZero ? "G54" : isEs ? "Cero" : "Zero"}</span>
          </button>
          <button
            onClick={onClose}
            className={`p-0.5 rounded transition-colors ${isLightStage ? "hover:bg-black/8" : "hover:bg-white/12"}`}
            title="Hide DRO card"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      </div>

      {/* X / Y / Z Axis Readouts */}
      <div className="px-2.5 py-2 space-y-1">
        {(
          [
            { axis: "X", val: curX, color: "#ef4444" },
            { axis: "Y", val: curY, color: "#10b981" },
            { axis: "Z", val: curZ, color: "#3b82f6" },
          ] as const
        ).map((row) => (
          <div
            key={row.axis}
            className={`flex items-center justify-between px-2 py-1 rounded border tabular-nums ${axisBoxCls}`}
          >
            <span className="text-[10px] font-bold flex items-center gap-1.5">
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ backgroundColor: row.color }}
              />
              {row.axis}
            </span>
            <span className="text-[13px] font-bold tracking-tight leading-none">
              {row.val >= 0 ? "+" : ""}
              {row.val.toFixed(2)}
              <span className={`text-[8px] font-normal ml-1 ${muted}`}>mm</span>
            </span>
          </div>
        ))}
      </div>

      {/* Feed / Spindle / Block / Layer Telemetry */}
      <div className="px-3 py-1.5 grid grid-cols-2 gap-x-2 gap-y-1 text-[8.5px] tabular-nums">
        <div className="flex justify-between">
          <span className={muted}>{isEs ? "AVANCE" : "FEED"}</span>
          <span className="font-bold">
            {activeMove ? Math.round(activeMove.feedMmMin) : 0}
          </span>
        </div>
        <div className="flex justify-between">
          <span className={muted}>RPM</span>
          <span className="font-bold">S{program.rpm}</span>
        </div>
        <div className="flex justify-between">
          <span className={muted}>{isEs ? "BLOQUE" : "BLOCK"}</span>
          <span className="font-bold">
            N{activeMove ? activeMove.lineNo * 10 : 0}
          </span>
        </div>
        <div className="flex justify-between">
          <span className={muted}>{isEs ? "CAPA" : "LAYER"}</span>
          <span className="font-bold">
            {layerTraceEnabled && activeLayer
              ? `L${activeLayer.index + 1}/${program.layers.length}`
              : activeMove?.pass.toUpperCase() || "—"}
          </span>
        </div>
        <div className="flex justify-between">
          <span className={muted}>{isEs ? "VIRUTA" : "CHIP"}</span>
          <span className="font-bold">
            {activeMove && activeMove.kind !== "rapid"
              ? `${activeMove.chiploadMm.toFixed(3)}`
              : "G0"}
          </span>
        </div>
        <div className="flex justify-between items-center">
          <span className={muted}>{isEs ? "CALID" : "QUAL"}</span>
          <span className="inline-flex items-center gap-1 font-bold uppercase">
            <span
              className="w-1.5 h-1.5 rounded-full"
              style={{
                backgroundColor:
                  QUALITY_DOT[activeMove?.qualityGrade || "rapid"],
              }}
            />
            {activeMove?.qualityGrade || "rapid"}
          </span>
        </div>
      </div>

      {/* Live Feed-Rate Override (FRO) */}
      <div className="px-3 py-1.5 space-y-1">
        <div className="flex items-center justify-between text-[8.5px] tabular-nums">
          <span className={`font-bold uppercase ${muted}`}>
            {isEs ? "Anulación Avance" : "Feed Override"}
          </span>
          <div className="flex items-center gap-1.5">
            <span className="font-bold">{feedOverridePct}%</span>
            {feedOverridePct !== 100 && (
              <button
                onClick={() => onChangeFeedOverride(100)}
                className={`text-[7.5px] font-bold uppercase px-1 rounded border ${chipOff}`}
              >
                100%
              </button>
            )}
          </div>
        </div>
        <input
          type="range"
          min={50}
          max={150}
          step={5}
          value={feedOverridePct}
          onChange={(e) => onChangeFeedOverride(parseInt(e.target.value, 10))}
          className={`w-full h-1 cursor-pointer ${
            isWarmMineral ? "accent-[#8a5f52]" : isLightStage ? "accent-slate-900" : "accent-emerald-400"
          }`}
          aria-label="Live feed-rate override percentage"
        />
        <div className={`flex justify-between text-[7.5px] tabular-nums ${muted}`}>
          <span>50%</span>
          <span>Est {program.estMinutes} min</span>
          <span>150%</span>
        </div>
      </div>

      {/* Collision Verification Summary */}
      {collisionReport && (
        <div className="px-3 py-1.5 space-y-1.5">
          <div className="flex items-center justify-between gap-1">
            <button
              onClick={() => totalHits > 0 && setShowHitsList((v) => !v)}
              className={`flex items-center gap-1 text-[8.5px] font-bold uppercase whitespace-nowrap ${
                collisionReport.errorCount > 0
                  ? "text-red-500"
                  : collisionReport.warningCount > 0
                  ? "text-amber-500"
                  : "text-emerald-500"
              }`}
            >
              {collisionReport.errorCount > 0 ? (
                <ShieldAlert className="w-3 h-3 shrink-0" />
              ) : collisionReport.warningCount > 0 ? (
                <AlertTriangle className="w-3 h-3 shrink-0" />
              ) : (
                <CheckCircle2 className="w-3 h-3 shrink-0" />
              )}
              <span>
                {totalHits === 0
                  ? isEs
                    ? "Libre · Sin choques"
                    : "Clear · No Hits"
                  : isEs
                  ? `${totalHits} Choque${totalHits === 1 ? "" : "s"}`
                  : `${totalHits} Hit${totalHits === 1 ? "" : "s"}`}
              </span>
            </button>
            <button
              onClick={onToggleCollisionMarkers}
              className={`px-1.5 py-0.5 rounded border text-[7.5px] font-bold uppercase transition-colors whitespace-nowrap ${
                showCollisionMarkers
                  ? isLightStage
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-white text-slate-950 border-white"
                  : chipOff
              }`}
              title={isEs ? "Mostrar/ocultar balizas de colisión 3D" : "Toggle 3D collision warning beacons on the stock"}
            >
              {isEs ? "Balizas" : "Beacons"}
            </button>
          </div>

          {(totalHits > 0 || collisionReport.minScrewClearanceMm !== null) && (
            <div className="flex flex-wrap gap-1 text-[7.5px] tabular-nums font-bold uppercase">
              {collisionReport.clampHits > 0 && (
                <span className="px-1 rounded bg-red-500/15 text-red-500 border border-red-500/30">
                  L-Clamp {collisionReport.clampHits}
                </span>
              )}
              {collisionReport.screwHits > 0 && (
                <span className="px-1 rounded bg-red-500/20 text-red-400 border border-red-500/40">
                  Screw {collisionReport.screwHits}
                </span>
              )}
              {collisionReport.bowlScrewHits > 0 && (
                <span className="px-1 rounded bg-rose-600/25 text-rose-300 border border-rose-500/50">
                  Bowl×Screw {collisionReport.bowlScrewHits}
                </span>
              )}
              {collisionReport.floorHits > 0 && (
                <span className="px-1 rounded bg-red-500/15 text-red-500 border border-red-500/30">
                  Floor {collisionReport.floorHits}
                </span>
              )}
              {collisionReport.gouges > 0 && (
                <span className="px-1 rounded bg-red-500/15 text-red-500 border border-red-500/30">
                  Gouge {collisionReport.gouges}
                </span>
              )}
              {collisionReport.rapidStrikes > 0 && (
                <span className="px-1 rounded bg-amber-500/15 text-amber-500 border border-amber-500/30">
                  Rapid {collisionReport.rapidStrikes}
                </span>
              )}
              {collisionReport.minScrewClearanceMm !== null && (
                <span
                  className={`px-1 rounded border ${
                    collisionReport.minScrewClearanceMm > 0
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                      : "bg-red-500/20 text-red-400 border-red-500/40"
                  }`}
                >
                  {collisionReport.minScrewClearanceMm > 0
                    ? `Clr +${collisionReport.minScrewClearanceMm.toFixed(1)}mm`
                    : `Overlap ${collisionReport.minScrewClearanceMm.toFixed(1)}mm`}
                </span>
              )}
            </div>
          )}

          {showHitsList && collisionReport.events.length > 0 && (
            <div className="max-h-28 overflow-y-auto space-y-0.5 pt-0.5">
              {collisionReport.events.slice(0, 20).map((ev) => (
                <button
                  key={ev.id}
                  onClick={() => onJumpToCollision(ev)}
                  className={`w-full text-left px-1.5 py-0.5 rounded text-[8px] truncate transition-colors ${
                    isLightStage ? "hover:bg-black/8" : "hover:bg-white/10"
                  } ${ev.severity === "error" ? "text-red-500" : "text-amber-500"}`}
                  title={ev.message}
                >
                  {ev.message}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Keyboard Hint Footer */}
      <div className={`px-3 pb-2.5 pt-1 text-[7.5px] text-center ${muted}`}>
        {isEs
          ? "Espacio Play · ←/→ Mover · [ / ] Capa · F Ajustar"
          : "Space Run · ←/→ Move · [ / ] Layer · F Fit"}
      </div>
    </aside>
  );
};
