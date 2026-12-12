# AGENTS.md — VERO LAB

Instruções para agentes (Codex, Claude Code e similares) que trabalham neste repositório.
Leia este arquivo inteiro antes de alterar código, banco ou conteúdo.

## O que é

VERO LAB é a plataforma de experimentos com IA de Itallo Vero ("Nós testamos. Você decide.").
Publica experimentos, prompts originais, entregas e evidências; a comunidade vota (1 voto por conta
autenticada por experimento); o ranking soma automaticamente os votos válidos das votações abertas e encerradas.

Stack: Next.js 16 (App Router, `src/proxy.ts`), TypeScript, Tailwind 4, Supabase (Postgres + Auth +
Storage), Vercel. Documentação completa em `docs/`.

## Regras invioláveis

1. **Nunca** coloque chaves secretas (`sb_secret_…`, service role), senhas ou tokens no código, em
   commits, em logs ou no chat. Só a chave **publicável** vai para o frontend. `.env*` é ignorado pelo git
   (exceto `.env.example`).
2. **Nunca** abra, agende ou reabra uma votação sem autorização explícita do proprietário (Itallo).
   O CLI não tem comando para abrir votação, de propósito; isso é feito no painel por um humano.
3. **Nunca** invente prompts, resultados, notas, estatísticas, vencedores ou dados de teste em produção.
   O prompt original de um experimento só entra quando o proprietário o fornecer, exatamente como veio.
4. **Nunca** altere votos diretamente. Moderação só pela função `moderate_vote` (que exige justificativa
   e grava auditoria). A conta de automação **não** pode moderar votos.
5. **Nunca** conceda papéis administrativos automaticamente. Papéis vivem em `admin_roles` e só um MASTER
   os altera. Campos de perfil editáveis pelo usuário nunca são fonte de autorização.
6. Toda regra de negócio crítica fica no banco (RLS, triggers, funções `security definer`). Não mova
   validações de segurança apenas para o frontend.
7. Não use serviços pagos nem modifique outros repositórios.

## Como o Codex administra o site

Use **sempre** o CLI, que usa a mesma camada de serviço do painel (`src/lib/admin/service.ts`),
o mesmo banco e a mesma auditoria (origem `automation`):

```bash
npm run admin -- help
npm run admin -- validate content/experiments/EXP-0001.json   # offline
npm run admin -- whoami
npm run admin -- import content/experiments/EXP-0001.json     # cria/atualiza como RASCUNHO
npm run admin -- status EXP-0001
npm run admin -- check-links EXP-0001
npm run admin -- prompt:version <slug> <arquivo> --note "motivo"
npm run admin -- export backup.json
```

Credenciais: `.env.local` local com `VEROLAB_AUTOMATION_EMAIL` / `VEROLAB_AUTOMATION_PASSWORD` da conta
dedicada com papel `automation`. Nunca peça essas credenciais no chat; o proprietário as preenche.

Fluxo para um novo experimento: escreva `content/experiments/EXP-XXXX.json` (veja
`content/experiments/README.md`) → `validate` → `import` → `status` → peça revisão ao proprietário no
painel (`/experimentos/<slug>?previa=1`) → ele publica e autoriza a votação.

## Verificações antes de entregar

```bash
npm run lint && npm run typecheck && npm run build
npm run test:db     # testes SQL (Postgres 16 local; regras de voto, RLS, concorrência)
npm run test:e2e    # Playwright (páginas públicas, sem Supabase real)
```

Migrations ficam em `supabase/migrations/` e são **somente aditivas**: crie um arquivo novo, nunca
edite um já aplicado em produção.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
