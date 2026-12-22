"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MessageSquare, Search, Plus, X, Loader2 } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import { subscribeConversations, getOrCreateConversation } from "@/lib/messages";
import { getDoc, doc, collection, query, where, getDocs, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";
import { relativeTime } from "@/components/ChatMessage";

// ── new DM modal ───────────────────────────────────────────────────────────────
function NewDMModal({ onClose, onCreated, currentUid }) {
  const { profile } = useAuth();
  const toast = useToast();
  const [search, setSearch] = useState("");
  const [results, setResults] = useState([]);
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const t = setTimeout(async () => {
      const raw = search.trim().replace(/^@/, "");
      if (!raw || raw.length < 2) { setResults([]); return; }
      setSearching(true);
      try {
        const lower = raw.toLowerCase();
        const upper = raw.charAt(0).toUpperCase() + raw.slice(1);

        // Run username prefix, fullName prefix, and exact username lookup in parallel
        const [byUsername, byFullName, exactSnap] = await Promise.all([
          getDocs(query(collection(db, "profiles"),
            where("username", ">=", lower), where("username", "<=", lower + "\uf8ff"), limit(10)
          )).catch(() => ({ docs: [] })),
          getDocs(query(collection(db, "profiles"),
            where("fullName", ">=", upper), where("fullName", "<=", upper + "\uf8ff"), limit(10)
          )).catch(() => ({ docs: [] })),
          getDoc(doc(db, "usernames", lower)).catch(() => null),
        ]);

        const seen = new Set();
        const merged = [];
        const addDoc = (d) => {
          const uid = d.data().uid || d.id;
          if (!uid || seen.has(uid) || uid === currentUid) return;
          seen.add(uid);
          merged.push({ id: uid, ...d.data() });
        };
        byUsername.docs.forEach(addDoc);
        byFullName.docs.forEach(addDoc);

        // Exact username match via registry
        if (exactSnap?.exists?.()) {
          const uid = exactSnap.data().uid;
          if (uid && uid !== currentUid && !seen.has(uid)) {
            const profileSnap = await getDoc(doc(db, "profiles", uid)).catch(() => null);
            if (profileSnap?.exists()) {
              seen.add(uid);
              merged.unshift({ id: uid, ...profileSnap.data() });
            }
          }
        }

        setResults(merged.filter((p) => p.privacy?.profileVisibility !== "private").slice(0, 8));
      } catch { setResults([]); }
      finally { setSearching(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [search, currentUid]);

  async function open(other) {
    setCreating(true);
    try {
      const convId = await getOrCreateConversation(
        { uid: currentUid },
        profile,
        other.uid,
        other
      );
      onCreated(convId);
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="new-dm-title">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-sm p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 id="new-dm-title" className="font-display text-xl font-bold">New message</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-raised" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="input pl-9"
            placeholder="Search by @username…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            autoFocus
          />
        </div>
        {searching && <div className="flex justify-center py-4"><Spinner /></div>}
        {!searching && results.length === 0 && search.trim().length >= 2 && (
          <p className="py-4 text-center text-sm text-muted">No members found.</p>
        )}
        {results.map((p) => (
          <button
            key={p.uid}
            className="flex w-full items-center gap-3 rounded-xl p-2 hover:bg-raised"
            onClick={() => open(p)}
            disabled={creating}
          >
            <Avatar profile={p} size={40} />
            <div className="min-w-0 text-left">
              <p className="text-sm font-semibold">{p.fullName}</p>
              <p className="text-xs text-muted">@{p.username}</p>
            </div>
            {creating && <Loader2 className="ml-auto h-4 w-4 animate-spin text-muted" />}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function MessagesPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [convs, setConvs] = useState(null);
  const [showNew, setShowNew] = useState(false);

  useEffect(() => {
    if (!user) return;
    return subscribeConversations(user.uid, setConvs);
  }, [user?.uid]);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Messages</h1>
          <p className="mt-1 text-muted">Direct conversations with other members.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowNew(true)}>
          <Plus className="h-4 w-4" />New message
        </button>
      </div>

      {convs === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : convs.length === 0 ? (
        <div className="card flex flex-col items-center gap-4 p-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-raised">
            <MessageSquare className="h-8 w-8 text-muted" />
          </div>
          <div>
            <p className="font-display text-lg font-semibold">No messages yet</p>
            <p className="mt-1 text-sm text-muted">Search for a member to start a conversation.</p>
          </div>
          <button className="btn-primary" onClick={() => setShowNew(true)}>
            <Plus className="h-4 w-4" />Start a conversation
          </button>
        </div>
      ) : (
        <div className="space-y-1">
          {convs.map((conv) => {
            const otherUid = conv.participantIds.find((id) => id !== user.uid);
            const other = conv.participants?.[otherUid] || {};
            const unread = conv.unread?.[user.uid] || 0;
            return (
              <Link
                key={conv.id}
                href={`/messages/${conv.id}`}
                className="flex items-center gap-3 rounded-xl border border-line p-3 transition hover:border-accent hover:bg-raised"
              >
                <Avatar profile={other} size={44} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className={`text-sm ${unread > 0 ? "font-bold text-ink" : "font-semibold"}`}>{other.displayName}</p>
                    <span className="shrink-0 text-xs text-muted">{relativeTime(conv.lastMessageAt)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <p className={`truncate text-sm ${unread > 0 ? "text-ink" : "text-muted"}`}>
                      {conv.lastMessage || "No messages yet"}
                    </p>
                    {unread > 0 && (
                      <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-[rgb(5_9_20)]">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {showNew && (
        <NewDMModal
          onClose={() => setShowNew(false)}
          onCreated={(id) => { setShowNew(false); router.push(`/messages/${id}`); }}
          currentUid={user.uid}
        />
      )}
    </div>
  );
}
