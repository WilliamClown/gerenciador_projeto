import { useSearchParams } from 'react-router';
import {
  parseStatusParam,
  type ProjectFilters,
  type ProjectStatusFilter,
} from '../lib/filter-projects';

/** Filtros na URL (`?q=&status=`): sobrevivem ao recarregar e podem ser compartilhados. */
export function useProjectFilters() {
  const [params, setParams] = useSearchParams();
  const filters: ProjectFilters = {
    query: params.get('q') ?? '',
    status: parseStatusParam(params.get('status')),
  };

  const update = (key: string, value: string) =>
    setParams(
      (previous) => {
        const next = new URLSearchParams(previous);
        if (value === '' || value === 'all') next.delete(key);
        else next.set(key, value);
        return next;
      },
      { replace: true },
    );

  return {
    filters,
    hasFilters: filters.query.trim() !== '' || filters.status !== 'all',
    setQuery: (value: string) => update('q', value),
    setStatus: (value: ProjectStatusFilter) => update('status', value),
    clear: () => setParams(new URLSearchParams(), { replace: true }),
  };
}
