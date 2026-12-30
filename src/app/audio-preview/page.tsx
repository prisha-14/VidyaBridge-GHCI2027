import Link from "next/link";
import { ArrowLeft, Volume2 } from "lucide-react";

const SAMPLES = [
  {
    title: "1. Natural Indian English Explanation",
    voice: "Ananya (te-in-tutor-1 · 33y female professor, Andhra Pradesh)",
    duration: "23.6s",
    src: "/audio/samples/sample-1-en-in.wav",
    transcript:
      "Imagine you're pushing a shopping cart. The push you apply is what we call a force. A force can be a push or a pull. For example, if a five kilogram cart is pushed with thirty newtons to the right, and friction opposes it with ten newtons to the left, the net force is twenty newtons. Dividing twenty newtons by five kilograms gives an acceleration of four metres per second squared.",
  },
  {
    title: "2. Natural Telugu Explanation",
    voice: "Ananya (te-in-tutor-1 · Native Telugu)",
    duration: "30.8s",
    src: "/audio/samples/sample-2-te-in.wav",
    lang: "te",
    transcript:
      "ఒక్కసారి ఊహించుకోండి. మీరు ఒక షాపింగ్ బండిని ముందుకు నెడుతున్నారు. మీరు వేసే ఆ తోపునే మనం బలం అంటాం. ఒక వస్తువును నెట్టడం లేదా లాగడమే బలం. ఉదాహరణకు, ఐదు కిలోగ్రాముల బండిని కుడివైపుకు ముప్పై న్యూటన్ల బలంతో నెడితే, ఎడమవైపుకు పది న్యూటన్ల ఘర్షణ వ్యతిరేకిస్తుంది. అప్పుడు ఫలిత బలం ఇరవై న్యూటన్లు అవుతుంది. త్వరణం అంటే ఫలిత బలాన్ని ద్రవ్యరాశితో భాగించడం — అంటే నాలుగు మీటర్లు ప్రతి సెకను స్క్వేర్.",
  },
  {
    title: "3. Telugu-English Mixed Explanation",
    voice: "Ananya (te-in-tutor-1 · Contemporary classroom code-switching)",
    duration: "33.4s",
    src: "/audio/samples/sample-3-te-en-mixed.wav",
    transcript:
      "ఒక్కసారి ఊహించుకోండి. మీరు ఒక shopping cart ని ముందుకు నెడుతున్నారు. మీరు ఇచ్చే ఆ push నే మనం force అంటాం. అంటే, ఒక వస్తువును నెట్టడం లేదా లాగడం అన్నమాట. ఒకవేళ five kilograms బండిని thirty newtons force తో right కు నెడితే, ten newtons friction left కు oppose చేస్తుంది. కాబట్టి net force equals thirty minus ten, అంటే twenty newtons. ఇప్పుడు acceleration equals twenty divided by five, అంటే four metres per second squared.",
  },
];

const ALTERNATES = [
  {
    title: "Alternate Voice A — Kavya (22y Telugu Host)",
    voice: "te-in-training-1",
    src: "/audio/samples/preview-te-training-1.wav",
  },
  {
    title: "Alternate Voice B — Divya (37y Indian English Teacher)",
    voice: "en-in-tutor-7",
    src: "/audio/samples/preview-en-tutor-7.wav",
  },
];

export default function AudioPreviewPage() {
  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8 w-full">
      <Link href="/" className="vb-btn-ghost text-sm">
        <ArrowLeft className="w-4 h-4" />
        Back to Home
      </Link>

      <div className="space-y-2">
        <p className="text-sm font-heading font-semibold inline-flex items-center gap-1.5" style={{ color: "var(--vb-primary)" }}>
          <Volume2 className="w-4 h-4" />
          Voice Evaluation Samples
        </p>
        <h1 id="main-heading" tabIndex={-1} className="font-heading font-extrabold text-[2rem] sm:text-[2.5rem] leading-tight">
          Listen &amp; compare narrator voices
        </h1>
        <p className="text-[16px]" style={{ color: "var(--vb-ink-muted)" }}>
          Generated with Gemini 3.8 Flash TTS using your existing API key. Please listen directly before finalizing the default voice.
        </p>
      </div>

      <div className="space-y-5">
        {SAMPLES.map((s) => (
          <section key={s.src} className="vb-card p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-heading font-bold text-lg">{s.title}</h2>
                <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>{s.voice}</p>
              </div>
              <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                {s.duration}
              </span>
            </div>
            <audio controls preload="metadata" src={s.src} className="w-full" />
            <p className={`text-sm leading-relaxed rounded-2xl p-4 ${s.lang === "te" ? "font-telugu" : ""}`} lang={s.lang} style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink)" }}>
              {s.transcript}
            </p>
          </section>
        ))}
      </div>

      <section className="vb-card p-6 space-y-4">
        <h2 className="font-heading font-bold text-lg">Alternate Narrator Previews</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {ALTERNATES.map((a) => (
            <div key={a.src} className="rounded-2xl p-4 space-y-2.5" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
              <div>
                <p className="font-heading font-bold text-sm">{a.title}</p>
                <p className="text-xs font-mono-tech" style={{ color: "var(--vb-ink-muted)" }}>{a.voice}</p>
              </div>
              <audio controls preload="metadata" src={a.src} className="w-full" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
