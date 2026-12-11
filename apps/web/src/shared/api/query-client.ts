import { QueryClient } from '@tanstack/react-query';

// Fonte local: sem rede não há o que revalidar nem tentar de novo.
export const createQueryClient = () =>
  new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
