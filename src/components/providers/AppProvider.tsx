"use client";

import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { AccessibilityPrefs, Learner, SystemStatus } from "@/types/domain";
import { flushOfflineQueue, getPendingSyncCount } from "@/lib/offline/db";

const DEFAULT_PREFS: AccessibilityPrefs = {
  fontScale: 100,
  theme: "light",
  highContrast: false,
  dyslexiaSpacing: false,
  reducedMotion: false,
  ttsRate: 0.95,
  captionsEnabled: true,
};

interface AppContextValue {
  learner: Learner | null;
  setActiveLearner: (l: Learner) => void;
  updatePrefs: (patch: Partial<AccessibilityPrefs>) => Promise<void>;
  prefs: AccessibilityPrefs;
  isOnline: boolean;
  queuedCount: number;
  refreshQueueCount: () => Promise<void>;
  syncNow: () => Promise<number>;
  systemStatus: SystemStatus | null;
  a11yOpen: boolean;
  setA11yOpen: (open: boolean) => void;
  announce: (msg: string) => void;
}

const AppContext = createContext<AppContextValue | null>(null);
const LEARNER_KEY = "vidyabridge_active_learner_id";
const PREFS_KEY = "vidyabridge_a11y_prefs";

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [learner, setLearner] = useState<Learner | null>(null);
  const [prefs, setPrefs] = useState<AccessibilityPrefs>(DEFAULT_PREFS);
  const [isOnline, setIsOnline] = useState(true);
  const [queuedCount, setQueuedCount] = useState(0);
  const [systemStatus, setSystemStatus] = useState<SystemStatus | null>(null);
  const [a11yOpen, setA11yOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const prefsHydratedRef = useRef(false);

  const announce = useCallback((msg: string) => {
    setAnnouncement("");
    requestAnimationFrame(() => setAnnouncement(msg));
  }, []);

  const refreshQueueCount = useCallback(async () => {
    const count = await getPendingSyncCount();
    setQueuedCount(count);
  }, []);

  const syncNow = useCallback(async () => {
    try {
      const { synced } = await flushOfflineQueue();
      await refreshQueueCount();
      if (synced > 0) announce(`Synced ${synced} offline record(s).`);
      return synced;
    } catch {
      return 0;
    }
  }, [announce, refreshQueueCount]);

  // Apply accessibility prefs directly to <html>
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--vb-font-scale", String(prefs.fontScale / 100));
    root.setAttribute("data-font-scale", String(prefs.fontScale));
    if (prefs.theme === "system") {
      root.removeAttribute("data-theme");
    } else {
      root.setAttribute("data-theme", prefs.theme);
    }
    root.setAttribute("data-high-contrast", String(prefs.highContrast));
    root.setAttribute("data-dyslexia", String(prefs.dyslexiaSpacing));
    root.setAttribute("data-reduced-motion", String(prefs.reducedMotion));
    if (prefsHydratedRef.current) {
      try {
        localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
      } catch {
        // ignore storage errors
      }
    }
  }, [prefs]);

  // Initial load: local prefs, learners, status, service worker, online listener
  useEffect(() => {
    queueMicrotask(() => {
      setIsOnline(navigator.onLine);
      try {
        const savedPrefs = localStorage.getItem(PREFS_KEY);
        if (savedPrefs) setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(savedPrefs) });
      } catch {
        // ignore
      } finally {
        prefsHydratedRef.current = true;
      }
    });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Non-fatal in restricted environments
      });
    }

    const onOnline = () => {
      setIsOnline(true);
      announce("Back online. Syncing any saved attempts.");
      void syncNow();
    };
    const onOffline = () => {
      setIsOnline(false);
      announce("You are offline. Downloaded lesson packs remain available.");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    const onKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === "a") {
        e.preventDefault();
        setA11yOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKey);

    void getPendingSyncCount().then((count) => setQueuedCount(count));

    fetch("/api/status")
      .then((r) => (r.ok ? r.json() : null))
      .then((st) => st && setSystemStatus(st))
      .catch(() => {});

    fetch("/api/learners")
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { learners?: Learner[] } | null) => {
        const list = data?.learners ?? [];
        if (list.length === 0) return;
        const storedId = localStorage.getItem(LEARNER_KEY);
        const found =
          list.find((l) => l.id === storedId) ??
          list.find((l) => l.id === "learner_guest_real") ??
          list[0];
        setLearner(found);
      })
      .catch(() => {});

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("keydown", onKey);
    };
  }, [announce, refreshQueueCount, syncNow]);

  const setActiveLearner = useCallback((l: Learner) => {
    setLearner(l);
    setPrefs(l.accessibilityPrefs ?? DEFAULT_PREFS);
    try {
      localStorage.setItem(LEARNER_KEY, l.id);
    } catch {
      // ignore
    }
  }, []);

  const updatePrefs = useCallback(
    async (patch: Partial<AccessibilityPrefs>) => {
      const merged = { ...prefs, ...patch };
      setPrefs(merged);
      if (learner) {
        const updated = { ...learner, accessibilityPrefs: merged };
        setLearner(updated);
        try {
          await fetch(`/api/learners/${learner.id}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ accessibilityPrefs: merged }),
          });
        } catch {
          // Offline-safe: still applied locally
        }
      }
    },
    [learner, prefs]
  );

  return (
    <AppContext.Provider
      value={{
        learner,
        setActiveLearner,
        updatePrefs,
        prefs,
        isOnline,
        queuedCount,
        refreshQueueCount,
        syncNow,
        systemStatus,
        a11yOpen,
        setA11yOpen,
        announce,
      }}
    >
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="visually-hidden"
      >
        {announcement}
      </div>
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
