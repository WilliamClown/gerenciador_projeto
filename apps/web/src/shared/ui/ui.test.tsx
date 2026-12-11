import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { toast } from 'sonner';
import { describe, expect, it, vi } from 'vitest';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from './alert-dialog';
import { Badge } from './badge';
import { Button } from './button';
import { ConfirmDialog } from './confirm-dialog';
import { ErrorState } from './error-state';
import { FormField } from './form-field';
import { ProjectColorDot } from './project-color-dot';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from './card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from './dialog';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from './dropdown-menu';
import { EmptyState } from './empty-state';
import { Input } from './input';
import { Label } from './label';
import { Progress } from './progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';
import { Skeleton } from './skeleton';
import { Textarea } from './textarea';
import { Toaster } from './toaster';

describe('Button', () => {
  it('dispara onClick e tem type=button por padrão', async () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Salvar</Button>);
    const button = screen.getByRole('button', { name: 'Salvar' });
    expect(button).toHaveAttribute('type', 'button');
    await userEvent.click(button);
    expect(onClick).toHaveBeenCalledTimes(1);
  });
  it('desabilitado não dispara', async () => {
    const onClick = vi.fn();
    render(
      <Button disabled onClick={onClick}>
        Salvar
      </Button>,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(onClick).not.toHaveBeenCalled();
  });
  it('aplica variante e permite type=submit', () => {
    render(
      <Button variant="destructive" type="submit">
        Excluir
      </Button>,
    );
    const button = screen.getByRole('button', { name: 'Excluir' });
    expect(button).toHaveAttribute('type', 'submit');
    expect(button.className).toContain('bg-destructive');
  });
  it('asChild renderiza o filho como link', () => {
    render(
      <Button asChild>
        <a href="/x">Ir</a>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Ir' })).toHaveAttribute('href', '/x');
  });
});

describe('Input, Textarea e Label', () => {
  it('Label associa ao campo e permite digitar', async () => {
    render(
      <>
        <Label htmlFor="nome">Nome</Label>
        <Input id="nome" />
        <Label htmlFor="desc">Descrição</Label>
        <Textarea id="desc" />
      </>,
    );
    await userEvent.type(screen.getByLabelText('Nome'), 'Olá');
    await userEvent.type(screen.getByLabelText('Descrição'), 'Texto');
    expect(screen.getByLabelText('Nome')).toHaveValue('Olá');
    expect(screen.getByLabelText('Descrição')).toHaveValue('Texto');
  });
  it('marca erro com aria-invalid', () => {
    render(<Input aria-label="x" aria-invalid />);
    expect(screen.getByLabelText('x')).toBeInvalid();
  });
});

describe('Select', () => {
  it('abre a lista e escolhe uma opção', async () => {
    const user = userEvent.setup();
    const onValueChange = vi.fn();
    render(
      <Select onValueChange={onValueChange}>
        <SelectTrigger aria-label="Prioridade">
          <SelectValue placeholder="Escolha" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="low">Baixa</SelectItem>
          <SelectItem value="high">Alta</SelectItem>
        </SelectContent>
      </Select>,
    );
    await user.click(screen.getByRole('combobox', { name: 'Prioridade' }));
    await user.click(await screen.findByRole('option', { name: 'Alta' }));
    expect(onValueChange).toHaveBeenCalledWith('high');
    expect(screen.getByRole('combobox', { name: 'Prioridade' })).toHaveTextContent('Alta');
  });
});

describe('Dialog', () => {
  function Example() {
    return (
      <Dialog>
        <DialogTrigger asChild>
          <Button>Abrir</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Título</DialogTitle>
            <DialogDescription>Descrição</DialogDescription>
          </DialogHeader>
          <Input aria-label="Campo" />
          <DialogFooter>
            <Button>Ok</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    );
  }
  it('abre com nome acessível, foca dentro e fecha com Esc devolvendo o foco', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    const dialog = await screen.findByRole('dialog', { name: 'Título' });
    expect(dialog).toHaveAccessibleDescription('Descrição');
    expect(dialog.contains(document.activeElement)).toBe(true);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Abrir' })).toHaveFocus();
  });
  it('fecha pelo botão Fechar', async () => {
    const user = userEvent.setup();
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'Abrir' }));
    await user.click(await screen.findByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('AlertDialog', () => {
  function Example({ onConfirm }: { onConfirm: () => void }) {
    return (
      <AlertDialog>
        <AlertDialogTrigger asChild>
          <Button>Excluir</Button>
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir projeto?</AlertDialogTitle>
            <AlertDialogDescription>Isso apaga as tarefas.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={onConfirm}>Confirmar</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    );
  }
  it('confirma', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Example onConfirm={onConfirm} />);
    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Excluir projeto?' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Confirmar' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
  it('cancelar não confirma', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    render(<Example onConfirm={onConfirm} />);
    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));
    expect(onConfirm).not.toHaveBeenCalled();
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });
});

