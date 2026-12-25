import React, { useState, useEffect, useMemo } from "react";
import {
  Sparkles,
  RefreshCw,
  Play,
  RotateCcw,
  Volume2,
  Heart,
  Droplet,
  Compass,
  Flame,
  Award,
  Send,
  Sliders,
  CheckCircle2,
} from "lucide-react";
import { useBeeHiveStore, HoneyCell, DivineBee } from "../../state/useBeeHiveStore";
import { useLanguage } from "../../state/useLanguage";
import { ambientAudio } from "../../utils/ambientCompanionAudio";
import { bubbleAudio } from "../../utils/bubbleAudio";

interface BeeHiveProps {
  className?: string;
  compact?: boolean;
}

// Pointy-topped hexagon helper
// Radius R of individual hexagon
const HEX_RADIUS = 34;
const SQRT3 = Math.sqrt(3);

function getHexCenter(q: number, r: number, originX: number, originY: number) {
  const x = originX + HEX_RADIUS * SQRT3 * (q + r / 2);
  const y = originY + HEX_RADIUS * 1.5 * r;
  return { x, y };
}

function getHexPolygonPoints(cx: number, cy: number, radius: number): string {
  const points: string[] = [];
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI / 180) * (60 * i - 30);
    const px = cx + radius * Math.cos(angle);
    const py = cy + radius * Math.sin(angle);
    points.push(`${px.toFixed(1)},${py.toFixed(1)}`);
  }
  return points.join(" ");
}

