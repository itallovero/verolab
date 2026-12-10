-- VERO LAB — operações (RPC) de votação, resultados, ranking, analytics e administração
-- Todas as validações críticas acontecem aqui e nos triggers, nunca apenas no frontend.

-- ---------------------------------------------------------------------------
-- Votação
-- ---------------------------------------------------------------------------
create or replace function public.cast_vote(p_poll_id uuid, p_participant_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_poll public.polls;
  v_exp public.experiments;
  v_vote public.votes;
begin
  if v_uid is null then
    raise exception 'auth_required' using errcode = '28000';
  end if;
  if exists (select 1 from public.profiles where id = v_uid and is_blocked) then
    raise exception 'account_blocked' using errcode = '42501';
  end if;
  if not exists (select 1 from public.profiles where id = v_uid) then
    raise exception 'profile_missing' using errcode = '42501';
  end if;

  -- FOR SHARE: impede alteração concorrente da votação durante o registro
  select * into v_poll from public.polls where id = p_poll_id for share;
  if not found then
    raise exception 'poll_not_found' using errcode = 'P0002';
  end if;
  select * into v_exp from public.experiments where id = v_poll.experiment_id;
  if v_exp.status <> 'published' then
    raise exception 'poll_not_found' using errcode = 'P0002';
  end if;
  if v_exp.stage = 'cancelled' or v_poll.status = 'cancelled' then
    raise exception 'poll_cancelled' using errcode = '22023';
  end if;
  if v_poll.status <> 'scheduled' or now() < v_poll.opens_at then
    raise exception 'poll_not_open_yet' using errcode = '22023';
  end if;
  if now() >= v_poll.closes_at then
    raise exception 'poll_closed' using errcode = '22023';
  end if;
  if not exists (select 1 from public.poll_options where poll_id = p_poll_id and participant_id = p_participant_id) then
    raise exception 'invalid_option' using errcode = '22023';
  end if;

  begin
    insert into public.votes (poll_id, participant_id, user_id)
    values (p_poll_id, p_participant_id, v_uid)
    returning * into v_vote;
  exception when unique_violation then
    raise exception 'already_voted' using errcode = '23505';
  end;

  return jsonb_build_object('vote_id', v_vote.id, 'participant_id', v_vote.participant_id, 'created_at', v_vote.created_at);
end;
$$;

-- Resultado bruto (uso interno). Não exposto diretamente.
create or replace function public.poll_tally(p_poll_id uuid)
returns table (participant_id uuid, votes bigint, total bigint, top bigint, n_top bigint)
language sql
stable
security definer
set search_path = ''
as $$
  with c as (
    select o.participant_id, count(v.id) filter (where v.status = 'valid') as votes
    from public.poll_options o
    left join public.votes v on v.poll_id = o.poll_id and v.participant_id = o.participant_id
    where o.poll_id = p_poll_id
    group by o.participant_id
  ), a as (
    select sum(votes)::bigint as total, max(votes)::bigint as top from c
  )
  select c.participant_id, c.votes, a.total, a.top,
         (select count(*) from c c2 where c2.votes = a.top)::bigint
  from c cross join a
$$;

-- Resultados públicos: só retornam números quando as regras de divulgação permitem.
create or replace function public.get_poll_results(p_poll_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_poll public.polls;
  v_exp public.experiments;
  v_state text;
  v_visible boolean;
  v_total bigint;
  v_invalid bigint;
  v_rows jsonb;
begin
  select * into v_poll from public.polls where id = p_poll_id;
  if not found then
    return null;
  end if;
  select * into v_exp from public.experiments where id = v_poll.experiment_id;
  if (v_poll.status = 'draft' or v_exp.status <> 'published') and not public.is_staff() then
    return null;
  end if;

  v_state := public.poll_state(v_poll.status, v_poll.opens_at, v_poll.closes_at);
  v_visible := v_state = 'closed' or (v_state = 'open' and v_poll.results_visibility = 'live');

  if not v_visible then
    return jsonb_build_object('poll_id', v_poll.id, 'state', v_state, 'visible', false,
      'opens_at', v_poll.opens_at, 'closes_at', v_poll.closes_at, 'server_time', now());
  end if;

  select coalesce(max(total), 0) into v_total from public.poll_tally(p_poll_id);
  select count(*) into v_invalid from public.votes where poll_id = p_poll_id and status = 'invalidated';

  select coalesce(jsonb_agg(jsonb_build_object(
      'participant_id', t.participant_id,
      'votes', t.votes,
      'percentage', case when t.total > 0 then round(t.votes * 100.0 / t.total, 1) else 0 end,
      'rank', (select count(*) + 1 from public.poll_tally(p_poll_id) t2 where t2.votes > t.votes),
      'is_winner', v_state = 'closed' and t.total > 0 and t.votes = t.top and t.n_top = 1,
      'is_tie', v_state = 'closed' and t.total > 0 and t.votes = t.top and t.n_top > 1
    ) order by t.votes desc), '[]'::jsonb)
  into v_rows
  from public.poll_tally(p_poll_id) t;

  return jsonb_build_object(
    'poll_id', v_poll.id, 'state', v_state, 'visible', true, 'final', v_state = 'closed',
    'opens_at', v_poll.opens_at, 'closes_at', v_poll.closes_at, 'server_time', now(),
    'total_valid', v_total, 'invalidated', v_invalid,
    'has_winner', v_state = 'closed' and v_total > 0 and (select bool_or(t.votes = t.top and t.n_top = 1) from public.poll_tally(p_poll_id) t),
    'results', v_rows);
end;
$$;

-- Estado da votação com relógio do servidor (sem contagens)
create or replace function public.get_poll_state(p_poll_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('poll_id', p.id, 'state', public.poll_state(p.status, p.opens_at, p.closes_at),
                            'opens_at', p.opens_at, 'closes_at', p.closes_at, 'server_time', now(),
                            'results_visibility', p.results_visibility)
  from public.polls p
  join public.experiments e on e.id = p.experiment_id
  where p.id = p_poll_id
    and ((p.status <> 'draft' and e.status = 'published') or public.is_staff())
$$;

-- ---------------------------------------------------------------------------
-- Resultados por participação (base do ranking e dos perfis de modelo)
-- ---------------------------------------------------------------------------
create or replace function public.participation_outcomes()
returns table (
  model_id uuid, participant_id uuid, experiment_id uuid, experiment_code text, experiment_slug text,
  experiment_title text, category_id uuid, poll_state text, outcome text, votes bigint, total bigint,
  dev_time_value numeric, dev_time_unit text, closes_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select ep.model_id, ep.id, e.id, e.code, e.slug, e.title, e.category_id,
         public.poll_state(p.status, p.opens_at, p.closes_at) as poll_state,
         case
           when e.stage = 'cancelled' or p.status = 'cancelled' then 'cancelled'
           when public.poll_state(p.status, p.opens_at, p.closes_at) <> 'closed' then 'pending'
           when t.total = 0 then 'no_votes'
           when t.votes = t.top and t.n_top > 1 then 'tie'
           when t.votes = t.top then 'win'
           else 'loss'
         end as outcome,
         case when public.poll_state(p.status, p.opens_at, p.closes_at) = 'closed' then t.votes end,
         case when public.poll_state(p.status, p.opens_at, p.closes_at) = 'closed' then t.total end,
         ep.dev_time_value, ep.dev_time_unit, p.closes_at
  from public.experiment_participants ep
  join public.experiments e on e.id = ep.experiment_id and e.status = 'published' and e.kind = 'competition'
  join public.polls p on p.experiment_id = e.id and p.status <> 'draft'
  join public.poll_options o on o.poll_id = p.id and o.participant_id = ep.id
  left join lateral public.poll_tally(p.id) t on t.participant_id = ep.id
  where ep.model_id is not null
$$;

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
  with o as (
    select po.* from public.participation_outcomes() po
    left join public.categories c on c.id = po.category_id
    where p_category_slug is null or c.slug = p_category_slug
  ), agg as (
    select o.model_id,
           count(*) filter (where o.outcome <> 'cancelled') as disputed,
           count(*) filter (where o.outcome in ('win', 'loss', 'tie')) as valid_results,
           count(*) filter (where o.outcome = 'win') as wins,
           count(*) filter (where o.outcome = 'loss') as losses,
           count(*) filter (where o.outcome = 'tie') as ties,
           coalesce(sum(o.votes) filter (where o.outcome in ('win', 'loss', 'tie')), 0)::bigint as votes_received,
           array_agg(distinct c.name) filter (where c.name is not null and o.outcome <> 'cancelled') as categories
    from o
    left join public.categories c on c.id = o.category_id
    group by o.model_id
  )
  select m.id, m.slug, m.name, m.version, pr.name,
         a.disputed, a.valid_results, a.wins, a.losses, a.ties,
         case when a.valid_results > 0 then round(a.wins * 100.0 / a.valid_results, 1) end,
         a.votes_received, coalesce(a.categories, '{}'),
         row_number() over (order by a.wins desc,
                                     case when a.valid_results > 0 then a.wins::numeric / a.valid_results end desc nulls last,
                                     a.valid_results desc, a.ties desc, a.votes_received desc, m.name asc)
  from agg a
  join public.ai_models m on m.id = a.model_id
  join public.ai_providers pr on pr.id = m.provider_id
  where a.disputed > 0
  order by 14
$$;

create or replace function public.get_model_history(p_model_id uuid)
returns table (
  experiment_code text, experiment_slug text, experiment_title text, category_name text,
  poll_state text, outcome text, votes bigint, total bigint, dev_time_value numeric, dev_time_unit text,
  closes_at timestamptz
)
language sql
stable
security definer
set search_path = ''
as $$
  select o.experiment_code, o.experiment_slug, o.experiment_title, c.name, o.poll_state, o.outcome,
         o.votes, o.total, o.dev_time_value, o.dev_time_unit, o.closes_at
  from public.participation_outcomes() o
  left join public.categories c on c.id = o.category_id
  where o.model_id = p_model_id
  order by o.closes_at desc nulls first
$$;

-- ---------------------------------------------------------------------------
-- Analytics (privacidade: sem IP, sem fingerprinting; sessão aleatória por aba)
-- ---------------------------------------------------------------------------
create or replace function public.track_event(
  p_event_type text, p_path text default null, p_entity_type text default null, p_entity_id uuid default null,
  p_session_id text default null, p_referrer_host text default null,
  p_utm_source text default null, p_utm_medium text default null, p_utm_campaign text default null,
  p_utm_content text default null, p_utm_term text default null
) returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  -- limite simples por sessão: no máximo 120 eventos por 10 minutos
  if p_session_id is not null and (
       select count(*) from public.analytics_events
       where session_id = p_session_id and created_at > now() - interval '10 minutes') >= 120 then
    return;
  end if;
  insert into public.analytics_events (event_type, path, entity_type, entity_id, session_id, user_id, referrer_host,
    utm_source, utm_medium, utm_campaign, utm_content, utm_term)
  values (p_event_type, left(p_path, 300), p_entity_type, p_entity_id, p_session_id, (select auth.uid()),
    left(lower(p_referrer_host), 120), left(p_utm_source, 100), left(p_utm_medium, 100),
    left(p_utm_campaign, 100), left(p_utm_content, 100), left(p_utm_term, 100));
end;
$$;

-- ---------------------------------------------------------------------------
-- Conta do usuário
-- ---------------------------------------------------------------------------
create or replace function public.request_data_deletion(p_note text default null)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if (select auth.uid()) is null then
    raise exception 'auth_required' using errcode = '28000';
  end if;
  insert into public.data_deletion_requests (user_id, user_note)
  values ((select auth.uid()), left(p_note, 1000))
  on conflict (user_id) where status in ('pending', 'processing') do nothing
  returning id into v_id;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Administração
-- ---------------------------------------------------------------------------
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'users', (select count(*) from public.profiles),
    'experiments_published', (select count(*) from public.experiments where status = 'published'),
    'experiments_draft', (select count(*) from public.experiments where status = 'draft'),
    'experiments_in_progress', (select count(*) from public.experiments where status = 'published' and stage in ('planned', 'in_progress')),
    'experiments_completed', (select count(*) from public.experiments where status = 'published' and stage = 'completed'),
    'polls_open', (select count(*) from public.polls where public.poll_state(status, opens_at, closes_at) = 'open'),
    'polls_scheduled', (select count(*) from public.polls where public.poll_state(status, opens_at, closes_at) = 'scheduled'),
    'votes', (select count(*) from public.votes where status = 'valid'),
    'prompts_published', (select count(*) from public.prompts where status = 'published'),
    'models', (select count(*) from public.ai_models where status = 'active'),
    'materials_published', (select count(*) from public.experiment_materials where status = 'published'),
    'deletion_requests_pending', (select count(*) from public.data_deletion_requests where status = 'pending')
  );
end;
$$;

-- Indicadores operacionais da votação para a equipe (sem distribuição por participante enquanto aberta)
create or replace function public.admin_poll_overview(p_poll_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_poll public.polls;
begin
  if not public.is_staff() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_poll from public.polls where id = p_poll_id;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'state', public.poll_state(v_poll.status, v_poll.opens_at, v_poll.closes_at),
    'valid_votes', (select count(*) from public.votes where poll_id = p_poll_id and status = 'valid'),
    'invalidated_votes', (select count(*) from public.votes where poll_id = p_poll_id and status = 'invalidated'),
    'votes_last_hour', (select count(*) from public.votes where poll_id = p_poll_id and created_at > now() - interval '1 hour'),
    'votes_by_day', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'votes', n) order by d), '[]'::jsonb)
                     from (select date_trunc('day', created_at) d, count(*) n from public.votes
                           where poll_id = p_poll_id group by 1) x),
    'accounts_created_during_poll', (select count(*) from public.votes v join auth.users u on u.id = v.user_id
                     where v.poll_id = p_poll_id and u.created_at >= v_poll.opens_at)
  );
