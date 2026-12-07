import type { Ref } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { getProjectCase, projects } from '../../data/projects';
import { WorksWheel } from '../ui/WorksWheel';
import type { WorksWheelHandle } from '../ui/WorksWheel';

interface ProjectsProps {
  wheelHandleRef?: Ref<WorksWheelHandle>;
}

export const Projects = ({ wheelHandleRef }: ProjectsProps) => {
  const { t, language } = useLanguage();
  return (
    <section id="projects" tabIndex={-1} aria-labelledby="projects-title">
      <WorksWheel
        handleRef={wheelHandleRef}
        items={projects.map((project) => ({
          ...project,
          ...getProjectCase(language, project.id),
        }))}
        labels={{
          title: t('projects', 'title'),
          gallery: t('projects', 'gallery'),
          browse: t('projects', 'browse'),
          index: t('projects', 'index'),
          previous: t('projects', 'previous'),
          next: t('projects', 'next'),
          overview: t('projects', 'overview'),
          action: t('projects', 'viewSite'),
          private: t('projects', 'privateSrc'),
          newTab: t('projects', 'newTab'),
          problem: t('projects', 'problem'),
          role: t('projects', 'role'),
          solution: t('projects', 'solution'),
          result: t('projects', 'result'),
          source: t('projects', 'source'),
        }}
      />
    </section>
  );
};
