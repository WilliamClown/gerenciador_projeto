import { Link } from 'react-router';
import { formatPercent } from '@/shared/lib/format';
import { PROJECT_COLOR_CLASSES } from '@/shared/lib/labels';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui/card';
import { ProjectColorDot } from '@/shared/ui/project-color-dot';
import { Progress } from '@/shared/ui/progress';
import type { ProjectProgress } from '../lib/summary';

export function ProgressList({ items }: { items: readonly ProjectProgress[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Progresso por projeto</CardTitle>
        <CardDescription>Tarefas concluídas sobre o total.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="flex flex-col gap-4">
          {items.map(({ project, total, done, progress }) => (
            <li key={project.id} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-3 text-sm">
                <Link
                  to={`/projects/${project.id}`}
                  className="flex min-w-0 items-center gap-2 rounded-sm font-medium hover:underline"
                >
                  <ProjectColorDot color={project.color} />
                  <span className="truncate">{project.name}</span>
                </Link>
                <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
                  {done}/{total} · {formatPercent(progress)}
                </span>
              </div>
              <Progress
                value={Math.round(progress * 100)}
                aria-label={`Progresso de ${project.name}`}
                indicatorClassName={PROJECT_COLOR_CLASSES[project.color]}
              />
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
