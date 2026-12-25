import React from "react";
import { EschatologyState } from "./gnomeTypes";
import { useLanguage } from "../../state/useLanguage";
import { Sparkles, Compass, Flame, Orbit } from "lucide-react";

interface SingularityApocalypseOverlayProps {
  eschatology: EschatologyState;
  onCancel?: () => void;
}

export const SingularityApocalypseOverlay: React.FC<SingularityApocalypseOverlayProps> = ({
  eschatology,
  onCancel,
}) => {
  const { language } = useLanguage();

  if (!eschatology.isActive) return null;

  const {
    phase,
    singularityX,
    singularityY,
    absorbedCount,
    totalGnomesToAscend,
    realmName,
    cosmicMessage,
    progress,
  } = eschatology;

  return (
    <div
      id="singularity-apocalypse-overlay"
      className="fixed inset-0 pointer-events-none z-[9998] overflow-hidden select-none"
    >
      {/* 1. Ambient Cosmic Space Distortion Vignette */}
      <div
        className={`absolute inset-0 transition-opacity duration-1000 ${
          phase === "awakening"
            ? "bg-indigo-950/30 opacity-70"
            : phase === "singularity_vortex" || phase === "ascension_implosion"
            ? "bg-black/60 opacity-90 backdrop-blur-[2px]"
            : phase === "realm_transition"
            ? "bg-amber-950/50 opacity-80 backdrop-blur-[4px]"
            : "opacity-0"
        }`}
      />

      {/* 2. Gravitational Warping Accretion Vortex at singularity center */}
      {(phase === "singularity_vortex" || phase === "ascension_implosion" || phase === "awakening") && (
        <div
          className="absolute -translate-x-1/2 -translate-y-1/2 pointer-events-none"
          style={{
            left: `${singularityX}px`,
            top: `${singularityY}px`,
          }}
        >
          {/* Gravitational Lens Rings */}
          <svg width="400" height="400" viewBox="0 0 400 400" className="overflow-visible animate-spin" style={{ animationDuration: "12s" }}>
            <defs>
              <radialGradient id="singularityCoreGrad" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor="#000000" />
                <stop offset="40%" stopColor="#1e1b4b" />
                <stop offset="70%" stopColor="#7c3aed" stopOpacity="0.8" />
                <stop offset="88%" stopColor="#f59e0b" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#38bdf8" stopOpacity="0" />
              </radialGradient>
              <filter id="vortexGlow">
                <feGaussianBlur stdDeviation="8" result="coloredBlur" />
                <feMerge>
                  <feMergeNode in="coloredBlur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* Pulsing Outer Event Horizon Accretion Disk */}
            <circle
              cx="200"
              cy="200"
              r="120"
              fill="url(#singularityCoreGrad)"
              filter="url(#vortexGlow)"
              className="animate-pulse"
            />

            {/* Orbiting Gravitational Particle Filaments */}
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <g key={deg} transform={`rotate(${deg} 200 200)`}>
                <path
                  d="M200 200 Q260 140 320 200"
                  fill="none"
                  stroke={deg % 60 === 0 ? "#f59e0b" : "#38bdf8"}
                  strokeWidth={deg % 60 === 0 ? "2.5" : "1.2"}
                  strokeDasharray="12,8"
                  opacity="0.8"
                />
                <circle cx="320" cy="200" r="3.5" fill="#fde68a" />
              </g>
            ))}

            {/* Pure Black Singularity Core Hole */}
            <circle cx="200" cy="200" r="32" fill="#000000" stroke="#f59e0b" strokeWidth="3" />
            <circle cx="200" cy="200" r="18" fill="#030712" />
          </svg>
        </div>
      )}

      {/* 3. Top HUD: Apocalypse Countdown & Ascension Telemetry */}
      <div className="absolute top-12 left-1/2 -translate-x-1/2 pointer-events-auto flex flex-col items-center gap-1.5 z-50">
        <div className="px-5 py-2 rounded-2xl bg-[#0F172A]/90 border border-amber-400/80 shadow-[0_0_24px_rgba(245,158,11,0.5)] backdrop-blur-md flex items-center gap-3 text-white font-mono text-xs animate-bounce">
          <div className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 animate-spin" style={{ animationDuration: "4s" }}>
            <Orbit className="w-5 h-5" />
          </div>

          <div>
            <div className="flex items-center gap-2">
              <span className="font-sans font-black text-sm uppercase tracking-wider text-amber-300">
                {language === "es" ? "¡SINGULARIDAD DEL FIN DE LOS TIEMPOS!" : "SINGULARITY END OF TIMES"}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/40">
                {realmName}
              </span>
            </div>

            <p className="text-[11px] text-slate-300 mt-0.5">
              {cosmicMessage}
            </p>
          </div>

          <div className="flex items-center gap-2 pl-3 border-l border-white/20">
            <div className="text-right">
              <div className="text-[10px] text-slate-400">{language === "es" ? "Abejas Obreras Ascendidas" : "Ascended Worker Bees"}</div>
              <div className="text-sm font-bold text-amber-400">
                {absorbedCount} / {Math.max(1, totalGnomesToAscend)}
              </div>
            </div>
          </div>
        </div>

        {/* Linear Progression Bar */}
        <div className="w-80 h-2 bg-slate-900/80 rounded-full overflow-hidden border border-amber-500/40 shadow-inner">
          <div
            className="h-full bg-gradient-to-r from-purple-500 via-amber-400 to-cyan-400 transition-all duration-300 rounded-full"
            style={{ width: `${Math.min(100, progress)}%` }}
          />
        </div>
      </div>

      {/* 4. Grand Realm Transition Celebration Banner */}
      {phase === "realm_transition" && (
        <div className="absolute inset-0 flex items-center justify-center p-6 z-[9999] animate-fade-in pointer-events-auto">
          <div className="max-w-xl w-full bg-[#0F172A]/95 border-2 border-amber-400 rounded-3xl p-8 shadow-[0_0_60px_rgba(245,158,11,0.6)] backdrop-blur-xl text-center space-y-4">
            <div className="w-16 h-16 mx-auto rounded-2xl bg-gradient-to-tr from-amber-500 to-indigo-600 p-3 flex items-center justify-center shadow-lg animate-bounce">
              <Sparkles className="w-10 h-10 text-amber-200" />
            </div>

            <h2 className="text-2xl font-black font-sans text-amber-300 tracking-wide uppercase">
              {language === "es"
                ? "✨ ¡TRANSICIÓN AL REINO CELESTIAL COMPLETADA! ✨"
                : "✨ REALM ASCENSION COMPLETE! ✨"}
            </h2>

            <p className="text-sm text-slate-200 font-mono leading-relaxed">
              {language === "es"
                ? "Todos los gnomos artesanos han sido absorbidos por la singularidad y han trascendido hacia el Taller Cósmico Infinito. La materia y la madera renacen en perfecta armonía."
                : "All woodland artificers have crossed the singularity event horizon and ascended into the Infinite Starlight Realm. New apprentices are softly floating down to restart the creative cycle."}
            </p>

            <div className="pt-2">
              <span className="inline-block px-4 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-mono font-bold animate-pulse">
                {language === "es" ? "🌿 ¡Renacimiento en curso...!" : "🌿 Rebirth cycle commencing...!"}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
