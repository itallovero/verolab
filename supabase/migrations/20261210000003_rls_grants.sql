-- VERO LAB — Row Level Security e grants explícitos
-- A partir de 2026 o Supabase não expõe tabelas novas automaticamente à Data API:
-- cada grant abaixo é intencional. RLS está habilitado em TODAS as tabelas.

-- Remove qualquer privilégio padrão herdado
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants de tabela (o RLS restringe as linhas)
-- ---------------------------------------------------------------------------
-- Leitura pública de conteúdo publicado
grant select on public.ai_providers, public.ai_models, public.categories, public.experiments,
  public.experiment_changelog, public.experiment_participants, public.prompts, public.prompt_versions,
  public.prompt_models, public.experiment_prompts, public.experiment_materials, public.polls,
  public.poll_options, public.platform_settings
  to anon, authenticated;

-- Escrita administrativa (somente usuários autenticados com papel; RLS valida)
grant insert, update, delete on public.ai_providers, public.ai_models, public.categories, public.experiments,
  public.experiment_participants, public.prompts, public.prompt_models, public.experiment_prompts,
  public.experiment_materials, public.polls, public.poll_options, public.platform_settings
  to authenticated;
grant insert on public.prompt_versions, public.experiment_changelog to authenticated;

grant select on public.profiles to authenticated;
grant update (display_name, avatar_url) on public.profiles to authenticated;
grant select, insert, update, delete on public.admin_roles to authenticated;
grant select on public.data_deletion_requests to authenticated;
grant update (status, admin_note, processed_at, processed_by) on public.data_deletion_requests to authenticated;
-- Votos: o usuário só lê os próprios; inserção apenas via cast_vote()
grant select (id, poll_id, participant_id, status, created_at, user_id) on public.votes to authenticated;
grant select on public.vote_moderation_events, public.admin_audit_logs, public.analytics_events to authenticated;

-- ---------------------------------------------------------------------------
-- Políticas
-- ---------------------------------------------------------------------------
-- profiles
create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select public.is_staff()));
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- admin_roles
create policy admin_roles_select on public.admin_roles for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_master()));
create policy admin_roles_master_insert on public.admin_roles for insert to authenticated
  with check ((select public.is_master()));
create policy admin_roles_master_update on public.admin_roles for update to authenticated
  using ((select public.is_master())) with check ((select public.is_master()));
create policy admin_roles_master_delete on public.admin_roles for delete to authenticated
  using ((select public.is_master()));

-- data_deletion_requests (criação via request_data_deletion())
create policy deletion_select on public.data_deletion_requests for select to authenticated
  using (user_id = (select auth.uid()) or (select public.is_master()));
create policy deletion_master_update on public.data_deletion_requests for update to authenticated
  using ((select public.is_master())) with check ((select public.is_master()));

-- Catálogo
create policy providers_read on public.ai_providers for select to anon, authenticated
  using (status = 'active' or (select public.is_staff()));
create policy providers_write on public.ai_providers for all to authenticated
  using ((select public.is_content_admin())) with check ((select public.is_content_admin()));

create policy models_read on public.ai_models for select to anon, authenticated
  using (status = 'active' or (select public.is_staff()));
create policy models_write on public.ai_models for all to authenticated
  using ((select public.is_content_admin())) with check ((select public.is_content_admin()));

create policy categories_read on public.categories for select to anon, authenticated
  using (status = 'active' or (select public.is_staff()));
create policy categories_write on public.categories for all to authenticated
  using ((select public.is_content_admin())) with check ((select public.is_content_admin()));

-- Experimentos
create policy experiments_read on public.experiments for select to anon, authenticated
  using (status = 'published' or (select public.is_staff()));
create policy experiments_insert on public.experiments for insert to authenticated
  with check ((select public.is_content_admin()));
create policy experiments_update on public.experiments for update to authenticated
  using ((select public.is_content_admin())) with check ((select public.is_content_admin()));
create policy experiments_delete_draft on public.experiments for delete to authenticated
  using ((select public.is_content_admin()) and status = 'draft');

