import { useLanguage } from '../../context/LanguageContext';

export const LanguageToggle = () => {
  const { language, toggleLanguage } = useLanguage();

  return (
    <button
      type="button"
      onClick={toggleLanguage}
      className="site-control site-control--compact text-xs"
    >
      <span className={language === 'es' ? 'text-primary' : 'text-on-surface-variant font-medium'}>
        ES
      </span>
      <span className="h-3 w-px bg-outline-variant/60" aria-hidden="true" />
      <span className={language === 'en' ? 'text-primary' : 'text-on-surface-variant font-medium'}>
        EN
      </span>
      <span className="sr-only">
        {language === 'es' ? 'Cambiar a inglés' : 'Switch to Spanish'}
      </span>
    </button>
  );
};
