# Administração

## Painel (`/admin`)

Acesso reservado à conta com o e-mail confirmado definido para o proprietário e papel `master` em `admin_roles`. Seções:

| Seção | Função |
| --- | --- |
| Dashboard | Números gerais, votações ativas, pendências |
| Experimentos | Criar/editar, participantes, materiais, prompts vinculados, publicar/arquivar, pré-visualizar |
| Prompts | Criar, versionar (versões imutáveis com SHA-256), publicar |
| Materiais | Links e arquivos (bucket privado `materials`, URLs assinadas) |
| Votações | Criar, agendar a abertura ou abrir agora, remover prazo legado, encerrar manualmente e moderar votos |
| Modelos | Provedores, modelos de IA, categorias |
| Usuários | Lista (e-mail mascarado exceto para MASTER), bloqueio, pedidos de exclusão, papéis (MASTER) |
| Analytics | Visitas, origens, UTM, eventos — sem dados pessoais |
| Auditoria | Log imutável de todas as alterações, com origem (painel/automação/sistema) |
| Configurações | Textos do site, seções da home, padrões de votação (MASTER) |
| Exportar | JSON, CSV e Markdown (sem votos individuais) |

Novas votações não têm data de encerramento. O ranking popular já soma os votos válidos de uma votação aberta. Para publicar o resultado final do experimento e registrar vitórias, derrotas e empates, use **Encerrar agora** na seção **Votação popular** e informe uma justificativa pública.

## Primeiro MASTER

Por segurança nada concede papel automaticamente a "qualquer primeiro usuário". A migration
`20261210000007_bootstrap_master.sql` concede MASTER **somente** à conta com o e-mail definido pelo
proprietário, **somente** depois que o e-mail é confirmado (login Google ou código/link por e-mail) e
**somente** se ainda não existir nenhum MASTER. Depois disso o gatilho não faz mais nada.

Login do painel: `/entrar` → e-mail do MASTER → código ou link recebido por e-mail (ou "Entrar com
Google", depois que o Google OAuth estiver configurado). O site não usa senha.

Para trocar ou adicionar um MASTER manualmente (SQL Editor do Supabase):

```sql
insert into public.admin_roles (user_id, role, note)
select id, 'master', 'MASTER adicional' from auth.users where email = '<email>';
```

## Conta de automação (Codex)

1. No Supabase → Authentication → Users → *Add user*: crie um usuário com e-mail dedicado
   (ex.: `automacao+verolab@…`) e senha forte, marcando *Auto confirm*.
2. Como MASTER, conceda o papel: `insert into public.admin_roles (user_id, role) select id, 'automation' from auth.users where email = '…';`
3. Na máquina onde o Codex roda, preencha `VEROLAB_AUTOMATION_EMAIL` e `VEROLAB_AUTOMATION_PASSWORD`
   em `.env.local` (nunca na Vercel, nunca no git).
4. Teste: `npm run admin -- whoami` → deve mostrar `papel: automation`.

A conta de automação pode criar e editar conteúdo e ler analytics, mas **não** modera votos, não vê
dados pessoais e não altera papéis. Tudo o que ela faz aparece na auditoria com origem `automation`.
Para revogar: `delete from public.admin_roles where user_id = …;`.

## CLI

Ver `AGENTS.md` e `npm run admin -- help`. Não existe comando para abrir votações.
