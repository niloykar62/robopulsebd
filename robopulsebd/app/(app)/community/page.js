"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Hash, Plus, X, Loader2, Search, MessageSquare } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import { subscribeChannels, createChannel, CHANNEL_NAME_RE, normalizeChannelName } from "@/lib/community";
import Spinner from "@/components/Spinner";

// ── create channel modal ───────────────────────────────────────────────────────
function CreateChannelModal({ onClose, onCreated }) {
  const { user, profile } = useAuth();
  const toast = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nameRef = useRef(null);

  useEffect(() => { nameRef.current?.focus(); }, []);

  const preview = normalizeChannelName(name);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!preview) return setError("Enter a channel name.");
    if (!CHANNEL_NAME_RE.test(preview)) return setError("Channel name must be 2–32 lowercase letters, numbers or hyphens.");
    setSaving(true);
    try {
      const id = await createChannel(user, profile, { name: preview, description });
      toast.success("#" + preview + " created.");
      onCreated(id);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="create-channel-title">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-md p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="create-channel-title" className="font-display text-xl font-bold">New channel</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-raised" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-5">
          <div>
            <label className="label" htmlFor="ch-name">Channel name</label>
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted">#</span>
              <input
                ref={nameRef}
                id="ch-name"
                className="input pl-7"
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={32}
                placeholder="e.g. line-following"
              />
            </div>
            {preview && preview !== name.trim().toLowerCase() && (
              <p className="hint">Will be created as <strong>#{preview}</strong></p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="ch-desc">Description <span className="text-muted">(optional)</span></label>
            <input id="ch-desc" className="input" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={200} placeholder="What is this channel for?" />
          </div>
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
          <div className="flex justify-end gap-3 pt-1">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn-primary" disabled={saving || !preview}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Creating…</> : "Create channel"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function CommunityPage() {
  const router = useRouter();
  const [channels, setChannels] = useState(null);
  const [search, setSearch] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => subscribeChannels(setChannels), []);

  const filtered = (channels || []).filter((c) =>
    !search || c.name.includes(search.toLowerCase().replace(/^#/, ""))
  );

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Open Community</h1>
          <p className="mt-1 text-muted">Public channels open to every member. Jump in and start talking.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" />New channel
        </button>
      </div>

      {channels === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              className="input pl-9"
              placeholder="Search channels…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          {channels.length === 0 ? (
            <div className="card flex flex-col items-center gap-4 p-10 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-raised">
                <Hash className="h-8 w-8 text-muted" />
              </div>
              <div>
                <p className="font-display text-lg font-semibold">No channels yet</p>
                <p className="mt-1 text-sm text-muted">Create the first channel and start the conversation.</p>
              </div>
              <button className="btn-primary" onClick={() => setShowCreate(true)}>
                <Plus className="h-4 w-4" />Create a channel
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">No channels match "{search}".</p>
          ) : (
            <div className="space-y-2">
              {filtered.map((ch) => (
                <Link
                  key={ch.id}
                  href={`/community/${ch.id}`}
                  className="card flex items-center gap-4 p-4 transition hover:border-accent"
                >
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-raised">
                    <Hash className="h-5 w-5 text-accent" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display font-semibold">#{ch.name}</p>
                    {ch.description && <p className="truncate text-sm text-muted">{ch.description}</p>}
                  </div>
                  <div className="flex items-center gap-1 text-xs text-muted">
                    <MessageSquare className="h-3.5 w-3.5" />{ch.postCount ?? 0}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </>
      )}

      {showCreate && (
        <CreateChannelModal
          onClose={() => setShowCreate(false)}
          onCreated={(id) => { setShowCreate(false); router.push(`/community/${id}`); }}
        />
      )}
    </div>
  );
}
