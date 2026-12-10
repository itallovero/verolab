-- VERO LAB — funções auxiliares, integridade e auditoria
-- Funções SECURITY DEFINER usam search_path vazio e nomes totalmente qualificados.

-- ---------------------------------------------------------------------------
-- Papéis
-- ---------------------------------------------------------------------------
create or replace function public.current_admin_role()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select r.role
  from public.admin_roles r
  join public.profiles p on p.id = r.user_id
  where r.user_id = (select auth.uid())
    and not p.is_blocked
$$;

create or replace function public.is_master()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.current_admin_role() = 'master', false) $$;

create or replace function public.is_content_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.current_admin_role() in ('master', 'admin', 'editor', 'automation'), false) $$;

create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = ''
as $$ select public.current_admin_role() is not null $$;

create or replace function public.can_view_analytics()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.current_admin_role() in ('master', 'admin', 'analyst', 'automation'), false) $$;

create or replace function public.can_moderate_votes()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.current_admin_role() in ('master', 'admin', 'moderator'), false) $$;

-- ---------------------------------------------------------------------------
-- Utilidades
-- ---------------------------------------------------------------------------
create or replace function public.tg_set_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- Estado efetivo da votação calculado com o relógio do servidor
create or replace function public.poll_state(p_status text, p_opens_at timestamptz, p_closes_at timestamptz)
returns text
language sql
stable
set search_path = ''
as $$
  select case
    when p_status = 'cancelled' then 'cancelled'
    when p_status = 'draft' then 'draft'
    when now() < p_opens_at then 'scheduled'
    when now() < p_closes_at then 'open'
    else 'closed'
  end
$$;

create or replace function public.audit_source()
returns text language sql stable security definer set search_path = ''
as $$
  select case
    when (select auth.uid()) is null then 'system'
    when public.current_admin_role() = 'automation' then 'automation'
    else 'panel'
  end
$$;

create or replace function public.write_audit(
  p_action text, p_entity_type text, p_entity_id text, p_changes jsonb, p_reason text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.admin_audit_logs (actor_id, actor_role, source, action, entity_type, entity_id, changes, reason)
  values ((select auth.uid()), public.current_admin_role(), public.audit_source(),
          p_action, p_entity_type, p_entity_id, p_changes,
          coalesce(p_reason, nullif(current_setting('verolab.reason', true), '')));
end;
$$;

-- Diferenças relevantes entre OLD e NEW (sem campos técnicos e sem conteúdos extensos)
create or replace function public.jsonb_diff(p_old jsonb, p_new jsonb)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select coalesce(jsonb_object_agg(k, jsonb_build_object(
           'from', case when length(coalesce(p_old -> k, 'null')::text) > 400 then to_jsonb('[conteúdo extenso]'::text) else p_old -> k end,
           'to',   case when length(coalesce(p_new -> k, 'null')::text) > 400 then to_jsonb('[conteúdo extenso]'::text) else p_new -> k end)), '{}'::jsonb)
  from jsonb_object_keys(coalesce(p_new, '{}'::jsonb) || coalesce(p_old, '{}'::jsonb)) as k
  where k not in ('updated_at', 'change_reason', 'content')
    and (p_old -> k) is distinct from (p_new -> k)
$$;

-- Trigger genérico de auditoria
create or replace function public.tg_audit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old jsonb := case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) end;
  v_new jsonb := case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) end;
  v_row jsonb := coalesce(v_new, v_old);
  v_id text := coalesce(v_row ->> 'id', v_row ->> 'key', v_row ->> 'user_id',
                        concat_ws(':', v_row ->> 'poll_id', v_row ->> 'participant_id', v_row ->> 'experiment_id', v_row ->> 'prompt_version_id', v_row ->> 'prompt_id', v_row ->> 'model_id'));
  v_action text := lower(tg_op);
  v_changes jsonb;
begin
  if tg_op = 'UPDATE' then
    v_changes := public.jsonb_diff(v_old, v_new);
    if v_changes = '{}'::jsonb then
      return null;
    end if;
    if v_changes ? 'status' then
      v_action := 'status:' || (v_new ->> 'status');
    end if;
  elsif tg_op = 'INSERT' then
    v_changes := public.jsonb_diff('{}'::jsonb, v_new);
  else
    v_changes := public.jsonb_diff(v_old, '{}'::jsonb);
  end if;
  perform public.write_audit(v_action, tg_table_name, v_id, v_changes, null);
  return null;
