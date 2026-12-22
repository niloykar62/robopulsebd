import {
  collection, doc, getDoc, getDocs, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, onSnapshot, runTransaction,
  serverTimestamp, increment, Timestamp, arrayUnion, arrayRemove,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "./firebase";
import { addNotification } from "./notifications";

// ─── constants ─────────────────────────────────────────────────────────────────
export const RSVP_STATUSES = ["going", "maybe", "not_going"];
export const EVENT_TYPES = ["public", "team"];

// ─── create / edit / delete ───────────────────────────────────────────────────
/**
 * Create a new event. Returns the new eventId.
 * startAt / endAt are JS Date objects.
 */
export async function createEvent(user, profile, {
  title, description, location, startAt, endAt, type, teamId,
}) {
  if (!title?.trim()) throw new Error("Event title is required.");
  if (!startAt) throw new Error("Start date and time is required.");
  if (endAt && endAt <= startAt) throw new Error("End time must be after start time.");

  const ref = await addDoc(collection(db, "events"), {
    title: title.trim(),
    description: (description || "").trim().slice(0, 1000),
    location: (location || "").trim().slice(0, 200),
    startAt: Timestamp.fromDate(startAt),
    endAt: endAt ? Timestamp.fromDate(endAt) : null,
    type: type || "public",
    teamId: teamId || null,
    coverURL: "",
    createdBy: user.uid,
    createdByName: profile.fullName,
    createdByUsername: profile.username,
    rsvpCounts: { going: 0, maybe: 0, not_going: 0 },
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function updateEvent(eventId, uid, data) {
  const snap = await getDoc(doc(db, "events", eventId));
  if (!snap.exists()) throw new Error("Event not found.");
  if (snap.data().createdBy !== uid) throw new Error("Only the organiser can edit this event.");
  const { startAt, endAt, ...rest } = data;
  await updateDoc(doc(db, "events", eventId), {
    ...rest,
    startAt: startAt ? Timestamp.fromDate(startAt) : snap.data().startAt,
    endAt: endAt ? Timestamp.fromDate(endAt) : null,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteEvent(eventId, uid) {
  const snap = await getDoc(doc(db, "events", eventId));
  if (!snap.exists()) throw new Error("Event not found.");
  if (snap.data().createdBy !== uid) throw new Error("Only the organiser can delete this event.");
  await deleteDoc(doc(db, "events", eventId));
}

export async function uploadEventCover(eventId, uid, file) {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Image must be smaller than 5 MB.");
  const r = ref(storage, `events/${eventId}/cover-${Date.now()}`);
  await uploadBytes(r, file, { contentType: file.type });
  const url = await getDownloadURL(r);
  await updateDoc(doc(db, "events", eventId), { coverURL: url });
  return url;
}

// ─── queries ──────────────────────────────────────────────────────────────────
/** Subscribe to upcoming public events, ordered by start time. */
export function subscribeUpcomingEvents(cb, max = 20) {
  const now = Timestamp.now();
  const q = query(
    collection(db, "events"),
    where("type", "==", "public"),
    where("startAt", ">=", now),
    orderBy("startAt", "asc"),
    limit(max),
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

/** Subscribe to all public events in a date range (for calendar month view). */
export function subscribeEventsInRange(startDate, endDate, cb) {
  const q = query(
    collection(db, "events"),
    where("startAt", ">=", Timestamp.fromDate(startDate)),
    where("startAt", "<=", Timestamp.fromDate(endDate)),
    orderBy("startAt", "asc"),
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

/** Subscribe to events the user RSVPed "going" or "maybe" to. */
export function subscribeMyRsvpEvents(uid, cb, max = 10) {
  // We query the RSVP sub-collection via collectionGroup.
  // Because collectionGroup requires a composite index, we store
  // a denormalized rsvpIds array on the event doc instead.
  const q = query(
    collection(db, "events"),
    where("rsvpIds", "array-contains", uid),
    orderBy("startAt", "asc"),
    limit(max),
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export async function getEvent(eventId) {
  const snap = await getDoc(doc(db, "events", eventId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

// ─── RSVPs ────────────────────────────────────────────────────────────────────
export async function getRsvp(eventId, uid) {
  const snap = await getDoc(doc(db, "events", eventId, "rsvps", uid));
  return snap.exists() ? snap.data().status : null;
}

export function subscribeRsvp(eventId, uid, cb) {
  return onSnapshot(doc(db, "events", eventId, "rsvps", uid), (snap) => {
    cb(snap.exists() ? snap.data().status : null);
  });
}

export function subscribeRsvpCounts(eventId, cb) {
  return onSnapshot(doc(db, "events", eventId), (snap) => {
    cb(snap.data()?.rsvpCounts ?? { going: 0, maybe: 0, not_going: 0 });
  });
}

export function subscribeEventRsvps(eventId, cb) {
  const q = query(collection(db, "events", eventId, "rsvps"), orderBy("updatedAt", "asc"));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ uid: d.id, ...d.data() }))));
}

/**
 * Set or change an RSVP.
 * Also fans out a notification to the event organiser if status is "going".
 */
export async function setRsvp(eventId, user, profile, status, event) {
  if (!RSVP_STATUSES.includes(status)) throw new Error("Invalid RSVP status.");
  const rsvpRef = doc(db, "events", eventId, "rsvps", user.uid);
  const eventRef = doc(db, "events", eventId);
  const prev = await getDoc(rsvpRef);
  const prevStatus = prev.exists() ? prev.data().status : null;

  await runTransaction(db, async (tx) => {
    tx.set(rsvpRef, {
      uid: user.uid,
      displayName: profile.fullName,
      username: profile.username,
      photoURL: profile.photoURL || "",
      status,
      updatedAt: serverTimestamp(),
    });

    // Adjust counts
    const counts = {};
    if (prevStatus) counts[`rsvpCounts.${prevStatus}`] = increment(-1);
    counts[`rsvpCounts.${status}`] = increment(1);

    // Maintain rsvpIds array for query
    if (status === "not_going") {
      counts.rsvpIds = arrayRemove(user.uid);
    } else {
      counts.rsvpIds = arrayUnion(user.uid);
    }

    tx.update(eventRef, { ...counts, updatedAt: serverTimestamp() });
  });

  // Notify organiser when someone RSVPs going/maybe (not self)
  if (event && event.createdBy !== user.uid && (status === "going" || status === "maybe")) {
    const label = status === "going" ? "is going to" : "might attend";
    await addNotification(event.createdBy, {
      type: "event_rsvp",
      title: `${profile.fullName} ${label} your event`,
      body: event.title,
      link: `/events/${eventId}`,
      actorUid: user.uid,
      actorName: profile.fullName,
      actorPhoto: profile.photoURL || "",
    });
  }
}
