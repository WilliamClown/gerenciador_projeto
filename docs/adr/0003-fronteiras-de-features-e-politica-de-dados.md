# ADR-0003: Fronteiras entre features e política de preservação de dados (pós-revisão da v1)

## Status
Aceito — 2026-12-11. Emenda a [ADR-0002](0002-v1-frontend-localstorage.md) nas seções 2 (leitura defensiva),
3 (onde ficam as query keys e os hooks), 5 (estrutura de pastas e regra de dependência), 7 (chave do tema) e
9 (scripts da raiz). O resto da ADR-0002 continua valendo.

## Contexto
O `revisor-codigo` revisou a v1 e encontrou problemas que nascem de regras vagas na ADR-0002, não de erro
pontual de implementação:

- **Features importando internals umas das outras.** `board/pages` importa `projects/api/projects` e
  `projects/components/project-form-dialog`; `dashboard` e `projects` importam `board/api/tasks`; `board`
  importa três arquivos de `features/filters`. A regra "uma feature não importa componentes internos de outra"
  não dizia o que é interno, então qualquer arquivo virou API.
- **Query keys como literais.** A remoção de projeto invalida `['tasks']` escrito à mão em
  `projects/api/projects.ts`, em vez de `taskKeys.all`. Se a key de tarefas mudar, a cascata deixa de funcionar
  sem nenhum erro de tipo.
- **`shared/` dependendo de `features/`.** `shared/ui/toaster.tsx` importa `useTheme` de `features/theme`,
  invertendo a direção de dependência (o que é genérico passa a depender do específico).
- **Chave do tema em `data/local`.** `THEME_KEY` mora em `data/local/storage-schema.ts`, e `features/theme`
  importa `data/local`, que pela ADR-0002 só `app/` deveria conhecer.
- **A promessa "dados corrompidos ou antigos não se perdem (backup)" não é cumprida em todos os caminhos:**
  - `reset`: se `setItem` do backup falha (cota cheia), o app segue normal e a primeira mutação grava por cima
    do único exemplar dos dados originais.
  - `future-version`: o backup é feito, mas o app grava o envelope v1 por cima de dados de uma versão mais nova.
    Quando o usuário volta para a versão nova, ela encontra dados v1 e não sabe da chave de backup. Na prática,
    perdeu os dados.
  - `repaired`: itens inválidos são descartados e o envelope é regravado sem backup do texto original.
  - `memory-only`: `invalidate()` (chamado pelo evento `storage` de outra aba) zera o cache, e a próxima leitura
    chama `load()`, que hoje recoloca `memoryOnly = false`. Se o storage voltou a responder, a sessão passa a
    gravar, contrariando a mensagem "suas alterações desta sessão não serão salvas", e mistura dados.
- **Script `e2e` prometido na ADR-0002, seção 9, não existe** no `package.json` da raiz.

Consulta ao ai-memory (busca global): só há a própria ADR-0002 e o plano da v1; nenhuma decisão anterior sobre
fronteiras de módulos no frontend em outros projetos.

## Decisão

### 1. Cada feature tem uma API pública em `features/<x>/index.ts`
- Quem está **fora** da feature (outras features, `app/`, `test/`) importa só de `@/features/<x>`, nunca de
  `@/features/<x>/<pasta>/...`.
- Dentro da feature, imports relativos ou por caminho completo são livres.
- O `index.ts` exporta **só o que alguém de fora usa hoje**. Exportar "por garantia" recria o problema.
- **Exceção única: páginas.** O `index.ts` **não** reexporta páginas. `app/lazy-pages.ts` continua importando
  `@/features/<x>/pages/<arquivo>` com `import()` dinâmico. Motivo: se o índice de `projects` exportasse
  `ProjectsPage` e o `board` importasse `ProjectFormDialog` desse índice, a página de projetos entraria no chunk
  do quadro e o code splitting por rota deixaria de funcionar.
