import { QueryClientProvider } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { toast } from 'sonner';
import { RepositoriesProvider } from '@/data/repositories-provider';
import type { LoadReport } from '@/data/local/load-report';
import { watchStorage } from '@/data/local/watch-storage';
import { ThemeProvider, useTheme } from '@/features/theme';
import { Toaster } from '@/shared/ui/toaster';
import { loadReportMessage } from './load-report-message';
import type { AppServices } from './services';

/** Liga o Toaster de `shared/ui` ao tema da feature `theme`. */
export function AppToaster() {
  const { resolvedTheme } = useTheme();
  return <Toaster theme={resolvedTheme} />;
}

// Avisos que pedem ação ficam até o usuário fechar; o id evita toast duplicado (StrictMode, eventos repetidos).
function announceLoadReport(report: LoadReport) {
  const message = loadReportMessage(report);
  if (!message) return;
  if (message.level === 'warning') {
    toast.warning(message.text, { duration: Infinity, id: 'load-report' });
  } else {
    toast.info(message.text);
  }
}

export function AppProviders({
  services,
  children,
}: {
  services: AppServices;
  children: ReactNode;
}) {
  const { db, queryClient, repositories } = services;

  useEffect(() => {
    let lastReport = db.loadReport;
    announceLoadReport(lastReport);
    // Outra aba pode deixar os dados corrompidos ou de versão nova; só avisa se o relatório mudou.
    return watchStorage(db, () => {
      void queryClient.invalidateQueries();
      const report = db.loadReport;
      if (JSON.stringify(report) !== JSON.stringify(lastReport)) announceLoadReport(report);
      lastReport = report;
    });
  }, [db, queryClient]);

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <RepositoriesProvider repositories={repositories}>
          {children}
          <AppToaster />
        </RepositoriesProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
