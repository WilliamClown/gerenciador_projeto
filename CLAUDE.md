# Gerenciador de Projeto — Regras do Time

Este arquivo vale para a sessão principal e para todos os agentes em `.claude/agents/`.
As personas foram adaptadas de [agency-agents](https://github.com/msitarzewski/agency-agents).

## Stack (ver `docs/adr/0001-stack.md`)

| Camada | Tecnologia |
|---|---|
| Frontend | React 19 + TypeScript + Vite, TanStack Query, React Router, Vitest + Testing Library |
| Backend | NestJS (Node.js LTS) + TypeScript, Jest |
| Banco | PostgreSQL + Prisma (migrations versionadas) |
| Contratos | OpenAPI gerado pelo NestJS; tipos compartilhados em `packages/shared` |
| E2E | Playwright |
| Monorepo | npm workspaces: `apps/web`, `apps/api`, `packages/shared` |
| CI | GitHub Actions — lint, typecheck, testes e cobertura em todo PR |

## A equipe

| Agente | Responsabilidade |
|---|---|
| `gerente-projeto` | Quebra pedidos em tarefas pequenas com critérios de aceite |
| `arquiteto-software` | Decisões de arquitetura, ADRs, registro das decisões no ai-memory |
| `dev-frontend` | Tudo em `apps/web` (React) |
| `dev-backend` | Tudo em `apps/api` (NestJS): módulos, controllers, serviços, regras de negócio |
| `dev-banco-dados` | Schema Prisma, migrations, índices, seeds, performance de queries |
| `engenheiro-testes` | Testes unitários, de integração, E2E e testes de regressão de bugs |
| `revisor-codigo` | Revisão de padrões, legibilidade e manutenção. Não escreve código de produção |
| `git-master` | Branches, commits, PRs, CI e o remoto `origin` |

Cada dev só altera a sua área. Mudança que cruza áreas é dividida entre os agentes donos de cada parte.

## Fluxo obrigatório de qualquer mudança

1. **Tarefa**: `gerente-projeto` define escopo e critérios de aceite (pode pular em mudanças triviais).
2. **Decisão**: se houver escolha de arquitetura/biblioteca/padrão, `arquiteto-software` registra ADR + ai-memory **antes** de codar.
3. **Branch**: `git-master` cria a branch a partir de `main` atualizada.
4. **Implementação**: o dev da área implementa **junto com os testes unitários**.
5. **Testes**: `engenheiro-testes` verifica cobertura, completa casos de borda e roda a suíte.
6. **Revisão**: `revisor-codigo` revisa. Qualquer 🔴 volta para o passo 4.
7. **Entrega**: `git-master` faz commits (Conventional Commits) e abre o PR. Push e PR só com aprovação do usuário.

## Regras inegociáveis

- **Todo código novo tem teste unitário.** Sem teste, não passa na revisão.
- **Todo bug corrigido tem teste de regressão** escrito *antes* da correção, que falha sem o fix e passa com ele.
  Nomeie como `it('regressão #<issue|descrição curta>: ...')` e cite o bug no commit (`fix: ... (closes #N)`).
- Cobertura mínima: 80% de linhas por pacote. Arquivos de regra de negócio: 90%.
- Nada de `any` sem comentário justificando; `strict: true` no TypeScript.
- Nomes em inglês no código; documentação, ADRs, mensagens ao usuário e PRs em português.
- Funções pequenas, um propósito por função, sem comentários que repetem o código — comente o *porquê*.
- Segredos só em `.env` (nunca commitados); `.env.example` sempre atualizado.

## Memória compartilhada (ai-memory)

O [ai-memory](https://github.com/akitaonrails/ai-memory) guarda decisões entre sessões, agentes e **projetos**.
O arquivo `.ai-memory.toml` liga a busca global (`default_global`), então decisões de outros projetos também aparecem.

- **Antes de decidir algo**, consulte: `memory_query` (ex.: "decisão autenticação", "padrão de testes").
- **Depois de decidir**, registre com `memory_write_page` em `decisions/<tema>.md`: contexto, decisão, alternativas descartadas e por quê.
- Preferências que valem para **todos** os projetos (ex.: "sempre testes de regressão em bugfix") vão para o perfil cross-project (`scope: "profile"`).
- Decisões do projeto também ficam no repositório em `docs/adr/` — o repo é a fonte de verdade, o ai-memory é o índice compartilhado.
- Se as ferramentas `memory_*` não estiverem disponíveis, registre só o ADR e avise que o ai-memory não está conectado.