- **Aplicação automática**: regra de lint no `eslint.config.js` com override em `src/app/lazy-pages.ts`. Sem a
  regra de lint, a fronteira volta a vazar na primeira pressa. O mecanismo foi trocado na implementação: ver
  Errata, item 12 (`import-x/no-restricted-paths`, não `no-restricted-imports`).
- APIs públicas esperadas depois das demais decisões:
  - `features/projects`: `ProjectFormDialog` (usado pelo quadro).
  - `features/theme`: `ThemeProvider`, `ThemeToggle`, `useTheme`, `THEME_KEY` (ver item 5), tipos de tema.
  - `features/board`, `features/dashboard`: provavelmente vazios além do que `app/` usa; um `index.ts` vazio é
    aceitável e deixa a convenção uniforme. `features/not-found`: a página entra pelo router e segue a exceção de
    páginas (pode virar lazy também; não é obrigatório nesta emenda).

### 2. Hooks de dados e query keys vão para `src/shared/api/`
- Saem de `features/projects/api/projects.ts` e `features/board/api/tasks.ts` e vão para:
  ```
  src/shared/api/
  ├─ query-keys.ts      # projectKeys, taskKeys (única definição de keys do app)
  ├─ projects.ts        # useProjects, useProject, useCreateProject, useUpdateProject, useRemoveProject
  ├─ tasks.ts           # useTasks, useCreateTask, useUpdateTask, useMoveTask, useRemoveTask
  └─ index.ts
  ```
- **Todos** os hooks de projeto e tarefa vão, inclusive mutações usadas por uma feature só (ex.: `useMoveTask`).
  Ajuste em relação à proposta, que falava em "compartilhados": dividir por "quem usa hoje" faria hooks
  mudarem de pasta conforme a UI evolui. A camada de dados do cliente é uma só e é ela que muda quando a API
  NestJS chegar (`staleTime`, `retry`, tratamento de erro HTTP). As pastas `features/*/api/` deixam de existir.
- `shared/api/` **pode** usar React e TanStack Query. Pode importar `data/repositories.ts`,
  `data/repositories-context.tsx`, `data/errors.ts` e `@gerenciador/shared`. **Não** importa `data/local/`
  nem `features/`. `data/` continua sem React (exceto `repositories-context.tsx`) e nunca importa `shared/api/`.
- **Keys sempre pelas fábricas exportadas.** Toda chamada a `invalidateQueries`, `cancelQueries`,
  `setQueryData`, `getQueryData` e `removeQueries` usa `projectKeys.*` ou `taskKeys.*`. A remoção de projeto
  invalida `projectKeys.all` **e** `taskKeys.all`. Literais de array como key são proibidos fora de
  `query-keys.ts`. A única chamada sem key permitida é o `invalidateQueries()` global do observador de
  múltiplas abas.
- Testes desses hooks ficam junto deles em `shared/api/` e entram na meta de **90%** (é regra de cache e
  invalidação, não apresentação).

### 3. `features/filters` é absorvida por `features/board`
- `task-filters-bar.tsx` → `features/board/components/`, `use-task-filters.ts` → `features/board/hooks/`,
  `filter-tasks.ts` → `features/board/lib/` (continua na meta de 90% por estar em `features/*/lib`).
- A pasta `features/filters` deixa de existir. O filtro de projetos já mora em `features/projects` e não muda.
- Se outra tela precisar de filtro de tarefas no futuro, a função pura `filterTasks` sobe para `shared/lib`
  nesse momento, não antes.

### 4. `shared/` nunca importa de `features/` nem de `app/`
- **Toaster**: fica em `shared/ui/toaster.tsx`, mas sem `useTheme`. Recebe o tema pela prop `theme` que o
  `ToasterProps` do sonner já tem. `app/` cria um componente pequeno (ex.: `AppToaster` em
  `app/providers.tsx`) que lê `useTheme()` de `@/features/theme` e passa `theme={resolvedTheme}`.
  Escolhido em vez de mover o Toaster para `app/` porque mantém a estilização (classes de tema) junto dos outros
  componentes de `shared/ui` e o teste do Toaster deixa de precisar de `ThemeProvider`.
