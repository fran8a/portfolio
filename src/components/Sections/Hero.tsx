import { useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';

const ROLES = {
  es: [
    'Desarrollador Full-Stack',
    'Ing. en Sistemas de Información',
    'Entusiasta de IA',
  ],
  en: [
    'Full-Stack Developer',
    'Information Systems Engineer',
    'AI Enthusiast',
  ],
} as const;

export const Hero = () => {
  const { t, language } = useLanguage();

  const [roleIndex, setRoleIndex] = useState(0);
  const [charIndex, setCharIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  const roles = ROLES[language];
  const currentRole = roles[roleIndex % roles.length];

  useEffect(() => {
    setRoleIndex(0);
    setCharIndex(0);
    setIsDeleting(false);
  }, [roles]);

  // Typewriter loop
  useEffect(() => {
    if (!isDeleting && charIndex < currentRole.length) {
      const timer = setTimeout(() => setCharIndex((c) => c + 1), 80);
      return () => clearTimeout(timer);
    }
    if (!isDeleting && charIndex === currentRole.length) {
      const timer = setTimeout(() => setIsDeleting(true), 1800);
      return () => clearTimeout(timer);
    }
    if (isDeleting && charIndex > 0) {
      const timer = setTimeout(() => setCharIndex((c) => c - 1), 40);
      return () => clearTimeout(timer);
    }
    if (isDeleting && charIndex === 0) {
      setIsDeleting(false);
      setRoleIndex((r) => (r + 1) % roles.length);
    }
  }, [charIndex, isDeleting, currentRole, roles.length]);

  const cvPath =
    language === 'en'
      ? '/2025_Ochoa_Francisco_CV_English.pdf'
      : '/2025_Ochoa_Francisco_CV.pdf';

  const stats = [
    { value: '5+', label: t('hero', 'statProjects') },
    { value: '2+', label: t('hero', 'statYears') },
    { value: '10+', label: t('hero', 'statTech') },
  ];

  return (
    <section
      className="relative h-screen flex flex-col items-center justify-center overflow-hidden px-8"
      id="hero"
    >
      <div className="absolute inset-0 z-0 pointer-events-none" aria-hidden="true">
        <div className="hero-orb hero-orb-1" />
        <div className="hero-orb hero-orb-2" />
        <div className="hero-orb hero-orb-3" />
        <div className="hero-noise" />
        <div className="hero-grid" />
      </div>

      <div className="relative z-10 text-center max-w-5xl w-full">
        <div className="inline-flex items-center gap-2 mb-10 px-4 py-1.5 border border-primary/20 bg-primary/5 rounded-full backdrop-blur-sm">
          <span className="w-1.5 h-1.5 rounded-full bg-primary motion-safe:animate-pulse" />
          <span className="font-label text-primary text-[10px] tracking-[0.3em] uppercase">
            {t('hero', 'version')}
          </span>
        </div>

        <h1
          className="font-headline font-bold tracking-tighter leading-[0.88] mb-8"
          aria-label="Francisco Ochoa Rodríguez"
        >
          <span className="block text-5xl md:text-8xl text-on-surface/70">
            Francisco
          </span>
          <span className="block text-6xl md:text-9xl hero-name-accent">
            Ochoa
          </span>
          <span className="block text-3xl md:text-5xl text-on-surface-variant font-light tracking-[0.15em] mt-2">
            Rodríguez
          </span>
        </h1>

        <div className="h-8 flex items-center justify-center mb-3">
          <p className="font-mono text-base md:text-xl text-primary" aria-live="polite">
            {currentRole.slice(0, charIndex)}
            <span
              className="inline-block w-0.5 h-4 md:h-5 bg-primary ml-0.5 motion-safe:animate-pulse align-middle"
              aria-hidden="true"
            />
          </p>
        </div>

        {/* Motto */}
        <p className="font-mono text-xs md:text-sm text-on-surface-variant/60 tracking-wider mb-12">
          <span className="text-primary-container mr-1" aria-hidden="true">{'// '}</span>
          {t('hero', 'moto')}
        </p>

        <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
          <a
            href="#projects"
            className="relative overflow-hidden bg-primary-container text-on-primary-fixed px-10 py-4 font-label font-bold text-sm tracking-widest uppercase transition-all duration-300 hover:shadow-[0_0_35px_rgba(0,212,255,0.35)] hover:scale-[1.02] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t('hero', 'viewProjects')}
          </a>
          <a
            href={cvPath}
            download
            className="border border-outline/30 text-on-surface px-10 py-4 font-label font-bold text-sm tracking-widest uppercase transition-all duration-300 hover:border-primary/40 hover:bg-primary/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            {t('hero', 'downloadCv')}
          </a>
        </div>

        <div className="grid grid-cols-3 gap-6 mt-16 pt-10 border-t border-outline/10 max-w-sm mx-auto">
          {stats.map(({ value, label }) => (
            <div key={label} className="text-center">
              <div className="font-headline text-2xl md:text-3xl font-bold text-primary leading-none">
                {value}
              </div>
              <div className="font-label text-[9px] tracking-widest uppercase text-on-surface-variant/60 mt-1">
                {label}
              </div>
            </div>
          ))}
        </div>
      </div>

      <div
        className="absolute bottom-10 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2"
        aria-hidden="true"
      >
        <span className="font-label text-[9px] tracking-widest uppercase text-on-surface-variant/40">
          {t('hero', 'scroll')}
        </span>
        <div className="hero-scroll-line" />
      </div>
    </section>
  );
};
