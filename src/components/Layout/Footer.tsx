export const Footer = () => (
  <footer className="site-shell relative z-10 text-sm text-on-surface-variant">
    <div className="site-footer-rule" aria-hidden="true" />
    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
      <p>© {new Date().getFullYear()} Francisco Ochoa Rodríguez</p>
      <a
        href="https://www.instagram.com/fran.8a/"
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex min-h-11 items-center rounded-(--control-radius) underline-offset-4 hover:text-primary hover:underline"
      >
        Instagram
      </a>
    </div>
  </footer>
);
