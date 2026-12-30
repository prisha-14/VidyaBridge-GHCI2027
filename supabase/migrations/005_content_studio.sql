-- Additive migration: Dynamic Teacher Content Studio with isolated demo workspace & version history.
-- RLS enabled with deny-all public policies; accessed strictly via server-side service_role API routes.

create table if not exists public.studio_items (
  id text primary key,
  workspace_mode text not null default 'demo' check (workspace_mode in ('demo', 'production')),
  item_type text not null check (item_type in ('subject', 'chapter', 'concept', 'question', 'variant')),
  parent_id text references public.studio_items(id) on delete set null,
  subject_name text not null,
  title text not null,
  body_en text not null default '',
  body_te text not null default '',
  prerequisites jsonb not null default '[]'::jsonb,
  expected_answer text,
  validation_status text not null default 'ai_draft'
    check (validation_status in ('deterministically_verified', 'teacher_verified', 'ai_draft', 'requires_review', 'explanation_only')),
  variants jsonb not null default '[]'::jsonb,
  status text not null default 'draft' check (status in ('draft', 'approved', 'published', 'archived')),
  version integer not null default 1,
  updated_by text not null default 'Teacher',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.studio_versions (
  id text primary key,
  item_id text not null references public.studio_items(id) on delete cascade,
  version integer not null,
  status text not null,
  changes_summary text not null,
  updated_by text not null,
  snapshot jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_studio_items_workspace_status on public.studio_items(workspace_mode, status);
create index if not exists idx_studio_items_parent on public.studio_items(parent_id);
create index if not exists idx_studio_versions_item on public.studio_versions(item_id, version desc);

alter table public.studio_items enable row level security;
alter table public.studio_versions enable row level security;

revoke all on table public.studio_items from anon, authenticated;
revoke all on table public.studio_versions from anon, authenticated;
grant all on table public.studio_items to service_role;
grant all on table public.studio_versions to service_role;
