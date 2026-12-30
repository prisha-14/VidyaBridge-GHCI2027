import type { Metadata, Viewport } from "next";
import Link from "next/link";
import {
  Inter,
  JetBrains_Mono,
  Noto_Sans_Telugu,
  Plus_Jakarta_Sans,
} from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/providers/AppProvider";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { AccessibilityDrawer } from "@/components/layout/AccessibilityDrawer";
import { VidyaBridgeLogo } from "@/components/brand/VidyaBridgeLogo";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-heading",
  weight: ["500", "600", "700", "800"],
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  weight: ["400", "500", "600", "700"],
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
  metadataBase: new URL("https://vidyabridge-chi.vercel.app"),
  title: {
    default: "VidyaBridge — Same Wrong Answer. Different Reasons.",
    template: "%s | VidyaBridge",
  },
  description:
    "Interactive multilingual diagnostic learning that identifies whether language, vocabulary, concepts, or foundations are holding students back.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#5B4CF0",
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
      className={`${plusJakarta.variable} ${inter.variable} ${notoTelugu.variable} ${jetbrainsMono.variable}`}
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
            className="mt-16 border-t py-10 px-4 sm:px-6"
            style={{
              borderColor: "var(--vb-border)",
              color: "var(--vb-ink-muted)",
              backgroundColor: "var(--vb-surface)",
            }}
          >
            <div className="max-w-7xl mx-auto flex flex-col md:flex-row gap-6 items-start md:items-center justify-between">
              <div className="space-y-2">
                <VidyaBridgeLogo size={26} />
                <p className="text-xs leading-relaxed max-w-md">
                  GHCI 2027 Round 2 Prototype · Problem Statement 2: Accessible Learning.
                  Physics content adapted from OpenStax <em>University Physics Vol. 1</em>, Ch. 5 (CC BY 4.0).
                </p>
              </div>
              <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2 text-sm font-medium">
                <Link href="/compare" className="hover:underline" style={{ color: "var(--vb-ink)" }}>
                  Interactive Demo
                </Link>
                <Link href="/learn" className="hover:underline" style={{ color: "var(--vb-ink)" }}>
                  Learn
                </Link>
                <Link href="/playground" className="hover:underline" style={{ color: "var(--vb-ink)" }}>
                  Playground
                </Link>
                <Link href="/research" className="hover:underline" style={{ color: "var(--vb-ink)" }}>
                  Research &amp; Pilot
                </Link>
                <Link href="/teacher" className="hover:underline" style={{ color: "var(--vb-ink)" }}>
                  For Teachers
                </Link>
              </nav>
            </div>
          </footer>
        </AppProvider>
      </body>
    </html>
  );
}
