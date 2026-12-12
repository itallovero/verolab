begin;

set local role authenticated;
select tests.login('00000000-0000-0000-0000-00000000000a');

insert into public.ai_providers (slug, name) values ('manual-poll-test', 'Encerramento manual')
returning id as provider \gset
insert into public.ai_models (slug, name, provider_id) values ('manual-poll-winner', 'Modelo A', :'provider')
returning id as winner \gset
insert into public.ai_models (slug, name, provider_id) values ('manual-poll-other', 'Modelo B', :'provider')
returning id as other \gset
insert into public.experiments (slug, name, title, kind) values ('manual-poll-test', 'Teste', 'Encerramento pelo painel', 'competition')
returning id as exp \gset
insert into public.experiment_participants (experiment_id, model_id, model_name)
values (:'exp', :'winner', 'Modelo A') returning id as option_a \gset
insert into public.experiment_participants (experiment_id, model_id, model_name)
values (:'exp', :'other', 'Modelo B') returning id as option_b \gset
insert into public.polls (experiment_id) values (:'exp') returning id as poll \gset
insert into public.poll_options (poll_id, experiment_id, participant_id)
values (:'poll', :'exp', :'option_a'), (:'poll', :'exp', :'option_b');

update public.polls set status = 'scheduled', opens_at = now() + interval '1 day' where id = :'poll';
update public.experiments set status = 'published' where id = :'exp';
select tests.ok(public.get_poll_results(:'poll')->>'state' = 'scheduled', 'votação pode ser agendada sem data final');
update public.polls set opens_at = now() - interval '30 days' where id = :'poll';

select tests.login('00000000-0000-0000-0000-000000000001');
select public.cast_vote(:'poll', :'option_a');
select tests.ok(public.get_poll_results(:'poll')->>'state' = 'open', 'votação segue aberta após 30 dias sem prazo');
select tests.ok(public.get_poll_results(:'poll')->>'visible' = 'false', 'parciais seguem ocultas');
select tests.ok(not exists (select 1 from public.get_ranking() where model_id = :'winner' and valid_results > 0),
  'ranking não recebe resultado antes do encerramento manual');

select tests.login('00000000-0000-0000-0000-00000000000a');
select tests.expect_error(format($$update public.polls set closes_at = now() where id = %L$$, :'poll'), 'change_reason_required');
update public.polls set closes_at = now(), change_reason = 'Encerramento autorizado pelo proprietário' where id = :'poll';
select tests.ok(public.get_poll_results(:'poll')->>'state' = 'closed', 'encerramento manual fecha a votação');
select tests.ok(public.get_poll_results(:'poll')->>'visible' = 'true', 'encerramento manual divulga o resultado');
select tests.ok((select wins = 1 and votes_received = 1 from public.get_ranking() where model_id = :'winner'),
  'resultado entra no ranking após o encerramento manual');
select tests.expect_error(format($$update public.polls set closes_at = null, change_reason = 'Tentar reabrir' where id = %L$$, :'poll'), 'poll_closed_is_final');

select tests.login('00000000-0000-0000-0000-000000000002');
select tests.expect_error(format($$select public.cast_vote(%L, %L)$$, :'poll', :'option_b'), 'poll_closed');

rollback;
