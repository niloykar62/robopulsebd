"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search, Users } from "lucide-react";
import { collection, query, orderBy, limit, getDocs, where } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { EXPERIENCE } from "@/lib/profile";
import { useAuth } from "@/context/AuthContext";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";

const PAGE_SIZE = 30;

export default function MembersPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [members, setMembers] = useState(null);
  const [search, setSearch] = useState("");
  const [filterExp, setFilterExp] = useState("");
  const [filterSkill, setFilterSkill] = useState("");

  useEffect(() => {
    let q;
    if (filterExp) {
      q = query(
        collection(db, "profiles"),
        where("experience", "==", filterExp),
        where("privacy.profileVisibility", "==", "members"),
        orderBy("createdAt", "desc"),
        limit(PAGE_SIZE),
      );
    } else {
      q = query(
        collection(db, "profiles"),
        where("privacy.profileVisibility", "==", "members"),
        orderBy("createdAt", "desc"),
        limit(PAGE_SIZE),
      );
    }
    getDocs(q).then((snap) =>
      setMembers(snap.docs.map((d) => ({ id: d.id, ...d.data() })))
    );
  }, [filterExp]);

  const filtered = (members || []).filter((m) => {
    if (m.uid === user?.uid) return false; // exclude self
    if (search) {
      const s = search.toLowerCase();
      if (!m.fullName?.toLowerCase().includes(s) &&
          !m.username?.toLowerCase().includes(s) &&
          !m.institution?.toLowerCase().includes(s)) return false;
    }
    if (filterSkill && !m.skills?.some((sk) => sk.toLowerCase().includes(filterSkill.toLowerCase()))) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Members</h1>
        <p className="mt-1 text-muted">Browse the RoboPulseBD community.</p>
      </div>

      {/* filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-48">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            className="input pl-9"
            placeholder="Search by name, @username, or institution…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select className="input w-auto py-2.5 text-sm" value={filterExp} onChange={(e) => setFilterExp(e.target.value)}>
          <option value="">All levels</option>
          {EXPERIENCE.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
        <input
          className="input w-40 py-2.5 text-sm"
          placeholder="Filter by skill…"
          value={filterSkill}
          onChange={(e) => setFilterSkill(e.target.value)}
        />
      </div>

      {members === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : filtered.length === 0 ? (
        <div className="card flex flex-col items-center gap-3 p-10 text-center">
          <Users className="h-10 w-10 text-muted" />
          <p className="font-display text-lg font-semibold">No members found</p>
          <p className="text-sm text-muted">Try adjusting your filters.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((m) => (
            <Link
              key={m.uid}
              href={`/profile/${m.username}`}
              className="card flex items-start gap-3 p-4 transition hover:border-accent"
            >
              <Avatar profile={m} size={48} showStatus />
              <div className="min-w-0 flex-1">
                <p className="truncate font-display font-semibold">{m.fullName}</p>
                <p className="truncate text-xs text-muted">@{m.username}</p>
                {m.institution && (
                  <p className="mt-0.5 truncate text-xs text-muted">{m.institution}</p>
                )}
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <span className="rounded-full bg-accent/15 px-2 py-0.5 text-[10px] text-accent">{m.experience}</span>
                  {m.skills?.slice(0, 2).map((s) => (
                    <span key={s} className="rounded-full bg-raised px-2 py-0.5 text-[10px] text-muted">{s}</span>
                  ))}
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
