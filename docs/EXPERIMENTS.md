# Experimentos

## Ciclo de vida

`draft` (rascunho, invisível ao público) → `published` → `archived`.
Etapas: planejado, em andamento, concluído, cancelado (o estado da votação é mostrado à parte).

## Conteúdo de um experimento

Título, slug, categoria, tipo (`competition` entra no ranking; `individual_test`, `news`, `demo`, `study` e `informative` não), resumo, objetivo,
metodologia, regras, critérios sugeridos para o voto, limitações, ambiente, requisitos (ex.: desktop),
participantes (modelo, ferramenta, nome da entrega, tempo aproximado informado, links de jogar/repositório,
recursos), prompts vinculados, materiais e redes sociais.

## Regras de integridade

- Depois que a votação começa, mudar as condições do experimento exige justificativa e gera uma entrada
  pública no histórico de alterações.
- Entregas dos participantes ficam congeladas após o início da votação; correções entram como novo material.
- Prompts nunca são editados: cada mudança é uma nova versão com hash SHA-256 e nota.
- Tempos de desenvolvimento são exibidos como aproximados e informados pelo organizador.

## Avaliação de testes individuais

O registro em `experiment_review_forms` ativa as avaliações em um teste individual publicado. A avaliação permanece aberta sem prazo e cada conta pode atualizar suas notas de 1 a 5. A página exibe o total e as médias por critério. O ranking soma exclusivamente os votos das competições.

## Importação por arquivo

Formato em `content/experiments/README.md`. A importação é idempotente (por slug), sempre cria como
rascunho, nunca abre votação e lista as pendências (ex.: prompt original ausente).

## EXP-0001 — AI Racing Game Challenge

Arquivo: `content/experiments/EXP-0001.json`. Participantes: Codex 6.2 Sol (Vértice Atlântico),
Gemini Neon (Apex Solaris) e Claude Opus 5.5 (Redline Riviera). Fica em **rascunho** até o proprietário
fornecer o prompt original exato (`EXP-0001.prompt.txt`) e autorizar a publicação e a votação.