end;
$$;

-- Lista de votos para análise de irregularidades (somente moderadores; sem e-mail)
create or replace function public.admin_list_poll_votes(p_poll_id uuid, p_limit integer default 200, p_offset integer default 0)
returns table (vote_id uuid, participant_id uuid, user_id uuid, account_created_at timestamptz, created_at timestamptz,
               status text, invalidation_reason text)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.can_moderate_votes() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  -- A escolha de cada voto só é revelada após o encerramento (imparcialidade também para a equipe)
  return query
    select v.id,
           case when public.poll_state(p.status, p.opens_at, p.closes_at) = 'closed' then v.participant_id end,
           v.user_id, u.created_at, v.created_at, v.status, v.invalidation_reason
    from public.votes v
    join public.polls p on p.id = v.poll_id
    left join auth.users u on u.id = v.user_id
    where v.poll_id = p_poll_id
    order by v.created_at desc
    limit least(greatest(p_limit, 1), 1000) offset greatest(p_offset, 0);
end;
$$;

-- Invalidação/restauração de voto com justificativa e auditoria. Não cria nem altera escolhas.
create or replace function public.moderate_vote(p_vote_id uuid, p_action text, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_vote public.votes;
begin
  if not public.can_moderate_votes() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_action not in ('invalidate', 'restore') then
    raise exception 'invalid_action' using errcode = '22023';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 then
    raise exception 'change_reason_required' using errcode = '22023';
  end if;
  select * into v_vote from public.votes where id = p_vote_id for update;
  if not found then
    raise exception 'vote_not_found' using errcode = 'P0002';
  end if;
  perform set_config('verolab.moderation', 'on', true);
  update public.votes
     set status = case when p_action = 'invalidate' then 'invalidated' else 'valid' end,
         invalidated_at = case when p_action = 'invalidate' then now() end,
         invalidation_reason = case when p_action = 'invalidate' then btrim(p_reason) end
   where id = p_vote_id;
  perform set_config('verolab.moderation', 'off', true);
  insert into public.vote_moderation_events (vote_id, action, reason, actor_id)
  values (p_vote_id, p_action, btrim(p_reason), (select auth.uid()));
  perform public.write_audit('vote.' || p_action, 'votes', p_vote_id::text,
    jsonb_build_object('poll_id', v_vote.poll_id), btrim(p_reason));
end;
$$;

create or replace function public.admin_list_users(p_search text default null, p_limit integer default 50, p_offset integer default 0)
returns table (user_id uuid, email text, display_name text, created_at timestamptz, last_sign_in_at timestamptz,
               votes bigint, is_blocked boolean, role text, deletion_requested boolean, total_count bigint)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if coalesce(public.current_admin_role(), '') not in ('master', 'admin') then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return query
    select u.id,
           -- e-mail completo só para MASTER; demais papéis veem versão mascarada
           case when public.is_master() then u.email::text
                else regexp_replace(u.email::text, '^(.).*(@.*)$', '\1***\2') end,
           p.display_name, u.created_at, u.last_sign_in_at,
           (select count(*) from public.votes v where v.user_id = u.id),
           coalesce(p.is_blocked, false), r.role,
           exists (select 1 from public.data_deletion_requests d where d.user_id = u.id and d.status in ('pending', 'processing')),
           count(*) over ()
    from auth.users u
    left join public.profiles p on p.id = u.id
    left join public.admin_roles r on r.user_id = u.id
    where p_search is null or p_search = ''
       or u.email ilike '%' || p_search || '%' or p.display_name ilike '%' || p_search || '%'
    order by u.created_at desc
    limit least(greatest(p_limit, 1), 200) offset greatest(p_offset, 0);
end;
$$;

create or replace function public.admin_set_user_blocked(p_user_id uuid, p_blocked boolean, p_reason text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not public.is_master() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  if p_user_id = (select auth.uid()) then
    raise exception 'cannot_block_self' using errcode = '22023';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 5 then
    raise exception 'change_reason_required' using errcode = '22023';
  end if;
  perform set_config('verolab.moderation', 'on', true);
  update public.profiles
     set is_blocked = p_blocked,
         blocked_reason = case when p_blocked then btrim(p_reason) end,
         blocked_at = case when p_blocked then now() end
   where id = p_user_id;
  perform set_config('verolab.moderation', 'off', true);
  perform public.write_audit(case when p_blocked then 'user.block' else 'user.unblock' end, 'profiles', p_user_id::text, null, btrim(p_reason));
end;
$$;

-- Anonimiza dados pessoais preservando resultados agregados. A remoção da conta em auth.users
-- é concluída pelo MASTER no painel do Supabase (ver docs/ADMINISTRATION.md).
create or replace function public.admin_process_deletion(p_request_id uuid, p_note text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_req public.data_deletion_requests;
begin
  if not public.is_master() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  select * into v_req from public.data_deletion_requests where id = p_request_id for update;
  if not found or v_req.status not in ('pending', 'processing') then
    raise exception 'request_not_pending' using errcode = '22023';
  end if;
  update public.profiles set display_name = null, avatar_url = null where id = v_req.user_id;
  update public.votes set user_id = null where user_id = v_req.user_id;
  update public.analytics_events set user_id = null where user_id = v_req.user_id;
  update public.data_deletion_requests
     set status = 'completed', processed_at = now(), processed_by = (select auth.uid()), admin_note = p_note
   where id = p_request_id;
end;
$$;

create or replace function public.admin_analytics_summary(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_since timestamptz := now() - make_interval(days => least(greatest(p_days, 1), 365));
begin
  if not public.can_view_analytics() then
    raise exception 'forbidden' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'since', v_since,
    'by_type', (select coalesce(jsonb_object_agg(event_type, n), '{}'::jsonb)
                from (select event_type, count(*) n from public.analytics_events where created_at >= v_since group by 1) x),
    'sessions_estimated', (select count(distinct session_id) from public.analytics_events where created_at >= v_since),
    'authenticated_users_active', (select count(distinct user_id) from public.analytics_events where created_at >= v_since and user_id is not null),
    'users_total', (select count(*) from public.profiles),
    'votes', (select count(*) from public.votes where created_at >= v_since and status = 'valid'),
    'daily_views', (select coalesce(jsonb_agg(jsonb_build_object('day', d, 'views', n) order by d), '[]'::jsonb)
                    from (select date_trunc('day', created_at)::date d, count(*) n from public.analytics_events
                          where created_at >= v_since and event_type = 'page_view' group by 1) x),
    'top_experiments', (select coalesce(jsonb_agg(jsonb_build_object('code', e.code, 'title', e.title, 'views', x.n) order by x.n desc), '[]'::jsonb)
                        from (select entity_id, count(*) n from public.analytics_events
                              where created_at >= v_since and event_type = 'experiment_view' group by 1 order by 2 desc limit 10) x
                        join public.experiments e on e.id = x.entity_id),
    'top_prompts', (select coalesce(jsonb_agg(jsonb_build_object('code', p.code, 'title', p.title, 'views', x.n) order by x.n desc), '[]'::jsonb)
                    from (select entity_id, count(*) n from public.analytics_events
                          where created_at >= v_since and event_type = 'prompt_view' group by 1 order by 2 desc limit 10) x
                    join public.prompts p on p.id = x.entity_id),
    'top_sources', (select coalesce(jsonb_agg(jsonb_build_object('source', s, 'sessions', n) order by n desc), '[]'::jsonb)
                    from (select coalesce(utm_source, referrer_host, 'direto') s, count(distinct session_id) n
                          from public.analytics_events where created_at >= v_since group by 1 order by 2 desc limit 10) x)
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Permissões de execução (menor privilégio)
-- ---------------------------------------------------------------------------
revoke execute on all functions in schema public from public, anon, authenticated;

grant execute on function public.cast_vote(uuid, uuid) to authenticated;
grant execute on function public.get_poll_results(uuid) to anon, authenticated;
grant execute on function public.get_poll_state(uuid) to anon, authenticated;
grant execute on function public.get_ranking(text) to anon, authenticated;
grant execute on function public.get_model_history(uuid) to anon, authenticated;
grant execute on function public.track_event(text, text, text, uuid, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.request_data_deletion(text) to authenticated;
grant execute on function public.current_admin_role() to authenticated;
grant execute on function public.admin_dashboard_stats() to authenticated;
grant execute on function public.admin_poll_overview(uuid) to authenticated;
grant execute on function public.admin_list_poll_votes(uuid, integer, integer) to authenticated;
grant execute on function public.moderate_vote(uuid, text, text) to authenticated;
grant execute on function public.admin_list_users(text, integer, integer) to authenticated;
grant execute on function public.admin_set_user_blocked(uuid, boolean, text) to authenticated;
grant execute on function public.admin_process_deletion(uuid, text) to authenticated;
grant execute on function public.admin_analytics_summary(integer) to authenticated;
-- Usadas dentro das políticas RLS (precisam de EXECUTE pelo papel que consulta)
grant execute on function public.is_master(), public.is_content_admin(), public.is_staff(),
  public.can_view_analytics(), public.can_moderate_votes() to anon, authenticated;
