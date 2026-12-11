# ADR-0002: v1 só frontend, com persistência em localStorage atrás de repositórios

## Status
Aceito — 2026-12-11. Complementa a [ADR-0001](0001-stack.md) sem substituí-la: NestJS + PostgreSQL continuam
sendo o destino; esta ADR só adia o backend.

**Emendada pela [ADR-0003](0003-fronteiras-de-features-e-politica-de-dados.md) (2026-12-11, pós-revisão)**
nas seções 2 (leitura defensiva: backup obrigatório antes de qualquer regravação, `future-version` e falha de
backup viram memory-only), 3 (hooks e query keys em `src/shared/api/`), 5 (`features/<x>/index.ts`,
`features/filters` absorvida por `board`, regra de dependência), 7 (`THEME_KEY` em `features/theme/lib`) e
9 (script `e2e`). Onde as duas divergirem, vale a ADR-0003.

## Contexto
O usuário pediu uma primeira versão do gerenciador de projetos **sem banco de dados**, usando o storage do
navegador, com **visual agradável e moderno**. O escopo funcional da v1 (definido pelo `gerente-projeto`) é:
CRUD de projetos, quadro Kanban com arrastar e soltar de tarefas, painel de resumo, filtros e tema claro/escuro.

Forças em jogo:
- A ADR-0001 já fixa React + Vite + TanStack Query no frontend e NestJS + Prisma no backend. A v1 não pode
  criar um caminho que precise ser reescrito quando a API chegar.
- localStorage é síncrono, limitado (~5 MB por origem), editável pelo usuário no DevTools e compartilhado
  entre abas. Dados podem estar corrompidos ou em formato antigo.
- O projeto ainda não tem código: as convenções de monorepo, lint e testes nascem aqui.

Consulta ao ai-memory (busca global) não retornou decisões anteriores sobre localStorage, Tailwind, dnd-kit,
zod ou setup de testes em outros projetos.

## Decisão

### 1. Escopo da v1: só `apps/web` + `packages/shared`
- `apps/api` **não** é criado na v1.
- Toda leitura e escrita de dados passa por **interfaces de repositório assíncronas**. A UI nunca toca em
  `localStorage` diretamente. Trocar para a API NestJS significa escrever `HttpProjectRepository` /
  `HttpTaskRepository` e mudar uma linha no provider.

#### Modelo de domínio (alinhado a `docs/plano-v1.md`)
Definido com zod em `packages/shared/src/domain/` (tipos via `z.infer`):

```ts
type ProjectId = string; // UUID v4
type TaskId = string;    // UUID v4

type Project = {
  id: ProjectId;
  name: string;                 // 1..80 caracteres, trim
  description: string;          // 0..2000, '' quando vazio
  color: ProjectColor;          // paleta fechada: 'slate'|'red'|'orange'|'amber'|'green'|'teal'|'blue'|'violet'|'pink'
  status: 'active' | 'paused' | 'completed';   // ativo / pausado / concluído
  dueDate: string | null;       // data de entrega 'YYYY-MM-DD'
  createdAt: string;            // ISO 8601
  updatedAt: string;            // ISO 8601
};

type TaskStatus = 'todo' | 'in_progress' | 'done';     // as 3 colunas fixas do Kanban
type TaskPriority = 'low' | 'medium' | 'high';

type Task = {
  id: TaskId;
  projectId: ProjectId;
  title: string;                // 1..200, trim
  description: string;          // 0..5000
  status: TaskStatus;
  priority: TaskPriority;
  dueDate: string | null;       // vencimento 'YYYY-MM-DD' (sem hora)
  position: number;             // ordem dentro da coluna (fracionária, ver "move")
  createdAt: string;
  updatedAt: string;
};

// Entradas (também schemas zod em packages/shared):
type CreateProjectInput = Pick<Project, 'name'> &
  Partial<Pick<Project, 'description' | 'color' | 'status' | 'dueDate'>>;
type UpdateProjectInput = Partial<Pick<Project, 'name' | 'description' | 'color' | 'status' | 'dueDate'>>;
type CreateTaskInput = Pick<Task, 'projectId' | 'title'> &
  Partial<Pick<Task, 'description' | 'status' | 'priority' | 'dueDate'>>; // priority padrão 'medium'
type UpdateTaskInput = Partial<Pick<Task, 'title' | 'description' | 'priority' | 'dueDate'>>;
type MoveTaskInput = { status: TaskStatus; index: number }; // índice de destino na coluna, 0-based
```

