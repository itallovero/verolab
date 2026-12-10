# Arquitetura

## Visão geral

```
Navegador ──► Vercel (Next.js 16, SSR + Server Actions) ──► Supabase
                 │  src/proxy.ts: sessão, cookie de ordem aleatória      ├─ Postgres (RLS + funções)
                 │  páginas públicas (cliente anônimo, sem cookies)      ├─ Auth (Google, e-mail OTP)
                 │  painel /admin (cliente com a sessão do usuário)      └─ Storage (public-assets, materials)
CLI do Codex ──► mesma camada de serviço (src/lib/admin/service.ts) ──► Supabase (conta "automation")
```

Princípio central: **o banco é a fonte da verdade e da segurança.** O frontend nunca recebe a chave
secreta; todas as operações usam a chave publicável e a sessão do usuário, e o Postgres decide o que é
permitido por RLS, triggers e funções `security definer` com `search_path` vazio.

## Camadas

- **`src/proxy.ts`** — atualiza a sessão Supabase (`getClaims`), cria o cookie `vl_seed` (ordem aleatória
  e estável dos participantes por visitante) e redireciona `/admin` para `/entrar` sem sessão.
- **Páginas públicas** — usam `getPublicClient()` (sem cookies) para ler só o que está publicado.
  Institucionais revalidam a cada 60 s; páginas com votação são dinâmicas.
- **Autorização** — `src/lib/auth.ts` chama `getUser()` (valida o token no servidor) e lê o papel em
  `admin_roles` via `current_admin_role()`. Papel nunca vem de campo editável.
- **Serviço administrativo** — `src/lib/admin/service.ts` é a única implementação das operações de
  administração. O painel (Server Actions em `src/app/admin/actions.ts`) e o CLI (`scripts/admin/cli.ts`)
  chamam as mesmas funções, então as regras, validações (zod) e auditoria são idênticas.
- **Votação** — Server Action `castVoteAction` → RPC `cast_vote`, que valida tudo no banco. Resultados só
  por `get_poll_results`, que devolve totais apenas quando a votação está encerrada (ou é "ao vivo").
- **Analytics** — `track_event` (RPC com limite de taxa), id de sessão aleatório em `sessionStorage`,
  respeita Do Not Track, sem IP nem fingerprint.

## Decisões

| Decisão | Motivo |
| --- | --- |
| Regras no Postgres | Painel, CLI e qualquer cliente futuro herdam as mesmas garantias |
| Conta de automação em vez de chave secreta no CLI | O Codex fica sujeito a RLS e auditoria como qualquer admin |
| Votos append-only + `unique(poll_id, user_id)` | Um voto por conta mesmo sob concorrência; histórico imutável |
| Estado da votação calculado por `now()` do servidor | Abertura/encerramento não dependem de relógio do cliente nem de cron |
| `cacheComponents: false` | Simplicidade e compatibilidade com segmentos dinâmicos |
| Prompt enviado em base64 pelo painel | Preserva o conteúdo byte a byte (quebras de linha, espaços) |