describe('DropdownMenu', () => {
  it('executa o item escolhido e alterna checkbox', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    function Example() {
      const [checked, setChecked] = useState(false);
      return (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button>Ações</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuLabel>Tarefa</DropdownMenuLabel>
            <DropdownMenuItem onSelect={onSelect}>Editar</DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuCheckboxItem checked={checked} onCheckedChange={setChecked}>
              Fixar
            </DropdownMenuCheckboxItem>
          </DropdownMenuContent>
        </DropdownMenu>
      );
    }
    render(<Example />);
    await user.click(screen.getByRole('button', { name: 'Ações' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Editar' }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    await user.click(screen.getByRole('button', { name: 'Ações' }));
    await user.click(await screen.findByRole('menuitemcheckbox', { name: 'Fixar' }));
    await user.click(screen.getByRole('button', { name: 'Ações' }));
    expect(await screen.findByRole('menuitemcheckbox', { name: 'Fixar' })).toBeChecked();
  });
});

describe('Badge, Card, Skeleton, EmptyState', () => {
  it('Badge mostra o texto com variante', () => {
    render(<Badge variant="success">Ativo</Badge>);
    expect(screen.getByText('Ativo').className).toContain('text-success');
  });
  it('Card compõe as partes', () => {
    render(
      <Card>
        <CardHeader>
          <CardTitle>Título</CardTitle>
          <CardDescription>Sub</CardDescription>
        </CardHeader>
        <CardContent>Conteúdo</CardContent>
        <CardFooter>Rodapé</CardFooter>
      </Card>,
    );
    expect(screen.getByRole('heading', { name: 'Título' })).toBeInTheDocument();
    expect(screen.getByText('Sub')).toBeInTheDocument();
    expect(screen.getByText('Conteúdo')).toBeInTheDocument();
    expect(screen.getByText('Rodapé')).toBeInTheDocument();
  });
  it('Skeleton é oculto para leitores de tela', () => {
    const { container } = render(<Skeleton className="h-4" />);
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });
  it('EmptyState mostra título, descrição e ação', () => {
    render(
      <EmptyState
        icon={<span>i</span>}
        title="Nada aqui"
        description="Crie o primeiro"
        action={<Button>Criar</Button>}
      />,
    );
    expect(screen.getByRole('heading', { name: 'Nada aqui' })).toBeInTheDocument();
    expect(screen.getByText('Crie o primeiro')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Criar' })).toBeInTheDocument();
  });
  it('EmptyState funciona só com título', () => {
    render(<EmptyState title="Vazio" />);
    expect(screen.getByRole('heading', { name: 'Vazio' })).toBeInTheDocument();
  });
});

describe('Progress', () => {
  it('expõe o valor e o indicador acompanha', () => {
    render(<Progress aria-label="Progresso" value={40} />);
    const bar = screen.getByRole('progressbar', { name: 'Progresso' });
    expect(bar).toHaveAttribute('aria-valuenow', '40');
    expect(bar.firstElementChild).toHaveStyle({ transform: 'translateX(-60%)' });
  });
  it('sem valor fica em 0', () => {
    render(<Progress aria-label="P" />);
    expect(screen.getByRole('progressbar').firstElementChild).toHaveStyle({
      transform: 'translateX(-100%)',
    });
  });
});

describe('Toaster', () => {
  it('exibe toasts disparados pelo sonner', async () => {
    render(<Toaster />);
    toast.success('Projeto salvo');
    expect(await screen.findByText('Projeto salvo')).toBeInTheDocument();
    expect(
      within(screen.getByRole('region', { name: /notifications/i })).getByText('Projeto salvo'),
    ).toBeInTheDocument();
  });
});

describe('ConfirmDialog e ErrorState', () => {
  it('ConfirmDialog confirma e cancela', async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onOpenChange = vi.fn();
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="Excluir?"
        description="Sem volta."
        onConfirm={onConfirm}
      />,
    );
    const dialog = screen.getByRole('alertdialog', { name: 'Excluir?' });
    expect(dialog).toHaveTextContent('Sem volta.');
    await user.click(within(dialog).getByRole('button', { name: 'Excluir' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('ErrorState chama onRetry e esconde o botão sem handler', async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const { rerender } = render(<ErrorState onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Não foi possível carregar');
    await user.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(onRetry).toHaveBeenCalled();
    rerender(<ErrorState />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('FormField mostra dica e erro ligados ao campo', () => {
    const { rerender } = render(
      <FormField id="f" label="Campo" hint="Dica útil">
        <Input id="f" />
      </FormField>,
    );
    expect(screen.getByLabelText('Campo')).toBeInTheDocument();
    expect(screen.getByText('Dica útil')).toBeInTheDocument();
    rerender(
      <FormField id="f" label="Campo" hint="Dica útil" error="Inválido">
        <Input id="f" />
      </FormField>,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Inválido');
    expect(screen.queryByText('Dica útil')).not.toBeInTheDocument();
  });

  it('ProjectColorDot usa a classe da cor e Progress aceita classe do indicador', () => {
    const { container } = render(
      <>
        <ProjectColorDot color="pink" />
        <Progress value={40} aria-label="p" indicatorClassName="bg-project-pink" />
      </>,
    );
    expect(container.querySelector('.bg-project-pink')).not.toBeNull();
    expect(screen.getByRole('progressbar', { name: 'p' })).toBeInTheDocument();
  });
});
