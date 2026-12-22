import {
  collection, doc, query, where, limit,
  getDocs, getDoc,
} from "firebase/firestore";
import { db } from "./firebase";

// ─── member search ─────────────────────────────────────────────────────────────
/**
 * Search profiles by username prefix AND fullName prefix, deduped.
 * Also tries an exact username lookup via the /usernames registry as a fallback
 * so that typing an exact handle always finds the person regardless of indexes.
 */
export async function searchMembers(term, max = 10) {
  const raw = term.trim().replace(/^@/, "");
  if (!raw || raw.length < 2) return [];

  const lower = raw.toLowerCase();
  const upper = raw.charAt(0).toUpperCase() + raw.slice(1); // for fullName prefix

  // Run three queries in parallel:
  // 1. username prefix (lowercase)
  // 2. fullName prefix (title-case start, Firestore range is case-sensitive)
  // 3. exact username lookup via /usernames/{name}
  const [byUsername, byFullName, exactSnap] = await Promise.all([
    getDocs(query(
      collection(db, "profiles"),
      where("username", ">=", lower),
      where("username", "<=", lower + "\uf8ff"),
      limit(max),
    )).catch(() => ({ docs: [] })),

    getDocs(query(
      collection(db, "profiles"),
      where("fullName", ">=", upper),
      where("fullName", "<=", upper + "\uf8ff"),
      limit(max),
    )).catch(() => ({ docs: [] })),

    // exact match via the usernames registry (allow get: if true — no auth needed)
    getDoc(doc(db, "usernames", lower)).catch(() => null),
  ]);

  const seen = new Set();
  const results = [];

  function add(snap) {
    const data = snap.data ? snap.data() : snap;
    const uid = data?.uid || snap.id;
    if (!uid || seen.has(uid)) return;
    seen.add(uid);
    results.push({ id: uid, kind: "member", ...data });
  }

  byUsername.docs.forEach(add);
  byFullName.docs.forEach(add);

  // If exact username match found, fetch that profile and prepend it
  if (exactSnap?.exists?.() && !seen.has(exactSnap.data().uid)) {
    const uid = exactSnap.data().uid;
    const profileSnap = await getDoc(doc(db, "profiles", uid)).catch(() => null);
    if (profileSnap?.exists()) {
      seen.add(uid);
      results.unshift({ id: uid, kind: "member", ...profileSnap.data() });
    }
  }

  // Filter out private profiles (client-side — the rule allows listing but we
  // still respect privacy for search results)
  return results
    .filter((p) => p.privacy?.profileVisibility !== "private")
    .slice(0, max);
}

// ─── channel search ────────────────────────────────────────────────────────────
export async function searchChannels(term, max = 8) {
  const q = term.trim().toLowerCase().replace(/^#/, "");
  if (!q || q.length < 2) return [];
  const snap = await getDocs(
    query(
      collection(db, "channels"),
      where("name", ">=", q),
      where("name", "<=", q + "\uf8ff"),
      limit(max),
    )
  ).catch(() => ({ docs: [] }));
  return snap.docs.map((d) => ({ id: d.id, kind: "channel", ...d.data() }));
}

// ─── showcase search ───────────────────────────────────────────────────────────
export async function searchShowcase(term, max = 8) {
  const q = term.trim();
  if (!q || q.length < 2) return [];
  const snap = await getDocs(
    query(
      collection(db, "showcase"),
      where("title", ">=", q),
      where("title", "<=", q + "\uf8ff"),
      limit(max),
    )
  ).catch(() => ({ docs: [] }));
  return snap.docs.map((d) => ({ id: d.id, kind: "showcase", ...d.data() }));
}

// ─── resource search ───────────────────────────────────────────────────────────
export async function searchResources(term, max = 8) {
  const q = term.trim();
  if (!q || q.length < 2) return [];
  const snap = await getDocs(
    query(
      collection(db, "resources"),
      where("title", ">=", q),
      where("title", "<=", q + "\uf8ff"),
      limit(max),
    )
  ).catch(() => ({ docs: [] }));
  return snap.docs.map((d) => ({ id: d.id, kind: "resource", ...d.data() }));
}

// ─── event search ──────────────────────────────────────────────────────────────
export async function searchEvents(term, max = 8) {
  const q = term.trim();
  if (!q || q.length < 2) return [];
  const snap = await getDocs(
    query(
      collection(db, "events"),
      where("title", ">=", q),
      where("title", "<=", q + "\uf8ff"),
      limit(max),
    )
  ).catch(() => ({ docs: [] }));
  return snap.docs.map((d) => ({ id: d.id, kind: "event", ...d.data() }));
}

// ─── competition search ────────────────────────────────────────────────────────
export async function searchCompetitions(term, max = 8) {
  const q = term.trim();
  if (!q || q.length < 2) return [];
  const snap = await getDocs(
    query(
      collection(db, "competitions"),
      where("title", ">=", q),
      where("title", "<=", q + "\uf8ff"),
      limit(max),
    )
  ).catch(() => ({ docs: [] }));
  return snap.docs.map((d) => ({ id: d.id, kind: "competition", ...d.data() }));
}

// ─── global search ─────────────────────────────────────────────────────────────
export async function globalSearch(term) {
  if (!term || term.trim().length < 2) return [];

  const [members, channels, showcase, resources, events, competitions] = await Promise.all([
    searchMembers(term),
    searchChannels(term),
    searchShowcase(term),
    searchResources(term),
    searchEvents(term),
    searchCompetitions(term),
  ]);

  const results = [];

  members.forEach((m) => results.push({
    kind: "member",
    id: m.id,
    label: m.fullName,
    sublabel: "@" + m.username,
    href: `/profile/${m.username}`,
    photoURL: m.photoURL,
    fullName: m.fullName,
    username: m.username,
  }));

  channels.forEach((c) => results.push({
    kind: "channel",
    id: c.id,
    label: "#" + c.name,
    sublabel: c.description || "Channel",
    href: `/community/${c.id}`,
  }));

  showcase.forEach((p) => results.push({
    kind: "showcase",
    id: p.id,
    label: p.title,
    sublabel: "Project by " + p.authorUsername,
    href: `/showcase/${p.id}`,
    photoURL: p.imageURLs?.[0],
  }));

  resources.forEach((r) => results.push({
    kind: "resource",
    id: r.id,
    label: r.title,
    sublabel: r.type + " · " + r.authorName,
    href: `/learn`,
    external: r.url,
  }));

  events.forEach((e) => results.push({
    kind: "event",
    id: e.id,
    label: e.title,
    sublabel: "Event",
    href: `/events/${e.id}`,
  }));

  competitions.forEach((c) => results.push({
    kind: "competition",
    id: c.id,
    label: c.title,
    sublabel: "Competition",
    href: `/competitions/${c.id}`,
  }));

  return results;
}
