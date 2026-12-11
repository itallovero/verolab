-- Testes de integridade, RLS e votação. Cada bloco falha o script inteiro em caso de regressão.
\set ON_ERROR_STOP 1
\set master '00000000-0000-0000-0000-00000000000a'
\set auto '00000000-0000-0000-0000-00000000000b'
\set u1 '00000000-0000-0000-0000-000000000001'
\set u2 '00000000-0000-0000-0000-000000000002'
\set u3 '00000000-0000-0000-0000-000000000003'

select tests.ok((select count(*) = 5 from public.profiles), 'perfis criados automaticamente para novos usuários');

-- =========================================================================
-- Cadastro via conta de automação (mesmas regras do painel)
-- =========================================================================
set role authenticated;
select tests.login(:'auto');

insert into public.ai_providers (slug, name, website) values ('openai', 'OpenAI', 'https://openai.com'),
  ('google', 'Google', 'https://google.com'), ('anthropic', 'Anthropic', 'https://anthropic.com');
insert into public.ai_models (slug, provider_id, name, version)
select 'model-' || slug, id, 'Modelo ' || name, '1.0' from public.ai_providers;

insert into public.experiments (slug, name, title, code, kind, category_id)
values ('teste-um', 'Teste Um', 'Qual é o melhor?', 'EXP-9999', 'competition', (select id from public.categories where slug = 'games'))
returning id as exp1, code as exp1_code \gset
select tests.ok(:'exp1_code' = 'EXP-0001', 'código EXP-0001 gerado pelo banco (valor enviado ignorado)');

insert into public.experiment_participants (experiment_id, model_id, model_name, company, sort_order, play_url)
select :'exp1', m.id, m.name, p.name, row_number() over (order by p.slug), 'https://example.com/' || p.slug
from public.ai_models m join public.ai_providers p on p.id = m.provider_id;

select id as pa from public.experiment_participants where experiment_id = :'exp1' order by sort_order limit 1 \gset
select id as pb from public.experiment_participants where experiment_id = :'exp1' order by sort_order offset 1 limit 1 \gset
select id as pc from public.experiment_participants where experiment_id = :'exp1' order by sort_order offset 2 limit 1 \gset

-- Prompt com versão imutável e hash
insert into public.prompts (slug, title) values ('prompt-um', 'Prompt Um') returning id as prompt1, code as prompt1_code \gset
select tests.ok(:'prompt1_code' = 'PRM-0001', 'código PRM-0001 gerado');
insert into public.prompt_versions (prompt_id, content, format, version)
values (:'prompt1', E'Linha 1\n  <script>alert(1)</script>\n{"a": 1}\nAcentuação: ção', 'text', 42)
returning id as pv1, version as pv1_version, sha256 as pv1_sha \gset
select tests.ok(:pv1_version = 1, 'número da versão atribuído pelo banco');
select tests.ok(:'pv1_sha' = encode(extensions.digest(convert_to(E'Linha 1\n  <script>alert(1)</script>\n{"a": 1}\nAcentuação: ção', 'UTF8'), 'sha256'), 'hex'), 'SHA-256 do conteúdo exato');
select tests.ok((select current_version_id = :'pv1' from public.prompts where id = :'prompt1'), 'versão atual sincronizada');
select tests.expect_error($$update public.prompt_versions set content = 'x'$$, 'permission denied');
select tests.expect_error(format($$update public.prompts set current_version_id = null where id = %L$$, :'prompt1'), 'prompt_current_version_managed_by_database');
insert into public.prompt_versions (prompt_id, content) values (:'prompt1', 'segunda versão') returning version as pv2_version \gset
select tests.ok(:pv2_version = 2, 'nova versão não sobrescreve a anterior');
insert into public.experiment_prompts (experiment_id, prompt_version_id) values (:'exp1', :'pv1');

-- Votação
-- Configurações legadas também precisam respeitar o embargo até o encerramento.
insert into public.polls (experiment_id, results_visibility) values (:'exp1', 'live') returning id as poll1 \gset
insert into public.poll_options (poll_id, experiment_id, participant_id)
select :'poll1', :'exp1', id from public.experiment_participants where experiment_id = :'exp1';

-- Ainda rascunho: invisível ao público
reset role;
set role anon;
select tests.login(null);
select tests.ok((select count(*) = 0 from public.experiments), 'anon não vê experimentos em rascunho');
select tests.ok((select count(*) = 0 from public.experiment_participants), 'anon não vê participantes de rascunho');
select tests.ok((select count(*) = 0 from public.prompt_versions), 'anon não vê versões de prompt em rascunho');
select tests.ok(public.get_poll_results(:'poll1') is null, 'anon não obtém resultados de votação em rascunho');
select tests.expect_error($$insert into public.experiments (slug, name, title) values ('x', 'x', 'x')$$, 'permission denied');

