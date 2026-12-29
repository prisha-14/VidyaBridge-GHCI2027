/**
 * Idempotent Supabase seed script.
 * Usage: npx tsx scripts/seed.ts (after setting .env.local and running supabase/migrations/001_init.sql)
 */
import fs from "fs";
import path from "path";
import {
  SEED_CHUNKS,
  SEED_GLOSSARY,
  SEED_INITIAL_DNA,
  SEED_LANGUAGE_PACKS,
  SEED_LEARNERS,
  SEED_LESSONS,
  SEED_MATERIALS,
  SEED_QUESTIONS,
} from "../src/lib/data/seed";
import { embedTextWithGemini, isGeminiConfigured } from "../src/lib/ai/gemini";
import { getSupabaseAdmin, isSupabaseConfigured, supabaseStore } from "../src/lib/db/supabase-store";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (!process.env[k]) process.env[k] = v;
  }
}

async function main() {
  loadEnvLocal();
  if (!isSupabaseConfigured()) {
    console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
    process.exit(1);
  }
  const sb = getSupabaseAdmin();

  console.log("Seeding language_packs & subjects...");
  await sb.from("subjects").upsert(
    { slug: "physics", title_en: "Physics", title_localized: { te: "భౌతికశాస్త్రం" } },
    { onConflict: "slug" }
  );
  await sb.from("language_packs").upsert(
    SEED_LANGUAGE_PACKS.map((lp) => ({
      code: lp.code,
      native_name: lp.nativeName,
      english_name: lp.englishName,
      font_family: lp.fontFamily,
      line_height: lp.lineHeight,
      is_active: lp.isActive,
      review_status: lp.reviewStatus,
    }))
  );

  console.log("Seeding learners...");
  for (const l of SEED_LEARNERS) await supabaseStore.upsertLearner(l);

  console.log("Seeding materials & chunks...");
  for (const m of SEED_MATERIALS) await supabaseStore.insertMaterial(m);

  const embeddings: Array<number[] | null> = [];
  if (isGeminiConfigured()) {
    console.log("Generating Gemini embeddings for OpenStax chunks...");
    for (const c of SEED_CHUNKS) {
      embeddings.push(await embedTextWithGemini(`${c.heading}\n${c.contentEn}`));
    }
  }
  await supabaseStore.insertChunks(SEED_CHUNKS, embeddings.length ? embeddings : undefined);

  console.log("Seeding lessons...");
  await sb.from("lessons").upsert(
    SEED_LESSONS.map((l) => ({
      id: l.id,
      material_id: l.materialId,
      slug: l.slug,
      title_en: l.titleEn,
      title_te: l.titleTe,
      summary_en: l.summaryEn,
      summary_te: l.summaryTe,
      chapter_ref: l.chapterRef,
      concept_key: l.conceptKey,
      prerequisite_keys: l.prerequisiteKeys,
      source_chunk_ids: l.sourceChunkIds,
      difficulty: l.difficulty,
      offline_pack_version: l.offlinePackVersion,
      created_at: l.createdAt,
    }))
  );

  console.log("Seeding bilingual glossary...");
  for (const g of SEED_GLOSSARY) await supabaseStore.upsertGlossaryTerm(g);

  console.log("Seeding verified questions...");
  for (const q of SEED_QUESTIONS) await supabaseStore.upsertQuestion(q);

  console.log("Seeding initial Learning DNA...");
  await supabaseStore.upsertDnaBatch(SEED_INITIAL_DNA);

  console.log("Done! VidyaBridge database seeded cleanly.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
