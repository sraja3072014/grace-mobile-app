import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AVAILABLE_LANGUAGES,
  COUNTRY_LANGUAGE_MAP,
  COUNTRY_STORAGE_KEY,
  getTranslation,
  LANGUAGE_STORAGE_KEY,
  SUPPORTED_LANGUAGES,
  translateUiLabel
} from '../utils/translations';

const LanguageContext = createContext(null);

function readStoredCountry() {
  try {
    const stored = localStorage.getItem(COUNTRY_STORAGE_KEY) || localStorage.getItem('graceos_country');
    return COUNTRY_LANGUAGE_MAP.some((c) => c.code === stored) ? stored : 'IN';
  } catch {
    return 'IN';
  }
}

function readStoredLanguage() {
  try {
    const stored = localStorage.getItem(LANGUAGE_STORAGE_KEY) || localStorage.getItem('graceos_locale');
    return SUPPORTED_LANGUAGES.includes(stored) ? stored : 'en';
  } catch (error) {
    console.warn('[Language] Unable to read saved language:', error);
    return 'en';
  }
}

export function LanguageProvider({ children }) {
  const [selectedCountry, setSelectedCountry] = useState(readStoredCountry);
  const [currentLang, setCurrentLang] = useState(readStoredLanguage);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = currentLang;
      document.documentElement.dir = ['ur', 'ar'].includes(currentLang) ? 'rtl' : 'ltr';
    }
  }, [currentLang]);

  useEffect(() => {
    const handleSyncLanguage = (event) => {
      const nextLang = event?.detail?.language || event?.detail?.settings?.locale_settings?.languageCode || event?.detail?.settings?.locale_settings?.default_language;
      if (nextLang && SUPPORTED_LANGUAGES.includes(nextLang)) {
        setCurrentLang(nextLang);
        try {
          localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
        } catch (err) {
          console.warn('[Language] Failed to persist sync language:', err);
        }
      }
    };
    window.addEventListener('grace_language_changed', handleSyncLanguage);
    window.addEventListener('grace_church_settings_updated', handleSyncLanguage);
    return () => {
      window.removeEventListener('grace_language_changed', handleSyncLanguage);
      window.removeEventListener('grace_church_settings_updated', handleSyncLanguage);
    };
  }, []);

  const changeCountry = useCallback((countryCode) => {
    const match = COUNTRY_LANGUAGE_MAP.find((c) => c.code === countryCode);
    if (!match) return;
    setSelectedCountry(countryCode);
    try {
      localStorage.setItem(COUNTRY_STORAGE_KEY, countryCode);
    } catch {
      // ignore
    }
    if (!match.languages.includes(currentLang)) {
      setCurrentLang('en');
      try {
        localStorage.setItem(LANGUAGE_STORAGE_KEY, 'en');
      } catch {
        // ignore
      }
    }
  }, [currentLang]);

  const changeLanguage = useCallback(language => {
    if (!SUPPORTED_LANGUAGES.includes(language)) return;
    setCurrentLang(language);
    try {
      localStorage.setItem(LANGUAGE_STORAGE_KEY, language);
    } catch (error) {
      console.warn('[Language] Unable to save selected language:', error);
    }
  }, []);

  const countryLanguages = useMemo(() => {
    const countryObj = COUNTRY_LANGUAGE_MAP.find((c) => c.code === selectedCountry) || COUNTRY_LANGUAGE_MAP[0];
    return AVAILABLE_LANGUAGES.filter((lang) => countryObj.languages.includes(lang.code));
  }, [selectedCountry]);

  const t = useCallback((key, variablesOrFallback) => getTranslation(currentLang, key, variablesOrFallback), [currentLang]);
  const translateLabel = useCallback((englishText) => translateUiLabel(currentLang, englishText), [currentLang]);

  const value = useMemo(() => ({
    t,
    translateLabel,
    currentLang,
    changeLanguage,
    selectedCountry,
    changeCountry,
    countries: COUNTRY_LANGUAGE_MAP,
    availableLanguages: countryLanguages,
    allLanguages: AVAILABLE_LANGUAGES,
    language: currentLang,
    setLanguage: changeLanguage
  }), [changeCountry, changeLanguage, countryLanguages, currentLang, selectedCountry, t, translateLabel]);

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useTranslation() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useTranslation must be used within a LanguageProvider.');
  return context;
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLanguage() {
  return useTranslation();
}
