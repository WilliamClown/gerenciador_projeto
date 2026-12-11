import {
  TASK_PRIORITIES,
  type ProjectId,
  type Task,
  type TaskPriority,
  type TaskStatus,
} from '@gerenciador/shared';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useCreateTask, useUpdateTask } from '@/shared/api';
import { fieldA11y } from '@/shared/lib/field-a11y';
import { TASK_PRIORITY_LABELS, TASK_STATUS_LABELS } from '@/shared/lib/labels';
import { Button } from '@/shared/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/shared/ui/dialog';
import { FormField } from '@/shared/ui/form-field';
import { Input } from '@/shared/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/shared/ui/select';
import { Textarea } from '@/shared/ui/textarea';
import {
  EMPTY_TASK_FORM,
  formValuesFromTask,
  parseTaskForm,
  type TaskFormErrors,
  type TaskFormValues,
} from '../lib/task-form';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  projectId: ProjectId;
  /** Sem tarefa: modo criação, na coluna `status`. */
  task?: Task;
  status?: TaskStatus;
};

export function TaskFormDialog({ open, onOpenChange, projectId, task, status = 'todo' }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{task ? 'Editar tarefa' : 'Nova tarefa'}</DialogTitle>
          <DialogDescription>
            {task
              ? 'Atualize os dados da tarefa.'
              : `Será criada na coluna ${TASK_STATUS_LABELS[status]}.`}
          </DialogDescription>
        </DialogHeader>
        <TaskForm
          projectId={projectId}
          task={task}
          status={status}
          onDone={() => onOpenChange(false)}
        />
      </DialogContent>
    </Dialog>
  );
}

function TaskForm({
  projectId,
  task,
  status,
  onDone,
}: {
  projectId: ProjectId;
  task?: Task;
  status: TaskStatus;
  onDone: () => void;
}) {
  const create = useCreateTask();
  const update = useUpdateTask();
  const [values, setValues] = useState<TaskFormValues>(
    task ? formValuesFromTask(task) : EMPTY_TASK_FORM,
  );
  const [errors, setErrors] = useState<TaskFormErrors>({});
  const pending = create.isPending || update.isPending;

  const set = <K extends keyof TaskFormValues>(key: K, value: TaskFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = parseTaskForm(values, projectId);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    const onSuccess = () => {
      toast.success(task ? 'Tarefa atualizada.' : 'Tarefa criada.');
      onDone();
    };
    if (task) update.mutate({ id: task.id, patch: result.data }, { onSuccess });
    else create.mutate({ ...result.data, projectId, status }, { onSuccess });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      <FormField id="task-title" label="Título" error={errors.title}>
        <Input
          {...fieldA11y('task-title', errors.title)}
          value={values.title}
          onChange={(event) => set('title', event.target.value)}
          autoComplete="off"
          autoFocus
        />
      </FormField>
      <FormField id="task-description" label="Descrição" error={errors.description}>
        <Textarea
          {...fieldA11y('task-description', errors.description)}
          value={values.description}
          onChange={(event) => set('description', event.target.value)}
        />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="task-priority" label="Prioridade">
          <Select
            value={values.priority}
            onValueChange={(value) => set('priority', value as TaskPriority)}
          >
            <SelectTrigger id="task-priority">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TASK_PRIORITIES.map((priority) => (
                <SelectItem key={priority} value={priority}>
                  {TASK_PRIORITY_LABELS[priority]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="task-due" label="Vencimento" error={errors.dueDate}>
          <Input
            {...fieldA11y('task-due', errors.dueDate)}
            type="date"
            value={values.dueDate}
            onChange={(event) => set('dueDate', event.target.value)}
          />
        </FormField>
      </div>
      <DialogFooter>
        <Button variant="outline" onClick={onDone}>
          Cancelar
        </Button>
        <Button type="submit" disabled={pending}>
          {task ? 'Salvar' : 'Criar tarefa'}
        </Button>
      </DialogFooter>
    </form>
  );
}
