import {
  CircleCheck,
  CircleDashed,
  FolderKanban,
  LayoutDashboard,
  Loader,
  Plus,
  TriangleAlert,
} from 'lucide-react';
import { useMemo } from 'react';
import { Link } from 'react-router';
import { useProjects, useTasks } from '@/shared/api';
import { todayLocal } from '@/shared/lib/clock';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorState } from '@/shared/ui/error-state';
import { Skeleton } from '@/shared/ui/skeleton';
import { OverdueList } from '../components/overdue-list';
import { ProgressList } from '../components/progress-list';
import { StatCard } from '../components/stat-card';
import { buildDashboardSummary } from '../lib/summary';

export function DashboardPage() {
  usePageTitle('Painel');
  const projectsQuery = useProjects();
  const tasksQuery = useTasks();

  const summary = useMemo(
    () =>
      projectsQuery.data && tasksQuery.data
        ? buildDashboardSummary(projectsQuery.data, tasksQuery.data, todayLocal())
        : null,
    [projectsQuery.data, tasksQuery.data],
  );

  return (
    <section aria-labelledby="titulo-painel" className="flex flex-col gap-8">
      <header className="flex flex-col gap-1">
        <h1 id="titulo-painel" className="text-3xl font-semibold tracking-tight">
          Painel
        </h1>
        <p className="text-muted-foreground">
          Um resumo do que está acontecendo nos seus projetos.
        </p>
      </header>

      {projectsQuery.isError || tasksQuery.isError ? (
        <ErrorState
          onRetry={() => {
            void projectsQuery.refetch();
            void tasksQuery.refetch();
          }}
        />
      ) : !summary ? (
        <div
          role="status"
          aria-label="Carregando painel"
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5"
        >
          {[0, 1, 2, 3, 4].map((key) => (
            <Skeleton key={key} className="h-32" />
          ))}
        </div>
      ) : summary.totalProjects === 0 ? (
        <EmptyState
          icon={<LayoutDashboard />}
          title="Bem-vindo ao Gerenciador"
          description="Crie seu primeiro projeto para ver aqui o resumo das tarefas e do progresso."
          action={
            <Button asChild>
              <Link to="/projects">
                <Plus aria-hidden /> Criar projeto
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <StatCard
              label="Projetos ativos"
              value={summary.activeProjects}
              icon={FolderKanban}
              tone="primary"
              hint={`${summary.totalProjects} no total`}
            />
            <StatCard label="A fazer" value={summary.tasksByStatus.todo} icon={CircleDashed} />
            <StatCard
              label="Em andamento"
              value={summary.tasksByStatus.in_progress}
              icon={Loader}
              tone="primary"
            />
            <StatCard
              label="Concluído"
              value={summary.tasksByStatus.done}
              icon={CircleCheck}
              tone="success"
            />
            <StatCard
              label="Atrasadas"
              value={summary.overdue.length}
              icon={TriangleAlert}
              tone={summary.overdue.length > 0 ? 'danger' : 'default'}
            />
          </div>
          <div className="grid items-start gap-6 lg:grid-cols-2">
            <OverdueList items={summary.overdue} />
            <ProgressList items={summary.progressByProject} />
          </div>
        </>
      )}
    </section>
  );
}
