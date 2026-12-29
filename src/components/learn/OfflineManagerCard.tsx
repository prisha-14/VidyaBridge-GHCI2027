"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, CloudOff, Download, RefreshCw, Wifi, WifiOff } from "lucide-react";
import { useApp } from "@/components/providers/AppProvider";
import { listOfflinePacks } from "@/lib/offline/db";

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
  const [approxKb, setApproxKb] = useState(0);
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    void (async () => {
      const packs = await listOfflinePacks();
      setPackCount(packs.length);
      const bytes = new Blob([JSON.stringify(packs)]).size;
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
    <section className="vb-card p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold flex items-center gap-2">
          {isOnline ? (
            <Wifi className="w-4 h-4" style={{ color: "var(--vb-sage)" }} aria-hidden="true" />
          ) : (
            <WifiOff className="w-4 h-4" style={{ color: "var(--vb-terracotta)" }} aria-hidden="true" />
          )}
          <span>Offline Learning &amp; Sync Status</span>
        </h2>
        <span
          className="vb-badge"
          style={{
            backgroundColor: packCount > 0 ? "var(--vb-sage-soft)" : "var(--vb-surface-muted)",
            color: packCount > 0 ? "var(--vb-sage)" : "var(--vb-ink-muted)",
          }}
        >
          {packCount > 0 ? (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> {packCount} pack(s) saved (~{approxKb} KB)
            </>
          ) : (
            <>
              <CloudOff className="w-3.5 h-3.5" aria-hidden="true" /> No packs downloaded yet
            </>
          )}
        </span>
      </div>

      <div className="grid sm:grid-cols-3 gap-3 text-xs">
        <div className="vb-card-muted p-3 space-y-0.5">
          <div style={{ color: "var(--vb-ink-muted)" }}>Pending offline responses</div>
          <div className="text-base font-bold font-mono-tech tabular-nums">{queuedCount}</div>
        </div>
        <div className="vb-card-muted p-3 space-y-0.5">
          <div style={{ color: "var(--vb-ink-muted)" }}>Last synced</div>
          <div className="text-base font-bold font-mono-tech">{lastSync ?? "Not needed yet"}</div>
        </div>
        <div className="vb-card-muted p-3 space-y-0.5">
          <div style={{ color: "var(--vb-ink-muted)" }}>Connection</div>
          <div className="text-base font-bold">{isOnline ? "Online" : "Offline"}</div>
        </div>
      </div>

      <div className="text-xs leading-relaxed space-y-1" style={{ color: "var(--vb-ink-muted)" }}>
        <p>
          <strong>Works offline:</strong> Downloaded OpenStax passages, bilingual glossary, deterministic Physics Verifier, Bayesian diagnostic checks, and interactive Physics Playground.
        </p>
        <p>
          <strong>Requires internet:</strong> Live Gemini conversational Tutor, Gemini PDF multimodal extraction, fresh cloud re-synthesis, and syncing responses to Supabase.
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {onDownloadSample && (
          <button
            type="button"
            disabled={!isOnline || downloading}
            onClick={() => void onDownloadSample()}
            className="vb-btn-secondary text-xs min-h-9 py-1.5"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{downloading ? "Downloading pack…" : "Download Newton’s 2nd Law Pack"}</span>
          </button>
        )}
        <button
          type="button"
          disabled={!isOnline || queuedCount === 0 || syncing}
          onClick={() => void handleSync()}
          className="vb-btn-secondary text-xs min-h-9 py-1.5 disabled:opacity-50"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} aria-hidden="true" />
          <span>{syncing ? "Syncing…" : `Sync Pending (${queuedCount})`}</span>
        </button>
      </div>
    </section>
  );
}
