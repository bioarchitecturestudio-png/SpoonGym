import React, { useState, useEffect } from "react";
import {
  Sparkles,
  Trophy,
  Activity,
  Plus,
  Heart,
  RefreshCw,
  Hammer,
  Wrench,
  Flame,
  Compass,
  Droplet,
  Home,
  CheckCircle2,
  Zap,
  ChevronUp,
  Trash2,
  Sliders,
  Cpu,
} from "lucide-react";
import { bubbleAudio } from "../../utils/bubbleAudio";
import { useLanguage } from "../../state/useLanguage";
import { useHabitatStore } from "../../state/useHabitatStore";
import { HabitatType } from "./gnomeTypes";
import { BeeHive } from "./BeeHive";

interface SpoonSanctuaryWindowProps {
  onSpawnGnome: () => void;
}

const CRAFT_METRICS_EN = [
  { label: "Grain Alignment", value: "98.4%", desc: "Continuous fiber orientation prevents torque shear" },
  { label: "Golden Ratio Φ", value: "1.618", desc: "Harmonic bowl-to-handle balance distribution" },
  { label: "Section Modulus", value: "14.8 cm³", desc: "Optimal neck bending resistance under culinary load" },
  { label: "Surface Finish", value: "G2 C2", desc: "Curvature-continuous Bézier spline transitions" },
];

const CRAFT_METRICS_ES = [
  { label: "Alineación de Veta", value: "98.4%", desc: "Orientación continua de fibras que disipa tensión" },
  { label: "Proporción Áurea Φ", value: "1.618", desc: "Distribución armónica entre cuenco y mango" },
  { label: "Módulo de Sección", value: "14.8 cm³", desc: "Resistencia a flexión óptima para uso culinario" },
  { label: "Acabado de Superficie", value: "G2 C2", desc: "Transiciones Bézier continuas en curvatura" },
];

const TELEMETRY_LINES_EN = [
  "[CAD Kernel] Parametric Bézier splines evaluated in <1.2ms",
  "[Toolpath] 3-axis CNC ball-end roughing path validated",
  "[Material] Hardwood density modulus: 0.68 g/cm³ calibrated",
  "[Ergonomics] Center-of-gravity aligned to primary grip quadrant",
  "[Surface] C2 curvature continuity verified across neck transition",
];

const TELEMETRY_LINES_ES = [
  "[Núcleo CAD] Splines Bézier paramétricas evaluadas en <1.2ms",
  "[Mecanizado] Trayectoria de desbaste CNC de 3 ejes validada",
  "[Material] Módulo de densidad de madera noble: 0.68 g/cm³ calibrado",
  "[Ergonomía] Centro de gravedad alineado al cuadrante de agarre principal",
  "[Superficie] Continuidad de curvatura C2 verificada en transición del cuello",
];

