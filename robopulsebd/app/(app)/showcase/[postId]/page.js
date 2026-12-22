"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Heart, MessageSquare, Pencil, Trash2, Loader2,
  Camera, ExternalLink, X, Check,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  getShowcasePost, updateShowcasePost, deleteShowcasePost,
  uploadShowcaseImage, toggleLike,
  subscribeShowcaseComments, addShowcaseComment, deleteShowcaseComment,
  SHOWCASE_TAGS,
} from "@/lib/showcase";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";
import ChatInput from "@/components/ChatInput";
import { relativeTime } from "@/components/ChatMessage";

// ── image gallery ──────────────────────────────────────────────────────────────
function ImageGallery({ images, postId, isAuthor, onUpload }) {
  const fileRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const toast = useToast();

  async function pick(file) {
    if (!file) return;
    setUploading(true);
    try { await onUpload(file); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setUploading(false); }
  }

  return (
    <div>
      {images?.length > 0 && (
        <div className="mb-4 grid gap-2 grid-cols-2 sm:grid-cols-3">
          {images.map((url, i) => (
            <img key={i} src={url} alt={`Image ${i + 1}`}
              className="h-40 w-full rounded-xl object-cover border border-line" />
          ))}
        </div>
      )}
      {isAuthor && (
        <>
          <button type="button" disabled={uploading}
            onClick={() => fileRef.current?.click()}
            className="btn-ghost gap-2 text-sm">
            {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
            {images?.length > 0 ? "Add another photo" : "Add photos"}
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden
            onChange={(e) => { pick(e.target.files[0]); e.target.value = ""; }} />
        </>
      )}
    </div>
  );
}

// ── edit modal ─────────────────────────────────────────────────────────────────
function EditModal({ post, uid, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState({
    title: post.title,
    description: post.description || "",
    videoUrl: post.videoUrl || "",
    tags: post.tags || [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const toggleTag = (tag) => setForm((f) => ({
    ...f,
    tags: f.tags.includes(tag) ? f.tags.filter((t) => t !== tag) : [...f.tags, tag].slice(0, 8),
  }));

  async function submit(e) {
    e.preventDefault(); setError("");
    if (!form.title.trim()) return setError("Title is required.");
    setSaving(true);
    try { await updateShowcasePost(post.id, uid, form); toast.success("Post updated."); onClose(); }
    catch (err) { setError(friendlyError(err)); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6">
        <h2 className="mb-5 font-display text-xl font-bold">Edit project</h2>
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label" htmlFor="ep-t">Title</label><input id="ep-t" className="input" value={form.title} onChange={set("title")} maxLength={120} /></div>
          <div><label className="label" htmlFor="ep-d">Description</label><textarea id="ep-d" className="input resize-none" rows={5} value={form.description} onChange={set("description")} maxLength={3000} /></div>
          <div><label className="label" htmlFor="ep-v">Video URL</label><input id="ep-v" type="url" className="input" value={form.videoUrl} onChange={set("videoUrl")} /></div>
          <div>
            <label className="label">Tags</label>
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
          <div className="flex justify-end gap-3">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn-primary" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function ShowcasePostPage() {
  const { postId } = useParams();
  const router = useRouter();
  const { user, profile } = useAuth();
  const toast = useToast();

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState(null);
  const [showEdit, setShowEdit] = useState(false);
  const [liking, setLiking] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!postId) return;
    getShowcasePost(postId).then((p) => { if (!p) router.replace("/showcase"); else setPost(p); });
  }, [postId, router]);

  useEffect(() => {
    if (!postId) return;
    return subscribeShowcaseComments(postId, setComments);
  }, [postId]);

  if (!post || comments === null) return <Spinner full label="Loading project…" />;

  const isAuthor = post.authorUid === user.uid;
  const liked = post.likedBy?.includes(user.uid);
  const author = { fullName: post.authorName, username: post.authorUsername, photoURL: post.authorPhotoURL };

  async function handleLike() {
    if (liking) return;
    setLiking(true);
    try { await toggleLike(postId, user.uid); setPost((p) => ({ ...p, likedBy: liked ? p.likedBy.filter((u) => u !== user.uid) : [...(p.likedBy || []), user.uid], likeCount: (p.likeCount ?? 0) + (liked ? -1 : 1) })); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setLiking(false); }
  }

  async function handleDelete() {
    if (!confirm("Delete this project post? This cannot be undone.")) return;
    setDeleting(true);
    try { await deleteShowcasePost(postId, user.uid); toast.success("Post deleted."); router.replace("/showcase"); }
    catch (e) { toast.error(friendlyError(e)); setDeleting(false); }
  }

  async function handleUpload(file) {
    const url = await uploadShowcaseImage(postId, user.uid, file);
    setPost((p) => ({ ...p, imageURLs: [...(p.imageURLs || []), url] }));
    toast.success("Photo added.");
  }

  async function handleComment(text) {
    try { await addShowcaseComment(postId, user, profile, text); }
    catch (e) { toast.error(friendlyError(e)); throw e; }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/showcase" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" />Back to showcase
      </Link>

      <div className="card space-y-5 p-5">
        {/* header */}
        <div className="flex items-start justify-between gap-4">
          <h1 className="font-display text-2xl font-bold leading-snug">{post.title}</h1>
          {isAuthor && (
            <div className="flex shrink-0 gap-2">
              <button className="btn-ghost gap-1.5 py-1.5 text-xs" onClick={() => setShowEdit(true)}>
                <Pencil className="h-3.5 w-3.5" />Edit
              </button>
              <button className="btn gap-1.5 border border-red-500/40 bg-red-500/10 py-1.5 text-xs text-red-400 hover:bg-red-500/20" onClick={handleDelete} disabled={deleting}>
                {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}Delete
              </button>
            </div>
          )}
        </div>

        {/* author + meta */}
        <div className="flex items-center gap-3">
          <Avatar profile={author} size={36} />
          <div>
            <p className="text-sm font-semibold">{post.authorName}</p>
            <p className="text-xs text-muted">@{post.authorUsername} · {relativeTime(post.createdAt)}</p>
          </div>
        </div>

        {/* images */}
        <ImageGallery images={post.imageURLs} postId={postId} isAuthor={isAuthor} onUpload={handleUpload} />

        {/* video */}
        {post.videoUrl && (
          <a href={post.videoUrl} target="_blank" rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-line px-3 py-2 text-sm text-accent hover:bg-raised">
            <ExternalLink className="h-4 w-4" />Watch video
          </a>
        )}

        {/* description */}
        {post.description && <p className="text-sm whitespace-pre-wrap">{post.description}</p>}

        {/* tags */}
        {post.tags?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {post.tags.map((tag) => (
              <span key={tag} className="rounded-full bg-raised px-2.5 py-1 text-xs text-muted">{tag}</span>
            ))}
          </div>
        )}

        {/* like */}
        <div className="flex items-center gap-4 border-t border-line pt-3">
          <button onClick={handleLike} disabled={liking}
            className={`flex items-center gap-1.5 text-sm transition hover:text-red-400 ${liked ? "text-red-400" : "text-muted"}`}>
            <Heart className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
            {post.likeCount ?? 0} {post.likeCount === 1 ? "like" : "likes"}
          </button>
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <MessageSquare className="h-4 w-4" />{post.commentCount ?? 0} comments
          </span>
        </div>
      </div>

      {/* comments */}
      <div className="card space-y-4 p-5">
        <h2 className="font-display text-base font-semibold">Comments</h2>
        {comments.length === 0 ? (
          <p className="text-sm text-muted">No comments yet. Be the first to leave feedback.</p>
        ) : (
          <div className="space-y-5">
            {comments.map((c) => {
              const cp = { fullName: c.authorName, username: c.authorUsername, photoURL: c.authorPhotoURL };
              return (
                <div key={c.id} className="flex gap-3">
                  <Avatar profile={cp} size={32} />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold">{c.authorName}</span>
                      <span className="text-xs text-muted">{relativeTime(c.createdAt)}</span>
                    </div>
                    <p className="mt-1 text-sm whitespace-pre-wrap">{c.text}</p>
                    {c.authorUid === user.uid && (
                      <button className="mt-1 text-xs text-muted hover:text-red-400"
                        onClick={async () => { try { await deleteShowcaseComment(postId, c.id, user.uid); } catch (e) { toast.error(friendlyError(e)); } }}>
                        Delete
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
        <div className="border-t border-line pt-4">
          <ChatInput onSend={handleComment} placeholder="Leave a comment…" />
        </div>
      </div>

      {showEdit && <EditModal post={post} uid={user.uid} onClose={() => { setShowEdit(false); getShowcasePost(postId).then(setPost); }} />}
    </div>
  );
}
