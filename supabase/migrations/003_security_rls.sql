-- VidyaBridge Security Hardening & Performance Indexes Migration
-- Locks down all 14 public tables for server-only service_role access:
--   - Enables RLS on every public table (deny-all for anon/authenticated; no unrestricted public policies)
--   - Revokes direct anon/authenticated table & RPC privileges
--   - Pins search_path on match_document_chunks and marks it SECURITY INVOKER
--   - Adds hot-path / foreign-key indexes for sessions, attempts, reviews, tutor messages, and questions

-- 1. Enable RLS on all 14 public tables (intentionally no anon/authenticated policies)
alter table if exists public.subjects enable row level security;
alter table if exists public.language_packs enable row level security;
alter table if exists public.learners enable row level security;
alter table if exists public.courses_materials enable row level security;
alter table if exists public.document_chunks enable row level security;
alter table if exists public.lessons enable row level security;
alter table if exists public.glossary_terms enable row level security;
alter table if exists public.question_templates enable row level security;
alter table if exists public.diagnostic_sessions enable row level security;
alter table if exists public.attempt_events enable row level security;
alter table if exists public.interventions enable row level security;
alter table if exists public.learning_dna enable row level security;
alter table if exists public.teacher_reviews enable row level security;
alter table if exists public.tutor_messages enable row level security;

-- 2. Defense-in-depth: revoke direct Data API access from anon/authenticated
revoke all on table public.subjects from anon, authenticated;
revoke all on table public.language_packs from anon, authenticated;
revoke all on table public.learners from anon, authenticated;
revoke all on table public.courses_materials from anon, authenticated;
revoke all on table public.document_chunks from anon, authenticated;
revoke all on table public.lessons from anon, authenticated;
revoke all on table public.glossary_terms from anon, authenticated;
revoke all on table public.question_templates from anon, authenticated;
revoke all on table public.diagnostic_sessions from anon, authenticated;
revoke all on table public.attempt_events from anon, authenticated;
revoke all on table public.interventions from anon, authenticated;
revoke all on table public.learning_dna from anon, authenticated;
revoke all on table public.teacher_reviews from anon, authenticated;
revoke all on table public.tutor_messages from anon, authenticated;

-- 3. Harden match_document_chunks: SECURITY INVOKER + pinned search_path + service_role-only EXECUTE
create or replace function public.match_document_chunks (
  query_embedding extensions.vector(768),
  match_count int default 4,
  filter_material_id text default null
)
returns table (
  id text,
  material_id text,
  chapter text,
  section text,
  page_label text,
  heading text,
  content_en text,
  content_localized jsonb,
  concept_tags text[],
  similarity float
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    dc.id,
    dc.material_id,
    dc.chapter,
    dc.section,
    dc.page_label,
    dc.heading,
    dc.content_en,
    dc.content_localized,
    dc.concept_tags,
    1 - (dc.embedding <=> query_embedding) as similarity
  from public.document_chunks dc
  where (filter_material_id is null or dc.material_id = filter_material_id)
    and dc.embedding is not null
  order by dc.embedding <=> query_embedding
  limit match_count;
$$;

revoke execute on function public.match_document_chunks(extensions.vector, int, text) from public, anon, authenticated;
grant execute on function public.match_document_chunks(extensions.vector, int, text) to service_role;

-- Ensure service_role retains full access to public tables
grant all on all tables in schema public to service_role;

-- 4. Targeted foreign-key & hot-path indexes
create index if not exists idx_lessons_material on public.lessons(material_id);
create index if not exists idx_question_templates_lesson on public.question_templates(lesson_id);
create index if not exists idx_attempt_events_session on public.attempt_events(session_id, created_at);
create index if not exists idx_interventions_session on public.interventions(session_id);
create index if not exists idx_tutor_messages_session on public.tutor_messages(session_id, created_at);
create index if not exists idx_teacher_reviews_status_created on public.teacher_reviews(status, created_at desc);
create index if not exists idx_courses_materials_subject on public.courses_materials(subject_id);
create index if not exists idx_glossary_terms_subject on public.glossary_terms(subject_id);
create index if not exists idx_diagnostic_sessions_lesson on public.diagnostic_sessions(lesson_id);
create index if not exists idx_teacher_reviews_session on public.teacher_reviews(session_id);
create index if not exists idx_teacher_reviews_glossary_term on public.teacher_reviews(glossary_term_id);
create index if not exists idx_teacher_reviews_question on public.teacher_reviews(question_id);
