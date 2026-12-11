# Backup e exportação

## Exportação pelo painel

`/admin/exportar` (qualquer papel administrativo; o conteúdo segue as permissões do papel): JSON completo de conteúdo, CSV por tabela (com proteção contra
injeção de fórmulas) e Markdown dos experimentos. Votos saem apenas como totais agregados de votações
encerradas — nunca votos individuais nem e-mails.

## Exportação pelo CLI

```bash
npm run admin -- export backups/verolab-$(date +%F).json
```

Guarde o arquivo fora do repositório (a pasta `backups/` não deve ser commitada).

## Backup do banco

O plano gratuito do Supabase não inclui backups diários acessíveis. Recomendação semanal:

```bash
# usa a connection string do painel (Project Settings → Database); senha só no seu terminal
pg_dump "$SUPABASE_DB_URL" --no-owner --no-privileges -Fc -f verolab-$(date +%F).dump
```

Arquivos enviados (bucket `materials`) podem ser baixados pelo painel do Storage.

## Restauração

1. Novo projeto Supabase → aplicar migrations.
2. `pg_restore --data-only --no-owner -d "$SUPABASE_DB_URL" verolab-AAAA-MM-DD.dump`
   (ou reimportar experimentos com `npm run admin -- import`).
3. Conferir `admin_roles` e reconfigurar Auth/Google.
