import {
  collection, doc, getDoc, getDocs, updateDoc, deleteDoc,
  query, orderBy, limit, where, writeBatch, serverTimestamp,
} from "firebase/firestore";
import { db } from "./firebase";

// Admin role is stored on the profile doc as profile.role === "admin".
// This is set manually in Firestore (Firebase console) for the first admin,
// then admins can promote others from the admin panel.

export async function isAdmin(uid) {
  const snap = await getDoc(doc(db, "profiles", uid));
  return snap.exists() && snap.data().role === "admin";
}

export async function getAdminStats() {
  const [profiles, teams, channels, showcase, resources, competitions, events] = await Promise.all([
    getDocs(query(collection(db, "profiles"), limit(1))),
    getDocs(query(collection(db, "teams"), limit(1))),
    getDocs(query(collection(db, "channels"), limit(1))),
    getDocs(query(collection(db, "showcase"), limit(1))),
    getDocs(query(collection(db, "resources"), limit(1))),
    getDocs(query(collection(db, "competitions"), limit(1))),
    getDocs(query(collection(db, "events"), limit(1))),
  ]);
  // Firestore doesn't support count natively without a count() query (requires Firestore SDK 9.9+)
  // We use a simple approach: count from a larger sample, noting this is approximate for large datasets.
  const countOf = async (col) => {
    const s = await getDocs(query(collection(db, col), limit(1000)));
    return s.size;
  };
  const [memberCount, teamCount, channelCount, showcaseCount, resourceCount, compCount, eventCount] =
    await Promise.all([
      countOf("profiles"), countOf("teams"), countOf("channels"),
      countOf("showcase"), countOf("resources"), countOf("competitions"), countOf("events"),
    ]);
  return { memberCount, teamCount, channelCount, showcaseCount, resourceCount, compCount, eventCount };
}

/** Get recent members for admin list. */
export async function getRecentMembers(max = 50) {
  const snap = await getDocs(
    query(collection(db, "profiles"), orderBy("createdAt", "desc"), limit(max))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Set a user's platform role (admin | null). */
export async function setUserRole(targetUid, role) {
  await updateDoc(doc(db, "profiles", targetUid), { role: role || null });
}

/** Soft-ban: set profile.banned = true which AppShell can check. */
export async function banUser(targetUid, reason) {
  await updateDoc(doc(db, "profiles", targetUid), {
    banned: true,
    banReason: reason || "",
    bannedAt: serverTimestamp(),
  });
}

export async function unbanUser(targetUid) {
  await updateDoc(doc(db, "profiles", targetUid), {
    banned: false,
    banReason: null,
    bannedAt: null,
  });
}

/** Delete a showcase post (admin override). */
export async function adminDeleteShowcasePost(postId) {
  await deleteDoc(doc(db, "showcase", postId));
}

/** Delete a channel (admin override). */
export async function adminDeleteChannel(channelId) {
  await deleteDoc(doc(db, "channels", channelId));
}

/** Get recent showcase posts for moderation. */
export async function getRecentShowcase(max = 30) {
  const snap = await getDocs(
    query(collection(db, "showcase"), orderBy("createdAt", "desc"), limit(max))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/** Get all channels. */
export async function getAllChannels(max = 50) {
  const snap = await getDocs(
    query(collection(db, "channels"), orderBy("createdAt", "desc"), limit(max))
  );
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
