import { useLanguage } from '../../context/LanguageContext';

export const About = () => {
  const { t } = useLanguage();

  return (
    <section className="py-32 px-8 max-w-7xl mx-auto grid md:grid-cols-2 gap-20 items-center" id="about">
      <div className="relative group">
        <div className="absolute -inset-4 bg-primary/10 blur-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-1000"></div>
        <img
          alt="Profile Concept"
          className="w-full grayscale hover:grayscale-0 transition-all duration-700 rounded-lg relative z-10 border border-outline-variant/20"
          src="https://lh3.googleusercontent.com/aida-public/AB6AXuAkwVfUY3-IVf9qp-DtxVc3JETwHF2dIlHg-qy5db0kGEuH71aJ--vjLufGi-qwT5JAFBBnQwuX2ygHUB3YW0lsO0ShVqPhySi2H_e_QiaXhYdQGJyAWhzRBEBwrhD-GkZAPTLuObOsvrAaghrh4GgOj7LqBSRhzlDb9Mo_CQ5aNe1iUqnGVaEXiTVrsEtXHIWRR9AwtB7I9sT_8kMhEGLbfO5uX4KzIh3U_b5VXJ_RC8Gqk1_EsFGAu93YvEd1OTfTHm4FkHuFxXBN"
        />
      </div>

      <div className="space-y-8">
        <h2 className="font-headline text-4xl md:text-6xl font-bold tracking-tighter">
          {t('about', 'title')}
        </h2>
        <div className="space-y-6 text-on-surface-variant text-lg leading-relaxed">
          <p>{t('about', 'p1')}</p>
          <p>{t('about', 'p2')}</p>
          <div className="flex items-center gap-3 pt-4">
            <span className="text-red-500 font-bold">🔴⚪</span>
            <span className="font-headline tracking-tight uppercase text-sm">
              {t('about', 'river')}
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
