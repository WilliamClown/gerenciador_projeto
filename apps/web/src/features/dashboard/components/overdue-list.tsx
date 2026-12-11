import { CalendarCheck, TriangleAlert } from 'lucide-react';
import { Link } from 'react-router';
import { formatDate } from '@/shared/lib/format';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { ProjectColorDot } from '@/shared/ui/project-color-dot';
import type { OverdueTask } from '../lib/summary';

export function OverdueList({ items }: { items: readonly OverdueTask[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <TriangleAlert aria-hidden className="size-4 text-destructive" />
          Tarefas atrasadas
        </CardTitle>
        <CardDescription>Vencimento anterior a hoje e ainda não concluídas.</CardDescription>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <CalendarCheck aria-hidden className="size-4 text-success" />
            Nenhuma tarefa atrasada. Bom trabalho!
          </p>
        ) : (
          <ul className="divide-y">
            {items.map(({ task, project }) => (
              <li key={task.id}>
                <Link
                  to={`/projects/${project.id}`}
                  className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted"
                >
                  <span className="flex min-w-0 flex-col">
                    <span className="truncate text-sm font-medium">{task.title}</span>
                    <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                      <ProjectColorDot color={project.color} className="size-2" />
                      <span className="truncate">{project.name}</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-medium text-destructive">
                    {task.dueDate ? formatDate(task.dueDate) : null}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
