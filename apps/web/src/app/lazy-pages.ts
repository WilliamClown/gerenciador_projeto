import { lazy } from 'react';

// Cada página vira um chunk próprio; o dnd-kit só carrega junto com o quadro.
export const DashboardPage = lazy(() =>
  import('@/features/dashboard/pages/dashboard-page').then((m) => ({ default: m.DashboardPage })),
);
export const ProjectsPage = lazy(() =>
  import('@/features/projects/pages/projects-page').then((m) => ({ default: m.ProjectsPage })),
);
export const ProjectBoardPage = lazy(() =>
  import('@/features/board/pages/project-board-page').then((m) => ({
    default: m.ProjectBoardPage,
  })),
);
export const NotFoundPage = lazy(() =>
  import('@/features/not-found/pages/not-found-page').then((m) => ({ default: m.NotFoundPage })),
);
