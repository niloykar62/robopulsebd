import {
  doc, collection, getDoc, getDocs, addDoc, setDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, onSnapshot, runTransaction,
  serverTimestamp, increment, arrayUnion, arrayRemove,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "./firebase";
import { addNotification } from "./notifications";

// ─── constants ────────────────────────────────────────────────────────────────
export const ROLES = ["owner", "admin", "member"];
export const TEAM_NAME_RE = /^.{3,60}$/;
export const TEAM_SLUG_RE = /^[a-z0-9-]{3,30}$/;

// ─── slug helpers ──────────────────────────────────────────────────────────────
export function slugify(str) {
  return str.trim().toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30);
}

export async function isSlugAvailable(slug) {
  const q = query(collection(db, "teams"), where("slug", "==", slug));
  const snap = await getDocs(q);
  return snap.empty;
}

export async function suggestSlug(base) {
  let candidate = slugify(base);
  if (candidate.length < 3) candidate = "team-" + candidate;
  if (await isSlugAvailable(candidate)) return candidate;
  for (let i = 2; i < 20; i++) {
    const s = candidate.slice(0, 26) + "-" + i;
    if (await isSlugAvailable(s)) return s;
  }
  return candidate + "-" + Date.now().toString().slice(-4);
}

// ─── invite code ──────────────────────────────────────────────────────────────
function makeInviteCode() {
  const chars = "abcdefghijklmnopqrstuvwxyz0123456789";
  return Array.from({ length: 10 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

// ─── create ───────────────────────────────────────────────────────────────────
/**
 * Creates a new team and adds the creator as owner.
 * Returns the new teamId.
 */
export async function createTeam(user, profile, { name, description, isPublic }) {
  if (!TEAM_NAME_RE.test(name)) throw new Error("Team name must be 3 to 60 characters.");
  const slug = await suggestSlug(name);
  const inviteCode = makeInviteCode();

  const teamRef = doc(collection(db, "teams"));
  const teamId = teamRef.id;

  await runTransaction(db, async (tx) => {
    tx.set(teamRef, {
      name: name.trim(),
      slug,
      description: (description || "").trim(),
      avatarURL: "",
      bannerURL: "",
      ownerId: user.uid,
      memberCount: 1,
      memberIds: [user.uid],
      visibility: isPublic ? "public" : "private",
      inviteCode,
      inviteCodeEnabled: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    tx.set(doc(db, "teams", teamId, "members", user.uid), {
      uid: user.uid,
      role: "owner",
      displayName: profile.fullName,
      username: profile.username,
      photoURL: profile.photoURL || "",
      joinedAt: serverTimestamp(),
    });
  });

  return teamId;
}

// ─── read ─────────────────────────────────────────────────────────────────────
export async function getTeam(teamId) {
  const snap = await getDoc(doc(db, "teams", teamId));
  if (!snap.exists()) return null;
  return { id: snap.id, ...snap.data() };
}

export async function getTeamBySlug(slug) {
  const q = query(collection(db, "teams"), where("slug", "==", slug));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() };
}

export async function getTeamByInviteCode(code) {
  const q = query(collection(db, "teams"), where("inviteCode", "==", code), where("inviteCodeEnabled", "==", true));
  const snap = await getDocs(q);
  if (snap.empty) return null;
  return { id: snap.docs[0].id, ...snap.docs[0].data() };
}

/** Returns all teams the user is a member of. */
export async function getMyTeams(uid) {
  // The memberCount field denormalizes; we query the top-level teams where
  // the user has a member sub-document.  Firestore doesn't support collection
  // group queries filtered by parent fields, so we do a collectionGroup approach.
  const q = query(collection(db, "teams"), where("memberIds", "array-contains", uid));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Subscribe to all teams the current user belongs to.
 * We store a denormalized `memberIds` array on the team doc for fast querying.
 */
export function subscribeMyTeams(uid, cb) {
  const q = query(collection(db, "teams"), where("memberIds", "array-contains", uid), orderBy("updatedAt", "desc"));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

/** Subscribe to a single team document. */
export function subscribeTeam(teamId, cb) {
  return onSnapshot(doc(db, "teams", teamId), (snap) => {
    if (!snap.exists()) cb(null);
    else cb({ id: snap.id, ...snap.data() });
  });
}

/** Subscribe to the members sub-collection. */
export function subscribeMembers(teamId, cb) {
  const q = query(collection(db, "teams", teamId, "members"), orderBy("joinedAt", "asc"));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ uid: d.id, ...d.data() }))));
}

/** Subscribe to pending join requests. */
export function subscribePendingRequests(teamId, cb) {
  const q = query(collection(db, "teams", teamId, "joinRequests"), where("status", "==", "pending"), orderBy("requestedAt", "asc"));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ uid: d.id, ...d.data() }))));
}

