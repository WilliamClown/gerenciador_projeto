import { PROJECT_STATUSES, type Project, type ProjectStatus } from '@gerenciador/shared';
import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { useCreateProject, useUpdateProject } from '@/shared/api';
import { fieldA11y } from '@/shared/lib/field-a11y';
import { PROJECT_STATUS_LABELS } from '@/shared/lib/labels';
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
  EMPTY_PROJECT_FORM,
  formValuesFromProject,
  parseProjectForm,
  type ProjectFormErrors,
  type ProjectFormValues,
} from '../lib/project-form';
import { ProjectColorPicker } from './project-color-picker';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Sem projeto: modo criação. */
  project?: Project;
};

export function ProjectFormDialog({ open, onOpenChange, project }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{project ? 'Editar projeto' : 'Novo projeto'}</DialogTitle>
          <DialogDescription>
            {project ? 'Atualize os dados do projeto.' : 'Dê um nome e personalize o projeto.'}
          </DialogDescription>
        </DialogHeader>
        <ProjectForm project={project} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

function ProjectForm({ project, onDone }: { project?: Project; onDone: () => void }) {
  const create = useCreateProject();
  const update = useUpdateProject();
  const [values, setValues] = useState<ProjectFormValues>(
    project ? formValuesFromProject(project) : EMPTY_PROJECT_FORM,
  );
  const [errors, setErrors] = useState<ProjectFormErrors>({});
  const pending = create.isPending || update.isPending;

  const set = <K extends keyof ProjectFormValues>(key: K, value: ProjectFormValues[K]) =>
    setValues((current) => ({ ...current, [key]: value }));

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const result = parseProjectForm(values);
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    const onSuccess = () => {
      toast.success(project ? 'Projeto atualizado.' : 'Projeto criado.');
      onDone();
    };
    if (project) update.mutate({ id: project.id, patch: result.data }, { onSuccess });
    else create.mutate(result.data, { onSuccess });
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      <FormField id="project-name" label="Nome" error={errors.name}>
        <Input
          {...fieldA11y('project-name', errors.name)}
          value={values.name}
          onChange={(event) => set('name', event.target.value)}
          autoComplete="off"
          autoFocus
        />
      </FormField>
      <FormField id="project-description" label="Descrição" error={errors.description}>
        <Textarea
          {...fieldA11y('project-description', errors.description)}
          value={values.description}
          onChange={(event) => set('description', event.target.value)}
        />
      </FormField>
      <ProjectColorPicker value={values.color} onChange={(color) => set('color', color)} />
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField id="project-status" label="Status">
          <Select
            value={values.status}
            onValueChange={(value) => set('status', value as ProjectStatus)}
          >
            <SelectTrigger id="project-status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PROJECT_STATUSES.map((status) => (
                <SelectItem key={status} value={status}>
                  {PROJECT_STATUS_LABELS[status]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </FormField>
        <FormField id="project-due" label="Data de entrega" error={errors.dueDate}>
          <Input
            {...fieldA11y('project-due', errors.dueDate)}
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
          {project ? 'Salvar' : 'Criar projeto'}
        </Button>
      </DialogFooter>
    </form>
  );
}