- Os testes em `shared/` seguem a mesma regra: `shared/ui/ui.test.tsx` não importa `ThemeProvider`.
- Aplicação automática: zona de `import-x/no-restricted-paths` com alvo `src/shared` (Errata, item 12).

### 5. A chave do tema pertence a `features/theme`
- `THEME_KEY = 'gerenciador-projeto:theme'` passa a ser definida em `features/theme/lib/theme.ts` e
  exportada pelo `index.ts` da feature.
- `data/local/storage-schema.ts` fica só com `DATA_KEY`, `BACKUP_KEY_PREFIX` e o schema do envelope.
  `features/theme` deixa de importar `data/local`.
- `index.html` mantém a string literal (o script anti-flash roda antes do bundle e não pode importar módulos),
  com o comentário `<!-- mesma chave de THEME_KEY em src/features/theme/lib/theme.ts -->`.
- Proteção contra divergência: um teste unitário em `features/theme/lib/` lê `apps/web/index.html` e verifica
  que ele contém `THEME_KEY`. Custo: uma leitura de arquivo no teste. Ganho: renomear a chave sem atualizar o
  HTML quebra o CI em vez de reintroduzir o flash de tema errado.

### 6. Política de dados: nunca gravar por cima de dados que não temos copiados
Princípio: **o `LocalStorageDatabase` só grava na chave de dados se o conteúdo que estava lá for o que ele
mesmo leu sem perdas, ou se esse conteúdo já tiver backup confirmado.** Quando não consegue garantir isso,
entra em `memory-only`.

| Situação ao abrir | Backup | Resultado |
|---|---|---|
| JSON inválido, envelope fora do schema, `schemaVersion` ausente, migração lança erro (`reset`) | Tenta gravar `gerenciador-projeto:backup:<ts>` | Backup OK: começa vazio e grava normalmente. Backup falhou: começa vazio em **memory-only**; a chave original fica intacta. |
| `schemaVersion` maior que o atual (`future-version`) | **Não faz backup** | Sempre **memory-only**, começa vazio, nunca grava. |
| Itens inválidos ou órfãos descartados (`repaired`) | Backup do **texto bruto** antes de regravar | Backup OK: regrava o envelope reparado. Backup falhou: usa o envelope reparado em **memory-only**; a chave original fica intacta. |
| Envelope válido de versão antiga, migrado sem descartes | Backup do texto bruto antes de regravar | Mesmo tratamento de `repaired`. |
| `getItem` lança ou storage volátil (`memory-only` atual) | — | Sem mudança. |

Detalhes:
- **a. `reset` com falha de backup → memory-only.** É o caso que hoje perde dados de verdade: sem cópia, a
  primeira mutação apagaria o único exemplar.
- **Ajuste à proposta, `future-version` → sempre memory-only, sem backup.** O dado não está corrompido, só é
  mais novo. Com backup + regravação, a versão nova do app encontraria um envelope v1 e não saberia da chave de
  backup: os dados ficam "guardados" num lugar que ninguém lê. Não gravar nada preserva os dados no lugar certo,
  e o remédio para o usuário é recarregar a página para pegar a versão nova. Também evita duplicar até ~5 MB na
  cota. Custo: nesta sessão o usuário não consegue salvar nada até recarregar, o que é aceitável porque a
  situação só ocorre com uma aba antiga aberta depois de um deploy.
- **b. Reparo faz backup antes de regravar**; falha de backup → memory-only com o envelope reparado (o usuário
  vê os dados válidos, mas nada é gravado).
- **Extensão à proposta: migração também faz backup antes de regravar.** Migrações são exatamente onde um bug
  descarta dados sem aviso. O custo é uma chave de backup por migração, uma vez.
- Se o backup der certo e a regravação do envelope reparado/migrado falhar, mantém o comportamento atual (segue
  com os dados em memória e tenta de novo na próxima mutação): a cópia já está garantida.
