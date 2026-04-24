export const Footer = () => {
  return (
    <footer className="bg-surface-container-lowest border-t border-outline-variant/10 py-12 px-8">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row justify-between items-center gap-8">
        <div className="text-left">
          <span className="font-headline font-bold text-lg tracking-tight">
            Francisco Ochoa Rodríguez
          </span>
          <p className="font-label text-[10px] text-on-surface-variant tracking-widest mt-2">
            © 2024 | Architectural Pulse v1.0.2
          </p>
        </div>
        
        <div className="flex gap-12">
          <a
            href="https://github.com/fran8a"
            target="_blank"
            rel="noopener noreferrer"
            className="font-label text-xs tracking-widest uppercase hover:text-primary transition-colors"
          >
            GitHub
          </a>
          <a
            href="#"
            className="font-label text-xs tracking-widest uppercase hover:text-primary transition-colors"
          >
            LinkedIn
          </a>
          <a
             href="https://www.instagram.com/fran.8a/"
             target="_blank"
             rel="noopener noreferrer"
             className="font-label text-xs tracking-widest uppercase hover:text-primary transition-colors"
          >
            Instagram
          </a>
        </div>
      </div>
    </footer>
  );
};
