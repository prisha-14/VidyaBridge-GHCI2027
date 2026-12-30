import { describe, expect, it } from "vitest";
import { normalizeForSpeech, splitIntoSentences } from "@/lib/speech/normalize";
import { buildTtsCacheKey, isVoiceValid, DEFAULT_VOICE_ID } from "@/lib/speech/voices";

describe("Speech normalisation & voice utilities", () => {
  it("converts physics units and equations naturally in Indian English", () => {
    expect(normalizeForSpeech("5 kg", "en-IN")).toBe("five kilograms");
    expect(normalizeForSpeech("30 N", "en-IN")).toBe("thirty newtons");
    expect(normalizeForSpeech("4 m/s²", "en-IN")).toBe("four metres per second squared");
    expect(normalizeForSpeech("F_net", "en-IN")).toBe("net force");
    expect(normalizeForSpeech("F = ma", "en-IN")).toBe("force equals mass times acceleration");
    expect(normalizeForSpeech("a = F/m", "en-IN")).toBe("acceleration equals force divided by mass");
    expect(normalizeForSpeech("30 - 10 = 20", "en-IN")).toBe("thirty minus ten equals twenty");
  });

  it("converts physics units naturally in Telugu", () => {
    expect(normalizeForSpeech("5 kg", "te-IN")).toBe("ఐదు కిలోగ్రాములు");
    expect(normalizeForSpeech("30 N", "te-IN")).toBe("ముప్పై న్యూటన్లు");
    expect(normalizeForSpeech("F_net", "te-IN")).toBe("ఫలిత బలం");
  });

  it("strips Markdown, LaTeX, internal IDs, and citation metadata", () => {
    const out = normalizeForSpeech("**Force** [Ch. 5 · §5.3 · p. 201] `lesson_newton_2nd` $F = ma$", "en-IN");
    expect(out).not.toContain("**");
    expect(out).not.toContain("Ch. 5");
    expect(out).not.toContain("lesson_newton_2nd");
    expect(out).not.toContain("$");
    expect(out).toContain("force equals mass times acceleration");
  });

  it("produces deterministic cache keys sensitive to language, voice, and mode", () => {
    const a = buildTtsCacheKey({ text: "hello", language: "en-IN", voiceId: "te-in-tutor-1", mode: "read_aloud" });
    const b = buildTtsCacheKey({ text: "hello", language: "en-IN", voiceId: "te-in-tutor-1", mode: "read_aloud" });
    const c = buildTtsCacheKey({ text: "hello", language: "te-IN", voiceId: "te-in-tutor-1", mode: "read_aloud" });
    const d = buildTtsCacheKey({ text: "hello", language: "en-IN", voiceId: "en-in-tutor-7", mode: "read_aloud" });
    const e = buildTtsCacheKey({ text: "hello", language: "en-IN", voiceId: "te-in-tutor-1", mode: "explain_naturally" });
    expect(a).toBe(b);
    expect(a).not.toBe(c);
    expect(a).not.toBe(d);
    expect(a).not.toBe(e);
  });

  it("validates allowed narrator voices and splits sentences cleanly", () => {
    expect(isVoiceValid(DEFAULT_VOICE_ID)).toBe(true);
    expect(isVoiceValid("malicious_voice")).toBe(false);
    expect(splitIntoSentences("First sentence. Second sentence! Third?")).toEqual([
      "First sentence.",
      "Second sentence!",
      "Third?",
    ]);
  });
});
