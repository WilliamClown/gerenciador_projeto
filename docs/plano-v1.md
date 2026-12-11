# Plano v1 — Gerenciador de Projeto (frontend + localStorage)

## Resumo do pedido
> "Crie um projeto de gerenciador de projeto, primeira versão nao precisa de banco de dados, pode usar storage, quero tambem que seja visual agradavel e moderno"

Interpretação: v1 somente frontend (`apps/web`, React + TS + Vite), persistência em localStorage, visual moderno. Backend NestJS e PostgreSQL ficam para versão futura (não entram neste plano).

## Escopo da v1
- Projetos: criar, editar, excluir; nome, descrição, cor, status (ativo/pausado/concluído), data de entrega.
- Quadro Kanban por projeto: A fazer / Em andamento / Concluído, com arrastar e soltar.
- Tarefa: título, descrição, prioridade (baixa/média/alta), vencimento; criar, editar, excluir, mover.
- Painel inicial: projetos ativos, tarefas por status, tarefas atrasadas, progresso por projeto.
- Busca por texto e filtro por prioridade no quadro.
- Tema claro/escuro.
- Persistência em localStorage, sobrevive a reload.
- Monorepo (npm workspaces + `apps/web`) e CI básico.

Fora de escopo (não pedido): login, múltiplos usuários, colunas customizáveis, comentários, anexos, notificações, exportação/importação, backend, i18n, PWA.

## Dúvidas em aberto
1. `packages/shared` entra na v1? Proposta: não; tipos de domínio ficam em `apps/web/src/domain` e migram para `packages/shared` quando o backend existir. Confirmar.
2. Ordem dos cards dentro de uma coluna: precisa ser reordenável por arrastar (persistida) ou basta mover entre colunas? Proposta: reordenar e persistir a ordem.
3. Progresso do projeto = tarefas concluídas / total (sem peso)? Projeto sem tarefas mostra 0%? Proposta: sim.
4. "Tarefa atrasada" = vencimento anterior a hoje e status diferente de Concluído. Confirmar.
5. Excluir projeto exclui suas tarefas (com confirmação)? Proposta: sim.
6. Idioma da interface: português apenas? Proposta: sim.
7. Tema: seguir preferência do sistema na primeira visita e depois lembrar a escolha manual? Proposta: sim.
8. Suporte a mobile/responsivo é requisito? Proposta: layout responsivo básico; drag and drop por toque fica como melhor esforço.
9. Escolha da biblioteca de UI/DnD/estilos e o formato da camada de repositório: decisão do `arquiteto-software` (ADR). Tarefas T3+ dependem dela. TanStack Query (ADR-0001) continua valendo na v1 ou é dispensável sem servidor? Também do arquiteto.
10. Versionamento do esquema do localStorage (chave `schemaVersion`) para migrar dados na v2? Proposta: sim, é barato.

## Tarefas

### T1 — Estrutura do monorepo e app web base (dono: dev-frontend)
- Descrição: `package.json` raiz com npm workspaces (`apps/*`, `packages/*` apenas se existir), `apps/web` com Vite + React 19 + TS strict, Vitest + Testing Library configurados, ESLint, scripts `lint`, `typecheck`, `test`, `build`, `.gitignore`, `.env.example`.
- Critérios de aceite:
  - [ ] `npm install` na raiz e `npm run dev -w apps/web` sobem a página inicial
  - [ ] `lint`, `typecheck`, `test` e `build` passam na raiz
  - [ ] `strict: true`; cobertura configurada com limite mínimo de 80% de linhas
  - [ ] Um teste unitário de fumaça (App renderiza)
- Depende de: ADR da stack de UI (arquiteto-software), branch criada por git-master (T0)

### T0 — Branch e convenções (dono: git-master)
- Descrição: criar branch `feat/v1-estrutura` a partir de `main` atualizada; depois uma branch por bloco de tarefas.
- Critérios de aceite:
  - [ ] Branch criada a partir de `main`; commits em Conventional Commits
  - [ ] Nenhum push ou PR sem aprovação do usuário
- Depende de: —

