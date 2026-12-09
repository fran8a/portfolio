import { ArrowUp, Building2, Languages, Layers3 } from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { getProjectCase, projects } from '../../data/projects';
import { educationTimeline, experiences, languages, technicalFocus, technologyGroups } from '../../data/trajectory';
import { useRevealOnScroll } from '../../hooks/useRevealOnScroll';
import './Trajectory.css';

interface TrajectoryProps {
  onSelectProject: (projectId: string, focusWheel?: boolean) => void;
}

interface TrajectoryCardProps {
  variant: 'experience' | 'education' | 'stack' | 'focus' | 'languages';
  title: string;
  children: ReactNode;
}

const TrajectoryCard = ({ variant, title, children }: TrajectoryCardProps) => {
  const ref = useRevealOnScroll<HTMLElement>();

  return (
    <article
      ref={ref}
      className={`site-card trajectory-card trajectory-card--${variant} reveal-block`}
    >
      <h3 className="trajectory-card-title">
        {variant === 'languages' && <Languages aria-hidden="true" size={19} strokeWidth={1.75} />}
        {variant === 'stack' && <Layers3 aria-hidden="true" size={19} strokeWidth={1.75} />}
        {title}
      </h3>
      {children}
    </article>
  );
};

interface TopicListProps {
  topics: typeof technicalFocus;
  className: string;
}

const TopicList = ({ topics, className }: TopicListProps) => {
  const { t } = useLanguage();

  return (
    <ul className={`trajectory-topics ${className}`}>
      {topics.map(({ title, description, icon: Icon }) => (
        <li key={title}>
          <Icon aria-hidden="true" size={19} strokeWidth={1.6} />
          <div>
            <h4>{t('trajectory', title)}</h4>
            <p>{t('trajectory', description)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
};

interface ExperienceCardProps extends TrajectoryProps {
  experience: (typeof experiences)[number];
}

const ExperienceCard = ({ experience, onSelectProject }: ExperienceCardProps) => {
  const { t, language } = useLanguage();
  const { organization, role, department, start, end, description, areas, projectIds, logo } = experience;
  const relatedProjects = projectIds.flatMap((id) => projects.find((project) => project.id === id) ?? []);

  const selectProject = (event: MouseEvent<HTMLAnchorElement>, id: string) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

    event.preventDefault();
    onSelectProject(id, event.detail === 0);
  };

  return (
    <TrajectoryCard variant="experience" title={t('trajectory', 'experienceTitle')}>
      <div className="trajectory-employer">
        <div className="trajectory-employer-brand">
          {logo ? <img src={logo} alt="" /> : <Building2 aria-hidden="true" size={25} strokeWidth={1.5} />}
        </div>
        <div className="trajectory-employer-info">
          <h4>{organization}</h4>
          <p className="trajectory-role">{t('trajectory', role)}</p>
          <p>{t('trajectory', department)}</p>
        </div>
        <p className="trajectory-tenure" data-current={!end}>
          {t('trajectory', start)} – {t('trajectory', end ?? 'present')}
        </p>
      </div>
      <p className="trajectory-summary">{t('trajectory', description)}</p>
      <TopicList topics={areas} className="trajectory-work-areas" />
      {relatedProjects.length > 0 && (
        <div className="trajectory-related">
          <p>{t('trajectory', 'relatedProjects')}</p>
          <ul>
            {relatedProjects.map(({ id }) => (
              <li key={id}>
                <a href="#projects" onClick={(event) => selectProject(event, id)}>
                  {getProjectCase(language, id).title}
                  <ArrowUp aria-hidden="true" size={16} strokeWidth={1.75} />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </TrajectoryCard>
  );
};

const EducationTimeline = () => {
  const { t } = useLanguage();

  return (
    <TrajectoryCard variant="education" title={t('trajectory', 'educationTitle')}>
      <ol className="trajectory-timeline">
        {educationTimeline.map(({ institution, period, degree, description, average, primary, logo }) => (
          <li key={institution} data-primary={primary}>
            <p className="trajectory-period">{period}</p>
            {logo && <img className="trajectory-school-logo" src={logo} alt="" />}
            <h4>{t('trajectory', degree)}</h4>
            <p className="trajectory-institution">{institution}</p>
            <p>{t('trajectory', description)}</p>
            <p className="trajectory-average">{t('trajectory', 'avg')} <strong>{t('trajectory', average)} / 10</strong></p>
          </li>
        ))}
      </ol>
    </TrajectoryCard>
  );
};

const TechnologyStack = () => {
  const { t } = useLanguage();

  return (
    <TrajectoryCard variant="stack" title={t('trajectory', 'techTitle')}>
      <div className="trajectory-stack">
        {technologyGroups.map(({ title, items }) => (
          <div key={title}>
            <h4>{t('trajectory', title)}</h4>
            <ul>
              {items.map(([name, brand]) => (
                <li key={brand}>
                  <span className="trajectory-brand-icon" aria-hidden="true">
                    <svg focusable="false">
                      <use href={`/trajectory/devicon.svg#${brand}`} />
                    </svg>
                  </span>
                  <span>{name}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </TrajectoryCard>
  );
};

const LanguagesCard = () => {
  const { t } = useLanguage();

  return (
    <TrajectoryCard variant="languages" title={t('trajectory', 'languagesTitle')}>
      <dl className="trajectory-languages">
        {languages.map(({ name, level, certification, description }) => (
          <div key={name}>
            <dt>{t('trajectory', name)}</dt>
            <dd className="trajectory-language-level">{t('trajectory', level)}</dd>
            {certification && <dd>{t('trajectory', certification)}</dd>}
            {description && <dd>{t('trajectory', description)}</dd>}
          </div>
        ))}
      </dl>
    </TrajectoryCard>
  );
};

export const Trajectory = ({ onSelectProject }: TrajectoryProps) => {
  const { t } = useLanguage();

  return (
    <section id="trajectory" tabIndex={-1} aria-labelledby="trajectory-title" className="section-spacing">
      <div className="site-shell">
        <header className="mb-(--section-gap)">
          <h2 id="trajectory-title" className="section-title">
            {t('trajectory', 'title')}
          </h2>
          <p className="section-copy mt-3">
            {t('trajectory', 'subtitle')}
          </p>
        </header>
        <div className="trajectory-grid">
          {experiences.map((experience) => (
            <ExperienceCard key={experience.organization} experience={experience} onSelectProject={onSelectProject} />
          ))}
          <div className="trajectory-column">
            <EducationTimeline />
            <TrajectoryCard variant="focus" title={t('trajectory', 'focusTitle')}>
              <TopicList topics={technicalFocus} className="trajectory-focus-areas" />
            </TrajectoryCard>
          </div>
          <div className="trajectory-column">
            <TechnologyStack />
            <LanguagesCard />
          </div>
        </div>
      </div>
    </section>
  );
};