- **c. memory-only é permanente na instância.** `invalidate()` não faz nada quando `memoryOnly` é `true`, e
  `load()` não recoloca `memoryOnly = false`. O evento `storage` de outra aba pode continuar disparando
  `invalidateQueries()`: as queries releem o mesmo cache, sem efeito. A sessão fica isolada até recarregar a
  página, como a mensagem promete.
- **Formato do `LoadReport`** (o dev pode ajustar nomes, não a semântica):
  ```ts
  type LoadReport =
    | { status: 'ok' }                                    // inclui migração sem descartes com backup OK
    | { status: 'memory-only'; reason: 'storage-unavailable' | 'migration-backup-failed' }
    | { status: 'reset'; backupKey: string | null }       // null => memory-only
    | { status: 'future-version' }                        // sempre memory-only
    | {
        status: 'repaired';
        backupKey: string | null;                         // null => memory-only
        discardedProjects: number;
        discardedTasks: number;
        orphanTasks: number;
      };
  ```
  Migração sem descartes não gera aviso quando o backup dá certo. Se houver migração **e** descartes, o
  relatório é `repaired` (um backup só, do texto bruto antes da migração). Invariante a testar:
  **`backupKey === null` implica memory-only**. O `LocalStorageDatabase` expõe o getter `isMemoryOnly` para
  testes e UI.
- **Mensagens ao usuário** (`app/load-report-message.ts`) refletem se a cópia foi guardada:
  - `reset` com backup: "Os dados salvos estavam corrompidos. Uma cópia foi guardada e o app começou vazio."
  - `reset` sem backup: "Os dados salvos estão corrompidos e não foi possível guardar uma cópia. Eles foram
    mantidos como estavam e nada será salvo nesta sessão. Libere espaço no navegador e recarregue a página."
  - `future-version`: "Os dados salvos são de uma versão mais nova do app. Recarregue a página para usar a
    versão atual. Nada será salvo nesta sessão."
  - `repaired` com backup: texto atual + "Uma cópia dos dados originais foi guardada."
  - `repaired` sem backup: texto das contagens + "Não foi possível guardar uma cópia, então nada será salvo nesta
    sessão."
  - Migração com falha de backup: "Não foi possível atualizar o formato dos dados salvos. Eles foram mantidos
    como estavam e nada será salvo nesta sessão."
- **Testes obrigatórios** (regra de negócio, meta de 90%, e são testes de regressão dos achados da revisão,
  nomeados no padrão do CLAUDE.md, `it('regressão #<slug>: ...')`, com um slug curto por achado, ex.:
  `regressão #reset-sem-backup:`, `regressão #memory-only-invalidate:`): para cada linha da tabela, com `Storage` em memória cujo
  `setItem` falha para a chave de backup, verificar que a chave de dados **não muda** após uma mutação; e que,
  em memory-only, disparar `invalidate()` com o storage já funcionando não faz a próxima mutação gravar.

### 7. Script `e2e` na raiz
- `package.json` da raiz ganha `"e2e": "npm run test:e2e -w @gerenciador/web"` (mesmo estilo de `-w` por nome
  dos outros scripts da raiz).
- O CI pode continuar chamando `npm run test:e2e -w apps/web`; trocar para `npm run e2e` fica a critério do
  `git-master` (mesmo efeito).

