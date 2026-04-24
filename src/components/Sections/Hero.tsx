import { useLanguage } from '../../context/LanguageContext';

export const Hero = () => {
  const { t, language } = useLanguage();

  const cvPath = language === 'en' 
    ? '/2025_Ochoa_Francisco_CV_English.pdf' 
    : '/2025_Ochoa_Francisco_CV.pdf';

  return (
    <section className="relative h-screen flex flex-col items-center justify-center overflow-hidden px-8" id="hero">
      <div className="absolute inset-0 z-0 opacity-20 pointer-events-none">
        <div className="absolute w-full h-full particle-bg"></div>
      </div>

      <div className="relative z-10 text-center space-y-6 max-w-4xl">
        <span className="font-label text-primary-container text-xs tracking-[0.3em] uppercase block mb-4">
          {t('hero', 'version')}
        </span>
        <h1 className="font-headline text-5xl md:text-8xl font-bold tracking-tighter text-on-surface leading-none">
          {t('hero', 'title')}
        </h1>
        <p className="font-headline text-xl md:text-2xl text-primary font-light">
          {t('hero', 'subtitle')}
        </p>

        <div className="h-8">
          <p className="text-on-surface-variant font-mono text-sm md:text-lg">
            {t('hero', 'moto')}
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-6 pt-12 justify-center">
          <a
            href="#projects"
            className="group relative bg-primary-container text-on-primary-fixed px-10 py-4 font-label font-bold text-sm tracking-widest uppercase hover:shadow-[0_0_25px_rgba(0,212,255,0.4)] transition-all flex items-center justify-center"
          >
            {t('hero', 'viewProjects')}
          </a>
          <a
            href={cvPath}
            download
            className="group relative border border-on-surface/20 text-on-surface px-10 py-4 font-label font-bold text-sm tracking-widest uppercase hover:bg-on-surface/5 transition-all flex items-center justify-center"
          >
            {t('hero', 'downloadCv')}
          </a>
        </div>
      </div>

      <div className="absolute bottom-12 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 opacity-50">
        <span className="font-label text-[10px] tracking-widest uppercase">{t('hero', 'scroll')}</span>
        <div className="w-px h-12 bg-gradient-to-b from-primary to-transparent"></div>
      </div>
    </section>
  );
};