/** Check if a user is already a member. */
export async function isMember(teamId, uid) {
  const snap = await getDoc(doc(db, "teams", teamId, "members", uid));
  return snap.exists();
}

/** Check if a user has a pending join request. */
export async function hasPendingRequest(teamId, uid) {
  const snap = await getDoc(doc(db, "teams", teamId, "joinRequests", uid));
  return snap.exists() && snap.data().status === "pending";
}

export async function getMemberRole(teamId, uid) {
  const snap = await getDoc(doc(db, "teams", teamId, "members", uid));
  if (!snap.exists()) return null;
  return snap.data().role;
}

// ─── join requests ────────────────────────────────────────────────────────────
/** Submit a join request (or join immediately if the team is public). */
export async function requestToJoin(teamId, user, profile, message = "") {
  const team = await getTeam(teamId);
  if (!team) throw new Error("Team not found.");

  const already = await isMember(teamId, user.uid);
  if (already) throw new Error("You are already a member.");

  const pending = await hasPendingRequest(teamId, user.uid);
  if (pending) throw new Error("You already have a pending request.");

  await setDoc(doc(db, "teams", teamId, "joinRequests", user.uid), {
    uid: user.uid,
    displayName: profile.fullName,
    username: profile.username,
    photoURL: profile.photoURL || "",
    message: message.trim().slice(0, 300),
    status: "pending",
    requestedAt: serverTimestamp(),
    reviewedAt: null,
    reviewedBy: null,
  });
}

/** Owner/admin approves a join request. */
export async function approveRequest(teamId, targetUid, reviewerUid) {
  const reqRef = doc(db, "teams", teamId, "joinRequests", targetUid);
  const reqSnap = await getDoc(reqRef);
  if (!reqSnap.exists()) throw new Error("Request not found.");
  const req = reqSnap.data();
  const team = await getTeam(teamId);

  await runTransaction(db, async (tx) => {
    tx.update(reqRef, { status: "approved", reviewedAt: serverTimestamp(), reviewedBy: reviewerUid });
    tx.set(doc(db, "teams", teamId, "members", targetUid), {
      uid: targetUid,
      role: "member",
      displayName: req.displayName,
      username: req.username,
      photoURL: req.photoURL || "",
      joinedAt: serverTimestamp(),
    });
    tx.update(doc(db, "teams", teamId), {
      memberCount: increment(1),
      memberIds: arrayUnion(targetUid),
      updatedAt: serverTimestamp(),
    });
  });

  // Notify the requester
  await addNotification(targetUid, {
    type: "join_approved",
    title: "Your join request was approved",
    body: `You are now a member of ${team?.name || "the team"}.`,
    link: `/teams/${teamId}`,
    actorUid: reviewerUid,
    actorName: "",
    actorPhoto: "",
  });
}

/** Owner/admin rejects a join request. */
export async function rejectRequest(teamId, targetUid, reviewerUid) {
  const team = await getTeam(teamId);
  await updateDoc(doc(db, "teams", teamId, "joinRequests", targetUid), {
    status: "rejected",
    reviewedAt: serverTimestamp(),
    reviewedBy: reviewerUid,
  });

  // Notify the requester
  await addNotification(targetUid, {
    type: "join_rejected",
    title: "Your join request was declined",
    body: `Your request to join ${team?.name || "the team"} was not approved.`,
    link: `/teams`,
    actorUid: reviewerUid,
    actorName: "",
    actorPhoto: "",
  });
}

// ─── invite link ──────────────────────────────────────────────────────────────
/** Join via invite link (skips request queue, immediate membership). */
export async function joinViaInvite(teamId, user, profile) {
  const team = await getTeam(teamId);
  if (!team) throw new Error("Team not found.");
  if (!team.inviteCodeEnabled) throw new Error("This invite link has been disabled.");

  const already = await isMember(teamId, user.uid);
  if (already) throw new Error("You are already a member of this team.");

  await runTransaction(db, async (tx) => {
    tx.set(doc(db, "teams", teamId, "members", user.uid), {
      uid: user.uid,
      role: "member",
      displayName: profile.fullName,
      username: profile.username,
      photoURL: profile.photoURL || "",
      joinedAt: serverTimestamp(),
    });
    tx.update(doc(db, "teams", teamId), {
      memberCount: increment(1),
      memberIds: arrayUnion(user.uid),
      updatedAt: serverTimestamp(),
    });
  });
}

