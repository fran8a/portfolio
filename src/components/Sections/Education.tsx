import { useLanguage } from '../../context/LanguageContext';

export const Education = () => {
  const { t } = useLanguage();

  return (
    <section className="py-32 bg-surface-container-low" id="education">
      <div className="max-w-7xl mx-auto px-8 grid md:grid-cols-2 gap-32">
        <div>
          <h2 className="font-headline text-4xl font-bold tracking-tighter mb-16">
            {t('education', 'title')}
          </h2>
          <div className="relative pl-10 border-l-2 timeline-line border-outline-variant/30 space-y-16">
            
            {/* Node 1 */}
            <div className="relative group">
              <div className="absolute -left-[45px] top-2 w-4 h-4 rounded-full bg-primary ring-4 ring-background transition-colors"></div>
              <span className="font-label text-xs text-primary-container tracking-[0.2em] uppercase">
                2022 — 2026
              </span>
              <h4 className="font-headline text-2xl font-bold mt-2">UTN FRC</h4>
              <p className="text-on-surface-variant font-medium">
                {t('education', 'utnDegree')}
              </p>
              <div className="mt-4 flex items-center gap-2">
                <span className="text-xs font-label uppercase tracking-widest opacity-50">
                  {t('education', 'avg')}
                </span>
                <span className="text-primary font-bold">{t('education', 'utnAverage')}</span>
              </div>
            </div>

            {/* Node 2 */}
            <div className="relative group">
              <div className="absolute -left-[45px] top-2 w-4 h-4 rounded-full bg-surface-container-highest ring-4 ring-background group-hover:bg-primary transition-colors"></div>
              <span className="font-label text-xs text-on-surface-variant tracking-[0.2em] uppercase">
                2016 — 2021
              </span>
              <h4 className="font-headline text-2xl font-bold mt-2">
                Poplars High School
              </h4>
              <p className="text-on-surface-variant font-medium">
                Bachelor’s Degree
              </p>
              <div className="mt-4 flex items-center gap-2">
                <span className="text-xs font-label uppercase tracking-widest opacity-50">
                  {t('education', 'avg')}
                </span>
                <span className="text-primary font-bold">8,40</span>
              </div>
              <div className="mt-2 text-xs font-mono text-on-surface-variant">
                Cambridge certifications: IGCSE, PET, KET
              </div>
            </div>

          </div>
        </div>

        <div>
          <h2 className="font-headline text-4xl font-bold tracking-tighter mb-16">
            {t('education', 'commTitle')}
          </h2>
          <div className="space-y-12">
            
            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <span className="font-headline text-xl font-bold">{t('education', 'spanish')}</span>
                <span className="font-label text-xs opacity-50 tracking-widest">
                  {t('education', 'spanishLevel')}
                </span>
              </div>
              <div className="h-1 w-full bg-surface-container-highest">
                <div
                  className="h-full bg-primary transition-all duration-1000"
                  style={{ width: "100%" }}
                ></div>
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex justify-between items-end">
                <span className="font-headline text-xl font-bold">{t('education', 'english')}</span>
                <span className="font-label text-xs opacity-50 tracking-widest">
                  {t('education', 'englishLevel')}
                </span>
              </div>
              <div className="h-1 w-full bg-surface-container-highest">
                <div
                  className="h-full bg-primary transition-all duration-1000"
                  style={{ width: "90%" }}
                ></div>
              </div>
              <p className="text-xs font-mono text-on-surface-variant">
                {t('education', 'englishDesc')}
              </p>
            </div>

          </div>
        </div>
      </div>
    </section>
  );
};
