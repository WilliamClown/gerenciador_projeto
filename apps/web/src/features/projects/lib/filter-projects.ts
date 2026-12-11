import { PROJECT_STATUSES, type Project, type ProjectStatus } from '@gerenciador/shared';
import { normalizeText } from '@/shared/lib/text';

export type ProjectStatusFilter = ProjectStatus | 'all';
export type ProjectFilters = { query: string; status: ProjectStatusFilter };

export function parseStatusParam(value: string | null): ProjectStatusFilter {
  return PROJECT_STATUSES.find((status) => status === value) ?? 'all';
}

export function filterProjects(projects: readonly Project[], filters: ProjectFilters): Project[] {
  const query = normalizeText(filters.query);
  return projects.filter((project) => {
    if (filters.status !== 'all' && project.status !== filters.status) return false;
    if (query === '') return true;
    return normalizeText(`${project.name} ${project.description}`).includes(query);
  });
}
