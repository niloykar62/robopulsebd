import {
  collection, doc, getDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, onSnapshot, runTransaction,
  serverTimestamp, increment, arrayUnion, arrayRemove, writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import { addNotification } from "./notifications";

// ─── constants ────────────────────────────────────────────────────────────────
export const STATUSES = ["todo", "in_progress", "review", "done"];
export const STATUS_LABELS = {
  todo:        "To Do",
  in_progress: "In Progress",
  review:      "Review",
  done:        "Done",
};
export const PRIORITIES = ["low", "medium", "high"];
export const PRIORITY_LABELS = { low: "Low", medium: "Medium", high: "High" };
export const PRIORITY_COLORS = {
  low:    "text-muted border-line",
  medium: "text-amber-400 border-amber-500/40",
  high:   "text-red-400 border-red-500/40",
};

// ─── projects ─────────────────────────────────────────────────────────────────
export async function createProject(user, profile, { title, description, teamId }) {
  if (!title?.trim()) throw new Error("Project title is required.");
  const ref = await addDoc(collection(db, "projects"), {
    title: title.trim(),
    description: (description || "").trim().slice(0, 500),
    teamId: teamId || null,
    createdBy: user.uid,
    createdByName: profile.fullName,
    memberIds: [user.uid],
    taskCount: 0,
    status: "active",
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getProject(projectId) {
  const snap = await getDoc(doc(db, "projects", projectId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export function subscribeMyProjects(uid, cb) {
  const q = query(
    collection(db, "projects"),
    where("memberIds", "array-contains", uid),
    orderBy("updatedAt", "desc"),
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export function subscribeProjects(cb) {
  const q = query(collection(db, "projects"), orderBy("updatedAt", "desc"), limit(30));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export async function updateProject(projectId, uid, data) {
  const snap = await getDoc(doc(db, "projects", projectId));
  if (!snap.exists()) throw new Error("Project not found.");
  if (snap.data().createdBy !== uid) throw new Error("Only the project creator can edit it.");
  await updateDoc(doc(db, "projects", projectId), {
    title: data.title.trim(),
    description: (data.description || "").trim(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteProject(projectId, uid) {
  const snap = await getDoc(doc(db, "projects", projectId));
  if (!snap.exists()) throw new Error("Project not found.");
  if (snap.data().createdBy !== uid) throw new Error("Only the project creator can delete it.");
  await deleteDoc(doc(db, "projects", projectId));
}

// ─── tasks ────────────────────────────────────────────────────────────────────
export async function createTask(user, profile, {
  title, description, priority, dueAt, projectId, assigneeUid, assigneeName, assigneePhoto, teamId,
}) {
  if (!title?.trim()) throw new Error("Task title is required.");

  const taskRef = await addDoc(collection(db, "tasks"), {
    title: title.trim(),
    description: (description || "").trim().slice(0, 2000),
    status: "todo",
    priority: priority || "medium",
    projectId: projectId || null,
    teamId: teamId || null,
    assigneeUid: assigneeUid || null,
    assigneeName: assigneeName || null,
    assigneePhoto: assigneePhoto || null,
    createdBy: user.uid,
    createdByName: profile.fullName,
    dueAt: dueAt ? dueAt : null,
    commentCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  // Bump project task count
  if (projectId) {
    await updateDoc(doc(db, "projects", projectId), {
      taskCount: increment(1),
      memberIds: assigneeUid ? arrayUnion(assigneeUid) : arrayUnion(user.uid),
      updatedAt: serverTimestamp(),
    });
  }

  // Notify assignee if different from creator
  if (assigneeUid && assigneeUid !== user.uid) {
    await addNotification(assigneeUid, {
      type: "task_assigned",
      title: `${profile.fullName} assigned you a task`,
      body: title.trim(),
      link: `/tasks/${taskRef.id}`,
      actorUid: user.uid,
      actorName: profile.fullName,
      actorPhoto: profile.photoURL || "",
    });
  }

  return taskRef.id;
}

export async function getTask(taskId) {
  const snap = await getDoc(doc(db, "tasks", taskId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

/** Subscribe to tasks assigned to a user. */
export function subscribeMyTasks(uid, cb) {
  const q = query(
    collection(db, "tasks"),
    where("assigneeUid", "==", uid),
    where("status", "!=", "done"),
    orderBy("status"),
    orderBy("createdAt", "desc"),
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

/** Subscribe to all tasks in a project, ordered for Kanban. */
export function subscribeProjectTasks(projectId, cb) {
  const q = query(
    collection(db, "tasks"),
    where("projectId", "==", projectId),
    orderBy("createdAt", "asc"),
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

/** Subscribe to tasks created by or assigned to uid (for personal board). */
export function subscribePersonalTasks(uid, cb) {
  // We subscribe to two separate queries and merge client-side.
  let assigned = [], created = [];
  function merge() {
    const seen = new Set();
    const all = [...assigned, ...created].filter((t) => { if (seen.has(t.id)) return false; seen.add(t.id); return true; });
    all.sort((a, b) => {
      const order = STATUSES.indexOf(a.status) - STATUSES.indexOf(b.status);
      if (order !== 0) return order;
      return (a.createdAt?.seconds ?? 0) - (b.createdAt?.seconds ?? 0);
    });
    cb(all);
  }
  const u1 = onSnapshot(
    query(collection(db, "tasks"), where("assigneeUid", "==", uid), orderBy("createdAt", "desc"), limit(50)),
    (snap) => { assigned = snap.docs.map((d) => ({ id: d.id, ...d.data() })); merge(); }
  );
  const u2 = onSnapshot(
    query(collection(db, "tasks"), where("createdBy", "==", uid), orderBy("createdAt", "desc"), limit(50)),
    (snap) => { created = snap.docs.map((d) => ({ id: d.id, ...d.data() })); merge(); }
  );
  return () => { u1(); u2(); };
}

export async function updateTaskStatus(taskId, newStatus, callerUid) {
  if (!STATUSES.includes(newStatus)) throw new Error("Invalid status.");
  await updateDoc(doc(db, "tasks", taskId), {
    status: newStatus,
    updatedAt: serverTimestamp(),
  });
}

export async function updateTask(taskId, uid, data) {
  const snap = await getDoc(doc(db, "tasks", taskId));
  if (!snap.exists()) throw new Error("Task not found.");
  const task = snap.data();
  if (task.createdBy !== uid && task.assigneeUid !== uid) throw new Error("Not authorized to edit this task.");

  const prev = task.assigneeUid;
  await updateDoc(doc(db, "tasks", taskId), {
    title: data.title?.trim() ?? task.title,
    description: (data.description ?? task.description ?? "").trim(),
    priority: data.priority ?? task.priority,
    status: data.status ?? task.status,
    assigneeUid: data.assigneeUid ?? task.assigneeUid,
    assigneeName: data.assigneeName ?? task.assigneeName,
    assigneePhoto: data.assigneePhoto ?? task.assigneePhoto,
    dueAt: data.dueAt !== undefined ? data.dueAt : task.dueAt,
    updatedAt: serverTimestamp(),
  });

  // Notify new assignee
  const newAssignee = data.assigneeUid;
  if (newAssignee && newAssignee !== prev && newAssignee !== uid) {
    await addNotification(newAssignee, {
      type: "task_assigned",
      title: "You were assigned a task",
      body: data.title?.trim() ?? task.title,
      link: `/tasks/${taskId}`,
      actorUid: uid,
      actorName: "",
      actorPhoto: "",
    });
  }
}

export async function deleteTask(taskId, uid) {
  const snap = await getDoc(doc(db, "tasks", taskId));
  if (!snap.exists()) throw new Error("Task not found.");
  const task = snap.data();
  if (task.createdBy !== uid) throw new Error("Only the creator can delete a task.");

  const batch = writeBatch(db);
  batch.delete(doc(db, "tasks", taskId));
  if (task.projectId) {
    batch.update(doc(db, "projects", task.projectId), {
      taskCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
  }
  await batch.commit();
}

// ─── comments ─────────────────────────────────────────────────────────────────
export async function addComment(taskId, user, profile, text) {
  const t = text.trim();
  if (!t) throw new Error("Comment cannot be empty.");
  if (t.length > 2000) throw new Error("Comment must be 2000 characters or fewer.");

  const commentRef = await addDoc(collection(db, "tasks", taskId, "comments"), {
    text: t,
    authorUid: user.uid,
    authorName: profile.fullName,
    authorUsername: profile.username,
    authorPhotoURL: profile.photoURL || "",
    createdAt: serverTimestamp(),
    editedAt: null,
  });

  await updateDoc(doc(db, "tasks", taskId), {
    commentCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  // Notify task creator if commenter is different
  const task = await getTask(taskId);
  if (task && task.createdBy !== user.uid) {
    await addNotification(task.createdBy, {
      type: "task_comment",
      title: `${profile.fullName} commented on "${task.title}"`,
      body: t.length > 80 ? t.slice(0, 80) + "…" : t,
      link: `/tasks/${taskId}`,
      actorUid: user.uid,
      actorName: profile.fullName,
      actorPhoto: profile.photoURL || "",
    });
  }

  return commentRef.id;
}

export async function editComment(taskId, commentId, uid, newText) {
  const t = newText.trim();
  if (!t) throw new Error("Comment cannot be empty.");
  const ref = doc(db, "tasks", taskId, "comments", commentId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Comment not found.");
  if (snap.data().authorUid !== uid) throw new Error("You can only edit your own comments.");
  await updateDoc(ref, { text: t, editedAt: serverTimestamp() });
}

export async function deleteComment(taskId, commentId, uid) {
  const ref = doc(db, "tasks", taskId, "comments", commentId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Comment not found.");
  if (snap.data().authorUid !== uid) throw new Error("You can only delete your own comments.");
  const batch = writeBatch(db);
  batch.delete(ref);
  batch.update(doc(db, "tasks", taskId), { commentCount: increment(-1) });
  await batch.commit();
}

export function subscribeComments(taskId, cb) {
  const q = query(
    collection(db, "tasks", taskId, "comments"),
    orderBy("createdAt", "asc"),
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}
