"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus, X, Loader2, LayoutList, Columns3, ChevronDown,
  CalendarDays, Flag, FolderKanban, Circle, ArrowRight,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  STATUSES, STATUS_LABELS, PRIORITIES, PRIORITY_LABELS, PRIORITY_COLORS,
  subscribePersonalTasks, subscribeMyProjects, createTask, updateTaskStatus,
} from "@/lib/tasks";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";

// ── helpers ────────────────────────────────────────────────────────────────────
function fmtDue(ts) {
  if (!ts) return null;
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const now = new Date();
  const diff = (d - now) / 86400000;
  const str = d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  if (diff < 0) return { str, overdue: true };
  if (diff < 1) return { str: "Today", soon: true };
  if (diff < 2) return { str: "Tomorrow", soon: true };
  return { str };
}

// ── status pill ────────────────────────────────────────────────────────────────
function StatusPill({ status }) {
  const styles = {
    todo:        "bg-raised text-muted",
    in_progress: "bg-accent2/15 text-accent2",
    review:      "bg-amber-500/15 text-amber-400",
    done:        "bg-emerald-500/15 text-emerald-400",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium ${styles[status] ?? styles.todo}`}>
      {STATUS_LABELS[status]}
    </span>
  );
}

// ── task card (list view) ──────────────────────────────────────────────────────
function TaskCard({ task }) {
  const due = fmtDue(task.dueAt);
  return (
    <Link
      href={`/tasks/${task.id}`}
      className="card flex items-start gap-3 p-3.5 transition hover:border-accent"
    >
      <Circle className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">{task.title}</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <StatusPill status={task.status} />
          <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs ${PRIORITY_COLORS[task.priority ?? "medium"]}`}>
            <Flag className="h-3 w-3" />{PRIORITY_LABELS[task.priority ?? "medium"]}
          </span>
          {due && (
            <span className={`flex items-center gap-1 text-xs ${due.overdue ? "text-red-400" : due.soon ? "text-amber-400" : "text-muted"}`}>
              <CalendarDays className="h-3 w-3" />{due.str}
            </span>
          )}
        </div>
      </div>
      {task.assigneePhoto ? (
        <img src={task.assigneePhoto} alt={task.assigneeName} className="h-6 w-6 rounded-full object-cover" title={task.assigneeName} />
      ) : task.assigneeName ? (
        <span className="flex h-6 w-6 items-center justify-center rounded-full bg-raised text-[10px] font-bold" title={task.assigneeName}>
          {task.assigneeName[0]}
        </span>
      ) : null}
    </Link>
  );
}

