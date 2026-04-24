import { useLanguage } from '../../context/LanguageContext';

export const Projects = () => {
  const { t } = useLanguage();

  return (
    <section className="py-32 px-8 max-w-7xl mx-auto" id="projects">
      <h2 className="font-headline text-4xl md:text-6xl font-bold tracking-tighter mb-20">
        {t('projects', 'title')}
      </h2>
      
      <div className="group relative glass-card p-1 transition-all duration-500 hover:shadow-[0_0_50px_rgba(0,212,255,0.15)]">
        <div className="grid md:grid-cols-2 gap-12 p-8">
          <div className="overflow-hidden">
            <img
              alt="Project Sabdibus"
              className="w-full aspect-video object-cover grayscale group-hover:grayscale-0 transition-all duration-700 scale-100 group-hover:scale-105"
              src="https://lh3.googleusercontent.com/aida-public/AB6AXuDVeNTRnR64DRQOl3tty2Py-0TEt1O2rrrLVyXLAVibwqiGAgw4AzPfIYDltP781LaTy-enwmWCl6To-LCqkWgCjpQW5mKZXIvV-ruv_iDhjw4MN8xzOUFO3fgS968euWFZaGqb8JRjJm76WQuGuGXTWaY4OwVOr7zxJZiGt8qQspztqTt_qjf0cKDPiZVfQwwoJwhBe3NWbltcG64SSe7qZGFWGqjZzsFlAVQWwBi-_QlaGU6si9dpnY_9ZQcWzno3giD-pEc8xwna"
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
              className="group flex items-center gap-2 text-primary font-label text-sm tracking-widest uppercase font-bold transition-all hover:gap-4"
            >
              {t('projects', 'launch')}{" "}
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2.5} stroke="currentColor" className="w-4 h-4 text-sm">
                <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 19.5 15-15m0 0H8.25m11.25 0v11.25" />
              </svg>
            </a>
          </div>
        </div>
      </div>
    </section>
  );
};
