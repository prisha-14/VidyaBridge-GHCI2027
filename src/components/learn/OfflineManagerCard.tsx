"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Download, RefreshCw, WifiOff } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { listOfflinePacks, getAudioCacheStats } from "@/lib/offline/db";

const LAST_SYNC_KEY = "vidyabridge_last_sync_at";

export function OfflineManagerCard({
  onDownloadSample,
  downloading,
}: {
  onDownloadSample?: () => Promise<void>;
  downloading?: boolean;
}) {
  const { isOnline, queuedCount, syncNow } = useApp();
  const [packCount, setPackCount] = useState(0);
  const [audioCount, setAudioCount] = useState(0);
  const [approxKb, setApproxKb] = useState(0);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    void (async () => {
      const [packs, audioStats] = await Promise.all([listOfflinePacks(), getAudioCacheStats()]);
      setPackCount(packs.length);
      setAudioCount(audioStats.count);
      const bytes = new Blob([JSON.stringify(packs)]).size + audioStats.totalBytes;
      setApproxKb(Math.round(bytes / 1024));
      try {
        setLastSync(localStorage.getItem(LAST_SYNC_KEY));
      } catch {
        // ignore
      }
    })();
  }, [queuedCount, downloading]);

  const handleSync = async () => {
    setSyncing(true);
    try {
      await syncNow();
      const stamp = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setLastSync(stamp);
      try {
        localStorage.setItem(LAST_SYNC_KEY, stamp);
      } catch {
        // ignore
      }
    } finally {
      setSyncing(false);
    }
  };

  return (
    <section
      id="downloads"
      className="rounded-2xl overflow-hidden"
      style={{ backgroundColor: "var(--vb-surface)", boxShadow: "var(--vb-shadow-xs)", border: "1px solid var(--vb-border)" }}
    >
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        aria-expanded={expanded}
        className="w-full px-5 py-4 flex flex-wrap items-center justify-between gap-3 cursor-pointer text-left"
      >
        <div className="flex items-center gap-3">
          <span
            className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: packCount > 0 ? "var(--vb-mint)" : "var(--vb-lavender)",
              color: packCount > 0 ? "var(--vb-success)" : "var(--vb-primary)",
            }}
          >
            {isOnline ? <Download className="w-4 h-4" /> : <WifiOff className="w-4 h-4" />}
          </span>
          <div>
            <p className="font-heading font-bold text-sm" style={{ color: "var(--vb-ink)" }}>
              Offline Downloads
            </p>
            <p className="text-xs" style={{ color: "var(--vb-ink-muted)" }}>
              {packCount > 0 || audioCount > 0
                ? `${packCount} lesson pack(s) · ${audioCount} audio clip(s) saved (~${approxKb} KB)`
                : "Save lessons and neural audio for internet-free study"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {packCount > 0 && (
            <span className="vb-badge" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-success)" }}>
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
              Ready offline
            </span>
          )}
          {expanded ? <ChevronUp className="w-4 h-4" style={{ color: "var(--vb-ink-muted)" }} /> : <ChevronDown className="w-4 h-4" style={{ color: "var(--vb-ink-muted)" }} />}
        </div>
      </button>

      {expanded && (
        <div className="px-5 pb-5 pt-2 border-t space-y-4 text-xs" style={{ borderColor: "var(--vb-border)" }}>
          <div className="grid sm:grid-cols-3 gap-3">
            <div className="rounded-xl p-3" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
              <span style={{ color: "var(--vb-ink-muted)" }}>Waiting to sync</span>
              <p className="font-heading font-bold text-base mt-0.5">{queuedCount}</p>
            </div>
            <div className="rounded-xl p-3" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
              <span style={{ color: "var(--vb-ink-muted)" }}>Last synced</span>
              <p className="font-heading font-bold text-base mt-0.5">{lastSync ?? "Up to date"}</p>
            </div>
            <div className="rounded-xl p-3" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
              <span style={{ color: "var(--vb-ink-muted)" }}>Connection</span>
              <p className="font-heading font-bold text-base mt-0.5">{isOnline ? "Online" : "Offline"}</p>
            </div>
          </div>

          <p className="leading-relaxed" style={{ color: "var(--vb-ink-muted)" }}>
            Saved lessons, glossary terms, physics playground, and diagnostic checks run offline. Conversational AI tutoring and cloud syncing need a connection.
          </p>

          <div className="flex flex-wrap gap-2">
            {onDownloadSample && (
              <button
                type="button"
                disabled={!isOnline || downloading}
                onClick={() => void onDownloadSample()}
                className="vb-btn-secondary text-xs min-h-9 py-1.5"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                {downloading ? "Downloading…" : "Save Newton’s 2nd Law Pack"}
              </button>
            )}
            <button
              type="button"
              disabled={!isOnline || syncing || queuedCount === 0}
              onClick={() => void handleSync()}
              className="vb-btn-secondary text-xs min-h-9 py-1.5"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
              {syncing ? "Syncing…" : "Sync Now"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
