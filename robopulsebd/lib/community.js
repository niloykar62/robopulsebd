import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, onSnapshot, runTransaction,
  serverTimestamp, increment, arrayUnion, arrayRemove,
} from "firebase/firestore";
import { db } from "./firebase";

// ─── channels ──────────────────────────────────────────────────────────────────
export const CHANNEL_NAME_RE = /^[a-z0-9-]{2,32}$/;

export function normalizeChannelName(v) {
  return (v || "").trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "");
}

export async function isChannelNameTaken(name) {
  const q = query(collection(db, "channels"), where("name", "==", name));
  const snap = await getDocs(q);
  return !snap.empty;
}

/** Create a new public channel. Returns channelId. */
export async function createChannel(user, profile, { name, description }) {
  const n = normalizeChannelName(name);
  if (!CHANNEL_NAME_RE.test(n)) throw new Error("Channel name must be 2–32 lowercase letters, numbers or hyphens.");
  if (await isChannelNameTaken(n)) throw new Error("A channel named #" + n + " already exists.");
  const ref = await addDoc(collection(db, "channels"), {
    name: n,
    description: (description || "").trim().slice(0, 200),
    createdBy: user.uid,
    createdByName: profile.username,
    postCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getChannel(channelId) {
  const snap = await getDoc(doc(db, "channels", channelId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

/** Subscribe to all channels ordered by most recently active. */
export function subscribeChannels(cb) {
  const q = query(collection(db, "channels"), orderBy("updatedAt", "desc"));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

// ─── posts (top-level messages in a channel) ───────────────────────────────────
/**
 * Post a message to a channel.
 * Returns the new postId.
 */
export async function sendPost(channelId, user, profile, text) {
  const t = text.trim();
  if (!t) throw new Error("Message cannot be empty.");
  if (t.length > 2000) throw new Error("Message must be 2000 characters or fewer.");
  const postRef = await addDoc(collection(db, "channels", channelId, "posts"), {
    text: t,
    authorUid: user.uid,
    authorName: profile.fullName,
    authorUsername: profile.username,
    authorPhotoURL: profile.photoURL || "",
    replyCount: 0,
    reactions: {},        // { emoji: [uid, ...] }
    edited: false,
    createdAt: serverTimestamp(),
    editedAt: null,
  });
  // bump channel's updatedAt so it sorts to top
  await updateDoc(doc(db, "channels", channelId), {
    postCount: increment(1),
    updatedAt: serverTimestamp(),
  });
  return postRef.id;
}

/** Subscribe to the latest posts in a channel (most recent first for display). */
export function subscribePosts(channelId, cb, pageSize = 50) {
  const q = query(
    collection(db, "channels", channelId, "posts"),
    orderBy("createdAt", "asc"),
    limit(pageSize)
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export async function editPost(channelId, postId, uid, newText) {
  const t = newText.trim();
  if (!t) throw new Error("Message cannot be empty.");
  const ref = doc(db, "channels", channelId, "posts", postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Message not found.");
  if (snap.data().authorUid !== uid) throw new Error("You can only edit your own messages.");
  await updateDoc(ref, { text: t, edited: true, editedAt: serverTimestamp() });
}

export async function deletePost(channelId, postId, uid) {
  const ref = doc(db, "channels", channelId, "posts", postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Message not found.");
  if (snap.data().authorUid !== uid) throw new Error("You can only delete your own messages.");
  await runTransaction(db, async (tx) => {
    tx.delete(ref);
    tx.update(doc(db, "channels", channelId), { postCount: increment(-1) });
  });
}

/** Toggle a reaction emoji on a post. */
export async function toggleReaction(channelId, postId, uid, emoji) {
  const ref = doc(db, "channels", channelId, "posts", postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const current = snap.data().reactions?.[emoji] || [];
  const hasIt = current.includes(uid);
  await updateDoc(ref, {
    [`reactions.${emoji}`]: hasIt ? arrayRemove(uid) : arrayUnion(uid),
  });
}

// ─── replies (thread under a post) ────────────────────────────────────────────
export async function sendReply(channelId, postId, user, profile, text) {
  const t = text.trim();
  if (!t) throw new Error("Reply cannot be empty.");
  if (t.length > 2000) throw new Error("Reply must be 2000 characters or fewer.");
  await runTransaction(db, async (tx) => {
    const replyRef = doc(collection(db, "channels", channelId, "posts", postId, "replies"));
    tx.set(replyRef, {
      text: t,
      authorUid: user.uid,
      authorName: profile.fullName,
      authorUsername: profile.username,
      authorPhotoURL: profile.photoURL || "",
      edited: false,
      createdAt: serverTimestamp(),
      editedAt: null,
    });
    tx.update(doc(db, "channels", channelId, "posts", postId), {
      replyCount: increment(1),
    });
  });
}

export function subscribeReplies(channelId, postId, cb) {
  const q = query(
    collection(db, "channels", channelId, "posts", postId, "replies"),
    orderBy("createdAt", "asc")
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export async function deleteReply(channelId, postId, replyId, uid) {
  const ref = doc(db, "channels", channelId, "posts", postId, "replies", replyId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Reply not found.");
  if (snap.data().authorUid !== uid) throw new Error("You can only delete your own replies.");
  await runTransaction(db, async (tx) => {
    tx.delete(ref);
    tx.update(doc(db, "channels", channelId, "posts", postId), { replyCount: increment(-1) });
  });
}
