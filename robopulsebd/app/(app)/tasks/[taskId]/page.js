"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Flag, CalendarDays, ChevronDown,
  Pencil, Trash2, Loader2, User, FolderKanban, Check, X,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  getTask, updateTask, updateTaskStatus, deleteTask,
  subscribeComments, addComment, editComment, deleteComment,
  STATUSES, STATUS_LABELS, PRIORITIES, PRIORITY_LABELS, PRIORITY_COLORS,
} from "@/lib/tasks";
import { getProject } from "@/lib/tasks";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";
import ChatInput from "@/components/ChatInput";
import { relativeTime } from "@/components/ChatMessage";

// ── status selector ────────────────────────────────────────────────────────────
function StatusSelector({ current, taskId, canEdit }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const styles = {
    todo:        "bg-raised text-muted",
    in_progress: "bg-accent2/15 text-accent2",
    review:      "bg-amber-500/15 text-amber-400",
    done:        "bg-emerald-500/15 text-emerald-400",
  };

  async function move(s) {
    setOpen(false);
    if (s === current || !canEdit) return;
    setBusy(true);
    try { await updateTaskStatus(taskId, s); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setBusy(false); }
  }

  return (
    <div className="relative">
      <button
        onClick={() => canEdit && setOpen((v) => !v)}
        disabled={busy || !canEdit}
        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${styles[current]} ${canEdit ? "cursor-pointer hover:opacity-80" : "cursor-default"}`}
      >
        {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : STATUS_LABELS[current]}
        {canEdit && <ChevronDown className="h-3.5 w-3.5" />}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-full z-20 mt-1 w-36 overflow-hidden rounded-xl border border-line bg-surface shadow-lg">
            {STATUSES.map((s) => (
              <button key={s} onClick={() => move(s)}
                className={`flex w-full items-center gap-2 px-3 py-2 text-sm transition hover:bg-raised ${s === current ? "font-semibold text-ink" : "text-muted"}`}>
                {s === current && <Check className="h-3.5 w-3.5" />}
                {s !== current && <span className="w-3.5" />}
                {STATUS_LABELS[s]}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ── comment row ────────────────────────────────────────────────────────────────
function CommentRow({ comment, taskId, uid }) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(comment.text);
  const isMine = comment.authorUid === uid;

  async function saveEdit() {
    if (draft.trim() === comment.text) { setEditing(false); return; }
    try { await editComment(taskId, comment.id, uid, draft); setEditing(false); }
    catch (e) { toast.error(friendlyError(e)); }
  }

  async function del() {
    if (!confirm("Delete this comment?")) return;
    try { await deleteComment(taskId, comment.id, uid); }
    catch (e) { toast.error(friendlyError(e)); }
  }

  const profile = { fullName: comment.authorName, username: comment.authorUsername, photoURL: comment.authorPhotoURL };

  return (
    <div className="flex gap-3">
      <Avatar profile={profile} size={32} />
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 text-xs text-muted">
          <span className="font-medium text-ink">{comment.authorName}</span>
          <span>{relativeTime(comment.createdAt)}</span>
          {comment.editedAt && <span className="italic">(edited)</span>}
        </div>
        {editing ? (
          <div className="mt-1 space-y-2">
            <textarea
              className="input w-full resize-none text-sm"
              rows={3}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              autoFocus
            />
            <div className="flex gap-2">
              <button className="btn-primary py-1 text-xs" onClick={saveEdit}><Check className="h-3.5 w-3.5" />Save</button>
              <button className="btn-ghost py-1 text-xs" onClick={() => { setEditing(false); setDraft(comment.text); }}><X className="h-3.5 w-3.5" />Cancel</button>
            </div>
          </div>
        ) : (
          <p className="mt-1 text-sm whitespace-pre-wrap">{comment.text}</p>
        )}
        {isMine && !editing && (
          <div className="mt-1 flex gap-2">
            <button className="text-xs text-muted hover:text-ink" onClick={() => setEditing(true)}>Edit</button>
            <button className="text-xs text-muted hover:text-red-400" onClick={del}>Delete</button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── edit task modal ────────────────────────────────────────────────────────────
function EditModal({ task, uid, profile, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState({
    title: task.title,
    description: task.description || "",
    priority: task.priority || "medium",
    dueAt: task.dueAt ? (() => {
      const d = task.dueAt.toDate ? task.dueAt.toDate() : new Date(task.dueAt);
      return d.toISOString().split("T")[0];
    })() : "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault(); setError("");
    if (!form.title.trim()) return setError("Title is required.");
    setSaving(true);
    try {
      const dueAt = form.dueAt ? new Date(form.dueAt) : null;
      await updateTask(task.id, uid, { ...form, dueAt });
      toast.success("Task updated.");
      onClose();
    } catch (err) { setError(friendlyError(err)); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6">
        <h2 className="mb-5 font-display text-xl font-bold">Edit task</h2>
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label" htmlFor="et-title">Title</label><input id="et-title" className="input" value={form.title} onChange={set("title")} maxLength={120} /></div>
          <div><label className="label" htmlFor="et-desc">Description</label><textarea id="et-desc" className="input resize-none" rows={4} value={form.description} onChange={set("description")} maxLength={2000} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="et-pri">Priority</label>
              <select id="et-pri" className="input" value={form.priority} onChange={set("priority")}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="et-due">Due date</label>
              <input id="et-due" type="date" className="input" value={form.dueAt} onChange={set("dueAt")} />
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
export default function TaskDetailPage() {
  const { taskId } = useParams();
  const router = useRouter();
  const { user, profile } = useAuth();
  const toast = useToast();

  const [task, setTask] = useState(null);
  const [project, setProject] = useState(null);
  const [comments, setComments] = useState(null);
  const [showEdit, setShowEdit] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!taskId) return;
    getTask(taskId).then((t) => { if (!t) router.replace("/tasks"); else setTask(t); });
  }, [taskId, router]);

  useEffect(() => {
    if (!task?.projectId) return;
    getProject(task.projectId).then(setProject);
  }, [task?.projectId]);

  useEffect(() => {
    if (!taskId) return;
    return subscribeComments(taskId, setComments);
  }, [taskId]);

  if (!task || comments === null) return <Spinner full label="Loading task…" />;

  const canEdit = task.createdBy === user.uid || task.assigneeUid === user.uid;

  async function handleDelete() {
    if (!confirm("Delete this task? This cannot be undone.")) return;
    setDeleting(true);
    try { await deleteTask(taskId, user.uid); toast.success("Task deleted."); router.replace("/tasks"); }
    catch (e) { toast.error(friendlyError(e)); setDeleting(false); }
  }

  async function handleComment(text) {
    try { await addComment(taskId, user, profile, text); }
    catch (e) { toast.error(friendlyError(e)); throw e; }
  }

  const due = task.dueAt ? (task.dueAt.toDate ? task.dueAt.toDate() : new Date(task.dueAt)) : null;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/tasks" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" />Back to tasks
      </Link>

      {/* task header card */}
      <div className="card space-y-4 p-5">
        <div className="flex items-start justify-between gap-4">
          <h1 className="font-display text-2xl font-bold leading-snug">{task.title}</h1>
          {canEdit && (
            <div className="flex shrink-0 gap-2">
              <button className="btn-ghost gap-1.5 py-1.5 text-xs" onClick={() => setShowEdit(true)}>
                <Pencil className="h-3.5 w-3.5" />Edit
              </button>
              {task.createdBy === user.uid && (
                <button className="btn gap-1.5 border border-red-500/40 bg-red-500/10 py-1.5 text-xs text-red-400 hover:bg-red-500/20" onClick={handleDelete} disabled={deleting}>
                  {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}Delete
                </button>
              )}
            </div>
          )}
        </div>

        {/* meta row */}
        <div className="flex flex-wrap items-center gap-3">
          <StatusSelector current={task.status} taskId={taskId} canEdit={canEdit} />
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${PRIORITY_COLORS[task.priority ?? "medium"]}`}>
            <Flag className="h-3 w-3" />{PRIORITY_LABELS[task.priority ?? "medium"]}
          </span>
          {due && (
            <span className={`flex items-center gap-1 text-xs ${due < new Date() && task.status !== "done" ? "text-red-400" : "text-muted"}`}>
              <CalendarDays className="h-3.5 w-3.5" />
              {due.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}
            </span>
          )}
        </div>

        {/* details */}
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <div className="flex items-center gap-2 text-muted">
            <User className="h-4 w-4 shrink-0" />
            <span>Assigned to <strong className="text-ink">{task.assigneeName || "Nobody"}</strong></span>
          </div>
          <div className="flex items-center gap-2 text-muted">
            <User className="h-4 w-4 shrink-0" />
            <span>Created by <strong className="text-ink">{task.createdByName}</strong></span>
          </div>
          {project && (
            <div className="flex items-center gap-2 text-muted">
              <FolderKanban className="h-4 w-4 shrink-0" />
              <Link href="/tasks/projects" className="text-accent hover:underline">{project.title}</Link>
            </div>
          )}
        </div>

        {task.description && (
          <div className="border-t border-line pt-4">
            <p className="text-sm whitespace-pre-wrap">{task.description}</p>
          </div>
        )}
      </div>

      {/* comments */}
      <div className="card space-y-4 p-5">
        <h2 className="font-display text-base font-semibold">
          Comments {task.commentCount > 0 && <span className="text-muted">({task.commentCount})</span>}
        </h2>

        {comments.length === 0 ? (
          <p className="text-sm text-muted">No comments yet. Leave a note or submit your work here.</p>
        ) : (
          <div className="space-y-5">
            {comments.map((c) => (
              <CommentRow key={c.id} comment={c} taskId={taskId} uid={user.uid} />
            ))}
          </div>
        )}

        <div className="border-t border-line pt-4">
          <ChatInput onSend={handleComment} placeholder="Add a comment or submit your work…" />
        </div>
      </div>

      {showEdit && <EditModal task={task} uid={user.uid} profile={profile} onClose={() => setShowEdit(false)} />}
    </div>
  );
}
