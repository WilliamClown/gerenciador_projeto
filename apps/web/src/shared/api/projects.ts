import type { CreateProjectInput, ProjectId, UpdateProjectInput } from '@gerenciador/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useRepositories } from '@/data/use-repositories';
import { errorMessage } from './error-message';
import { projectKeys, taskKeys } from './query-keys';

export function useProjects() {
  const { projects } = useRepositories();
  return useQuery({ queryKey: projectKeys.all, queryFn: () => projects.list() });
}

export function useProject(id: ProjectId | undefined) {
  const { projects } = useRepositories();
  return useQuery({
    queryKey: projectKeys.detail(id ?? ''),
    queryFn: () => projects.getById(id ?? ''),
    enabled: id !== undefined,
  });
}

export function useCreateProject() {
  const { projects } = useRepositories();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateProjectInput) => projects.create(input),
    onSuccess: () => client.invalidateQueries({ queryKey: projectKeys.all }),
    onError: (error) => toast.error(errorMessage(error, 'Não foi possível criar o projeto.')),
  });
}

export function useUpdateProject() {
  const { projects } = useRepositories();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: ProjectId; patch: UpdateProjectInput }) =>
      projects.update(id, patch),
    onSuccess: () => client.invalidateQueries({ queryKey: projectKeys.all }),
    onError: (error) => toast.error(errorMessage(error, 'Não foi possível salvar o projeto.')),
  });
}

export function useDeleteProject() {
  const { projects } = useRepositories();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: ProjectId) => projects.remove(id),
    onSuccess: () =>
      Promise.all([
        client.invalidateQueries({ queryKey: projectKeys.all }),
        client.invalidateQueries({ queryKey: taskKeys.all }),
      ]),
    onError: (error) => toast.error(errorMessage(error, 'Não foi possível excluir o projeto.')),
  });
}
