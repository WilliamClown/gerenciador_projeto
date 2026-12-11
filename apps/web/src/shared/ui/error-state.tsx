import { TriangleAlert } from 'lucide-react';
import { Button } from './button';
import { EmptyState } from './empty-state';

export function ErrorState({
  title = 'Não foi possível carregar',
  description = 'Algo deu errado ao ler os dados. Tente novamente.',
  onRetry,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
}) {
  return (
    <div role="alert">
      <EmptyState
        icon={<TriangleAlert />}
        title={title}
        description={description}
        action={onRetry ? <Button onClick={onRetry}>Tentar novamente</Button> : undefined}
      />
    </div>
  );
}
