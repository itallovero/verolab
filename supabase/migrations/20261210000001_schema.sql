-- VERO LAB — estrutura relacional principal
-- Todas as datas são armazenadas em UTC (timestamptz).
-- Convenção: textos longos são Markdown renderizado com segurança (sem HTML bruto).

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Perfis e papéis
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text check (char_length(display_name) <= 80),
  avatar_url text check (char_length(avatar_url) <= 500),
  is_blocked boolean not null default false,
  blocked_reason text,
  blocked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Papéis administrativos. A autorização NUNCA vem de campos editáveis do perfil.
-- master: proprietário. automation: conta dedicada à administração assistida (Codex).
-- admin/editor/moderator/analyst: reservados para o futuro.
create table public.admin_roles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('master', 'admin', 'editor', 'moderator', 'analyst', 'automation')),
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  note text
);

create table public.data_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'processing', 'completed', 'rejected')),
  user_note text check (char_length(user_note) <= 1000),
  admin_note text,
  requested_at timestamptz not null default now(),
  processed_at timestamptz,
  processed_by uuid references auth.users (id) on delete set null
);
create unique index data_deletion_one_pending on public.data_deletion_requests (user_id)
  where status in ('pending', 'processing');

-- ---------------------------------------------------------------------------
-- Catálogo: empresas, modelos, categorias
-- ---------------------------------------------------------------------------
create table public.ai_providers (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null unique check (char_length(name) between 1 and 80),
  website text check (website ~ '^https://'),
  logo_url text,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.ai_models (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  provider_id uuid not null references public.ai_providers (id) on delete restrict,
  name text not null check (char_length(name) between 1 and 120),
  family text,
  version text,
  platform text,
  description text,
  logo_url text,
  website text check (website ~ '^https://'),
  category text,
  -- origem das informações: fornecidas pelo organizador ou verificadas independentemente
  info_source text not null default 'organizer' check (info_source in ('organizer', 'verified')),
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- Versões diferentes são modelos diferentes (o ranking não mistura versões).
create unique index ai_models_identity on public.ai_models (provider_id, lower(name), coalesce(lower(version), ''));

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null unique,
  description text,
  sort_order integer not null default 100,
  status text not null default 'active' check (status in ('active', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Experimentos
-- ---------------------------------------------------------------------------
create sequence public.experiment_code_seq start 1;

create table public.experiments (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^EXP-[0-9]{4,}$'),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  name text not null check (char_length(name) between 1 and 160),
  title text not null check (char_length(title) between 1 and 200),
  summary text check (char_length(summary) <= 600),
  description text,
  kind text not null default 'competition'
    check (kind in ('competition', 'individual_test', 'news', 'demo', 'study', 'informative')),
  category_id uuid references public.categories (id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  stage text not null default 'in_progress' check (stage in ('planned', 'in_progress', 'completed', 'cancelled')),
  experiment_date date,
  duration_label text,
  cover_url text,
  cover_alt text,
  -- Contexto e desafio
  what_was_tested text,
  motivation text,
  objective text,
  conditions text,
  -- Metodologia
  methodology text,
  rules text,
  deadline_label text,
  budget_label text,
  tools text,
  resources text,
  human_intervention text,
  execution_conditions text,
  limitations text,
  organizer_note text,
  requires_desktop boolean not null default false,
  -- [{ "platform": "instagram", "url": "https://...", "title": "..." }]
  social_links jsonb not null default '[]'::jsonb check (jsonb_typeof(social_links) = 'array'),
  related_experiment_ids uuid[] not null default '{}',
  is_featured boolean not null default false,
  published_at timestamptz,
  -- Justificativa da última alteração relevante (consumida por trigger; nunca persiste)
  change_reason text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index experiments_status_idx on public.experiments (status, published_at desc);
create index experiments_category_idx on public.experiments (category_id);
create unique index experiments_one_featured on public.experiments (is_featured) where is_featured;

-- Histórico público de alterações relevantes
create table public.experiment_changelog (
  id bigint generated always as identity primary key,
  experiment_id uuid not null references public.experiments (id) on delete cascade,
  summary text not null check (char_length(summary) between 3 and 1000),
  fields text[] not null default '{}',
  is_public boolean not null default true,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index experiment_changelog_exp_idx on public.experiment_changelog (experiment_id, created_at desc);

create table public.experiment_participants (
  id uuid primary key default gen_random_uuid(),
  experiment_id uuid not null references public.experiments (id) on delete cascade,
  model_id uuid references public.ai_models (id) on delete restrict,
  company text,
  model_name text not null check (char_length(model_name) between 1 and 120),
  model_version text,
  platform text,
  project_name text,
  description text,
  features text[] not null default '{}',
  dev_time_value numeric check (dev_time_value is null or dev_time_value >= 0),
  dev_time_unit text check (dev_time_unit in ('seconds', 'minutes', 'hours', 'days')),
  dev_time_approximate boolean not null default true,
  cost_amount numeric check (cost_amount is null or cost_amount >= 0),
  cost_currency text check (cost_currency ~ '^[A-Z]{3}$'),
  play_url text check (play_url ~ '^https://'),
  repo_url text check (repo_url ~ '^https://'),
  commit_sha text check (commit_sha ~ '^[0-9a-f]{7,40}$'),
  delivered_version text,
  delivered_at timestamptz,
  notes text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, experiment_id)
);
create index experiment_participants_exp_idx on public.experiment_participants (experiment_id, sort_order);
create index experiment_participants_model_idx on public.experiment_participants (model_id);

-- ---------------------------------------------------------------------------
-- Prompts (versões imutáveis com SHA-256)
-- ---------------------------------------------------------------------------
create sequence public.prompt_code_seq start 1;

create table public.prompts (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^PRM-[0-9]{4,}$'),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) <= 120),
  title text not null check (char_length(title) between 1 and 200),
  description text,
  category_id uuid references public.categories (id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  current_version_id uuid,
  published_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index prompts_status_idx on public.prompts (status, published_at desc);

create table public.prompt_versions (
  id uuid primary key default gen_random_uuid(),
  prompt_id uuid not null references public.prompts (id) on delete restrict,
  version integer not null check (version >= 1),
  content text not null check (char_length(content) between 1 and 500000),
  format text not null default 'text' check (format in ('text', 'markdown', 'json')),
  sha256 text not null,
  change_note text,
  source_filename text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (prompt_id, version)
);

alter table public.prompts
  add constraint prompts_current_version_fk foreign key (current_version_id)
  references public.prompt_versions (id) on delete restrict deferrable initially deferred;

create table public.prompt_models (
  prompt_id uuid not null references public.prompts (id) on delete cascade,
  model_id uuid not null references public.ai_models (id) on delete restrict,
  primary key (prompt_id, model_id)
);

-- Vincula o experimento à versão EFETIVAMENTE utilizada
create table public.experiment_prompts (
  experiment_id uuid not null references public.experiments (id) on delete cascade,
  prompt_version_id uuid not null references public.prompt_versions (id) on delete restrict,
  role text not null default 'original' check (role in ('original', 'auxiliary')),
  created_at timestamptz not null default now(),
  primary key (experiment_id, prompt_version_id)
);

-- ---------------------------------------------------------------------------
-- Materiais e evidências (inclui imagens e vídeos)
-- ---------------------------------------------------------------------------
create table public.experiment_materials (
  id uuid primary key default gen_random_uuid(),
  experiment_id uuid not null references public.experiments (id) on delete cascade,
  participant_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  description text,
  type text not null check (type in (
    'game', 'site', 'app', 'repository', 'pdf', 'document', 'spreadsheet', 'presentation',
    'report', 'image', 'video', 'zip', 'code', 'automation', 'link', 'other')),
  url text check (url ~ '^https://'),
  storage_path text check (storage_path !~ '\.\.' and storage_path ~ '^[A-Za-z0-9/_.-]+$'),
  mime_type text,
  size_bytes bigint check (size_bytes is null or (size_bytes >= 0 and size_bytes <= 52428800)),
  version text,
  supersedes_id uuid references public.experiment_materials (id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  sort_order integer not null default 0,
  published_at timestamptz,
  change_reason text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint material_has_source check (url is not null or storage_path is not null),
  constraint material_participant_same_experiment foreign key (participant_id, experiment_id)
    references public.experiment_participants (id, experiment_id) on delete cascade
);
create index experiment_materials_exp_idx on public.experiment_materials (experiment_id, status, sort_order);

-- ---------------------------------------------------------------------------
-- Votações
-- ---------------------------------------------------------------------------
create table public.polls (
  id uuid primary key default gen_random_uuid(),
  experiment_id uuid not null unique references public.experiments (id) on delete restrict,
  -- draft: não visível; scheduled: segue as datas; cancelled: encerrada sem resultado
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'cancelled')),
  opens_at timestamptz,
  closes_at timestamptz,
  results_visibility text not null default 'after_close' check (results_visibility in ('after_close', 'live')),
  rules text,
  cancelled_at timestamptz,
  cancel_reason text,
  change_reason text,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, experiment_id),
  constraint poll_dates check (opens_at is null or closes_at is null or closes_at > opens_at),
  constraint poll_scheduled_needs_dates check (status <> 'scheduled' or (opens_at is not null and closes_at is not null)),
  constraint poll_cancel_reason check (status <> 'cancelled' or (cancel_reason is not null and char_length(cancel_reason) >= 5))
);

create table public.poll_options (
  poll_id uuid not null,
  experiment_id uuid not null,
  participant_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (poll_id, participant_id),
  foreign key (poll_id, experiment_id) references public.polls (id, experiment_id) on delete cascade,
  -- impede opções de participantes de outro experimento
  foreign key (participant_id, experiment_id) references public.experiment_participants (id, experiment_id) on delete restrict
);

create table public.votes (
  id uuid primary key default gen_random_uuid(),
  poll_id uuid not null,
  participant_id uuid not null,
  user_id uuid references auth.users (id) on delete set null,
  status text not null default 'valid' check (status in ('valid', 'invalidated')),
  invalidated_at timestamptz,
  invalidation_reason text,
  created_at timestamptz not null default now(),
  -- o voto só pode apontar para uma opção válida desta votação
  foreign key (poll_id, participant_id) references public.poll_options (poll_id, participant_id) on delete restrict,
  constraint vote_invalidation_reason check (status = 'valid' or char_length(invalidation_reason) >= 5)
);
-- Um voto por conta autenticada, por votação (inclusive sob concorrência)
create unique index votes_one_per_user on public.votes (poll_id, user_id);
create index votes_poll_participant_idx on public.votes (poll_id, participant_id) where status = 'valid';
create index votes_user_idx on public.votes (user_id);

create table public.vote_moderation_events (
  id bigint generated always as identity primary key,
  vote_id uuid not null references public.votes (id) on delete cascade,
  action text not null check (action in ('invalidate', 'restore')),
  reason text not null check (char_length(reason) >= 5),
  actor_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Auditoria, analytics e configurações
-- ---------------------------------------------------------------------------
create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users (id) on delete set null,
  actor_role text,
  source text not null check (source in ('panel', 'automation', 'system')),
  action text not null,
  entity_type text not null,
  entity_id text,
  changes jsonb,
  reason text,
  created_at timestamptz not null default now()
);
create index admin_audit_logs_created_idx on public.admin_audit_logs (created_at desc);
create index admin_audit_logs_entity_idx on public.admin_audit_logs (entity_type, entity_id);

create table public.analytics_events (
  id bigint generated always as identity primary key,
  event_type text not null check (event_type in (
    'page_view', 'experiment_view', 'prompt_view', 'prompt_copy', 'prompt_download',
    'material_click', 'play_click', 'repo_click', 'share', 'vote_start', 'login_start')),
  path text check (char_length(path) <= 300),
  entity_type text check (entity_type in ('experiment', 'prompt', 'material', 'participant', 'model')),
  entity_id uuid,
  session_id text check (session_id ~ '^[A-Za-z0-9-]{8,64}$'),
  user_id uuid references auth.users (id) on delete set null,
  referrer_host text check (char_length(referrer_host) <= 120),
  utm_source text check (char_length(utm_source) <= 100),
  utm_medium text check (char_length(utm_medium) <= 100),
  utm_campaign text check (char_length(utm_campaign) <= 100),
  utm_content text check (char_length(utm_content) <= 100),
  utm_term text check (char_length(utm_term) <= 100),
  created_at timestamptz not null default now()
);
create index analytics_events_created_idx on public.analytics_events (created_at desc);
create index analytics_events_type_idx on public.analytics_events (event_type, created_at desc);
create index analytics_events_entity_idx on public.analytics_events (entity_id) where entity_id is not null;

create table public.platform_settings (
  key text primary key check (key ~ '^[a-z0-9_.]+$'),
  value jsonb not null,
  is_public boolean not null default true,
  description text,
  updated_by uuid references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
