import React, { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';
import { es } from '../i18n/es';
import type { Translations } from '../i18n/es';
import { en } from '../i18n/en';

type Language = 'es' | 'en';

interface LanguageContextProps {
  language: Language;
  toggleLanguage: () => void;
  t: (key: keyof Translations, nestedKey?: string) => string;
}

const LanguageContext = createContext<LanguageContextProps | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<Language>('es'); // Default spanish

  const toggleLanguage = () => {
    setLanguage((prev) => (prev === 'es' ? 'en' : 'es'));
  };

  const t = (section: keyof Translations, key?: string) => {
    const dictionary = language === 'es' ? es : en;
    const translationSection = dictionary[section];
    
    if (key && typeof translationSection === 'object') {
       return (translationSection as any)[key] || `${section}.${key}`;
    }
    
    return String(translationSection) || section;
  };

  return (
    <LanguageContext.Provider value={{ language, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
