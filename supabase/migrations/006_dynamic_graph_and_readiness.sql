-- Additive migration: Dynamic canonical knowledge graph, cross-subject concept evidence,
-- and English Readiness (Level 1-5) progression.
-- RLS enabled with deny-all public policies; accessed strictly via server-side service_role API routes.

create table if not exists public.concept_nodes (
  id text primary key,
  subject_name text not null,
  topic text not null default 'General',
  label_en text not null,
  label_te text not null default '',
  explanation_en text not null default '',
  explanation_te text not null default '',
  source_ref text not null default 'Student / Teacher submitted',
  review_status text not null default 'ai_draft'
    check (review_status in ('deterministically_verified', 'teacher_verified', 'ai_draft', 'requires_review')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.concept_edges (
  id text primary key,
  source_id text not null references public.concept_nodes(id) on delete cascade,
  target_id text not null references public.concept_nodes(id) on delete cascade,
  edge_kind text not null default 'prerequisite'
    check (edge_kind in ('prerequisite', 'alternate_branch', 'related')),
  created_at timestamptz not null default now(),
  unique (source_id, target_id)
);

create table if not exists public.learner_readiness (
  learner_id text primary key,
  current_level smallint not null default 2 check (current_level between 1 and 5),
  recommended_level smallint not null default 2 check (recommended_level between 1 and 5),
  manual_override boolean not null default false,
  demonstrated_streak integer not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists public.concept_evidence (
  id text primary key,
  learner_id text not null,
  canonical_concept_id text not null,
  subject_name text not null,
  dimension text not null,
  outcome text not null check (outcome in ('pass', 'fail', 'mixed', 'uncertain')),
  is_independent boolean not null default false,
  evidence_note text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_concept_nodes_subject on public.concept_nodes(subject_name);
create index if not exists idx_concept_edges_source on public.concept_edges(source_id);
create index if not exists idx_concept_edges_target on public.concept_edges(target_id);
create index if not exists idx_concept_evidence_learner on public.concept_evidence(learner_id, created_at desc);
create index if not exists idx_concept_evidence_concept on public.concept_evidence(canonical_concept_id);

alter table public.concept_nodes enable row level security;
alter table public.concept_edges enable row level security;
alter table public.learner_readiness enable row level security;
alter table public.concept_evidence enable row level security;

revoke all on table public.concept_nodes from anon, authenticated;
revoke all on table public.concept_edges from anon, authenticated;
revoke all on table public.learner_readiness from anon, authenticated;
revoke all on table public.concept_evidence from anon, authenticated;

grant all on table public.concept_nodes to service_role;
grant all on table public.concept_edges to service_role;
grant all on table public.learner_readiness to service_role;
grant all on table public.concept_evidence to service_role;
