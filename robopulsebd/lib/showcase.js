import {
  collection, doc, getDoc, addDoc, updateDoc, deleteDoc,
  query, where, orderBy, limit, onSnapshot, runTransaction,
  serverTimestamp, increment, arrayUnion, arrayRemove, writeBatch,
} from "firebase/firestore";
import { ref, uploadBytes, getDownloadURL } from "firebase/storage";
import { db, storage } from "./firebase";
import { addNotification } from "./notifications";

// ─── posts ────────────────────────────────────────────────────────────────────
export const SHOWCASE_TAGS = [
  "Line Following", "Sumo", "Maze Solving", "Drone", "Arm Robot",
  "ROS", "Arduino", "ESP32", "Raspberry Pi", "Computer Vision",
  "3D Printing", "PCB Design", "AI/ML", "Swarm", "Underwater",
];

export async function createShowcasePost(user, profile, { title, description, tags, videoUrl }) {
  if (!title?.trim()) throw new Error("Title is required.");
  const ref = await addDoc(collection(db, "showcase"), {
    title: title.trim(),
    description: (description || "").trim().slice(0, 3000),
    tags: (tags || []).slice(0, 8),
    videoUrl: (videoUrl || "").trim(),
    imageURLs: [],
    authorUid: user.uid,
    authorName: profile.fullName,
    authorUsername: profile.username,
    authorPhotoURL: profile.photoURL || "",
    likeCount: 0,
    likedBy: [],
    commentCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  return ref.id;
}

export async function getShowcasePost(postId) {
  const snap = await getDoc(doc(db, "showcase", postId));
  return snap.exists() ? { id: snap.id, ...snap.data() } : null;
}

export function subscribeShowcaseFeed(cb, max = 30) {
  const q = query(collection(db, "showcase"), orderBy("createdAt", "desc"), limit(max));
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export function subscribeMyShowcase(uid, cb) {
  const q = query(
    collection(db, "showcase"),
    where("authorUid", "==", uid),
    orderBy("createdAt", "desc"),
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}

export async function updateShowcasePost(postId, uid, data) {
  const snap = await getDoc(doc(db, "showcase", postId));
  if (!snap.exists()) throw new Error("Post not found.");
  if (snap.data().authorUid !== uid) throw new Error("Only the author can edit this post.");
  await updateDoc(doc(db, "showcase", postId), {
    title: data.title.trim(),
    description: (data.description || "").trim(),
    tags: (data.tags || []).slice(0, 8),
    videoUrl: (data.videoUrl || "").trim(),
    updatedAt: serverTimestamp(),
  });
}

export async function deleteShowcasePost(postId, uid) {
  const snap = await getDoc(doc(db, "showcase", postId));
  if (!snap.exists()) throw new Error("Post not found.");
  if (snap.data().authorUid !== uid) throw new Error("Only the author can delete this post.");
  await deleteDoc(doc(db, "showcase", postId));
}

export async function uploadShowcaseImage(postId, uid, file) {
  if (!file.type.startsWith("image/")) throw new Error("Choose an image file.");
  if (file.size > 5 * 1024 * 1024) throw new Error("Image must be smaller than 5 MB.");
  const r = ref(storage, `showcase/${postId}/${Date.now()}-${file.name.slice(0, 40)}`);
  await uploadBytes(r, file, { contentType: file.type });
  const url = await getDownloadURL(r);
  await updateDoc(doc(db, "showcase", postId), {
    imageURLs: arrayUnion(url),
    updatedAt: serverTimestamp(),
  });
  return url;
}

export async function toggleLike(postId, uid) {
  const ref = doc(db, "showcase", postId);
  const snap = await getDoc(ref);
  if (!snap.exists()) return;
  const liked = snap.data().likedBy?.includes(uid);
  await updateDoc(ref, {
    likedBy: liked ? arrayRemove(uid) : arrayUnion(uid),
    likeCount: increment(liked ? -1 : 1),
  });
}

// ─── comments ─────────────────────────────────────────────────────────────────
export async function addShowcaseComment(postId, user, profile, text) {
  const t = text.trim();
  if (!t) throw new Error("Comment cannot be empty.");
  const batch = writeBatch(db);
  const commentRef = doc(collection(db, "showcase", postId, "comments"));
  batch.set(commentRef, {
    text: t,
    authorUid: user.uid,
    authorName: profile.fullName,
    authorUsername: profile.username,
    authorPhotoURL: profile.photoURL || "",
    createdAt: serverTimestamp(),
    editedAt: null,
  });
  batch.update(doc(db, "showcase", postId), { commentCount: increment(1) });
  await batch.commit();

  const post = await getShowcasePost(postId);
  if (post && post.authorUid !== user.uid) {
    await addNotification(post.authorUid, {
      type: "showcase_comment",
      title: `${profile.fullName} commented on your project`,
      body: post.title,
      link: `/showcase/${postId}`,
      actorUid: user.uid,
      actorName: profile.fullName,
      actorPhoto: profile.photoURL || "",
    });
  }
}

export async function deleteShowcaseComment(postId, commentId, uid) {
  const ref = doc(db, "showcase", postId, "comments", commentId);
  const snap = await getDoc(ref);
  if (!snap.exists()) throw new Error("Comment not found.");
  if (snap.data().authorUid !== uid) throw new Error("You can only delete your own comments.");
  const batch = writeBatch(db);
  batch.delete(ref);
  batch.update(doc(db, "showcase", postId), { commentCount: increment(-1) });
  await batch.commit();
}

export function subscribeShowcaseComments(postId, cb) {
  const q = query(
    collection(db, "showcase", postId, "comments"),
    orderBy("createdAt", "asc"),
  );
  return onSnapshot(q, (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))));
}
