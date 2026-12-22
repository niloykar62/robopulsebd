import {
  collection, doc, getDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, onSnapshot, runTransaction,
  serverTimestamp, increment, arrayUnion, arrayRemove,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "./firebase";
import { addNotification } from "./notifications";

// ─── constants ────────────────────────────────────────────────────────────────
export const COMP_STATUSES = ["upcoming", "open", "judging", "closed"];
export const COMP_STATUS_LABELS = {
  upcoming: "Upcoming",
  open:     "Open",
  judging:  "Judging",
  closed:   "Closed",
};
export const COMP_STATUS_COLORS = {
  upcoming: "bg-raised text-muted",
  open:     "bg-emerald-500/15 text-emerald-400",
  judging:  "bg-amber-500/15 text-amber-400",
  closed:   "bg-raised text-muted",
};

// ─── competitions CRUD ────────────────────────────────────────────────────────
export async function createCompetition(user, profile, {
  title, description, rules, prizes, startAt, endAt, coverURL,
}) {
  if (!title?.trim()) throw new Error("Title is required.");
  if (!startAt || !endAt) throw new Error("Start and end dates are required.");
  if (endAt <= startAt) throw new Error("End date must be after start date.");
  const { Timestamp } = await import("firebase/firestore");
  const ref = await addDoc(collection(db, "competitions"), {
    title: title.trim(),
    description: (description || "").trim().slice(0, 3000),
    rules: (rules || "").trim().slice(0, 5000),
    prizes: (prizes || "").trim().slice(0, 1000),
    startAt: Timestamp.fromDate(startAt),
    endAt: Timestamp.fromDate(endAt),
    coverURL: coverURL || "",
    status: "upcoming",
    createdBy: user.uid,
    createdByName: profile.fullName,
    entryCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getCompetition(compId) {
  const snap = await getDoc(doc(db, "competitions", compId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export function subscribeCompetitions(cb, max = 20) {
  const q = query(collection(db, "competitions"), orderBy("createdAt", "desc"), limit(max));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export async function updateCompetition(compId, uid, data) {
  const snap = await getDoc(doc(db, "competitions", compId));
  if (!snap.exists()) throw new Error("Competition not found.");
  if (snap.data().createdBy !== uid) throw new Error("Only the organiser can edit this competition.");
  const { Timestamp } = await import("firebase/firestore");
  await updateDoc(doc(db, "competitions", compId), {
    title: data.title?.trim() ?? snap.data().title,
    description: (data.description ?? snap.data().description ?? "").trim(),
    rules: (data.rules ?? snap.data().rules ?? "").trim(),
    prizes: (data.prizes ?? snap.data().prizes ?? "").trim(),
    status: data.status ?? snap.data().status,
    startAt: data.startAt ? Timestamp.fromDate(data.startAt) : snap.data().startAt,
    endAt: data.endAt ? Timestamp.fromDate(data.endAt) : snap.data().endAt,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteCompetition(compId, uid) {
  const snap = await getDoc(doc(db, "competitions", compId));
  if (!snap.exists()) throw new Error("Competition not found.");
  if (snap.data().createdBy !== uid) throw new Error("Only the organiser can delete.");
  await deleteDoc(doc(db, "competitions", compId));
}

export async function uploadCompCover(compId, file) {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Image must be smaller than 5 MB.");
  const r = ref(storage, `competitions/${compId}/cover-${Date.now()}`);
  await uploadBytes(r, file, { contentType: file.type });
  const url = await getDownloadURL(r);
  await updateDoc(doc(db, "competitions", compId), { coverURL: url });
  return url;
}

// ─── entries ──────────────────────────────────────────────────────────────────
export async function submitEntry(compId, user, profile, { title, description, projectUrl }) {
  if (!title?.trim()) throw new Error("Entry title is required.");
  if (!projectUrl?.trim()) throw new Error("Project URL is required.");
  if (!/^https?:\/\//i.test(projectUrl.trim())) throw new Error("Project URL must start with https://");

  // One entry per user per competition
  const existing = await getMyEntry(compId, user.uid);
  if (existing) throw new Error("You have already submitted an entry.");

  const entryRef = await addDoc(collection(db, "competitions", compId, "entries"), {
    title: title.trim(),
    description: (description || "").trim().slice(0, 2000),
    projectUrl: projectUrl.trim(),
    authorUid: user.uid,
    authorName: profile.fullName,
    authorUsername: profile.username,
    authorPhotoURL: profile.photoURL || "",
    voteCount: 0,
    votedBy: [],
    rank: null,
    createdAt: serverTimestamp(),
  });

  await updateDoc(doc(db, "competitions", compId), {
    entryCount: increment(1),
    updatedAt: serverTimestamp(),
  });

  // Notify competition organiser
  const comp = await getCompetition(compId);
  if (comp && comp.createdBy !== user.uid) {
    await addNotification(comp.createdBy, {
      type: "comp_entry",
      title: `${profile.fullName} submitted to "${comp.title}"`,
      body: title.trim(),
      link: `/competitions/${compId}`,
      actorUid: user.uid,
      actorName: profile.fullName,
      actorPhoto: profile.photoURL || "",
    });
  }

  return entryRef.id;
}

export async function getMyEntry(compId, uid) {
  const { getDocs } = await import("firebase/firestore");
  const q = query(
    collection(db, "competitions", compId, "entries"),
    where("authorUid", "==", uid),
    limit(1),
  );
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() };
}

export function subscribeEntries(compId, cb) {
  const q = query(
    collection(db, "competitions", compId, "entries"),
    orderBy("voteCount", "desc"),
    orderBy("createdAt", "asc"),
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d, i) => ({ id: d.id, rank: i + 1, ...d.data() }))));
}

export async function toggleVote(compId, entryId, uid) {
  const ref = doc(db, "competitions", compId, "entries", entryId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const voted = snap.data().votedBy?.includes(uid);
  await updateDoc(ref, {
    votedBy: voted ? arrayRemove(uid) : arrayUnion(uid),
    voteCount: increment(voted ? -1 : 1),
  });
}

export async function deleteEntry(compId, entryId, uid) {
  const ref = doc(db, "competitions", compId, "entries", entryId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Entry not found.");
  if (snap.data().authorUid !== uid) throw new Error("You can only delete your own entry.");
  await runTransaction(db, async (tx) => {
    tx.delete(ref);
    tx.update(doc(db, "competitions", compId), { entryCount: increment(-1) });
  });
}
