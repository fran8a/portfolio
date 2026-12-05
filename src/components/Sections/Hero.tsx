import { ArrowDown, Download } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { InteractiveAvatar } from '../Avatar/InteractiveAvatar';
import './Hero.css';

export const Hero = () => {
  const { t } = useLanguage();

  return (
    <section id="hero" tabIndex={-1} className="hero-section" aria-labelledby="hero-heading">
      <div className="site-shell hero-layout">
        <div className="hero-copy">
          <div className="hero-identity hero-enter">
            <p className="hero-name">{t('hero', 'title')}</p>
            <p className="hero-role">{t('hero', 'subtitle')}</p>
          </div>

          <h1 id="hero-heading" className="hero-title hero-enter">
            {t('hero', 'headline')}{' '}
            <span>{t('hero', 'headlineAccent')}</span>
          </h1>

          <p className="section-copy hero-description hero-enter">{t('hero', 'bio')}</p>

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

        <div className="hero-visual-slot hero-enter">
          <InteractiveAvatar alt={t('hero', 'portraitAlt')} />
        </div>
      </div>
    </section>
  );
};