end;
$$;

-- ---------------------------------------------------------------------------
-- Perfis
-- ---------------------------------------------------------------------------
create or replace function public.tg_handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 80),
    left(new.raw_user_meta_data ->> 'avatar_url', 500)
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.tg_handle_new_user();

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.tg_set_updated_at();

-- Campos de moderação do perfil só mudam por funções administrativas
create or replace function public.tg_profiles_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if (new.is_blocked, new.blocked_reason, new.blocked_at) is distinct from (old.is_blocked, old.blocked_reason, old.blocked_at)
     and coalesce(current_setting('verolab.moderation', true), '') <> 'on' then
    raise exception 'profile_moderation_fields_protected' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.tg_profiles_guard();

-- Impede remover o último MASTER
create or replace function public.tg_admin_roles_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.role = 'master' and (tg_op = 'DELETE' or new.role <> 'master') then
    if (select count(*) from public.admin_roles where role = 'master') <= 1 then
      raise exception 'cannot_remove_last_master' using errcode = '42501';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;
create trigger admin_roles_guard before update or delete on public.admin_roles
  for each row execute function public.tg_admin_roles_guard();

create or replace function public.tg_admin_roles_defaults()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.granted_by := coalesce((select auth.uid()), new.granted_by);
  new.granted_at := now();
  return new;
end;
$$;
create trigger admin_roles_defaults before insert on public.admin_roles
  for each row execute function public.tg_admin_roles_defaults();

-- ---------------------------------------------------------------------------
-- Experimentos
-- ---------------------------------------------------------------------------
create or replace function public.experiment_poll_started(p_experiment_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.polls p
    where p.experiment_id = p_experiment_id
      and p.status in ('scheduled', 'cancelled')
      and p.opens_at is not null and p.opens_at <= now()
  )
$$;

create or replace function public.tg_experiments_before()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_fields text[];
  v_reason text := nullif(btrim(coalesce(new.change_reason, '')), '');
begin
  if tg_op = 'INSERT' then
    -- identificador permanente gerado pelo banco; nunca reutilizado
    new.code := 'EXP-' || lpad(nextval('public.experiment_code_seq')::text, 4, '0');
    new.created_by := coalesce((select auth.uid()), new.created_by);
    if new.status = 'published' then
      new.published_at := coalesce(new.published_at, now());
    end if;
    new.change_reason := null;
    return new;
  end if;

  if new.code is distinct from old.code then
    raise exception 'experiment_code_immutable' using errcode = '42501';
  end if;
  if new.status = 'published' and new.published_at is null then
    new.published_at := now();
  end if;

  select array_agg(f) into v_fields
  from unnest(array[
    'what_was_tested', 'motivation', 'objective', 'conditions', 'methodology', 'rules', 'deadline_label',
    'budget_label', 'tools', 'resources', 'human_intervention', 'execution_conditions', 'limitations', 'stage'
  ]) as f
  where (to_jsonb(old) -> f) is distinct from (to_jsonb(new) -> f);

  if v_fields is not null and old.status = 'published' then
    if public.experiment_poll_started(old.id) and (v_reason is null or char_length(v_reason) < 5) then
      raise exception 'change_reason_required: alterações nas condições de um experimento com votação iniciada exigem justificativa'
        using errcode = '22023';
    end if;
    if v_reason is not null then
      insert into public.experiment_changelog (experiment_id, summary, fields, created_by)
      values (old.id, v_reason, v_fields, (select auth.uid()));
    end if;
  end if;

  if v_reason is not null then
    perform set_config('verolab.reason', v_reason, true);
  end if;
  new.change_reason := null;
  return new;
end;
$$;

create trigger experiments_before before insert or update on public.experiments
  for each row execute function public.tg_experiments_before();
