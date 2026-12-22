"use client";
import { useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Users, Settings, Lock, Globe, Shield, Crown,
  UserMinus, UserCheck, UserX, Loader2, Copy, Check,
  LogOut, AlertTriangle,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  subscribeTeam, subscribeMembers, subscribePendingRequests,
  approveRequest, rejectRequest, changeRole, removeMember, leaveTeam,
  requestToJoin, hasPendingRequest,
} from "@/lib/team";
import TeamAvatar from "@/components/TeamAvatar";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";

// ── role badge ─────────────────────────────────────────────────────────────────
function RoleBadge({ role }) {
  const styles = {
    owner: "bg-amber-500/15 text-amber-400",
    admin: "bg-accent2/15 text-accent2",
    member: "bg-raised text-muted",
  };
  const icons = { owner: Crown, admin: Shield, member: null };
  const Icon = icons[role];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium capitalize ${styles[role] || styles.member}`}>
      {Icon && <Icon className="h-3 w-3" />}{role}
    </span>
  );
}

// ── copy-to-clipboard button ───────────────────────────────────────────────────
function CopyButton({ text, label }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <button onClick={copy} className="btn-ghost gap-1.5 py-1.5 text-xs" aria-label={`Copy ${label}`}>
      {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? "Copied!" : "Copy"}
    </button>
  );
}

// ── request card ──────────────────────────────────────────────────────────────
function RequestCard({ req, teamId, reviewerUid, onDone }) {
  const toast = useToast();
  const [busy, setBusy] = useState("");
  async function decide(action) {
    setBusy(action);
    try {
      if (action === "approve") await approveRequest(teamId, req.uid, reviewerUid);
      else await rejectRequest(teamId, req.uid, reviewerUid);
      toast.success(action === "approve" ? "Request approved." : "Request declined.");
      onDone();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy("");
    }
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
      <Avatar profile={req} size={40} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{req.displayName}</p>
        <p className="text-xs text-muted">@{req.username}</p>
        {req.message && <p className="mt-1 text-xs text-muted italic">"{req.message}"</p>}
      </div>
      <div className="flex gap-2">
        <button
          className="btn-ghost gap-1 py-1.5 text-xs"
          onClick={() => decide("reject")}
          disabled={!!busy}
        >
          {busy === "reject" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserX className="h-3.5 w-3.5" />}
          Decline
        </button>
        <button
          className="btn-primary gap-1 py-1.5 text-xs"
          onClick={() => decide("approve")}
          disabled={!!busy}
        >
          {busy === "approve" ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserCheck className="h-3.5 w-3.5" />}
          Approve
        </button>
      </div>
    </div>
  );
}

// ── member row ─────────────────────────────────────────────────────────────────
function MemberRow({ member, teamId, myRole, myUid, ownerId, onDone }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const canManage = myRole === "owner" || myRole === "admin";
  const isSelf = member.uid === myUid;
  const isOwner = member.uid === ownerId;

  async function kick() {
    if (!confirm(`Remove ${member.displayName} from the team?`)) return;
    setBusy(true);
    try {
      await removeMember(teamId, member.uid, myUid);
      toast.success("Member removed.");
      onDone();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  async function promote() {
    setBusy(true);
    try {
      await changeRole(teamId, member.uid, member.role === "admin" ? "member" : "admin", myUid);
      toast.success("Role updated.");
      onDone();
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3">
      <Avatar profile={member} size={40} />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{member.displayName} {isSelf && <span className="text-muted">(you)</span>}</p>
        <p className="text-xs text-muted">@{member.username}</p>
      </div>
      <RoleBadge role={member.role} />
      {canManage && !isSelf && !isOwner && (
        <div className="flex gap-2">
          {myRole === "owner" && (
            <button className="btn-ghost py-1 text-xs" onClick={promote} disabled={busy} title={member.role === "admin" ? "Demote to member" : "Promote to admin"}>
              <Shield className="h-3.5 w-3.5" />
              {member.role === "admin" ? "Demote" : "Promote"}
            </button>
          )}
          <button className="btn-ghost py-1 text-xs text-red-400 hover:border-red-400/40" onClick={kick} disabled={busy}>
            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserMinus className="h-3.5 w-3.5" />}
            Remove
          </button>
        </div>
      )}
    </div>
  );
}

// ── join request form (non-members) ───────────────────────────────────────────
function JoinRequestForm({ teamId, user, profile, onSent }) {
  const toast = useToast();
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSending(true);
    try {
      await requestToJoin(teamId, user, profile, message);
      toast.success("Join request sent. The team owner will review it.");
      onSent();
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit} className="card space-y-4 p-5">
      <h2 className="font-display text-base font-semibold">Request to join</h2>
      <p className="text-sm text-muted">
        This is a private team. Send a request and the owner will approve or decline it.
      </p>
      <div>
        <label className="label" htmlFor="req-msg">Message <span className="text-muted">(optional)</span></label>
        <textarea
          id="req-msg"
          className="input resize-none"
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          maxLength={300}
          placeholder="Tell the owner a bit about yourself…"
        />
        <p className="hint text-right">{message.length}/300</p>
      </div>
      {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
      <button className="btn-primary" disabled={sending}>
        {sending ? <><Loader2 className="h-4 w-4 animate-spin" />Sending…</> : "Send request"}
      </button>
    </form>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
const TABS = ["Overview", "Members", "Requests"];

export default function TeamWorkspacePage() {
  const { teamId } = useParams();
  const router = useRouter();
  const { user, profile } = useAuth();
  const toast = useToast();

  const [team, setTeam] = useState(null);
  const [members, setMembers] = useState(null);
  const [requests, setRequests] = useState(null);
  const [myRole, setMyRole] = useState(null);
  const [memberLoaded, setMemberLoaded] = useState(false);
  const [pendingSent, setPendingSent] = useState(false);
  const [tab, setTab] = useState("Overview");
  const [leaving, setLeaving] = useState(false);

  // load team doc
  useEffect(() => {
    if (!teamId) return;
    return subscribeTeam(teamId, (t) => {
      if (!t) { router.replace("/teams"); return; }
      setTeam(t);
    });
  }, [teamId, router]);

  // load members
  useEffect(() => {
    if (!teamId) return;
    return subscribeMembers(teamId, (list) => {
      setMembers(list);
      const mine = list.find((m) => m.uid === user?.uid);
      setMyRole(mine?.role ?? null);
      setMemberLoaded(true);
    });
  }, [teamId, user?.uid]);

  // check if user has a pending request
  useEffect(() => {
    if (!teamId || !user || !memberLoaded) return;
    if (myRole) return; // already a member
    hasPendingRequest(teamId, user.uid).then(setPendingSent);
  }, [teamId, user?.uid, memberLoaded, myRole]);

  // load requests (owner/admin only — Firestore rules will block non-admins anyway)
  useEffect(() => {
    if (!teamId || !myRole) return;
    if (myRole !== "owner" && myRole !== "admin") { setRequests([]); return; }
    return subscribePendingRequests(teamId, setRequests);
  }, [teamId, myRole]);

  const refresh = useCallback(() => {}, []); // subscriptions auto-refresh

  async function handleLeave() {
    if (!confirm("Leave this team? You won't be able to rejoin without an invite or approval.")) return;
    setLeaving(true);
    try {
      await leaveTeam(teamId, user.uid);
      toast.success("You've left the team.");
      router.push("/teams");
    } catch (e) {
      toast.error(friendlyError(e));
      setLeaving(false);
    }
  }

  if (!team || members === null) return <Spinner full label="Loading team…" />;

  // non-member view
  if (memberLoaded && !myRole) {
    return (
      <div className="mx-auto max-w-md space-y-6">
        <Link href="/teams" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" />Back to teams
        </Link>
        <div className="card overflow-hidden">
          <div className="h-20 bg-gradient-to-r from-accent2/40 to-accent/40"
            style={team.bannerURL ? { backgroundImage: `url(${team.bannerURL})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined} />
          <div className="-mt-6 flex items-end gap-3 px-5 pb-5">
            <TeamAvatar team={team} size={56} />
          </div>
          <div className="px-5 pb-5">
            <h1 className="font-display text-xl font-bold">{team.name}</h1>
            {team.description && <p className="mt-1 text-sm text-muted">{team.description}</p>}
            <p className="mt-1 text-xs text-muted">{team.memberCount ?? "?"} members</p>
          </div>
        </div>

        {pendingSent ? (
          <div className="card flex items-center gap-3 p-5">
            <UserCheck className="h-5 w-5 shrink-0 text-accent" />
            <div>
              <p className="text-sm font-semibold">Request pending</p>
              <p className="text-xs text-muted">The team owner will approve or decline your request.</p>
            </div>
          </div>
        ) : (
          <JoinRequestForm
            teamId={teamId}
            user={user}
            profile={profile}
            onSent={() => setPendingSent(true)}
          />
        )}
      </div>
    );
  }

  const isAdminOrOwner = myRole === "owner" || myRole === "admin";
  const inviteURL = typeof window !== "undefined"
    ? `${window.location.origin}/invite/${team.inviteCode}`
    : "";

  const visibleTabs = isAdminOrOwner
    ? TABS
    : TABS.filter((t) => t !== "Requests");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      {/* header */}
      <div>
        <Link href="/teams" className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" />Back to teams
        </Link>
        <div className="card overflow-hidden">
          {/* banner */}
          <div
            className="h-28 bg-gradient-to-r from-accent2/40 to-accent/40"
            style={team.bannerURL ? { backgroundImage: `url(${team.bannerURL})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
          />
          <div className="-mt-8 flex items-end justify-between gap-4 px-5 pb-5">
            <TeamAvatar team={team} size={64} />
            <div className="flex gap-2 pb-1">
              {myRole === "owner" && (
                <Link href={`/teams/${teamId}/settings`} className="btn-ghost gap-1.5 py-2 text-xs">
                  <Settings className="h-3.5 w-3.5" />Settings
                </Link>
              )}
              {myRole !== "owner" && myRole !== null && (
                <button className="btn-ghost gap-1.5 py-2 text-xs text-red-400" onClick={handleLeave} disabled={leaving}>
                  {leaving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
                  Leave
                </button>
              )}
            </div>
          </div>
          <div className="px-5 pb-5">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-bold">{team.name}</h1>
              {team.visibility === "private" ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs text-muted">
                  <Lock className="h-3 w-3" />Private
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full border border-line px-2 py-0.5 text-xs text-muted">
                  <Globe className="h-3 w-3" />Public
                </span>
              )}
              {myRole && <RoleBadge role={myRole} />}
            </div>
            {team.description && <p className="mt-1 text-sm text-muted">{team.description}</p>}
            <p className="mt-1 text-xs text-muted">{team.memberCount ?? members.length} member{team.memberCount !== 1 ? "s" : ""}</p>
          </div>
        </div>
      </div>

      {/* tab bar */}
      <div className="flex gap-1 rounded-xl border border-line bg-surface p-1" role="tablist">
        {visibleTabs.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`relative flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${tab === t ? "bg-accent/15 text-accent" : "text-muted hover:text-ink"}`}
          >
            {t}
            {t === "Requests" && requests?.length > 0 && (
              <span className="ml-1 inline-flex h-4 w-4 items-center justify-center rounded-full bg-accent text-[10px] font-bold text-[rgb(5_9_20)]">
                {requests.length}
              </span>
            )}
          </button>
        ))}
      </div>

      {/* overview tab */}
      {tab === "Overview" && (
        <div className="space-y-5">
          {/* invite link */}
          {team.inviteCodeEnabled && (
            <div className="card p-5">
              <h2 className="mb-1 font-display text-base font-semibold">Invite link</h2>
              <p className="mb-3 text-sm text-muted">
                Anyone with this link can join the team directly
                {team.visibility === "private" ? " (bypasses the approval queue)" : ""}.
              </p>
              <div className="flex items-center gap-2 rounded-xl border border-line bg-raised px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 truncate font-mono text-xs">{inviteURL}</span>
                <CopyButton text={inviteURL} label="invite link" />
              </div>
            </div>
          )}

          {/* recent members preview */}
          <div className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base font-semibold">Members</h2>
              <button className="text-xs text-muted hover:text-accent" onClick={() => setTab("Members")}>
                View all
              </button>
            </div>
            <div className="flex flex-wrap gap-3">
              {members.slice(0, 8).map((m) => (
                <div key={m.uid} className="flex flex-col items-center gap-1" title={`${m.displayName} (${m.role})`}>
                  <Avatar profile={m} size={40} />
                  <span className="max-w-[64px] truncate text-center text-xs text-muted">@{m.username}</span>
                </div>
              ))}
              {members.length > 8 && (
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-raised text-xs text-muted">
                  +{members.length - 8}
                </div>
              )}
            </div>
          </div>

          {/* pending requests callout (admin/owner shortcut) */}
          {isAdminOrOwner && requests !== null && requests.length > 0 && (
            <button
              className="card flex w-full items-center gap-3 p-4 text-left transition hover:border-accent"
              onClick={() => setTab("Requests")}
            >
              <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />
              <div>
                <p className="text-sm font-semibold">{requests.length} pending join request{requests.length !== 1 ? "s" : ""}</p>
                <p className="text-xs text-muted">Review and approve or decline.</p>
              </div>
            </button>
          )}
        </div>
      )}

      {/* members tab */}
      {tab === "Members" && (
        <div className="space-y-3">
          {members.map((m) => (
            <MemberRow
              key={m.uid}
              member={m}
              teamId={teamId}
              myRole={myRole}
              myUid={user.uid}
              ownerId={team.ownerId}
              onDone={refresh}
            />
          ))}
        </div>
      )}

      {/* requests tab (owner/admin only) */}
      {tab === "Requests" && isAdminOrOwner && (
        <div className="space-y-4">
          {requests === null ? (
            <div className="flex justify-center py-10"><Spinner /></div>
          ) : requests.length === 0 ? (
            <div className="card flex flex-col items-center gap-3 p-10 text-center">
              <Users className="h-8 w-8 text-muted" />
              <p className="text-sm text-muted">No pending join requests.</p>
            </div>
          ) : (
            requests.map((r) => (
              <RequestCard
                key={r.uid}
                req={r}
                teamId={teamId}
                reviewerUid={user.uid}
                onDone={refresh}
              />
            ))
          )}
        </div>
      )}
    </div>
  );
}
