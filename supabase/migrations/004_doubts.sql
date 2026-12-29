-- VidyaBridge Additive Migration: Doubt Commons
-- Creates public.doubts with RLS enabled (deny-all for anon/authenticated; server service_role only).
-- Does not alter any existing table or policy.

create table if not exists public.doubts (
  id text primary key,
  lesson_id text not null default 'lesson_newton_2nd',
  topic text not null,
  author_learner_id text,
  anonymous_to_classmates boolean not null default true,
  question_text text not null,
  language text not null default 'bilingual' check (language in ('en', 'te', 'bilingual')),
  same_doubt_count integer not null default 1,
  same_doubt_voter_ids text[] not null default '{}',
  answers_json jsonb not null default '[]'::jsonb,
  status text not null default 'open' check (status in ('open', 'verified', 'merged', 'hidden')),
  merged_into_id text,
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create index if not exists idx_doubts_status_created on public.doubts(status, created_at desc);
create index if not exists idx_doubts_topic on public.doubts(topic);

alter table if exists public.doubts enable row level security;
revoke all on table public.doubts from anon, authenticated;
grant all on table public.doubts to service_role;
