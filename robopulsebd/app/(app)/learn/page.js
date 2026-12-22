"use client";
import { useEffect, useRef, useState } from "react";
import { Plus, X, Loader2, ExternalLink, ThumbsUp, Search, BookOpen } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  subscribeResources, createResource, updateResource, deleteResource,
  toggleUpvote, RESOURCE_TYPES, RESOURCE_TYPE_LABELS, RESOURCE_TAGS,
} from "@/lib/learn";
import Spinner from "@/components/Spinner";
import { relativeTime } from "@/components/ChatMessage";

const TYPE_COLORS = {
  tutorial: "bg-accent/15 text-accent",
  guide:    "bg-accent2/15 text-accent2",
  paper:    "bg-amber-500/15 text-amber-400",
  video:    "bg-red-500/15 text-red-400",
  tool:     "bg-emerald-500/15 text-emerald-400",
  link:     "bg-raised text-muted",
};
function TypeBadge({ type }) {
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${TYPE_COLORS[type] ?? TYPE_COLORS.link}`}>
      {RESOURCE_TYPE_LABELS[type] ?? type}
    </span>
  );
}

function SubmitModal({ existing, onClose, onDone, uid }) {
  const { user, profile } = useAuth();
  const toast = useToast();
  const isEdit = !!existing;
  const [form, setForm] = useState({
    title: existing?.title || "",
    description: existing?.description || "",
    url: existing?.url || "",
    type: existing?.type || "link",
    tags: existing?.tags || [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const titleRef = useRef(null);
  useEffect(() => { titleRef.current?.focus(); }, []);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleTag = (tag) => setForm((f) => ({
    ...f,
    tags: f.tags.includes(tag) ? f.tags.filter((t) => t !== tag) : [...f.tags, tag].slice(0, 8),
  }));

  async function submit(e) {
    e.preventDefault(); setError("");
    setSaving(true);
    try {
      if (isEdit) { await updateResource(existing.id, uid, form); toast.success("Resource updated."); }
      else { await createResource(user, profile, form); toast.success("Resource shared!"); }
      onDone();
    } catch (err) { setError(friendlyError(err)); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{isEdit ? "Edit resource" : "Share a resource"}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-raised" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="lr-title">Title</label>
            <input ref={titleRef} id="lr-title" className="input" value={form.title} onChange={set("title")} maxLength={120} placeholder="e.g. PID Controller Tutorial" />
          </div>
          <div>
            <label className="label" htmlFor="lr-url">URL</label>
            <input id="lr-url" type="url" className="input" value={form.url} onChange={set("url")} placeholder="https://..." />
          </div>
          <div>
            <label className="label" htmlFor="lr-type">Type</label>
            <select id="lr-type" className="input" value={form.type} onChange={set("type")}>
              {RESOURCE_TYPES.map((t) => <option key={t} value={t}>{RESOURCE_TYPE_LABELS[t]}</option>)}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="lr-desc">Description <span className="text-muted">(optional)</span></label>
            <textarea id="lr-desc" className="input resize-none" rows={3} value={form.description} onChange={set("description")} maxLength={1000} />
          </div>
          <div>
            <label className="label">Tags <span className="text-muted">(up to 8)</span></label>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {RESOURCE_TAGS.map((tag) => (
                <button key={tag} type="button" onClick={() => toggleTag(tag)}
                  className={`rounded-full border px-2.5 py-1 text-xs transition ${form.tags.includes(tag) ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:border-accent/50"}`}>
                  {tag}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
          <div className="flex justify-end gap-3 pt-1">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn-primary" disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" />{isEdit ? "Saving…" : "Sharing…"}</> : isEdit ? "Save changes" : "Share resource"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function ResourceCard({ resource, uid, onEdit, onDelete }) {
  const toast = useToast();
  const [voting, setVoting] = useState(false);
  const upvoted = resource.upvotedBy?.includes(uid);

  async function handleVote(e) {
    e.preventDefault();
    if (voting) return;
    setVoting(true);
    try { await toggleUpvote(resource.id, uid); }
    catch (err) { toast.error(friendlyError(err)); }
    finally { setVoting(false); }
  }

  return (
    <a href={resource.url} target="_blank" rel="noopener noreferrer"
      className="card flex items-start gap-4 p-4 transition hover:border-accent">
      <div className="flex flex-col items-center gap-1 text-center">
        <button onClick={handleVote} disabled={voting}
          className={`flex flex-col items-center gap-0.5 rounded-lg p-1.5 transition ${upvoted ? "text-accent" : "text-muted hover:text-ink"}`}>
          <ThumbsUp className={`h-4 w-4 ${upvoted ? "fill-current" : ""}`} />
          <span className="text-xs font-semibold">{resource.upvoteCount ?? 0}</span>
        </button>
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="font-semibold leading-snug">{resource.title}</p>
            <div className="mt-1 flex items-center gap-2 flex-wrap">
              <TypeBadge type={resource.type} />
              {resource.tags?.slice(0, 3).map((tag) => (
                <span key={tag} className="rounded-full bg-raised px-2 py-0.5 text-xs text-muted">{tag}</span>
              ))}
            </div>
          </div>
          <ExternalLink className="h-4 w-4 shrink-0 text-muted" />
        </div>
        {resource.description && (
          <p className="mt-1.5 text-sm text-muted line-clamp-2">{resource.description}</p>
        )}
        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-xs text-muted">by {resource.authorName} · {relativeTime(resource.createdAt)}</p>
          {resource.authorUid === uid && (
            <div className="flex gap-2">
              <button className="text-xs text-muted hover:text-ink" onClick={(e) => { e.preventDefault(); onEdit(resource); }}>Edit</button>
              <button className="text-xs text-muted hover:text-red-400" onClick={(e) => { e.preventDefault(); onDelete(resource); }}>Delete</button>
            </div>
          )}
        </div>
      </div>
    </a>
  );
}

export default function LearnPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [resources, setResources] = useState(null);
  const [filterType, setFilterType] = useState("");
  const [filterTag, setFilterTag] = useState("");
  const [search, setSearch] = useState("");
  const [modal, setModal] = useState(null);

  useEffect(() => subscribeResources(setResources, filterType || null), [filterType]);

  async function handleDelete(resource) {
    if (!confirm(`Delete "${resource.title}"?`)) return;
    try { await deleteResource(resource.id, user.uid); toast.success("Deleted."); }
    catch (e) { toast.error(friendlyError(e)); }
  }

  const filtered = (resources || []).filter((r) => {
    if (filterTag && !r.tags?.includes(filterTag)) return false;
    if (search && !r.title.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Learning Hub</h1>
          <p className="mt-1 text-muted">Community-contributed tutorials, guides, papers and tools.</p>
        </div>
        <button className="btn-primary" onClick={() => setModal("create")}>
          <Plus className="h-4 w-4" />Share a resource
        </button>
      </div>

      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Search resources…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto py-2.5 text-sm" value={filterType} onChange={(e) => setFilterType(e.target.value)}>
          <option value="">All types</option>
          {RESOURCE_TYPES.map((t) => <option key={t} value={t}>{RESOURCE_TYPE_LABELS[t]}</option>)}
        </select>
        <select className="input w-auto py-2.5 text-sm" value={filterTag} onChange={(e) => setFilterTag(e.target.value)}>
          <option value="">All tags</option>
          {RESOURCE_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>

      {resources === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : filtered.length === 0 ? (
        <div className="card flex flex-col items-center gap-4 p-10 text-center">
          <BookOpen className="h-10 w-10 text-muted" />
          <p className="font-display text-lg font-semibold">{resources.length === 0 ? "No resources yet" : "Nothing matches your filter"}</p>
          <p className="text-sm text-muted">Share the first tutorial, guide or tool with the community.</p>
          {resources.length === 0 && <button className="btn-primary" onClick={() => setModal("create")}><Plus className="h-4 w-4" />Share a resource</button>}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((r) => (
            <ResourceCard key={r.id} resource={r} uid={user.uid}
              onEdit={(res) => setModal(res)}
              onDelete={handleDelete} />
          ))}
        </div>
      )}

      {modal && (
        <SubmitModal
          existing={modal === "create" ? null : modal}
          uid={user.uid}
          onClose={() => setModal(null)}
          onDone={() => setModal(null)}
        />
      )}
    </div>
  );
}
