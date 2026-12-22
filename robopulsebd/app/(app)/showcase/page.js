"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, X, Heart, MessageSquare, Loader2, Tag, Search } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import { subscribeShowcaseFeed, createShowcasePost, toggleLike, SHOWCASE_TAGS } from "@/lib/showcase";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";
import { relativeTime } from "@/components/ChatMessage";

// ── create post modal ──────────────────────────────────────────────────────────
function CreatePostModal({ onClose, onCreated }) {
  const { user, profile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ title: "", description: "", videoUrl: "", tags: [] });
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
    if (!form.title.trim()) return setError("Title is required.");
    setSaving(true);
    try {
      const id = await createShowcasePost(user, profile, form);
      toast.success("Project shared!");
      onCreated(id);
    } catch (err) { setError(friendlyError(err)); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">Share a project</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-raised" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="sc-title">Title</label>
            <input ref={titleRef} id="sc-title" className="input" value={form.title} onChange={set("title")} maxLength={120} placeholder="e.g. My Line Follower v3" />
          </div>
          <div>
            <label className="label" htmlFor="sc-desc">Description</label>
            <textarea id="sc-desc" className="input resize-none" rows={4} value={form.description} onChange={set("description")} maxLength={3000} placeholder="What did you build? How does it work? What did you learn?" />
          </div>
          <div>
            <label className="label" htmlFor="sc-video">Video URL <span className="text-muted">(optional)</span></label>
            <input id="sc-video" type="url" className="input" value={form.videoUrl} onChange={set("videoUrl")} placeholder="https://youtube.com/..." />
          </div>
          <div>
            <label className="label">Tags <span className="text-muted">(up to 8)</span></label>
            <div className="flex flex-wrap gap-1.5 mt-1">
              {SHOWCASE_TAGS.map((tag) => (
                <button key={tag} type="button" onClick={() => toggleTag(tag)}
                  className={`rounded-full border px-2.5 py-1 text-xs transition ${form.tags.includes(tag) ? "border-accent bg-accent/15 text-accent" : "border-line text-muted hover:border-accent/50"}`}>
                  {tag}
                </button>
              ))}
            </div>
          </div>
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
          <p className="text-xs text-muted">You can add photos after publishing from the post page.</p>
          <div className="flex justify-end gap-3 pt-1">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn-primary" disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Sharing…</> : "Share project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── post card ──────────────────────────────────────────────────────────────────
function PostCard({ post, uid }) {
  const toast = useToast();
  const [liking, setLiking] = useState(false);
  const liked = post.likedBy?.includes(uid);

  async function handleLike(e) {
    e.preventDefault();
    if (liking) return;
    setLiking(true);
    try { await toggleLike(post.id, uid); }
    catch (err) { toast.error(friendlyError(err)); }
    finally { setLiking(false); }
  }

  const author = { fullName: post.authorName, username: post.authorUsername, photoURL: post.authorPhotoURL };

  return (
    <Link href={`/showcase/${post.id}`} className="card flex flex-col overflow-hidden transition hover:border-accent">
      {post.imageURLs?.[0] && (
        <div className="h-44 overflow-hidden">
          <img src={post.imageURLs[0]} alt={post.title} className="h-full w-full object-cover" />
        </div>
      )}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="flex items-start justify-between gap-2">
          <h2 className="font-display font-semibold leading-snug">{post.title}</h2>
        </div>
        {post.description && (
          <p className="line-clamp-2 text-sm text-muted">{post.description}</p>
        )}
        {post.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {post.tags.slice(0, 4).map((tag) => (
              <span key={tag} className="rounded-full bg-raised px-2 py-0.5 text-xs text-muted">{tag}</span>
            ))}
          </div>
        )}
        <div className="mt-auto flex items-center justify-between pt-1">
          <div className="flex items-center gap-2">
            <Avatar profile={author} size={24} />
            <span className="text-xs text-muted">@{post.authorUsername}</span>
            <span className="text-xs text-muted">{relativeTime(post.createdAt)}</span>
          </div>
          <div className="flex items-center gap-3 text-xs text-muted">
            <button onClick={handleLike} disabled={liking}
              className={`flex items-center gap-1 hover:text-red-400 transition ${liked ? "text-red-400" : ""}`}>
              <Heart className={`h-3.5 w-3.5 ${liked ? "fill-current" : ""}`} />
              {post.likeCount ?? 0}
            </button>
            <span className="flex items-center gap-1">
              <MessageSquare className="h-3.5 w-3.5" />{post.commentCount ?? 0}
            </span>
          </div>
        </div>
      </div>
    </Link>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function ShowcasePage() {
  const { user } = useAuth();
  const router = useRouter();
  const [posts, setPosts] = useState(null);
  const [search, setSearch] = useState("");
  const [filterTag, setFilterTag] = useState("");
  const [showCreate, setShowCreate] = useState(false);

  useEffect(() => subscribeShowcaseFeed(setPosts), []);

  const filtered = (posts || []).filter((p) => {
    if (filterTag && !p.tags?.includes(filterTag)) return false;
    if (search && !p.title.toLowerCase().includes(search.toLowerCase()) &&
        !p.description?.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Project Showcase</h1>
          <p className="mt-1 text-muted">See what the community is building. Share your own robots.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" />Share a project
        </button>
      </div>

      {/* filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input className="input pl-9" placeholder="Search projects…" value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <select className="input w-auto py-2.5 text-sm" value={filterTag} onChange={(e) => setFilterTag(e.target.value)}>
          <option value="">All tags</option>
          {SHOWCASE_TAGS.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        {filterTag && (
          <button className="btn-ghost py-2 text-sm" onClick={() => setFilterTag("")}>
            <Tag className="h-4 w-4" />Clear filter
          </button>
        )}
      </div>

      {posts === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : filtered.length === 0 ? (
        <div className="card flex flex-col items-center gap-4 p-10 text-center">
          <p className="font-display text-lg font-semibold">{posts.length === 0 ? "No projects yet" : "No projects match your filter"}</p>
          <p className="text-sm text-muted">Be the first to share what you're building.</p>
          {posts.length === 0 && <button className="btn-primary" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" />Share a project</button>}
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((p) => <PostCard key={p.id} post={p} uid={user.uid} />)}
        </div>
      )}

      {showCreate && (
        <CreatePostModal
          onClose={() => setShowCreate(false)}
          onCreated={(id) => { setShowCreate(false); router.push(`/showcase/${id}`); }}
        />
      )}
    </div>
  );
}
