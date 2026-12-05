import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { SunMoonThemeToggle } from '../ui/sun-moon-theme-toggle';

export const ThemeToggle = () => {
  const { t } = useLanguage();
  const { theme, toggleTheme } = useTheme();

  return (
    <SunMoonThemeToggle
      theme={theme}
      onThemeChange={() => toggleTheme()}
      syncDocument
      size={44}
      duration={420}
      sky={false}
      classNames={{ moon: 'text-on-surface', sun: 'text-primary' }}
      aria-label={t('nav', theme === 'dark' ? 'lightTheme' : 'darkTheme')}
    />
  );
};
