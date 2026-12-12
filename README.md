# VERO LAB

**Nós testamos. Você decide.** — Plataforma de experimentos com IA de Itallo Vero.

Experimentos documentados, prompts originais copiáveis, entregas e evidências, votação da comunidade
(um voto por conta por experimento, garantido no banco), resultados finais por experimento e ranking
das IAs atualizado com os votos das votações abertas e encerradas.

## Stack

| Camada | Tecnologia |
| --- | --- |
| Frontend / SSR | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Banco / Auth / Arquivos | Supabase (Postgres com RLS, Auth com Google e e-mail, Storage) |
| Hospedagem | Vercel (plano gratuito) |
| Testes | SQL (Postgres 16 local), Playwright |

Orçamento: R$ 0 — tudo roda nos planos gratuitos.

## Começando

```bash
npm install
cp .env.example .env.local    # preencha URL e chave PUBLICÁVEL do projeto Supabase vero-lab
npm run dev                   # http://localhost:3000
```

Sem Supabase configurado, as páginas públicas mostram estados vazios e o painel fica indisponível.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm run dev` / `build` / `start` | Desenvolvimento, build de produção, servidor |
| `npm run lint` / `typecheck` | ESLint e TypeScript |
| `npm run test:db` | Sobe um Postgres 16 temporário, aplica as migrations e roda os testes SQL |
| `npm run test:e2e` | Testes Playwright das páginas públicas |
| `npm run admin -- help` | CLI de administração assistida (Codex) |

## Estrutura

```
src/app/(site)        páginas públicas (home, experimentos, prompts, ranking, modelos, institucionais)
src/app/admin         painel administrativo (protegido por papel no banco)
src/lib/admin         camada de serviço única usada pelo painel e pelo CLI
supabase/migrations   schema, funções, RLS, storage e dados de referência
supabase/tests        testes SQL
scripts/admin         CLI do Codex
content/experiments   experimentos em JSON para importação
docs/                 documentação
```

## Documentação

[Arquitetura](docs/ARCHITECTURE.md) · [Banco](docs/DATABASE.md) · [Segurança](docs/SECURITY.md) ·
[Administração](docs/ADMINISTRATION.md) · [Experimentos](docs/EXPERIMENTS.md) · [Votação](docs/VOTING.md) ·
[Ranking](docs/RANKING.md) · [Design system](docs/DESIGN-SYSTEM.md) · [Deploy](docs/DEPLOYMENT.md) ·
[Backup](docs/BACKUP.md) · [Roadmap](docs/ROADMAP.md) · [Changelog](CHANGELOG.md) · [Agentes](AGENTS.md)