### T2 — CI no GitHub Actions (dono: git-master)
- Descrição: workflow em `.github/workflows/ci.yml` rodando em PR e push para `main`: install, lint, typecheck, testes com cobertura, build.
- Critérios de aceite:
  - [ ] Workflow válido e executa os scripts da raiz
  - [ ] Falha se a cobertura ficar abaixo do mínimo
  - [ ] Cache de npm habilitado
  - [ ] Verificado localmente que os mesmos comandos passam
- Depende de: T1

### T3 — Modelo de domínio e tipos (dono: dev-frontend)
- Descrição: tipos `Project`, `Task`, enums de status/prioridade, ids, datas ISO; funções puras de regra (tarefa atrasada, progresso do projeto, contagem por status).
- Critérios de aceite:
  - [ ] Funções puras cobrem as definições das dúvidas 3 e 4
  - [ ] Testes unitários com caminho feliz e bordas (projeto sem tarefas, vencimento hoje, tarefa concluída vencida)
  - [ ] Cobertura de 90% nesses arquivos
- Depende de: T1

### T4 — Camada de repositório sobre localStorage (dono: dev-frontend)
- Descrição: implementar a interface de repositório definida no ADR do arquiteto: CRUD de projetos e tarefas, mover/reordenar tarefa, exclusão em cascata, `schemaVersion`.
- Critérios de aceite:
  - [ ] Dados sobrevivem a recriação do repositório (simula reload)
  - [ ] JSON corrompido ou ausente cai em estado vazio sem quebrar o app
  - [ ] Erro de quota/acesso ao storage é tratado e reportado
  - [ ] Testes unitários cobrindo caminho feliz e erros; 90% de cobertura
- Depende de: T3, ADR de arquitetura

### T5 — Design system e layout base (dono: dev-frontend)
- Descrição: tokens (cores, espaçamento, raio, sombras, tipografia), layout com navegação lateral/topo, tema claro/escuro com persistência e preferência do sistema, componentes básicos (Button, Card, Modal, Input, Select, Badge, ConfirmDialog, estado vazio).
- Critérios de aceite:
  - [ ] Alternância de tema funciona e persiste após reload
  - [ ] Contraste adequado nos dois temas; foco visível e navegação por teclado nos componentes
  - [ ] Layout responsivo básico
  - [ ] Testes unitários dos componentes e do hook de tema
- Depende de: T1, ADR de UI

### T6 — Lista de projetos e CRUD (dono: dev-frontend)
- Descrição: grade de projetos com cor, status, entrega e progresso; formulário de criar/editar com validação; exclusão com confirmação.
- Critérios de aceite:
  - [ ] Criar, editar e excluir persistem após reload
  - [ ] Nome obrigatório; validação e mensagens em português
  - [ ] Estado vazio com chamada para criar o primeiro projeto
  - [ ] Testes unitários dos componentes e formulário (feliz e erros)
- Depende de: T4, T5

### T7 — Quadro Kanban: colunas e CRUD de tarefas (dono: dev-frontend)
- Descrição: rota do projeto com três colunas, cartão da tarefa (prioridade, vencimento, destaque de atrasada), modal de criar/editar, exclusão com confirmação, mover entre colunas por menu/teclado (alternativa ao arrastar).
- Critérios de aceite:
  - [ ] Criar, editar, excluir e mover tarefa persistem após reload
  - [ ] Título obrigatório; prioridade e vencimento opcionais conforme definido nas dúvidas
  - [ ] Projeto inexistente na URL mostra página "não encontrado"
  - [ ] Testes unitários cobrindo feliz e erros
- Depende de: T4, T5, T6

### T8 — Arrastar e soltar (dono: dev-frontend)
- Descrição: arrastar cartões entre colunas e reordenar dentro da coluna, com a biblioteca definida no ADR; feedback visual durante o arrasto.
- Critérios de aceite:
  - [ ] Mover e reordenar persistem após reload
  - [ ] Soltar fora de uma coluna não altera nada
  - [ ] Lógica de reordenação isolada em função pura testada (mesma coluna, outra coluna, coluna vazia, índice nas pontas)
  - [ ] Alternativa por teclado/menu continua funcionando