// ─── member management ────────────────────────────────────────────────────────
export async function changeRole(teamId, targetUid, newRole, callerUid) {
  if (!ROLES.includes(newRole)) throw new Error("Invalid role.");
  if (newRole === "owner") throw new Error("Use transferOwnership to change the owner.");
  const callerSnap = await getDoc(doc(db, "teams", teamId, "members", callerUid));
  if (!callerSnap.exists()) throw new Error("Not a member.");
  const callerRole = callerSnap.data().role;
  if (callerRole !== "owner" && callerRole !== "admin") throw new Error("Only owners and admins can change roles.");
  if (newRole === "admin" && callerRole !== "owner") throw new Error("Only the owner can promote to admin.");
  await updateDoc(doc(db, "teams", teamId, "members", targetUid), { role: newRole });
}

export async function removeMember(teamId, targetUid, callerUid) {
  const callerSnap = await getDoc(doc(db, "teams", teamId, "members", callerUid));
  const targetSnap = await getDoc(doc(db, "teams", teamId, "members", targetUid));
  if (!callerSnap.exists() || !targetSnap.exists()) throw new Error("Member not found.");
  const callerRole = callerSnap.data().role;
  const targetRole = targetSnap.data().role;
  if (callerUid !== targetUid && callerRole !== "owner" && callerRole !== "admin") throw new Error("Not authorized.");
  if (targetRole === "owner") throw new Error("The owner cannot be removed. Transfer ownership first.");

  await runTransaction(db, async (tx) => {
    tx.delete(doc(db, "teams", teamId, "members", targetUid));
    tx.update(doc(db, "teams", teamId), {
      memberCount: increment(-1),
      memberIds: arrayRemove(targetUid),
      updatedAt: serverTimestamp(),
    });
  });
}

export async function leaveTeam(teamId, uid) {
  const snap = await getDoc(doc(db, "teams", teamId, "members", uid));
  if (!snap.exists()) throw new Error("Not a member.");
  if (snap.data().role === "owner") throw new Error("Transfer ownership before leaving.");

  await runTransaction(db, async (tx) => {
    tx.delete(doc(db, "teams", teamId, "members", uid));
    tx.update(doc(db, "teams", teamId), {
      memberCount: increment(-1),
      memberIds: arrayRemove(uid),
      updatedAt: serverTimestamp(),
    });
  });
}

// ─── team settings / image upload ─────────────────────────────────────────────
export async function updateTeamInfo(teamId, { name, description, visibility }) {
  if (!TEAM_NAME_RE.test(name)) throw new Error("Team name must be 3 to 60 characters.");
  await updateDoc(doc(db, "teams", teamId), {
    name: name.trim(),
    description: (description || "").trim(),
    visibility,
    updatedAt: serverTimestamp(),
  });
}

export async function regenerateInviteCode(teamId) {
  const code = makeInviteCode();
  await updateDoc(doc(db, "teams", teamId), { inviteCode: code, updatedAt: serverTimestamp() });
  return code;
}

export async function toggleInviteCode(teamId, enabled) {
  await updateDoc(doc(db, "teams", teamId), { inviteCodeEnabled: enabled, updatedAt: serverTimestamp() });
}

export async function uploadTeamImage(teamId, file, kind) {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Image must be smaller than 5 MB.");
  const r = ref(storage, `teams/${teamId}/${kind}-${Date.now()}`);
  await uploadBytes(r, file, { contentType: file.type });
  const url = await getDownloadURL(r);
  await updateDoc(doc(db, "teams", teamId), {
    [kind === "avatar" ? "avatarURL" : "bannerURL"]: url,
    updatedAt: serverTimestamp(),
  });
  return url;
}

export async function deleteTeam(teamId, uid) {
  const team = await getTeam(teamId);
  if (!team) throw new Error("Team not found.");
  if (team.ownerId !== uid) throw new Error("Only the owner can delete the team.");
  // Delete the team doc. Sub-collections (members, joinRequests) are cleaned
  // up via a Cloud Function or manually in production. For Phase 2 we delete
  // the top-level document and let security rules prevent orphaned data reads.
  await deleteDoc(doc(db, "teams", teamId));
}
