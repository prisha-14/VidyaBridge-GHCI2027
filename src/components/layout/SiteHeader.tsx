"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Accessibility,
  BookOpen,
  GitFork,
  GraduationCap,
  Menu,
  MessageSquareText,
  RefreshCw,
  SlidersHorizontal,
  User,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/learn", label: "Learn", icon: BookOpen },
  { href: "/compare", label: "Live Diagnostic Demo", icon: GitFork },
  { href: "/playground", label: "Playground", icon: SlidersHorizontal },
  { href: "/doubts", label: "Doubt Commons", icon: MessageSquareText },
  { href: "/profile", label: "Learning DNA", icon: User },
  { href: "/teacher", label: "Teacher", icon: GraduationCap },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { isOnline, queuedCount, syncNow, setA11yOpen, systemStatus, learner } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header
      className="sticky top-0 z-40 border-b backdrop-blur-md"
      style={{
        borderColor: "var(--vb-border)",
        backgroundColor: "color-mix(in srgb, var(--vb-bg) 90%, transparent)",
      }}
    >
      <div className="vb-header-row max-w-7xl mx-auto px-4 sm:px-6 min-h-16 py-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-4 min-w-0">
          <Link
            href="/"
            className="flex items-center gap-2 font-semibold tracking-tight shrink-0"
            style={{ color: "var(--vb-ink)" }}
            aria-label="VidyaBridge home"
          >
            <svg
              width="30"
              height="30"
              viewBox="0 0 64 64"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect width="64" height="64" rx="14" fill="#15233B" />
              <path
                d="M12 40c8-14 32-14 40 0"
                stroke="#BE5424"
                strokeWidth="5"
                strokeLinecap="round"
              />
              <path
                d="M18 44c6-8 22-8 28 0"
                stroke="#FFFFFF"
                strokeWidth="3.5"
                strokeLinecap="round"
              />
              <circle cx="20" cy="24" r="4" fill="#087F68" />
              <circle cx="44" cy="24" r="4" fill="#F59E67" />
            </svg>
            <span className="vb-wordmark font-editorial text-xl leading-none">VidyaBridge</span>
          </Link>

          <nav aria-label="Primary" className="vb-desktop-nav hidden lg:flex items-center gap-0.5">
            {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={href}
                  href={href}
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors whitespace-nowrap"
                  )}
                  style={{
                    backgroundColor: active ? "var(--vb-cobalt-soft)" : "transparent",
                    color: active ? "var(--vb-cobalt-action)" : "var(--vb-ink-muted)",
                  }}
                  aria-current={active ? "page" : undefined}
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                  <span>{label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          {/* Honest runtime mode pill */}
          {systemStatus && !systemStatus.geminiConfigured && (
            <Link
              href="/onboarding"
              className="hidden lg:inline-flex vb-badge border"
              style={{
                backgroundColor: "var(--vb-amber-soft)",
                color: "var(--vb-amber)",
                borderColor: "color-mix(in srgb, var(--vb-amber) 35%, transparent)",
              }}
              title="Add GEMINI_API_KEY in .env.local to switch from curated mode to live generation"
            >
              Curated Mode
            </Link>
          )}

          {/* Live network / offline status */}
          <span
            className="vb-badge border"
            style={{
              backgroundColor: isOnline ? "var(--vb-sage-soft)" : "var(--vb-terracotta-soft)",
              color: isOnline ? "var(--vb-sage)" : "var(--vb-terracotta)",
              borderColor: "var(--vb-border)",
            }}
          >
            {isOnline ? (
              <>
                <Wifi className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Online</span>
              </>
            ) : (
              <>
                <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Offline</span>
              </>
            )}
          </span>

          {queuedCount > 0 && isOnline && (
            <button
              type="button"
              onClick={() => void syncNow()}
              className="vb-badge border cursor-pointer"
              style={{
                backgroundColor: "var(--vb-cobalt-soft)",
                color: "var(--vb-cobalt-action)",
                borderColor: "var(--vb-cobalt-action)",
              }}
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Sync {queuedCount}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setA11yOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 min-h-10 rounded-lg border text-sm font-medium cursor-pointer"
            style={{
              borderColor: "var(--vb-border-strong)",
              backgroundColor: "var(--vb-surface)",
              color: "var(--vb-ink)",
            }}
            aria-label="Open accessibility settings (Alt+A)"
          >
            <Accessibility className="w-4 h-4" aria-hidden="true" />
            <span className="hidden sm:inline">Access</span>
          </button>

          <Link
            href="/onboarding"
            className="hidden sm:inline-flex items-center px-2.5 min-h-10 rounded-lg text-xs font-semibold border"
            style={{
              borderColor: "var(--vb-border)",
              color: "var(--vb-ink-muted)",
              backgroundColor: "var(--vb-surface-muted)",
            }}
            aria-label={`Active profile: ${learner?.displayName ?? "Setup"}`}
          >
            {learner ? learner.displayName.split(" ")[0] : "Setup"}
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="vb-mobile-toggle lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border cursor-pointer"
            style={{ borderColor: "var(--vb-border-strong)" }}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav
          aria-label="Mobile"
          className="border-t px-4 py-3 flex flex-col gap-1"
          style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-surface)" }}
        >
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-base font-medium"
                style={{
                  backgroundColor: active ? "var(--vb-cobalt-soft)" : "transparent",
                  color: active ? "var(--vb-cobalt-action)" : "var(--vb-ink)",
                }}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
          <Link
            href="/onboarding"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium border-t mt-1 pt-3"
            style={{ borderColor: "var(--vb-border)", color: "var(--vb-ink-muted)" }}
          >
            Profile &amp; Setup ({learner?.displayName ?? "Guest"})
          </Link>
        </nav>
      )}
    </header>
  );
}
