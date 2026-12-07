import { ArrowDown, Download } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { InteractiveAvatar } from '../Avatar/InteractiveAvatar';
import './Hero.css';

export const Hero = () => {
  const { t } = useLanguage();

  return (
    <section id="hero" tabIndex={-1} className="hero-section" aria-labelledby="hero-heading">
      <div className="site-shell hero-layout">
        <div className="hero-identity hero-enter">
          <h1 id="hero-heading" className="hero-title">{t('hero', 'title')}</h1>
          <p className="hero-role">{t('hero', 'subtitle')}</p>
        </div>

        <div className="hero-visual-slot hero-enter">
          <InteractiveAvatar alt={t('hero', 'portraitAlt')} />
        </div>

        <div className="hero-copy hero-enter">
          <p className="hero-work">{t('hero', 'work')}</p>
          <p className="hero-availability">{t('hero', 'availability')}</p>
          <p className="section-copy hero-description">{t('hero', 'bio')}</p>
        </div>

        <div className="hero-actions hero-enter">
          <a href="#projects" className="site-control site-control--primary">
            {t('hero', 'viewProjects')}
            <ArrowDown className="site-arrow [--arrow-x:0px] [--arrow-y:3px]" size={17} strokeWidth={1.75} aria-hidden="true" />
          </a>
          <a href={t('hero', 'cvPath')} download className="site-control">
            {t('hero', 'downloadCv')}
            <Download size={17} strokeWidth={1.75} aria-hidden="true" />
          </a>
        </div>
      </div>
    </section>
  );
};
