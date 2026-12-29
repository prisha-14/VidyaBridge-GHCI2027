-- VidyaBridge Phase 1 Idempotent Schema Sync Migration
-- Safe to run on an existing Supabase database that already applied 001_init.sql.

alter table if exists question_templates
  add column if not exists step_prompts jsonb;

alter table if exists diagnostic_sessions
  add column if not exists active_probe_question_id text references question_templates(id) on delete set null;

alter table if exists attempt_events
  add column if not exists variant_type text;

alter table if exists tutor_messages
  add column if not exists citation_labels text[] not null default '{}';

create index if not exists idx_sessions_active_resume
  on diagnostic_sessions(learner_id, lesson_id, status);