// ── kanban column ──────────────────────────────────────────────────────────────
function KanbanColumn({ status, tasks, onMove }) {
  const [dragOver, setDragOver] = useState(false);
  const styles = {
    todo:        "border-t-line",
    in_progress: "border-t-accent2",
    review:      "border-t-amber-500",
    done:        "border-t-emerald-500",
  };

  return (
    <div
      className={`flex min-h-[200px] flex-col rounded-2xl border border-line border-t-2 ${styles[status]} bg-surface p-3 transition ${dragOver ? "bg-raised" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); onMove(e.dataTransfer.getData("taskId"), status); }}
    >
      <div className="mb-3 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-muted">{STATUS_LABELS[status]}</span>
        <span className="rounded-full bg-raised px-2 py-0.5 text-xs text-muted">{tasks.length}</span>
      </div>
      <div className="space-y-2">
        {tasks.map((task) => (
          <div
            key={task.id}
            draggable
            onDragStart={(e) => e.dataTransfer.setData("taskId", task.id)}
          >
            <Link
              href={`/tasks/${task.id}`}
              className="block cursor-grab rounded-xl border border-line bg-bg p-3 text-sm transition hover:border-accent active:cursor-grabbing"
            >
              <p className="font-medium">{task.title}</p>
              <div className="mt-1.5 flex items-center gap-2">
                <span className={`inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[10px] ${PRIORITY_COLORS[task.priority ?? "medium"]}`}>
                  <Flag className="h-2.5 w-2.5" />{PRIORITY_LABELS[task.priority ?? "medium"]}
                </span>
                {task.assigneeName && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-raised text-[10px] font-bold" title={task.assigneeName}>
                    {task.assigneeName[0]}
                  </span>
                )}
              </div>
            </Link>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── create task modal ──────────────────────────────────────────────────────────
function CreateTaskModal({ onClose, onCreated, projects }) {
  const { user, profile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    title: "", description: "", priority: "medium",
    projectId: "", dueAt: "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const titleRef = useRef(null);
  useEffect(() => { titleRef.current?.focus(); }, []);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault(); setError("");
    if (!form.title.trim()) return setError("Title is required.");
    setSaving(true);
    try {
      const dueAt = form.dueAt ? new Date(form.dueAt) : null;
      const id = await createTask(user, profile, {
        ...form,
        projectId: form.projectId || null,
        assigneeUid: user.uid,
        assigneeName: profile.fullName,
        assigneePhoto: profile.photoURL || "",
        dueAt,
      });
      toast.success("Task created.");
      onCreated(id);
    } catch (err) { setError(friendlyError(err)); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="create-task-title">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="create-task-title" className="font-display text-xl font-bold">New task</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-raised" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="tk-title">Title</label>
            <input ref={titleRef} id="tk-title" className="input" value={form.title} onChange={set("title")} maxLength={120} placeholder="What needs to be done?" />
          </div>
          <div>
            <label className="label" htmlFor="tk-desc">Description <span className="text-muted">(optional)</span></label>
            <textarea id="tk-desc" className="input resize-none" rows={3} value={form.description} onChange={set("description")} maxLength={2000} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="tk-pri">Priority</label>
              <select id="tk-pri" className="input" value={form.priority} onChange={set("priority")}>
                {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="tk-due">Due date <span className="text-muted">(optional)</span></label>
              <input id="tk-due" type="date" className="input" value={form.dueAt} onChange={set("dueAt")} />
            </div>
          </div>
          {projects?.length > 0 && (
            <div>
              <label className="label" htmlFor="tk-proj">Project <span className="text-muted">(optional)</span></label>
              <select id="tk-proj" className="input" value={form.projectId} onChange={set("projectId")}>
                <option value="">— No project —</option>
                {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
              </select>
            </div>
          )}
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
          <div className="flex justify-end gap-3 pt-1">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn-primary" disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Creating…</> : "Create task"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function TasksPage() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [tasks, setTasks] = useState(null);
  const [projects, setProjects] = useState([]);
  const [view, setView] = useState("list"); // "list" | "kanban"
  const [showCreate, setShowCreate] = useState(false);
  const [filterProject, setFilterProject] = useState("");

  useEffect(() => {
    if (!user) return;
    const u1 = subscribePersonalTasks(user.uid, setTasks);
    const u2 = subscribeMyProjects(user.uid, setProjects);
    return () => { u1(); u2(); };
  }, [user?.uid]);

  async function handleMove(taskId, newStatus) {
    try { await updateTaskStatus(taskId, newStatus, user.uid); }
    catch (e) { toast.error(friendlyError(e)); }
  }

  const filtered = filterProject
    ? (tasks || []).filter((t) => t.projectId === filterProject)
    : (tasks || []);

  const byStatus = STATUSES.reduce((acc, s) => {
    acc[s] = filtered.filter((t) => t.status === s);
    return acc;
  }, {});

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Tasks & Projects</h1>
          <p className="mt-1 text-muted">Your work, assigned and tracked in one place.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/tasks/projects" className="btn-ghost gap-1.5 text-sm">
            <FolderKanban className="h-4 w-4" />Projects
          </Link>
          <button className="btn-primary" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" />New task
          </button>
        </div>
      </div>

      {/* toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        {/* view toggle */}
        <div className="flex gap-1 rounded-xl border border-line bg-surface p-1">
          {[["list", LayoutList, "List"], ["kanban", Columns3, "Board"]].map(([v, Icon, label]) => (
            <button key={v} onClick={() => setView(v)}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${view === v ? "bg-accent/15 text-accent" : "text-muted hover:text-ink"}`}>
              <Icon className="h-4 w-4" />{label}
            </button>
          ))}
        </div>

        {/* project filter */}
        {projects.length > 0 && (
          <select
            className="input w-auto py-2 text-sm"
            value={filterProject}
            onChange={(e) => setFilterProject(e.target.value)}
          >
            <option value="">All tasks</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
          </select>
        )}
      </div>

      {tasks === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : tasks.length === 0 ? (
        <div className="card flex flex-col items-center gap-4 p-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-raised">
            <Columns3 className="h-8 w-8 text-muted" />
          </div>
          <div>
            <p className="font-display text-lg font-semibold">No tasks yet</p>
            <p className="mt-1 text-sm text-muted">Create your first task to start tracking work.</p>
          </div>
          <button className="btn-primary" onClick={() => setShowCreate(true)}>
            <Plus className="h-4 w-4" />Create a task
          </button>
        </div>
      ) : view === "list" ? (
        /* list view — grouped by status */
        <div className="space-y-6">
          {STATUSES.map((s) => byStatus[s].length === 0 ? null : (
            <div key={s}>
              <div className="mb-2 flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted">{STATUS_LABELS[s]}</span>
                <span className="rounded-full bg-raised px-2 py-0.5 text-xs text-muted">{byStatus[s].length}</span>
              </div>
              <div className="space-y-2">
                {byStatus[s].map((t) => <TaskCard key={t.id} task={t} />)}
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* kanban board */
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {STATUSES.map((s) => (
            <KanbanColumn key={s} status={s} tasks={byStatus[s]} onMove={handleMove} />
          ))}
        </div>
      )}

      {showCreate && (
        <CreateTaskModal
          onClose={() => setShowCreate(false)}
          onCreated={(id) => { setShowCreate(false); router.push(`/tasks/${id}`); }}
          projects={projects}
        />
      )}
    </div>
  );
}
