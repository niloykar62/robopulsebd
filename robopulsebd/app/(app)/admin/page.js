"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Shield, Users, Hash, Rocket, BookOpen, Trophy, CalendarDays,
  Trash2, Ban, UserCheck, Loader2, ChevronDown, ChevronUp,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  isAdmin, getAdminStats, getRecentMembers, getRecentShowcase,
  getAllChannels, setUserRole, banUser, unbanUser,
  adminDeleteShowcasePost, adminDeleteChannel,
} from "@/lib/admin";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";
import { relativeTime } from "@/components/ChatMessage";

// ── stat card ──────────────────────────────────────────────────────────────────
function StatCard({ icon: Icon, label, value, href }) {
  const inner = (
    <div className="card flex items-center gap-4 p-4 transition hover:border-accent">
      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/10">
        <Icon className="h-5 w-5 text-accent" />
      </div>
      <div>
        <p className="font-display text-2xl font-bold">{value ?? "—"}</p>
        <p className="text-xs text-muted">{label}</p>
      </div>
    </div>
  );
  return href ? <Link href={href}>{inner}</Link> : inner;
}

// ── collapsible section ────────────────────────────────────────────────────────
function Section({ title, children }) {
  const [open, setOpen] = useState(true);
  return (
    <div className="card overflow-hidden">
      <button
        className="flex w-full items-center justify-between px-5 py-4 font-display font-semibold hover:bg-raised"
        onClick={() => setOpen((v) => !v)}
      >
        {title}
        {open ? <ChevronUp className="h-4 w-4 text-muted" /> : <ChevronDown className="h-4 w-4 text-muted" />}
      </button>
      {open && <div className="border-t border-line">{children}</div>}
    </div>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function AdminPage() {
  const { user } = useAuth();
  const router = useRouter();
  const toast = useToast();

  const [authorized, setAuthorized] = useState(null); // null=checking
  const [stats, setStats] = useState(null);
  const [members, setMembers] = useState(null);
  const [showcase, setShowcase] = useState(null);
  const [channels, setChannels] = useState(null);
  const [busy, setBusy] = useState("");

  useEffect(() => {
    if (!user) return;
    isAdmin(user.uid).then((ok) => {
      setAuthorized(ok);
      if (!ok) return;
      getAdminStats().then(setStats);
      getRecentMembers(50).then(setMembers);
      getRecentShowcase(20).then(setShowcase);
      getAllChannels(50).then(setChannels);
    });
  }, [user?.uid]);

  if (authorized === null) return <Spinner full label="Checking access…" />;
  if (!authorized) {
    return (
      <div className="card mx-auto max-w-md p-10 text-center">
        <Shield className="mx-auto mb-3 h-10 w-10 text-muted" />
        <p className="font-display text-xl font-bold">Admin access required</p>
        <p className="mt-2 text-sm text-muted">
          Set <code className="rounded bg-raised px-1">role: "admin"</code> on your profile document in the Firebase console.
        </p>
        <Link href="/dashboard" className="btn-ghost mt-6 inline-flex">Back to dashboard</Link>
      </div>
    );
  }

  async function handleBan(member) {
    const reason = prompt(`Ban reason for ${member.fullName}:`);
    if (reason === null) return;
    setBusy("ban-" + member.uid);
    try { await banUser(member.uid, reason); toast.success("User banned."); getRecentMembers(50).then(setMembers); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setBusy(""); }
  }

  async function handleUnban(member) {
    setBusy("unban-" + member.uid);
    try { await unbanUser(member.uid); toast.success("Ban lifted."); getRecentMembers(50).then(setMembers); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setBusy(""); }
  }

  async function handlePromote(member) {
    const newRole = member.role === "admin" ? null : "admin";
    if (!confirm(`${newRole === "admin" ? "Promote" : "Demote"} ${member.fullName}?`)) return;
    setBusy("role-" + member.uid);
    try { await setUserRole(member.uid, newRole); toast.success("Role updated."); getRecentMembers(50).then(setMembers); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setBusy(""); }
  }

  async function handleDeletePost(post) {
    if (!confirm(`Delete "${post.title}"?`)) return;
    setBusy("del-post-" + post.id);
    try { await adminDeleteShowcasePost(post.id); toast.success("Post deleted."); getRecentShowcase(20).then(setShowcase); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setBusy(""); }
  }

  async function handleDeleteChannel(channel) {
    if (!confirm(`Delete #${channel.name}? All posts inside will be lost.`)) return;
    setBusy("del-ch-" + channel.id);
    try { await adminDeleteChannel(channel.id); toast.success("Channel deleted."); getAllChannels(50).then(setChannels); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setBusy(""); }
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="h-7 w-7 text-accent" />
        <h1 className="font-display text-3xl font-bold">Admin Panel</h1>
      </div>

      {/* stats */}
      {stats && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard icon={Users}      label="Members"      value={stats.memberCount}   href="/members" />
          <StatCard icon={Users}      label="Teams"        value={stats.teamCount}      href="/teams" />
          <StatCard icon={Hash}       label="Channels"     value={stats.channelCount}   href="/community" />
          <StatCard icon={Rocket}     label="Projects"     value={stats.showcaseCount}  href="/showcase" />
          <StatCard icon={BookOpen}   label="Resources"    value={stats.resourceCount}  href="/learn" />
          <StatCard icon={Trophy}     label="Competitions" value={stats.compCount}       href="/competitions" />
          <StatCard icon={CalendarDays} label="Events"     value={stats.eventCount}     href="/events" />
        </div>
      )}

      {/* members */}
      <Section title={`Members (${members?.length ?? "…"})`}>
        {members === null ? (
          <div className="flex justify-center p-6"><Spinner /></div>
        ) : (
          <div className="divide-y divide-line">
            {members.map((m) => (
              <div key={m.uid} className="flex items-center gap-3 px-5 py-3">
                <Avatar profile={m} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{m.fullName}
                    {m.role === "admin" && <span className="ml-2 rounded-full bg-accent/15 px-2 py-0.5 text-[10px] text-accent">admin</span>}
                    {m.banned && <span className="ml-2 rounded-full bg-red-500/15 px-2 py-0.5 text-[10px] text-red-400">banned</span>}
                  </p>
                  <p className="text-xs text-muted">@{m.username} · joined {relativeTime(m.createdAt)}</p>
                </div>
                <div className="flex shrink-0 gap-1.5">
                  <button
                    className="btn-ghost py-1 text-xs"
                    onClick={() => handlePromote(m)}
                    disabled={busy === "role-" + m.uid || m.uid === user.uid}
                    title={m.role === "admin" ? "Remove admin" : "Make admin"}
                  >
                    {busy === "role-" + m.uid ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Shield className="h-3.5 w-3.5" />}
                    {m.role === "admin" ? "Demote" : "Admin"}
                  </button>
                  {m.banned ? (
                    <button className="btn-ghost py-1 text-xs text-emerald-400"
                      onClick={() => handleUnban(m)} disabled={busy === "unban-" + m.uid}>
                      {busy === "unban-" + m.uid ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <UserCheck className="h-3.5 w-3.5" />}
                      Unban
                    </button>
                  ) : (
                    <button className="btn-ghost py-1 text-xs text-red-400"
                      onClick={() => handleBan(m)} disabled={busy === "ban-" + m.uid || m.uid === user.uid}>
                      {busy === "ban-" + m.uid ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Ban className="h-3.5 w-3.5" />}
                      Ban
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* channels */}
      <Section title={`Channels (${channels?.length ?? "…"})`}>
        {channels === null ? (
          <div className="flex justify-center p-6"><Spinner /></div>
        ) : (
          <div className="divide-y divide-line">
            {channels.map((ch) => (
              <div key={ch.id} className="flex items-center gap-3 px-5 py-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-raised">
                  <Hash className="h-4 w-4 text-accent" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">#{ch.name}</p>
                  <p className="text-xs text-muted">{ch.postCount ?? 0} posts · created by {ch.createdByName}</p>
                </div>
                <button
                  className="btn-ghost py-1 text-xs text-red-400"
                  onClick={() => handleDeleteChannel(ch)}
                  disabled={busy === "del-ch-" + ch.id}
                >
                  {busy === "del-ch-" + ch.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </Section>

      {/* showcase moderation */}
      <Section title={`Showcase posts (${showcase?.length ?? "…"})`}>
        {showcase === null ? (
          <div className="flex justify-center p-6"><Spinner /></div>
        ) : (
          <div className="divide-y divide-line">
            {showcase.map((post) => (
              <div key={post.id} className="flex items-center gap-3 px-5 py-3">
                {post.imageURLs?.[0] ? (
                  <img src={post.imageURLs[0]} alt={post.title} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                ) : (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-raised">
                    <Rocket className="h-5 w-5 text-muted" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <Link href={`/showcase/${post.id}`} className="text-sm font-medium hover:text-accent">{post.title}</Link>
                  <p className="text-xs text-muted">by @{post.authorUsername} · {relativeTime(post.createdAt)}</p>
                </div>
                <button
                  className="btn-ghost py-1 text-xs text-red-400 shrink-0"
                  onClick={() => handleDeletePost(post)}
                  disabled={busy === "del-post-" + post.id}
                >
                  {busy === "del-post-" + post.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                  Delete
                </button>
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}