### Regra de dependência consolidada (substitui o parágrafo final da seção 5 da ADR-0002)
Atualizada pela errata de implementação (ver o fim deste documento).
```
app/        -> features/<x> (index; páginas só via lazy-pages), shared/*, data/*, data/local/*
features/x  -> features/<y> (só index), shared/*, data/repositories.ts, data/errors.ts
shared/api  -> data/repositories.ts, data/use-repositories.ts, data/errors.ts, shared/lib
shared/ui   -> shared/lib
shared/lib  -> @gerenciador/shared                 (nada de app/, features/, data/, shared/api)
data/       -> shared/lib, @gerenciador/shared   (sem React, exceto repositories-context.ts,
                                                    repositories-provider.tsx e use-repositories.ts)
test/       -> data/*, data/local/*, features/<x> (só index), shared/*   (nunca app/; ver Errata, item 13)
*.test.*    -> o mesmo que o arquivo testado + test/*
```
Nenhuma seta volta: `shared/` não importa `features/` nem `app/`; `data/` não importa `features/` nem
`shared/api`; `features/` não importa `app/` (nem em testes: usam `test/`); só `app/` e `test/` conhecem
`data/local/`. Imposição: `import-x/no-restricted-paths` (Errata, item 12). Setas ainda só no texto, sem zona:
`shared/lib -> shared/api|shared/ui|data/`, `shared/ui -> shared/api|data/` e `test/ -> app/`.

## Alternativas consideradas

| Opção | Por que não |
|---|---|
| Só documentar a regra de fronteira, sem lint | Foi o que a ADR-0002 fez, e a revisão mostrou que não segurou. |
| `index.ts` reexportando também as páginas | Quebra o code splitting por rota (chunk do quadro arrastaria páginas de outras features). |
| Manter hooks de dados nas features e importar via `index.ts` | Resolve o import interno, mas `dashboard` passaria a depender de `board` e `projects` só para ler dados, e as keys de uma feature seriam usadas pela cascata de outra. A camada de dados é transversal. |
| Hooks de dados dentro de `data/` | `data/` é deliberadamente livre de React (testes puros, troca de implementação). Misturar TanStack Query ali apaga essa fronteira. |
| Mover só os hooks "compartilhados" para `shared/api` | Hooks mudariam de pasta conforme a UI muda; duas camadas de dados para manter. |
| Toaster movido para `app/` | Funciona, mas separa sua estilização dos outros componentes de `shared/ui`; a prop `theme` já existe no sonner. |
| `THEME_KEY` em `shared/lib` | Só o tema usa; `shared/` ficaria com conhecimento de uma feature. |
| `future-version` com backup + regravação (proposta original) | Os dados "salvos" ficam numa chave que a versão nova não lê: perda prática. |
| Pedir confirmação ao usuário antes de descartar dados | Mais controle, mas exige UI modal na inicialização e o usuário raramente sabe decidir. Backup + memory-only é seguro sem perguntar. |
| Limpeza automática de backups antigos | Fora desta emenda; ver Consequências. |

## Consequências
- **Ganha**: fronteiras verificadas pelo lint; uma única definição de query keys, então a cascata de
  invalidação não quebra em silêncio; `shared/` reutilizável e testável sem providers de feature; a promessa de
  "dados não se perdem" passa a ser verdadeira em todos os caminhos de leitura, e cada um tem teste.
- **Perde / custos**:
  - Refatoração de imports em várias features e testes (mecânica, mas toca muitos arquivos).
  - `shared/api` concentra todos os hooks de dados: é um arquivo de alto tráfego, e mudanças de um contexto
    (projetos) passam pelo mesmo lugar do outro (tarefas). Aceitável com dois contextos; se surgirem muitos,
    dividir `shared/api/<contexto>.ts` (já previsto pela estrutura).
  - memory-only mais frequente: com a cota cheia, o app abre sem salvar em vez de apagar dados. É a troca
    desejada, mas o usuário precisa agir (liberar espaço, recarregar).
  - Backups se acumulam (`gerenciador-projeto:backup:*`) e consomem cota; não há limpeza nem UI para
    exportá-los na v1. Se virar problema, criar uma tela simples de backups ou manter só os N mais recentes.
  - Um teste a mais lê `index.html` do disco, acoplando o teste ao layout do repositório.

## Errata (implementação)
Revisão da implementação feita pelo `dev-frontend` em 2026-12-11, conferida contra o código em `apps/web/src`.
Onde esta errata e o texto acima divergirem, vale a errata.

