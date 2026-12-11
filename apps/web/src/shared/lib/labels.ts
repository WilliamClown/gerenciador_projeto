import type { ProjectStatus, TaskPriority, TaskStatus } from '@gerenciador/shared';

export const TASK_STATUS_LABELS: Record<TaskStatus, string> = {
  todo: 'A fazer',
  in_progress: 'Em andamento',
  done: 'Concluído',
};

export const TASK_PRIORITY_LABELS: Record<TaskPriority, string> = {
  low: 'Baixa',
  medium: 'Média',
  high: 'Alta',
};

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  active: 'Ativo',
  paused: 'Pausado',
  completed: 'Concluído',
};

export const PROJECT_COLOR_LABELS = {
  slate: 'Cinza',
  red: 'Vermelho',
  orange: 'Laranja',
  amber: 'Âmbar',
  green: 'Verde',
  teal: 'Azul-petróleo',
  blue: 'Azul',
  violet: 'Violeta',
  pink: 'Rosa',
} as const;

/** Classes estáticas (o Tailwind não enxerga classes montadas dinamicamente). */
export const PROJECT_COLOR_CLASSES = {
  slate: 'bg-project-slate',
  red: 'bg-project-red',
  orange: 'bg-project-orange',
  amber: 'bg-project-amber',
  green: 'bg-project-green',
  teal: 'bg-project-teal',
  blue: 'bg-project-blue',
  violet: 'bg-project-violet',
  pink: 'bg-project-pink',
} as const;
