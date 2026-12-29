-- VidyaBridge Supabase Postgres + pgvector Schema Migration
-- Run this once in the Supabase SQL Editor, then execute: npm run db:seed

create extension if not exists pgcrypto with schema extensions;
create extension if not exists vector with schema extensions;

-- 1. Extensibility registries
create table if not exists subjects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title_en text not null,
  title_localized jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists language_packs (
  code text primary key,
  native_name text not null,
  english_name text not null,
  font_family text not null,
  line_height numeric(3,2) not null default 1.65,
  is_active boolean not null default true,
  review_status text not null default 'draft' check (review_status in ('draft', 'community_reviewed', 'verified'))
);

-- 2. Learners (student & teacher profiles, explicit demo vs real separation)
create table if not exists learners (
  id text primary key,
  display_name text not null,
  role text not null default 'student' check (role in ('student', 'teacher')),
  data_origin text not null default 'real_learner' check (data_origin in ('demo_persona', 'real_learner')),
  prior_school_lang text not null default 'te' check (prior_school_lang in ('te', 'en', 'bilingual', 'other')),
  preferred_support_lang text not null default 'bilingual' check (preferred_support_lang in ('te', 'en', 'bilingual')),
  accessibility_prefs jsonb not null default '{
    "fontScale": 100,
    "theme": "light",
    "highContrast": false,
    "dyslexiaSpacing": false,
    "reducedMotion": false,
    "ttsRate": 0.95,
    "captionsEnabled": true
  }'::jsonb,
  share_anonymized_consent boolean not null default false,
  created_at timestamptz not null default now()
);

