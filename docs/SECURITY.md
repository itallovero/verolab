# Segurança

## Segredos

- Frontend e servidor usam apenas `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. `src/lib/env.ts` recusa
  iniciar se receber uma chave `sb_secret_`.
- A chave secreta **não é usada** pela aplicação nem pelo CLI. Fica só no painel do Supabase.
- `.env*` está no `.gitignore`; apenas `.env.example` (sem valores) é versionado.
- Credenciais nunca são pedidas ou trocadas por chat.

## Autenticação

- Google OAuth (principal) e e-mail com link/código de 6 dígitos (alternativa para navegadores
  internos como o do Instagram, detectados em `isInAppBrowser`).
- Redirecionamentos pós-login passam por `safeNext` (só caminhos internos).

## Autorização

- Papel administrativo vem exclusivamente de `admin_roles`, lido no banco por `current_admin_role()`.
- Nenhum usuário vira admin automaticamente, nem o primeiro cadastrado. O MASTER inicial é concedido
  manualmente por SQL no painel do Supabase (ver `ADMINISTRATION.md`).
- RLS em todas as tabelas; anônimos leem apenas conteúdo publicado.
- Votos: cada usuário só lê o próprio voto; moderadores não veem as escolhas enquanto a votação está aberta.

| Papel | Conteúdo | Votações | Moderar votos | Analytics | Usuários/papéis | Configurações |
| --- | --- | --- | --- | --- | --- | --- |
| master | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| admin | ✓ | ✓ | ✓ | ✓ | ver | — |
| editor | ✓ | ✓ | — | — | — | — |
| moderator | ver | ver | ✓ | — | — | — |
| analyst | ver | ver | — | ✓ | — | — |
| automation | ✓ | ✓ (sem abrir por CLI) | — | ✓ | — | — |

## Integridade da votação

- Um voto por conta por experimento: índice único no banco (testado com concorrência).
- Abertura e encerramento usam o relógio do servidor.
- Resultados não saem do banco antes do encerramento (`get_poll_results`).
- Votos são imutáveis; anulação só por `moderate_vote`, com justificativa e auditoria.
- Agendar/abrir uma votação no painel exige marcar a confirmação de autorização do proprietário.

## Cabeçalhos HTTP

`next.config.ts`: `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`,
`Permissions-Policy`, HSTS; `X-Powered-By` desligado. Exportações CSV neutralizam fórmulas (`=`, `+`, `-`, `@`).

## Privacidade

Analytics sem IP, sem fingerprint, com id de sessão aleatório, respeitando Do Not Track. E-mails
mascarados no painel para quem não é MASTER. Usuários podem pedir exclusão de dados em `/conta`.
