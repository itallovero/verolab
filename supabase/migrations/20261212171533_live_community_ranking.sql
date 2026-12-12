-- Contabiliza votos em andamento sem alterar o histórico oficial de cada experimento.
create or replace function public.get_ranking(p_category_slug text default null)
returns table (
  model_id uuid, model_slug text, model_name text, model_version text, provider_name text,
  disputed bigint, valid_results bigint, wins bigint, losses bigint, ties bigint,
  win_rate numeric, votes_received bigint, categories text[], rank_position bigint
)
language sql
stable
security definer
set search_path = ''
as $$
  with outcomes as (
    select po.*, c.name as category_name
    from public.participation_outcomes() po
    left join public.categories c on c.id = po.category_id
    where p_category_slug is null or c.slug = p_category_slug
  ), open_votes as (
    select ep.model_id, count(*) as votes
    from public.votes v
    join public.polls p on p.id = v.poll_id
    join public.experiments e on e.id = p.experiment_id
    join public.experiment_participants ep on ep.id = v.participant_id and ep.experiment_id = e.id
    left join public.categories c on c.id = e.category_id
    where v.status = 'valid'
      and e.status = 'published'
      and e.kind = 'competition'
      and e.stage <> 'cancelled'
      and ep.model_id is not null
      and public.poll_state(p.status, p.opens_at, p.closes_at) = 'open'
      and (p_category_slug is null or c.slug = p_category_slug)
    group by ep.model_id
  ), totals as (
    select o.model_id,
           count(*) as disputed,
           count(*) filter (where o.outcome in ('win', 'loss', 'tie')) as valid_results,
           count(*) filter (where o.outcome = 'win') as wins,
           count(*) filter (where o.outcome = 'loss') as losses,
           count(*) filter (where o.outcome = 'tie') as ties,
           coalesce(sum(o.votes) filter (where o.outcome in ('win', 'loss', 'tie')), 0)::bigint
             + coalesce(ov.votes, 0) as votes_received,
           array_agg(distinct o.category_name) filter (where o.category_name is not null) as categories
    from outcomes o
    left join open_votes ov on ov.model_id = o.model_id
    where o.outcome <> 'cancelled'
    group by o.model_id, ov.votes
  )
  select m.id, m.slug, m.name, m.version, pr.name,
         t.disputed, t.valid_results, t.wins, t.losses, t.ties,
         case when t.valid_results > 0 then round(t.wins * 100.0 / t.valid_results, 1) end,
         t.votes_received, coalesce(t.categories, '{}'),
         case when t.votes_received > 0 then rank() over (order by t.votes_received desc) end
  from totals t
  join public.ai_models m on m.id = t.model_id
  join public.ai_providers pr on pr.id = m.provider_id
  order by t.votes_received desc, m.name, m.id
$$;
