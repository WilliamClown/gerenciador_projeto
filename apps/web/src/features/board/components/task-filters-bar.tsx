import { TASK_PRIORITIES } from '@gerenciador/shared';
import { Search, X } from 'lucide-react';
import { TASK_PRIORITY_LABELS } from '@/shared/lib/labels';
import { Button } from '@/shared/ui/button';
import { Input } from '@/shared/ui/input';
import { Label } from '@/shared/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { parsePriorityParam, type TaskFilters } from '../lib/filter-tasks';

export function TaskFiltersBar({
  filters,
  hasFilters,
  shown,
  total,
  onQueryChange,
  onPriorityChange,
  onClear,
}: {
  filters: TaskFilters;
  hasFilters: boolean;
  shown: number;
  total: number;
  onQueryChange: (value: string) => void;
  onPriorityChange: (value: TaskFilters['priority']) => void;
  onClear: () => void;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div role="search" className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex flex-1 flex-col gap-2">
          <Label htmlFor="task-search">Buscar tarefas</Label>
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
            />
            <Input
              id="task-search"
              type="search"
              className="pl-9"
              placeholder="Título ou descrição"
              value={filters.query}
              onChange={(event) => onQueryChange(event.target.value)}
            />
          </div>
        </div>
        <div className="flex flex-col gap-2 sm:w-48">
          <Label htmlFor="task-priority-filter">Prioridade</Label>
          <Select
            value={filters.priority}
            onValueChange={(value) => onPriorityChange(parsePriorityParam(value))}
          >
            <SelectTrigger id="task-priority-filter">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas</SelectItem>
              {TASK_PRIORITIES.map((priority) => (
                <SelectItem key={priority} value={priority}>
                  {TASK_PRIORITY_LABELS[priority]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {hasFilters ? (
          <Button variant="outline" onClick={onClear}>
            <X aria-hidden /> Limpar filtros
          </Button>
        ) : null}
      </div>
      <p role="status" className="text-xs text-muted-foreground">
        {hasFilters
          ? `${shown} de ${total} ${total === 1 ? 'tarefa' : 'tarefas'}`
          : `${total} ${total === 1 ? 'tarefa' : 'tarefas'}`}
      </p>
    </div>
  );
}
