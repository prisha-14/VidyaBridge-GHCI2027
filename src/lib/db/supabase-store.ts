import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type {
  AttemptEvent,
  CourseMaterial,
  DiagnosticSession,
  DocumentChunk,
  DoubtItem,
  GlossaryTerm,
  InterventionRecord,
  Learner,
  LearningDnaRecord,
  Lesson,
  QuestionTemplate,
  TeacherReview,
  TutorMessage,
} from "@/types/domain";

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

let cachedClient: SupabaseClient | null = null;
const subjectIdCache = new Map<string, string | null>();
const subjectSlugCache = new Map<string, string>();

export function getSupabaseAdmin(): SupabaseClient {
  if (!cachedClient) {
    cachedClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
      process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return cachedClient;
}

async function resolveSubjectId(slug: string): Promise<string | null> {
  if (subjectIdCache.has(slug)) return subjectIdCache.get(slug) ?? null;
  try {
    const { data } = await getSupabaseAdmin()
      .from("subjects")
      .select("id, slug")
      .eq("slug", slug)
      .maybeSingle();
    const id = data?.id ? String(data.id) : null;
    subjectIdCache.set(slug, id);
    if (id) subjectSlugCache.set(id, String(data?.slug ?? slug));
    return id;
  } catch {
    return null;
  }
}

async function loadSubjectSlugMap(): Promise<Map<string, string>> {
  try {
    const { data } = await getSupabaseAdmin().from("subjects").select("id, slug");
    for (const row of data ?? []) {
      const id = String(row.id);
      const slug = String(row.slug);
      subjectIdCache.set(slug, id);
      subjectSlugCache.set(id, slug);
    }
  } catch {
    // Non-fatal fallback to physics
  }
  return subjectSlugCache;
}

// --- Row mappers (snake_case <-> camelCase) ---

function mapLearner(r: Record<string, unknown>): Learner {
  return {
    id: String(r.id),
    displayName: String(r.display_name),
    role: r.role as Learner["role"],
    dataOrigin: r.data_origin as Learner["dataOrigin"],
    priorSchoolLang: r.prior_school_lang as Learner["priorSchoolLang"],
    preferredSupportLang: r.preferred_support_lang as Learner["preferredSupportLang"],
    accessibilityPrefs: r.accessibility_prefs as Learner["accessibilityPrefs"],
    shareAnonymizedConsent: Boolean(r.share_anonymized_consent),
    createdAt: String(r.created_at),
  };
}

function mapChunk(r: Record<string, unknown>): DocumentChunk {
  return {
    id: String(r.id),
    materialId: String(r.material_id),
    chapter: String(r.chapter),
    section: String(r.section),
    pageLabel: String(r.page_label),
    heading: String(r.heading),
    contentEn: String(r.content_en),
    contentLocalized: (r.content_localized as Record<string, string>) ?? {},
    conceptTags: (r.concept_tags as string[]) ?? [],
    tokenCount: Number(r.token_count ?? 0),
    similarity: typeof r.similarity === "number" ? r.similarity : undefined,
  };
}

function mapQuestion(r: Record<string, unknown>): QuestionTemplate {
  return {
    id: String(r.id),
    lessonId: String(r.lesson_id),
    conceptKey: r.concept_key as QuestionTemplate["conceptKey"],
    questionFamily: r.question_family as QuestionTemplate["questionFamily"],
    role: r.role as QuestionTemplate["role"],
    variantType: r.variant_type as QuestionTemplate["variantType"],
    parentTemplateId: r.parent_template_id ? String(r.parent_template_id) : undefined,
    params: (r.params_json as QuestionTemplate["params"]) ?? { family: "net_force_accel" },
    stemEn: String(r.stem_en),
    stemLocalized: (r.stem_localized as Record<string, string>) ?? {},
    glossaryGlosses: (r.glossary_glosses as QuestionTemplate["glossaryGlosses"]) ?? [],
    stepPrompts: (r.step_prompts as QuestionTemplate["stepPrompts"]) ?? undefined,
    diagramSpec: (r.diagram_spec as QuestionTemplate["diagramSpec"]) ?? undefined,
    options: (r.options_json as QuestionTemplate["options"]) ?? [],
    correctOptionId: String(r.correct_option_id),
    numericAnswer: r.numeric_answer !== null && r.numeric_answer !== undefined ? Number(r.numeric_answer) : undefined,
    unit: r.unit ? String(r.unit) : undefined,
    verifierStatus: r.verifier_status as QuestionTemplate["verifierStatus"],
    verifierLog: (r.verifier_log as QuestionTemplate["verifierLog"]) ?? [],
    teacherReviewStatus: r.teacher_review_status as QuestionTemplate["teacherReviewStatus"],
    sourceChunkId: r.source_chunk_id ? String(r.source_chunk_id) : undefined,
    generationOrigin: r.generation_origin as QuestionTemplate["generationOrigin"],
    createdAt: String(r.created_at),
  };
}

function mapSession(r: Record<string, unknown>): DiagnosticSession {
  return {
    id: String(r.id),
    learnerId: String(r.learner_id),
    lessonId: String(r.lesson_id),
    mode: r.mode as DiagnosticSession["mode"],
    dataOrigin: r.data_origin as DiagnosticSession["dataOrigin"],
    status: r.status as DiagnosticSession["status"],
    baseQuestionId: String(r.base_question_id),
    baselineCorrect: typeof r.baseline_correct === "boolean" ? r.baseline_correct : undefined,
    beliefState: r.belief_state_json as DiagnosticSession["beliefState"],
    diagnosisStatus: r.diagnosis_status as DiagnosticSession["diagnosisStatus"],
    primaryBarrier: (r.primary_barrier as DiagnosticSession["primaryBarrier"]) ?? null,
    secondaryBarrier: (r.secondary_barrier as DiagnosticSession["secondaryBarrier"]) ?? null,
    diagnosisConfidence: Number(r.diagnosis_confidence ?? 0),
    evidenceSummary: (r.evidence_summary_json as DiagnosticSession["evidenceSummary"]) ?? [],
    interventionType: (r.intervention_type as DiagnosticSession["interventionType"]) ?? null,
    reassessmentQuestionId: r.reassessment_question_id ? String(r.reassessment_question_id) : undefined,
    reassessmentCorrect: typeof r.reassessment_correct === "boolean" ? r.reassessment_correct : undefined,
    retryCycle: Number(r.retry_cycle ?? 0),
    activeProbeQuestionId: r.active_probe_question_id ? String(r.active_probe_question_id) : undefined,
    startedAt: String(r.started_at),
    completedAt: r.completed_at ? String(r.completed_at) : undefined,
  };
}

function mapAttempt(r: Record<string, unknown>): AttemptEvent {
  return {
    id: String(r.id),
    idempotencyKey: String(r.idempotency_key),
    sessionId: String(r.session_id),
    questionId: String(r.question_id),
    stage: r.stage as AttemptEvent["stage"],
    probeNumber: typeof r.probe_number === "number" ? r.probe_number : undefined,
    variantType: r.variant_type ? (r.variant_type as AttemptEvent["variantType"]) : undefined,
    selectedOptionId: String(r.selected_option_id),
    numericInput: r.numeric_input !== null && r.numeric_input !== undefined ? Number(r.numeric_input) : undefined,
    isCorrect: Boolean(r.is_correct),
    errorSignature: r.error_signature ? String(r.error_signature) : null,
    confidenceRating: Number(r.confidence_rating ?? 3) as AttemptEvent["confidenceRating"],
    reasoningText: r.reasoning_text ? String(r.reasoning_text) : undefined,
    reasoningLang: (r.reasoning_lang as AttemptEvent["reasoningLang"]) ?? "en",
    extractedCues: (r.extracted_cues_json as AttemptEvent["extractedCues"]) ?? [],
    timeSpentMs: Number(r.time_spent_ms ?? 0),
    inputMode: (r.input_mode as AttemptEvent["inputMode"]) ?? "pointer",
    servedOffline: Boolean(r.served_offline),
    priorBelief: r.prior_belief_json as AttemptEvent["priorBelief"],
    posteriorBelief: r.posterior_belief_json as AttemptEvent["posteriorBelief"],
    createdAt: String(r.created_at),
  };
}

export async function supabaseVectorMatch(
  embedding: number[],
  matchCount = 3,
  materialId?: string
): Promise<DocumentChunk[] | null> {
  try {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb.rpc("match_document_chunks", {
      query_embedding: embedding,
      match_count: matchCount,
      filter_material_id: materialId ?? null,
    });
    if (error || !data) return null;
    return (data as Record<string, unknown>[]).map(mapChunk);
  } catch {
    return null;
  }
}

export const supabaseStore = {
  async listLearners(): Promise<Learner[]> {
    const { data, error } = await getSupabaseAdmin().from("learners").select("*").order("created_at");
    if (error) throw error;
    return (data ?? []).map(mapLearner);
  },
  async getLearner(id: string): Promise<Learner | null> {
    const { data } = await getSupabaseAdmin().from("learners").select("*").eq("id", id).maybeSingle();
    return data ? mapLearner(data) : null;
  },
  async upsertLearner(l: Learner): Promise<Learner> {
    const row = {
      id: l.id,
      display_name: l.displayName,
      role: l.role,
      data_origin: l.dataOrigin,
      prior_school_lang: l.priorSchoolLang,
      preferred_support_lang: l.preferredSupportLang,
      accessibility_prefs: l.accessibilityPrefs,
      share_anonymized_consent: l.shareAnonymizedConsent,
      created_at: l.createdAt,
    };
    const { data, error } = await getSupabaseAdmin().from("learners").upsert(row).select().single();
    if (error) throw error;
    return mapLearner(data);
  },
  async listMaterials(): Promise<CourseMaterial[]> {
    const [{ data, error }, slugs] = await Promise.all([
      getSupabaseAdmin().from("courses_materials").select("*").order("created_at", { ascending: false }),
      loadSubjectSlugMap(),
    ]);
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: String(r.id),
      subjectSlug: (r.subject_id ? slugs.get(String(r.subject_id)) : undefined) ?? "physics",
      title: String(r.title),
      authorAttribution: String(r.author_attribution),
      license: String(r.license),
      sourceType: r.source_type as CourseMaterial["sourceType"],
      fileName: r.file_name ? String(r.file_name) : undefined,
      pageCount: Number(r.page_count ?? 1),
      ingestionStatus: r.ingestion_status as CourseMaterial["ingestionStatus"],
      uploadedByLearnerId: r.uploaded_by_learner_id ? String(r.uploaded_by_learner_id) : undefined,
      createdAt: String(r.created_at),
    }));
  },
  async insertMaterial(m: CourseMaterial): Promise<CourseMaterial> {
    const subjectId = await resolveSubjectId(m.subjectSlug || "physics");
    const { error } = await getSupabaseAdmin().from("courses_materials").upsert({
      id: m.id,
      subject_id: subjectId,
      title: m.title,
      author_attribution: m.authorAttribution,
      license: m.license,
      source_type: m.sourceType,
      file_name: m.fileName ?? null,
      page_count: m.pageCount,
      ingestion_status: m.ingestionStatus,
      uploaded_by_learner_id: m.uploadedByLearnerId ?? null,
      created_at: m.createdAt,
    });
    if (error) throw error;
    return m;
  },
  async listChunks(materialId?: string): Promise<DocumentChunk[]> {
    let q = getSupabaseAdmin().from("document_chunks").select("*");
    if (materialId) q = q.eq("material_id", materialId);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map(mapChunk);
  },
  async insertChunks(chunks: DocumentChunk[], embeddings?: Array<number[] | null>): Promise<void> {
    const rows = chunks.map((c, idx) => ({
      id: c.id,
      material_id: c.materialId,
      chapter: c.chapter,
      section: c.section,
      page_label: c.pageLabel,
      heading: c.heading,
      content_en: c.contentEn,
      content_localized: c.contentLocalized,
      concept_tags: c.conceptTags,
      token_count: c.tokenCount,
      embedding: embeddings?.[idx] ?? null,
    }));
    const { error } = await getSupabaseAdmin().from("document_chunks").upsert(rows);
    if (error) throw error;
  },
  async listLessons(): Promise<Lesson[]> {
    const { data, error } = await getSupabaseAdmin().from("lessons").select("*").order("difficulty");
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: String(r.id),
      materialId: String(r.material_id),
      slug: String(r.slug),
      titleEn: String(r.title_en),
      titleTe: String(r.title_te),
      summaryEn: String(r.summary_en),
      summaryTe: String(r.summary_te),
      chapterRef: String(r.chapter_ref),
      conceptKey: r.concept_key as Lesson["conceptKey"],
      prerequisiteKeys: (r.prerequisite_keys as string[]) ?? [],
      sourceChunkIds: (r.source_chunk_ids as string[]) ?? [],
      difficulty: Number(r.difficulty ?? 1) as Lesson["difficulty"],
      offlinePackVersion: Number(r.offline_pack_version ?? 1),
      createdAt: String(r.created_at),
    }));
  },
  async listGlossary(): Promise<GlossaryTerm[]> {
    const [{ data, error }, slugs] = await Promise.all([
      getSupabaseAdmin().from("glossary_terms").select("*").order("term_en"),
      loadSubjectSlugMap(),
    ]);
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: String(r.id),
      subjectSlug: (r.subject_id ? slugs.get(String(r.subject_id)) : undefined) ?? "physics",
      termEn: String(r.term_en),
      termTe: String(r.term_te),
      transliterationTe: r.transliteration_te ? String(r.transliteration_te) : undefined,
      symbol: r.symbol ? String(r.symbol) : undefined,
      unit: r.unit ? String(r.unit) : undefined,
      definitionEn: String(r.definition_en),
      definitionTe: String(r.definition_te),
      exampleEn: String(r.example_en),
      exampleTe: String(r.example_te),
      sourceChunkId: r.source_chunk_id ? String(r.source_chunk_id) : undefined,
      reviewStatus: r.review_status as GlossaryTerm["reviewStatus"],
      reviewedBy: r.reviewed_by ? String(r.reviewed_by) : undefined,
      reviewedAt: r.reviewed_at ? String(r.reviewed_at) : undefined,
    }));
  },
  async upsertGlossaryTerm(g: GlossaryTerm): Promise<GlossaryTerm> {
    const subjectId = await resolveSubjectId(g.subjectSlug || "physics");
    const { error } = await getSupabaseAdmin().from("glossary_terms").upsert({
      id: g.id,
      subject_id: subjectId,
      term_en: g.termEn,
      term_te: g.termTe,
      transliteration_te: g.transliterationTe ?? null,
      symbol: g.symbol ?? null,
      unit: g.unit ?? null,
      definition_en: g.definitionEn,
      definition_te: g.definitionTe,
      example_en: g.exampleEn,
      example_te: g.exampleTe,
      source_chunk_id: g.sourceChunkId ?? null,
      review_status: g.reviewStatus,
      reviewed_by: g.reviewedBy ?? null,
      reviewed_at: g.reviewedAt ?? null,
    });
    if (error) throw error;
    return g;
  },
  async listQuestions(lessonId?: string): Promise<QuestionTemplate[]> {
    let q = getSupabaseAdmin().from("question_templates").select("*");
    if (lessonId) q = q.eq("lesson_id", lessonId);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map(mapQuestion);
  },
  async getQuestion(id: string): Promise<QuestionTemplate | null> {
    const { data } = await getSupabaseAdmin().from("question_templates").select("*").eq("id", id).maybeSingle();
    return data ? mapQuestion(data) : null;
  },
  async upsertQuestion(qt: QuestionTemplate): Promise<QuestionTemplate> {
    const { error } = await getSupabaseAdmin().from("question_templates").upsert({
      id: qt.id,
      lesson_id: qt.lessonId,
      concept_key: qt.conceptKey,
      question_family: qt.questionFamily,
      role: qt.role,
      variant_type: qt.variantType,
      parent_template_id: qt.parentTemplateId ?? null,
      params_json: qt.params,
      stem_en: qt.stemEn,
      stem_localized: qt.stemLocalized,
      glossary_glosses: qt.glossaryGlosses,
      step_prompts: qt.stepPrompts ?? null,
      diagram_spec: qt.diagramSpec ?? null,
      options_json: qt.options,
      correct_option_id: qt.correctOptionId,
      numeric_answer: qt.numericAnswer ?? null,
      unit: qt.unit ?? null,
      verifier_status: qt.verifierStatus,
      verifier_log: qt.verifierLog,
      teacher_review_status: qt.teacherReviewStatus,
      source_chunk_id: qt.sourceChunkId ?? null,
      generation_origin: qt.generationOrigin,
      created_at: qt.createdAt,
    });
    if (error) throw error;
    return qt;
  },
  async listSessions(filter?: { learnerId?: string; origin?: "real_learner" | "demo_persona" | "all" }): Promise<DiagnosticSession[]> {
    let q = getSupabaseAdmin().from("diagnostic_sessions").select("*").order("started_at", { ascending: false });
    if (filter?.learnerId) q = q.eq("learner_id", filter.learnerId);
    if (filter?.origin && filter.origin !== "all") q = q.eq("data_origin", filter.origin);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map(mapSession);
  },
  async getSession(id: string): Promise<DiagnosticSession | null> {
    const { data } = await getSupabaseAdmin().from("diagnostic_sessions").select("*").eq("id", id).maybeSingle();
    return data ? mapSession(data) : null;
  },
  async upsertSession(s: DiagnosticSession): Promise<DiagnosticSession> {
    const { error } = await getSupabaseAdmin().from("diagnostic_sessions").upsert({
      id: s.id,
      learner_id: s.learnerId,
      lesson_id: s.lessonId,
      mode: s.mode,
      data_origin: s.dataOrigin,
      status: s.status,
      base_question_id: s.baseQuestionId,
      baseline_correct: s.baselineCorrect ?? null,
      belief_state_json: s.beliefState,
      diagnosis_status: s.diagnosisStatus,
      primary_barrier: s.primaryBarrier,
      secondary_barrier: s.secondaryBarrier,
      diagnosis_confidence: s.diagnosisConfidence,
      evidence_summary_json: s.evidenceSummary,
      intervention_type: s.interventionType,
      reassessment_question_id: s.reassessmentQuestionId ?? null,
      reassessment_correct: s.reassessmentCorrect ?? null,
      retry_cycle: s.retryCycle,
      active_probe_question_id: s.activeProbeQuestionId ?? null,
      started_at: s.startedAt,
      completed_at: s.completedAt ?? null,
    });
    if (error) throw error;
    return s;
  },
  async listAttempts(sessionId: string): Promise<AttemptEvent[]> {
    const { data, error } = await getSupabaseAdmin()
      .from("attempt_events")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at");
    if (error) throw error;
    return (data ?? []).map(mapAttempt);
  },
  async insertAttempt(a: AttemptEvent): Promise<AttemptEvent> {
    const sb = getSupabaseAdmin();
    const { data, error } = await sb
      .from("attempt_events")
      .upsert(
        {
          id: a.id,
          idempotency_key: a.idempotencyKey,
          session_id: a.sessionId,
          question_id: a.questionId,
          stage: a.stage,
          probe_number: a.probeNumber ?? null,
          variant_type: a.variantType ?? null,
          selected_option_id: a.selectedOptionId,
          numeric_input: a.numericInput ?? null,
          is_correct: a.isCorrect,
          error_signature: a.errorSignature ?? null,
          confidence_rating: a.confidenceRating,
          reasoning_text: a.reasoningText ?? null,
          reasoning_lang: a.reasoningLang,
          extracted_cues_json: a.extractedCues,
          time_spent_ms: a.timeSpentMs,
          input_mode: a.inputMode,
          served_offline: a.servedOffline,
          prior_belief_json: a.priorBelief,
          posterior_belief_json: a.posteriorBelief,
          created_at: a.createdAt,
        },
        { onConflict: "idempotency_key", ignoreDuplicates: true }
      )
      .select()
      .maybeSingle();
    if (error) throw error;
    if (data) return mapAttempt(data);

    const { data: existing, error: fetchErr } = await sb
      .from("attempt_events")
      .select("*")
      .eq("idempotency_key", a.idempotencyKey)
      .maybeSingle();
    if (fetchErr) throw fetchErr;
    return existing ? mapAttempt(existing) : a;
  },
  async upsertIntervention(rec: InterventionRecord): Promise<InterventionRecord> {
    const { error } = await getSupabaseAdmin().from("interventions").upsert({
      id: rec.id,
      session_id: rec.sessionId,
      barrier_type: rec.barrierType,
      content_json: rec.content,
      cited_chunk_ids: rec.citedChunkIds,
      generation_origin: rec.generationOrigin,
      completed_at: rec.completedAt ?? null,
    });
    if (error) throw error;
    return rec;
  },
  async getInterventionForSession(sessionId: string): Promise<InterventionRecord | null> {
    const { data } = await getSupabaseAdmin()
      .from("interventions")
      .select("*")
      .eq("session_id", sessionId)
      .order("id", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!data) return null;
    return {
      id: String(data.id),
      sessionId: String(data.session_id),
      barrierType: data.barrier_type as InterventionRecord["barrierType"],
      content: data.content_json as InterventionRecord["content"],
      citedChunkIds: (data.cited_chunk_ids as string[]) ?? [],
      generationOrigin: data.generation_origin as InterventionRecord["generationOrigin"],
      completedAt: data.completed_at ? String(data.completed_at) : undefined,
    };
  },
  async listDna(learnerId: string): Promise<LearningDnaRecord[]> {
    const { data, error } = await getSupabaseAdmin().from("learning_dna").select("*").eq("learner_id", learnerId);
    if (error) throw error;
    return (data ?? []).map((r) => ({
      learnerId: String(r.learner_id),
      dimension: r.dimension as LearningDnaRecord["dimension"],
      masteryScore: Number(r.mastery_score ?? 50),
      evidenceCount: Number(r.evidence_count ?? 0),
      lastSessionId: r.last_session_id ? String(r.last_session_id) : undefined,
      updatedAt: String(r.updated_at),
    }));
  },
  async upsertDnaBatch(records: LearningDnaRecord[]): Promise<void> {
    const { error } = await getSupabaseAdmin().from("learning_dna").upsert(
      records.map((r) => ({
        learner_id: r.learnerId,
        dimension: r.dimension,
        mastery_score: r.masteryScore,
        evidence_count: r.evidenceCount,
        last_session_id: r.lastSessionId ?? null,
        updated_at: r.updatedAt,
      }))
    );
    if (error) throw error;
  },
  async listReviews(): Promise<TeacherReview[]> {
    const { data, error } = await getSupabaseAdmin().from("teacher_reviews").select("*").order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: String(r.id),
      sessionId: r.session_id ? String(r.session_id) : undefined,
      questionId: r.question_id ? String(r.question_id) : undefined,
      glossaryTermId: r.glossary_term_id ? String(r.glossary_term_id) : undefined,
      triggerReason: r.trigger_reason as TeacherReview["triggerReason"],
      studentNote: r.student_note ? String(r.student_note) : undefined,
      status: r.status as TeacherReview["status"],
      overrideBarrier: (r.override_barrier as TeacherReview["overrideBarrier"]) ?? undefined,
      teacherNote: r.teacher_note ? String(r.teacher_note) : undefined,
      reviewedAt: r.reviewed_at ? String(r.reviewed_at) : undefined,
      createdAt: String(r.created_at),
    }));
  },
  async upsertReview(rev: TeacherReview): Promise<TeacherReview> {
    const { error } = await getSupabaseAdmin().from("teacher_reviews").upsert({
      id: rev.id,
      session_id: rev.sessionId ?? null,
      question_id: rev.questionId ?? null,
      glossary_term_id: rev.glossaryTermId ?? null,
      trigger_reason: rev.triggerReason,
      student_note: rev.studentNote ?? null,
      status: rev.status,
      override_barrier: rev.overrideBarrier ?? null,
      teacher_note: rev.teacherNote ?? null,
      reviewed_at: rev.reviewedAt ?? null,
      created_at: rev.createdAt,
    });
    if (error) throw error;
    return rev;
  },
  async listTutorMessages(sessionId: string): Promise<TutorMessage[]> {
    const { data, error } = await getSupabaseAdmin()
      .from("tutor_messages")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at");
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: String(r.id),
      sessionId: String(r.session_id),
      role: r.role as TutorMessage["role"],
      content: String(r.content),
      language: r.language as TutorMessage["language"],
      citedChunkIds: (r.cited_chunk_ids as string[]) ?? [],
      citationLabels: (r.citation_labels as string[]) ?? [],
      generationOrigin: (r.generation_origin as TutorMessage["generationOrigin"]) ?? "curated",
      createdAt: String(r.created_at),
    }));
  },
  async insertTutorMessage(m: TutorMessage): Promise<TutorMessage> {
    const { error } = await getSupabaseAdmin().from("tutor_messages").upsert({
      id: m.id,
      session_id: m.sessionId,
      role: m.role,
      content: m.content,
      language: m.language,
      cited_chunk_ids: m.citedChunkIds,
      citation_labels: m.citationLabels ?? [],
      generation_origin: m.generationOrigin,
      created_at: m.createdAt,
    });
    if (error) throw error;
    return m;
  },
  async listDoubts(): Promise<DoubtItem[]> {
    const { data, error } = await getSupabaseAdmin()
      .from("doubts")
      .select("*")
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((r) => ({
      id: String(r.id),
      lessonId: String(r.lesson_id),
      topic: String(r.topic),
      authorLearnerId: r.author_learner_id ? String(r.author_learner_id) : undefined,
      anonymousToClassmates: Boolean(r.anonymous_to_classmates),
      questionText: String(r.question_text),
      language: r.language as DoubtItem["language"],
      sameDoubtCount: Number(r.same_doubt_count ?? 1),
      sameDoubtVoterIds: (r.same_doubt_voter_ids as string[]) ?? [],
      answers: (r.answers_json as DoubtItem["answers"]) ?? [],
      status: r.status as DoubtItem["status"],
      mergedIntoId: r.merged_into_id ? String(r.merged_into_id) : undefined,
      isSample: Boolean(r.is_sample),
      createdAt: String(r.created_at),
    }));
  },
  async upsertDoubt(d: DoubtItem): Promise<DoubtItem> {
    const { error } = await getSupabaseAdmin().from("doubts").upsert({
      id: d.id,
      lesson_id: d.lessonId,
      topic: d.topic,
      author_learner_id: d.authorLearnerId ?? null,
      anonymous_to_classmates: d.anonymousToClassmates,
      question_text: d.questionText,
      language: d.language,
      same_doubt_count: d.sameDoubtCount,
      same_doubt_voter_ids: d.sameDoubtVoterIds,
      answers_json: d.answers,
      status: d.status,
      merged_into_id: d.mergedIntoId ?? null,
      is_sample: Boolean(d.isSample),
      created_at: d.createdAt,
    });
    if (error) throw error;
    return d;
  },
};