create trigger experiments_updated_at before update on public.experiments
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------------
-- Prompts: versões imutáveis, numeração e hash automáticos
-- ---------------------------------------------------------------------------
create or replace function public.tg_prompts_before()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    new.code := 'PRM-' || lpad(nextval('public.prompt_code_seq')::text, 4, '0');
    new.created_by := coalesce((select auth.uid()), new.created_by);
    new.current_version_id := null;
  elsif new.code is distinct from old.code then
    raise exception 'prompt_code_immutable' using errcode = '42501';
  elsif new.current_version_id is distinct from old.current_version_id
        and coalesce(current_setting('verolab.prompt_version_sync', true), '') <> 'on' then
    raise exception 'prompt_current_version_managed_by_database' using errcode = '42501';
  end if;
  if new.status = 'published' then
    if new.current_version_id is null and tg_op = 'UPDATE' then
      raise exception 'prompt_without_version_cannot_be_published' using errcode = '22023';
    end if;
    new.published_at := coalesce(new.published_at, now());
  end if;
  return new;
end;
$$;
create trigger prompts_before before insert or update on public.prompts
  for each row execute function public.tg_prompts_before();
create trigger prompts_updated_at before update on public.prompts
  for each row execute function public.tg_set_updated_at();

create or replace function public.tg_prompt_versions_before_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  -- trava a linha do prompt para numerar versões sem condição de corrida
  perform 1 from public.prompts where id = new.prompt_id for update;
  select coalesce(max(version), 0) + 1 into new.version
  from public.prompt_versions where prompt_id = new.prompt_id;
  new.sha256 := encode(extensions.digest(convert_to(new.content, 'UTF8'), 'sha256'), 'hex');
  new.created_by := coalesce((select auth.uid()), new.created_by);
  new.created_at := now();
  return new;
end;
$$;
create trigger prompt_versions_before_insert before insert on public.prompt_versions
  for each row execute function public.tg_prompt_versions_before_insert();

create or replace function public.tg_prompt_versions_after_insert()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  perform set_config('verolab.prompt_version_sync', 'on', true);
  update public.prompts set current_version_id = new.id where id = new.prompt_id;
  perform set_config('verolab.prompt_version_sync', 'off', true);
  return null;
end;
$$;
create trigger prompt_versions_after_insert after insert on public.prompt_versions
  for each row execute function public.tg_prompt_versions_after_insert();

create or replace function public.tg_immutable()
returns trigger language plpgsql set search_path = ''
as $$
begin
  raise exception '%_is_immutable', tg_table_name using errcode = '42501';
end;
$$;
create trigger prompt_versions_immutable before update or delete on public.prompt_versions
  for each row execute function public.tg_immutable();

-- Vínculo experimento ↔ versão de prompt não muda depois que a votação começou
create or replace function public.tg_experiment_prompts_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if public.experiment_poll_started(coalesce(new.experiment_id, old.experiment_id)) then
    raise exception 'experiment_prompt_locked_after_poll_start' using errcode = '42501';
  end if;
  return coalesce(new, old);
end;
$$;
create trigger experiment_prompts_guard before insert or update or delete on public.experiment_prompts
  for each row execute function public.tg_experiment_prompts_guard();

-- ---------------------------------------------------------------------------
-- Participantes e materiais
-- ---------------------------------------------------------------------------
create trigger experiment_participants_updated_at before update on public.experiment_participants
  for each row execute function public.tg_set_updated_at();

-- Depois do início da votação, dados de entrega dos participantes ficam congelados
create or replace function public.tg_participants_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    if public.experiment_poll_started(old.experiment_id) then
      raise exception 'participant_locked_after_poll_start' using errcode = '42501';
    end if;
    return old;
  end if;
  if new.experiment_id is distinct from old.experiment_id then
    raise exception 'participant_experiment_immutable' using errcode = '42501';
  end if;
  if public.experiment_poll_started(old.experiment_id)
     and (new.model_id, new.model_name, new.model_version, new.company, new.project_name, new.play_url, new.repo_url, new.commit_sha, new.delivered_version)
         is distinct from
         (old.model_id, old.model_name, old.model_version, old.company, old.project_name, old.play_url, old.repo_url, old.commit_sha, old.delivered_version) then
    raise exception 'participant_delivery_locked_after_poll_start: publique uma nova versão como material' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger experiment_participants_guard before update or delete on public.experiment_participants
  for each row execute function public.tg_participants_guard();

