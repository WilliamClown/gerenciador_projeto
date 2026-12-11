import type {
  CreateTaskInput,
  ProjectId,
  Task,
  TaskId,
  UpdateTaskInput,
} from '@gerenciador/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useRepositories } from '@/data/use-repositories';
import { errorMessage } from './error-message';
import { applyMove, type Destination } from '@/shared/lib/task-order';
import { taskKeys } from './query-keys';

/** Sem `projectId`, lista as tarefas de todos os projetos. */
export function useTasks(projectId?: ProjectId) {
  const { tasks } = useRepositories();
  return useQuery({
    queryKey: taskKeys.list(projectId),
    queryFn: () => tasks.list(projectId === undefined ? undefined : { projectId }),
  });
}

export function useCreateTask() {
  const { tasks } = useRepositories();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: CreateTaskInput) => tasks.create(input),
    onSuccess: () => client.invalidateQueries({ queryKey: taskKeys.all }),
    onError: (error) => toast.error(errorMessage(error, 'Não foi possível criar a tarefa.')),
  });
}

export function useUpdateTask() {
  const { tasks } = useRepositories();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, patch }: { id: TaskId; patch: UpdateTaskInput }) => tasks.update(id, patch),
    onSuccess: () => client.invalidateQueries({ queryKey: taskKeys.all }),
    onError: (error) => toast.error(errorMessage(error, 'Não foi possível salvar a tarefa.')),
  });
}

export function useDeleteTask() {
  const { tasks } = useRepositories();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (id: TaskId) => tasks.remove(id),
    onSuccess: () => client.invalidateQueries({ queryKey: taskKeys.all }),
    onError: (error) => toast.error(errorMessage(error, 'Não foi possível excluir a tarefa.')),
  });
}

type MoveVariables = { id: TaskId } & Destination;

/** Atualização otimista: o cartão muda de lugar na hora e volta atrás se o repositório falhar. */
export function useMoveTask(projectId: ProjectId) {
  const { tasks } = useRepositories();
  const client = useQueryClient();
  const key = taskKeys.list(projectId);
  return useMutation({
    mutationFn: ({ id, status, index }: MoveVariables) => tasks.move(id, { status, index }),
    onMutate: async ({ id, status, index }) => {
      await client.cancelQueries({ queryKey: taskKeys.all });
      const previous = client.getQueryData<Task[]>(key);
      if (previous) client.setQueryData(key, applyMove(previous, id, { status, index }));
      return { previous };
    },
    onError: (error, _variables, context) => {
      if (context?.previous) client.setQueryData(key, context.previous);
      toast.error(errorMessage(error, 'Não foi possível mover a tarefa.'));
    },
    onSettled: () => client.invalidateQueries({ queryKey: taskKeys.all }),
  });
}
