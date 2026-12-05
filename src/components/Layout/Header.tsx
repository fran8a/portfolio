import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { LanguageToggle } from './LanguageToggle';
import { ThemeToggle } from './ThemeToggle';

const navItems = [
  { id: 'hero', label: 'home' },
  { id: 'projects', label: 'projects' },
  { id: 'trajectory', label: 'trajectory' },
  { id: 'contact', label: 'contact' },
] as const;

export const Header = () => {
  const { t } = useLanguage();
  const headerRef = useRef<HTMLElement>(null);
  const [activeSection, setActiveSection] = useState<string>('hero');
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const sections = navItems.map(({ id }) => document.getElementById(id));
    const header = headerRef.current;
    if (!header) return;

    const root = document.documentElement;
    let frame = 0;

    const update = () => {
      frame = 0;
      const offset = header.getBoundingClientRect().bottom + 12;
      const atBottom = window.scrollY > 0 && window.scrollY + window.innerHeight >= root.scrollHeight - 2;
      const section = atBottom
        ? sections.at(-1)
        : sections.findLast((item) => item && item.getBoundingClientRect().top <= offset);
      setActiveSection(section?.id ?? 'hero');
      setScrolled(window.scrollY > 12);
    };

    const scheduleUpdate = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    sections.find((section) => section && `#${section.id}` === window.location.hash)
      ?.scrollIntoView({ behavior: 'instant' });
    update();

    const resize = new ResizeObserver(scheduleUpdate);
    resize.observe(header);
    sections.forEach((section) => { if (section) resize.observe(section); });
    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  return (
    <header ref={headerRef} className="site-header sticky top-0 z-40" data-scrolled={scrolled}>
      <a
        href="#main-content"
        className="site-control site-control--primary pointer-events-auto sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-4 focus:z-50"
      >
        {t('nav', 'skipToContent')}
      </a>

      <div className="site-header-bar">
        <a href="#hero" className="site-brand">
          <svg className="size-6 shrink-0" viewBox="0 0 28 28" fill="currentColor" aria-hidden="true">
            <path d="M6 25V3h17l-3.8 4.2h-8.6v5.4h9.3l-3.5 3.9h-5.8v4.4L6 25Z" />
          </svg>
          Francisco Ochoa
        </a>

        <div className="col-start-2 row-start-1 flex items-center justify-self-end gap-2 min-[46rem]:col-start-3">
          <LanguageToggle />
          <ThemeToggle />
        </div>

        <nav aria-label={t('nav', 'label')} className="site-nav">
          {navItems.map(({ id, label }) => (
            <a key={id} href={`#${id}`} aria-current={activeSection === id ? 'location' : undefined}>
              {t('nav', label)}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
};
