import type { Translations } from '../i18n/es';

type ProjectText = keyof Translations['projects'];

interface Project {
  id: string;
  title: string;
  descriptionKey: ProjectText;
  image: string;
  tags: readonly string[];
  href: string | null;
}

// Set href to null for private projects. Keep one unique id and cover per project.
export const projects: readonly Project[] = [
  {
    id: 'sabdibus',
    title: 'Sabdibus',
    descriptionKey: 'sabdiDesc',
    image: '/sabDibus.png',
    tags: ['Web Dev', 'Frontend'],
    href: 'https://sabdibus.vercel.app',
  },
  {
    id: 'bizarron',
    title: 'Bizarrón',
    descriptionKey: 'bizarronDesc',
    image: '/projects/bizarron.webp',
    tags: ['React', 'TypeScript', 'Konva', 'Supabase'],
    href: 'https://bizarron.app/',
  },
  {
    id: 'taskflow-ai',
    title: 'TaskFlow AI',
    descriptionKey: 'taskflowDesc',
    image: '/projects/taskflow-ai.webp',
    tags: ['Next.js', 'TypeScript', 'FastAPI', 'LangGraph'],
    href: 'https://taskflow-ai.ar/',
  },
  {
    id: 'movi',
    title: 'MOVILIDAD (Uber, Cabify, taxis, etc.)',
    descriptionKey: 'moviDesc',
    image: '/projects/movi.webp',
    tags: ['FastAPI', 'Python', 'Quasar', 'Vue 3', 'PostgreSQL', 'RabbitMQ'],
    href: 'https://movi.cordoba.gob.ar/#/',
  },
  {
    id: 'mi-docta',
    title: 'MiDocta',
    descriptionKey: 'midoctaDesc',
    image: '/projects/mi-docta.webp',
    tags: ['React', 'React Native', '.NET', 'C#', 'Mobile'],
    href: 'https://cordoba.gob.ar/mi-docta/',
  },
  {
    id: 'actas',
    title: 'Actas Municipales',
    descriptionKey: 'actasDesc',
    image: '/projects/actas.webp',
    tags: ['Quasar', 'Vue 3', 'Capacitor', 'Mobile', 'Offline-first'],
    href: 'https://actas.cordoba.gob.ar/login',
  },
];
