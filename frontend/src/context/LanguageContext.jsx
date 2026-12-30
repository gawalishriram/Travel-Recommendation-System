import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { SUPPORTED_LANGUAGES, TRANSLATIONS } from '../i18n/translations';

const LANG_KEY = 'travelai_lang';

const LanguageContext = createContext(null);

function resolvePath(obj, path) {
  if (!obj || !path) return undefined;
  return path.split('.').reduce((acc, key) => (acc && acc[key] !== undefined ? acc[key] : undefined), obj);
}

export function LanguageProvider({ children }) {
  const [language, setLanguageState] = useState(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      if (saved && TRANSLATIONS[saved]) return saved;
    } catch {
      // ignore storage errors
    }
    return 'en';
  });

  const setLanguage = useCallback((nextLang) => {
    const normalized = TRANSLATIONS[nextLang] ? nextLang : 'en';
    setLanguageState(normalized);
    try {
      localStorage.setItem(LANG_KEY, normalized);
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const t = useCallback(
    (key, fallback) => {
      const current = resolvePath(TRANSLATIONS[language], key);
      if (current !== undefined) return current;
      const enVal = resolvePath(TRANSLATIONS.en, key);
      if (enVal !== undefined) return enVal;
      return fallback !== undefined ? fallback : key;
    },
    [language]
  );

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      t,
      languages: SUPPORTED_LANGUAGES,
    }),
    [language, setLanguage, t]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      language: 'en',
      setLanguage: () => {},
      t: (key, fallback) => resolvePath(TRANSLATIONS.en, key) ?? fallback ?? key,
      languages: SUPPORTED_LANGUAGES,
    };
  }
  return ctx;
}
