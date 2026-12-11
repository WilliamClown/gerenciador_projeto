import type { Project } from '@gerenciador/shared';
import { FolderKanban, Plus, SearchX } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { useDeleteProject, useProjects, useTasks } from '@/shared/api';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { ConfirmDialog } from '@/shared/ui/confirm-dialog';
import { EmptyState } from '@/shared/ui/empty-state';
import { ErrorState } from '@/shared/ui/error-state';
import { Skeleton } from '@/shared/ui/skeleton';
import { ProjectCard } from '../components/project-card';
import { ProjectFiltersBar } from '../components/project-filters';
import { ProjectFormDialog } from '../components/project-form-dialog';
import { useProjectFilters } from '../hooks/use-project-filters';
import { filterProjects } from '../lib/filter-projects';
import { statsByProject, statsFor } from '../lib/project-stats';

type FormTarget = { project?: Project } | null;

export function ProjectsPage() {
  usePageTitle('Projetos');
  const projectsQuery = useProjects();
  const tasksQuery = useTasks();
  const deleteProject = useDeleteProject();
  const { filters, hasFilters, setQuery, setStatus, clear } = useProjectFilters();
  const [formTarget, setFormTarget] = useState<FormTarget>(null);
  const [deleting, setDeleting] = useState<Project | null>(null);

  const stats = useMemo(() => statsByProject(tasksQuery.data ?? []), [tasksQuery.data]);
  const projects = projectsQuery.data;
  const visible = useMemo(
    () => (projects ? filterProjects(projects, filters) : []),
    [projects, filters],
  );

  const openCreate = () => setFormTarget({});
  const deletingTasks = deleting ? statsFor(stats, deleting.id).total : 0;

  return (
    <section aria-labelledby="titulo-projetos" className="flex flex-col gap-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 id="titulo-projetos" className="text-3xl font-semibold tracking-tight">
            Projetos
          </h1>
          <p className="text-muted-foreground">
            Organize o trabalho em projetos e acompanhe o progresso.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus aria-hidden /> Novo projeto
        </Button>
      </header>

      {projectsQuery.isError || tasksQuery.isError ? (
        <ErrorState
          onRetry={() => {
            void projectsQuery.refetch();
            void tasksQuery.refetch();
          }}
        />
      ) : projectsQuery.isPending || tasksQuery.isPending ? (
        <div
          role="status"
          aria-label="Carregando projetos"
          className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
        >
          {[0, 1, 2].map((key) => (
            <Skeleton key={key} className="h-44" />
          ))}
        </div>
      ) : projects && projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban />}
          title="Nenhum projeto ainda"
          description="Crie seu primeiro projeto para começar a organizar as tarefas."
          action={
            <Button onClick={openCreate}>
              <Plus aria-hidden /> Criar primeiro projeto
            </Button>
          }
        />
      ) : (
        <>
          <ProjectFiltersBar
            filters={filters}
            onQueryChange={setQuery}
            onStatusChange={setStatus}
          />
          {visible.length === 0 ? (
            <EmptyState
              icon={<SearchX />}
              title="Nenhum projeto encontrado"
              description="Nenhum projeto corresponde aos filtros aplicados."
              action={
                hasFilters ? (
                  <Button variant="outline" onClick={clear}>
                    Limpar filtros
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((project) => (
                <li key={project.id} className="flex">
                  <ProjectCard
                    project={project}
                    stats={statsFor(stats, project.id)}
                    onEdit={() => setFormTarget({ project })}
                    onDelete={() => setDeleting(project)}
                  />
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {formTarget ? (
        <ProjectFormDialog
          open
          project={formTarget.project}
          onOpenChange={(open) => !open && setFormTarget(null)}
        />
      ) : null}
      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Excluir "${deleting?.name ?? ''}"?`}
        description={
          deletingTasks > 0
            ? `Isso também exclui ${deletingTasks} ${deletingTasks === 1 ? 'tarefa' : 'tarefas'} do projeto. Essa ação não pode ser desfeita.`
            : 'Essa ação não pode ser desfeita.'
        }
        onConfirm={() => {
          if (!deleting) return;
          deleteProject.mutate(deleting.id, {
            onSuccess: () => toast.success('Projeto excluído.'),
          });
          setDeleting(null);
        }}
      />
    </section>
  );
}
