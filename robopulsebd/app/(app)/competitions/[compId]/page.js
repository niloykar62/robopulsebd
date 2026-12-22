"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Trophy, Calendar, Users, ThumbsUp, ExternalLink,
  Plus, X, Loader2, Pencil, Trash2, Camera,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  getCompetition, updateCompetition, deleteCompetition, uploadCompCover,
  subscribeEntries, submitEntry, toggleVote, deleteEntry, getMyEntry,
  COMP_STATUSES, COMP_STATUS_LABELS, COMP_STATUS_COLORS,
} from "@/lib/competitions";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";

function fmtDate(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric", year: "numeric" });
}

function StatusBadge({ status }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${COMP_STATUS_COLORS[status] ?? "bg-raised text-muted"}`}>
      {COMP_STATUS_LABELS[status] ?? status}
    </span>
  );
}

function SubmitEntryModal({ compId, user, profile, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState({ title: "", description: "", projectUrl: "" });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const titleRef = useRef(null);
  useEffect(() => { titleRef.current?.focus(); }, []);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault(); setError("");
    if (!form.title.trim()) return setError("Entry title is required.");
    if (!form.projectUrl.trim()) return setError("Project URL is required.");
    setSaving(true);
    try { await submitEntry(compId, user, profile, form); toast.success("Entry submitted!"); onClose(true); }
    catch (err) { setError(friendlyError(err)); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={() => onClose(false)} />
      <div className="card relative w-full max-w-md p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Submit entry</h2>
          <button onClick={() => onClose(false)} className="rounded-lg p-1.5 hover:bg-raised" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label" htmlFor="se-t">Entry title</label><input ref={titleRef} id="se-t" className="input" value={form.title} onChange={set("title")} maxLength={120} /></div>
          <div><label className="label" htmlFor="se-u">Project URL</label><input id="se-u" type="url" className="input" value={form.projectUrl} onChange={set("projectUrl")} placeholder="https://github.com/you/project" /></div>
          <div><label className="label" htmlFor="se-d">Description <span className="text-muted">(optional)</span></label><textarea id="se-d" className="input resize-none" rows={3} value={form.description} onChange={set("description")} maxLength={2000} /></div>
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" className="btn-ghost" onClick={() => onClose(false)} disabled={saving}>Cancel</button>
            <button className="btn-primary" disabled={saving}>{saving ? <><Loader2 className="h-4 w-4 animate-spin" />Submitting…</> : "Submit"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function CompetitionDetailPage() {
  const { compId } = useParams();
  const router = useRouter();
  const { user, profile } = useAuth();
  const toast = useToast();

  const [comp, setComp] = useState(null);
  const [entries, setEntries] = useState(null);
  const [myEntry, setMyEntry] = useState(undefined); // undefined=loading
  const [showSubmit, setShowSubmit] = useState(false);
  const [showEditStatus, setShowEditStatus] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const [tab, setTab] = useState("details");

  useEffect(() => {
    if (!compId) return;
    getCompetition(compId).then((c) => { if (!c) router.replace("/competitions"); else setComp(c); });
  }, [compId, router]);

  useEffect(() => {
    if (!compId) return;
    return subscribeEntries(compId, setEntries);
  }, [compId]);

  useEffect(() => {
    if (!compId || !user) return;
    getMyEntry(compId, user.uid).then(setMyEntry);
  }, [compId, user?.uid]);

  if (!comp || entries === null || myEntry === undefined) return <Spinner full label="Loading competition…" />;

  const isOrganiser = comp.createdBy === user.uid;
  const isOpen = comp.status === "open";

  async function handleDelete() {
    if (!confirm("Delete this competition? This cannot be undone.")) return;
    setDeleting(true);
    try { await deleteCompetition(compId, user.uid); toast.success("Competition deleted."); router.replace("/competitions"); }
    catch (e) { toast.error(friendlyError(e)); setDeleting(false); }
  }

  async function handleVote(entryId) {
    try { await toggleVote(compId, entryId, user.uid); }
    catch (e) { toast.error(friendlyError(e)); }
  }

  async function handleDeleteEntry(entryId) {
    if (!confirm("Withdraw your entry?")) return;
    try { await deleteEntry(compId, entryId, user.uid); setMyEntry(null); toast.success("Entry withdrawn."); }
    catch (e) { toast.error(friendlyError(e)); }
  }

  async function pickCover(file) {
    if (!file) return;
    setImgBusy(true);
    try { const url = await uploadCompCover(compId, file); setComp((c) => ({ ...c, coverURL: url })); toast.success("Cover updated."); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setImgBusy(false); }
  }

  async function handleStatusChange(newStatus) {
    try { await updateCompetition(compId, user.uid, { status: newStatus }); setComp((c) => ({ ...c, status: newStatus })); setShowEditStatus(false); toast.success("Status updated."); }
    catch (e) { toast.error(friendlyError(e)); }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <Link href="/competitions" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" />Back to competitions
      </Link>

      {/* header */}
      <div className="card overflow-hidden">
        <div className="relative h-40 bg-gradient-to-r from-accent2/40 to-accent/40"
          style={comp.coverURL ? { backgroundImage: `url(${comp.coverURL})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>
          {isOrganiser && (
            <>
              <button onClick={() => document.getElementById("comp-cover-inp")?.click()} disabled={imgBusy}
                className="btn absolute right-3 top-3 bg-black/55 text-white hover:bg-black/70">
                {imgBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                {comp.coverURL ? "Change cover" : "Add cover"}
              </button>
              <input id="comp-cover-inp" type="file" accept="image/*" hidden
                onChange={(e) => { pickCover(e.target.files[0]); e.target.value = ""; }} />
            </>
          )}
        </div>
        <div className="p-5 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="font-display text-2xl font-bold">{comp.title}</h1>
                <StatusBadge status={comp.status} />
              </div>
              <p className="mt-1 text-sm text-muted">By {comp.createdByName}</p>
            </div>
            {isOrganiser && (
              <div className="flex shrink-0 gap-2">
                <button className="btn-ghost gap-1.5 py-1.5 text-xs" onClick={() => setShowEditStatus(true)}>
                  <Pencil className="h-3.5 w-3.5" />Status
                </button>
                <button className="btn gap-1.5 border border-red-500/40 bg-red-500/10 py-1.5 text-xs text-red-400" onClick={handleDelete} disabled={deleting}>
                  {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}Delete
                </button>
              </div>
            )}
          </div>
          <div className="flex flex-wrap gap-4 text-sm text-muted">
            <span className="flex items-center gap-1.5"><Calendar className="h-4 w-4" />{fmtDate(comp.startAt)} – {fmtDate(comp.endAt)}</span>
            <span className="flex items-center gap-1.5"><Users className="h-4 w-4" />{comp.entryCount ?? 0} entries</span>
          </div>
        </div>
      </div>

      {/* tabs */}
      <div className="flex gap-1 rounded-xl border border-line bg-surface p-1" role="tablist">
        {[["details", "Details"], ["entries", `Leaderboard (${entries.length})`]].map(([v, l]) => (
          <button key={v} role="tab" aria-selected={tab === v} onClick={() => setTab(v)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${tab === v ? "bg-accent/15 text-accent" : "text-muted hover:text-ink"}`}>
            {l}
          </button>
        ))}
      </div>

      {tab === "details" && (
        <div className="space-y-4">
          {comp.description && (
            <div className="card p-5">
              <h2 className="mb-2 font-display font-semibold">About</h2>
              <p className="text-sm whitespace-pre-wrap">{comp.description}</p>
            </div>
          )}
          {comp.rules && (
            <div className="card p-5">
              <h2 className="mb-2 font-display font-semibold">Rules</h2>
              <p className="text-sm whitespace-pre-wrap">{comp.rules}</p>
            </div>
          )}
          {comp.prizes && (
            <div className="card p-5">
              <h2 className="mb-2 font-display font-semibold">Prizes</h2>
              <p className="text-sm whitespace-pre-wrap">{comp.prizes}</p>
            </div>
          )}
          {/* enter CTA */}
          <div className="card p-5">
            {myEntry ? (
              <div className="space-y-3">
                <p className="text-sm font-semibold text-emerald-400">✓ You have submitted an entry.</p>
                <div className="flex items-center gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="font-medium">{myEntry.title}</p>
                    <a href={myEntry.projectUrl} target="_blank" rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-accent hover:underline">
                      <ExternalLink className="h-3 w-3" />View project
                    </a>
                  </div>
                  <button className="btn-ghost gap-1.5 text-xs text-red-400" onClick={() => handleDeleteEntry(myEntry.id)}>
                    <Trash2 className="h-3.5 w-3.5" />Withdraw
                  </button>
                </div>
              </div>
            ) : isOpen ? (
              <div className="flex items-center justify-between gap-4">
                <p className="text-sm text-muted">Competition is open. Submit your project to enter.</p>
                <button className="btn-primary shrink-0" onClick={() => setShowSubmit(true)}>
                  <Plus className="h-4 w-4" />Submit entry
                </button>
              </div>
            ) : (
              <p className="text-sm text-muted">
                {comp.status === "upcoming" ? "Submissions open when the competition starts." :
                 comp.status === "judging" ? "Submissions are closed. Results coming soon." :
                 "This competition has ended."}
              </p>
            )}
          </div>
        </div>
      )}

      {tab === "entries" && (
        <div className="space-y-3">
          {entries.length === 0 ? (
            <div className="card p-10 text-center">
              <p className="text-sm text-muted">No entries yet.{isOpen ? " Be the first to submit!" : ""}</p>
            </div>
          ) : (
            entries.map((entry, idx) => {
              const voted = entry.votedBy?.includes(user.uid);
              return (
                <div key={entry.id} className="card flex items-center gap-4 p-4">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-raised font-display text-lg font-bold text-muted">
                    {idx === 0 ? "🥇" : idx === 1 ? "🥈" : idx === 2 ? "🥉" : idx + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{entry.title}</p>
                    <p className="text-xs text-muted">by {entry.authorName}</p>
                    {entry.description && <p className="mt-1 line-clamp-2 text-xs text-muted">{entry.description}</p>}
                    <a href={entry.projectUrl} target="_blank" rel="noopener noreferrer"
                      className="mt-1 flex items-center gap-1 text-xs text-accent hover:underline">
                      <ExternalLink className="h-3 w-3" />View project
                    </a>
                  </div>
                  <div className="flex flex-col items-center gap-1">
                    <button onClick={() => handleVote(entry.id)}
                      className={`flex flex-col items-center gap-0.5 rounded-lg p-1.5 transition hover:bg-raised ${voted ? "text-accent" : "text-muted"}`}>
                      <ThumbsUp className={`h-4 w-4 ${voted ? "fill-current" : ""}`} />
                      <span className="text-xs font-semibold">{entry.voteCount ?? 0}</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* status edit dropdown for organiser */}
      {showEditStatus && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/60" onClick={() => setShowEditStatus(false)} />
          <div className="card relative w-full max-w-xs p-5 space-y-3">
            <h2 className="font-display font-bold">Change status</h2>
            {COMP_STATUSES.map((s) => (
              <button key={s} onClick={() => handleStatusChange(s)}
                className={`flex w-full items-center gap-2 rounded-xl border p-3 text-sm transition hover:border-accent ${comp.status === s ? "border-accent bg-accent/10 font-semibold" : "border-line"}`}>
                {COMP_STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </div>
      )}

      {showSubmit && (
        <SubmitEntryModal
          compId={compId}
          user={user}
          profile={profile}
          onClose={(submitted) => {
            setShowSubmit(false);
            if (submitted) getMyEntry(compId, user.uid).then(setMyEntry);
          }}
        />
      )}
    </div>
  );
}