-- 3. Course materials & chunked RAG passages
create table if not exists courses_materials (
  id text primary key,
  subject_id uuid references subjects(id) on delete set null,
  title text not null,
  author_attribution text not null,
  license text not null,
  source_type text not null check (source_type in ('curated_openstax', 'uploaded_pdf')),
  file_name text,
  page_count integer not null default 1,
  ingestion_status text not null default 'ready' check (ingestion_status in ('ready', 'processing', 'failed')),
  uploaded_by_learner_id text references learners(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists document_chunks (
  id text primary key,
  material_id text not null references courses_materials(id) on delete cascade,
  chapter text not null,
  section text not null,
  page_label text not null,
  heading text not null,
  content_en text not null,
  content_localized jsonb not null default '{}'::jsonb,
  concept_tags text[] not null default '{}',
  embedding vector(768),
  token_count integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_document_chunks_material on document_chunks(material_id);
create index if not exists idx_document_chunks_tags on document_chunks using gin(concept_tags);
create index if not exists idx_document_chunks_embedding on document_chunks using hnsw (embedding vector_cosine_ops);

-- 4. Lessons & bilingual glossary
create table if not exists lessons (
  id text primary key,
  material_id text not null references courses_materials(id) on delete cascade,
  slug text not null unique,
  title_en text not null,
  title_te text not null,
  summary_en text not null,
  summary_te text not null,
  chapter_ref text not null,
  concept_key text not null,
  prerequisite_keys text[] not null default '{}',
  source_chunk_ids text[] not null default '{}',
  difficulty smallint not null default 1 check (difficulty between 1 and 3),
  offline_pack_version integer not null default 1,
  created_at timestamptz not null default now()
);

create table if not exists glossary_terms (
  id text primary key,
  subject_id uuid references subjects(id) on delete set null,
  term_en text not null,
  term_te text not null,
  transliteration_te text,
  symbol text,
  unit text,
  definition_en text not null,
  definition_te text not null,
  example_en text not null,
  example_te text not null,
  source_chunk_id text references document_chunks(id) on delete set null,
  review_status text not null default 'ai_draft' check (review_status in ('ai_draft', 'native_reviewed', 'teacher_verified')),
  reviewed_by text,
  reviewed_at timestamptz
);

-- 5. Question templates & counterfactual variants
create table if not exists question_templates (
  id text primary key,
  lesson_id text not null references lessons(id) on delete cascade,
  concept_key text not null,
  question_family text not null,
  role text not null check (role in ('baseline', 'counterfactual_probe', 'reassessment', 'pre_test', 'post_test')),
  variant_type text not null check (variant_type in (
    'base_en', 'telugu_parallel', 'glossary_scaffold', 'simplified_en',
    'visual_fbd', 'step_decomposed', 'math_isolated', 'concept_contrast'
  )),
  parent_template_id text references question_templates(id) on delete set null,
  params_json jsonb not null default '{}'::jsonb,
  stem_en text not null,
  stem_localized jsonb not null default '{}'::jsonb,
  glossary_glosses jsonb not null default '[]'::jsonb,
  step_prompts jsonb,
  diagram_spec jsonb,
  options_json jsonb not null default '[]'::jsonb,
  correct_option_id text not null,
  numeric_answer numeric,
  unit text,
  verifier_status text not null default 'passed' check (verifier_status in ('passed', 'rejected', 'needs_check')),
  verifier_log jsonb not null default '[]'::jsonb,
  teacher_review_status text not null default 'unreviewed' check (teacher_review_status in ('unreviewed', 'approved', 'flagged')),
  source_chunk_id text references document_chunks(id) on delete set null,
  generation_origin text not null default 'curated' check (generation_origin in ('curated', 'gemini_live', 'offline_cache')),
  created_at timestamptz not null default now()
);

-- 6. Diagnostic sessions, attempts, interventions
create table if not exists diagnostic_sessions (
  id text primary key,
  learner_id text not null references learners(id) on delete cascade,
  lesson_id text not null references lessons(id) on delete cascade,
  mode text not null default 'practice' check (mode in ('practice', 'pre_test', 'post_test', 'demo_walkthrough')),
  data_origin text not null check (data_origin in ('demo_persona', 'real_learner')),
  status text not null default 'baseline' check (status in (
    'baseline', 'probing', 'intervention', 'reassessing', 'completed', 'needs_teacher_review'
  )),
  base_question_id text not null references question_templates(id),
  baseline_correct boolean,
  belief_state_json jsonb not null,
  diagnosis_status text not null default 'insufficient' check (diagnosis_status in (
    'insufficient', 'tentative', 'probable', 'ambiguous', 'no_barrier'
  )),
  primary_barrier text,
  secondary_barrier text,
  diagnosis_confidence numeric(5,4) not null default 0,
  evidence_summary_json jsonb not null default '[]'::jsonb,
  intervention_type text,
  reassessment_question_id text references question_templates(id) on delete set null,
  reassessment_correct boolean,
  retry_cycle integer not null default 0,
  active_probe_question_id text references question_templates(id) on delete set null,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index if not exists idx_sessions_origin on diagnostic_sessions(data_origin, started_at desc);
create index if not exists idx_sessions_learner on diagnostic_sessions(learner_id, started_at desc);
create index if not exists idx_sessions_active_resume on diagnostic_sessions(learner_id, lesson_id, status);

create table if not exists attempt_events (
  id text primary key,
  idempotency_key text not null unique,
  session_id text not null references diagnostic_sessions(id) on delete cascade,
  question_id text not null references question_templates(id),
  stage text not null check (stage in ('baseline', 'probe', 'intervention_check', 'reassessment')),
  probe_number integer,
  variant_type text,
  selected_option_id text not null,
  numeric_input numeric,
  is_correct boolean not null,
  error_signature text,
  confidence_rating smallint not null default 3 check (confidence_rating between 1 and 5),
  reasoning_text text,
  reasoning_lang text not null default 'en' check (reasoning_lang in ('en', 'te', 'mixed')),
  extracted_cues_json jsonb not null default '[]'::jsonb,
  time_spent_ms integer not null default 0,
  input_mode text not null default 'pointer' check (input_mode in ('pointer', 'keyboard', 'voice')),
  served_offline boolean not null default false,
  prior_belief_json jsonb not null,
  posterior_belief_json jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists interventions (
  id text primary key,
  session_id text not null references diagnostic_sessions(id) on delete cascade,
  barrier_type text not null,
  content_json jsonb not null,
  cited_chunk_ids text[] not null default '{}',
  generation_origin text not null check (generation_origin in ('curated', 'gemini_live', 'offline_cache')),
  completed_at timestamptz
);

-- 7. Learning DNA
create table if not exists learning_dna (
  learner_id text not null references learners(id) on delete cascade,
  dimension text not null check (dimension in ('VOCAB', 'LANG', 'CONCEPT', 'MATH', 'Q_COMP', 'VISUAL')),
  mastery_score numeric(5,2) not null default 50,
  evidence_count integer not null default 0,
  last_session_id text references diagnostic_sessions(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (learner_id, dimension)
);

-- 8. Teacher review queue & overrides
create table if not exists teacher_reviews (
  id text primary key,
  session_id text references diagnostic_sessions(id) on delete cascade,
  question_id text references question_templates(id) on delete set null,
  glossary_term_id text references glossary_terms(id) on delete set null,
  trigger_reason text not null check (trigger_reason in (
    'ambiguous_evidence', 'student_challenge', 'reassessment_failed', 'variant_check', 'glossary_check'
  )),
  student_note text,
  status text not null default 'pending' check (status in ('pending', 'resolved')),
  override_barrier text,
  teacher_note text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 9. RAG Tutor messages
create table if not exists tutor_messages (
  id text primary key,
  session_id text not null references diagnostic_sessions(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  language text not null default 'bilingual',
  cited_chunk_ids text[] not null default '{}',
  citation_labels text[] not null default '{}',
  generation_origin text not null default 'curated',
  created_at timestamptz not null default now()
);

-- 10. pgvector similarity RPC for hybrid grounded RAG retrieval
create or replace function match_document_chunks (
  query_embedding vector(768),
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
language sql stable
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
  from document_chunks dc
  where (filter_material_id is null or dc.material_id = filter_material_id)
    and dc.embedding is not null
  order by dc.embedding <=> query_embedding
  limit match_count;
$$;