| # | Desvio | Veredito |
|---|---|---|
| 1 | `applyMove`/`Destination` em `src/shared/lib/task-order.ts` | **Aceito, com condição** |
| 2 | Hooks `useDeleteProject`/`useDeleteTask` em vez de `useRemove*` | **Aceito** |
| 3 | `data/repositories-context.tsx` dividido em `repositories-context.ts`, `repositories-provider.tsx` e `use-repositories.ts`; `shared/api` importa `@/data/use-repositories` | **Aceito** |
| 4 | `AppToaster` em `app/providers.tsx` | **Aceito** (é o que a seção 4 sugeria) |
| 5 | `NotFoundPage` lazy em `app/lazy-pages.ts` | **Aceito** |
| 6 | Regra `no-restricted-syntax` contra query key literal | **Aceito** |
| 7 | Teste de `THEME_KEY` lê `index.html` com `?raw` do Vite | **Aceito** |
| 8 | Reparo sem backup → toast `warning`; com backup → `info` | **Aceito** |
| 9 | `LoadReport` e `isMemoryOnlyReport` em `data/local/load-report.ts` | **Aceito** |
| 10 | Testes de `shared/api` usam `test/hooks-harness.tsx` | **Aceito** |
| 11 | Índice de `features/theme` exporta os tipos `Theme` e `ResolvedTheme` | **Rejeitado** |
| 12 | Fronteiras impostas por `import-x/no-restricted-paths` em vez de `no-restricted-imports` | **Aceito** (achado da revisão) |
| 13 | `shared/api/query-client.ts` (`createQueryClient`) e `test/services.ts` (`createTestServices`) | **Aceito** |
| 14 | Nome dos testes de regressão: `regressão #<slug>:` em vez de `regressão revisão-v1:` | **Aceito** (alinha ao CLAUDE.md) |

1. **`task-order` em `shared/lib`.** A justificativa procede: `shared/api` não pode importar `features/board/lib`.
   `applyMove` é uma função pura que só depende de `@gerenciador/shared`, então cabe em `shared/lib`
   (descartado `shared/api/task-order.ts`: misturaria função pura com a camada de hooks sem ganho).
   `features/board/lib/board-order.ts` importar o tipo `Destination` de `@/shared/lib/task-order` respeita a regra.
   **Condição:** ao sair de `features/board/lib`, o arquivo perdeu a meta de 90% (`shared/lib` está nos 80%). É
   regra de negócio (espelho otimista do `move` do repositório), então `apps/web/vite.config.ts` deve ganhar
   `'src/shared/lib/task-order.ts': { lines: 90, statements: 90 }` em `coverage.thresholds`.
2. **`useDelete*`.** O texto da UI é "Excluir" e as mensagens de erro dizem "excluir"; o nome do hook acompanha a
   ação do usuário, não o método `remove` do repositório. Renomear agora seria churn sem ganho. Onde a seção 2
   diz `useRemoveProject`/`useRemoveTask`, leia `useDeleteProject`/`useDeleteTask`.
3. **Divisão do contexto.** Necessária para a regra `react-refresh/only-export-components` (componente e hook não
   ficam no mesmo arquivo) e deixa `shared/api` depender só do hook, não do provider. A exceção "data/ sem React"
   passa a cobrir os três arquivos. `shared/api` não importa `repositories-context.ts` nem
   `repositories-provider.tsx`; só `app/` e `test/` montam o provider. Tabela de dependência atualizada.
4. **`AppToaster`.** Conforme a decisão. Coberto por `app/providers.test.tsx`.
5. **`NotFoundPage` lazy.** A seção 1 permitia. Custo: um chunk a mais carregado só em URL inválida, desprezível.
   Ganho: todas as páginas entram pelo mesmo caminho e o `index.ts` de `not-found` fica vazio como os demais.
6. **Lint de query key literal.** Aplica a proibição da seção 2 em vez de deixá-la só no texto, coerente com o
   motivo da seção 1. Limite conhecido: pega arrays literais em `queryKey:` e nos métodos do `QueryClient`, mas
   não uma key literal guardada numa variável antes. Aceitável; a revisão cobre o resto.
