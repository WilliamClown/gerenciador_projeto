import { SearchX } from 'lucide-react';
import { Link } from 'react-router';
import { usePageTitle } from '@/shared/lib/use-page-title';
import { Button } from '@/shared/ui/button';
import { EmptyState } from '@/shared/ui/empty-state';

export function NotFoundPage() {
  usePageTitle('Página não encontrada');
  return (
    <EmptyState
      icon={<SearchX />}
      title="Página não encontrada"
      description="O endereço que você acessou não existe."
      action={
        <Button asChild>
          <Link to="/">Voltar ao painel</Link>
        </Button>
      }
    />
  );
}
