# Gerenciador de Projeto

> A modern, local-first project manager.

[![CI](https://github.com/WilliamClown/gerenciador_projeto/actions/workflows/ci.yml/badge.svg)](https://github.com/WilliamClown/gerenciador_projeto/actions/workflows/ci.yml)

![Dashboard with totals, overdue tasks and progress per project](docs/screenshots/dashboard-light.png)

Gerenciador de Projeto lets you organize projects and tasks on a Kanban board, with a dashboard that summarizes
where everything stands. **Version 1 runs 100% in the browser**: there is no server and no database, and all
data lives in your browser's `localStorage`. A **NestJS + PostgreSQL backend is planned** for a future version
(see the [Roadmap](#roadmap)).

> The user interface is in Brazilian Portuguese (pt-BR). Project documentation such as the ADRs is also in
> Portuguese.

## Features

### Dashboard

The home page gives an overview of all your work:

- cards with the totals (active projects and tasks by status);
- a list of **overdue tasks**, each linking to its project;
- **progress per project** (completed tasks / total tasks).

A task is overdue when its due date is before today and it is not in the "Concluído" (done) column. A friendly
empty state welcomes you when there is no data yet.

![Dashboard in the light theme](docs/screenshots/dashboard-light.png)

### Projects

Create, edit and delete projects. Each project has:

- a name (required) and an optional description;
- a **color**, picked from a color picker;
- a **status**: active, paused or completed;
- an optional **due date**;
- a **progress bar** based on its completed tasks.

The projects page is a grid of cards. You can **search** by name or description and **filter by status**; both
filters are stored in the URL (`?q=` and `?status=`), so a filtered view can be bookmarked or shared. Deleting a
project asks for confirmation and also deletes its tasks.

![Projects grid with colors, status and progress](docs/screenshots/projects.png)

![New project dialog](docs/screenshots/project-form.png)

### Kanban board

Every project has its own board with three columns: **A fazer** (to do), **Em andamento** (in progress) and
**Concluído** (done), each with a task counter.

- Create, edit and delete tasks (title is required; description, priority and due date are optional).
- Three **priorities**: low, medium and high, shown as badges on the card.
- **Overdue tasks are highlighted** in red with the due date.
- A progress bar at the top shows how many tasks are done.
- Move a task without a mouse using the task menu ("Mover para") or the keyboard.
- Opening a project that does not exist shows a "not found" page.

![Kanban board with priorities and overdue tasks highlighted](docs/screenshots/board.png)

![Task edit dialog](docs/screenshots/task-form.png)

### Drag & drop

Drag cards between columns or reorder them within a column; the order is saved. Dropping a card outside a column
changes nothing.

Drag & drop is accessible: it also works **with the keyboard** (focus the drag handle, then use the keyboard to
lift, move and drop the card), and screen readers receive announcements during the drag. The task menu is an
additional mouse- and keyboard-friendly alternative. The implementation uses [dnd-kit](https://dndkit.com/).

![A task card being dragged between columns](docs/screenshots/drag.png)

### Search & filters

On each board you can search tasks by **title or description** and filter by **priority**. The two filters can be
combined, a counter shows how many tasks match, and both are stored in the URL (`?q=` and `?priority=`).

![Board filtered by text and priority](docs/screenshots/board-filtered.png)

### Light/Dark theme

The theme follows your system preference on the first visit. Use the toggle in the top bar to switch, and the app
remembers your choice.

| Dark                                                                        | Light                                                              |
| --------------------------------------------------------------------------- | ------------------------------------------------------------------ |
| ![Dashboard in the dark theme](docs/screenshots/dashboard-dark.png)         | ![Dashboard in the light theme](docs/screenshots/dashboard-light.png) |
| ![Kanban board in the dark theme](docs/screenshots/board-dark.png)          | ![Kanban board in the light theme](docs/screenshots/board.png)     |

### Responsive layout

The layout adapts to small screens (shown here at 390 px wide).

<img src="docs/screenshots/mobile.png" alt="Mobile layout at 390 px wide" width="320" />

### Resilient local storage

Your data stays on your device and the app does its best to never lose it:

- **Versioned format**: the data is saved with a schema version, so future versions can migrate it.
- **Validation on read**: the stored data is checked every time it is loaded. Corrupted or hand-edited data does
  not crash the app; invalid items are discarded.
- **Backups first**: before the app migrates, repairs or resets anything, it keeps a copy of the original data
  under a separate key. Data written by a newer version of the app is also backed up.
- **Memory-only mode**: if the browser blocks storage (private mode, full quota), the app keeps working and warns
  you that the changes of the session will not be saved.
- **Multi-tab sync**: changes made in one tab show up in the others.

See [ADR-0002](docs/adr/0002-v1-frontend-localstorage.md) and
[ADR-0003](docs/adr/0003-fronteiras-de-features-e-politica-de-dados.md) for the details.

## Tech stack

| Layer      | Technology                                                                       |
| ---------- | -------------------------------------------------------------------------------- |
| UI         | React 19, TypeScript (strict), Vite                                              |
| Styling    | Tailwind CSS 4, Radix UI, lucide-react icons, Sonner toasts                      |
| Data/state | TanStack Query on top of async repositories (`localStorage` today, API tomorrow) |
| Routing    | React Router                                                                     |
| Drag/drop  | dnd-kit                                                                          |
| Validation | Zod, with domain types in `packages/shared`                                      |
| Tests      | Vitest + Testing Library (unit), Playwright (E2E)                                |
| Tooling    | npm workspaces, ESLint, Prettier, GitHub Actions                                 |

## Getting started

Requirements:

- Node.js 26 (see [`.nvmrc`](.nvmrc))
- npm 11

```bash
git clone https://github.com/WilliamClown/gerenciador_projeto.git
cd gerenciador_projeto
npm ci
npm run dev      # starts the Vite dev server for apps/web
npm run build    # type-checks and builds apps/web into apps/web/dist
```

## Scripts

Run from the repository root.

| Script                  | What it does                                                    |
| ----------------------- | --------------------------------------------------------------- |
| `npm run dev`           | Starts the web app in development mode                          |
| `npm run build`         | Type-checks and builds the web app                              |
| `npm run lint`          | Runs ESLint with zero warnings allowed                          |
| `npm run typecheck`     | Runs TypeScript checks in every workspace                       |
| `npm test`              | Runs the unit tests in every workspace                          |
| `npm run test:coverage` | Runs the unit tests with coverage                               |
| `npm run e2e`           | Runs the Playwright end-to-end tests                            |
| `npm run screenshots`   | Regenerates the images in the documentation with Playwright     |
| `npm run format`        | Formats the whole repository with Prettier                      |
| `npm run format:check`  | Checks formatting without changing files                        |

## Testing

- **Unit tests** with Vitest and Testing Library, written together with the code.
- **Coverage**: at least 80% of lines per package, and 90% for business-rule files (domain, repositories,
  reordering and filtering).
- **E2E** with Playwright (`npm run e2e`), isolating `localStorage` in each test.
- **Regression tests are mandatory for bug fixes**: the test is written before the fix, fails without it and
  passes with it, and is named `it('regressão #<issue>: ...')`.

The CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs lint, typecheck, tests with coverage and the
build on every pull request and on pushes to `main`.

## Project structure

```text
.
├── apps/
│   └── web/                  # React app (Vite)
│       ├── src/
│       │   ├── app/          # providers, router, layout
│       │   ├── data/         # repositories and the localStorage implementation
│       │   ├── features/     # dashboard, projects, board, theme, not-found
│       │   ├── pages/
│       │   └── shared/       # generic UI, hooks and helpers
│       ├── e2e/              # Playwright tests
│       └── screenshots/      # scripts that generate docs/screenshots
├── packages/
│   └── shared/               # domain types, Zod schemas and business rules
├── docs/
│   ├── adr/                  # architecture decision records
│   ├── plano-v1.md           # v1 plan
│   └── screenshots/          # images used in this README
└── .claude/agents/           # the Claude Code agent team
```

## Architecture decisions

Decisions are recorded as ADRs (in Portuguese) in [`docs/adr/`](docs/adr/):

- [ADR-0001: Stack](docs/adr/0001-stack.md)
- [ADR-0002: v1 frontend-only with localStorage behind repositories](docs/adr/0002-v1-frontend-localstorage.md)
- [ADR-0003: Feature boundaries and data preservation policy](docs/adr/0003-fronteiras-de-features-e-politica-de-dados.md)

The v1 scope is described in [`docs/plano-v1.md`](docs/plano-v1.md).

## Development workflow

This project is built with a team of [Claude Code](https://claude.com/claude-code) agents defined in
[`.claude/agents/`](.claude/agents/), based on the personas from
[agency-agents](https://github.com/msitarzewski/agency-agents): project manager, architect, frontend, backend and
database developers, test engineer, code reviewer and git master. The rules every change must follow are in
[`CLAUDE.md`](CLAUDE.md). Decisions are also indexed across sessions with
[ai-memory](https://github.com/akitaonrails/ai-memory).

## Roadmap

- A NestJS API with PostgreSQL and Prisma, as defined in [ADR-0001](docs/adr/0001-stack.md). Thanks to the
  repository layer, the web app will switch from `localStorage` to the API without UI changes.
