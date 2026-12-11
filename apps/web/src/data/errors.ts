export class RepositoryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends RepositoryError {
  // O id fica só nas propriedades (depuração): a mensagem chega ao usuário via toast.
  constructor(
    readonly entity: 'project' | 'task',
    readonly id: string,
  ) {
    super(entity === 'project' ? 'Projeto não encontrado.' : 'Tarefa não encontrada.');
  }
}

export class ValidationError extends RepositoryError {
  readonly issues: readonly { path: readonly PropertyKey[]; message: string }[];

  constructor(issues: readonly { path: readonly PropertyKey[]; message: string }[]) {
    super(`Dados inválidos: ${issues.map((issue) => issue.message).join('; ')}`);
    this.issues = issues;
  }
}

export class StorageQuotaError extends RepositoryError {
  constructor() {
    super('O armazenamento do navegador está cheio.');
  }
}

export class StorageUnavailableError extends RepositoryError {
  constructor() {
    super('Não foi possível acessar o armazenamento do navegador.');
  }
}
