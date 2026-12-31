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

export const useLanguage = create<LanguageState>((set, get) => {
  const initialLang: Language = (() => {
    if (typeof window !== "undefined") {
      try {
        const saved = localStorage.getItem(STORAGE_KEY) as Language;
        if (saved === "en" || saved === "es") return saved;
        if (navigator.language.startsWith("es")) return "es";
      } catch {}
    }
    return "en";
  })();
  return {
    language: initialLang,
    t: TRANSLATIONS[initialLang],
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
  };
});
