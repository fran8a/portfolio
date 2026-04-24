import { useTheme } from '../../context/ThemeContext';

export const ThemeToggle = () => {
  const { theme, toggleTheme } = useTheme();
  return (
    <div className="fixed bottom-8 right-8 z-50 flex flex-col gap-4">
      <button
        onClick={toggleTheme}
        className="w-12 h-12 bg-surface-container-highest/80 backdrop-blur-lg flex items-center justify-center hover:bg-primary hover:text-on-primary transition-all group shadow-2xl rounded-full border border-outline-variant/30"
        aria-label="Toggle theme"
      >
        <span className="material-symbols-outlined group-hover:scale-110 transition-transform">
          {theme === 'dark' ? 'light_mode' : 'dark_mode'}
        </span>
      </button>
    </div>
  );
};