7. **`?raw`.** Melhor que `node:fs`: não exige `@types/node` no tsconfig do código do browser e o caminho é
   resolvido pelo Vite. O custo citado em Consequências (acoplamento ao layout do repositório) continua o mesmo.
8. **Níveis do toast.** A ADR não fixava nível. Sem backup nada é salvo na sessão, o que exige ação do usuário:
   `warning` é o nível certo. Com backup o reparo é só informativo. Todos os casos de memory-only usam `warning`.
9. **`load-report.ts` em `data/local`.** O relatório descreve a leitura do `localStorage` e só `app/` o consome
   (`app/load-report-message.ts`, `app/providers.tsx`), que é quem pode conhecer `data/local`. Quando a API
   chegar, o relatório some junto com a implementação local, o que confirma o lugar.
10. **`test/hooks-harness.tsx`.** Mantém `shared/api` testável sem `app/`, como a seção 4 pede para `shared/`.
11. **Tipos `Theme` e `ResolvedTheme` no índice: rejeitado.** Nenhum arquivo fora de `features/theme` importa
    esses tipos (conferido com busca no `src`). A seção 1 diz que o índice exporta só o que alguém de fora usa
    hoje, e essa regra prevalece sobre a lista "tipos de tema" que a própria seção 1 antecipou. **Mudança no
    código:** em `features/theme/index.ts`, trocar a última linha por `export { THEME_KEY } from './lib/theme';`.
    Quando alguém de fora precisar de um tipo, ele volta ao índice no mesmo PR.

### Achados extras da conferência da tabela de dependência
Não estavam na lista de desvios, mas aparecem no código e contrariam a tabela. Os dois exigem mudança.

- **`shared/lib/error-message.ts` importa `@/data/errors`.** `shared/lib` deve ser genérico e já é importado
  por `data/local` (`id`, `safe-storage`); com essa seta, `shared/lib` e `data/` passam a depender um do outro.
  `errorMessage` só é usado por `shared/api/projects.ts` e `shared/api/tasks.ts`. **Mudança:** mover para
  `shared/api/error-message.ts` (seta `shared/api -> data/errors.ts`, já permitida) e levar o teste de
  `errorMessage` de `shared/lib/text.test.ts` para um `shared/api/error-message.test.ts` (fica na meta de 90%).
- **Testes de página importam `@/app/services`** (`features/board/pages/project-board-page.test.tsx`,
  `features/dashboard/pages/dashboard-page.test.tsx`, `features/projects/pages/projects-page.test.tsx`).
  É `features/ -> app/`, e nenhuma regra de lint pega isso. **Mudança:** esses testes obtêm os serviços por
  `test/` (ex.: `test/render.tsx` ou `test/seed.ts` reexportam `createAppServices`, que já usam), e o
  `eslint.config.js` ganha um bloco para `apps/web/src/features/**` proibindo `@/app` e `@/app/**` (mesmo
  formato do bloco de `shared/`). Opcional no mesmo PR: bloco para `apps/web/src/data/**` proibindo
  `@/features/**`, `@/shared/api/**` e `@/app/**`, fechando as setas que hoje só estão no texto.

