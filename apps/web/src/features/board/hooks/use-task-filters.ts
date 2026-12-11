import { useSearchParams } from 'react-router';
import {
  hasActiveFilters,
  parsePriorityParam,
  type PriorityFilter,
  type TaskFilters,
} from '../lib/filter-tasks';

/** Filtros do quadro na URL (`?q=&priority=`). */
export function useTaskFilters() {
  const [params, setParams] = useSearchParams();
  const filters: TaskFilters = {
    query: params.get('q') ?? '',
    priority: parsePriorityParam(params.get('priority')),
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
    hasFilters: hasActiveFilters(filters),
    setQuery: (value: string) => update('q', value),
    setPriority: (value: PriorityFilter) => update('priority', value),
    clear: () => setParams(new URLSearchParams(), { replace: true }),
  };
}
