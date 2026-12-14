begin;

insert into public.experiments (slug, name, title, kind) values
  ('review-individual', 'Review', 'Review', 'individual_test')
returning id as experiment \gset
insert into public.experiment_review_forms (experiment_id) values (:'experiment');
insert into public.ai_providers (slug, name) values ('review-provider', 'Review') returning id as provider \gset
insert into public.ai_models (slug, name, provider_id) values ('review-model', 'Review', :'provider') returning id as model \gset
insert into public.experiment_participants (experiment_id, model_id, model_name) values (:'experiment', :'model', 'Review');

set local role anon;
select tests.ok(not exists (select from public.get_experiment_review_summary(:'experiment')), 'avaliação de rascunho não aparece');
select tests.expect_error('select * from public.experiment_community_reviews', 'permission denied');
select tests.expect_error($$select public.submit_experiment_review('review-individual', 5, 5, 5, 5, 5, 5, 5)$$, 'permission denied');

reset role;
update public.experiments set status = 'published' where id = :'experiment';

set local role authenticated;
select tests.login('00000000-0000-0000-0000-000000000001');
select tests.ok((select review_count = 0 from public.get_experiment_review_summary(:'experiment')), 'formulário público começa sem notas');
select tests.expect_error($$select public.submit_experiment_review('review-individual', 6, 5, 5, 5, 5, 5, 5)$$, 'invalid_scores');
select tests.expect_error($$select public.submit_experiment_review('review-individual', null, 5, 5, 5, 5, 5, 5)$$, 'invalid_scores');
select tests.expect_error($$select public.submit_experiment_review('ausente', 5, 5, 5, 5, 5, 5, 5)$$, 'review_unavailable');
select public.submit_experiment_review('review-individual', 5, 5, 5, 5, 5, 5, 5);
select public.submit_experiment_review('review-individual', 3, 5, 5, 5, 5, 5, 5);
select tests.expect_error('update public.experiment_community_reviews set overall = 1', 'permission denied');
select tests.ok((select count(*) = 1 and min(graphics) = 3 from public.experiment_community_reviews), 'edição substitui as notas da própria conta');

select tests.login('00000000-0000-0000-0000-000000000002');
select tests.ok(not exists (select from public.experiment_community_reviews), 'uma conta não lê as notas individuais de outra');
select public.submit_experiment_review('review-individual', 4, 2, 3, 4, 5, 1, 2);
select tests.ok((select count(*) = 1 and min(overall) = 2 from public.experiment_community_reviews), 'a segunda conta lê as próprias notas');

set local role anon;
select tests.ok((select review_count = 2 and averages = array[3.5,3.5,4,4.5,5,3,3.5]::numeric[]
                 from public.get_experiment_review_summary(:'experiment')), 'as sete médias públicas usam apenas as avaliações atuais');
select tests.ok(not exists (select from public.get_ranking() where model_id = :'model'), 'avaliações não contam no ranking geral');

reset role;
update public.experiments set status = 'archived' where id = :'experiment';
set local role authenticated;
select tests.login('00000000-0000-0000-0000-000000000002');
select tests.expect_error($$select public.submit_experiment_review('review-individual', 5, 5, 5, 5, 5, 5, 5)$$, 'review_unavailable');
select tests.ok(not exists (select from public.get_experiment_review_summary(:'experiment')), 'experimento arquivado deixa de receber avaliação pública');

rollback;