-- Usuário comum não administra nada
reset role;
set role authenticated;
select tests.login(:'u1');
select tests.expect_error($$insert into public.experiments (slug, name, title) values ('x', 'x', 'x')$$, 'row-level security');
select tests.expect_error(format($$insert into public.admin_roles (user_id, role) values (%L, 'master')$$, :'u1'), 'row-level security');
select tests.expect_error($$update public.profiles set is_blocked = false$$, 'permission denied');
select tests.ok((select count(*) = 0 from public.admin_audit_logs), 'usuário comum não lê auditoria');
select tests.expect_error($$select public.admin_dashboard_stats()$$, 'forbidden');
select tests.expect_error($$select * from public.admin_list_users()$$, 'forbidden');
update public.experiments set title = 'invadido' where slug = 'teste-um';
reset role;
select tests.ok((select title = 'Qual é o melhor?' from public.experiments where slug = 'teste-um'), 'update sem permissão não altera nada (RLS)');
-- metadados editáveis pelo usuário não concedem privilégios
update auth.users set raw_user_meta_data = '{"role":"master","is_admin":true}' where id = :'u1';
set role authenticated;
select tests.login(:'u1');
select tests.ok(not public.is_master() and not public.is_staff(), 'metadados do usuário não concedem papel administrativo');

-- Publicação e abertura (pela automação)
select tests.login(:'auto');
update public.experiments set status = 'published' where id = :'exp1';
update public.prompts set status = 'published' where id = :'prompt1';
select tests.expect_error(format($$update public.polls set status = 'scheduled', opens_at = now() + interval '1 day', closes_at = now() - interval '1 day' where id = %L$$, :'poll1'), 'poll_closes_at_must_be_in_future');
update public.polls set status = 'scheduled', opens_at = now() - interval '1 second', closes_at = now() + interval '7 days'
where id = :'poll1';

-- =========================================================================
-- Votação aberta
-- =========================================================================
reset role;
set role anon;
select tests.login(null);
select tests.ok((select count(*) = 1 from public.experiments), 'anon vê experimento publicado');
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll1', :'pa'), 'permission denied');
select tests.expect_error($$select * from public.votes$$, 'permission denied');
select tests.ok((public.get_poll_results(:'poll1') ->> 'visible')::boolean = false, 'resultados ocultos durante a votação');
select tests.ok(not (public.get_poll_results(:'poll1') ? 'results'), 'API não retorna contagens durante a votação');

reset role;
set role authenticated;
select tests.login(null);
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll1', :'pa'), 'auth_required');

select tests.login(:'u1');
select tests.ok((select count(*) = 0 from public.votes), 'u1 sem votos antes de votar');
select public.cast_vote(:'poll1', :'pa');
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll1', :'pa'), 'already_voted');
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll1', :'pb'), 'already_voted');
select tests.expect_error($$update public.votes set participant_id = participant_id$$, 'permission denied');
select tests.expect_error($$delete from public.votes$$, 'permission denied');
select tests.expect_error(format($$insert into public.votes (poll_id, participant_id, user_id) values (%L, %L, %L)$$, :'poll1', :'pb', :'u1'), 'permission denied');
select tests.ok((public.get_poll_results(:'poll1') ->> 'visible')::boolean = false, 'eleitor também não vê parcial');

select tests.login(:'u2');
select tests.ok((select count(*) = 0 from public.votes), 'u2 não vê o voto de u1');
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll1', gen_random_uuid()), 'invalid_option');
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, gen_random_uuid(), :'pa'), 'poll_not_found');
select public.cast_vote(:'poll1', :'pa');

