"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Archive, CheckCircle2, ExternalLink, FileUp, History, Layers, Pencil, Plus, RotateCcw, Send } from "lucide-react";

interface StudioItem {
  id: string;
  workspace_mode: "demo" | "production";
  item_type: "subject" | "chapter" | "concept" | "question" | "variant";
  parent_id: string | null;
  subject_name: string;
  title: string;
  body_en: string;
  body_te: string;
  prerequisites: string[];
  expected_answer: string | null;
  validation_status: string;
  variants: Array<{ changedFactor?: string; prompt?: string }>;
  status: "draft" | "approved" | "published" | "archived";
  version: number;
  updated_by: string;
  updated_at: string;
}

interface StudioVersion {
  id: string;
  item_id: string;
  version: number;
  status: string;
  changes_summary: string;
  updated_by: string;
  created_at: string;
}

export function ContentStudio() {
  const [workspaceMode, setWorkspaceMode] = useState<"demo" | "production">("demo");
  const [teacherKey, setTeacherKey] = useState("");
  const [teacherKeyConfigured, setTeacherKeyConfigured] = useState(false);
  const [storageMode, setStorageMode] = useState<"supabase" | "unconfigured">("supabase");

  const [items, setItems] = useState<StudioItem[]>([]);
  const [versions, setVersions] = useState<StudioVersion[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Create form
  const [itemType, setItemType] = useState<StudioItem["item_type"]>("question");
  const [subjectName, setSubjectName] = useState("Electrical Engineering");
  const [title, setTitle] = useState("");
  const [bodyEn, setBodyEn] = useState("");
  const [bodyTe, setBodyTe] = useState("");
  const [expectedAnswer, setExpectedAnswer] = useState("");
  const [autoVariants, setAutoVariants] = useState(true);
  const [saving, setSaving] = useState(false);
  const [importingFile, setImportingFile] = useState(false);
  const [historyItemId, setHistoryItemId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editBodyEn, setEditBodyEn] = useState("");
  const [editBodyTe, setEditBodyTe] = useState("");
  const [editAnswer, setEditAnswer] = useState("");

  const load = useCallback(async (mode: "demo" | "production") => {
    setLoading(true);
    try {
      const res = await fetch(`/api/studio?scope=${mode}`);
      if (res.ok) {
        const d = await res.json();
        setItems(d.items ?? []);
        setVersions(d.versions ?? []);
        setTeacherKeyConfigured(Boolean(d.teacherKeyConfigured));
        setStorageMode(d.storage === "unconfigured" ? "unconfigured" : "supabase");
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function fetchScope() {
      try {
        const res = await fetch(`/api/studio?scope=${workspaceMode}`);
        if (!cancelled && res.ok) {
          const d = await res.json();
          setItems(d.items ?? []);
          setVersions(d.versions ?? []);
          setTeacherKeyConfigured(Boolean(d.teacherKeyConfigured));
          setStorageMode(d.storage === "unconfigured" ? "unconfigured" : "supabase");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void fetchScope();
    return () => {
      cancelled = true;
    };
  }, [workspaceMode]);

  const authHeaders = (): Record<string, string> => ({
    "Content-Type": "application/json",
    ...(workspaceMode === "production" && teacherKey.trim()
      ? { "x-teacher-key": teacherKey.trim() }
      : {}),
  });

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < 2) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/studio", {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({
          workspaceMode,
          itemType,
          subjectName,
          title: title.trim(),
          bodyEn: bodyEn.trim(),
          bodyTe: bodyTe.trim(),
          expectedAnswer: expectedAnswer.trim() || undefined,
          autoGenerateVariants: itemType === "question" && autoVariants,
          updatedBy: workspaceMode === "demo" ? "Judge Demo Sandbox" : "Authorized Teacher",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to create item.");
      setTitle("");
      setBodyEn("");
      setBodyTe("");
      setExpectedAnswer("");
      setNotice(`Saved v1 (${data.item.validation_status}) in ${workspaceMode} workspace.`);
      await load(workspaceMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save item.");
    } finally {
      setSaving(false);
    }
  };

  const handleImportPdfOrImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingFile(true);
    setError(null);
    setNotice(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/questions/extract", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Extraction failed.");
      const extracted = String(data.extractedText ?? "").trim();
      setItemType("question");
      setTitle(file.name.replace(/\.[^.]+$/, "").slice(0, 80) || "Imported question");
      if (/[\u0C00-\u0C7F]/.test(extracted)) setBodyTe(extracted);
      else setBodyEn(extracted);
      setNotice(`Imported text from ${file.name} via ${data.method}. Review and save below.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not import file.");
    } finally {
      setImportingFile(false);
      e.target.value = "";
    }
  };

  const handleSaveEdit = async (id: string) => {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/studio/${id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({
          action: "edit",
          bodyEn: editBodyEn,
          bodyTe: editBodyTe,
          expectedAnswer: editAnswer.trim() || undefined,
          updatedBy: workspaceMode === "demo" ? "Judge Demo Sandbox" : "Authorized Teacher",
          changesSummary: "Edited question text / Telugu translation",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Edit failed.");
      setEditingId(null);
      setNotice(`Saved edits as v${data.item.version}.`);
      await load(workspaceMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Edit failed.");
    }
  };

  const runAction = async (id: string, action: "approve" | "publish" | "archive" | "restore_version", restoreVersionNumber?: number) => {
    setError(null);
    setNotice(null);
    try {
      const res = await fetch(`/api/studio/${id}`, {
        method: "PATCH",
        headers: authHeaders(),
        body: JSON.stringify({
          action,
          restoreVersionNumber,
          updatedBy: workspaceMode === "demo" ? "Judge Demo Sandbox" : "Authorized Teacher",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Action failed.");
      setNotice(`Updated to v${data.item.version} (${data.item.status}).`);
      await load(workspaceMode);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    }
  };

  return (
    <section className="space-y-6" aria-labelledby="content-studio-heading">
      <div className="vb-card p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-heading font-semibold inline-flex items-center gap-1.5" style={{ color: "var(--vb-primary)" }}>
            <Layers className="w-4 h-4" />
            Dynamic Supabase Content Studio
          </p>
          <h2 id="content-studio-heading" className="font-heading font-extrabold text-2xl">
            Subjects → Chapters → Concepts → Questions
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--vb-ink-muted)" }}>
            Published items appear to students immediately with zero redeployment. Experiment safely in the isolated <strong>Demo Workspace</strong>.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-2xl shrink-0" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
          {(["demo", "production"] as const).map((m) => (
            <button
              key={m}
              type="button"
              aria-pressed={workspaceMode === m}
              onClick={() => setWorkspaceMode(m)}
              className="px-4 py-2 rounded-xl text-xs font-heading font-bold capitalize cursor-pointer"
              style={{
                backgroundColor: workspaceMode === m ? "var(--vb-surface)" : "transparent",
                color: workspaceMode === m ? "var(--vb-primary)" : "var(--vb-ink-muted)",
              }}
            >
              {m === "demo" ? "Demo Workspace" : "Production"}
            </button>
          ))}
        </div>
      </div>

      {storageMode === "unconfigured" && (
        <div className="rounded-2xl p-4 text-xs leading-relaxed" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-lavender-ink)" }}>
          <strong>Local file mode detected:</strong> Content Studio persists dynamic subjects, versions, and published items in Supabase. Add Supabase keys to <code>.env.local</code> or use the live Vercel deployment to create and publish items here.
        </div>
      )}

      {workspaceMode === "production" && (
        <div className="rounded-2xl p-4 flex flex-wrap items-center gap-3 text-xs" style={{ backgroundColor: "var(--vb-peach)", color: "var(--vb-peach-ink)" }}>
          <span className="flex-1 min-w-52">
            <strong>Server-side authorisation:</strong>{" "}
            {teacherKeyConfigured
              ? "Enter your Teacher Studio key to edit or publish production content."
              : "TEACHER_STUDIO_KEY is not configured in server env — production writes fail closed (403). Use Demo Workspace to test."}
          </span>
          <input
            type="password"
            value={teacherKey}
            onChange={(e) => setTeacherKey(e.target.value)}
            placeholder="Teacher key"
            className="rounded-xl border px-3 py-1.5 text-xs bg-white text-[#15172B]"
            style={{ borderColor: "var(--vb-border-strong)" }}
          />
        </div>
      )}

      {notice && <p className="text-xs font-medium px-4 py-2.5 rounded-xl" style={{ backgroundColor: "var(--vb-mint)", color: "var(--vb-success)" }}>{notice}</p>}
      {error && <p role="alert" className="text-xs font-medium px-4 py-2.5 rounded-xl" style={{ backgroundColor: "var(--vb-crimson-soft)", color: "var(--vb-crimson)" }}>{error}</p>}

      {/* Create Form */}
      <form onSubmit={handleCreate} className="vb-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading font-bold text-base flex items-center gap-2">
            <Plus className="w-4 h-4" style={{ color: "var(--vb-primary)" }} />
            Add Content Item
          </h3>
          <label className="vb-btn-secondary text-xs min-h-8 py-1 px-3 cursor-pointer inline-flex items-center gap-1.5">
            <FileUp className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{importingFile ? "Extracting…" : "Import PDF / Image"}</span>
            <input
              type="file"
              accept="application/pdf,image/png,image/jpeg,image/webp"
              onChange={(e) => void handleImportPdfOrImage(e)}
              disabled={importingFile}
              className="sr-only"
            />
          </label>
        </div>
        <div className="grid sm:grid-cols-3 gap-3">
          <label className="text-xs space-y-1">
            <span className="font-semibold">Type</span>
            <select
              value={itemType}
              onChange={(e) => setItemType(e.target.value as StudioItem["item_type"])}
              className="w-full rounded-xl border px-3 py-2 text-sm"
              style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
            >
              <option value="subject">Subject</option>
              <option value="chapter">Chapter</option>
              <option value="concept">Concept</option>
              <option value="question">Question</option>
              <option value="variant">Variant</option>
            </select>
          </label>
          <label className="text-xs space-y-1">
            <span className="font-semibold">Subject</span>
            <input
              type="text"
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 text-sm"
              style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
            />
          </label>
          <label className="text-xs space-y-1">
            <span className="font-semibold">Title</span>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Ohm's Law DC Circuit Check"
              className="w-full rounded-xl border px-3 py-2 text-sm"
              style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
            />
          </label>
        </div>

        <div className="grid sm:grid-cols-2 gap-3">
          <label className="text-xs space-y-1">
            <span className="font-semibold">Content / Question (English)</span>
            <textarea
              rows={2}
              value={bodyEn}
              onChange={(e) => setBodyEn(e.target.value)}
              placeholder="A 12 V battery is connected across a 4 Ω resistor. Find current."
              className="w-full rounded-xl border p-2.5 text-sm"
              style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
            />
          </label>
          <label className="text-xs space-y-1">
            <span className="font-semibold">Telugu Translation (optional)</span>
            <textarea
              rows={2}
              value={bodyTe}
              onChange={(e) => setBodyTe(e.target.value)}
              placeholder="12 V బ్యాటరీకి 4 Ω నిరోధం కనెక్ట్ చేస్తే విద్యుత్ ప్రవాహం ఎంత?"
              className="w-full rounded-xl border p-2.5 text-sm font-telugu"
              style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <input
              type="text"
              value={expectedAnswer}
              onChange={(e) => setExpectedAnswer(e.target.value)}
              placeholder="Expected answer (auto-verified)"
              className="rounded-xl border px-3 py-2 text-xs w-72 max-w-full"
              style={{ borderColor: "var(--vb-border)", backgroundColor: "var(--vb-bg)" }}
            />
            {itemType === "question" && (
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={autoVariants} onChange={(e) => setAutoVariants(e.target.checked)} />
                Auto-generate bilingual variants &amp; verify
              </label>
            )}
          </div>
          <button type="submit" disabled={saving} className="vb-btn-primary text-sm">
            {saving ? "Saving…" : `Save to ${workspaceMode === "demo" ? "Demo" : "Production"}`}
          </button>
        </div>
      </form>

      {/* Items List */}
      <div className="space-y-3">
        {loading ? (
          <div className="vb-card p-6 text-sm animate-pulse">Loading Content Studio…</div>
        ) : items.length === 0 ? (
          <div className="vb-card p-6 text-sm" style={{ color: "var(--vb-ink-muted)" }}>
            No items in the {workspaceMode} workspace yet. Add your first dynamic question or chapter above.
          </div>
        ) : (
          items.map((item) => {
            const itemVersions = versions.filter((v) => v.item_id === item.id);
            return (
              <article key={item.id} className="vb-card p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="vb-badge" style={{ backgroundColor: "var(--vb-lavender)", color: "var(--vb-primary)" }}>
                        {item.item_type}
                      </span>
                      <span className="vb-badge" style={{ backgroundColor: "var(--vb-surface-muted)", color: "var(--vb-ink)" }}>
                        {item.subject_name}
                      </span>
                      <span
                        className="vb-badge"
                        style={{
                          backgroundColor: item.status === "published" ? "var(--vb-mint)" : "var(--vb-peach)",
                          color: item.status === "published" ? "var(--vb-success)" : "var(--vb-amber)",
                        }}
                      >
                        {item.status} · v{item.version}
                      </span>
                      <span className="text-[11px]" style={{ color: "var(--vb-ink-muted)" }}>
                        {item.validation_status.replace(/_/g, " ")}
                      </span>
                    </div>
                    <h4 className="font-heading font-bold text-base">{item.title}</h4>
                  </div>

                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (editingId === item.id) {
                          setEditingId(null);
                        } else {
                          setEditingId(item.id);
                          setEditBodyEn(item.body_en);
                          setEditBodyTe(item.body_te);
                          setEditAnswer(item.expected_answer ?? "");
                        }
                      }}
                      className="vb-btn-secondary text-xs min-h-8 py-1 px-2.5"
                    >
                      <Pencil className="w-3.5 h-3.5" /> Edit
                    </button>
                    {item.status !== "approved" && item.status !== "published" && (
                      <button type="button" onClick={() => void runAction(item.id, "approve")} className="vb-btn-secondary text-xs min-h-8 py-1 px-2.5">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                    )}
                    {item.status !== "published" && (
                      <button type="button" onClick={() => void runAction(item.id, "publish")} className="vb-btn-primary text-xs min-h-8 py-1 px-2.5">
                        <Send className="w-3.5 h-3.5" /> Publish
                      </button>
                    )}
                    {item.status !== "archived" && (
                      <button type="button" onClick={() => void runAction(item.id, "archive")} className="vb-btn-secondary text-xs min-h-8 py-1 px-2.5">
                        <Archive className="w-3.5 h-3.5" /> Archive
                      </button>
                    )}
                    <Link
                      href={`/ask?q=${encodeURIComponent(item.body_te || item.body_en || item.title)}`}
                      className="vb-btn-ghost text-xs"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Preview
                    </Link>
                    <button
                      type="button"
                      onClick={() => setHistoryItemId(historyItemId === item.id ? null : item.id)}
                      className="vb-btn-ghost text-xs"
                    >
                      <History className="w-3.5 h-3.5" /> History ({itemVersions.length})
                    </button>
                  </div>
                </div>

                {editingId === item.id ? (
                  <div className="rounded-xl p-3 space-y-2.5 text-xs" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                    <textarea
                      rows={2}
                      value={editBodyEn}
                      onChange={(e) => setEditBodyEn(e.target.value)}
                      placeholder="English text"
                      className="w-full rounded-lg border p-2 text-xs bg-white text-[#15172B]"
                      style={{ borderColor: "var(--vb-border)" }}
                    />
                    <textarea
                      rows={2}
                      value={editBodyTe}
                      onChange={(e) => setEditBodyTe(e.target.value)}
                      placeholder="Telugu translation"
                      className="w-full rounded-lg border p-2 text-xs font-telugu bg-white text-[#15172B]"
                      style={{ borderColor: "var(--vb-border)" }}
                    />
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={editAnswer}
                        onChange={(e) => setEditAnswer(e.target.value)}
                        placeholder="Expected answer"
                        className="rounded-lg border px-2.5 py-1.5 text-xs bg-white text-[#15172B]"
                        style={{ borderColor: "var(--vb-border)" }}
                      />
                      <button type="button" onClick={() => void handleSaveEdit(item.id)} className="vb-btn-primary text-xs min-h-8 py-1 px-3">
                        Save New Version
                      </button>
                      <button type="button" onClick={() => setEditingId(null)} className="vb-btn-ghost text-xs">
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    {item.body_en && <p className="text-sm">{item.body_en}</p>}
                    {item.body_te && <p className="text-sm font-telugu" lang="te" style={{ color: "var(--vb-ink-muted)" }}>{item.body_te}</p>}
                  </>
                )}
                {item.expected_answer && (
                  <p className="text-xs font-mono-tech" style={{ color: "var(--vb-success)" }}>
                    Expected answer: {item.expected_answer}
                  </p>
                )}

                {historyItemId === item.id && (
                  <div className="rounded-xl p-3 space-y-1.5 text-xs" style={{ backgroundColor: "var(--vb-surface-muted)" }}>
                    {itemVersions.map((ver) => (
                      <div key={ver.id} className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>v{ver.version}</strong> ({ver.status}) — {ver.changes_summary} · {ver.updated_by}
                        </span>
                        {ver.version !== item.version && (
                          <button
                            type="button"
                            onClick={() => void runAction(item.id, "restore_version", ver.version)}
                            className="inline-flex items-center gap-1 underline font-semibold cursor-pointer"
                            style={{ color: "var(--vb-primary)" }}
                          >
                            <RotateCcw className="w-3 h-3" /> Restore v{ver.version}
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