export const BeeHive: React.FC<BeeHiveProps> = ({ className = "", compact = false }) => {
  const { language } = useLanguage();
  const {
    cells,
    bees,
    storedNectar,
    honeyJars,
    pollenGrains,
    harmonicFrequency,
    isReturning,
    lastReturnedBeeName,
    lastReturnTimestamp,
    lastReturnCellId,
    eventLogs,
    triggerBeeReturn,
    recallAllBees,
    dispatchBee,
    dispatchAllBees,
    harvestHoney,
    tuneHarmonicFrequency,
    pulseCellGlow,
  } = useBeeHiveStore();

  const [selectedCellId, setSelectedCellId] = useState<string>("cell_0_0");
  const [ambientPollenMotes, setAmbientPollenMotes] = useState<
    { id: number; x: number; y: number; size: number; duration: number; delay: number }[]
  >([]);

  // Generate pollen motes
  useEffect(() => {
    const motes = Array.from({ length: 14 }).map((_, i) => ({
      id: i,
      x: 15 + Math.random() * 70,
      y: 10 + Math.random() * 80,
      size: Math.random() * 3 + 2,
      duration: Math.random() * 4 + 4,
      delay: Math.random() * 3,
    }));
    setAmbientPollenMotes(motes);
  }, []);

  // Periodic ambient simulation: every ~18s a foraging bee returns to deposit nectar
  useEffect(() => {
    const interval = setInterval(() => {
      const foragingBees = bees.filter((b) => b.status === "foraging");
      if (foragingBees.length > 0) {
        const randomBee = foragingBees[Math.floor(Math.random() * foragingBees.length)];
        triggerBeeReturn(randomBee.id);
      }
    }, 18000);
    return () => clearInterval(interval);
  }, [bees, triggerBeeReturn]);

  const selectedCell = useMemo(
    () => cells.find((c) => c.id === selectedCellId) || cells[0],
    [cells, selectedCellId]
  );

  const selectedOccupant = useMemo(
    () => bees.find((b) => b.id === selectedCell?.occupantBeeId),
    [bees, selectedCell]
  );

  const originX = 180;
  const originY = 160;

  // Active returning glow highlight state
  const isGlowingActive = isReturning || Date.now() - lastReturnTimestamp < 1400;

  return (
    <div
      id="divine-bee-hive-container"
      className={`relative flex flex-col bg-[#0B140F] text-[#F3F4F6] font-mono select-none overflow-hidden rounded-2xl border border-amber-500/30 shadow-2xl transition-all ${className}`}
    >
      {/* Background Ambience & Soft Hexagonal Glow Radiance */}
      <div
        className={`absolute inset-0 pointer-events-none transition-all duration-700 bg-[radial-gradient(circle_at_50%_40%,_var(--tw-gradient-stops))] ${
          isGlowingActive
            ? "from-amber-400/30 via-yellow-500/15 to-transparent scale-105"
            : "from-amber-500/10 via-emerald-950/20 to-transparent"
        }`}
      />

      {/* Floating Golden Pollen Particles */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        {ambientPollenMotes.map((mote) => (
          <div
            key={mote.id}
            className={`absolute rounded-full bg-amber-300 transition-opacity duration-500 ${
              isGlowingActive ? "opacity-90 shadow-[0_0_8px_#F59E0B]" : "opacity-35"
            }`}
            style={{
              left: `${mote.x}%`,
              top: `${mote.y}%`,
              width: `${mote.size}px`,
              height: `${mote.size}px`,
              animation: `floatPollen ${mote.duration}s ease-in-out infinite alternate`,
              animationDelay: `${mote.delay}s`,
            }}
          />
        ))}
      </div>

      {/* 1. HIVE HEADER & RESONANCE STATUS */}
      <div className="relative z-10 px-4 py-3 bg-gradient-to-r from-[#17251C] via-[#1E2E23] to-[#121E16] border-b border-amber-500/30 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div
            className={`p-2 rounded-xl border transition-all duration-500 ${
              isGlowingActive
                ? "bg-amber-400 text-black border-amber-300 shadow-[0_0_15px_rgba(245,158,11,0.8)] scale-110"
                : "bg-amber-500/20 text-amber-300 border-amber-500/40"
            }`}
          >
            <span className="text-xl">🐝</span>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xs sm:text-sm font-bold tracking-wider text-amber-300 uppercase">
                {language === "es" ? "Colmena Divina de las Abejas" : "The Sacred Divine Bee Hive"}
              </h2>
              {isGlowingActive && (
                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-amber-400 text-black uppercase tracking-widest animate-pulse shadow-md">
                  {language === "es" ? "¡Abejas Regresando!" : "Bees Returning!"}
                </span>
              )}
            </div>
            <p className="text-[10px] text-emerald-300/80">
              {language === "es"
                ? "Eje de néctar, geometría áurea y arquitectura viva"
                : "Central sanctuary of nectar, golden geometry & live craft"}
            </p>
          </div>
        </div>

        {/* Harmonic Resonance Badge */}
        <button
          id="btn-tune-frequency"
          onClick={tuneHarmonicFrequency}
          title={language === "es" ? "Cambiar frecuencia armónica" : "Tune harmonic resonance"}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/40 text-amber-300 hover:text-amber-200 transition-colors text-[11px] font-bold shadow-sm"
        >
          <Volume2 className="w-3.5 h-3.5 text-amber-400" />
          <span>{harmonicFrequency} Hz</span>
          <span className="text-[9px] text-emerald-400/90 font-mono">φ</span>
        </button>
      </div>

      {/* Returning Bee Flash Notice Banner */}
      {lastReturnedBeeName && (
        <div
          className={`relative z-10 px-4 py-1 text-[11px] flex items-center justify-between transition-all duration-500 ${
            isGlowingActive
              ? "bg-amber-500/25 text-amber-200 border-b border-amber-500/40"
              : "bg-emerald-950/40 text-emerald-300/80 border-b border-emerald-800/30"
          }`}
        >
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-400 animate-spin" />
            <span>
              {language === "es"
                ? `✨ Último regreso: ${lastReturnedBeeName} depositó néctar en la colmena`
                : `✨ Latest return: ${lastReturnedBeeName} deposited golden nectar in the comb`}
            </span>
          </div>
          <span className="text-[9px] opacity-75 font-mono">
            {new Date(lastReturnTimestamp || Date.now()).toLocaleTimeString()}
          </span>
        </div>
      )}

      {/* 2. MAIN WORKSPACE: HONEYCOMB GRID CANVAS & TELEMETRY */}
      <div className="relative z-10 p-3.5 space-y-3.5 flex-1 overflow-y-auto custom-scrollbar">
        {/* Telemetry Stats Ribbon */}
        <div className="grid grid-cols-4 gap-2 text-center">
          <div className="p-2 bg-[#0A1A12] border border-amber-500/30 rounded-xl shadow-sm">
            <div className="flex items-center justify-center gap-1 text-[10px] text-amber-400 uppercase font-bold">
              <Droplet className="w-3 h-3 text-amber-400" />
              <span>{language === "es" ? "Néctar" : "Nectar"}</span>
            </div>
            <div className="text-sm sm:text-base font-bold text-amber-200 mt-0.5">
              {storedNectar} <span className="text-[10px] text-amber-400/70">ml</span>
            </div>
          </div>

          <div className="p-2 bg-[#0A1A12] border border-amber-500/30 rounded-xl shadow-sm">
            <div className="flex items-center justify-center gap-1 text-[10px] text-amber-400 uppercase font-bold">
              <span className="text-xs">🍯</span>
              <span>{language === "es" ? "Miel" : "Honey"}</span>
            </div>
            <div className="text-sm sm:text-base font-bold text-amber-300 mt-0.5">
              {honeyJars} <span className="text-[10px] text-amber-400/70">jars</span>
            </div>
          </div>

          <div className="p-2 bg-[#0A1A12] border border-amber-500/30 rounded-xl shadow-sm">
            <div className="flex items-center justify-center gap-1 text-[10px] text-emerald-400 uppercase font-bold">
              <Sparkles className="w-3 h-3 text-yellow-300" />
              <span>{language === "es" ? "Polen" : "Pollen"}</span>
            </div>
            <div className="text-sm sm:text-base font-bold text-slate-100 mt-0.5">
              {pollenGrains} <span className="text-[10px] text-emerald-400/70">grains</span>
            </div>
          </div>

          <div className="p-2 bg-[#0A1A12] border border-amber-500/30 rounded-xl shadow-sm">
            <div className="flex items-center justify-center gap-1 text-[10px] text-emerald-400 uppercase font-bold">
              <Heart className="w-3 h-3 text-red-400" />
              <span>{language === "es" ? "En Colmena" : "In Comb"}</span>
            </div>
            <div className="text-sm sm:text-base font-bold text-emerald-300 mt-0.5">
              {bees.filter((b) => b.status === "in_hive").length} / {bees.length}
            </div>
          </div>
        </div>

        {/* 3. THE HONEYCOMB-LIKE GRID BACKGROUND (INTERACTIVE SVG TESSELLATION) */}
        <div className="relative bg-[#06120B] border border-amber-500/40 rounded-2xl p-2 flex flex-col items-center justify-center overflow-hidden shadow-inner">
          {/* Honeycomb Header Label */}
          <div className="w-full flex items-center justify-between px-3 pt-1 pb-1 text-[10px] uppercase tracking-wider text-amber-300 font-bold border-b border-amber-950/60">
            <div className="flex items-center gap-1.5">
              <Sliders className="w-3 h-3 text-amber-400" />
              <span>{language === "es" ? "Matriz Hexagonal Sagrada" : "Sacred Hexagonal Grid"}</span>
            </div>
            <span className="text-emerald-400/80 font-mono">19 Chambers (R = 2)</span>
          </div>

          {/* SVG Honeycomb Display */}
          <div className="relative w-full max-w-[360px] h-[310px] flex items-center justify-center py-2">
            <svg
              viewBox="0 0 360 320"
              className="w-full h-full filter drop-shadow-md select-none"
            >
              <defs>
                {/* Golden Radial Glow for Returning Bees */}
                <radialGradient id="honeycombCellGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FDE68A" stopOpacity="0.95" />
                  <stop offset="45%" stopColor="#F59E0B" stopOpacity="0.75" />
                  <stop offset="85%" stopColor="#D97706" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#78350F" stopOpacity="0" />
                </radialGradient>

                <radialGradient id="honeycombCoreGlow" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#FFFBEB" stopOpacity="1" />
                  <stop offset="30%" stopColor="#FBBF24" stopOpacity="0.85" />
                  <stop offset="70%" stopColor="#B45309" stopOpacity="0.5" />
                  <stop offset="100%" stopColor="#1C1917" stopOpacity="0.2" />
                </radialGradient>

                {/* Filter for glowing honeycomb borders */}
                <filter id="honeyGlowFilter" x="-25%" y="-25%" width="150%" height="150%">
                  <feGaussianBlur stdDeviation="3.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Dynamic Connecting Ambient Hexagonal Pathways */}
              <g opacity="0.3" stroke="#F59E0B" strokeWidth="1" strokeDasharray="3 3">
                {cells.map((cell) => {
                  const { x, y } = getHexCenter(cell.q, cell.r, originX, originY);
                  return (
                    <line
                      key={`line-${cell.id}`}
                      x1={originX}
                      y1={originY}
                      x2={x}
                      y2={y}
                      strokeOpacity={cell.glowLevel}
                    />
                  );
                })}
              </g>

              {/* Hexagonal Cells */}
              {cells.map((cell) => {
                const { x, y } = getHexCenter(cell.q, cell.r, originX, originY);
                const points = getHexPolygonPoints(x, y, HEX_RADIUS - 1.5);
                const innerPoints = getHexPolygonPoints(x, y, HEX_RADIUS - 5);
                const isSelected = selectedCellId === cell.id;
                const isCore = cell.chamberType === "royal_core";
                const isTargetReturnCell = lastReturnCellId === cell.id && isGlowingActive;

                // Color calculation based on chamber & glowing level
                const strokeColor = isTargetReturnCell
                  ? "#FEF08A"
                  : isSelected
                  ? "#FBBF24"
                  : cell.glowLevel > 0.4
                  ? "#F59E0B"
                  : "#92400E";

                const strokeWidth = isTargetReturnCell ? 2.8 : isSelected ? 2.2 : cell.glowLevel > 0.4 ? 1.8 : 1;

                const baseFill = isCore
                  ? "url(#honeycombCoreGlow)"
                  : cell.glowLevel > 0.5
                  ? "url(#honeycombCellGlow)"
                  : isSelected
                  ? "rgba(245, 158, 11, 0.28)"
                  : `rgba(245, 158, 11, ${0.06 + (cell.nectarLevel / 100) * 0.18 + cell.glowLevel * 0.3})`;

                return (
                  <g
                    key={cell.id}
                    onClick={() => {
                      bubbleAudio.playClick();
                      setSelectedCellId(cell.id);
                      pulseCellGlow(cell.id, 0.9);
                    }}
                    className="cursor-pointer transition-all duration-300 group"
                    filter={cell.glowLevel > 0.4 || isTargetReturnCell ? "url(#honeyGlowFilter)" : undefined}
                  >
                    {/* Outer Hexagon Chamber */}
                    <polygon
                      points={points}
                      fill={baseFill}
                      stroke={strokeColor}
                      strokeWidth={strokeWidth}
                      className="transition-all duration-300 hover:stroke-[#FBBF24] hover:stroke-[2px]"
                    />

                    {/* Inner Chamber Contour */}
                    <polygon
                      points={innerPoints}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth="0.6"
                      strokeOpacity={0.4 + cell.glowLevel * 0.5}
                    />

                    {/* Nectar Fill Ring / Center Glyph */}
                    {isCore ? (
                      <g transform={`translate(${x - 9}, ${y - 9})`}>
                        {/* Golden Sovereign Spoon & Bee Core Emblem */}
                        <circle cx="9" cy="9" r="8" fill="#F59E0B" opacity="0.3" />
                        <path
                          d="M9 2 C 7 2 6 4 6 6 C 6 8 8 9 9 10 L 9 15 L 10 15 L 10 10 C 11 9 13 8 13 6 C 13 4 11 2 9 2 Z"
                          fill="#FEF08A"
                          stroke="#78350F"
                          strokeWidth="0.6"
                        />
                      </g>
                    ) : (
                      <text
                        x={x}
                        y={y + 3.5}
                        textAnchor="middle"
                        fontSize="10"
                        fill={cell.glowLevel > 0.4 ? "#FEF08A" : "#FBBF24"}
                        opacity={0.85}
                        className="font-mono font-bold select-none pointer-events-none"
                      >
                        {cell.occupantBeeId ? "🐝" : cell.chamberType === "nectar_vault" ? "🍯" : cell.chamberType === "pollen_store" ? "🌸" : cell.chamberType === "wax_architecture" ? "📐" : "✨"}
                      </text>
                    )}

                    {/* Chamber mini-id label */}
                    <text
                      x={x}
                      y={y + 16}
                      textAnchor="middle"
                      fontSize="7"
                      fill="#D97706"
                      opacity="0.8"
                      className="font-mono select-none pointer-events-none"
                    >
                      {cell.nectarLevel}%
                    </text>
                  </g>
                );
              })}
            </svg>

            {/* Glowing return ripple overlay effect */}
            {isGlowingActive && (
              <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                <div className="w-24 h-24 rounded-full border-2 border-amber-400/80 animate-ping opacity-60" />
                <div className="absolute w-44 h-44 rounded-full border border-yellow-300/60 animate-pulse opacity-40" />
              </div>
            )}
          </div>

          {/* Selected Cell Detail Drawer */}
          <div className="w-full bg-[#0B1B12] p-2.5 rounded-xl border border-amber-500/30 flex items-center justify-between text-xs mt-1">
            <div className="flex items-center gap-2">
              <span className="text-base">
                {selectedCell.chamberType === "royal_core"
                  ? "👑"
                  : selectedCell.chamberType === "nectar_vault"
                  ? "🍯"
                  : selectedCell.chamberType === "pollen_store"
                  ? "🌸"
                  : selectedCell.chamberType === "wax_architecture"
                  ? "📐"
                  : "✨"}
              </span>
              <div>
                <div className="font-bold text-amber-200">
                  {language === "es" ? selectedCell.nameEs : selectedCell.nameEn}
                </div>
                <div className="text-[10px] text-emerald-400/80 flex items-center gap-2">
                  <span>
                    {language === "es" ? "Néctar:" : "Nectar:"} {selectedCell.nectarLevel}%
                  </span>
                  <span>•</span>
                  <span>
                    {selectedOccupant
                      ? language === "es"
                        ? `Ocupante: ${selectedOccupant.nameEs}`
                        : `Resident: ${selectedOccupant.nameEn}`
                      : language === "es"
                      ? "Cámara Disponible"
                      : "Chamber Open"}
                  </span>
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                bubbleAudio.playClick();
                pulseCellGlow(selectedCell.id, 1.0);
              }}
              className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 transition-colors"
            >
              {language === "es" ? "Resonar" : "Resonate"}
            </button>
          </div>
        </div>

        {/* 4. DIVINE BEE ROSTER & ACTIVITY TRACKER */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-bold text-emerald-400 uppercase tracking-wider">
            <div className="flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-400" />
              <span>{language === "es" ? "Abejas Obreras en Servicio" : "Active Divine Worker Bees"}</span>
            </div>
            <span className="text-[9px] text-amber-400/80 font-mono">4 Sacred Pillars</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {bees.map((bee) => {
              const isInHive = bee.status === "in_hive";
              const isBeeReturning = bee.status === "returning";

              return (
                <div
                  key={bee.id}
                  className={`p-2.5 rounded-xl border transition-all ${
                    isBeeReturning
                      ? "bg-amber-950/60 border-amber-400 shadow-[0_0_12px_rgba(245,158,11,0.5)] scale-[1.02]"
                      : isInHive
                      ? "bg-[#061B12] border-emerald-500/30 hover:border-amber-500/40"
                      : "bg-[#111C15] border-slate-700/50"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <div
                        className="w-7 h-7 rounded-lg flex items-center justify-center text-sm shadow-md"
                        style={{ backgroundColor: `${bee.auraColor}33`, border: `1px solid ${bee.auraColor}` }}
                      >
                        🐝
                      </div>
                      <div>
                        <div className="font-bold text-slate-100 text-xs flex items-center gap-1">
                          <span>{language === "es" ? bee.nameEs : bee.nameEn}</span>
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: bee.auraColor }}
                            title={bee.domain}
                          />
                        </div>
                        <div className="text-[9px] text-amber-300/80 truncate max-w-[150px]">
                          {language === "es" ? bee.titleEs : bee.titleEn}
                        </div>
                      </div>
                    </div>

                    {/* Status Pill */}
                    <span
                      className={`text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider ${
                        isBeeReturning
                          ? "bg-amber-400 text-black animate-pulse"
                          : isInHive
                          ? "bg-emerald-900/60 text-emerald-300 border border-emerald-600/40"
                          : "bg-blue-950/60 text-blue-300 border border-blue-600/40"
                      }`}
                    >
                      {isBeeReturning
                        ? language === "es"
                          ? "Regresando ✨"
                          : "Returning ✨"
                        : isInHive
                        ? language === "es"
                          ? "En Colmena"
                          : "In Hive"
                        : language === "es"
                        ? "En Vuelo"
                        : "Foraging"}
                    </span>
                  </div>

                  <div className="mt-2 text-[10px] text-slate-300/80 leading-tight">
                    {language === "es" ? bee.roleEs : bee.roleEn}
                  </div>

                  {/* Actions for this Bee */}
                  <div className="mt-2 pt-2 border-t border-emerald-900/40 flex items-center justify-between">
                    <div className="text-[9px] text-amber-400/90 font-mono">
                      {isInHive ? "Pouch: Rested" : "Pouch: Carrying Nectar"}
                    </div>

                    {isInHive ? (
                      <button
                        onClick={() => dispatchBee(bee.id)}
                        className="px-2 py-0.5 rounded text-[9px] font-bold bg-blue-900/40 hover:bg-blue-800/60 text-blue-300 border border-blue-600/30 transition-colors flex items-center gap-1"
                      >
                        <Send className="w-2.5 h-2.5" />
                        <span>{language === "es" ? "Volar" : "Forage"}</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => triggerBeeReturn(bee.id)}
                        disabled={isBeeReturning}
                        className="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-500/20 hover:bg-amber-500/40 text-amber-300 border border-amber-500/40 transition-colors flex items-center gap-1"
                      >
                        <RotateCcw className="w-2.5 h-2.5" />
                        <span>{language === "es" ? "Regresar" : "Recall"}</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 5. INTERACTIVE HIVE COMMAND ACTIONS */}
        <div className="p-3 bg-[#061A13] border border-amber-500/30 rounded-xl space-y-2">
          <div className="text-[10px] font-bold text-amber-400 uppercase tracking-wider flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              {language === "es" ? "Comandos del Santuario de la Colmena" : "Hive Sanctuary Actions"}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
            {/* Recall All Bees Button (Prominent return trigger with honeycomb glow!) */}
            <button
              id="btn-recall-all-bees"
              onClick={recallAllBees}
              className="p-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-yellow-600 hover:from-amber-500 hover:to-yellow-500 text-black font-bold text-xs shadow-lg flex items-center justify-center gap-2 transition-all hover:scale-[1.02]"
              title={
                language === "es"
                  ? "Las abejas regresan e iluminan el panal con su néctar"
                  : "All worker bees return and ignite the honeycomb in warm golden glow"
              }
            >
              <RotateCcw className="w-3.5 h-3.5 text-black" />
              <span>{language === "es" ? "Regresar Abejas" : "Recall All to Comb"}</span>
            </button>

            {/* Dispatch All Bees Button */}
            <button
              id="btn-dispatch-all-bees"
              onClick={dispatchAllBees}
              className="p-2.5 rounded-xl bg-emerald-800/60 hover:bg-emerald-700/80 text-emerald-100 font-bold text-xs border border-emerald-600/40 shadow flex items-center justify-center gap-2 transition-colors"
            >
              <Send className="w-3.5 h-3.5 text-emerald-300" />
              <span>{language === "es" ? "Enviar al Vuelo" : "Dispatch Foraging"}</span>
            </button>

            {/* Harvest Honey */}
            <button
              id="btn-harvest-honey"
              onClick={harvestHoney}
              disabled={storedNectar < 60}
              className={`p-2.5 rounded-xl font-bold text-xs border shadow flex items-center justify-center gap-2 transition-colors ${
                storedNectar >= 60
                  ? "bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/40"
                  : "bg-slate-800/40 text-slate-500 border-slate-700/40 cursor-not-allowed"
              }`}
            >
              <span className="text-sm">🍯</span>
              <span>{language === "es" ? "Cosechar Miel" : "Harvest Honey"}</span>
            </button>
          </div>
        </div>

        {/* 6. RECENT HIVE ACTIVITY LOG */}
        <div className="p-2.5 bg-[#05140E] border border-emerald-900/60 rounded-xl space-y-1 text-[10px]">
          <div className="font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5 pb-1 border-b border-emerald-950">
            <CheckCircle2 className="w-3 h-3 text-amber-400" />
            <span>{language === "es" ? "Crónica de la Colmena" : "Hive Activity Chronicle"}</span>
          </div>
          <div className="space-y-1 font-mono text-slate-300/85">
            {eventLogs.slice(0, 3).map((log, i) => (
              <div key={i} className="truncate">
                {log}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default BeeHive;
