import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { WhyVidyaBridge } from "@/components/home/WhyVidyaBridge";
import { PilotAndArchitecture } from "@/components/home/PilotAndArchitecture";

export default function ResearchPage() {
  return (
    <main className="flex-1 py-10 sm:py-14 space-y-6">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-4">
        <Link href="/" className="vb-btn-ghost text-sm">
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          Back to Home
        </Link>
        <div className="space-y-2 max-w-2xl">
          <p className="text-sm font-heading font-semibold" style={{ color: "var(--vb-primary)" }}>
            Research &amp; Methodology
          </p>
          <h1
            id="main-heading"
            tabIndex={-1}
            className="font-heading font-extrabold text-[2rem] sm:text-[2.75rem] leading-[1.1]"
            style={{ color: "var(--vb-ink)" }}
          >
            How VidyaBridge compares, measures, and works.
          </h1>
          <p className="text-[17px]" style={{ color: "var(--vb-ink-muted)" }}>
            Detailed workflow comparison, our proposed classroom pilot study, and a transparent look at the implemented architecture.
          </p>
        </div>
      </div>

      <WhyVidyaBridge />
      <PilotAndArchitecture />
    </main>
  );
}