-- Administrador não fabrica votos nem altera escolhas
select tests.login(:'master');
select tests.expect_error(format($$insert into public.votes (poll_id, participant_id, user_id) values (%L, %L, %L)$$, :'poll1', :'pb', :'master'), 'permission denied');
select tests.expect_error($$update public.votes set participant_id = participant_id$$, 'permission denied');
select tests.ok((select count(*) = 0 from public.votes), 'MASTER não lê votos individuais diretamente');
select tests.expect_error(format($$insert into public.poll_options (poll_id, experiment_id, participant_id) values (%L, %L, %L)$$, :'poll1', :'exp1', :'pa'), 'poll_options_locked');
select tests.expect_error(format($$delete from public.poll_options where poll_id = %L$$, :'poll1'), 'poll_options_locked');
select tests.expect_error(format($$update public.polls set closes_at = closes_at + interval '1 day' where id = %L$$, :'poll1'), 'change_reason_required');
select tests.expect_error(format($$update public.polls set opens_at = now() where id = %L$$, :'poll1'), 'poll_opens_at_locked_after_start');
select tests.expect_error(format($$update public.polls set status = 'draft' where id = %L$$, :'poll1'), 'poll_started_cannot_return_to_draft');
select tests.expect_error(format($$update public.experiment_participants set play_url = 'https://evil.example' where id = %L$$, :'pa'), 'participant_delivery_locked_after_poll_start');
select tests.expect_error(format($$update public.experiments set rules = 'novas regras' where id = %L$$, :'exp1'), 'change_reason_required');
update public.experiments set rules = 'Regras esclarecidas', change_reason = 'Esclarecimento do texto das regras' where id = :'exp1';
select tests.ok((select count(*) = 1 from public.experiment_changelog where experiment_id = :'exp1'), 'alteração relevante gera histórico público');
select tests.ok((select change_reason is null from public.experiments where id = :'exp1'), 'justificativa não persiste na linha');
select tests.expect_error(format($$delete from public.experiment_prompts where experiment_id = %L$$, :'exp1'), 'experiment_prompt_locked_after_poll_start');
select tests.expect_error(format($$update public.experiments set code = 'EXP-0500' where id = %L$$, :'exp1'), 'experiment_code_immutable');
select tests.ok((public.admin_poll_overview(:'poll1') ->> 'valid_votes')::int = 2, 'equipe vê total operacional');
select tests.ok(not (public.admin_poll_overview(:'poll1') ? 'results'), 'equipe não vê distribuição durante a votação');

-- Bloqueio de conta
select tests.expect_error(format($$select public.admin_set_user_blocked(%L, true, '')$$, :'u3'), 'change_reason_required');
select public.admin_set_user_blocked(:'u3', true, 'Conta criada para spam');
select tests.login(:'u3');
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll1', :'pb'), 'account_blocked');

-- Moderação de voto: exige justificativa e fica auditada
select tests.login(:'master');
select vote_id as v2 from public.admin_list_poll_votes(:'poll1') where user_id = :'u2' \gset
select tests.ok((select bool_and(participant_id is null) from public.admin_list_poll_votes(:'poll1')), 'moderador não vê escolhas durante a votação');
select tests.expect_error(format($$select public.moderate_vote(%L, 'invalidate', 'x')$$, :'v2'), 'change_reason_required');
select public.moderate_vote(:'v2', 'invalidate', 'Conta automatizada detectada');
select tests.ok((select count(*) = 1 from public.admin_audit_logs where action = 'vote.invalidate' and reason is not null), 'invalidação auditada com justificativa');
select tests.login(:'auto');
select tests.expect_error(format($$select public.moderate_vote(%L, 'restore', 'tentativa indevida')$$, :'v2'), 'forbidden');
select tests.expect_error($$select * from public.admin_list_poll_votes(gen_random_uuid())$$, 'forbidden');

-- Logs não podem ser alterados
select tests.login(:'master');
select tests.expect_error($$update public.admin_audit_logs set reason = 'x'$$, 'permission denied');
select tests.expect_error($$delete from public.admin_audit_logs$$, 'permission denied');
select tests.ok((select count(*) > 0 from public.admin_audit_logs where source = 'automation'), 'operações da automação registradas com origem automation');
select tests.ok((select count(*) > 0 from public.admin_audit_logs where source = 'panel'), 'operações do painel registradas com origem panel');

-- Último MASTER não pode ser removido
select tests.expect_error(format($$delete from public.admin_roles where user_id = %L$$, :'master'), 'cannot_remove_last_master');

-- =========================================================================
-- Votação ainda não aberta, cancelada, empate e sem votos
-- =========================================================================
select tests.login(:'auto');
insert into public.experiments (slug, name, title, status) values ('teste-dois', 'Dois', 'Dois?', 'published') returning id as exp2 \gset
insert into public.experiment_participants (experiment_id, model_id, model_name)
select :'exp2', id, name from public.ai_models;
insert into public.polls (experiment_id) values (:'exp2') returning id as poll2 \gset
insert into public.poll_options (poll_id, experiment_id, participant_id)
select :'poll2', :'exp2', id from public.experiment_participants where experiment_id = :'exp2';
select tests.expect_error(format($$insert into public.poll_options (poll_id, experiment_id, participant_id) values (%L, %L, %L)$$, :'poll2', :'exp2', :'pa'), 'violates foreign key');
update public.polls set status = 'scheduled', opens_at = now() + interval '1 day', closes_at = now() + interval '8 days' where id = :'poll2';

