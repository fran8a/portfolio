import { ScrollProgress } from './components/Layout/ScrollProgress';
import { ThemeToggle } from './components/Layout/ThemeToggle';
import { LanguageToggle } from './components/Layout/LanguageToggle';
import { Footer } from './components/Layout/Footer';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';

import { Hero } from './components/Sections/Hero';
import { About } from './components/Sections/About';
import { Skills } from './components/Sections/Skills';
import { Projects } from './components/Sections/Projects';
import { Education } from './components/Sections/Education';
import { Contact } from './components/Sections/Contact';

function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
      <ScrollProgress />
      
      <main>
        <Hero />
        <About />
        <Skills />
        <Projects />
        <Education />
        <Contact />
      </main>
      
      <Footer />
      <ThemeToggle />
      <LanguageToggle />
    </LanguageProvider>
  </ThemeProvider>
  );
}

export default App;
