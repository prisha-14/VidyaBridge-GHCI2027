-- Additive migration: Server-managed dynamic diagnostic sessions & spaced revision (1d/3d/7d).
-- RLS enabled with deny-all public policies; accessed strictly via server-side service_role API routes.

create table if not exists public.dynamic_diagnose_sessions (
  id text primary key,
  learner_id text not null,
  data_origin text not null default 'real_learner' check (data_origin in ('real_learner', 'demo_persona')),
  mode text not null default 'diagnose' check (mode in ('diagnose', 'explain', 'practise')),
  status text not null default 'active' check (status in ('active', 'reassessing', 'completed', 'needs_teacher_review')),
  question_text text not null,
  subject_name text not null,
  topic text not null,
  canonical_concept_id text not null,
  adapter_id text,
  understood jsonb not null,
  variants jsonb not null default '[]'::jsonb,
  reassessment jsonb,
  baseline_attempt jsonb,
  probe_attempts jsonb not null default '[]'::jsonb,
  reassessment_attempt jsonb,
  solution_signal jsonb,
  evidence_history jsonb not null default '[]'::jsonb,
  outcome jsonb,
  teacher_review_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.revision_schedule (
  id text primary key,
  learner_id text not null,
  canonical_concept_id text not null,
  subject_name text not null,
  concept_label text not null,
  source_session_id text,
  stage text not null check (stage in ('1d', '3d', '7d')),
  due_at timestamptz not null,
  status text not null default 'pending' check (status in ('pending', 'completed_retained', 'needs_review')),
  prompt_en text not null,
  prompt_te text not null default '',
  expected_answer text not null,
  expected_unit text not null default '',
  last_submitted_answer text,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_dyn_diag_learner on public.dynamic_diagnose_sessions(learner_id, updated_at desc);
create index if not exists idx_dyn_diag_status on public.dynamic_diagnose_sessions(status, data_origin);
create index if not exists idx_rev_sched_learner_due on public.revision_schedule(learner_id, status, due_at);

alter table public.dynamic_diagnose_sessions enable row level security;
alter table public.revision_schedule enable row level security;

revoke all on table public.dynamic_diagnose_sessions from anon, authenticated;
revoke all on table public.revision_schedule from anon, authenticated;

grant all on table public.dynamic_diagnose_sessions to service_role;
grant all on table public.revision_schedule to service_role;
