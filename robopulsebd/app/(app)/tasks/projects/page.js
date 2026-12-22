"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus, X, FolderKanban, Loader2, Pencil, Trash2, ArrowRight,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  subscribeMyProjects, createProject, updateProject, deleteProject,
} from "@/lib/tasks";
import Spinner from "@/components/Spinner";

// ── create / edit modal ────────────────────────────────────────────────────────
function ProjectModal({ existing, onClose, onDone }) {
  const { user, profile } = useAuth();
  const toast = useToast();
  const isEdit = !!existing;
  const [title, setTitle] = useState(existing?.title || "");
  const [description, setDescription] = useState(existing?.description || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const titleRef = useRef(null);
  useEffect(() => { titleRef.current?.focus(); }, []);

  async function submit(e) {
    e.preventDefault(); setError("");
    if (!title.trim()) return setError("Title is required.");
    setSaving(true);
    try {
      if (isEdit) {
        await updateProject(existing.id, user.uid, { title, description });
        toast.success("Project updated.");
      } else {
        const id = await createProject(user, profile, { title, description });
        toast.success("Project created.");
        onDone(id);
        return;
      }
      onDone();
    } catch (err) { setError(friendlyError(err)); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-md p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-display text-xl font-bold">{isEdit ? "Edit project" : "New project"}</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-raised" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="pj-title">Title</label>
            <input ref={titleRef} id="pj-title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={100} placeholder="e.g. Line Follower Bot v2" />
          </div>
          <div>
            <label className="label" htmlFor="pj-desc">Description <span className="text-muted">(optional)</span></label>
            <textarea id="pj-desc" className="input resize-none" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} />
          </div>
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn-primary" disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" />{isEdit ? "Saving…" : "Creating…"}</> : isEdit ? "Save changes" : "Create project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function ProjectsPage() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [projects, setProjects] = useState(null);
  const [modal, setModal] = useState(null); // null | "create" | project-object
  const [deleting, setDeleting] = useState("");

  useEffect(() => {
    if (!user) return;
    return subscribeMyProjects(user.uid, setProjects);
  }, [user?.uid]);

  async function handleDelete(project) {
    if (!confirm(`Delete "${project.title}"? All task associations will remain but the project container will be removed.`)) return;
    setDeleting(project.id);
    try { await deleteProject(project.id, user.uid); toast.success("Project deleted."); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setDeleting(""); }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Link href="/tasks" className="mb-1 inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
            ← Tasks
          </Link>
          <h1 className="font-display text-3xl font-bold">Projects</h1>
          <p className="mt-1 text-muted">Group related tasks into projects.</p>
        </div>
        <button className="btn-primary" onClick={() => setModal("create")}>
          <Plus className="h-4 w-4" />New project
        </button>
      </div>

      {projects === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : projects.length === 0 ? (
        <div className="card flex flex-col items-center gap-4 p-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-raised">
            <FolderKanban className="h-8 w-8 text-muted" />
          </div>
          <div>
            <p className="font-display text-lg font-semibold">No projects yet</p>
            <p className="mt-1 text-sm text-muted">Create a project to group your tasks together.</p>
          </div>
          <button className="btn-primary" onClick={() => setModal("create")}>
            <Plus className="h-4 w-4" />Create a project
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {projects.map((p) => (
            <div key={p.id} className="card flex items-center gap-4 p-4">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent/10">
                <FolderKanban className="h-5 w-5 text-accent" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display font-semibold">{p.title}</p>
                {p.description && <p className="truncate text-sm text-muted">{p.description}</p>}
                <p className="mt-0.5 text-xs text-muted">{p.taskCount ?? 0} task{p.taskCount !== 1 ? "s" : ""}</p>
              </div>
              <div className="flex items-center gap-2">
                {p.createdBy === user.uid && (
                  <>
                    <button className="btn-ghost p-2" onClick={() => setModal(p)} title="Edit project">
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      className="btn p-2 border border-red-500/40 bg-transparent text-red-400 hover:bg-red-500/10"
                      onClick={() => handleDelete(p)}
                      disabled={deleting === p.id}
                      title="Delete project"
                    >
                      {deleting === p.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {modal && (
        <ProjectModal
          existing={modal === "create" ? null : modal}
          onClose={() => setModal(null)}
          onDone={() => setModal(null)}
        />
      )}
    </div>
  );
}