Regras de domínio puras também ficam em `packages/shared/src/domain/rules.ts` (a API vai reusá-las):
`isTaskOverdue(task, today)` = `dueDate < today` e `status !== 'done'`; `projectProgress(tasks)` =
concluídas / total, `0` sem tarefas; `countTasksByStatus(tasks)`. `today` é parâmetro (data local
`YYYY-MM-DD`), nunca lido do relógio dentro da função.

`status` e `position` de tarefa **não** mudam por `update`: só por `move`, para que a regra de ordenação
fique em um lugar só.

#### Interface dos repositórios (`apps/web/src/data/repositories.ts`)

```ts
export interface ProjectRepository {
  list(): Promise<Project[]>;                                   // ordenado por updatedAt desc
  getById(id: ProjectId): Promise<Project | null>;
  create(input: CreateProjectInput): Promise<Project>;
  update(id: ProjectId, patch: UpdateProjectInput): Promise<Project>;
  remove(id: ProjectId): Promise<void>;                         // remove também as tarefas do projeto
}

export interface TaskRepository {
  list(filter?: { projectId?: ProjectId }): Promise<Task[]>;    // ordenado por status, depois position
  getById(id: TaskId): Promise<Task | null>;
  create(input: CreateTaskInput): Promise<Task>;                // entra no fim da coluna
  update(id: TaskId, patch: UpdateTaskInput): Promise<Task>;
  move(id: TaskId, input: MoveTaskInput): Promise<Task>;        // muda coluna e/ou ordem
  remove(id: TaskId): Promise<void>;
}

export type Repositories = { projects: ProjectRepository; tasks: TaskRepository };
```

Erros tipados (`apps/web/src/data/errors.ts`), todos estendendo `RepositoryError`:
- `NotFoundError` — id inexistente em `update`/`move`/`remove`.
- `ValidationError` — entrada reprovada pelo schema zod (carrega `issues`).
- `StorageQuotaError` — `QuotaExceededError` do navegador ao gravar.

Regras:
- Os repositórios **validam a entrada** com os schemas de `packages/shared` (a UI também valida, para mensagens
  de formulário; o repositório é a última linha de defesa, como a API será).
- IDs, `createdAt` e `updatedAt` são gerados pelo repositório, nunca pela UI (como fará a API).
- `create` de tarefa exige `projectId` existente (`NotFoundError` caso contrário).
- Filtros de busca/prioridade ficam no **cliente** (função pura sobre `Task[]`), não na interface: com
  localStorage não há ganho em filtrar no repositório, e quando houver API a assinatura de `list` ganha
  parâmetros sem quebrar ninguém.
- `move` calcula `position` como o ponto médio entre os vizinhos do destino (início: `primeiro - 1`; fim:
  `último + 1`; coluna vazia: `0`). Se a distância entre vizinhos ficar menor que `1e-6`, a coluna é
  renumerada (0, 1, 2, …). Assim a API futura atualiza uma linha por movimento.
- Injeção: `RepositoriesProvider` (React context) + hook `useRepositories()`. Testes injetam instâncias com
  um `Storage` em memória.

### 2. Formato salvo, versionamento e validação

- **Uma chave só** para os dados: `gerenciador-projeto:data`. Uma chave torna atômicas as operações que tocam
  projetos e tarefas juntas (ex.: remover projeto em cascata).
- Envelope:
  ```json
  { "schemaVersion": 1, "projects": [ ... ], "tasks": [ ... ] }
  ```
- Outras chaves: `gerenciador-projeto:theme` (`'light' | 'dark' | 'system'`) e, em caso de dados
  corrompidos, `gerenciador-projeto:backup:<ISO-timestamp>`.
- `LocalStorageDatabase` (`src/data/local/local-storage-db.ts`) recebe um `Storage` (injeção; em produção
  `window.localStorage`), lê/grava o envelope inteiro e é a única classe que chama `getItem`/`setItem`.
  Mantém o envelope em memória após a primeira leitura válida e escreve de forma síncrona a cada mutação
  (volume pequeno; sem debounce para não perder dados ao fechar a aba).

**Migrações** (`src/data/local/migrations.ts`):
```ts
const CURRENT_SCHEMA_VERSION = 1;
// migrations[n] converte um envelope da versão n para n+1. Funções puras, cada uma com teste.
const migrations: Record<number, (data: unknown) => unknown> = {};
```
Ao ler: se `schemaVersion < CURRENT`, aplica as migrações em sequência, valida e grava o resultado.