select tests.login(:'u1');
select id as p2a from public.experiment_participants where experiment_id = :'exp2' limit 1 \gset
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll2', :'p2a'), 'poll_not_open_yet');
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll1', :'p2a'), 'invalid_option');
select tests.login(:'u2');
reset role;
-- u2 teve voto invalidado em poll1; testa participante de outro experimento com usuário novo
insert into auth.users (id, email) values ('00000000-0000-0000-0000-000000000004', 'u4@example.test');
set role authenticated;
select tests.login('00000000-0000-0000-0000-000000000004');
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll1', :'p2a'), 'invalid_option');

-- Cancelamento
select tests.login(:'auto');
select tests.expect_error(format($$update public.polls set status = 'cancelled' where id = %L$$, :'poll2'), 'change_reason_required');
update public.polls set status = 'cancelled', change_reason = 'Experimento refeito por falha técnica' where id = :'poll2';
select tests.expect_error(format($$update public.polls set status = 'scheduled' where id = %L$$, :'poll2'), 'poll_cancelled_is_final');
select tests.login(:'u1');
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll2', :'p2a'), 'poll_cancelled');

-- Encerramento: simula passagem do tempo (somente no banco de teste)
reset role;
set session_replication_role = replica;
update public.polls set opens_at = now() - interval '8 days', closes_at = now() - interval '1 second' where id = :'poll1';
set session_replication_role = origin;

set role authenticated;
select tests.login('00000000-0000-0000-0000-000000000004');
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll1', :'pa'), 'poll_closed');
select tests.login(:'auto');
select tests.expect_error(format($$update public.polls set closes_at = now() + interval '1 day', change_reason = 'reabrir votação' where id = %L$$, :'poll1'), 'poll_closed_is_final');

reset role;
set role anon;
select tests.login(null);
select tests.ok((public.get_poll_results(:'poll1') ->> 'visible')::boolean, 'resultados visíveis após encerramento');
select tests.ok((public.get_poll_results(:'poll1') ->> 'total_valid')::int = 1, 'voto invalidado não conta');
select tests.ok((public.get_poll_results(:'poll1') ->> 'invalidated')::int = 1, 'quantidade de invalidados informada');
select tests.ok((public.get_poll_results(:'poll1') ->> 'has_winner')::boolean, 'vencedor identificado');
select tests.ok((select count(*) = 1 from jsonb_array_elements(public.get_poll_results(:'poll1') -> 'results') r where (r ->> 'is_winner')::boolean), 'um único vencedor');

select tests.ok((select wins = 1 and valid_results = 1 from public.get_ranking() r join public.experiment_participants p on p.model_id = r.model_id where p.id = :'pa'), 'ranking: vitória atribuída');
select tests.ok((select losses = 1 and wins = 0 from public.get_ranking() r join public.experiment_participants p on p.model_id = r.model_id where p.id = :'pb'), 'ranking: derrota atribuída');
select tests.ok((select disputed = 1 from public.get_ranking() r join public.experiment_participants p on p.model_id = r.model_id where p.id = :'pa'), 'ranking: experimento cancelado não conta como disputado');
select tests.ok((select count(*) = 3 from public.get_ranking('games')) and (select count(*) = 0 from public.get_ranking('design')), 'ranking por categoria filtra');

-- Empate e ausência de votos
reset role;
set role authenticated;
select tests.login(:'auto');
insert into public.experiments (slug, name, title, status) values ('teste-tres', 'Três', 'Três?', 'published') returning id as exp3 \gset
insert into public.experiment_participants (experiment_id, model_id, model_name)
select :'exp3', id, name from public.ai_models;
insert into public.polls (experiment_id) values (:'exp3') returning id as poll3 \gset
insert into public.poll_options (poll_id, experiment_id, participant_id)
select :'poll3', :'exp3', id from public.experiment_participants where experiment_id = :'exp3';
update public.polls set status = 'scheduled', opens_at = now() - interval '1 second', closes_at = now() + interval '1 day' where id = :'poll3';
insert into public.experiments (slug, name, title, status) values ('teste-quatro', 'Quatro', 'Quatro?', 'published') returning id as exp4 \gset
insert into public.experiment_participants (experiment_id, model_id, model_name)
select :'exp4', id, name from public.ai_models;
insert into public.polls (experiment_id) values (:'exp4') returning id as poll4 \gset
insert into public.poll_options (poll_id, experiment_id, participant_id)
select :'poll4', :'exp4', id from public.experiment_participants where experiment_id = :'exp4';
update public.polls set status = 'scheduled', opens_at = now() - interval '1 second', closes_at = now() + interval '1 day' where id = :'poll4';

