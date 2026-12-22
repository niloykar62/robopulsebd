"use client";
import { useEffect, useState, useCallback } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  Search, User, Hash, Rocket, BookOpen, CalendarDays, Trophy, ExternalLink, Loader2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { globalSearch } from "@/lib/search";
import Avatar from "@/components/Avatar";

// ── kind icon + colour ─────────────────────────────────────────────────────────
const KIND_META = {
  member:      { label: "Member",      Icon: User,         cls: "bg-accent/15 text-accent" },
  channel:     { label: "Channel",     Icon: Hash,         cls: "bg-accent2/15 text-accent2" },
  showcase:    { label: "Project",     Icon: Rocket,       cls: "bg-emerald-500/15 text-emerald-400" },
  resource:    { label: "Resource",    Icon: BookOpen,     cls: "bg-amber-500/15 text-amber-400" },
  event:       { label: "Event",       Icon: CalendarDays, cls: "bg-rose-500/15 text-rose-400" },
  competition: { label: "Competition", Icon: Trophy,       cls: "bg-yellow-500/15 text-yellow-400" },
};

function KindBadge({ kind }) {
  const { label, Icon, cls } = KIND_META[kind] ?? { label: kind, Icon: Search, cls: "bg-raised text-muted" };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${cls}`}>
      <Icon className="h-3 w-3" />{label}
    </span>
  );
}

function ResultRow({ result }) {
  const profile = result.kind === "member"
    ? { fullName: result.fullName, username: result.username, photoURL: result.photoURL }
    : null;

  const inner = (
    <div className="flex items-center gap-3 rounded-xl border border-line p-3 transition hover:border-accent">
      {result.photoURL && result.kind !== "member" ? (
        <img src={result.photoURL} alt={result.label} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
      ) : result.kind === "member" && profile ? (
        <Avatar profile={profile} size={40} />
      ) : (
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${KIND_META[result.kind]?.cls ?? "bg-raised"}`}>
          {(() => { const Icon = KIND_META[result.kind]?.Icon ?? Search; return <Icon className="h-5 w-5" />; })()}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="font-medium truncate">{result.label}</p>
        <p className="text-xs text-muted truncate">{result.sublabel}</p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <KindBadge kind={result.kind} />
        {result.external && <ExternalLink className="h-3.5 w-3.5 text-muted" />}
      </div>
    </div>
  );

  if (result.external) {
    return <a href={result.external} target="_blank" rel="noopener noreferrer">{inner}</a>;
  }
  return <Link href={result.href}>{inner}</Link>;
}

export default function SearchPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const [q, setQ] = useState(searchParams.get("q") || "");
  const [results, setResults] = useState(null); // null = not searched yet
  const [loading, setLoading] = useState(false);

  // Run search when query param changes
  useEffect(() => {
    const term = searchParams.get("q") || "";
    setQ(term);
    if (!term || term.length < 2) { setResults(null); return; }
    setLoading(true);
    globalSearch(term)
      .then(setResults)
      .finally(() => setLoading(false));
  }, [searchParams]);

  function handleSubmit(e) {
    e.preventDefault();
    if (!q.trim()) return;
    router.push(`/search?q=${encodeURIComponent(q.trim())}`);
  }

  // Group results by kind
  const grouped = results ? Object.entries(
    results.reduce((acc, r) => { (acc[r.kind] ??= []).push(r); return acc; }, {})
  ) : [];

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Search</h1>
        <p className="mt-1 text-muted">Find members, channels, projects, resources, events and competitions.</p>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" />
          <input
            className="input py-3 pl-11 text-base"
            placeholder="Search everything…"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            autoFocus
          />
          {loading && <Loader2 className="absolute right-3.5 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted" />}
        </div>
      </form>

      {results === null && !loading && (
        <div className="py-12 text-center text-sm text-muted">
          Type at least 2 characters and press Enter to search.
        </div>
      )}

      {results !== null && results.length === 0 && !loading && (
        <div className="py-12 text-center text-sm text-muted">
          No results for <strong>"{searchParams.get("q")}"</strong>. Try a shorter or different term.
        </div>
      )}

      {grouped.map(([kind, items]) => (
        <div key={kind}>
          <h2 className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
            <KindBadge kind={kind} />
            <span>{items.length} result{items.length !== 1 ? "s" : ""}</span>
          </h2>
          <div className="space-y-2">
            {items.map((r) => <ResultRow key={r.id} result={r} />)}
          </div>
        </div>
      ))}
    </div>
  );
}
