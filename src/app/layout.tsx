import type { Metadata, Viewport } from "next";
import {
  JetBrains_Mono,
  Newsreader,
  Noto_Sans_Telugu,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/providers/AppProvider";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { AccessibilityDrawer } from "@/components/layout/AccessibilityDrawer";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  weight: ["400", "500", "600", "700"],
});

const newsreader = Newsreader({
  subsets: ["latin"],
  variable: "--font-newsreader",
  weight: ["400", "500", "600"],
});

const notoTelugu = Noto_Sans_Telugu({
  subsets: ["telugu"],
  variable: "--font-noto-telugu",
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: {
    default: "VidyaBridge — Same Wrong Answer. Different Reasons.",
    template: "%s | VidyaBridge",
  },
  description:
    "Multilingual counterfactual learning diagnostic platform helping Telugu-medium engineering students master English physics. Built for GHCI 2027.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#1E3A5F",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${newsreader.variable} ${notoTelugu.variable} ${jetbrainsMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        <meta name="color-scheme" content="light dark" />
      </head>
      <body className="min-h-screen flex flex-col antialiased">
        <a href="#main-heading" className="visually-hidden skip-link">
          Skip to main content
        </a>
        <AppProvider>
          <SiteHeader />
          <div className="flex-1 flex flex-col">{children}</div>
          <AccessibilityDrawer />
          <footer
            className="border-t mt-12 py-6 px-4 text-sm"
            style={{
              borderColor: "var(--vb-border)",
              color: "var(--vb-ink-muted)",
              backgroundColor: "var(--vb-surface-muted)",
            }}
          >
            <div className="max-w-7xl mx-auto flex flex-col sm:flex-row gap-3 items-start sm:items-center justify-between">
              <p>
                <strong style={{ color: "var(--vb-ink)" }}>VidyaBridge</strong> · GHCI 2027
                Round 2 Prototype (Problem Statement 2: Accessible Learning)
              </p>
              <p className="text-xs">
                Course material adapted from OpenStax <em>University Physics Vol. 1</em>, Ch. 5 (CC BY 4.0) ·
                Telugu glossary marked <code>ai_draft</code> pending fluent speaker review.
              </p>
            </div>
          </footer>
        </AppProvider>
      </body>
    </html>
  );
}
