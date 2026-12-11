import { RepositoryError } from '@/data/errors';

export function errorMessage(error: unknown, fallback: string): string {
  return error instanceof RepositoryError ? error.message : fallback;
}
