import {
  Cloud, Layers3, Network, Server, ShieldCheck, Smartphone,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { Translations } from '../i18n/es';

type TrajectoryKey = keyof Translations['trajectory'];

interface Topic {
  title: TrajectoryKey;
  description: TrajectoryKey;
  icon: LucideIcon;
}

interface Experience {
  organization: string;
  role: TrajectoryKey;
  department: TrajectoryKey;
  start: TrajectoryKey;
  end?: TrajectoryKey;
  description: TrajectoryKey;
  areas: readonly Topic[];
  projectIds: readonly string[];
  logo?: string;
}

export const experiences: readonly Experience[] = [
  {
    organization: 'Municipalidad de Córdoba',
    role: 'municipalityRole',
    department: 'municipalityDepartment',
    start: 'municipalityStart',
    description: 'municipalityDescription',
    areas: [
      { title: 'appsTitle', description: 'appsDescription', icon: Smartphone },
      { title: 'integrationsTitle', description: 'integrationsDescription', icon: Network },
      { title: 'backendTitle', description: 'backendDescription', icon: Server },
    ],
    projectIds: ['mi-docta', 'actas'],
  },
];

interface EducationEntry {
  institution: string;
  period: string;
  degree: TrajectoryKey;
  description: TrajectoryKey;
  average: TrajectoryKey;
  primary?: boolean;
  logo?: string;
}

export const educationTimeline: readonly EducationEntry[] = [
  {
    institution: 'Universidad Tecnológica Nacional · Facultad Regional Córdoba',
    period: '2022–2026',
    degree: 'utnDegree',
    description: 'utnDescription',
    average: 'utnAverage',
    primary: true,
  },
  {
    institution: 'Poplars School',
    period: '2016–2021',
    degree: 'poplarsDegree',
    description: 'poplarsDescription',
    average: 'poplarsAverage',
  },
];

interface TechnologyGroup {
  title: TrajectoryKey;
  items: readonly (readonly [name: string, brand: string])[];
}

export const technologyGroups: readonly TechnologyGroup[] = [
  {
    title: 'techFrontend',
    items: [
      ['TypeScript', 'typescript'], ['React', 'react'], ['React Native', 'reactnative'],
      ['Vue.js', 'vuejs'], ['Quasar', 'quasar'], ['JavaScript', 'javascript'],
      ['Next.js', 'nextjs'], ['Capacitor', 'capacitor'],
    ],
  },
  {
    title: 'techBackend',
    items: [
      ['Python', 'python'], ['FastAPI', 'fastapi'], ['Node.js', 'nodejs'],
      ['Express', 'express'], ['.NET', 'dotnetcore'],
    ],
  },
  {
    title: 'techData',
    items: [
      ['SQL Server', 'microsoftsqlserver'], ['PostgreSQL', 'postgresql'],
      ['Supabase', 'supabase'], ['Redis', 'redis'],
    ],
  },
  {
    title: 'techTools',
    items: [
      ['AWS', 'amazonwebservices'], ['Docker', 'docker'], ['Git', 'git'],
      ['GitHub', 'github'], ['RabbitMQ', 'rabbitmq'], ['Grafana', 'grafana'], ['Postman', 'postman'],
    ],
  },
];

export const technicalFocus: readonly Topic[] = [
  { title: 'architectureTitle', description: 'architectureDescription', icon: Layers3 },
  { title: 'apiTitle', description: 'apiDescription', icon: Network },
  { title: 'cloudTitle', description: 'cloudDescription', icon: Cloud },
  { title: 'reliabilityTitle', description: 'reliabilityDescription', icon: ShieldCheck },
];

interface LanguageEntry {
  name: TrajectoryKey;
  level: TrajectoryKey;
  certification?: TrajectoryKey;
  description?: TrajectoryKey;
}

export const languages: readonly LanguageEntry[] = [
  { name: 'spanish', level: 'spanishLevel' },
  { name: 'english', level: 'englishLevel', certification: 'cambridge', description: 'englishDesc' },
];
