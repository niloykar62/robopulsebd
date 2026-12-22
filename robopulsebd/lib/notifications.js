import {
  collection, doc, addDoc, updateDoc, writeBatch,
  query, orderBy, limit, onSnapshot, where,
  serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";

// ─── types ────────────────────────────────────────────────────────────────────
// join_approved | join_rejected | event_rsvp | mention | new_dm | team_invite

/**
 * Fan a notification into a user's inbox.
 * This is called server-side from lib functions (not from UI directly).
 *
 * @param {string} targetUid  – recipient
 * @param {object} payload    – { type, title, body, link, actorUid, actorName, actorPhoto }
 */
export async function addNotification(targetUid, payload) {
  try {
    await addDoc(collection(db, "notifications", targetUid, "items"), {
      ...payload,
      read: false,
      createdAt: serverTimestamp(),
    });
  } catch {
    // Notifications are best-effort — never let them break the main action.
  }
}

/** Subscribe to unread count only (for the badge). */
export function subscribeUnreadCount(uid, cb) {
  const q = query(
    collection(db, "notifications", uid, "items"),
    where("read", "==", false),
  );
  return onSnapshot(q, (snap) => cb(snap.size));
}

/** Subscribe to the full notification feed (most recent first). */
export function subscribeNotifications(uid, cb, max = 40) {
  const q = query(
    collection(db, "notifications", uid, "items"),
    orderBy("createdAt", "desc"),
    limit(max),
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

/** Mark a single notification as read. */
export async function markNotifRead(uid, notifId) {
  try {
    await updateDoc(doc(db, "notifications", uid, "items", notifId), { read: true });
  } catch { /* best effort */ }
}

/** Mark all notifications as read in a batch. */
export async function markAllRead(uid, items) {
  if (!items?.length) return;
  const unread = items.filter((n) => !n.read);
  if (!unread.length) return;
  const batch = writeBatch(db);
  unread.forEach((n) => {
    batch.update(doc(db, "notifications", uid, "items", n.id), { read: true });
  });
  await batch.commit();
}