export const SpoonSanctuaryWindow: React.FC<SpoonSanctuaryWindowProps> = ({ onSpawnGnome }) => {
  const { language } = useLanguage();
  const [activeTab, setActiveTab] = useState<"hive" | "altar" | "habitats">("hive");
  const [benchmarkIndex, setBenchmarkIndex] = useState(0);
  const [isCalibrating, setIsCalibrating] = useState(false);

  const {
    habitats,
    addHabitat,
    removeHabitat,
    upgradeHabitat,
    triggerHabitatWork,
    autonomousGnomesEnabled,
    toggleAutonomous,
    totalWoodCraftedMm,
    totalSteamCycles,
    totalOilPolishes,
    artisanInspirations,
  } = useHabitatStore();

  const [chatLog, setChatLog] = useState<string[]>(() =>
    language === "es"
      ? [
          "[Núcleo CAD] Perfil Bézier paramétrico inicializado con continuidad C2",
          "[Telemetría] Módulo de sección verificado: 14.8 cm³ a lo largo de la veta",
          "[Trayectoria] Envolventes de mecanizado CNC de 3 ejes validadas",
        ]
      : [
          "[CAD Kernel] Parametric Bézier profile initialized with C2 continuity",
          "[Telemetry] Section modulus verified: 14.8 cm³ along grain axis",
          "[Toolpath] 3-axis CNC clearance envelopes validated",
        ]
  );

  // Periodic telemetry status log
  useEffect(() => {
    const timer = setInterval(() => {
      const list = language === "es" ? TELEMETRY_LINES_ES : TELEMETRY_LINES_EN;
      const randomLine = list[Math.floor(Math.random() * list.length)];
      setChatLog((prev) => [...prev.slice(-4), randomLine]);
    }, 8000);
    return () => clearInterval(timer);
  }, [language]);

  const handleCalibrate = () => {
    setIsCalibrating(true);
    bubbleAudio.playSacredFanfare();

    const calMsg =
      language === "es"
        ? `⚡ [Calibración] Proporciones maestras verificadas (Φ = 1.618)`
        : `⚡ [Calibration] Master proportions verified (Φ = 1.618)`;

    setChatLog((prev) => [...prev.slice(-4), calMsg]);
    setTimeout(() => setIsCalibrating(false), 1200);
  };

  const handleBuildSpecificHabitat = (type: HabitatType) => {
    const screenW = typeof window !== "undefined" ? window.innerWidth : 1280;
    const x = Math.round(150 + Math.random() * (screenW - 400));
    const y = 110;
    addHabitat({
      type,
      x,
      y,
      constructionProgress: 20,
    });
  };

  const metrics = language === "es" ? CRAFT_METRICS_ES : CRAFT_METRICS_EN;

  return (
    <div
      id="spoon-sanctuary-palette"
      className="flex flex-col space-y-3 select-none text-slate-100 font-sans"
    >
      {/* Tab Controls: Modern and Professional */}
      <div className="flex items-center gap-1.5 p-1 bg-[#061C14] rounded-xl border border-emerald-500/30">
        <button
          onClick={() => {
            bubbleAudio.playClick();
            setActiveTab("hive");
          }}
          className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === "hive"
              ? "bg-amber-500 text-black shadow font-extrabold"
              : "text-emerald-300 hover:text-white"
          }`}
        >
          <span className="text-sm">🐝</span>
          <span>{language === "es" ? "Colmena CAD" : "CAD Beehive"}</span>
        </button>

        <button
          onClick={() => {
            bubbleAudio.playClick();
            setActiveTab("altar");
          }}
          className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === "altar"
              ? "bg-emerald-600 text-white shadow"
              : "text-emerald-300 hover:text-white"
          }`}
        >
          <Trophy className="w-3.5 h-3.5 text-amber-300" />
          <span>{language === "es" ? "Patrón Maestro" : "Master Benchmark"}</span>
        </button>

        <button
          onClick={() => {
            bubbleAudio.playClick();
            setActiveTab("habitats");
          }}
          className={`flex-1 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center justify-center gap-1.5 ${
            activeTab === "habitats"
              ? "bg-emerald-600 text-white shadow"
              : "text-emerald-300 hover:text-white"
          }`}
        >
          <Home className="w-3.5 h-3.5 text-amber-300" />
          <span>{language === "es" ? "Estaciones" : "Stations"}</span>
          <span className="text-[10px] bg-amber-400 text-black px-1.5 py-0.2 rounded-full font-bold">
            {habitats.length}
          </span>
        </button>
      </div>

      {activeTab === "hive" && <BeeHive />}

      {activeTab === "altar" && (
        <>
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-[#1B382B] to-[#0D281E] border border-[#2E7D32]/50 rounded-xl p-3 flex items-center justify-between shadow-lg">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-lg bg-amber-500/20 text-amber-400 border border-amber-500/30">
                <Trophy className="w-4 h-4" />
              </div>
              <div>
                <div className="text-xs font-bold tracking-wider uppercase text-amber-300">
                  {language === "es" ? "Geometría Maestra de Referencia" : "Master Geometric Benchmark"}
                </div>
                <div className="text-[10px] text-emerald-300/80">
                  {language === "es"
                    ? "Calibración armónica y especificaciones estructurales"
                    : "Harmonic calibration & structural specifications"}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 bg-[#061C14] px-2.5 py-1 rounded-full border border-emerald-500/30 text-amber-300 text-[10px] font-bold">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              <span>Φ 1.618</span>
            </div>
          </div>

          {/* Master 3D Rotating Spoon Specimen */}
          <div className="relative h-44 bg-gradient-to-b from-[#061A13] via-[#0B2E21] to-[#04140E] border border-emerald-500/30 rounded-xl overflow-hidden flex flex-col items-center justify-center p-3 shadow-inner">
            <div
              className={`absolute inset-0 pointer-events-none transition-opacity duration-700 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-amber-400/25 via-emerald-400/10 to-transparent ${
                isCalibrating ? "opacity-100 scale-110" : "opacity-30"
              }`}
            />

            {/* Specimen Render */}
            <div className="relative z-10 flex flex-col items-center">
              <div>
                <svg width="80" height="100" viewBox="0 0 80 100" className="drop-shadow-[0_8px_16px_rgba(245,158,11,0.5)]">
                  <ellipse cx="40" cy="85" rx="30" ry="8" fill="#1B382B" stroke="#2E7D32" strokeWidth="1" />
                  <ellipse cx="40" cy="82" rx="24" ry="6" fill="#2E7D32" />

                  <g
                    transform={`rotate(${Math.sin(Date.now() / 800) * 8} 40 45)`}
                    className="transition-transform duration-300"
                  >
                    <rect x="38" y="24" width="4.5" height="52" rx="2.2" fill="#D97706" stroke="#78350F" strokeWidth="1" />
                    <line x1="40" y1="28" x2="40" y2="70" stroke="#FBBF24" strokeWidth="1.2" strokeLinecap="round" />

                    <ellipse cx="40.2" cy="18" rx="14" ry="11" fill="#F59E0B" stroke="#78350F" strokeWidth="1.2" />
                    <ellipse cx="40.2" cy="17" rx="11" ry="8" fill="#FEF3C7" opacity="0.85" />
                    <ellipse cx="38" cy="15" rx="6" ry="3.5" fill="#FBBF24" opacity="0.6" />
                    <circle cx="36" cy="13" r="1.5" fill="#FFFFFF" className="animate-ping" />
                  </g>
                </svg>
              </div>

              <div className="text-[11px] font-bold text-amber-300 uppercase tracking-widest mt-1">
                BioArchitecture Model 01
              </div>
              <div className="text-[9px] text-emerald-300/80 text-center max-w-xs px-2">
                {language === "es"
                  ? "Topología ergonómica optimizada para contacto culinario y fabricación 5-ejes"
                  : "Ergonomic topology optimized for culinary contact and 5-axis fabrication"}
              </div>
            </div>

            {/* Action Button */}
            <button
              id="btn-praise-spoon"
              onClick={handleCalibrate}
              disabled={isCalibrating}
              className={`absolute bottom-2.5 z-20 px-4 py-1.5 rounded-full font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-all shadow-lg ${
                isCalibrating
                  ? "bg-amber-400 text-black scale-105"
                  : "bg-emerald-600 hover:bg-amber-400 hover:text-black text-white border border-emerald-400/40"
              }`}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{isCalibrating ? (language === "es" ? "Calibrando..." : "Calibrating...") : (language === "es" ? "Calibrar Muestra" : "Calibrate Specimen")}</span>
            </button>
          </div>

          {/* Technical Quality & Engineering Metrics */}
          <div className="p-3 bg-[#061A13] border border-emerald-500/30 rounded-xl space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold text-emerald-400 uppercase tracking-wider border-b border-emerald-900/60 pb-1.5">
              <div className="flex items-center gap-1.5">
                <Activity className="w-3.5 h-3.5 text-amber-400" />
                <span>{language === "es" ? "Telemetría de Fabricación" : "Fabrication Telemetry"}</span>
              </div>
              <span className="text-[9px] font-mono text-emerald-300">ISO 9001 / CAM Ready</span>
            </div>

            <div className="grid grid-cols-2 gap-2 pt-1">
              {metrics.map((m, idx) => (
                <div key={idx} className="p-2 rounded-lg bg-emerald-950/40 border border-emerald-800/40">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] text-slate-300 font-medium">{m.label}</span>
                    <span className="text-xs font-mono font-bold text-amber-300">{m.value}</span>
                  </div>
                  <div className="text-[9px] text-emerald-400/70 mt-0.5 leading-tight">{m.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {activeTab === "habitats" && (
        /* WORKSTATIONS TAB */
        <div className="space-y-3">
          {/* Habitat Craft Statistics */}
          <div className="grid grid-cols-2 gap-2">
            <div className="p-2.5 bg-[#061A13] border border-emerald-500/30 rounded-xl">
              <div className="flex items-center gap-1 text-[10px] text-emerald-400 uppercase font-bold">
                <Wrench className="w-3 h-3 text-amber-400" />
                <span>{language === "es" ? "Madera Tallada" : "Timber Whittled"}</span>
              </div>
              <div className="text-sm font-bold text-slate-100 mt-1">{totalWoodCraftedMm} mm</div>
            </div>

            <div className="p-2.5 bg-[#061A13] border border-emerald-500/30 rounded-xl">
              <div className="flex items-center gap-1 text-[10px] text-emerald-400 uppercase font-bold">
                <Flame className="w-3 h-3 text-red-400" />
                <span>{language === "es" ? "Ciclos de Vapor" : "Steam Bends"}</span>
              </div>
              <div className="text-sm font-bold text-slate-100 mt-1">{totalSteamCycles} cycles</div>
            </div>

            <div className="p-2.5 bg-[#061A13] border border-emerald-500/30 rounded-xl">
              <div className="flex items-center gap-1 text-[10px] text-emerald-400 uppercase font-bold">
                <Droplet className="w-3 h-3 text-yellow-400" />
                <span>{language === "es" ? "Pulidos Botánicos" : "Oil Buffs"}</span>
              </div>
              <div className="text-sm font-bold text-slate-100 mt-1">{totalOilPolishes} finishes</div>
            </div>

            <div className="p-2.5 bg-[#061A13] border border-emerald-500/30 rounded-xl">
              <div className="flex items-center gap-1 text-[10px] text-emerald-400 uppercase font-bold">
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>{language === "es" ? "Inspiraciones Áureas" : "Golden Harmonies"}</span>
              </div>
              <div className="text-sm font-bold text-slate-100 mt-1">{artisanInspirations} φ</div>
            </div>
          </div>

          {/* Autonomous Parameter Tuning Toggle */}
          <div className="p-3 bg-[#061A13] border border-emerald-500/30 rounded-xl flex items-center justify-between">
            <div className="space-y-0.5">
              <div className="text-xs font-bold text-emerald-200 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-amber-400" />
                <span>{language === "es" ? "Ajuste Autónomo de Parámetros" : "Autonomous Parameter Tuning"}</span>
              </div>
              <div className="text-[10px] text-emerald-400/70">
                {language === "es"
                  ? "Las abejas obreras optimizan los parámetros del modelo CAD en tiempo real"
                  : "Worker bees optimize CAD model geometry parameters in real time"}
              </div>
            </div>

            <button
              onClick={() => {
                bubbleAudio.playClick();
                toggleAutonomous();
              }}
              className={`px-3 py-1 rounded-full text-xs font-bold transition-all border ${
                autonomousGnomesEnabled
                  ? "bg-emerald-600 text-white border-emerald-400"
                  : "bg-slate-800 text-slate-400 border-slate-700"
              }`}
            >
              {autonomousGnomesEnabled ? "ON" : "OFF"}
            </button>
          </div>

          {/* Construct New Workstation Buttons */}
          <div className="p-3 bg-[#061A13] border border-emerald-500/30 rounded-xl space-y-2">
            <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider flex items-center gap-1.5">
              <Hammer className="w-3.5 h-3.5 text-amber-400" />
              <span>{language === "es" ? "Construir Nuevo Taller" : "Construct Workstation"}</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() => handleBuildSpecificHabitat("whittling_bench")}
                className="p-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/80 border border-emerald-600/40 text-left transition-all flex items-center gap-2 group"
              >
                <div className="p-1.5 rounded-md bg-amber-500/20 text-amber-400 group-hover:scale-110 transition-transform">
                  <Wrench className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-200">
                    {language === "es" ? "Banco de Talla" : "Whittling Bench"}
                  </div>
                  <div className="text-[9px] text-emerald-400/70 font-mono">+ Wood mm</div>
                </div>
              </button>

              <button
                onClick={() => handleBuildSpecificHabitat("steam_forge")}
                className="p-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/80 border border-emerald-600/40 text-left transition-all flex items-center gap-2 group"
              >
                <div className="p-1.5 rounded-md bg-rose-500/20 text-rose-400 group-hover:scale-110 transition-transform">
                  <Flame className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-200">
                    {language === "es" ? "Forja de Vapor" : "Steam Forge"}
                  </div>
                  <div className="text-[9px] text-emerald-400/70 font-mono">+ Steam cycles</div>
                </div>
              </button>

              <button
                onClick={() => handleBuildSpecificHabitat("caliper_tower")}
                className="p-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/80 border border-emerald-600/40 text-left transition-all flex items-center gap-2 group"
              >
                <div className="p-1.5 rounded-md bg-cyan-500/20 text-cyan-400 group-hover:scale-110 transition-transform">
                  <Compass className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-200">
                    {language === "es" ? "Calibrador CAD" : "CAD Caliper"}
                  </div>
                  <div className="text-[9px] text-emerald-400/70 font-mono">+ Grain accuracy</div>
                </div>
              </button>

              <button
                onClick={() => handleBuildSpecificHabitat("botanical_oiler")}
                className="p-2 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/80 border border-emerald-600/40 text-left transition-all flex items-center gap-2 group"
              >
                <div className="p-1.5 rounded-md bg-yellow-500/20 text-yellow-400 group-hover:scale-110 transition-transform">
                  <Droplet className="w-3.5 h-3.5" />
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-200">
                    {language === "es" ? "Aceitado Natural" : "Botanical Oiler"}
                  </div>
                  <div className="text-[9px] text-emerald-400/70 font-mono">+ Amber finish</div>
                </div>
              </button>
            </div>
          </div>

          {/* Active Workstations List */}
          <div className="space-y-1.5">
            <div className="text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
              {language === "es" ? "Talleres Activos" : "Active Workstations"} ({habitats.length})
            </div>

            <div className="space-y-1 max-h-44 overflow-y-auto pr-1 scrollbar-thin">
              {habitats.map((h) => (
                <div
                  key={h.id}
                  className="p-2 rounded-lg bg-[#07241A] border border-emerald-600/30 flex items-center justify-between text-xs"
                >
                  <div className="flex items-center gap-2">
                    <span className="text-sm">
                      {h.type === "whittling_bench"
                        ? "🪵"
                        : h.type === "steam_forge"
                        ? "♨️"
                        : h.type === "caliper_tower"
                        ? "📐"
                        : h.type === "botanical_oiler"
                        ? "✨"
                        : "🏡"}
                    </span>
                    <div>
                      <div className="font-bold text-slate-200 text-xs">
                        {h.type === "whittling_bench"
                          ? language === "es" ? "Banco de Talla" : "Whittling Bench"
                          : h.type === "steam_forge"
                          ? language === "es" ? "Forja de Vapor" : "Steam Forge"
                          : h.type === "caliper_tower"
                          ? language === "es" ? "Calibrador CAD" : "CAD Caliper"
                          : h.type === "botanical_oiler"
                          ? language === "es" ? "Aceitado Natural" : "Botanical Oiler"
                          : "Estación"} (Nv. {h.level})
                      </div>
                      <div className="text-[9px] text-emerald-300/70">
                        {h.windowTitle ? `Platform: ${h.windowTitle}` : "Ledge Station"} • {h.totalModifications} tweaks
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => triggerHabitatWork(h.id)}
                      className="px-2 py-1 bg-emerald-600 hover:bg-emerald-500 text-white rounded text-[10px] font-bold flex items-center gap-1"
                      title="Operate Station Tool"
                    >
                      <Zap className="w-3 h-3 text-amber-300" />
                      <span>{language === "es" ? "Accionar" : "Trigger"}</span>
                    </button>

                    {h.level < 3 && (
                      <button
                        onClick={() => upgradeHabitat(h.id)}
                        className="p-1 text-amber-300 hover:text-white bg-emerald-900/60 rounded"
                        title="Upgrade"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      onClick={() => removeHabitat(h.id)}
                      className="p-1 text-red-400 hover:text-red-200 bg-red-950/40 rounded"
                      title="Dismantle"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Live CAD Kernel Telemetry Feed */}
      <div className="p-3 bg-[#061A13] border border-emerald-500/30 rounded-xl space-y-2">
        <div className="flex items-center justify-between text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>
              {language === "es" ? "Telemetría del Núcleo CAD" : "CAD Kernel Telemetry"}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={onSpawnGnome}
              className="flex items-center gap-1 text-[10px] text-emerald-300 hover:text-white bg-emerald-700/40 hover:bg-emerald-600 px-2 py-0.5 rounded-full border border-emerald-500/40 transition-colors"
            >
              <Plus className="w-3 h-3" />
              <span>{language === "es" ? "+ Abeja Obrera" : "+ Worker Bee"}</span>
            </button>
          </div>
        </div>

        <div className="space-y-1 text-[10px] font-mono pt-1">
          {chatLog.map((log, idx) => (
            <div
              key={idx}
              className="p-1.5 rounded-lg bg-emerald-950/40 border border-emerald-800/40 text-emerald-200 truncate"
            >
              {log}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