- Depende de: T7

### T9 — Busca e filtro no quadro (dono: dev-frontend)
- Descrição: campo de busca por texto (título e descrição) e filtro por prioridade; limpar filtros; contador de resultados.
- Critérios de aceite:
  - [ ] Filtro combinado (texto e prioridade) correto, sem diferenciar maiúsculas/acentos
  - [ ] Arrastar com filtro ativo não corrompe a ordem das tarefas ocultas (definir e testar o comportamento)
  - [ ] Testes unitários da função de filtro e do componente
- Depende de: T7 (e T8 para o critério de arrasto)

### T10 — Painel inicial (dono: dev-frontend)
- Descrição: página inicial com cartões de resumo (projetos ativos, tarefas por status, tarefas atrasadas), lista de progresso por projeto e atalho para os projetos; visual moderno.
- Critérios de aceite:
  - [ ] Números batem com os dados persistidos e atualizam ao alterar tarefas
  - [ ] Estado vazio tratado
  - [ ] Atrasadas listadas com link para o projeto
  - [ ] Testes unitários com dados de exemplo (feliz e vazio)
- Depende de: T3, T4, T5

### T11 — Polimento visual e acessibilidade (dono: dev-frontend)
- Descrição: revisão de espaçamento, animações discretas (respeitando `prefers-reduced-motion`), ícones, estados de hover/foco/vazio/erro, títulos de página.
- Critérios de aceite:
  - [ ] Revisão visual nos dois temas e em largura móvel e desktop
  - [ ] Sem violações óbvias de acessibilidade (labels, roles, foco em modais)
  - [ ] Testes ajustados/adicionados para o que mudar
- Depende de: T6, T7, T8, T9, T10

### T12 — Testes de integração e cobertura (dono: engenheiro-testes)
- Descrição: revisar lacunas de testes unitários, escrever testes de integração dos fluxos principais (criar projeto, criar tarefa, mover, filtrar, persistir) com Testing Library e localStorage simulado.
- Critérios de aceite:
  - [ ] Cobertura mínima 80% por pacote; 90% em regras de negócio (domínio, repositório, reordenação, filtro)
  - [ ] Fluxos principais cobertos de ponta a ponta no nível de componente
  - [ ] Suíte roda sem flakiness no CI
- Depende de: T6 a T10

### T13 — E2E com Playwright (dono: engenheiro-testes)
- Descrição: configurar Playwright e cobrir: criar projeto, criar tarefa, arrastar entre colunas, reload mantendo dados, alternar tema. Incluir no CI.
- Critérios de aceite:
  - [ ] 5 cenários acima passam localmente e no CI
  - [ ] Cada teste isola o localStorage
  - [ ] Relatório/traces em falha publicados como artefato do CI
- Depende de: T8, T2
- Observação: pode ser adiado para a v1.1 se o usuário preferir enxugar a v1 (ver dúvida de escopo ao usuário).

### T14 — Revisão e entrega (dono: git-master, com revisor-codigo antes)
- Descrição: após revisão do `revisor-codigo` (sem pendências 🔴), commits em Conventional Commits, README com como rodar, e PR(s) preparados.
- Critérios de aceite:
  - [ ] README em português: requisitos, instalação, scripts, estrutura
  - [ ] PR descrito em português com checklist dos critérios de aceite
  - [ ] Push e abertura de PR somente após aprovação do usuário
- Depende de: T1 a T13

## Ordem sugerida
T0 → (ADR do arquiteto) → T1 → T2 e T3 em paralelo → T4 e T5 → T6 → T7 → T8 e T9 → T10 → T11 → T12 → T13 → T14.

## Notas
- Cada tarefa de código inclui testes unitários nos critérios; o engenheiro-testes só complementa.
- Bugs encontrados depois entram como tarefa com teste de regressão que falha antes da correção.
- Tarefas estimadas em 30–60 min cada; T7, T8 e T11 são as mais prováveis de estourar e podem ser divididas na execução (ex.: T7a lista/colunas, T7b modal de tarefa).