**Leitura defensiva** (dados corrompidos nunca quebram o app):
| Situação | Comportamento |
|---|---|
| Chave ausente | Envelope vazio da versão atual. |
| JSON inválido, envelope fora do schema, `schemaVersion` ausente/desconhecido, migração lança erro | Copia o texto bruto para `gerenciador-projeto:backup:<timestamp>`, começa vazio e marca `loadReport.status = 'reset'`. |
| `schemaVersion` maior que o atual (dado de versão mais nova do app) | Mesmo tratamento de backup + vazio, com `loadReport.status = 'future-version'`. |
| Envelope válido, mas alguns itens inválidos | Descarta só os itens inválidos (validação item a item com `safeParse`), descarta tarefas órfãs (projeto inexistente) e marca `loadReport.status = 'repaired'` com as contagens. |

A UI lê o `loadReport` uma vez na inicialização e mostra um toast informativo; nada é lançado para a árvore React.
Gravação que falha por cota lança `StorageQuotaError`, tratado pela mutação com toast de erro.

**Múltiplas abas**: um listener do evento `storage` na chave de dados descarta o cache do `LocalStorageDatabase`
e chama `queryClient.invalidateQueries()`. Custo baixo e evita uma aba sobrescrever a outra com dados velhos.

### 3. Fluxo de estado: TanStack Query sobre os repositórios
- **Dados de domínio** (projetos, tarefas): TanStack Query. Cada feature tem `api/` com query keys
  (`['projects']`, `['projects', id]`, `['tasks', { projectId }]`) e hooks (`useProjects`, `useCreateProject`,
  `useMoveTask`, …) que chamam o repositório obtido de `useRepositories()`.
- Mutações invalidam as queries afetadas. `useMoveTask` faz **atualização otimista** (`onMutate` +
  rollback em `onError`) para o cartão não "pular" no Kanban.
- `QueryClient` da v1: `staleTime: Infinity` e `retry: false` (a fonte é local, não há rede para tentar de
  novo). Quando a API chegar, só esses padrões mudam.
- **Estado de UI**: filtros na **URL** (`useSearchParams`), para sobreviverem ao recarregar e serem
  compartilháveis; tema em um contexto próprio; estado efêmero (diálogo aberto, item arrastado) em
  `useState` local. **Nenhuma** biblioteca de estado global.

### 4. Bibliotecas (versões estáveis atuais, fixadas com `^`)

| Pacote | Versão | Uso |
|---|---|---|
| react, react-dom | 19.3.1 | |
| @types/react / @types/react-dom | 19.3.3 / 19.3.0 | |
| vite | 8.4.2 | |
| @vitejs/plugin-react | 6.3.1 | |
| typescript | **6.0.3** | ver nota abaixo |
| react-router | 8.5.4 | modo *data* (`createBrowserRouter` + `RouterProvider`), sem loaders |
| @tanstack/react-query (+ -devtools, dev) | 5.108.7 | |
| tailwindcss + @tailwindcss/vite | 4.3.5 | estilos, tokens de tema em CSS |
| radix-ui | 1.8.4 | primitivas acessíveis (pacote unificado) |
| class-variance-authority | 0.7.1 | variantes dos componentes |
| clsx + tailwind-merge | 2.1.1 + 3.7.3 | helper `cn()` |
| lucide-react | 1.90.0 | ícones |
| sonner | 2.0.8 | toasts |
| @dnd-kit/core / sortable / utilities | 6.3.1 / 10.0.0 / 3.2.2 | Kanban |
| zod | 4.6.7 | schemas de domínio e do envelope |

Notas sobre a sugestão recebida (Tailwind v4 + componentes estilo shadcn/ui + lucide + dnd-kit + zod):
**aceita**, com estes ajustes:
- **TypeScript 6.0.3, não 7.0.2.** `typescript-eslint` 8.75 exige `typescript <6.1.0`. Usar TS 7 quebraria o lint
  tipado. Rever quando o `typescript-eslint` suportar TS 7.
- **`@dnd-kit/core` + `@dnd-kit/sortable`, não `@dnd-kit/react`.** O pacote novo ainda está em 0.5.x (API
  instável). O par clássico é maduro, tem `KeyboardSensor` e anúncios para leitor de tela. Custo: a última
  publicação é de 2024. Se for abandonado, a migração para `@dnd-kit/react` fica contida em
  `features/board/components`, porque a regra de ordenação está no repositório (`move`), não no dnd-kit.
