# ADR-0001: Stack do projeto

## Status
Aceito — 2026-12-11

## Contexto
Precisamos de um frontend em React (requisito) e de um backend que seja escolha forte de mercado,
fácil de manter e testar, para um sistema de gerenciamento de projetos (CRUD rico, permissões,
relatórios, possivelmente tempo real).

## Decisão
- **Backend: NestJS + TypeScript** sobre Node.js LTS.
- **Banco: PostgreSQL** com **Prisma** (migrations versionadas, tipos gerados).
- **Frontend: React + TypeScript + Vite**, TanStack Query para estado de servidor.
- **Monorepo com npm workspaces** (`apps/web`, `apps/api`, `packages/shared`).
- **Testes**: Vitest + Testing Library (web), Jest (api, padrão do Nest), Playwright (E2E).

## Alternativas consideradas
| Opção | Por que não agora |
|---|---|
| ASP.NET Core (C#) | Excelente, mas exige uma segunda linguagem; o SDK não está instalado no ambiente. |
| Spring Boot (Java) | Robusto, porém mais verboso e mais pesado para o tamanho atual do projeto. |
| FastAPI (Python) | Ótimo para APIs, mas perde o compartilhamento de tipos com o React. |
| Express puro | Sem estrutura: módulos, DI e validação teriam de ser reinventados. |

## Consequências
- Uma linguagem (TypeScript) de ponta a ponta: tipos e validações compartilhados entre web e api.
- NestJS impõe arquitetura modular (módulos, DI, guards, pipes), o que facilita revisão e testes.
- Swagger/OpenAPI gerado automaticamente a partir dos controllers.
- Requer PostgreSQL local (instalação nativa ou Docker) para desenvolvimento e testes de integração.
