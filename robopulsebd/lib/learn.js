import {
  collection, doc, getDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, onSnapshot,
  serverTimestamp, increment, arrayUnion, arrayRemove,
} from "firebase/firestore";
import { db } from "./firebase";

// ─── constants ────────────────────────────────────────────────────────────────
export const RESOURCE_TYPES = ["tutorial", "guide", "paper", "video", "tool", "link"];
export const RESOURCE_TYPE_LABELS = {
  tutorial: "Tutorial",
  guide:    "Guide",
  paper:    "Research Paper",
  video:    "Video",
  tool:     "Tool",
  link:     "External Link",
};
export const RESOURCE_TAGS = [
  "Arduino", "ESP32", "Raspberry Pi", "ROS", "Python", "C++",
  "Computer Vision", "Machine Learning", "PCB Design", "3D Printing",
  "Sensors", "Motors", "PID Control", "Pathfinding", "Simulation",
  "Line Following", "Sumo", "Drones", "Swarm Robotics",
];

// ─── CRUD ─────────────────────────────────────────────────────────────────────
export async function createResource(user, profile, { title, description, url, type, tags }) {
  if (!title?.trim()) throw new Error("Title is required.");
  if (!url?.trim()) throw new Error("URL is required.");
  if (!/^https?:\/\//i.test(url.trim())) throw new Error("URL must start with https://");
  const ref = await addDoc(collection(db, "resources"), {
    title: title.trim(),
    description: (description || "").trim().slice(0, 1000),
    url: url.trim(),
    type: type || "link",
    tags: (tags || []).slice(0, 8),
    authorUid: user.uid,
    authorName: profile.fullName,
    authorUsername: profile.username,
    upvoteCount: 0,
    upvotedBy: [],
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getResource(resourceId) {
  const snap = await getDoc(doc(db, "resources", resourceId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export function subscribeResources(cb, filterType = null, max = 50) {
  let q;
  if (filterType) {
    q = query(
      collection(db, "resources"),
      where("type", "==", filterType),
      orderBy("upvoteCount", "desc"),
      limit(max),
    );
  } else {
    q = query(collection(db, "resources"), orderBy("upvoteCount", "desc"), limit(max));
  }
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export async function updateResource(resourceId, uid, data) {
  const snap = await getDoc(doc(db, "resources", resourceId));
  if (!snap.exists()) throw new Error("Resource not found.");
  if (snap.data().authorUid !== uid) throw new Error("Only the author can edit this resource.");
  if (data.url && !/^https?:\/\//i.test(data.url.trim())) throw new Error("URL must start with https://");
  await updateDoc(doc(db, "resources", resourceId), {
    title: data.title?.trim() ?? snap.data().title,
    description: (data.description ?? snap.data().description ?? "").trim(),
    url: data.url?.trim() ?? snap.data().url,
    type: data.type ?? snap.data().type,
    tags: data.tags ?? snap.data().tags,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteResource(resourceId, uid) {
  const snap = await getDoc(doc(db, "resources", resourceId));
  if (!snap.exists()) throw new Error("Resource not found.");
  if (snap.data().authorUid !== uid) throw new Error("Only the author can delete this resource.");
  await deleteDoc(doc(db, "resources", resourceId));
}

export async function toggleUpvote(resourceId, uid) {
  const ref = doc(db, "resources", resourceId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const upvoted = snap.data().upvotedBy?.includes(uid);
  await updateDoc(ref, {
    upvotedBy: upvoted ? arrayRemove(uid) : arrayUnion(uid),
    upvoteCount: increment(upvoted ? -1 : 1),
  });
}
