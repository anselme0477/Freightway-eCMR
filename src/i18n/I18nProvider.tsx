import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { en, type Dict, type TranslationKey } from './locales/en';
export type { TranslationKey };
import bg from './locales/bg';
import de from './locales/de';
import es from './locales/es';
import fr from './locales/fr';
import nl from './locales/nl';
import pl from './locales/pl';
import ro from './locales/ro';
import ru from './locales/ru';
import tr from './locales/tr';

export type LangCode = 'en' | 'bg' | 'de' | 'es' | 'fr' | 'nl' | 'pl' | 'ro' | 'ru' | 'tr';

export const LANGUAGE_OPTIONS: { code: LangCode; label: string }[] = [
  { code: 'en', label: 'English' },
  { code: 'bg', label: 'Български' },
  { code: 'de', label: 'Deutsch' },
  { code: 'es', label: 'Español' },
  { code: 'fr', label: 'Français' },
  { code: 'nl', label: 'Nederlands' },
  { code: 'pl', label: 'Polski' },
  { code: 'ro', label: 'Română' },
  { code: 'ru', label: 'Русский' },
  { code: 'tr', label: 'Türkçe' },
];

const dictionaries: Record<LangCode, Dict> = { en, bg, de, es, fr, nl, pl, ro, ru, tr };

const STORAGE_KEY = 'elh-lang';

type TranslateFn = (key: TranslationKey, vars?: Record<string, string | number>) => string;

type I18nValue = {
  lang: LangCode;
  setLang: (lang: LangCode) => void;
  t: TranslateFn;
};

const I18nContext = createContext<I18nValue | null>(null);

function readInitialLang(): LangCode {
  const saved = localStorage.getItem(STORAGE_KEY);
  const match = LANGUAGE_OPTIONS.find((option) => option.code === saved);
  return match ? match.code : 'en';
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangCode>(readInitialLang);

  const setLang = useCallback((next: LangCode) => {
    localStorage.setItem(STORAGE_KEY, next);
    setLangState(next);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value = useMemo<I18nValue>(() => {
    const dictionary = dictionaries[lang];
    const t: TranslateFn = (key, vars) => {
      let text: string = dictionary[key];
      if (vars) {
        for (const [name, replacement] of Object.entries(vars)) {
          text = text.replace(`{${name}}`, String(replacement));
        }
      }
      return text;
    };
    return { lang, setLang, t };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const context = useContext(I18nContext);
  if (!context) throw new Error('useI18n must be used inside I18nProvider');
  return context;
}
