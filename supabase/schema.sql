-- ============================================================================
-- VibeCheck — Supabase PostgreSQL Schema
-- AI-Powered Idea Structuring & Coding Prompt Generator
-- ============================================================================

-- Enable pgcrypto for gen_random_uuid()
create extension if not exists "pgcrypto";

-- ----------------------------------------------------------------------------
-- Helper: automatically maintain updated_at timestamps
-- ----------------------------------------------------------------------------
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. PROJECTS
-- ----------------------------------------------------------------------------
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  initial_idea text not null,
  summary text,
  status text not null default 'discovery'
    check (status in ('idea', 'discovery', 'specification', 'approved', 'prompted')),
  analysis_json jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_projects_status on public.projects (status);
create index if not exists idx_projects_updated_at on public.projects (updated_at desc);

drop trigger if exists trg_projects_updated_at on public.projects;
create trigger trg_projects_updated_at
  before update on public.projects
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 2. DISCOVERY_SESSIONS
-- ----------------------------------------------------------------------------
create table if not exists public.discovery_sessions (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null unique references public.projects (id) on delete cascade,
  current_stage text not null default 'discovery'
    check (current_stage in ('idea', 'discovery', 'specification', 'review', 'prompt', 'export')),
  progress integer not null default 0 check (progress >= 0 and progress <= 100),
  dimension_statuses jsonb not null default '{}'::jsonb,
  missing_dimensions text[] not null default '{}',
  contradictions jsonb not null default '[]'::jsonb,
  is_complete boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_discovery_sessions_project on public.discovery_sessions (project_id);

drop trigger if exists trg_discovery_sessions_updated_at on public.discovery_sessions;
create trigger trg_discovery_sessions_updated_at
  before update on public.discovery_sessions
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 3. QUESTIONS
-- ----------------------------------------------------------------------------
create table if not exists public.questions (
  id text primary key,
  project_id uuid not null references public.projects (id) on delete cascade,
  question text not null,
  category text not null,
  question_type text not null default 'text'
    check (question_type in ('text', 'textarea', 'single_choice', 'multi_choice')),
  why_it_matters text,
  suggested_answers jsonb not null default '[]'::jsonb,
  is_required boolean not null default true,
  is_follow_up boolean not null default false,
  parent_question_id text,
  sort_order integer not null default 0,
  skipped boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_questions_project on public.questions (project_id, sort_order);
create index if not exists idx_questions_category on public.questions (project_id, category);

-- ----------------------------------------------------------------------------
-- 4. ANSWERS
-- ----------------------------------------------------------------------------
create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id text not null references public.questions (id) on delete cascade,
  project_id uuid not null references public.projects (id) on delete cascade,
  answer text not null,
  evaluation_json jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (project_id, question_id)
);

create index if not exists idx_answers_project on public.answers (project_id);
create index if not exists idx_answers_question on public.answers (question_id);

drop trigger if exists trg_answers_updated_at on public.answers;
create trigger trg_answers_updated_at
  before update on public.answers
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 5. PROJECT_SPECIFICATIONS
-- ----------------------------------------------------------------------------
create table if not exists public.project_specifications (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  specification_json jsonb not null,
  completeness_score integer not null default 0 check (completeness_score >= 0 and completeness_score <= 100),
  is_approved boolean not null default false,
  version integer not null default 1 check (version >= 1),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_specs_project_version on public.project_specifications (project_id, version desc);

drop trigger if exists trg_specs_updated_at on public.project_specifications;
create trigger trg_specs_updated_at
  before update on public.project_specifications
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- 6. GENERATED_PROMPTS
-- ----------------------------------------------------------------------------
create table if not exists public.generated_prompts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  specification_version integer not null default 1,
  target_editor text not null
    check (target_editor in ('antigravity', 'cursor', 'windsurf', 'claude_code', 'copilot', 'universal')),
  prompt_content text not null,
  version integer not null default 1 check (version >= 1),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_prompts_project_version on public.generated_prompts (project_id, version desc);
create index if not exists idx_prompts_editor on public.generated_prompts (project_id, target_editor);

drop trigger if exists trg_prompts_updated_at on public.generated_prompts;
create trigger trg_prompts_updated_at
  before update on public.generated_prompts
  for each row execute function public.handle_updated_at();

-- ----------------------------------------------------------------------------
-- Security Note on Row Level Security (RLS):
-- In the default architecture, the Express backend connects with the
-- SUPABASE_SERVICE_ROLE_KEY (server-side only, never exposed to browser).
-- If you add user authentication later, enable RLS and scope rows by auth.uid().
-- ----------------------------------------------------------------------------

