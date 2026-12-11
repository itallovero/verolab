# Banco de dados

Migrations em `supabase/migrations/` (aplicar em ordem):

| Arquivo | Conteúdo |
| --- | --- |
| `…01_schema.sql` | Tabelas, constraints, sequências de código |
| `…02_functions_triggers.sql` | Helpers de papel, `poll_state`, triggers de regra e de auditoria |
| `…03_rls_grants.sql` | RLS em todas as tabelas, grants explícitos, políticas |
| `…04_rpc.sql` | Funções chamáveis (voto, resultados, ranking, admin, analytics) |
| `…05_storage.sql` | Buckets e políticas de Storage |
| `…06_reference_data.sql` | Categorias iniciais e configurações padrão |

## Tabelas principais

- `profiles` — criado automaticamente no cadastro (`auth.users`). Campos de moderação (`is_blocked`) só
  mudam por função administrativa.
- `admin_roles` — papéis: `master`, `admin`, `editor`, `moderator`, `analyst`, `automation`. Não existe
  concessão automática; o último MASTER não pode ser removido.
- `ai_providers`, `ai_models`, `categories`.
- `experiments` — código `EXP-XXXX` gerado pelo banco (sequência, nunca reutilizado), status
  `draft/published/archived`, etapa, metodologia, limitações etc. Alterar condições depois que a votação
  começou exige `change_reason` e gera entrada pública em `experiment_changelog`.
- `experiment_participants` — entrega de cada IA; campos de entrega ficam congelados após o início da votação.
- `prompts` (`PRM-XXXX`) e `prompt_versions` — versões imutáveis com SHA-256; `current_version_id` é
  mantido pelo banco.
- `experiment_prompts`, `experiment_materials` (links https ou arquivos no bucket `materials`).
- `polls` — `status` `draft/scheduled/cancelled`; o estado efetivo (`draft`, `scheduled`, `open`,
  `closed`, `cancelled`) é calculado por `poll_state()` com o relógio do servidor.
- `poll_options`, `votes` (append-only, índice único `(poll_id, user_id)`), `vote_moderation_events`.
- `admin_audit_logs` (imutável), `analytics_events`, `platform_settings`, `data_deletion_requests`.

## Integridade

- FKs compostas impedem voto em opção de outra votação e material/participante de outro experimento.
- Triggers `before` validam transições de votação (não volta a rascunho, encerrada/cancelada é final,
  opções travadas após abertura, abertura só com ≥ 2 opções).
- Trigger genérico `tg_audit` registra diffs (`jsonb_diff`) com origem `panel`, `automation` ou `system`.
- Supabase (2026) não expõe tabelas novas à Data API automaticamente: todos os acessos têm `GRANT`
  explícito, e as funções têm `EXECUTE` revogado de `public` e concedido caso a caso.

## Testes

`npm run test:db` cria um Postgres 16 temporário, aplica um stub mínimo do Supabase
(`supabase/tests/00_supabase_stub.sql`), as migrations e os testes (`10_content_and_voting.sql`, mais
`concurrency.sh` com 30 votos simultâneos da mesma conta → exatamente 1 registrado).
