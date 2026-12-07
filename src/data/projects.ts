import { en } from '../i18n/en';
import { es } from '../i18n/es';
import type { Translations } from '../i18n/es';

type ProjectId = keyof Translations['projectCases'];

interface Project {
  id: ProjectId;
  image: string;
  tags: readonly string[];
  href: string | null;
  resultSource?: string;
}

const projectCases = { es: es.projectCases, en: en.projectCases };

export const getProjectCase = (language: keyof typeof projectCases, id: ProjectId) =>
  projectCases[language][id];

// Set href to null for private projects. Keep one unique id and cover per project.
export const projects: readonly Project[] = [
  {
    id: 'mi-docta',
    image: '/projects/mi-docta.webp',
    tags: ['React', 'React Native', '.NET', 'C#', 'FastAPI'],
    href: 'https://cordoba.gob.ar/mi-docta/',
    resultSource: 'https://cordoba.gob.ar/primer-mes-midocta/',
  },
  {
    id: 'movi',
    image: '/projects/movi.webp',
    tags: ['FastAPI', 'Vue 3', 'Quasar', 'PostgreSQL', 'RabbitMQ'],
    href: 'https://movi.cordoba.gob.ar/#/',
    resultSource: 'https://www.cordobafederal.ar/d/noticias/cordoba-habilito-a-mas-de-4600-choferes-de-aplicaciones-y-avanza-hacia-el-monitoreo-e-3916/',
  },
  {
    id: 'actas',
    image: '/projects/actas.webp',
    tags: ['Quasar', 'Vue 3', 'Capacitor', 'Offline-first'],
    href: 'https://actas.cordoba.gob.ar/login',
  },
  {
    id: 'sabdibus',
    image: '/sabDibus.png',
    tags: ['React', 'TypeScript', 'Vite'],
    href: 'https://sabdibus.vercel.app',
  },
  {
    id: 'bizarron',
    image: '/projects/bizarron.webp',
    tags: ['React', 'TypeScript', 'Konva', 'Supabase'],
    href: 'https://bizarron.app/',
  },
  {
    id: 'taskflow-ai',
    image: '/projects/taskflow-ai.webp',
    tags: ['Next.js', 'TypeScript', 'FastAPI', 'LangGraph'],
    href: 'https://taskflow-ai.ar/',
  },
];
