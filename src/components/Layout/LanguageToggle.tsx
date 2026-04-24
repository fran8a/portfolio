import { useLanguage } from '../../context/LanguageContext';

export const LanguageToggle = () => {
  const { language, toggleLanguage } = useLanguage();

  return (
    <div className="fixed bottom-8 left-8 z-50">
      <button
        onClick={toggleLanguage}
        className="flex items-center gap-2 px-4 h-12 bg-surface-container-highest/80 backdrop-blur-lg rounded-full font-label font-bold text-xs tracking-[0.2em] shadow-2xl overflow-hidden group hover:shadow-[0_0_20px_rgba(0,212,255,0.2)] transition-all border border-outline-variant/30"
        aria-label="Toggle language"
      >
        <span 
          className={`px-2 transition-colors duration-300 ${language === 'es' ? 'text-primary' : 'text-on-surface-variant'}`}
        >
          ES
        </span>
        <div className="w-px h-4 bg-outline-variant/50"></div>
        <span 
          className={`px-2 transition-colors duration-300 ${language === 'en' ? 'text-primary' : 'text-on-surface-variant'}`}
        >
          EN
        </span>
      </button>
    </div>
  );
};