- **Componentes shadcn/ui são código nosso** em `src/shared/ui/`. A CLI `npx shadcn@latest add <comp>` pode ser
  usada como gerador, mas o resultado é revisado e testado como qualquer código do repo.
- **sonner** entra para os toasts (feedback de mutações e do `loadReport`).
- **Fora da v1** (cada um precisa de justificativa própria para entrar): react-hook-form (os formulários
  têm até 6 campos; `useState` + `schema.safeParse` basta), date-fns (`Intl.DateTimeFormat` resolve), bibliotecas
  de gráfico (o painel usa contagens e barras de progresso em CSS), React Compiler, Zustand/Redux.
- **zod fica em `packages/shared`** (só os schemas de domínio e de entrada). O schema do envelope de storage e
  as migrações ficam em `apps/web/src/data/local/`, porque são detalhe de persistência do navegador que a
  API nunca vai usar. Motivo: os schemas de domínio são exatamente o contrato que a API NestJS vai reaproveitar;
  criar o pacote agora custa um `package.json` e evita mover imports depois.

### 5. Estrutura de pastas

```
/
├─ package.json                 # npm workspaces, scripts agregados
├─ package-lock.json
├─ tsconfig.base.json           # strict, target ES2023, moduleResolution bundler, noUncheckedIndexedAccess
├─ eslint.config.js             # flat config único para o monorepo
├─ .prettierrc.json / .prettierignore / .editorconfig / .nvmrc (26)
├─ .github/workflows/ci.yml     # lint, typecheck, test:coverage, build, e2e
├─ packages/shared/
│  ├─ package.json              # "name": "@gerenciador/shared", "type": "module", exports -> ./src/index.ts
│  ├─ vitest.config.ts          # environment node
│  └─ src/
│     ├─ domain/project.ts      # schemas + tipos + inputs
│     ├─ domain/task.ts
│     ├─ domain/rules.ts        # isTaskOverdue, projectProgress, countTasksByStatus
│     └─ index.ts
└─ apps/web/
   ├─ package.json              # "name": "@gerenciador/web"
   ├─ index.html                # script inline anti-flash do tema
   ├─ vite.config.ts            # inclui o bloco "test" do Vitest
   ├─ playwright.config.ts
   ├─ e2e/                      # specs Playwright
   └─ src/
      ├─ main.tsx
      ├─ index.css              # @import "tailwindcss"; tokens; @custom-variant dark
      ├─ app/
      │  ├─ providers.tsx       # QueryClient, Repositories, Theme, Toaster
      │  ├─ router.tsx
      │  └─ layout/             # AppShell, Sidebar, Header
      ├─ data/
      │  ├─ repositories.ts     # interfaces + tipo Repositories
      │  ├─ errors.ts
      │  ├─ repositories-context.tsx  # RepositoriesProvider, useRepositories
      │  └─ local/
      │     ├─ local-storage-db.ts
      │     ├─ storage-schema.ts      # envelope zod, CURRENT_SCHEMA_VERSION
      │     ├─ migrations.ts
      │     ├─ position.ts            # cálculo de position (função pura)
      │     ├─ local-project-repository.ts
      │     └─ local-task-repository.ts
      ├─ features/
      │  ├─ projects/{components,hooks,api,pages}
      │  ├─ board/{components,hooks,api,pages}      # Kanban e CRUD de tarefas
      │  ├─ dashboard/{components,hooks,pages}      # reusa queries de projects/board
      │  ├─ filters/{components,hooks,lib}          # filtros na URL + função pura filterTasks (normaliza acentos)
      │  └─ theme/{components,hooks}                # ThemeProvider, useTheme, ThemeToggle
      ├─ shared/
      │  ├─ ui/                 # button, card, dialog, dropdown-menu, input, textarea, select, badge, …
      │  └─ lib/                # cn.ts, id.ts, clock.ts, format.ts
      └─ test/
         ├─ setup.ts            # @testing-library/jest-dom/vitest, limpeza do storage
         ├─ memory-storage.ts   # implementação de Storage em memória
         └─ render.tsx          # renderWithProviders (QueryClient novo + repositórios em memória + router)
```

Regra de dependência: `features/*` → `data/repositories.ts` (interfaces) e `shared/*`. Só `app/providers.tsx`
conhece `data/local/`. `data/` não importa nada de `features/` nem de React (exceto `repositories-context.tsx`).
Uma feature não importa componentes internos de outra; o que for comum sobe para `shared/`.

