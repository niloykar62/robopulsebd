import {
  collection, query, where, orderBy, limit,
  getDocs, startAt, endAt,
} from "firebase/firestore";
import { db } from "./firebase";

// Firestore doesn't support full-text search natively.
// We use prefix range queries on name/title/username fields.
// For production, replace with Algolia or Typesense.

/** Search members by username prefix. */
export async function searchMembers(term, max = 10) {
  const q = term.trim().toLowerCase().replace(/^@/, "");
  if (!q || q.length < 2) return [];
  const snap = await getDocs(
    query(
      collection(db, "profiles"),
      where("username", ">=", q),
      where("username", "<=", q + "\uf8ff"),
      limit(max),
    )
  );
  return snap.docs.map((d) => ({ id: d.id, kind: "member", ...d.data() }));
}

/** Search channels by name prefix. */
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
  );
  return snap.docs.map((d) => ({ id: d.id, kind: "channel", ...d.data() }));
}

/** Search showcase posts by title prefix. */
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
  );
  return snap.docs.map((d) => ({ id: d.id, kind: "showcase", ...d.data() }));
}

/** Search resources by title prefix. */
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
  );
  return snap.docs.map((d) => ({ id: d.id, kind: "resource", ...d.data() }));
}

/** Search events by title prefix. */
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
  );
  return snap.docs.map((d) => ({ id: d.id, kind: "event", ...d.data() }));
}

/** Search competitions by title prefix. */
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
  );
  return snap.docs.map((d) => ({ id: d.id, kind: "competition", ...d.data() }));
}

/**
 * Run all searches in parallel and merge results.
 * Returns array of { kind, id, label, sublabel, href, photoURL? }
 */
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