### Itens 12 a 14 (segunda rodada de revisão)
12. **Mecanismo de imposição das fronteiras: `import-x/no-restricted-paths`.** O `revisor-codigo` mostrou que
    `no-restricted-imports` compara só o **texto** do especificador: bloqueia `@/features/projects/components/x`,
    mas deixa passar `../../projects/components/x`, que importa o mesmo arquivo. A fronteira dependia de ninguém
    usar caminho relativo, que é justamente o atalho da pressa. Decisão: `eslint-plugin-import-x` (4.20.0) com
    `eslint-import-resolver-typescript` (4.4.6, lê os `paths` de `apps/web/tsconfig.json`). A regra resolve o
    import para o arquivo real e compara com zonas por diretório, então alias e relativo caem na mesma zona.
    Os blocos de `no-restricted-imports` por alias foram removidos. Zonas no `eslint.config.js`:
    - entre features: cada `features/<x>` só alcança `features/<y>/index.ts` (`except: ['./index.ts']`);
    - `app/` só alcança o `index.ts` das features; `app/lazy-pages.ts` recebe a mesma config sem essa zona
      (exceção das páginas, seção 1);
    - `features/` não alcança `app/` nem `data/local/`;
    - `shared/` não alcança `features/` nem `app/`;
    - `data/` não alcança `shared/api/`, `features/` nem `app/`.

    Alternativas descartadas:
    | Opção | Por que não |
    |---|---|
    | Manter `no-restricted-imports` e acrescentar padrões relativos (`../*/components/*` etc.) | Os padrões dependem da profundidade do arquivo e nunca fecham todos os casos; continua sendo comparação de texto. |
    | Proibir import relativo entre pastas (`no-restricted-imports` com `../**`) | Fecha o buraco, mas obriga alias até dentro da própria feature e ainda não expressa camadas, só texto. |
    | `eslint-plugin-boundaries` | Também resolve caminhos e modela "elementos" e "tipos" com regras de permissão, mais expressivo. Exige descrever cada camada como tipo com padrões de captura, uma camada de configuração a mais para cinco features e cinco camadas. `no-restricted-paths` cobre o caso com zonas diretas e o `import-x` ainda serve para outras regras de import no futuro. Reavaliar se as regras passarem a ser "quem pode importar quem" com muitas camadas, onde lista de permissões (boundaries) fica menor que lista de proibições. |
    | Verificação por script fora do ESLint (ex.: dependency-cruiser) | Ferramenta e config a mais; o erro sairia do editor e só apareceria no CI. |

    Custos: duas dependências de desenvolvimento; o resolver custa tempo de lint (resolve cada import);
    `no-restricted-paths` é lista de **proibições**, então camada nova (ex.: `src/lib`) nasce sem nenhuma
    restrição até alguém acrescentar a zona; a lista `FEATURES` no `eslint.config.js` precisa ganhar cada feature
    nova, senão ela fica fora das zonas entre features (ao criar uma feature, atualizar a lista no mesmo PR).
    Ganho: a fronteira vale para qualquer forma de escrever o import, que é o que a seção 1 pretendia.
13. **Artefatos novos.**
    - `shared/api/query-client.ts` exporta `createQueryClient()` (`staleTime: Infinity`, `retry: false`, porque
      a fonte é local). É a única configuração do `QueryClient`: `app/services.ts`, `test/services.ts` e
      `test/hooks-harness.tsx` a usam, então testes rodam com as mesmas opções de produção. Lugar certo:
      política de cache é da camada de dados do cliente (seção 2) e `shared/api` é alcançável por `app/` e
      `test/`. Quando a API NestJS chegar, `staleTime`/`retry` mudam aqui, num lugar só.
    - `test/services.ts` exporta `createTestServices(storage)` (`queryClient`, `repositories`, `db`), espelho de
      `createAppServices` sobre `MemoryStorage`. Resolve o achado extra "testes de página importam
      `@/app/services`": os testes de página usam `@/test/services`, e `test/` deixa de depender de `app/`.
      Custo: duas funções de montagem parecidas (`createAppServices`, `createTestServices`); se divergirem
      (ex.: um serviço novo só em `app/`), os testes deixam de exercitar a montagem real. Mitigação: a parte
      comum (`createLocalRepositories`, `createQueryClient`) já é compartilhada; só a escolha do storage difere.
    - Tabela de dependência atualizada: `test/` não importa mais `app/services.ts`.
14. **Nome dos testes de regressão.** A seção 6 dizia `regressão revisão-v1: ...`; vale o padrão do CLAUDE.md,
    `it('regressão #<slug>: ...')`, com um slug curto por bug ou achado (ex.: `#storage-bloqueado`,
    `#reset-backup-repetido`), que é o que o código já usa. Um prefixo único para todos os achados não diz qual
    bug o teste protege.
