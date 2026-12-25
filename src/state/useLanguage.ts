import { create } from "zustand";
import { Language, TranslationDictionary } from "../types/i18n";
import { TRANSLATIONS } from "../i18n/translations";

const STORAGE_KEY = "spooncad_lang_v1";

interface LanguageState {
  language: Language;
  t: TranslationDictionary;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
}

export const useLanguage = create<LanguageState>((set, get) => ({
  language: (() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(STORAGE_KEY) as Language;
        if (saved === "en" || saved === "es") return saved;
        // Check browser language
        if (navigator.language.startsWith("es")) return "es";
      } catch {}
    }
    return "en";
  })(),
  t: TRANSLATIONS[
    typeof window !== "undefined" && localStorage.getItem(STORAGE_KEY) === "es" ? "es" : "en"
  ],
  setLanguage: (lang: Language) => {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {}
    set({
      language: lang,
      t: TRANSLATIONS[lang],
    });
  },
  toggleLanguage: () => {
    const current = get().language;
    const next: Language = current === "en" ? "es" : "en";
    get().setLanguage(next);
  },
}));
