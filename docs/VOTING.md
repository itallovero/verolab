# Votação

## Regras

- Um voto por conta autenticada por experimento. Garantido por índice único `(poll_id, user_id)` no banco.
- O voto é definitivo (não há troca). A tela pede confirmação antes de enviar.
- Contas bloqueadas não votam. Não há voto anônimo.
- Os participantes aparecem em ordem aleatória, estável por visitante (cookie `vl_seed`), para reduzir viés de posição.

## Estados

| Estado | Quando |
| --- | --- |
| `draft` | Votação criada, não agendada |
| `scheduled` | Agendada, `opens_at` no futuro |
| `open` | Entre `opens_at` e `closes_at` (relógio do servidor) |
| `closed` | Depois de `closes_at` |
| `cancelled` | Cancelada com justificativa (final) |

Não há cron: o estado é calculado em cada consulta por `poll_state()` com `now()` do banco.

## Resultados

- Padrão `after_close`: `get_poll_results` só devolve contagens depois do encerramento. Durante a
  votação o público vê apenas o estado e o prazo; nem moderadores veem as escolhas.
- Opção `live` existe, mas não é o padrão.
- Os resultados mostram votos e percentuais numa escala fixa de 0–100%; o site não declara vencedor
  editorial nem dá notas.

## Mudanças durante a votação

- Opções ficam travadas após a abertura.
- Alterar o encerramento ou cancelar exige justificativa (registrada na auditoria e no histórico público).
- Encerrada ou cancelada é final.

## Moderação

`moderate_vote(vote_id, 'invalidate'|'restore', motivo)` — disponível para master, admin e moderator.
O voto não é apagado; o evento fica em `vote_moderation_events` e na auditoria. Votos anulados não contam.

## Abertura da primeira votação

Só com autorização explícita do proprietário. O painel exige marcar a confirmação ao agendar ou abrir.
