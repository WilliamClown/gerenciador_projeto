import { projectProgress, type Project, type Task } from '@gerenciador/shared';
import { ArrowLeft, CalendarDays, Pencil, Plus } from 'lucide-react';
import { Link } from 'react-router';
import { cn } from '@/shared/lib/cn';
import { formatDate, formatPercent } from '@/shared/lib/format';
import { PROJECT_COLOR_CLASSES, PROJECT_STATUS_LABELS } from '@/shared/lib/labels';
import { Badge } from '@/shared/ui/badge';
import { Button } from '@/shared/ui/button';
import { Progress } from '@/shared/ui/progress';

export function ProjectHeader({
  project,
  tasks,
  onEdit,
  onCreateTask,
}: {
  project: Project;
  tasks: readonly Task[];
  onEdit: () => void;
  onCreateTask: () => void;
}) {
  const progress = projectProgress(tasks);
  const done = tasks.filter((task) => task.status === 'done').length;
  return (
    <header className="flex flex-col gap-5">
      <Link
        to="/projects"
        className="inline-flex w-fit items-center gap-1.5 rounded-sm text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft aria-hidden className="size-4" /> Projetos
      </Link>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <div className="flex items-center gap-3">
            <span
              aria-hidden
              className={cn(
                'h-8 w-1.5 shrink-0 rounded-full',
                PROJECT_COLOR_CLASSES[project.color],
              )}
            />
            <h1 id="titulo-quadro" className="text-3xl font-semibold tracking-tight break-words">
              {project.name}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <Badge variant="secondary">{PROJECT_STATUS_LABELS[project.status]}</Badge>
            {project.dueDate ? (
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays aria-hidden className="size-4" />
                Entrega em {formatDate(project.dueDate)}
              </span>
            ) : null}
          </div>
          {project.description ? (
            <p className="max-w-2xl text-sm text-muted-foreground">{project.description}</p>
          ) : null}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={onEdit}>
            <Pencil aria-hidden /> Editar projeto
          </Button>
          <Button onClick={onCreateTask}>
            <Plus aria-hidden /> Nova tarefa
          </Button>
        </div>
      </div>
      <div className="flex max-w-md flex-col gap-1.5">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>
            {done} de {tasks.length}{' '}
            {tasks.length === 1 ? 'tarefa concluída' : 'tarefas concluídas'}
          </span>
          <span className="font-medium text-foreground tabular-nums">
            {formatPercent(progress)}
          </span>
        </div>
        <Progress
          value={Math.round(progress * 100)}
          aria-label="Progresso do projeto"
          indicatorClassName={PROJECT_COLOR_CLASSES[project.color]}
        />
      </div>
    </header>
  );
}
