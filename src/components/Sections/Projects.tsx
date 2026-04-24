import { useLanguage } from '../../context/LanguageContext';

const ArrowIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 19.5 15-15m0 0H8.25m11.25 0v11.25" />
  </svg>
);

const LockIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4">
    <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 1 0-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 0 0 2.25-2.25v-6.75a2.25 2.25 0 0 0-2.25-2.25H6.75a2.25 2.25 0 0 0-2.25 2.25v6.75a2.25 2.25 0 0 0 2.25 2.25Z" />
  </svg>
);

interface MunicipalCardProps {
  name: string;
  description: string;
  tags: string[];
  href?: string;
  linkLabel: string;
  privateSrcLabel: string;
  index: number;
}

const MunicipalCard = ({ name, description, tags, href, linkLabel, privateSrcLabel, index }: MunicipalCardProps) => (
  <div
    className="glass-card p-6 flex flex-col gap-4 transition-all duration-300 hover:-translate-y-1 hover:shadow-[0_0_30px_rgba(0,212,255,0.12)]"
    style={{ animationDelay: `${index * 80}ms` }}
  >
    <div className="flex flex-wrap gap-2">
      {tags.map((tag) => (
        <span key={tag} className="bg-primary/10 text-primary px-2 py-0.5 text-[9px] uppercase font-bold tracking-widest">
          {tag}
        </span>
      ))}
    </div>

    <h4 className="font-headline text-xl font-bold">{name}</h4>
    <p className="text-on-surface-variant text-sm leading-relaxed flex-1">{description}</p>

    {href ? (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-2 text-primary font-label text-xs tracking-widest uppercase font-bold transition-all hover:gap-3 mt-auto"
      >
        {linkLabel} <ArrowIcon />
      </a>
    ) : (
      <span className="flex items-center gap-2 text-on-surface-variant font-label text-xs tracking-widest uppercase font-bold mt-auto opacity-60">
        <LockIcon /> {privateSrcLabel}
      </span>
    )}
  </div>
);

export const Projects = () => {
  const { t } = useLanguage();

  const municipalProjects: Omit<MunicipalCardProps, 'linkLabel' | 'privateSrcLabel' | 'index'>[] = [
    {
      name: t('projects', 'moviName'),
      description: t('projects', 'moviDesc'),
      tags: ['FastAPI', 'Python', 'Quasar', 'Vue 3', 'PostgreSQL', 'RabbitMQ'],
      href: 'https://movi.cordoba.gob.ar/#/',
    },
    {
      name: t('projects', 'midoctaName'),
      description: t('projects', 'midoctaDesc'),
      tags: ['React', 'React Native', '.NET', 'C#', 'Mobile'],
      href: 'https://cordoba.gob.ar/mi-docta/',
    },
    {
      name: t('projects', 'actasName'),
      description: t('projects', 'actasDesc'),
      tags: ['Quasar', 'Vue 3', 'Capacitor', 'Mobile', 'Offline-first'],
    },
  ];

  return (
    <section className="py-32 px-8 max-w-7xl mx-auto" id="projects">
      <h2 className="font-headline text-4xl md:text-6xl font-bold tracking-tighter mb-20">
        {t('projects', 'title')}
      </h2>

      <div className="group relative glass-card p-1 transition-all duration-500 hover:shadow-[0_0_50px_rgba(0,212,255,0.15)] mb-24">
        <div className="grid md:grid-cols-2 gap-12 p-8">
          <div className="overflow-hidden">
            <img
              alt="Project Sabdibus"
              className="w-full aspect-video object-cover grayscale group-hover:grayscale-0 transition-all duration-700 scale-100 group-hover:scale-105"
              src="/sabDibus.png"
            />
          </div>

          <div className="flex flex-col justify-center space-y-6">
            <div className="flex gap-4">
              <span className="bg-primary/10 text-primary px-3 py-1 text-[10px] uppercase font-bold tracking-widest">
                Web Dev
              </span>
              <span className="bg-primary/10 text-primary px-3 py-1 text-[10px] uppercase font-bold tracking-widest">
                Frontend
              </span>
            </div>

            <h3 className="font-headline text-3xl font-bold">Sabdibus</h3>
            <p className="text-on-surface-variant leading-relaxed">
              {t('projects', 'sabdiDesc')}
            </p>

            <a
              href="https://sabdibus.vercel.app"
              target="_blank"
              rel="noopener noreferrer"
              className="group/link flex items-center gap-2 text-primary font-label text-sm tracking-widest uppercase font-bold transition-all hover:gap-4"
            >
              {t('projects', 'launch')}{" "}
              <ArrowIcon />
            </a>
          </div>
        </div>
      </div>

      <div className="mb-12">
        <div className="flex items-center gap-4 mb-3">
          <div className="h-px flex-1 bg-outline-variant" />
          <span className="text-[10px] uppercase tracking-[0.2em] font-bold text-on-surface-variant">
            {t('projects', 'municipalSection')}
          </span>
          <div className="h-px flex-1 bg-outline-variant" />
        </div>
        <p className="text-center text-on-surface-variant text-sm max-w-2xl mx-auto">
          {t('projects', 'municipalSubtitle')}
        </p>
      </div>

      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 justify-items-center">
        {municipalProjects.map((proj, i) => (
          <MunicipalCard
            key={proj.name}
            {...proj}
            index={i}
            linkLabel={t('projects', 'viewSite')}
            privateSrcLabel={t('projects', 'privateSrc')}
          />
        ))}
      </div>
    </section>
  );
};
