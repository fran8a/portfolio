import { ArrowUpRight, BriefcaseBusiness, Download, GitFork, Mail, MessageCircle } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export const Contact = () => {
  const { t } = useLanguage();

  const waUrl = `https://wa.me/542966231842?text=${encodeURIComponent(t('contact', 'waText'))}`;
  const mailUrl = `https://mail.google.com/mail/?view=cm&to=franochoarodriguez@gmail.com&su=${encodeURIComponent(t('contact', 'mailSubject'))}`;

  const directLinks = [
    { label: 'Email', value: 'franochoarodriguez@gmail.com', href: mailUrl, icon: Mail },
    { label: 'WhatsApp', value: '+54 2966 231842', href: waUrl, icon: MessageCircle },
    { label: 'LinkedIn', value: 'linkedin.com/in/fran-ochoa', href: 'https://linkedin.com/in/fran-ochoa', icon: BriefcaseBusiness },
    { label: 'GitHub', value: 'github.com/fran8a', href: 'https://github.com/fran8a', icon: GitFork },
  ];

  return (
    <section id="contact" tabIndex={-1} aria-labelledby="contact-title" className="section-spacing">
      <div className="site-shell">
        <div className="grid grid-cols-1 items-start gap-(--section-gap) lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 id="contact-title" className="section-title">{t('contact', 'title')}</h2>
            <p className="section-copy mt-4 max-w-md">{t('contact', 'desc')}</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <a href={waUrl} target="_blank" rel="noopener noreferrer" className="site-control site-control--primary">
                {t('contact', 'sendMsg')}
                <ArrowUpRight className="site-arrow [--arrow-x:2px] [--arrow-y:-2px]" size={16} strokeWidth={1.75} aria-hidden="true" />
              </a>
              <a href={t('hero', 'cvPath')} download className="site-control">
                {t('hero', 'downloadCv')}
                <Download size={16} strokeWidth={1.75} aria-hidden="true" />
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <h3 className="mb-3 font-label text-sm font-bold text-on-surface-variant">
              {t('contact', 'directLinks')}
            </h3>
            <ul className="grid grid-cols-1 gap-3 min-[42rem]:grid-cols-2">
              {directLinks.map(({ label, value, href, icon: Icon }) => (
                <li key={label} className="min-w-0">
                  <a href={href} target="_blank" rel="noopener noreferrer" className="site-card site-card--link grid h-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4">
                    <Icon size={19} strokeWidth={1.75} className="text-primary" aria-hidden="true" />
                    <span>
                      <span className="block font-label text-sm font-bold">{label}</span>
                      <span className="mt-0.5 block text-sm wrap-anywhere text-on-surface-variant">{value}</span>
                    </span>
                    <ArrowUpRight className="site-arrow text-on-surface-variant [--arrow-x:2px] [--arrow-y:-2px]" size={16} strokeWidth={1.75} aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
};
