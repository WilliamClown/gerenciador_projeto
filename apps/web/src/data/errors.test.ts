import { describe, expect, it } from 'vitest';
import {
  NotFoundError,
  RepositoryError,
  StorageQuotaError,
  StorageUnavailableError,
  ValidationError,
} from './errors';

describe('erros de repositório', () => {
  it('todos estendem RepositoryError e têm nome da classe', () => {
    const errors = [
      new NotFoundError('task', 'x'),
      new ValidationError([{ path: ['name'], message: 'obrigatório' }]),
      new StorageQuotaError(),
      new StorageUnavailableError(),
    ];
    for (const error of errors) {
      expect(error).toBeInstanceOf(RepositoryError);
      expect(error.name).toBe(error.constructor.name);
    }
  });
  it('ValidationError carrega as issues', () => {
    const error = new ValidationError([{ path: ['name'], message: 'obrigatório' }]);
    expect(error.issues).toHaveLength(1);
    expect(error.message).toContain('obrigatório');
  });
  it('NotFoundError tem mensagem amigável em português, sem expor o id', () => {
    const project = new NotFoundError('project', 'abc');
    expect(project.message).toBe('Projeto não encontrado.');
    expect(project.message).not.toContain('abc');
    expect(new NotFoundError('task', 'xyz').message).toBe('Tarefa não encontrada.');
  });
  it('NotFoundError guarda entidade e id para depuração', () => {
    expect(new NotFoundError('task', 'xyz')).toMatchObject({ entity: 'task', id: 'xyz' });
  });
});
