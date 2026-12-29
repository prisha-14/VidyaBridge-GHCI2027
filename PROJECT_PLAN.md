# VidyaBridge — GHCI 2027 Round 2 Prototype Plan

> **Phase 1 deliverable** — Architecture, product strategy, diagnostic algorithm, schema, API contracts, design system, and deadline-realistic roadmap. No application code has been written yet.

| Field | Detail |
| --- | --- |
| Competition | [GHCI 2027 Hackathon](https://ghci.anitabindia.org/) — AnitaB.org India (Shortlisted for Round 2) |
| Problem Statement | Problem Statement 2 — Accessible Learning (*Social / Accessibility · Medium–Hard*) |
| Timeline | Today: **Dec 27, 2026** · Prototype build ends & Submission window: **Jan 1–3, 2027** (**~5–7 days total**) |
| Required Deliverables | (1) PPT Deck, (2) 3–5 min MP4 Demo Video (≤ 100 MB), (3) Code Repository Link |
| Primary Learner Group | Engineering freshmen transitioning from **Telugu-medium schooling to English-medium college** |
| Initial Scope | Languages: **English ↔ Telugu** · Subject: **Physics** · Topic: **Newton’s Laws of Motion** |
| Source Material | **OpenStax *University Physics Vol. 1*, Ch. 5: Newton’s Laws of Motion** (CC BY 4.0, real citations) + user-uploaded PDFs |
| Core Innovation | **Counterfactual Learning Diagnostic Engine** (*Same Wrong Answer. Different Reasons.*) |

---

## 1. Source Document Synthesis & Strategic Alignment

Reviewed all three workspace documents completely:
- [Problem-Statement-02-Accessible-Learning.md](file:///Users/siddharthpatel/Desktop/GHCI_Submission/Problem-Statement-02-Accessible-Learning.md)
- [VidyaBridge-Submission.md](file:///Users/siddharthpatel/Desktop/GHCI_Submission/VidyaBridge-Submission.md)
- [GHCI-2027-VidyaBridge-Prototype-Instructions.md](file:///Users/siddharthpatel/Desktop/GHCI_Submission/GHCI-2027-VidyaBridge-Prototype-Instructions.md)

The repository currently contains only these three Markdown files (no git history or code yet).

### Core Criteria Judges Will Score Against
The problem statement explicitly defines what a strong entry shows:
1. **One named learner group and one real barrier** → Telugu-medium-educated engineering students facing hidden English language/vocabulary/representation barriers masked as "wrong physics answers".
2. **Real course material in at least one Indian language** → Real, legally redistributable OpenStax University Physics Ch. 5 passages (title, chapter, section, page cited) paired with Telugu equivalents and user PDF upload.
3. **Measurable before-and-after on comprehension or access** → Baseline unhinted English attempt → diagnostic probes → barrier-matched intervention → fresh unhinted equivalent English reassessment (+ optional 3-item Pre/Post Check for real pilot learners).
4. **Submission integrity** → Never present proposed Round 1 pilot targets (`80% teacher agreement`, `+15 pp gain`, `20–30 students`) as achieved results. Strictly separate `Demo Walkthroughs`, `Pilot Targets`, and `Real Learner Results`.

---

## 2. Critical Judge’s Review: Gaps, Weak Assumptions & Differentiators

Thinking independently as a hackathon judge and systems architect, here are the weak assumptions in the Round 1 proposal that we **must challenge and fix** before writing code:

| Area | Weak Assumption / Risk | Decision & Better Alternative |
| --- | --- | --- |
| **Backend Topology** | Running **FastAPI + Next.js + Supabase + Vector DB** across Vercel + Render doubles failure points, creates CORS/schema drift, and risks **Render free-tier cold-start delays (30–50 s)** right during judging. | **Single-runtime Next.js (App Router, TypeScript)** with Route Handlers + Server Actions + **Supabase Postgres (`pgvector`)**. Zero cold-sleep second service, shared Zod schemas end-to-end, faster solo build. |
| **PDF Parsing** | Building a Python `PyPDF2`/`pdfplumber` pipeline mangles `F = ma`, vectors, subscripts, and diagrams. | Use **Gemini 2.5 Flash multimodal PDF input** to extract structured sections, equations, key terms, and page labels directly, backed by deterministic chunking and size/page limits (≤ 10 MB, ≤ 20 pages). |
| **Single-Answer Diagnosis** | Round 1 implies jumping from "Lakshmi got it wrong" to a barrier label. Educators reject single-attempt labeling as guesswork. | Implement a **multi-probe Bayesian belief engine** over 6 barrier hypotheses. Hard gate: **minimum 2 controlled probes** before even `TENTATIVE` diagnosis; mixed/low-margin evidence routes automatically to **Teacher Review**. |
| **LLM-Only Physics & Grading** | Letting an LLM invent numbers and verify answers causes hallucinated solutions (e.g., `20 / 5 = 5`). | **Neuro-symbolic split:** Gemini generates prose, translations, structured variants, and cues; a **pure TypeScript Physics Verifier** checks `F_net`, `a = F_net / m`, SI units, vector signs, numeric distractors, and cross-variant invariance. Failed variants are rejected and retried automatically. |
| **Demo Authenticity** | Hardcoding "Lakshmi = Vocab, Rahul = Concept, Priya = Visual" feels scripted and violates anti-fake requirements. | Run **every persona and every live student through the exact same diagnostic engine**. Pre-populated Scenario Walkthroughs are labeled `Demo Walkthrough (Simulated Responses · Live Engine)` and isolated via `data_origin` from real learner analytics. Judges can also type any custom wrong answer/reasoning and watch the engine adapt live. |
| **Telugu Translation Quality** | Literal MT produces awkward Sanskritized Telugu instead of standard AP/TS Intermediate textbook terms. | Constrain Gemini prompts with a **curated bilingual Physics glossary** (e.g., *net force* → `ఫలిత బలం`, *friction* → `ఘర్షణ బలం`, *acceleration* → `త్వరణం`, *inertia* → `జడత్వం`). Mark every term honestly with `ai_draft` vs `native_reviewed` until checked by a fluent Telugu speaker. |
| **Offline PWA Bundler Bugs** | `next-pwa` / `serwist` frequently break with newer Next.js Turbopack builds right before deadlines. | Write a lean, dependency-free **vanilla Service Worker (`public/sw.js`) + IndexedDB (`idb`)** lesson-pack store with idempotent reconnect sync. |
| **Voice (TTS/STT) Reliability** | Chrome/macOS/Linux often lack installed `te-IN` OS voices, causing silent/broken speaker buttons. | **Progressive Audio:** detect available `te-IN`/`en-IN` voices at runtime; transparently show when native Telugu TTS is unavailable on the device rather than faking playback; always provide bilingual captions/transcripts and keyboard/text fallback for STT. |
| **Copyright Safety** | Committing scanned commercial/NCERT textbook PDFs to a public GitHub repo creates copyright exposure. | Bundle **OpenStax *University Physics Vol. 1*, Ch. 5** (**CC BY 4.0**, properly attributed) as the default curated course material. Support live upload of any user PDF locally. |
| **Login Wall Friction** | Forcing judges to sign up and verify email kills demo momentum. | **No login wall** for the prototype: lightweight Guest/Learner Profile picker + Onboarding + Role switch (`Student` / `Teacher`), with clear documentation of how Supabase Auth maps in production. |

### What Will Make VidyaBridge Stand Out
1. **Experimental isolation of `VOCAB` vs `LANG`** — Most multilingual tutors dump full Telugu translation immediately. VidyaBridge runs *one-factor-at-a-time* probes: `TELUGU_PARALLEL` separates language from physics/math, then `GLOSSARY_SCAFFOLD` (exact English + inline Telugu gloss of 2 terms only) cleanly separates **technical vocabulary gaps** from **sentence comprehension barriers**.
2. **Deterministic Physics Guardrail Inspector** — Judges can toggle "Verifier Log" on any generated variant to see automated checks pass (`Mass: 5 kg ✓`, `Push: 30 N → ✓`, `Friction: 10 N ← ✓`, `Answer invariant: 4 m/s² ✓`, `Units: m/s² ✓`).
3. **Interactive Visual & Conceptual Interventions** — Not just walls of AI chat! Priya drags/toggles **Force Arrows** on an SVG Free-Body Diagram; Rahul compares an **Empty 5 kg Cart vs Loaded 10 kg Cart** with live physics sliders; Lakshmi gets a **Bilingual Term Bridge**; Syntax learners get **Clause-by-Clause Sentence Chunking**.
4. **Honest Epistemic Humility** — Mixed evidence → `Needs Teacher Review` (never fakes certainty). Failed reassessment → lowers confidence and re-probes prerequisites (never fakes mastery). Demo vs Real data strictly separated.

---

## 3. Recommended Technology Stack

| Layer | Choice | Rationale vs. Alternatives |
| --- | --- | --- |
| **Framework** | **Next.js 15 (App Router) + TypeScript (strict)** | Unified frontend + API layer, fast Vercel deploy, zero CORS, shared Zod types |
| **UI & Styling** | **Tailwind CSS + shadcn/ui (Radix) + Lucide + Framer Motion + KaTeX** | Accessible Radix primitives (keyboard, focus traps, ARIA), crisp math typesetting, reduced-motion aware animations |
| **Charts** | **Recharts** | Responsive, themeable posterior evolution, Learning DNA radar/bars, teacher barrier distribution |
| **Backend API** | **Next.js Route Handlers (`src/app/api/**`) + Server Actions** | Replaces separate FastAPI service; eliminates Render cold starts and duplicate Python/TS data models |
| **Database & RAG** | **Supabase Postgres + `pgvector`** (SQL migrations in `supabase/migrations/`) | Persistent across Vercel serverless; hybrid vector + metadata (`chapter`, `page`, `concept_tag`) search; no extra Pinecone/Chroma service |
| **GenAI SDK** | **`@google/genai` — Gemini 2.5 Flash** (+ current Gemini embedding model, verified during Phase 2 setup) | Structured JSON outputs matching Zod schemas, strong Telugu support, **native multimodal PDF ingestion** for equations & diagrams, low latency & cost |
| **Deterministic Engine** | **Pure TypeScript (`src/lib/physics/`, `src/lib/diagnostic/`) + Vitest** | Zero hallucinated math, provable invariance checks, fast CLI test suite (`npm test`) |
| **Offline Layer** | **Vanilla Service Worker (`public/sw.js`) + IndexedDB (`idb`)** | Real offline lesson/quiz/glossary access on low-end phones without bundler-plugin instability |
| **Speech / A11y** | **Web Speech API (`speechSynthesis` + `SpeechRecognition`)** + honest voice detection | Zero external billing dependency; degrades gracefully with full captions & text input |
| **Hosting** | **Vercel** (app + API) + **Supabase Cloud** (DB + pgvector) | Free/low-cost, fast global CDN, single repo deployment, easy judge access |

> **Graceful Degradation (No Broken Demo):** If `GEMINI_API_KEY` is missing or hits rate limit, or the user disconnects, the app serves **pre-verified cached lesson/probe artifacts** with an unmistakable amber provenance badge (`Cached Snapshot` / `Offline Mode`) — never silently masquerading cached content as live AI. Note: live deployed Vercel URL uses active Supabase + Gemini; README also documents 3-step local setup (`env`, `migrate`, `seed`).

---

## 4. MVP Scope & Module Prioritization

Consolidated from 12 proposed modules into a tight, high-depth architecture built around one centerpiece experience.

### Module Evaluation Matrix

| Proposed Module | Priority | Consolidation / Scope Decision |
| --- | --- | --- |
| **Diagnostic Assessment Engine** | **P0 — Must Have** | Core IP. Full Bayesian multi-probe loop + physics verifier + re-diagnosis loop. |
| **Learning Workspace (Studio)** | **P0 — Must Have** | Visual centerpiece (`/learn/[lessonId]`): split passage/evidence + interactive tasks. |
| **Course Material Upload (PDF)** | **P0 — Must Have** | Preloaded OpenStax Ch. 5 + real PDF upload (≤ 10 MB, ≤ 20 pages) via Gemini multimodal. |
| **3-Student Comparison Showcase** | **P0 — Must Have** | `/compare`: Lakshmi, Rahul, Priya + Mixed Case running live engine from same `8 m/s²` wrong answer. |
| **Landing Page** | **P0 — Must Have** | Clean editorial hero + 3-student interactive teaser + immediate launch CTAs. |
| **Student Onboarding** | **P0 — Must Have** | Compact 1-screen setup (skip-able!), language background, A11y prefs, teacher-share consent. |
| **Accessibility Settings** | **P0 — Must Have** | Global `Alt+A` drawer: Noto Sans Telugu, 100–150% font scale, high contrast, dyslexia spacing, reduced motion, TTS/STT, keyboard nav, ARIA live. |
| **Bilingual Glossary** | **P0 — Must Have** | Embedded tab in `/learn` + popover inside Studio; cited, searchable, `ai_draft` / `native_reviewed` status, offline-cached. |
| **Offline Learning** | **P0 — Must Have** | Downloadable Newton's Laws pack via Service Worker + `idb`, offline indicator, idempotent attempt sync. |
| **Learning DNA & Analytics** | **P0 — Must Have** | `/profile`: 6-dimension profile with explicit `n` sample counts, history, before/after cards, challenge diagnosis, CSV/JSON export. |
| **Student Dashboard** | **P0 (merged)** | Merged into `/learn` Hub (resume session, lesson packs, upload PDF, glossary, pre/post check) — avoids redundant empty dashboard. |
| **Teacher Dashboard** | **P1 — Should Have** | `/teacher`: `Real` vs `Demo` data toggle, anonymized barrier chart, Review Queue (ambiguous + challenged + variant checks), Override action, AI classroom action suggestion, glossary native-review toggle. |
| **Personalised AI Tutor (RAG)** | **P1 — Should Have** | Slide-over drawer in Studio; passage-cited answers in EN/TE; refuses out-of-scope queries. |
| **3-Item Pre/Post Check** | **P1 — Should Have** | Equivalent 3-question Pre-Test & 3-question Post-Test for measurable real-learner gain (`X/3 → Y/3`). |
| **Multi-Language / Multi-Subject Packs** | **P2 — Optional** | Schema/registry built now (`language_packs`, `subjects`, `concept_packs`); content ships EN+TE / Physics / Newton's Laws only. |
| **Full Auth / Multi-Class Rosters** | **P2 — Optional** | Skip OAuth wall for hackathon judging; keep learner/teacher switcher + document production Supabase Auth mapping. |
| **Cloud Neural TTS (`te-IN` fallback)** | **P2 — Optional** | Nice-to-have if spare time on Day 4; otherwise honest browser voice detection + bilingual transcripts. |

---

## 5. Complete User Journeys & 4-Minute Demo Plan

### Primary Student Journey (11 Steps)
1. **Onboarding** → Select schooling background (`Telugu medium`), preferred support (`Bilingual EN + TE`), font/contrast preferences, optional anonymized teacher-sharing consent.
2. **Select or Upload Course Material** → Choose curated OpenStax Ch. 5 lesson (or upload a PDF — watch live extraction, chunking, page citation mapping, and suggested glossary extraction).
3. **Read / Listen to Source Passage** → View cited textbook passage (`Ch. 5, §5.3, p. 201`), toggle English/Telugu/Side-by-side, read aloud with captions.
4. **Baseline Assessment (`Q0`)** → Answer unhinted English problem (`5 kg, 30 N right, 10 N left → a = ?`), rate confidence (`1–5`), optionally explain reasoning in English or Telugu (typed or voice STT).
5. **Wrong-Answer Detection (No Premature Label)** → Error signature extracted (weak prior nudge only); status stays `Collecting Evidence (0/2+ probes)`.
6. **Controlled Counterfactual Probes (2–3 max)** → Engine picks highest Expected Information Gain single-factor variant (`TELUGU_PARALLEL`, `GLOSSARY_SCAFFOLD`, `SIMPLIFIED_ENGLISH`, `VISUAL_FBD`, `STEP_DECOMPOSED`, `MATH_ISOLATED`, `CONCEPT_CONTRAST`); deterministic verifier confirms numeric/unit invariants.
7. **Transparent Barrier Hypothesis** → Reaches `PROBABLE`, `TENTATIVE`, or `AMBIGUOUS_TEACHER_REVIEW` with plain-language observable evidence (citing student answers — zero hidden model chain-of-thought!). Student may click **"Disagree / Challenge"**.
8. **Personalised Source-Grounded Intervention** → Tailored interactive learning module matched to barrier + exact textbook citation.
9. **Fresh Independent Reassessment (`Q_post`)** → Unhinted English exam-style problem with **fresh numbers** (e.g., `8 kg, 50 N right, 18 N left → a = 4 m/s²`, generated + deterministically verified). *If wrong → re-opens diagnosis, lowers confidence, checks prerequisite / secondary barrier, or queues teacher review!*
10. **Before-and-After Comprehension Comparison** → Side-by-side view: Baseline (`0/1`, error, confidence) → Evidence Trail (probes + posterior chart) → Support Used → Independent Reassessment (`1/1`, fresh numbers, no hints, confidence delta).
11. **Learning DNA Update & Optional Offline Sync** → Persists updated 6-dimension scores with sample count `n`. Works seamlessly if disconnected; syncs idempotently on reconnect.

### 4-Minute Video / Judging Demo Flow (`3–5 min MP4`)
| Time | Screen | Narrative Hook |
| --- | --- | --- |
| `0:00–0:35` | `/` → `/compare` | *"Three engineering students answer the exact same Newton's 2nd Law question wrong: `8 m/s²`. All get zero. Should they get the same lesson?"* Show OpenStax Ch. 5 source citation. |
| `0:35–1:45` | `/compare` / Studio (Lakshmi) | Run **Lakshmi** live: baseline `8 m/s²` + Telugu reasoning → `TELUGU_PARALLEL` (passes!) → `GLOSSARY_SCAFFOLD` (passes!) → `VOCAB: 83.1%`. Highlight Verifier Log checking numeric invariance. |
| `1:45–2:30` | `/compare` (Rahul & Priya) | Contrast **Rahul** (fails Telugu & Diagram, fails `CONCEPT_CONTRAST` → `CONCEPT: 87.5%` → Empty vs Loaded Cart sim) and **Priya** (fails Telugu, passes `VISUAL_FBD` → `VISUAL: 71.5%` → Force-Arrow Builder). Mention Mixed-Evidence → Teacher Review guardrail. |
| `2:30–3:15` | `/learn/[lessonId]` | Back to Lakshmi: **Bilingual Term Bridge** intervention citing `[OpenStax Ch. 5, §5.3]` → fresh unhinted English problem (`8 kg, 50 N, 18 N`) solved independently → **Before/After card** & **Learning DNA** update. |
| `3:15–3:50` | Offline DevTools toggle + `/profile` + `/teacher` | Toggle **Offline**, reload lesson + glossary + quiz from IndexedDB. Show **Accessibility** (`130%` text + high contrast + Noto Sans Telugu). Quick look at `/teacher` showing **Demo vs Real** data filter, Review Queue, and honest reporting of what was actually tested. |

---

## 6. Page Hierarchy & Navigation

Top navigation stays minimal (**5 links + A11y button + Offline pill**):

```text
/                         Landing — editorial thesis, 3-student teaser, scope honesty note
├── /onboarding           Compact 1-screen setup (skip-able; role, language, A11y, consent)
├── /learn                Learning Hub — OpenStax lessons, Offline packs, PDF upload,
│   │                     Bilingual Glossary tab, 3-item Pre/Post Check launcher
│   └── /learn/[lessonId] Diagnostic Learning Studio (VISUAL CENTERPIECE)
│                         ├─ Left Pane: Source Passage (EN/TE/Side-by-side + TTS)
│                         │             ⇄ Evidence & Belief Drawer (posteriors + Verifier Log)
│                         ├─ Right Pane: Q0 → Probes → Intervention → Q_post → Before/After
│                         └─ Slide-over: RAG-Grounded Bilingual Tutor Drawer
├── /compare              3-Student Counterfactual Showcase (Lakshmi · Rahul · Priya · Mixed)
├── /profile              Learning DNA (6 dims w/ n counts), Session History, Export CSV/JSON
└── /teacher              Teacher Insights (Real vs Demo filter), Review Queue & Override,
                          AI Classroom Action, Native Telugu Glossary Verification Toggle

Global Overlay (Alt+A):   Accessibility Drawer (Font Scale, Contrast, Dyslexia Spacing,
                          Reduced Motion, Voice Rate, Captions, Language, Offline Status)
```

Mobile (down to `360 px`): Split panes collapse cleanly into an accessible segmented tab bar (`Task` / `Passage` / `Evidence`) with sticky bottom submit action and ≥ 44 px tap targets.

---

## 7. System Architecture

```mermaid
flowchart LR
    subgraph Client["Next.js Client + Offline PWA"]
        UI["Studio · Compare · Teacher UI\n(React + Radix + KaTeX + SVG Sims)"]
        A11Y["A11y Layer & Web Speech API\n(Noto Sans Telugu · TTS/STT · Live ARIA)"]
        OFF["Service Worker (sw.js)\n+ IndexedDB (idb) Lesson Packs"]
    end

    subgraph Server["Next.js App Router API (TypeScript)"]
        API["Zod-Validated Route Handlers"]
        DIAG["Counterfactual Diagnostic Engine\n(Bayesian Log-Odds + EIG Selector)"]
        PHYS["Deterministic Physics Verifier\n(F_net, a=F/m, Units, Invariants)"]
        RAG["Hybrid Grounded Retriever\n(pgvector + Chapter/Page Metadata)"]
        AI["Gemini 2.5 Flash Adapter\n(Structured JSON + Multimodal PDF)"]
    end

    subgraph Data["Supabase Postgres"]
        DB["Relational Tables\n(learners, sessions, attempts, dna, reviews)"]
        VEC["document_chunks\n(vector(768) + concept_tags)"]
        REG["Extensible Registries\n(language_packs · subjects · glossary)"]
    end

    UI <--> API
    UI <--> A11Y
    UI <--> OFF
    OFF -. "idempotent sync on reconnect" .-> API
    API --> DIAG
    API --> PHYS
    API --> RAG
    API --> AI
    AI -->|"generated variant / JSON"| PHYS
    PHYS -->|"reject & retry on mismatch"| AI
    DIAG <--> DB
    RAG <--> VEC
    API <--> REG
```

### Extensibility Architecture (Future Languages & Subjects)
- Adding **Hindi (`hi`)** or **Tamil (`ta`)** requires only: (1) adding a row in `language_packs` with font family + line-height metadata, (2) populating `glossary_terms` localized columns, and (3) enabling the language prompt adapter — zero diagnostic engine code changes.
- Adding **Ohm’s Law / Kinematics** requires only: (1) registering a `concept_pack` formula solver + distractor signatures in `src/lib/physics/solvers/` (registry pattern), and (2) uploading/seeding the source chapter.

---

## 8. Counterfactual Learning Diagnostic Engine (Algorithm & Verified Traces)

### Six Barrier Hypotheses
1. `VOCAB` — **Technical Vocabulary Gap** (missing English↔Telugu mapping for domain terms: *net force*, *friction*, *inertia*)
2. `LANG` — **Language Comprehension Barrier** (understands terms/math, fails complex English syntax, passive voice, multi-clause phrasing)
3. `CONCEPT` — **Conceptual Misunderstanding** (flawed physics mental model: e.g., opposing forces add, heavier accelerates faster)
4. `MATH` — **Mathematical Prerequisite Gap** (understands setup, fails arithmetic, rearranging `a = F/m`, signs, or SI units)
5. `Q_COMP` — **Question Comprehension Difficulty** (misreads target quantity, stops at `F_net = 20 N`, omits a given constraint)
6. `VISUAL` — **Presentation / Visualisation Difficulty** (struggles mentally mapping prose directions to vectors; solves immediately with an FBD)

### Controlled One-Factor-at-a-Time Probe Suite
Every probe changes **exactly one dimension** while preserving numeric values, SI units, vector directions, and expected answer (enforced by `src/lib/physics/verifier.ts` — except `CONCEPT_CONTRAST` / `MATH_ISOLATED`, which intentionally strip prose/numbers to isolate physics intuition or algebra):

| Probe ID | Controlled Change | What Passing Proves |
| --- | --- | --- |
| `TELUGU_PARALLEL` | Full AP/TS-idiomatic Telugu rewrite; numbers/units/logic unchanged | Barrier is linguistic (`LANG`/`VOCAB`), not physics/math |
| `GLOSSARY_SCAFFOLD` | Exact original English + inline Telugu glosses for 1–3 key terms only | Barrier is specifically `VOCAB`, not English sentence syntax |
| `SIMPLIFIED_ENGLISH` | Short active-voice plain English; technical terms intact | Barrier is `LANG` syntax load rather than `VOCAB` |
| `VISUAL_FBD` | Exact original English + SVG Free-Body Diagram (`30 N →`, `← 10 N`, `5 kg`), zero formula hints | Barrier is `VISUAL` spatialization |
| `STEP_DECOMPOSED` | Split into "1. What is asked? 2. What is the unit/step?" without translating/drawing | Barrier is `Q_COMP` planning |
| `MATH_ISOLATED` | Pure algebra twin: *"Solve for `a`: `F = 30 − 10`, `F = 5 × a`"* | Checks `MATH` independently of physics text |
| `CONCEPT_CONTRAST` | Qualitative Newton's 2nd Law probe: *"Same 20 N net force pushes 5 kg vs 10 kg cart — which accelerates faster?"* | Directly probes `CONCEPT` mental model |

### Deterministic Belief Update & Anti-Bias Guardrails
Session prior starts **strictly uniform** (`16.7%` per barrier — past Learning DNA never locks a student into a label!). On baseline attempt `Q0`, error-signature matching applies only a **weak prior nudge** (plus an optional Gemini-extracted cue from explicit student reasoning text, capped at `×1.4` so noisy NLP cannot override test evidence). Each subsequent probe updates posteriors via Bayes' rule:

$$P(H_b \mid e_{1..t}) = \frac{P(H_b \mid e_{1..t-1}) \cdot L(o_t \mid p_t, H_b)}{\sum_{k=1}^{6} P(H_k \mid e_{1..t-1}) \cdot L(o_t \mid p_t, H_k)}$$

**Probe Selection:** Greedy **Expected Information Gain (EIG)** picks the unused probe that minimizes expected Shannon entropy of the posterior (tie-broken for regional-medium baseline efficiency, e.g. `TELUGU_PARALLEL` first).

**Stopping & Confidence Gates (Transparent heuristic likelihoods — labeled for pilot calibration):**
- `COLLECTING`: `probes_completed < 2` OR (`probes_completed < 3` AND `top_posterior < 0.65`) → continue probing.
- `PROBABLE`: `probes_completed ≥ 2` AND `top_posterior ≥ 0.65` AND `margin(top1 − top2) ≥ 0.18`.
- `TENTATIVE`: `probes_completed ≥ 2` AND `0.45 ≤ top_posterior < 0.65` AND `margin ≥ 0.12` (framed as *"Likely barrier — moderate confidence"*).
- `AMBIGUOUS_TEACHER_REVIEW`: `probes_completed ≥ 3` AND (`top_posterior < 0.45` OR `margin < 0.12` OR conflicting pattern) → **No forced single label**; inserts a real row in `teacher_reviews` (`pending`).

### Verified Worked Traces (All Pick the Same Wrong Answer: `8 m/s²`!)
Base problem (`Q0`): *"A 5 kg cart is pushed with a force of 30 N to the right. Friction acts with 10 N to the left. What is the cart’s acceleration?"* (Correct: `4 m/s²`. Distractor `8 m/s²` = `(30 + 10) / 5`.)

All four traces below use the **exact same likelihood matrix** (verified numerically via Node):
- `telugu_pass`: `[V:3.0, L:3.0, C:0.25, M:0.25, Q:0.6, Vis:0.8]`
- `telugu_fail`: `[V:0.2, L:0.2, C:1.8, M:1.8, Q:1.4, Vis:1.5]`
- `gloss_pass`: `[V:4.0, L:0.7, C:0.3, M:0.3, Q:0.5, Vis:0.6]`
- `visual_pass`: `[V:0.6, L:0.6, C:0.25, M:0.25, Q:1.3, Vis:4.0]`
- `visual_fail`: `[V:1.0, L:1.0, C:1.8, M:1.6, Q:1.2, Vis:0.15]`
- `concept_fail`: `[V:0.5, L:0.5, C:4.5, M:0.6, Q:0.6, Vis:0.5]`
- Weak `added_friction` nudge: `[V:1.0, L:1.1, C:1.4, M:0.9, Q:1.0, Vis:1.3]` · Optional explicit vocab cue: `V×1.4`

| Persona / Case | Step 0 (`Q0 = 8 m/s²`) | Probe 1 | Probe 2 | Probe 3 | Outcome State |
| --- | --- | --- | --- | --- | --- |
| **Lakshmi** (*Vocab*) | `V:19.7% · C:19.7% · Vis:18.3%` *(+ explicit "net force" cue)* | `TELUGU_PARALLEL` **Pass** → `V:43.2% · L:34.0% · C:3.6%` | `GLOSSARY_SCAFFOLD` **Pass** → **`V:83.1%`** · `L:11.4%` | — *(stopped at 2)* | **`PROBABLE: VOCAB`** → Bilingual Term Bridge |
| **Rahul** (*Concept*) | `C:20.9% · Vis:19.4% · L:16.4%` | `TELUGU_PARALLEL` **Fail** (`8`) → `C:31.9% · Vis:24.7% · V:2.5%` | `VISUAL_FBD` **Fail** (`8`) → `C:47.6% · M:27.2% · Vis:3.1%` | `CONCEPT_CONTRAST` **Fail** → **`C:87.5%`** · `M:6.7%` | **`PROBABLE: CONCEPT`** → Empty vs Loaded Cart Sim |
| **Priya** (*Visual*) | `C:20.9% · Vis:19.4% · L:16.4%` | `TELUGU_PARALLEL` **Fail** (`8`) → `C:31.9% · Vis:24.7% · V:2.5%` | `VISUAL_FBD` **Pass** → **`Vis:71.5%`** · `Q:16.7%` | — *(stopped at 2)* | **`PROBABLE: VISUAL`** → Interactive Force-Arrow Builder |
| **Mixed Case** (*Guardrail*) | `C:20.9% · Vis:19.4% · L:16.4%` | `TELUGU_PARALLEL` **Pass** → `L:38.8% · V:35.2% · C:4.1%` | `VISUAL_FBD` **Fail** → `L:40.4% · V:36.7% · C:7.7%` | `CONCEPT_CONTRAST` **Fail** → **`C:42.2% · L:24.6% · V:22.4%`** | **`AMBIGUOUS_TEACHER_REVIEW`** → Queued in `/teacher` |

### Failure & Re-Diagnosis Loop
If a learner gets the fresh unhinted reassessment (`Q_post`) **wrong**:
1. Never mark the session mastered.
2. Increment `retry_cycle` (cap at 2 auto-retries before routing to Teacher Review).
3. Decay the previously chosen barrier posterior, surface `secondary_barrier` or prerequisite lesson (`prerequisite_keys`, e.g., vector addition / arithmetic division), and offer a different intervention format.

---

## 9. Database Schema (Supabase Postgres + `pgvector`)

```mermaid
erDiagram
    learners ||--o{ diagnostic_sessions : runs
    learners ||--o{ learning_dna : tracks
    subjects ||--o{ courses_materials : contains
    courses_materials ||--o{ document_chunks : splits_into
    courses_materials ||--o{ lessons : groups
    lessons ||--o{ question_templates : has
    lessons ||--o{ diagnostic_sessions : targets
    diagnostic_sessions ||--o{ attempt_events : records
    diagnostic_sessions ||--o{ interventions : delivers
    diagnostic_sessions ||--o{ teacher_reviews : escalates_to
    diagnostic_sessions ||--o{ tutor_messages : logs
    question_templates ||--o{ attempt_events : answered_in
    document_chunks ||--o{ glossary_terms : grounds
```

**Core tables (14):**
1. `learners` — `id`, `display_name`, `role (student|teacher)`, `data_origin (demo_persona|real_learner)`, `prior_school_lang`, `preferred_support_lang`, `accessibility_prefs (jsonb)`, `share_anonymized_consent (bool)`, `created_at`
2. `subjects` — `id`, `slug`, `title_en`, `title_localized (jsonb)`
3. `language_packs` — `code (PK)`, `native_name`, `font_family`, `line_height`, `is_active`, `review_status`
4. `courses_materials` — `id`, `subject_id`, `title`, `author_attribution`, `license`, `source_type (curated_openstax|uploaded_pdf)`, `file_name`, `page_count`, `ingestion_status`, `uploaded_by_learner_id`, `created_at`
5. `document_chunks` — `id`, `material_id`, `chapter`, `section`, `page_label`, `heading`, `content_en`, `content_localized (jsonb)`, `concept_tags (text[])`, `embedding (vector(768))`, `token_count` *(HNSW cosine index + GIN tags index)*
6. `lessons` — `id`, `material_id`, `slug`, `title_en`, `title_te`, `chapter_ref`, `concept_key`, `prerequisite_keys (text[])`, `source_chunk_ids (uuid[])`, `difficulty`, `offline_pack_version`
7. `glossary_terms` — `id`, `subject_id`, `term_en`, `term_te`, `symbol`, `unit`, `definition_en`, `definition_te`, `example_en`, `example_te`, `source_chunk_id`, `review_status (ai_draft|native_reviewed|teacher_verified)`, `reviewed_by`, `reviewed_at`
8. `question_templates` — `id`, `lesson_id`, `concept_key`, `question_family`, `role (baseline|counterfactual_probe|reassessment|pre_test|post_test)`, `variant_type`, `parent_template_id`, `params_json`, `stem_en`, `stem_localized (jsonb)`, `diagram_spec (jsonb)`, `options_json`, `correct_option_id`, `numeric_answer`, `unit`, `verifier_status (passed|rejected|needs_check)`, `verifier_log (jsonb)`, `teacher_review_status`, `source_chunk_id`, `generation_origin (curated|gemini_live|offline_cache)`
9. `diagnostic_sessions` — `id`, `learner_id`, `lesson_id`, `mode (practice|pre_test|post_test|demo_walkthrough)`, `data_origin (demo_persona|real_learner)`, `status`, `base_question_id`, `baseline_correct`, `belief_state_json`, `diagnosis_status`, `primary_barrier`, `secondary_barrier`, `diagnosis_confidence`, `evidence_summary_json`, `intervention_type`, `reassessment_question_id`, `reassessment_correct`, `retry_cycle`, `started_at`, `completed_at`
10. `attempt_events` — `id`, `idempotency_key (unique)`, `session_id`, `question_id`, `stage`, `probe_number`, `selected_option_id`, `numeric_input`, `is_correct`, `error_signature`, `confidence_rating (1–5)`, `reasoning_text`, `reasoning_lang`, `extracted_cues_json`, `time_spent_ms`, `input_mode (pointer|keyboard|voice)`, `served_offline`, `prior_belief_json`, `posterior_belief_json`, `created_at`
11. `interventions` — `id`, `session_id`, `barrier_type`, `content_json`, `cited_chunk_ids (uuid[])`, `generation_origin`, `completed_at`
12. `learning_dna` — `(learner_id, dimension) PK`, `mastery_score (0–100)`, `evidence_count`, `last_session_id`, `updated_at`
13. `teacher_reviews` — `id`, `session_id`, `question_id`, `glossary_term_id`, `trigger_reason (ambiguous_evidence|student_challenge|reassessment_failed|variant_check|glossary_check)`, `student_note`, `status (pending|resolved)`, `override_barrier`, `teacher_note`, `reviewed_at`, `created_at`
14. `tutor_messages` — `id`, `session_id`, `role`, `content`, `language`, `cited_chunk_ids (uuid[])`, `created_at`

> **Strict Separation Rule:** `diagnostic_sessions.data_origin` is propagated immutably from `learners.data_origin`. Every analytics query requires an explicit `origin` filter; Demo Walkthroughs never silently inflate Real Learner metrics.

---

## 10. API Endpoints & AI Integration Contracts

| Endpoint | Method | Responsibility & AI / Deterministic Split |
| --- | --- | --- |
| `/api/learners`, `/api/learners/[id]` | `GET/POST/PATCH` | Create/switch learner or teacher profile, update A11y & consent |
| `/api/materials` | `GET` | List curated OpenStax + user-uploaded PDFs with ingestion status |
| `/api/materials/upload` | `POST` | Multipart PDF (≤ 10 MB, ≤ 20 pp) → **Gemini multimodal extract** → deterministic chunking → embed → upsert `document_chunks` & draft `glossary_terms` |
| `/api/lessons`, `/api/lessons/[id]` | `GET` | Lessons, cited textbook passages, bilingual text |
| `/api/lessons/[id]/pack` | `GET` | Offline downloadable JSON bundle (passages, glossary, verified probes, interventions) |
| `/api/glossary`, `/api/glossary/[id]/review` | `GET/PATCH` | Searchable glossary + fluent Telugu speaker review sign-off |
| `/api/sessions`, `/api/sessions/[id]` | `POST/GET` | Start or inspect diagnostic session (`data_origin` enforced) |
| `/api/sessions/[id]/attempt` | `POST` | **Deterministic grading + error-signature** → optional **Gemini cue tagger** on reasoning text (capped weight) → Bayesian update → returns state transition |
| `/api/sessions/[id]/probe` | `POST` | EIG picks next probe → **Gemini structured JSON rewrite** (glossary-constrained) → **Physics Verifier** (max 2 retries) → verified fallback w/ explicit `generation_origin` |
| `/api/sessions/[id]/intervention` | `POST` | Hybrid RAG retrieves top-k chunks → **Gemini builds tailored intervention** citing exact `[Ch. X, p. Y]` |
| `/api/sessions/[id]/reassessment` | `POST` | Fresh integer-friendly params generated deterministically → **Gemini wraps clean English wording** → **Physics Verifier confirms answer & units** |
| `/api/sessions/[id]/challenge` | `POST` | Student disagrees with diagnosis → inserts `teacher_reviews` row |
| `/api/tutor` | `POST` | RAG-grounded bilingual Q&A citing chunks; declines off-topic prompts |
| `/api/profile/[id]/dna` & `/export` | `GET` | Learning DNA (with `n`), history, before/after diffs, CSV/JSON export |
| `/api/teacher/insights` | `GET` | Anonymized barrier aggregation (`?origin=real_learner\|demo_persona\|all`, consent-gated) + Gemini classroom action suggestion |
| `/api/teacher/reviews`, `/[id]` | `GET/PATCH` | Review Queue listing + Teacher Override + audit note |
| `/api/sync/offline` | `POST` | Idempotent replay of IndexedDB offline attempts using `idempotency_key` |

All Gemini calls use **server-side route handlers only** (never exposing `GEMINI_API_KEY` to the browser), strict **Zod `responseSchema` parsing**, request timeouts (12 s), and clear provenance tags (`gemini_live` | `curated` | `offline_cache`).

---

## 11. UI/UX Design System — "Warm Academic Editorial"

Avoid generic dark neon AI dashboards and cluttered bento cards. VidyaBridge should feel like a **calm, authoritative, brilliantly crafted modern physics textbook studio**.

### Palette (WCAG AA/AAA Verified Contrast Targets)
- **Light Paper Theme (Default):** Canvas `#FAF8F4` · Card/Sheet `#FFFFFF` · Hairline `#E4E1D9` · Primary Ink `#18202C` · Secondary Ink `#4B5565`
- **Primary Brand Accent — Deep Cobalt Ink:** `#1E3A5F` (headers/authority) & `#2451A6` (actions/links)
- **Telugu Bridge Accent — Warm Terracotta Ochre:** `#B8531E` (used sparingly for bilingual bridges & key-term highlights — zero cliché flags)
- **Verified / Mastery Accent — Sage Emerald:** `#1B6E50` (verifier checks passed, independent solves)
- **High-Contrast Mode (Optional Toggle):** Deep slate `#0E1116` background, `#F8FAFC` text, crisp `#FFFFFF`/`#60A5FA` focus borders (≥ 7:1 contrast).

### Colorblind-Safe Barrier Encoding (Never Color Alone!)
Every barrier uses **Color + Distinct Lucide Icon + Short Label + Border Pattern**:
- `VOCAB` → Amber `#B45309` + `BookOpen` icon · `LANG` → Indigo `#4338CA` + `Languages` icon · `CONCEPT` → Crimson `#B91C1C` + `Atom` icon · `MATH` → Slate-Teal `#0F766E` + `Calculator` icon · `Q_COMP` → Plum `#7E22CE` + `FileSearch` icon · `VISUAL` → Steel Blue `#0369A1` + `MoveRight` / `Compass` icon.

### Typography
- **Display Headings:** `Newsreader` (editorial serif warmth for thesis & chapter headers)
- **UI & English Body:** `Plus Jakarta Sans` (crisp legibility, tabular numerals for physics values)
- **Telugu Script:** **`Noto Sans Telugu`** paired explicitly with `line-height: 1.78` and extra top/bottom padding (`py-0.5`) so Telugu *vattulu* and vowel marks never clip!
- **Equations & Data:** `KaTeX` for formulas (`F_{\text{net}} = m \cdot a`) + `JetBrains Mono` for verifier logs, units, and deltas.

### Signature Visual Components
1. **Interactive SVG Free-Body Diagram** (`<FreeBodyDiagram />`) — scalable crisp vector cart, proportional labeled force arrows (`30 N →`, `← 10 N`), interactive drag/toggle builder mode for Priya's intervention.
2. **Empty vs. Loaded Cart Simulator** (`<InertiaCartSim />`) — interactive Force (`10–60 N`) & Mass (`2–20 kg`) sliders animating deterministic `a = F_net / m` acceleration comparison side-by-side for Rahul.
3. **Posterior Evidence Ribbon** (`<BeliefStateBars />`) — animated Framer Motion horizontal probability bars (respecting `prefers-reduced-motion`) showing *why* each probe moved the probabilities and when evidence is `Collecting`, `Probable`, or `Ambiguous`.
4. **Before-and-After Bridge Card** (`<ComprehensionDelta />`) — textbook-margin comparison of `Q0` vs `Q_post` with exact citation pill (`OpenStax Ch. 5 · §5.3 · p. 201`).

### Accessibility Engineering Checklist
- Skip-to-content link, semantic landmarks (`header`, `nav`, `main`, `aside`), `lang="te"` on all Telugu blocks for correct screen-reader pronunciation.
- Full keyboard workflow (`Tab` focus rings, `1–4` selects MCQ option, `Enter` submits, `Alt+A` opens A11y drawer, `Esc` closes drawers).
- `aria-live="polite"` region announcing probe transitions, verifier status, and diagnosis updates.
- Font scaling (`100%`, `115%`, `130%`, `150%`) via root `rem`/CSS variable, dyslexia-friendly tracking toggle, `reducedMotion="user"` + manual toggle.
- Progressive TTS/STT with visible device-voice status notice + bilingual captions.

---

## 12. Realistic Implementation Roadmap (Dec 27, 2026 – Jan 3, 2027)

Assuming focused solo/small-team execution with **~6 days remaining**:

| Day | Date | Milestone / Phase | Key Outputs | Dependency |
| --- | --- | --- | --- | --- |
| **Day 1** | Dec 27 | **Phase 2: Foundation** | Next.js + TS + Tailwind + shadcn/ui + KaTeX init; design system tokens + `Noto Sans Telugu`; Supabase schema migration (`001_init.sql`); OpenStax Ch. 5 curated seed + draft AP/TS bilingual glossary; pure TS **Physics Verifier** & **Bayesian Diagnostic Engine** + Vitest unit tests | Plan approval + Supabase/Gemini env keys |
| **Day 2** | Dec 28 | **Phase 3a: Vertical Slice (Core Studio)** | Gemini adapter (structured JSON + retry + provenance); `/api/sessions/**`; `/learn` Hub + `/learn/[lessonId]` Studio end-to-end (Q0 → live probes → Verifier Log → Intervention → Fresh Q_post → Before/After); interactive `<FreeBodyDiagram />` + `<InertiaCartSim />` + Term Bridge + Sentence Chunker | Day 1 engine & DB |
| **Day 3** | Dec 29 | **Phase 3b: Flagship Demo & RAG PDF Upload** | `/compare` 3-Student + Mixed-Case side-by-side live runner; `/api/materials/upload` (Gemini multimodal PDF extract + `pgvector` embeddings + chunk preview); `/onboarding`; `/profile` Learning DNA + history + export | Day 2 Studio components |
| **Day 4** | Dec 30 | **Phase 4: Supporting Pillars** | Vanilla SW + `idb` Offline Lesson Pack + reconnect sync; Accessibility Drawer + progressive TTS/STT + `Alt+A`; Bilingual Glossary tab + native-review toggle; `/teacher` Insights (`Real` vs `Demo` filter) + Review Queue & Override + AI classroom action; P1 RAG Tutor drawer & 3-item Pre/Post Check | Day 3 APIs |
| **Day 5** | Dec 31 | **Phase 5: QA, Real-Learner Test & Deploy** | Mobile 360px + Telugu clipping audit; offline disconnect test; keyboard/ARIA audit; API failure/fallback tests; lint/typecheck/build/Vitest green; deploy Vercel + Supabase; **run real test session with 1–3 Telugu-background learners if reachable** (record honest `n` & results!) | Day 4 feature freeze |
| **Day 6–7** | Jan 1–2 | **Submission Package** | Polish README + setup docs + GitHub link check; build **PPT**; record & verify **3–5 min MP4 ≤ 100 MB**; submit well ahead of Jan 3 close! | Deployed prototype |

### Biggest Risks & Mitigations
1. **Gemini API quota / latency during video or judging** → Mitigated with Zod-validated server caching of verified variants, 12 s timeout, automatic fallback tagged `offline_cache`, and pre-warmed seed records for the OpenStax chapter.
2. **Telugu technical term inaccuracies** → Mitigated by keeping all glossary entries tagged `ai_draft` until verified by a fluent Telugu speaker (built-in toggle in `/teacher`), and constraining prompts strictly to that glossary.
3. **Offline SW caching stale API data** → Mitigated by versioned SW cache name (`vidyabridge-v1`), network-first for `/api/**`, cache-first only for static shell + explicit user-triggered `idb` lesson packs.
4. **Scope slip past Dec 30** → **Strict cut line:** Freeze features end of Dec 30. If behind, defer P1 items (`RAG Tutor drawer`, `3-item Pre/Post mode`, `Cloud TTS`) — *never* compromise the Core Diagnostic Studio, `/compare` 3-student flow, Verifier, Offline pack, or Accessibility.

---

## 13. Honest Measurement & Testing Protocol

- **Automated Verification (`npm test`):** Deterministic unit tests for all Newton's Laws solvers, distractor classification, variant invariance rejection, Bayesian 4-trace numerical accuracy (Lakshmi, Rahul, Priya, Mixed), confidence gates (`probes >= 2`), and reassessment retry loop.
- **Data Integrity Rule:** Every UI chart, export, and README claim separates:
  1. **Demo Walkthrough Scenarios** (`data_origin = 'demo_persona'`) — simulated responses demonstrating engine differentiation.
  2. **Observed Pilot Results** (`data_origin = 'real_learner'`) — real attempts tested before submission (report exact `n`, e.g. `n = 3`, pre vs post out of equivalent items).
  3. **Round 1 Proposed Pilot Targets** — future 2-week study goals (`20–30 students`, `80% teacher agreement`, `+15 pp gain`), clearly labeled as *targets, not achieved results*.

---

## Decisions to Confirm Before Phase 2 Coding

Please confirm or adjust these 4 choices so I can start Phase 2 immediately:
1. **Stack simplification:** Approve dropping separate FastAPI/Render in favor of **Next.js App Router (TypeScript) + Supabase Postgres (`pgvector`) + Gemini 2.5 Flash + Vanilla SW/`idb`**.
2. **Auth friction vs. security:** Approve **no forced login wall** (lightweight guest/learner switcher + teacher mode toggle) for frictionless hackathon judging.
3. **Source course material:** Approve bundling **OpenStax *University Physics Vol. 1*, Ch. 5** (CC BY 4.0) alongside live user PDF upload.
4. **Credentials readiness:** Confirm whether you already have a **Gemini API key** and **Supabase project** (or prefer I start building Phase 2 with `.env.example` + offline/local fallback seed data until you plug keys in).
