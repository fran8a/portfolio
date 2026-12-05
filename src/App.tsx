import { useRef } from 'react';
import { ScrollProgress } from './components/Layout/ScrollProgress';
import { Header } from './components/Layout/Header';
import { Footer } from './components/Layout/Footer';
import { AmbientBackground } from './components/ui/AmbientBackground';
import { LanguageProvider } from './context/LanguageContext';
import { ThemeProvider } from './context/ThemeContext';

import { Hero } from './components/Sections/Hero';
import { Projects } from './components/Sections/Projects';
import { Trajectory } from './components/Sections/Trajectory';
import { Contact } from './components/Sections/Contact';
import type { WorksWheelHandle } from './components/ui/WorksWheel';

function App() {
  const wheelHandleRef = useRef<WorksWheelHandle>(null);

  const handleSelectProject = (projectId: string, focusWheel?: boolean) => {
    wheelHandleRef.current?.selectProject(projectId, focusWheel);
  };

  return (
    <ThemeProvider>
      <LanguageProvider>
        <AmbientBackground />
        <ScrollProgress />
        <Header />

        <main id="main-content" tabIndex={-1} className="relative z-10">
          <Hero />
          <Projects wheelHandleRef={wheelHandleRef} />
          <Trajectory onSelectProject={handleSelectProject} />
          <Contact />
        </main>

        <Footer />
      </LanguageProvider>
    </ThemeProvider>
  );
}

export default App;
