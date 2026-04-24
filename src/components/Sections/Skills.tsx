import { useLanguage } from '../../context/LanguageContext';

export const Skills = () => {
  const { t } = useLanguage();

  const skills = [
    'Java', 'JavaScript', 'Python', 'React', 'Node.js', 'Spring Boot',
    'MySQL', 'PostgreSQL', 'Git', 'RESTful APIs', 'Scrum', 'Postman'
  ];

  return (
    <section className="py-32 bg-surface-container-low" id="skills">
      <div className="max-w-7xl mx-auto px-8">
        <div className="flex items-end justify-between mb-20 border-b border-outline-variant/20 pb-8">
          <h2 className="font-headline text-4xl md:text-6xl font-bold tracking-tighter">
            {t('skills', 'title')}
          </h2>
          <span className="font-label text-primary-container text-xs tracking-widest">
            SKILLS_DB.INIT()
          </span>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          {skills.map((skill, index) => (
            <div
              key={index}
              className="group relative bg-surface-container-highest p-6 transition-all hover:-translate-y-1 hover:bg-primary-container"
            >
              <span className="text-on-surface group-hover:text-on-primary font-label font-bold text-xs tracking-widest uppercase">
                {skill}
              </span>
              <div className="mt-4 h-1 w-0 group-hover:w-full bg-on-primary transition-all duration-300"></div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
