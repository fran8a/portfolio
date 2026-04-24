import { useLanguage } from '../../context/LanguageContext';

export const Contact = () => {
  const { t } = useLanguage();

  const waUrl = `https://wa.me/542966231842?text=${encodeURIComponent(t('contact', 'waText'))}`;
  const mailUrl = `https://mail.google.com/mail/?view=cm&to=franochoarodriguez@gmail.com&su=${encodeURIComponent(t('contact', 'mailSubject'))}`;

  return (
    <section className="py-32 px-8 max-w-4xl mx-auto text-center" id="contact">
      <h2 className="font-headline text-4xl md:text-6xl font-bold tracking-tighter mb-8">
        {t('contact', 'title')}
      </h2>
      <p className="text-on-surface-variant text-lg mb-16">
        {t('contact', 'desc')}
      </p>

      <div className="grid md:grid-cols-3 gap-8 mb-16">
        <a
          href={mailUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-surface-container p-8 hover:bg-surface-container-high transition-colors group"
        >
          <span className="material-symbols-outlined text-primary mb-4 block scale-125 group-hover:rotate-12 transition-transform">
            mail
          </span>
          <span className="block font-label text-[10px] uppercase tracking-widest opacity-50 mb-2">
            Email
          </span>
          <span className="text-sm font-medium">
            franochoarodriguez@gmail.com
          </span>
        </a>

        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-surface-container p-8 hover:bg-surface-container-high transition-colors group"
        >
          <span className="material-symbols-outlined text-primary mb-4 block scale-125 group-hover:rotate-12 transition-transform">
            call
          </span>
          <span className="block font-label text-[10px] uppercase tracking-widest opacity-50 mb-2">
            WhatsApp
          </span>
          <span className="text-sm font-medium">+54 2966 231842</span>
        </a>

        <a
          href="https://linkedin.com/in/fran-ochoa"
          target="_blank"
          rel="noopener noreferrer"
          className="bg-surface-container p-8 hover:bg-surface-container-high transition-colors group"
        >
          <span className="material-symbols-outlined text-primary mb-4 block scale-125 group-hover:rotate-12 transition-transform">
            share
          </span>
          <span className="block font-label text-[10px] uppercase tracking-widest opacity-50 mb-2">
            LinkedIn
          </span>
          <span className="text-sm font-medium">/in/fran-ochoa</span>
        </a>
      </div>

      <a
        href={waUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-block w-full md:w-auto bg-primary-container text-on-primary-fixed px-16 py-5 font-label font-bold text-sm tracking-[0.2em] uppercase hover:shadow-[0_0_35px_rgba(0,212,255,0.3)] transition-all"
      >
        {t('contact', 'sendMsg')}
      </a>
    </section>
  );
};
