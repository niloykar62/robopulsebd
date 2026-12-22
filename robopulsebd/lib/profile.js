import { doc, getDoc, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "./firebase";

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
export const EXPERIENCE = ["Beginner", "Intermediate", "Advanced", "Expert"];
export const SOCIALS = [
  { key: "github", label: "GitHub", placeholder: "https://github.com/you" },
  { key: "linkedin", label: "LinkedIn", placeholder: "https://linkedin.com/in/you" },
  { key: "youtube", label: "YouTube", placeholder: "https://youtube.com/@you" },
  { key: "facebook", label: "Facebook", placeholder: "https://facebook.com/you" },
  { key: "website", label: "Website", placeholder: "https://example.com" },
];

export const normalizeUsername = (v) => (v || "").trim().toLowerCase();

export async function isUsernameAvailable(name) {
  const snap = await getDoc(doc(db, "usernames", name));
  return !snap.exists();
}

export async function suggestUsername(seed) {
  let base = normalizeUsername(seed).replace(/[^a-z0-9_]/g, "").slice(0, 16);
  if (base.length < 3) base = "robo" + base;
  let candidate = base;
  for (let i = 0; i < 8; i++) {
    if (await isUsernameAvailable(candidate)) return candidate;
    candidate = base + Math.floor(100 + Math.random() * 9000);
  }
  return base + Date.now().toString().slice(-6);
}

const defaults = (uid, fullName, username, photoURL = "") => ({
  uid, fullName, username, photoURL, coverURL: "", bio: "", institution: "",
  interests: [], skills: [], experience: "Beginner",
  socials: { github: "", linkedin: "", youtube: "", facebook: "", website: "" },
  privacy: { profileVisibility: "members", showOnline: true, showInstitution: true },
  online: false,
});

export async function createProfile(user, { fullName, username }) {
  const name = normalizeUsername(username);
  if (!USERNAME_RE.test(name)) throw new Error("Username must be 3 to 20 characters: letters, numbers, underscore.");
  await runTransaction(db, async (tx) => {
    const uref = doc(db, "usernames", name);
    if ((await tx.get(uref)).exists()) throw new Error("That username is taken. Try another.");
    tx.set(uref, { uid: user.uid });
    tx.set(doc(db, "profiles", user.uid), {
      ...defaults(user.uid, fullName, name, user.photoURL || ""),
      createdAt: serverTimestamp(), lastSeen: serverTimestamp(),
    });
  });
}

export async function saveProfile(uid, data, oldUsername) {
  const next = normalizeUsername(data.username);
  if (!USERNAME_RE.test(next)) throw new Error("Username must be 3 to 20 characters: letters, numbers, underscore.");
  await runTransaction(db, async (tx) => {
    if (next !== oldUsername) {
      const nref = doc(db, "usernames", next);
      if ((await tx.get(nref)).exists()) throw new Error("That username is taken. Try another.");
      tx.set(nref, { uid });
      tx.delete(doc(db, "usernames", oldUsername));
    }
    tx.update(doc(db, "profiles", uid), { ...data, username: next });
  });
}

export async function uploadProfileImage(uid, file, kind) {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Image must be smaller than 5 MB.");
  const r = ref(storage, `profiles/${uid}/${kind}-${Date.now()}`);
  await uploadBytes(r, file, { contentType: file.type });
  const url = await getDownloadURL(r);
  await updateDoc(doc(db, "profiles", uid), { [kind === "avatar" ? "photoURL" : "coverURL"]: url });
  return url;
}

export async function setPresence(uid, online, allowed = true) {
  try {
    await updateDoc(doc(db, "profiles", uid), { online: allowed ? online : false, lastSeen: serverTimestamp() });
  } catch { /* presence is best effort */ }
}

export function profileCompleteness(p) {
  if (!p) return { pct: 0, missing: [] };
  const checks = [
    ["Profile picture", !!p.photoURL], ["Cover image", !!p.coverURL], ["Biography", !!p.bio],
    ["Institution", !!p.institution], ["Interests", p.interests?.length > 0], ["Skills", p.skills?.length > 0],
    ["A social link", Object.values(p.socials || {}).some(Boolean)],
  ];
  const done = checks.filter(([, ok]) => ok).length;
  return { pct: Math.round((done / checks.length) * 100), missing: checks.filter(([, ok]) => !ok).map(([n]) => n) };
}
