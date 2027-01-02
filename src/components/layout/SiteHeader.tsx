"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Accessibility,
  ArrowRight,
  Bookmark,
  Download,
  Menu,
  RefreshCw,
  Settings,
  Activity,
  WifiOff,
  X,
} from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { VidyaBridgeLogo } from "@/components/brand/VidyaBridgeLogo";
import { StudentAvatar } from "@/components/brand/StudentAvatar";

const CENTER_NAV = [
  { href: "/", label: "Home" },
  { href: "/learn", label: "Learn" },
  { href: "/playground", label: "Playground" },
  { href: "/doubts", label: "Community" },
  { href: "/teacher", label: "For Teachers" },
];

export function SiteHeader() {
  const pathname = usePathname();
  const { isOnline, queuedCount, syncNow, setA11yOpen, learner } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    const onEsc = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfileOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", onOutside);
    document.addEventListener("keydown", onEsc);
    return () => {
      document.removeEventListener("mousedown", onOutside);
      document.removeEventListener("keydown", onEsc);
    };
  }, []);

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-5 pt-3">
      <div
        className="vb-header-row max-w-7xl mx-auto min-h-[60px] px-4 sm:px-5 py-2 rounded-2xl border flex flex-wrap items-center justify-between gap-x-3 gap-y-2 backdrop-blur-md"
        style={{
          backgroundColor: "color-mix(in srgb, var(--vb-surface) 92%, transparent)",
          borderColor: "color-mix(in srgb, var(--vb-border) 80%, transparent)",
          boxShadow: "0 4px 20px -8px rgba(21, 23, 43, 0.08)",
        }}
      >
        {/* Left: Brand logo + subtle connection dot */}
        <div className="flex items-center gap-2 shrink-0">
          <Link href="/" aria-label="VidyaBridge home" className="flex items-center">
            <VidyaBridgeLogo size={30} />
          </Link>
          <span
            className="w-2 h-2 rounded-full shrink-0"
            style={{ backgroundColor: isOnline ? "var(--vb-success)" : "#E07A2F" }}
            title={isOnline ? "Connected" : "Offline — downloaded lessons stay available"}
            aria-label={isOnline ? "Connected" : "Offline"}
          />
          {!isOnline && (
            <span className="hidden sm:inline-flex items-center gap-1 text-xs font-medium" style={{ color: "var(--vb-amber)" }}>
              <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
              Offline
            </span>
          )}
        </div>

        {/* Center: Clean 5-link navigation */}
        <nav aria-label="Primary" className="vb-desktop-nav hidden lg:flex items-center gap-1">
          {CENTER_NAV.map(({ href, label }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className="px-3.5 py-2 rounded-xl text-[14px] font-medium whitespace-nowrap transition-colors"
                style={{
                  color: active ? "var(--vb-primary)" : "var(--vb-ink-muted)",
                  backgroundColor: active ? "var(--vb-lavender)" : "transparent",
                }}
              >
                {label}
              </Link>
            );
          })}
        </nav>

        {/* Right: Accessibility, Profile Menu (with Learning DNA), Try Demo CTA */}
        <div className="flex items-center gap-2 shrink-0">
          {queuedCount > 0 && isOnline && (
            <button
              type="button"
              onClick={() => void syncNow()}
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}
              title="Sync pending offline work"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{queuedCount}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setA11yOpen(true)}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl transition-colors cursor-pointer"
            style={{
              backgroundColor: "var(--vb-surface-muted)",
              color: "var(--vb-ink)",
            }}
            aria-label="Open accessibility settings (Alt+A)"
            title="Accessibility (Alt+A)"
          >
            <Accessibility className="w-4 h-4" aria-hidden="true" />
          </button>

          {/* Profile dropdown with Learning DNA */}
          <div className="relative" ref={menuRef}>
            <button
              type="button"
              onClick={() => setProfileOpen((v) => !v)}
              aria-expanded={profileOpen}
              aria-haspopup="menu"
              aria-label={`Student profile menu (${learner?.displayName ?? "Student"})`}
              className="inline-flex items-center gap-2 p-1 rounded-full transition-transform cursor-pointer hover:scale-[1.03]"
            >
              <StudentAvatar name={learner?.displayName ?? "Lakshmi"} size={34} ring={profileOpen} />
            </button>

            {profileOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-2xl p-2 border z-50"
                style={{
                  backgroundColor: "var(--vb-surface)",
                  borderColor: "var(--vb-border)",
                  boxShadow: "var(--vb-shadow-lg)",
                }}
              >
                <div className="px-3 py-2.5 border-b mb-1" style={{ borderColor: "var(--vb-border)" }}>
                  <p className="font-heading font-bold text-sm truncate" style={{ color: "var(--vb-ink)" }}>
                    {learner?.displayName ?? "Guest Student"}
                  </p>
                  <p className="text-xs flex items-center gap-1.5 mt-0.5" style={{ color: "var(--vb-ink-muted)" }}>
                    <span
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: isOnline ? "var(--vb-success)" : "#E07A2F" }}
                    />
                    {isOnline ? "Online & synced" : "Offline mode active"}
                  </p>
                </div>
                <Link
                  role="menuitem"
                  href="/profile"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors"
                  style={{ color: "var(--vb-ink)" }}
                >
                  <Activity className="w-4 h-4" style={{ color: "var(--vb-primary)" }} aria-hidden="true" />
                  Learning DNA
                </Link>
                <Link
                  role="menuitem"
                  href="/learn?tab=glossary"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors"
                  style={{ color: "var(--vb-ink)" }}
                >
                  <Bookmark className="w-4 h-4" style={{ color: "var(--vb-ink-muted)" }} aria-hidden="true" />
                  Saved Words
                </Link>
                <Link
                  role="menuitem"
                  href="/learn?tab=lessons#downloads"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium transition-colors"
                  style={{ color: "var(--vb-ink)" }}
                >
                  <Download className="w-4 h-4" style={{ color: "var(--vb-ink-muted)" }} aria-hidden="true" />
                  Offline Downloads
                </Link>
                <Link
                  role="menuitem"
                  href="/onboarding"
                  onClick={() => setProfileOpen(false)}
                  className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm font-medium border-t mt-1 pt-2.5 transition-colors"
                  style={{ borderColor: "var(--vb-border)", color: "var(--vb-ink-muted)" }}
                >
                  <Settings className="w-4 h-4" aria-hidden="true" />
                  Switch Profile &amp; Language
                </Link>
              </div>
            )}
          </div>

          <Link
            href="/compare?mode=guided"
            className="hidden sm:inline-flex items-center gap-1.5 px-4 min-h-10 rounded-xl font-heading text-sm font-semibold text-white transition-all whitespace-nowrap hover:-translate-y-[1px]"
            style={{
              backgroundColor: "var(--vb-primary)",
              boxShadow: "0 4px 14px -4px rgba(91, 76, 240, 0.5)",
            }}
          >
            <span>Try Demo</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>

          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="vb-mobile-toggle lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-xl cursor-pointer"
            style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink)" }}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Responsive mobile drawer */}
      {mobileOpen && (
        <nav
          aria-label="Mobile"
          className="max-w-7xl mx-auto mt-2 rounded-2xl border p-3 flex flex-col gap-1"
          style={{
            backgroundColor: "var(--vb-surface)",
            borderColor: "var(--vb-border)",
            boxShadow: "var(--vb-shadow-lg)",
          }}
        >
          {CENTER_NAV.map(({ href, label }) => {
            const active = isActive(href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                className="px-3.5 py-2.5 rounded-xl text-base font-medium"
                style={{
                  backgroundColor: active ? "var(--vb-lavender)" : "transparent",
                  color: active ? "var(--vb-primary)" : "var(--vb-ink)",
                }}
              >
                {label}
              </Link>
            );
          })}
          <Link
            href="/diagnose"
            onClick={() => setMobileOpen(false)}
            className="px-3.5 py-2.5 rounded-xl text-base font-heading font-bold"
            style={{ color: "var(--vb-primary)" }}
          >
            Diagnose My Doubt
          </Link>
          <Link
            href="/ask"
            onClick={() => setMobileOpen(false)}
            className="px-3.5 py-2.5 rounded-xl text-base font-medium"
            style={{ color: "var(--vb-ink)" }}
          >
            Try Your Own Question
          </Link>
          <Link
            href="/profile"
            onClick={() => setMobileOpen(false)}
            className="px-3.5 py-2.5 rounded-xl text-base font-medium"
            style={{ color: "var(--vb-ink)" }}
          >
            Learning DNA
          </Link>
          <Link
            href="/compare?mode=guided"
            onClick={() => setMobileOpen(false)}
            className="vb-btn-primary mt-2 w-full"
          >
            <span>Try Demo</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </nav>
      )}
    </header>
  );
}