select id as p3a from public.experiment_participants where experiment_id = :'exp3' order by model_name limit 1 \gset
select id as p3b from public.experiment_participants where experiment_id = :'exp3' order by model_name offset 1 limit 1 \gset
select tests.login(:'u1');
select public.cast_vote(:'poll3', :'p3a');
select tests.login('00000000-0000-0000-0000-000000000004');
select public.cast_vote(:'poll3', :'p3b');
reset role;
set session_replication_role = replica;
update public.polls set closes_at = now() - interval '1 second' where id in (:'poll3', :'poll4');
set session_replication_role = origin;
set role anon;
select tests.login(null);
select tests.ok(not (public.get_poll_results(:'poll3') ->> 'has_winner')::boolean, 'empate não inventa vencedor');
select tests.ok((select count(*) = 2 from jsonb_array_elements(public.get_poll_results(:'poll3') -> 'results') r where (r ->> 'is_tie')::boolean), 'empate identificado');
select tests.ok(not (public.get_poll_results(:'poll4') ->> 'has_winner')::boolean, 'sem votos não há vencedor');
select tests.ok((public.get_poll_results(:'poll4') ->> 'total_valid')::int = 0, 'total zero exibido');
select tests.ok((select bool_and(ties = 1 or ties = 0) and sum(ties) = 2 from public.get_ranking()), 'ranking registra empates');
select tests.ok((select bool_and(valid_results <= 2) from public.get_ranking()), 'experimento sem votos não é resultado válido');
select tests.ok((select count(*) = 4 from public.get_model_history((select model_id from public.experiment_participants where id = :'pa'))), 'histórico do modelo (exp1, exp3, exp4; cancelado aparece como cancelado)');

-- =========================================================================
-- Materiais
-- =========================================================================
reset role;
set role authenticated;
select tests.login(:'auto');
insert into public.experiment_materials (experiment_id, participant_id, title, type, url)
values (:'exp1', :'pa', 'Rascunho', 'link', 'https://example.com/a') returning id as mat_draft \gset
insert into public.experiment_materials (experiment_id, title, type, url, status)
values (:'exp1', 'Publicado', 'repository', 'https://github.com/x/y', 'published') returning id as mat_pub \gset
select tests.expect_error(format($$insert into public.experiment_materials (experiment_id, participant_id, title, type, url) values (%L, %L, 'x', 'link', 'https://x.example')$$, :'exp2', :'pa'), 'violates foreign key');
select tests.expect_error(format($$insert into public.experiment_materials (experiment_id, title, type, url) values (%L, 'x', 'link', 'javascript:alert(1)')$$, :'exp1'), 'check constraint');
select tests.expect_error(format($$update public.experiment_materials set url = 'https://other.example' where id = %L$$, :'mat_pub'), 'change_reason_required');
update public.experiment_materials set url = 'https://github.com/x/y2', version = '2', change_reason = 'Nova versão identificada' where id = :'mat_pub';
reset role;
set role anon;
select tests.login(null);
select tests.ok((select count(*) = 1 from public.experiment_materials), 'anon vê apenas o material publicado');
select tests.expect_error($$insert into storage.objects (bucket_id, name) values ('materials', 'x')$$, 'row-level security');
select tests.ok((select count(*) = 0 from storage.objects), 'anon não lista arquivos privados');

-- Analytics: anon registra eventos, mas não lê
select public.track_event('page_view', '/', null, null, 'sessao-teste-123', 'instagram.com', 'instagram', 'bio');
select tests.expect_error($$select * from public.analytics_events$$, 'permission denied');
select tests.expect_error($$select public.track_event('page_view', '/', null, null, 'x y z <script>')$$, 'check constraint');
reset role;
select tests.ok((select count(*) = 1 from public.analytics_events), 'evento registrado sem IP');

-- Exclusão de dados preserva agregados
set role authenticated;
select tests.login(:'u1');
select public.request_data_deletion('Quero excluir meus dados');
select tests.ok(public.request_data_deletion('de novo') is null, 'apenas uma solicitação pendente por usuário');
select tests.login(:'master');
select public.admin_process_deletion((select id from public.data_deletion_requests where user_id = :'u1'), 'ok');
reset role;
select tests.ok((select count(*) = 0 from public.votes where user_id = :'u1'), 'votos desvinculados do usuário');
select tests.ok((select (public.get_poll_results(:'poll1') ->> 'total_valid')::int = 1), 'resultado agregado preservado');
\echo 'TODOS OS TESTES PASSARAM'
