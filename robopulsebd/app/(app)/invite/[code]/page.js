"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import { Loader2, Users, Lock, Globe, CheckCircle2, AlertCircle } from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import { getTeamByInviteCode, isMember, joinViaInvite } from "@/lib/team";
import TeamAvatar from "@/components/TeamAvatar";
import Spinner from "@/components/Spinner";

export default function InvitePage() {
  const { code } = useParams();
  const router = useRouter();
  const { user, profile, loading: authLoading } = useAuth();
  const toast = useToast();

  const [team, setTeam] = useState(undefined); // undefined = loading, null = not found
  const [alreadyMember, setAlreadyMember] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joined, setJoined] = useState(false);

  // load team by invite code
  useEffect(() => {
    if (!code) return;
    getTeamByInviteCode(code).then((t) => setTeam(t ?? null));
  }, [code]);

  // check membership once we have both team and user
  useEffect(() => {
    if (!team || !user) return;
    isMember(team.id, user.uid).then(setAlreadyMember);
  }, [team, user]);

  // still resolving auth
  if (authLoading || team === undefined) return <Spinner full label="Loading invite…" />;

  // invalid / disabled code
  if (team === null) {
    return (
      <div className="card mx-auto max-w-md p-8 text-center">
        <AlertCircle className="mx-auto mb-3 h-10 w-10 text-red-400" />
        <h1 className="font-display text-xl font-bold">Invite not found</h1>
        <p className="mt-2 text-sm text-muted">
          This invite link is invalid or has been disabled by the team owner.
        </p>
        <Link href="/teams" className="btn-ghost mt-6 inline-flex">Browse your teams</Link>
      </div>
    );
  }

  // success state
  if (joined) {
    return (
      <div className="card mx-auto max-w-md p-8 text-center">
        <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-emerald-400" />
        <h1 className="font-display text-xl font-bold">You're in!</h1>
        <p className="mt-2 text-sm text-muted">You've joined <strong>{team.name}</strong>.</p>
        <Link href={`/teams/${team.id}`} className="btn-primary mt-6 inline-flex">Go to team workspace</Link>
      </div>
    );
  }

  async function handleJoin() {
    if (!user || !profile) {
      router.push(`/login?next=/invite/${code}`);
      return;
    }
    setJoining(true);
    try {
      await joinViaInvite(team.id, user, profile);
      setJoined(true);
    } catch (e) {
      toast.error(friendlyError(e));
      if (e.message?.includes("already a member")) {
        setAlreadyMember(true);
      }
    } finally {
      setJoining(false);
    }
  }

  return (
    <div className="card mx-auto max-w-md p-8">
      {/* team preview */}
      <div className="mb-6 flex items-center gap-4">
        <TeamAvatar team={team} size={56} />
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate font-display text-xl font-bold">{team.name}</h1>
            {team.visibility === "private" ? (
              <Lock className="h-4 w-4 shrink-0 text-muted" />
            ) : (
              <Globe className="h-4 w-4 shrink-0 text-muted" />
            )}
          </div>
          {team.description && (
            <p className="mt-0.5 text-sm text-muted line-clamp-2">{team.description}</p>
          )}
          <p className="mt-1 flex items-center gap-1 text-xs text-muted">
            <Users className="h-3.5 w-3.5" />
            {team.memberCount ?? "?"} member{team.memberCount !== 1 ? "s" : ""}
          </p>
        </div>
      </div>

      {alreadyMember ? (
        <>
          <p className="mb-4 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-400">
            You're already a member of this team.
          </p>
          <Link href={`/teams/${team.id}`} className="btn-primary w-full">Go to team workspace</Link>
        </>
      ) : !user ? (
        <>
          <p className="mb-4 text-sm text-muted">
            You've been invited to join <strong>{team.name}</strong>. Sign in or create a free account to accept.
          </p>
          <div className="flex flex-col gap-3">
            <Link href={`/login?next=/invite/${code}`} className="btn-primary w-full text-center">Log in to join</Link>
            <Link href={`/signup?next=/invite/${code}`} className="btn-ghost w-full text-center">Create account</Link>
          </div>
        </>
      ) : (
        <>
          <p className="mb-4 text-sm text-muted">
            You've been invited to join <strong>{team.name}</strong> as a member.
            Click below to accept and go straight to the workspace.
          </p>
          <button
            className="btn-primary w-full"
            onClick={handleJoin}
            disabled={joining}
          >
            {joining ? (
              <><Loader2 className="h-4 w-4 animate-spin" />Joining…</>
            ) : (
              "Accept invite & join team"
            )}
          </button>
        </>
      )}
    </div>
  );
}
