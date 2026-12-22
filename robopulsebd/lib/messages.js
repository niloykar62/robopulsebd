import {
  collection, doc, getDoc, addDoc, updateDoc,
  query, where, orderBy, limit, onSnapshot, runTransaction,
  serverTimestamp, increment,
} from "firebase/firestore";
import { db } from "./firebase";
import { addNotification } from "./notifications";

// ─── conversation helpers ──────────────────────────────────────────────────────
/** Deterministic conversation ID for a DM between two users. */
export function dmConvId(uidA, uidB) {
  return [uidA, uidB].sort().join("_");
}

/**
 * Get or create a DM conversation document.
 * Returns the convId.
 */
export async function getOrCreateConversation(user, profile, otherUid, otherProfile) {
  if (user.uid === otherUid) throw new Error("You cannot message yourself.");
  const convId = dmConvId(user.uid, otherUid);
  const ref = doc(db, "conversations", convId);
  const snap = await getDoc(ref);
  if (!snap.exists()) {
    // Build a participants map keyed by uid for quick display lookups.
    await runTransaction(db, async (tx) => {
      // Re-check inside the transaction.
      const s2 = await tx.get(ref);
      if (s2.exists()) return;
      tx.set(ref, {
        participantIds: [user.uid, otherUid],
        participants: {
          [user.uid]: {
            uid: user.uid,
            displayName: profile.fullName,
            username: profile.username,
            photoURL: profile.photoURL || "",
          },
          [otherUid]: {
            uid: otherUid,
            displayName: otherProfile.fullName,
            username: otherProfile.username,
            photoURL: otherProfile.photoURL || "",
          },
        },
        lastMessage: "",
        lastMessageAt: serverTimestamp(),
        lastMessageBy: user.uid,
        unread: { [otherUid]: 0 },
        createdAt: serverTimestamp(),
      });
    });
  }
  return convId;
}

/** Subscribe to all conversations the user participates in. */
export function subscribeConversations(uid, cb) {
  const q = query(
    collection(db, "conversations"),
    where("participantIds", "array-contains", uid),
    orderBy("lastMessageAt", "desc")
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export async function getConversation(convId) {
  const snap = await getDoc(doc(db, "conversations", convId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

// ─── messages ─────────────────────────────────────────────────────────────────
export async function sendMessage(convId, senderUid, senderProfile, text, otherUid) {
  const t = text.trim();
  if (!t) throw new Error("Message cannot be empty.");
  if (t.length > 2000) throw new Error("Message must be 2000 characters or fewer.");

  const msgRef = doc(collection(db, "conversations", convId, "messages"));
  await runTransaction(db, async (tx) => {
    tx.set(msgRef, {
      text: t,
      senderUid,
      senderName: senderProfile.fullName,
      senderUsername: senderProfile.username,
      senderPhotoURL: senderProfile.photoURL || "",
      edited: false,
      createdAt: serverTimestamp(),
      editedAt: null,
    });
    tx.update(doc(db, "conversations", convId), {
      lastMessage: t.length > 80 ? t.slice(0, 80) + "…" : t,
      lastMessageAt: serverTimestamp(),
      lastMessageBy: senderUid,
      [`unread.${otherUid}`]: increment(1),
    });
  });

  // Notify recipient (best-effort, only if they haven't recently been notified)
  await addNotification(otherUid, {
    type: "new_dm",
    title: `New message from ${senderProfile.fullName}`,
    body: t.length > 80 ? t.slice(0, 80) + "…" : t,
    link: `/messages/${convId}`,
    actorUid: senderUid,
    actorName: senderProfile.fullName,
    actorPhoto: senderProfile.photoURL || "",
  });
}

export function subscribeMessages(convId, cb, pageSize = 60) {
  const q = query(
    collection(db, "conversations", convId, "messages"),
    orderBy("createdAt", "asc"),
    limit(pageSize)
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export async function editMessage(convId, msgId, uid, newText) {
  const t = newText.trim();
  if (!t) throw new Error("Message cannot be empty.");
  const ref = doc(db, "conversations", convId, "messages", msgId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Message not found.");
  if (snap.data().senderUid !== uid) throw new Error("You can only edit your own messages.");
  await updateDoc(ref, { text: t, edited: true, editedAt: serverTimestamp() });
}

export async function deleteMessage(convId, msgId, uid) {
  const ref = doc(db, "conversations", convId, "messages", msgId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Message not found.");
  if (snap.data().senderUid !== uid) throw new Error("You can only delete your own messages.");
  await updateDoc(ref, { text: "_(message deleted)_", deleted: true, editedAt: serverTimestamp() });
}

/** Mark all unread messages in a conversation as read for a user. */
export async function markRead(convId, uid) {
  try {
    await updateDoc(doc(db, "conversations", convId), { [`unread.${uid}`]: 0 });
  } catch { /* best effort */ }
}
