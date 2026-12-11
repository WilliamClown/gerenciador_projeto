import type { Project } from '@gerenciador/shared';
import { CalendarDays, ListChecks, MoreHorizontal, Pencil, Trash2 } from 'lucide-react';
import { Link } from 'react-router';
import { formatDate, formatPercent } from '@/shared/lib/format';
import { PROJECT_COLOR_CLASSES, PROJECT_STATUS_LABELS } from '@/shared/lib/labels';
import { cn } from '@/shared/lib/cn';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Card } from '@/shared/ui/card';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/shared/ui/dropdown-menu';
import { Progress } from '@/shared/ui/progress';
import type { ProjectStats } from '../lib/project-stats';

const STATUS_VARIANT = { active: 'success', paused: 'warning', completed: 'default' } as const;

export function ProjectCard({
  project,
  stats,
  onEdit,
  onDelete,
}: {
  project: Project;
  stats: ProjectStats;
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Card className="group relative flex w-full flex-col overflow-hidden transition-all duration-200 focus-within:shadow-lg hover:-translate-y-0.5 hover:shadow-lg">
      <div aria-hidden className={cn('h-1.5', PROJECT_COLOR_CLASSES[project.color])} />
      <div className="flex flex-1 flex-col gap-4 p-5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate text-lg font-semibold tracking-tight">
              <Link
                to={`/projects/${project.id}`}
                className="rounded-sm after:absolute after:inset-0 after:content-[''] focus-visible:after:rounded-xl"
              >
                {project.name}
              </Link>
            </h2>
            <Badge variant={STATUS_VARIANT[project.status]} className="mt-2">
              {PROJECT_STATUS_LABELS[project.status]}
            </Badge>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="relative z-10 -mt-1 -mr-2 size-8"
                aria-label={`Ações do projeto ${project.name}`}
              >
                <MoreHorizontal aria-hidden />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onSelect={onEdit}>
                <Pencil aria-hidden /> Editar
              </DropdownMenuItem>
              <DropdownMenuItem
                onSelect={onDelete}
                className="text-destructive data-[highlighted]:text-destructive"
              >
                <Trash2 aria-hidden /> Excluir
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {project.description ? (
          <p className="line-clamp-2 text-sm text-muted-foreground">{project.description}</p>
        ) : null}

        <div className="mt-auto flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <ListChecks aria-hidden className="size-3.5" />
                {stats.done} de {stats.total} {stats.total === 1 ? 'tarefa' : 'tarefas'}
              </span>
              <span className="font-medium text-foreground tabular-nums">
                {formatPercent(stats.progress)}
              </span>
            </div>
            <Progress
              value={Math.round(stats.progress * 100)}
              aria-label={`Progresso de ${project.name}`}
              indicatorClassName={PROJECT_COLOR_CLASSES[project.color]}
            />
          </div>
          {project.dueDate ? (
            <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
              <CalendarDays aria-hidden className="size-3.5" />
              Entrega em {formatDate(project.dueDate)}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