create or replace function public.tg_materials_before()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(new.change_reason, '')), '');
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce((select auth.uid()), new.created_by);
  else
    if new.experiment_id is distinct from old.experiment_id then
      raise exception 'material_experiment_immutable' using errcode = '42501';
    end if;
    -- substituição silenciosa de material publicado é proibida
    if old.status = 'published' and (new.url, new.storage_path) is distinct from (old.url, old.storage_path)
       and (v_reason is null or char_length(v_reason) < 5) then
      raise exception 'change_reason_required: substituir um material publicado exige justificativa' using errcode = '22023';
    end if;
    if v_reason is not null then
      perform set_config('verolab.reason', v_reason, true);
      if old.status = 'published' then
        insert into public.experiment_changelog (experiment_id, summary, fields, created_by)
        values (old.experiment_id, 'Material "' || old.title || '": ' || v_reason, array['material'], (select auth.uid()));
      end if;
    end if;
  end if;
  if new.status = 'published' then
    new.published_at := coalesce(new.published_at, now());
  end if;
  new.change_reason := null;
  return new;
end;
$$;
create trigger experiment_materials_before before insert or update on public.experiment_materials
  for each row execute function public.tg_materials_before();
create trigger experiment_materials_updated_at before update on public.experiment_materials
  for each row execute function public.tg_set_updated_at();

-- ---------------------------------------------------------------------------
-- Votações
-- ---------------------------------------------------------------------------
create or replace function public.tg_polls_before()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(new.change_reason, '')), '');
  v_started boolean;
  v_ended boolean;
  v_options integer;
  v_fields text[];
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce((select auth.uid()), new.created_by);
    if new.status = 'cancelled' then
      raise exception 'poll_cannot_be_created_cancelled' using errcode = '22023';
    end if;
    if new.status = 'scheduled' then
      raise exception 'poll_must_have_options_before_scheduling' using errcode = '22023';
    end if;
    new.change_reason := null;
    return new;
  end if;

  if new.experiment_id is distinct from old.experiment_id then
    raise exception 'poll_experiment_immutable' using errcode = '42501';
  end if;
  if old.status = 'cancelled' then
    raise exception 'poll_cancelled_is_final' using errcode = '42501';
  end if;

  v_started := old.status = 'scheduled' and old.opens_at <= now();
  v_ended := v_started and old.closes_at <= now();

  if v_ended then
    raise exception 'poll_closed_is_final' using errcode = '42501';
  end if;

  if new.status = 'cancelled' then
    if v_reason is null or char_length(v_reason) < 5 then
      raise exception 'change_reason_required: cancelamento exige justificativa' using errcode = '22023';
    end if;
    new.cancelled_at := now();
    new.cancel_reason := v_reason;
  end if;

  if v_started then
    if new.status = 'draft' then
      raise exception 'poll_started_cannot_return_to_draft' using errcode = '42501';
    end if;
    if new.opens_at is distinct from old.opens_at then
      raise exception 'poll_opens_at_locked_after_start' using errcode = '42501';
    end if;
    select array_agg(f) into v_fields
    from unnest(array['closes_at', 'results_visibility', 'rules', 'status']) f
    where (to_jsonb(old) -> f) is distinct from (to_jsonb(new) -> f);
    if v_fields is not null then
      if v_reason is null or char_length(v_reason) < 5 then
        raise exception 'change_reason_required: alterações em votação aberta exigem justificativa' using errcode = '22023';
      end if;
      if new.closes_at is distinct from old.closes_at and new.closes_at < now() - interval '1 minute' then
        raise exception 'poll_closes_at_cannot_be_in_the_past' using errcode = '22023';
      end if;
      insert into public.experiment_changelog (experiment_id, summary, fields, created_by)
      values (old.experiment_id, 'Votação: ' || v_reason, v_fields, (select auth.uid()));
    end if;
  elsif new.status = 'scheduled' then
    select count(*) into v_options from public.poll_options where poll_id = old.id;
    if v_options < 2 then
      raise exception 'poll_needs_at_least_two_options' using errcode = '22023';
    end if;
    if new.closes_at <= now() then
      raise exception 'poll_closes_at_must_be_in_future' using errcode = '22023';
    end if;
  end if;

  if v_reason is not null then
    perform set_config('verolab.reason', v_reason, true);
  end if;
  new.change_reason := null;
  return new;
