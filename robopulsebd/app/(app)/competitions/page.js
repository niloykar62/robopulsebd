"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, X, Loader2, Trophy, Calendar, Users } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  subscribeCompetitions, createCompetition,
  COMP_STATUS_LABELS, COMP_STATUS_COLORS,
} from "@/lib/competitions";
import Spinner from "@/components/Spinner";

function fmtDate(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function StatusBadge({ status }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${COMP_STATUS_COLORS[status] ?? COMP_STATUS_COLORS.closed}`}>
      {COMP_STATUS_LABELS[status] ?? status}
    </span>
  );
}

function CreateCompModal({ onClose, onCreated }) {
  const { user, profile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ title: "", description: "", rules: "", prizes: "", startAt: "", endAt: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const titleRef = useRef(null);
  useEffect(() => { titleRef.current?.focus(); }, []);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault(); setError("");
    if (!form.title.trim()) return setError("Title is required.");
    if (!form.startAt || !form.endAt) return setError("Start and end dates are required.");
    const startAt = new Date(form.startAt);
    const endAt = new Date(form.endAt);
    if (endAt <= startAt) return setError("End date must be after start date.");
    setSaving(true);
    try {
      const id = await createCompetition(user, profile, { ...form, startAt, endAt });
      toast.success("Competition created.");
      onCreated(id);
    } catch (err) { setError(friendlyError(err)); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Create competition</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-raised" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label" htmlFor="cc-t">Title</label><input ref={titleRef} id="cc-t" className="input" value={form.title} onChange={set("title")} maxLength={120} placeholder="e.g. BD Robotics Cup 2025" /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="cc-s">Start date</label><input id="cc-s" type="datetime-local" className="input" value={form.startAt} onChange={set("startAt")} /></div>
            <div><label className="label" htmlFor="cc-e">End date</label><input id="cc-e" type="datetime-local" className="input" value={form.endAt} onChange={set("endAt")} /></div>
          </div>
          <div><label className="label" htmlFor="cc-d">Description</label><textarea id="cc-d" className="input resize-none" rows={3} value={form.description} onChange={set("description")} maxLength={3000} placeholder="What is this competition about?" /></div>
          <div><label className="label" htmlFor="cc-r">Rules <span className="text-muted">(optional)</span></label><textarea id="cc-r" className="input resize-none" rows={3} value={form.rules} onChange={set("rules")} maxLength={5000} /></div>
          <div><label className="label" htmlFor="cc-p">Prizes <span className="text-muted">(optional)</span></label><input id="cc-p" className="input" value={form.prizes} onChange={set("prizes")} maxLength={1000} placeholder="e.g. 1st: Certificate + Trophy" /></div>
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
          <div className="flex justify-end gap-3 pt-1">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn-primary" disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Creating…</> : "Create competition"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CompetitionsPage() {
  const router = useRouter();
  const [comps, setComps] = useState(null);
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => subscribeCompetitions(setComps), []);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Competitions</h1>
          <p className="mt-1 text-muted">Run and enter robotics challenges. Win certificates and rankings.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" />Create competition
        </button>
      </div>

      {comps === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : comps.length === 0 ? (
        <div className="card flex flex-col items-center gap-4 p-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-raised">
            <Trophy className="h-8 w-8 text-muted" />
          </div>
          <p className="font-display text-lg font-semibold">No competitions yet</p>
          <p className="text-sm text-muted">Create the first robotics challenge for the community.</p>
          <button className="btn-primary" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" />Create competition</button>
        </div>
      ) : (
        <div className="space-y-3">
          {comps.map((comp) => (
            <Link key={comp.id} href={`/competitions/${comp.id}`}
              className="card flex items-start gap-4 p-4 transition hover:border-accent">
              {comp.coverURL ? (
                <img src={comp.coverURL} alt={comp.title} className="h-16 w-16 rounded-xl object-cover shrink-0" />
              ) : (
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-accent/10">
                  <Trophy className="h-7 w-7 text-accent" />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-display font-semibold">{comp.title}</p>
                  <StatusBadge status={comp.status} />
                </div>
                {comp.description && <p className="mt-1 line-clamp-2 text-sm text-muted">{comp.description}</p>}
                <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-muted">
                  <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{fmtDate(comp.startAt)} – {fmtDate(comp.endAt)}</span>
                  <span className="flex items-center gap-1"><Users className="h-3.5 w-3.5" />{comp.entryCount ?? 0} entries</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}

      {showCreate && (
        <CreateCompModal
          onClose={() => setShowCreate(false)}
          onCreated={(id) => { setShowCreate(false); router.push(`/competitions/${id}`); }}
        />
      )}
    </div>
  );
}