### 6. Roteamento (React Router 8, modo data, sem loaders)

| Rota | Página |
|---|---|
| `/` | Painel de resumo (dashboard) |
| `/projects` | Lista de projetos (filtros: `?q=&status=`) |
| `/projects/:projectId` | Quadro Kanban (filtros: `?q=&priority=`; busca em título e descrição, sem diferenciar maiúsculas/acentos) |
| `*` | Não encontrado |

Projeto inexistente em `/projects/:projectId` mostra estado vazio com link de volta, não erro.
Os dados são buscados pelos hooks do TanStack Query, não por loaders, para manter uma única camada de dados.

### 7. Tema claro/escuro
- Preferência `'light' | 'dark' | 'system'`, padrão `'system'` (segue o sistema na primeira visita e lembra a escolha manual), salva em `gerenciador-projeto:theme`.
- Aplicação pela classe `dark` em `<html>`; Tailwind v4 com `@custom-variant dark (&:where(.dark, .dark *));`.
- Cores como variáveis CSS semânticas no estilo shadcn (`--background`, `--foreground`, `--primary`, `--muted`,
  `--border`, `--ring`, … em OKLCH), expostas ao Tailwind via `@theme inline`. Componentes usam só as
  classes semânticas (`bg-background`, `text-muted-foreground`), nunca cores fixas.
- Script inline em `index.html` aplica a classe antes da pintura (sem flash do tema errado).
- `ThemeProvider` escuta `matchMedia('(prefers-color-scheme: dark)')` quando a preferência é `'system'`.
- Leitura inválida da chave de tema cai em `'system'`.

### 8. IDs e datas
- `createId()` em `src/shared/lib/id.ts` encapsula `crypto.randomUUID()`. Repositórios recebem `createId` e
  `now()` por injeção (padrões reais em produção) para testes determinísticos.
- `crypto.randomUUID()` exige contexto seguro (HTTPS ou `localhost`). Um deploy em HTTP puro fora de localhost
  quebraria a criação de itens. Isso é aceito; documentar no README.
- Datas de auditoria em ISO 8601 (`new Date().toISOString()`); `dueDate` como `YYYY-MM-DD`.

### 9. Monorepo, lint e formatação
- `package.json` raiz: `"private": true`, `"workspaces": ["apps/*", "packages/*"]`, `"engines": { "node": ">=26" }`,
  `"packageManager": "npm@11.20.0"`.
- Scripts raiz: `dev` (web), `build`, `lint` (`eslint . --max-warnings 0`), `format` / `format:check` (Prettier),
  `typecheck` (`tsc -b` / `--workspaces`), `test`, `test:coverage`, `e2e`.
- **ESLint 10.17 flat config** na raiz: `@eslint/js` 10.0.1, `typescript-eslint` 8.75.0 (`recommendedTypeChecked`),
  `eslint-plugin-react-hooks` 7.1.1 (`recommended`), `eslint-plugin-react-refresh` 0.5.8, `globals` 17.15.0,
  `eslint-config-prettier` 10.2.0 por último. `@typescript-eslint/no-explicit-any: 'error'` (exceção só com
  `eslint-disable-next-line` + justificativa, como exige o CLAUDE.md).
- **Prettier 3.10.2** + `prettier-plugin-tailwindcss` 0.8.1 (ordena classes). ESLint não formata.
- `tsconfig.base.json`: `strict: true`, `noUncheckedIndexedAccess: true`, `verbatimModuleSyntax: true`.

### 10. Testes
- **Vitest 5.1.2** + `@vitest/coverage-v8` 5.1.2, **jsdom 31.2.0**, **@testing-library/react 16.3.3**,
  `@testing-library/dom` 10.4.2, `@testing-library/user-event` 14.6.15, `@testing-library/jest-dom` 8.0.0.
- Configuração no `vite.config.ts` do `apps/web` (`environment: 'jsdom'`, `setupFiles: ['src/test/setup.ts']`);
  `packages/shared` em ambiente `node`.
- Cobertura (v8): 80% de linhas por pacote; **90%** para `apps/web/src/data/**`, `apps/web/src/features/*/lib/**`
  e `packages/shared/src/**` (regra de negócio).
- O que testar onde: repositórios, migrações, leitura defensiva, `position` e `filterTasks` com testes unitários
  puros (sem React); hooks e componentes com Testing Library usando `renderWithProviders`; arrastar e soltar
  em jsdom pelo `KeyboardSensor` (espaço, setas, espaço) quando possível.
