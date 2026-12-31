import React from "react";
import { useLanguage } from "../../state/useLanguage";

export const AppFooter: React.FC = () => {
  const { language } = useLanguage();
  const isEs = language === "es";

  return (
    <footer
      id="app-footer-credits"
      className="h-5 w-full shrink-0 bg-[#05080F]/95 border-t border-white/[0.06] px-3 flex items-center justify-between gap-3 text-[9.5px] font-mono text-slate-500 select-none z-[9990]"
    >
      <div className="truncate">
        {isEs ? "Creado por " : "Made by "}
        <span className="text-slate-400">David Hernández Melgarejo</span>
        {isEs ? " para " : " for "}
        <a
          href="https://bioarchitecturestudio.com"
          target="_blank"
          rel="noopener noreferrer"
          className="text-slate-400 hover:text-cyan-300 underline decoration-slate-700 hover:decoration-cyan-400 underline-offset-2 transition-colors"
        >
          bioarchitecturestudio.com
        </a>
      </div>
      <div className="hidden sm:flex items-center gap-2.5 shrink-0 text-[9px] text-slate-600">
        <span>Mach3 · 1220×2440 mm</span>
        <span aria-hidden="true">·</span>
        <span>{isEs ? "Código abierto · Licencia MIT" : "MIT Open Source"}</span>
      </div>
    </footer>
  );
};