create policy changelog_read on public.experiment_changelog for select to anon, authenticated
  using ((is_public and exists (select 1 from public.experiments e where e.id = experiment_id and e.status = 'published'))
         or (select public.is_staff()));
create policy changelog_insert on public.experiment_changelog for insert to authenticated
  with check ((select public.is_content_admin()));

create policy participants_read on public.experiment_participants for select to anon, authenticated
  using (exists (select 1 from public.experiments e where e.id = experiment_id and e.status = 'published')
         or (select public.is_staff()));
create policy participants_write on public.experiment_participants for all to authenticated
  using ((select public.is_content_admin())) with check ((select public.is_content_admin()));

-- Prompts
create policy prompts_read on public.prompts for select to anon, authenticated
  using (status = 'published' or (select public.is_staff()));
create policy prompts_write on public.prompts for all to authenticated
  using ((select public.is_content_admin())) with check ((select public.is_content_admin()));

create policy prompt_versions_read on public.prompt_versions for select to anon, authenticated
  using (exists (select 1 from public.prompts p where p.id = prompt_id and p.status = 'published')
         or (select public.is_staff()));
create policy prompt_versions_insert on public.prompt_versions for insert to authenticated
  with check ((select public.is_content_admin()));

create policy prompt_models_read on public.prompt_models for select to anon, authenticated
  using (exists (select 1 from public.prompts p where p.id = prompt_id and p.status = 'published')
         or (select public.is_staff()));
create policy prompt_models_write on public.prompt_models for all to authenticated
  using ((select public.is_content_admin())) with check ((select public.is_content_admin()));

create policy experiment_prompts_read on public.experiment_prompts for select to anon, authenticated
  using (exists (select 1 from public.experiments e where e.id = experiment_id and e.status = 'published')
         or (select public.is_staff()));
create policy experiment_prompts_write on public.experiment_prompts for all to authenticated
  using ((select public.is_content_admin())) with check ((select public.is_content_admin()));

-- Materiais: rascunhos e privados nunca são públicos
create policy materials_read on public.experiment_materials for select to anon, authenticated
  using ((status = 'published' and exists (select 1 from public.experiments e where e.id = experiment_id and e.status = 'published'))
         or (select public.is_staff()));
create policy materials_write on public.experiment_materials for all to authenticated
  using ((select public.is_content_admin())) with check ((select public.is_content_admin()));

-- Votações (resultados NÃO estão nestas tabelas; ver get_poll_results)
create policy polls_read on public.polls for select to anon, authenticated
  using ((status <> 'draft' and exists (select 1 from public.experiments e where e.id = experiment_id and e.status = 'published'))
         or (select public.is_staff()));
create policy polls_write on public.polls for all to authenticated
  using ((select public.is_content_admin())) with check ((select public.is_content_admin()));

create policy poll_options_read on public.poll_options for select to anon, authenticated
  using (exists (select 1 from public.polls p join public.experiments e on e.id = p.experiment_id
                 where p.id = poll_id and p.status <> 'draft' and e.status = 'published')
         or (select public.is_staff()));
create policy poll_options_write on public.poll_options for all to authenticated
  using ((select public.is_content_admin())) with check ((select public.is_content_admin()));

-- Votos: cada usuário lê apenas os próprios. Nenhuma política de escrita.
create policy votes_select_own on public.votes for select to authenticated
  using (user_id = (select auth.uid()));

create policy vote_moderation_read on public.vote_moderation_events for select to authenticated
  using ((select public.can_moderate_votes()));

create policy audit_read on public.admin_audit_logs for select to authenticated
  using ((select public.is_staff()));

create policy analytics_read on public.analytics_events for select to authenticated
  using ((select public.can_view_analytics()));

create policy settings_read on public.platform_settings for select to anon, authenticated
  using (is_public or (select public.is_staff()));
create policy settings_write on public.platform_settings for all to authenticated
  using ((select public.is_master())) with check ((select public.is_master()));
