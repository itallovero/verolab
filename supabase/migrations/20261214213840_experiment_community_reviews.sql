-- Formulários sem prazo para testes individuais, independentes dos votos competitivos.
create table public.experiment_review_forms (
  experiment_id uuid primary key references public.experiments (id) on delete cascade
);

create table public.experiment_community_reviews (
  id uuid primary key default gen_random_uuid(),
  experiment_id uuid not null references public.experiment_review_forms (experiment_id) on delete cascade,
  user_id uuid references auth.users (id) on delete set null,
  graphics smallint not null,
  modeling smallint not null,
  physics smallint not null,
  animations smallint not null,
  gameplay smallint not null,
  immersion smallint not null,
  overall smallint not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (experiment_id, user_id),
  constraint experiment_community_review_score_range check (
    least(graphics, modeling, physics, animations, gameplay, immersion, overall) >= 1
    and greatest(graphics, modeling, physics, animations, gameplay, immersion, overall) <= 5
  )
);
create index experiment_community_reviews_user_idx on public.experiment_community_reviews (user_id);

alter table public.experiment_review_forms enable row level security;
alter table public.experiment_community_reviews enable row level security;
revoke all on public.experiment_review_forms, public.experiment_community_reviews from public, anon, authenticated;
grant select on public.experiment_community_reviews to authenticated;
create policy experiment_community_reviews_own_read on public.experiment_community_reviews
  for select to authenticated using (user_id = (select auth.uid()));

insert into public.experiment_review_forms (experiment_id)
select id from public.experiments
where slug = 'vero-city-astra' and kind = 'individual_test'
on conflict do nothing;

-- A única leitura pública devolve totais e médias agregadas.
create function public.get_experiment_review_summary(p_experiment_id uuid)
returns table (review_count bigint, averages numeric[])
language sql
stable
security definer
set search_path = ''
as $$
  select count(r.id), array[
    round(avg(r.graphics), 1), round(avg(r.modeling), 1), round(avg(r.physics), 1),
    round(avg(r.animations), 1), round(avg(r.gameplay), 1), round(avg(r.immersion), 1),
    round(avg(r.overall), 1)
  ]
  from public.experiment_review_forms f
  join public.experiments e on e.id = f.experiment_id
  left join public.experiment_community_reviews r on r.experiment_id = f.experiment_id
  where f.experiment_id = p_experiment_id
    and e.status = 'published' and e.kind = 'individual_test' and e.stage <> 'cancelled'
  group by f.experiment_id
$$;

create function public.submit_experiment_review(
  p_slug text, p_graphics integer, p_modeling integer, p_physics integer,
  p_animations integer, p_gameplay integer, p_immersion integer, p_overall integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_experiment_id uuid;
  v_blocked boolean;
begin
  if v_uid is null then raise exception 'auth_required'; end if;
  select is_blocked into v_blocked from public.profiles where id = v_uid for share;
  if not found then raise exception 'profile_missing'; end if;
  if v_blocked then raise exception 'account_blocked'; end if;
  if not coalesce(p_graphics between 1 and 5 and p_modeling between 1 and 5
    and p_physics between 1 and 5 and p_animations between 1 and 5
    and p_gameplay between 1 and 5 and p_immersion between 1 and 5 and p_overall between 1 and 5, false) then
    raise exception 'invalid_scores';
  end if;

  select e.id into v_experiment_id
  from public.experiments e
  join public.experiment_review_forms f on f.experiment_id = e.id
  where e.slug = p_slug and e.status = 'published' and e.kind = 'individual_test' and e.stage <> 'cancelled'
  for share of e, f;
  if not found then raise exception 'review_unavailable'; end if;

  insert into public.experiment_community_reviews (
    experiment_id, user_id, graphics, modeling, physics, animations, gameplay, immersion, overall
  ) values (v_experiment_id, v_uid, p_graphics, p_modeling, p_physics, p_animations, p_gameplay, p_immersion, p_overall)
  on conflict (experiment_id, user_id) do update set
    graphics = excluded.graphics, modeling = excluded.modeling, physics = excluded.physics,
    animations = excluded.animations, gameplay = excluded.gameplay, immersion = excluded.immersion,
    overall = excluded.overall, updated_at = now();
end
$$;

revoke all on function public.get_experiment_review_summary(uuid) from public, anon, authenticated;
revoke all on function public.submit_experiment_review(text, integer, integer, integer, integer, integer, integer, integer)
  from public, anon, authenticated;
grant execute on function public.get_experiment_review_summary(uuid) to anon, authenticated;
grant execute on function public.submit_experiment_review(text, integer, integer, integer, integer, integer, integer, integer)
  to authenticated;
