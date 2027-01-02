# VidyaBridge — Same Wrong Answer. Different Reasons.

**GHCI 2027 Hackathon (AnitaB.org India) · Round 2 Prototype**  
*Problem Statement 2: Accessible Learning*  
**Live Deployment:** [https://vidyabridge-chi.vercel.app](https://vidyabridge-chi.vercel.app) *(Gemini Live + Supabase Postgres/`pgvector`)*

VidyaBridge is a multilingual, GenAI-powered learning platform designed for **engineering freshmen transitioning from Telugu-medium schooling to English-medium college** — starting with **Physics (Newton’s Laws of Motion)** in **English ↔ Telugu**.

Its core innovation is the **Counterfactual Learning Diagnostic Engine**: instead of giving every student who misses a problem the same hint or blanket translation, VidyaBridge changes **one controlled factor at a time** (Telugu parallel, glossary-only scaffold, simplified English, Free-Body Diagram, step decomposition, isolated algebra, conceptual contrast) to identify *why* a learner got stuck and match the right intervention — verified deterministically by a TypeScript physics engine.

---

## Key Features Implemented

- **Counterfactual Learning Diagnostic Studio (`/learn/[lessonId]`):** Split-pane workspace pairing cited OpenStax passages (EN / తెలుగు / Side-by-side + TTS with bilingual captions) with an interactive diagnostic loop: unhinted baseline (`Q0`) → confidence & EN/TE reasoning (text or voice STT) → 2–3 controlled probes → live Bayesian belief bars → barrier-specific intervention → fresh unhinted equivalent reassessment → Before & After comparison.
- **3-Student + Guardrail Live Demo (`/compare`):** Runs **Lakshmi (Vocab)**, **Rahul (Conceptual)**, **Priya (Visualisation)**, and **Ananya (Mixed Evidence → Teacher Review)** from the exact same wrong answer (`8 m/s²`) through the **same live backend API and Bayesian engine** — zero hardcoded diagnoses.
- **Deterministic Physics Verifier (`src/lib/physics/verifier.ts`):** Pure TypeScript solver for `a = F_net / m`, SI unit normalization, distractor classification, and cross-variant invariance checks (mass, force, direction, expected answer). Rejects hallucinated AI variants automatically and exposes a collapsible Verifier Log in the UI.
- **Hybrid Source-Grounded RAG & PDF Upload (`/learn`):** Bundled **OpenStax *University Physics Vol. 1*, Ch. 5** (CC BY 4.0) with chapter/section/page citations, plus live PDF upload (`≤ 10 MB`, up to 20 pages) using **Gemini multimodal PDF ingestion** (or deterministic `unpdf` chunking locally). Slide-over RAG-grounded Tutor cites source passages and refuses off-topic prompts.
- **Interactive Interventions (not just chat):**
  - `VOCAB`: Bilingual Term Bridge (`net force ↔ ఫలిత బలం`, `friction ↔ ఘర్షణ బలం`)
  - `LANG`: Clause-by-Clause Sentence Chunker
  - `CONCEPT`: Empty vs. Loaded Cart SVG Simulator (`a = F_net / m`)
  - `VISUAL`: Interactive Free-Body Diagram Arrow Builder
  - `MATH` / `Q_COMP`: Step-by-step algebra & 4-box problem-dissection checklists
- **Learning DNA Profile (`/profile`):** Multi-dimension progress tracker with explicit sample counts (`n`), conservative updates, session history, and CSV/JSON exports.
- **Physics Playground (`/playground`):** Interactive force, friction, and mass sandbox letting learners explore `F_net = m · a` visually before or after diagnostics.
- **Doubt Commons (`/doubts`):** Bilingual community doubt-sharing space backed by Supabase (`004_doubts.sql`).
- **Diagnose My Doubt (`/diagnose`):** Conversational EN/TE/Bilingual companion (Vidya) supporting text, voice STT, photo/diagram OCR, handwritten working analysis, zoomable inline diagrams, server-side graded single-factor checks, and automatic teacher escalation.
- **Multi-Subject Question Analyser (`/ask`):** Extends VidyaBridge beyond Physics via `SubjectAdapter v2` across Physics, Electrical Engineering, Mathematics, Chemistry, Biology, and Computer Science (`?demo=live` live lesson builder).
- **Neural Bilingual Narration (`/audio-preview`, `/api/tts`):** Progressive Gemini 3.8 Flash TTS narration in Indian English, Telugu, and classroom code-switching with content-hashed caching and captions fallback.
- **Dynamic Content Studio (`/teacher`):** Versioned Subjects → Chapters → Concepts → Questions studio (`005_content_studio.sql`) with isolated Demo Workspace, version history/rollback, PDF/image import, and fail-closed `TEACHER_STUDIO_KEY` RBAC for production writes.
- **What If Lab & Teach-It-Back:** Toggle probe outcomes live inside the diagnostic engine (`WhatIfLab`) and reinforce mastery by explaining Newton’s Laws in your own words (`TeachItBack`, `/api/teach-back`).
- **Knowledge Graph (`/learn`), English Readiness & Retention (`/profile`, `/research`):** Prerequisite concept map, Level 1–5 English readiness progression (`006_dynamic_graph_and_readiness.sql`), and spaced 1d/3d/7d retention checks (`007_diagnose_sessions_and_retention.sql`).
- **Security & Abuse Protection (`src/lib/security/rate-limit.ts` + `teacher-auth.ts` + `003_security_rls.sql`):** API rate limiting, strict server-side diagnostic grading (`.strict()` rejecting spoofed `isCorrect`), timing-safe `TEACHER_STUDIO_KEY` RBAC, and Supabase Row Level Security hardening.
- **Teacher Insights & Human-in-the-Loop Review (`/teacher`):** Strict **`Real` vs `Demo` vs `Combined`** analytics filter (consent-gated for real learners), anonymized barrier chart & heatmap, Review Queue for mixed-evidence diagnoses & student challenges, Teacher Override with audit notes, AI-suggested classroom action, and native Telugu glossary verification (`ai_draft` → `native_reviewed`).
- **Accessibility (`Alt+A`):** `Noto Sans Telugu` paired with `line-height: 1.8` (no clipped *vattulu*), genuine 100%–200% text scaling on mobile, Light/Dark/High-Contrast themes, dyslexia spacing, reduced motion, skip link, keyboard shortcuts (`1–4` MCQ selection, `Alt+A`), ARIA live regions, progressive TTS/STT with honest `te-IN` OS voice detection.
- **Offline PWA Support:** Lean vanilla Service Worker (`public/sw.js`) + IndexedDB (`idb`) downloadable lesson packs (passage, glossary, verified probes, curated interventions) with idempotent reconnect sync (`/api/sync/offline`).

---

## Quick Start (Runs Immediately Without External Keys)

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

- Out of the box (no `.env.local`), VidyaBridge runs cleanly in **Local Verified Curated Mode** (clearly labeled in the UI header!) persisting sessions to `.data/vidyabridge-store.json` with zero fake LLM claims.

### Enable Live Gemini AI + Supabase Postgres (`pgvector`)

1. Copy `.env.example` to `.env.local` and fill in:
   - `GEMINI_API_KEY` (from Google AI Studio)
   - `NEXT_PUBLIC_SUPABASE_URL` & `SUPABASE_SERVICE_ROLE_KEY` (from Supabase)
2. Run all migrations in order in the Supabase SQL Editor:
   - [`supabase/migrations/001_init.sql`](supabase/migrations/001_init.sql)
   - [`supabase/migrations/002_phase1_schema_sync.sql`](supabase/migrations/002_phase1_schema_sync.sql)
   - [`supabase/migrations/003_security_rls.sql`](supabase/migrations/003_security_rls.sql)
   - [`supabase/migrations/004_doubts.sql`](supabase/migrations/004_doubts.sql)
   - [`supabase/migrations/005_content_studio.sql`](supabase/migrations/005_content_studio.sql)
   - [`supabase/migrations/006_dynamic_graph_and_readiness.sql`](supabase/migrations/006_dynamic_graph_and_readiness.sql)
   - [`supabase/migrations/007_diagnose_sessions_and_retention.sql`](supabase/migrations/007_diagnose_sessions_and_retention.sql)
3. Seed the OpenStax Ch. 5 corpus (generates Gemini embeddings automatically when `GEMINI_API_KEY` is set):
   ```bash
   npm run db:seed
   ```
4. Restart `npm run dev`. The UI switches automatically to **Gemini Live + Supabase `pgvector`**.

---

## Verification Commands

```bash
npm test            # 48 Vitest checks across 8 suites (verifier, diagnostic, TTS, subjects, UX, API, validity)
npm run typecheck   # Strict TypeScript check
npm run lint        # ESLint check
npm run build       # Production Next.js build
```

---

## Deployment (Vercel + Supabase)

1. Push this repository to GitHub (`.env.local` and `.data/` are gitignored).
2. Import the repo into Vercel (single Next.js project — no separate backend server needed).
3. Add `GEMINI_API_KEY`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and optionally `TEACHER_STUDIO_KEY` (protects production Content Studio writes, real-learner review overrides, glossary sign-offs, and doubt moderation) as Vercel environment variables.
4. Deploy. Run migrations `001`–`007` in `supabase/migrations/` + `npm run db:seed` against your production Supabase project.

---

## Honest Scope, Attribution & Evidence Distinction

- **Demo Walkthrough Scenarios** (`data_origin = "demo_persona"`): Simulated response patterns for Lakshmi, Rahul, Priya, and Ananya running through the real diagnostic engine to illustrate counterfactual separation.
- **Real Learner Sessions** (`data_origin = "real_learner"`): Actual learner attempts, isolated from Demo Walkthrough metrics in `/teacher` and gated by learner sharing consent.
- **Proposed Pilot Targets (not achieved results):** Our Round 1 submission proposed a 2-week pilot with 20–30 students targeting 80% agreement with teacher assessments and +15 pp comprehension gain. These remain **future targets** until tested with learners.
- **Course Material Attribution:** Curated passages and conceptual scope adapted from OpenStax *University Physics Volume 1*, Chapter 5 (*Newton’s Laws of Motion*), Moebs, Ling, & Sanny, Rice University (**CC BY 4.0**).
- **Telugu Terminology Review:** All initial Telugu glossary entries are explicitly tagged `ai_draft` and should be verified by a fluent Telugu speaker via `/teacher`.

See [`PROJECT_PLAN.md`](PROJECT_PLAN.md) for the complete architecture, verified Bayesian worked traces, database design, and hackathon strategy.
