insert into public.experiment_review_forms (experiment_id)
select id from public.experiments
where slug = 'porto-sereno' and kind = 'individual_test'
on conflict do nothing;