- **Playwright 1.66.0 entra na v1**, mínimo: só Chromium, `webServer` com `vite preview`, e um teste de fumaça:
  criar projeto → criar tarefa → arrastar para outra coluna → recarregar a página → a tarefa continua lá;
  alternar tema e recarregar (conforme T13 do plano).
  Motivo: persistência entre recargas e arrasto com ponteiro real são exatamente o que jsdom não cobre, e são os
  dois riscos centrais da v1. Fica como a última tarefa da v1 e roda em job separado no CI.

### 11. Respostas às dúvidas técnicas de `docs/plano-v1.md`
- `packages/shared` na v1: **sim**, só com schemas e regras de domínio.
- Reordenação persistida dentro da coluna: **sim**, via `move(id, { status, index })` e `position`.
- Progresso e atraso: como no plano (concluídas/total, 0% sem tarefas; vencimento antes de hoje e não concluída).
- Exclusão de projeto: **em cascata** nas tarefas, atômica (chave única).
- Tema inicial: preferência do sistema, depois a escolha manual.
- `schemaVersion`: sim, começa em 1. Bibliotecas de UI/DnD e TanStack Query: seções 3 e 4. E2E: **na v1**.
- Idioma da UI (português) e responsividade são decisões de produto; esta ADR não as restringe (sem i18n na v1).

## Alternativas consideradas

| Opção | Por que não |
|---|---|
| IndexedDB (direto ou via Dexie) | Mais capacidade e transações, mas assíncrono de verdade, mais código e mais difícil de inspecionar. O volume da v1 cabe em localStorage. Como tudo está atrás de `Repositories`, trocar depois custa só uma implementação nova. |
| Uma chave de localStorage por entidade/registro | Grava menos bytes por mutação, mas perde atomicidade (cascata de projeto em várias chaves) e complica o versionamento. |
| Zustand com `persist` no lugar de TanStack Query | Menos código hoje, mas o caminho de dados seria reescrito quando a API chegar, e perderíamos cache/invalidação/otimismo prontos. TanStack Query já está na stack. |
| Repositórios síncronos | Mais simples sobre localStorage, mas a troca pela API mudaria todas as chamadas. O custo de `async` hoje é pequeno. |
| Schemas zod dentro de `apps/web` | Evita um pacote extra agora, mas o contrato de domínio teria de ser movido quando a API chegar. |
| Biblioteca de componentes pronta (MUI, Mantine, Chakra) | Rápido para começar, mas visual mais genérico, tema mais pesado de customizar e dependência grande. O estilo shadcn dá código nosso sobre primitivas acessíveis do Radix. |
| `@dnd-kit/react` (0.5.x) / `@hello-pangea/dnd` | O primeiro ainda é pré-1.0; o segundo é bom para listas, mas menos flexível e menos acessível por teclado em layouts de colunas. |
| TypeScript 7.0.2 | Incompatível com `typescript-eslint` 8.75 (peer `<6.1.0`). |
| Adiar Playwright para depois da v1 | Deixaria sem cobertura os dois riscos principais (persistência e arrasto real). |

## Consequências
- **Ganha**: a UI não sabe de onde vêm os dados; a chegada da API troca só `data/local/` por `data/http/`. Dados
  corrompidos ou antigos não derrubam o app e não se perdem (backup). Tipos e validações de domínio já ficam no
  lugar que a API vai consumir.
- **Perde / custos**:
  - Tudo vive em um navegador: sem sincronização entre dispositivos, sem colaboração, e o usuário perde os dados
    se limpar o storage. Considerar exportar/importar JSON se isso virar dor (não está na v1).
  - Limite de ~5 MB e gravação do envelope inteiro a cada mutação. Aceitável para centenas de projetos e
    alguns milhares de tarefas; acima disso, migrar para IndexedDB.
  - `async` e TanStack Query sobre uma fonte síncrona é sobrecarga pequena e consciente, paga para não reescrever.
  - `packages/shared` é consumido como TypeScript fonte (sem build). Funciona com Vite/Vitest; quando o NestJS
    (Jest, CommonJS) entrar, será preciso um passo de build ou configurar `ts-jest`/SWC para transpilar o pacote.
  - `@dnd-kit/core` sem publicações recentes: risco de manutenção, contido em `features/board/components`.
  - TypeScript fixado em 6.0.x até o `typescript-eslint` aceitar a 7.
- Decisões que esta ADR deixa para depois: autenticação, multiusuário, exportação de dados, API NestJS.
