import { ArrowUpRight, Download } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

const contactLogos = {
  gmail: 'M24 5.457v13.909c0 .904-.732 1.636-1.636 1.636h-3.818v-9.273L12 16.64l-6.546-4.911v9.273H1.636A1.636 1.636 0 0 1 0 19.366V5.457c0-2.023 2.309-3.178 3.927-1.964L12 9.548l8.073-6.055C21.69 2.28 24 3.434 24 5.457z',
  whatsapp: 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.174.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.049-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.273.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.095 3.2 5.076 4.487.709.306 1.262.489 1.693.626.712.226 1.36.194 1.872.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.174-1.413-.074-.124-.272-.198-.57-.347M12.05 21.785h-.004a9.87 9.87 0 0 1-5.031-1.377l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.002-5.45 4.436-9.884 9.888-9.884a9.82 9.82 0 0 1 6.988 2.898 9.82 9.82 0 0 1 2.893 6.994c-.002 5.45-4.437 9.883-9.885 9.883m8.413-18.3A11.82 11.82 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.141 1.588 5.945L.057 24l6.305-1.654a11.88 11.88 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.82 11.82 0 0 0-3.48-8.413z',
  linkedin: 'M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.85 0-2.13 1.44-2.13 2.94v5.67H9.35V9h3.42v1.57h.05a3.75 3.75 0 0 1 3.37-1.85c3.61 0 4.27 2.37 4.27 5.46zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zm1.78 13.02H3.56V9h3.56zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.22.79 24 1.77 24h20.45c.98 0 1.78-.78 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z',
  github: 'M12 0C5.37 0 0 5.37 0 12c0 5.3 3.44 9.8 8.21 11.39.6.11.82-.26.82-.58 0-.29-.01-1.04-.02-2.04-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.33-1.76-1.33-1.76-1.09-.74.08-.73.08-.73 1.21.08 1.84 1.23 1.84 1.23 1.07 1.83 2.81 1.3 3.49.99.11-.77.42-1.3.76-1.6-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.12-.3-.54-1.52.12-3.17 0 0 1.01-.32 3.3 1.23a11.53 11.53 0 0 1 6 0c2.29-1.55 3.3-1.23 3.3-1.23.66 1.65.24 2.87.12 3.17.77.84 1.24 1.91 1.24 3.22 0 4.61-2.81 5.63-5.49 5.93.43.37.82 1.1.82 2.22 0 1.6-.01 2.89-.01 3.28 0 .32.22.7.83.58A12 12 0 0 0 24 12C24 5.37 18.63 0 12 0z',
};

export const Contact = () => {
  const { t } = useLanguage();

  const waUrl = `https://wa.me/542966231842?text=${encodeURIComponent(t('contact', 'waText'))}`;
  const mailUrl = `https://mail.google.com/mail/?view=cm&to=franochoarodriguez@gmail.com&su=${encodeURIComponent(t('contact', 'mailSubject'))}`;

  const directLinks = [
    { label: 'Email', value: 'franochoarodriguez@gmail.com', href: mailUrl, logo: contactLogos.gmail },
    { label: 'WhatsApp', value: '+54 2966 231842', href: waUrl, logo: contactLogos.whatsapp },
    { label: 'LinkedIn', value: 'linkedin.com/in/fran-ochoa', href: 'https://linkedin.com/in/fran-ochoa', logo: contactLogos.linkedin },
    { label: 'GitHub', value: 'github.com/fran8a', href: 'https://github.com/fran8a', logo: contactLogos.github },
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
              {directLinks.map(({ label, value, href, logo }) => (
                <li key={label} className="min-w-0">
                  <a href={href} target="_blank" rel="noopener noreferrer" className="site-card site-card--link grid h-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4">
                    <svg viewBox="0 0 24 24" className="size-5 fill-current text-on-surface" aria-hidden="true">
                      <path d={logo} />
                    </svg>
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
