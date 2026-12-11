import { PROJECT_STATUSES } from '@gerenciador/shared';
import { Search } from 'lucide-react';
import { PROJECT_STATUS_LABELS } from '@/shared/lib/labels';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { parseStatusParam, type ProjectFilters } from '../lib/filter-projects';

export function ProjectFiltersBar({
  filters,
  onQueryChange,
  onStatusChange,
}: {
  filters: ProjectFilters;
  onQueryChange: (value: string) => void;
  onStatusChange: (value: ProjectFilters['status']) => void;
}) {
  return (
    <div role="search" className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex flex-1 flex-col gap-2">
        <Label htmlFor="project-search">Buscar projetos</Label>
        <div className="relative">
          <Search
            aria-hidden
            className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            id="project-search"
            type="search"
            className="pl-9"
            placeholder="Nome ou descrição"
            value={filters.query}
            onChange={(event) => onQueryChange(event.target.value)}
          />
        </div>
      </div>
      <div className="flex flex-col gap-2 sm:w-48">
        <Label htmlFor="project-status-filter">Status</Label>
        <Select
          value={filters.status}
          onValueChange={(value) => onStatusChange(parseStatusParam(value))}
        >
          <SelectTrigger id="project-status-filter">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos</SelectItem>
            {PROJECT_STATUSES.map((status) => (
              <SelectItem key={status} value={status}>
                {PROJECT_STATUS_LABELS[status]}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
