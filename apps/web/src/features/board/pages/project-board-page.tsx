import { FolderX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router';
import { ProjectFormDialog } from '@/features/projects';
import { useProject, useTasks } from '@/shared/api';
import { todayLocal } from '@/shared/lib/clock';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorState } from '@/shared/ui/error-state';
import { Skeleton } from '@/shared/ui/skeleton';
import { Board, type TaskFormTarget } from '../components/board';
import { ProjectHeader } from '../components/project-header';
import { TaskFiltersBar } from '../components/task-filters-bar';
import { useTaskFilters } from '../hooks/use-task-filters';
import { filterTasks } from '../lib/filter-tasks';

export function ProjectBoardPage() {
  const { projectId } = useParams();
  const projectQuery = useProject(projectId);
  const tasksQuery = useTasks(projectId);
  const { filters, hasFilters, setQuery, setPriority, clear } = useTaskFilters();
  const [editingProject, setEditingProject] = useState(false);
  const [taskForm, setTaskForm] = useState<TaskFormTarget>(null);

  const project = projectQuery.data;
  const tasks = useMemo(() => tasksQuery.data ?? [], [tasksQuery.data]);
  const visibleTasks = useMemo(() => filterTasks(tasks, filters), [tasks, filters]);
  usePageTitle(
    project ? project.name : projectQuery.isSuccess ? 'Projeto não encontrado' : 'Quadro',
  );

  if (projectQuery.isError || tasksQuery.isError) {
    return (
      <ErrorState
        onRetry={() => {
          void projectQuery.refetch();
          void tasksQuery.refetch();
        }}
      />
    );
  }
  if (projectQuery.isPending || tasksQuery.isPending) {
    return (
      <div role="status" aria-label="Carregando quadro" className="flex flex-col gap-6">
        <Skeleton className="h-24" />
        <div className="grid gap-4 lg:grid-cols-3">
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-64" />
          ))}
        </div>
      </div>
    );
  }
  if (!project || !projectId) {
    return (
      <EmptyState
        icon={<FolderX />}
        title="Projeto não encontrado"
        description="Ele pode ter sido excluído ou o endereço está incorreto."
        action={
          <Button asChild>
            <Link to="/projects">Ver projetos</Link>
          </Button>
        }
      />
    );
  }

  return (
    <section aria-labelledby="titulo-quadro" className="flex flex-col gap-6">
      <ProjectHeader
        project={project}
        tasks={tasks}
        onEdit={() => setEditingProject(true)}
        onCreateTask={() => setTaskForm({ status: 'todo' })}
      />
      <TaskFiltersBar
        filters={filters}
        hasFilters={hasFilters}
        shown={visibleTasks.length}
        total={tasks.length}
        onQueryChange={setQuery}
        onPriorityChange={setPriority}
        onClear={clear}
      />
      <Board
        projectId={projectId}
        tasks={tasks}
        visibleTasks={visibleTasks}
        today={todayLocal()}
        formTarget={taskForm}
        onFormTargetChange={setTaskForm}
      />
      {editingProject ? (
        <ProjectFormDialog
          open
          project={project}
          onOpenChange={(open) => !open && setEditingProject(false)}
        />
      ) : null}
    </section>
  );
}
