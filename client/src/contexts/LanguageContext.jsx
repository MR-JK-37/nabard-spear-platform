import { createContext, useContext, useState } from 'react';
import en from '../i18n/en.json';
import ta from '../i18n/ta.json';

const translations = { en, ta };

const LanguageContext = createContext(null);

export function LanguageProvider({ children }) {
  const [lang, setLang] = useState(localStorage.getItem('lang') || 'en');

  function t(key) {
    const keys = key.split('.');
    let val = translations[lang];
    for (const k of keys) {
      val = val?.[k];
    }
    return val || key;
  }

  function switchLanguage(newLang) {
    setLang(newLang);
    localStorage.setItem('lang', newLang);
  }

  return (
    <LanguageContext.Provider value={{ lang, t, switchLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within LanguageProvider');
  return context;
}
