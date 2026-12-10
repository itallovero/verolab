# Administração

## Painel (`/admin`)

Acesso apenas para contas com papel em `admin_roles`. Seções:

| Seção | Função |
| --- | --- |
| Dashboard | Números gerais, votações ativas, pendências |
| Experimentos | Criar/editar, participantes, materiais, prompts vinculados, publicar/arquivar, pré-visualizar |
| Prompts | Criar, versionar (versões imutáveis com SHA-256), publicar |
| Materiais | Links e arquivos (bucket privado `materials`, URLs assinadas) |
| Votações | Criar, agendar/abrir (com confirmação de autorização), alterar encerramento com justificativa, encerrar, cancelar; moderação de votos |
| Modelos | Provedores, modelos de IA, categorias |
| Usuários | Lista (e-mail mascarado exceto para MASTER), bloqueio, pedidos de exclusão, papéis (MASTER) |
| Analytics | Visitas, origens, UTM, eventos — sem dados pessoais |
| Auditoria | Log imutável de todas as alterações, com origem (painel/automação/sistema) |
| Configurações | Textos do site, seções da home, padrões de votação (MASTER) |
| Exportar | JSON, CSV e Markdown (sem votos individuais) |

## Primeiro MASTER

Por segurança nada concede papel automaticamente. Depois que o proprietário entrar no site uma vez com
a conta Google escolhida, rode no SQL Editor do projeto Supabase `vero-lab`:

```sql
insert into public.admin_roles (user_id, role, note)
select id, 'master', 'MASTER inicial' from auth.users where email = '<email-da-conta-master>';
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
