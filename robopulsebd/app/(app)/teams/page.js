"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, X, Users, Lock, Globe, Loader2, Search } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import { createTeam, subscribeMyTeams } from "@/lib/team";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";

// ── small helpers ──────────────────────────────────────────────────────────────
function TeamCard({ team }) {
  return (
    <Link
      href={`/teams/${team.id}`}
      className="card flex items-start gap-4 p-4 transition hover:border-accent"
    >
      <TeamAvatar team={team} size={48} />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span className="truncate font-display font-semibold">{team.name}</span>
          {team.visibility === "private" ? (
            <Lock className="h-3.5 w-3.5 shrink-0 text-muted" />
          ) : (
            <Globe className="h-3.5 w-3.5 shrink-0 text-muted" />
          )}
        </div>
        {team.description && (
          <p className="mt-0.5 truncate text-sm text-muted">{team.description}</p>
        )}
        <p className="mt-1 text-xs text-muted">
          {team.memberCount ?? 1} member{team.memberCount !== 1 ? "s" : ""}
        </p>
      </div>
    </Link>
  );
}

export function TeamAvatar({ team, size = 40 }) {
  if (team?.avatarURL) {
    return (
      <img
        src={team.avatarURL}
        alt={team.name}
        style={{ width: size, height: size }}
        className="rounded-xl object-cover"
      />
    );
  }
  const initials = (team?.name || "T")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <div
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      className="flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent2/60 to-accent/60 font-display font-bold text-ink"
    >
      {initials}
    </div>
  );
}

// ── create modal ───────────────────────────────────────────────────────────────
function CreateModal({ onClose, onCreated }) {
  const { user, profile } = useAuth();
  const toast = useToast();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const nameRef = useRef(null);

  useEffect(() => { nameRef.current?.focus(); }, []);

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!name.trim()) return setError("Give your team a name.");
    if (name.trim().length < 3) return setError("Team name must be at least 3 characters.");
    setSaving(true);
    try {
      const teamId = await createTeam(user, profile, { name, description, isPublic });
      toast.success("Team created!");
      onCreated(teamId);
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="create-team-title">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-lg p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="create-team-title" className="font-display text-xl font-bold">Create a team</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-raised" aria-label="Close">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={submit} className="space-y-5">
          <div>
            <label className="label" htmlFor="team-name">Team name</label>
            <input
              ref={nameRef}
              id="team-name"
              className="input"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="e.g. Circuit Breakers"
            />
            <p className="hint">{name.trim().length}/60</p>
          </div>

          <div>
            <label className="label" htmlFor="team-desc">Description <span className="text-muted">(optional)</span></label>
            <textarea
              id="team-desc"
              className="input resize-none"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={280}
              placeholder="What is your team working on?"
            />
          </div>

          <fieldset>
            <legend className="label">Visibility</legend>
            {[
              ["private", Lock, "Private", "New members need your approval to join."],
              ["public", Globe, "Public", "Anyone with the link can join without approval."],
            ].map(([val, Icon, title, desc]) => (
              <label
                key={val}
                className={`mt-2 flex cursor-pointer gap-3 rounded-xl border p-3 ${(isPublic ? "public" : "private") === val ? "border-accent bg-accent/10" : "border-line"}`}
              >
                <input
                  type="radio"
                  name="vis"
                  className="mt-1 accent-[rgb(var(--accent))]"
                  checked={(isPublic ? "public" : "private") === val}
                  onChange={() => setIsPublic(val === "public")}
                />
                <span>
                  <span className="flex items-center gap-1.5 text-sm font-medium">
                    <Icon className="h-3.5 w-3.5" />{title}
                  </span>
                  <span className="text-xs text-muted">{desc}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}

          <div className="flex justify-end gap-3 pt-1">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn-primary" disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Creating…</> : "Create team"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function TeamsPage() {
  const { user, profile } = useAuth();
  const router = useRouter();
  const [teams, setTeams] = useState(null); // null = loading
  const [showCreate, setShowCreate] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!user) return;
    const unsub = subscribeMyTeams(user.uid, (list) => setTeams(list));
    return unsub;
  }, [user?.uid]);

  const handleCreated = useCallback((teamId) => {
    setShowCreate(false);
    if (router) router.push(`/teams/${teamId}`);
  }, [router]);

  const filtered = (teams || []).filter((t) =>
    !search || t.name.toLowerCase().includes(search.toLowerCase())
  );

  const unverified = user && !user.emailVerified && user.providerData?.some((p) => p.providerId === "password");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">My Teams</h1>
          <p className="mt-1 text-muted">Private workspaces where approved members collaborate.</p>
        </div>
        <button
          className="btn-primary"
          onClick={() => setShowCreate(true)}
          disabled={!!unverified}
          title={unverified ? "Verify your email first" : undefined}
        >
          <Plus className="h-4 w-4" />New team
        </button>
      </div>

      {unverified && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-300">
          Verify your email address before creating or joining teams.
        </div>
      )}

      {teams === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : teams.length === 0 ? (
        <div className="card flex flex-col items-center gap-4 p-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-raised">
            <Users className="h-8 w-8 text-muted" />
          </div>
          <div>
            <p className="font-display text-lg font-semibold">No teams yet</p>
            <p className="mt-1 text-sm text-muted">
              Create your first team, or ask a team owner to send you an invite link.
            </p>
          </div>
          {!unverified && (
            <button className="btn-primary" onClick={() => setShowCreate(true)}>
              <Plus className="h-4 w-4" />Create a team
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              className="input pl-9"
              placeholder="Search your teams…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="space-y-3">
            {filtered.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">No teams match "{search}".</p>
            ) : (
              filtered.map((t) => <TeamCard key={t.id} team={t} />)
            )}
          </div>
        </>
      )}

      {showCreate && (
        <CreateModal onClose={() => setShowCreate(false)} onCreated={handleCreated} />
      )}
    </div>
  );
}
