# Changelog

Formato baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.1.0/).

## [0.1.0] — 2026-12-10

### Adicionado
- Base Next.js 16 + Tailwind 4 com o design system Deep Blue.
- Schema Supabase completo: experimentos, participantes, prompts versionados, materiais, votações,
  votos append-only, moderação, auditoria, analytics, configurações; RLS e grants explícitos.
- Votação com um voto por conta (garantido no banco), resultados ocultos até o encerramento, ordem aleatória.
- Ranking automático e perfis de modelos.
- Painel `/admin` com papéis (master, admin, editor, moderator, analyst, automation).
- CLI de administração assistida para o Codex (`npm run admin`).
- EXP-0001 "AI Racing Game Challenge" pronto para importação como rascunho.
- Testes SQL (incluindo concorrência) e testes Playwright.
- Documentação em `docs/`.

## [0.1.1] — 2026-12-10

### Adicionado
- MASTER inicial vinculado ao e-mail do proprietário, concedido só após confirmação do e-mail e só se não houver MASTER.
- Banco de produção (Supabase "VERO LABS") criado com as 7 migrations; EXP-0001 importado como rascunho, votação em rascunho.