end;
$$;
create trigger polls_before before insert or update on public.polls
  for each row execute function public.tg_polls_before();
create trigger polls_updated_at before update on public.polls
  for each row execute function public.tg_set_updated_at();

create or replace function public.tg_polls_no_delete()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if old.status <> 'draft' then
    raise exception 'only_draft_polls_can_be_deleted' using errcode = '42501';
  end if;
  return old;
end;
$$;
create trigger polls_no_delete before delete on public.polls
  for each row execute function public.tg_polls_no_delete();

create or replace function public.tg_poll_options_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_poll public.polls;
begin
  select * into v_poll from public.polls where id = coalesce(new.poll_id, old.poll_id);
  if v_poll.status = 'cancelled' or (v_poll.status = 'scheduled' and v_poll.opens_at <= now()) then
    raise exception 'poll_options_locked' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' and v_poll.status = 'scheduled' then
    if (select count(*) from public.poll_options where poll_id = old.poll_id) <= 2 then
      raise exception 'poll_needs_at_least_two_options' using errcode = '22023';
    end if;
  end if;
  return coalesce(new, old);
end;
$$;
create trigger poll_options_guard before insert or update or delete on public.poll_options
  for each row execute function public.tg_poll_options_guard();

-- Votos: append-only. Só o status de moderação muda (via função) e o user_id pode virar NULL (exclusão de conta).
create or replace function public.tg_votes_guard()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'votes_are_append_only' using errcode = '42501';
  end if;
  if (new.id, new.poll_id, new.participant_id, new.created_at) is distinct from (old.id, old.poll_id, old.participant_id, old.created_at) then
    raise exception 'vote_is_immutable' using errcode = '42501';
  end if;
  if new.user_id is distinct from old.user_id and new.user_id is not null then
    raise exception 'vote_is_immutable' using errcode = '42501';
  end if;
  if (new.status, new.invalidated_at, new.invalidation_reason) is distinct from (old.status, old.invalidated_at, old.invalidation_reason)
     and coalesce(current_setting('verolab.moderation', true), '') <> 'on' then
    raise exception 'vote_moderation_requires_function' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger votes_guard before update or delete on public.votes
  for each row execute function public.tg_votes_guard();

-- ---------------------------------------------------------------------------
-- Logs protegidos
-- ---------------------------------------------------------------------------
create trigger admin_audit_logs_immutable before update or delete on public.admin_audit_logs
  for each row execute function public.tg_immutable();
create trigger vote_moderation_events_immutable before update or delete on public.vote_moderation_events
  for each row execute function public.tg_immutable();
create trigger experiment_changelog_immutable before update or delete on public.experiment_changelog
  for each row execute function public.tg_immutable();

-- ---------------------------------------------------------------------------
-- updated_at no catálogo e configurações
-- ---------------------------------------------------------------------------
create trigger ai_providers_updated_at before update on public.ai_providers for each row execute function public.tg_set_updated_at();
create trigger ai_models_updated_at before update on public.ai_models for each row execute function public.tg_set_updated_at();
create trigger categories_updated_at before update on public.categories for each row execute function public.tg_set_updated_at();
create trigger platform_settings_updated_at before update on public.platform_settings for each row execute function public.tg_set_updated_at();

create or replace function public.tg_settings_actor()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  new.updated_by := (select auth.uid());
  return new;
end;
$$;
create trigger platform_settings_actor before insert or update on public.platform_settings
  for each row execute function public.tg_settings_actor();

-- ---------------------------------------------------------------------------
-- Auditoria automática
-- ---------------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array[
    'experiments', 'experiment_participants', 'experiment_materials', 'experiment_prompts', 'experiment_changelog',
    'prompts', 'prompt_versions', 'prompt_models', 'polls', 'poll_options',
    'ai_providers', 'ai_models', 'categories', 'platform_settings', 'admin_roles', 'data_deletion_requests'
  ] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.tg_audit()',
                   t || '_audit', t);
  end loop;
end;
$$;
