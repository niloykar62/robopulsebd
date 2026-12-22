"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users, Globe2, CalendarPlus, ListPlus, Rocket, MessageSquarePlus,
  ArrowRight, CalendarDays, KanbanSquare, Bell, Megaphone,
  Lock, Globe, Plus, Hash, MessageSquare, Clock, MapPin,
  CheckCircle2, XCircle, HelpCircle,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { profileCompleteness } from "@/lib/profile";
import { subscribeMyTeams } from "@/lib/team";
import { subscribeChannels } from "@/lib/community";
import { subscribeConversations } from "@/lib/messages";
import { subscribeUpcomingEvents } from "@/lib/events";
import { subscribeNotifications } from "@/lib/notifications";
import { subscribeMyTasks } from "@/lib/tasks";
import { subscribeShowcaseFeed } from "@/lib/showcase";
import Avatar from "@/components/Avatar";
import { relativeTime } from "@/components/ChatMessage";

// Small team logo / initial badge (defined here so this page doesn't import another page).
function TeamAvatar({ team, size = 36 }) {
  const logo = team?.logoURL || team?.logo || team?.photoURL;
  const initial = (team?.name || "?").trim().charAt(0).toUpperCase();
  const style = { width: size, height: size };
  return logo ? (
    <img src={logo} alt={team?.name || "Team"} style={style} className="shrink-0 rounded-xl object-cover" />
  ) : (
    <span style={{ ...style, fontSize: size * 0.4 }}
      className="flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent2 to-accent font-display font-bold text-[rgb(5_9_20)]">
      {initial}
    </span>
  );
}

const ACTIONS = [
  { href: "/teams",      label: "Create team",      icon: Users },
  { href: "/community",  label: "Explore community", icon: Globe2 },
  { href: "/events",     label: "Create event",      icon: CalendarPlus },
  { href: "/tasks",      label: "Create task",       icon: ListPlus },
  { href: "/showcase",   label: "Share project",     icon: Rocket },
  { href: "/members",    label: "Find members",      icon: MessageSquarePlus },
];

function Panel({ icon: Icon, title, href, children }) {
  return (
    <section className="card flex flex-col p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><Icon className="h-[18px] w-[18px] text-accent" />{title}</h2>
        {href && <Link href={href} className="text-xs text-muted hover:text-accent">View all</Link>}
      </div>
      {children}
    </section>
  );
}
const Empty = ({ text, cta, href }) => (
  <div className="flex flex-1 flex-col items-start justify-center gap-3 rounded-xl border border-dashed border-line p-4 text-sm text-muted">
    <p>{text}</p>{cta && <Link href={href} className="inline-flex items-center gap-1 font-semibold text-accent hover:underline">{cta}<ArrowRight className="h-3.5 w-3.5" /></Link>}
  </div>
);

export default function Dashboard() {
  const { user, profile } = useAuth();
  const [myTeams, setMyTeams] = useState(null);
  const [channels, setChannels] = useState(null);
  const [convs, setConvs] = useState(null);
  const [upcomingEvents, setUpcomingEvents] = useState(null);
  const [notifs, setNotifs] = useState(null);
  const [myTasks, setMyTasks] = useState(null);
  const [recentShowcase, setRecentShowcase] = useState(null);
  const hour = new Date().getHours();
  const greet = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  const { pct, missing } = profileCompleteness(profile);
  const first = profile.fullName.split(" ")[0];

  useEffect(() => {
    if (!user) return;
    const u1 = subscribeMyTeams(user.uid, setMyTeams);
    const u2 = subscribeChannels((list) => setChannels(list.slice(0, 4)));
    const u3 = subscribeConversations(user.uid, (list) => setConvs(list.slice(0, 4)));
    const u4 = subscribeUpcomingEvents((list) => setUpcomingEvents(list.slice(0, 3)));
    const u5 = subscribeNotifications(user.uid, (list) => setNotifs(list.slice(0, 5)));
    const u6 = subscribeMyTasks(user.uid, (list) => setMyTasks(list.slice(0, 5)));
    const u7 = subscribeShowcaseFeed((list) => setRecentShowcase(list.slice(0, 3)));
    return () => { u1(); u2(); u3(); u4(); u5(); u6(); u7(); };
  }, [user?.uid]);

  return (
    <div className="space-y-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold md:text-4xl">{greet}, {first}</h1>
          <p className="mt-1 text-muted">Here is what's happening across your robotics workspace.</p>
        </div>
      </header>

      <section aria-label="Quick actions" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {ACTIONS.map(({ href, label, icon: Icon }) => (
          <Link key={label} href={href} className="card flex flex-col gap-3 p-4 text-sm font-medium transition hover:border-accent">
            <Icon className="h-5 w-5 text-accent" />{label}
          </Link>
        ))}
      </section>

      <div className="grid gap-5 lg:grid-cols-3">
        <section className="card overflow-hidden lg:row-span-2">
          <div className="h-24 bg-gradient-to-r from-accent2/40 to-accent/40" style={profile.coverURL ? { backgroundImage: `url(${profile.coverURL})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined} />
          <div className="-mt-9 px-5 pb-5">
            <div className="rounded-full ring-4 ring-surface w-fit"><Avatar profile={profile} size={72} showStatus /></div>
            <h2 className="mt-3 font-display text-xl font-semibold">{profile.fullName}</h2>
            <p className="text-sm text-muted">@{profile.username}{profile.institution ? ` · ${profile.institution}` : ""}</p>
            {profile.bio && <p className="mt-3 text-sm">{profile.bio}</p>}
            <div className="mt-3 flex flex-wrap gap-1.5">
              <span className="rounded-full bg-accent/15 px-2.5 py-1 text-xs text-accent">{profile.experience}</span>
              {[...(profile.interests || []), ...(profile.skills || [])].slice(0, 5).map((t) => <span key={t} className="rounded-full bg-raised px-2.5 py-1 text-xs">{t}</span>)}
            </div>
            <div className="mt-5">
              <div className="mb-1.5 flex justify-between text-xs text-muted"><span>Profile complete</span><span>{pct}%</span></div>
              <div className="h-2 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-gradient-to-r from-accent to-accent2" style={{ width: `${pct}%` }} /></div>
              {missing.length > 0 && <p className="hint">Still to add: {missing.slice(0, 3).join(", ")}{missing.length > 3 ? "…" : ""}</p>}
            </div>
            <Link href="/settings" className="btn-ghost mt-5 w-full">Edit profile</Link>
          </div>
        </section>

        <Panel icon={Users} title="My teams" href="/teams">
          {myTeams === null ? (
            <div className="flex flex-1 items-center justify-center py-4 text-sm text-muted">Loading…</div>
          ) : myTeams.length === 0 ? (
            <Empty text="You haven't joined a team yet. Teams are private, and every new member is approved by the team owner." cta="Find or create a team" href="/teams" />
          ) : (
            <div className="space-y-2">
              {myTeams.slice(0, 3).map((t) => (
                <Link key={t.id} href={`/teams/${t.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-raised">
                  <TeamAvatar team={t} size={36} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold">{t.name}</p>
                    <p className="flex items-center gap-1 text-xs text-muted">
                      {t.visibility === "private" ? <Lock className="h-3 w-3" /> : <Globe className="h-3 w-3" />}
                      {t.memberCount ?? 1} member{t.memberCount !== 1 ? "s" : ""}
                    </p>
                  </div>
                </Link>
              ))}
              {myTeams.length === 0 ? null : (
                <Link href="/teams" className="mt-1 flex items-center gap-1 text-xs text-muted hover:text-accent">
                  <Plus className="h-3.5 w-3.5" />New team
                </Link>
              )}
            </div>
          )}
        </Panel>
        <Panel icon={KanbanSquare} title="My tasks" href="/tasks">
          {myTasks === null ? (
            <div className="flex flex-1 items-center justify-center py-4 text-sm text-muted">Loading…</div>
          ) : myTasks.length === 0 ? (
            <Empty text="No open tasks assigned to you." cta="Create a task" href="/tasks" />
          ) : (
            <div className="space-y-2">
              {myTasks.map((t) => {
                const due = t.dueAt ? (t.dueAt.toDate ? t.dueAt.toDate() : new Date(t.dueAt)) : null;
                const overdue = due && due < new Date() && t.status !== "done";
                return (
                  <Link key={t.id} href={`/tasks/${t.id}`} className="flex items-center gap-2 rounded-xl p-2 hover:bg-raised">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{t.title}</p>
                      {due && (
                        <p className={`text-xs ${overdue ? "text-red-400" : "text-muted"}`}>
                          Due {due.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                          {overdue && " · Overdue"}
                        </p>
                      )}
                    </div>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                      t.status === "in_progress" ? "bg-accent2/15 text-accent2" :
                      t.status === "review" ? "bg-amber-500/15 text-amber-400" :
                      "bg-raised text-muted"
                    }`}>
                      {t.status === "in_progress" ? "In Progress" : t.status === "review" ? "Review" : "To Do"}
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </Panel>
        <Panel icon={CalendarDays} title="Upcoming events" href="/events">
          {upcomingEvents === null ? (
            <div className="flex flex-1 items-center justify-center py-4 text-sm text-muted">Loading…</div>
          ) : upcomingEvents.length === 0 ? (
            <Empty text="No upcoming events." cta="Create an event" href="/events" />
          ) : (
            <div className="space-y-3">
              {upcomingEvents.map((ev) => {
                const start = ev.startAt?.toDate ? ev.startAt.toDate() : new Date(ev.startAt);
                return (
                  <Link key={ev.id} href={`/events/${ev.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-raised">
                    <div className="flex w-10 shrink-0 flex-col items-center rounded-lg bg-accent/10 py-1 text-center">
                      <span className="text-[9px] font-bold uppercase text-accent">{start.toLocaleString("default", { month: "short" })}</span>
                      <span className="font-display text-lg font-bold leading-none">{start.getDate()}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{ev.title}</p>
                      <p className="flex items-center gap-1 text-xs text-muted">
                        <Clock className="h-3 w-3" />
                        {start.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}
                        {ev.location && <><MapPin className="h-3 w-3 ml-1" />{ev.location}</>}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Panel>

        <Panel icon={Bell} title="Notifications" href="/notifications">
          {notifs === null ? (
            <div className="flex flex-1 items-center justify-center py-4 text-sm text-muted">Loading…</div>
          ) : notifs.length === 0 ? (
            <Empty text="You're all caught up." />
          ) : (
            <div className="space-y-2">
              {notifs.map((n) => (
                <Link
                  key={n.id}
                  href={n.link || "/notifications"}
                  className={`flex items-start gap-2 rounded-xl p-2 hover:bg-raised ${!n.read ? "font-semibold" : ""}`}
                >
                  {!n.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">{n.title}</p>
                    <p className="text-xs text-muted">{relativeTime(n.createdAt)}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Panel>
        <Panel icon={Megaphone} title="Community announcements">
          {channels === null ? (
            <div className="flex flex-1 items-center justify-center py-4 text-sm text-muted">Loading…</div>
          ) : channels.length === 0 ? (
            <Empty text="No channels yet." cta="Create a channel" href="/community" />
          ) : (
            <div className="space-y-2">
              {channels.map((ch) => (
                <Link key={ch.id} href={`/community/${ch.id}`} className="flex items-center gap-2 rounded-xl p-2 hover:bg-raised">
                  <Hash className="h-4 w-4 shrink-0 text-accent" />
                  <span className="flex-1 truncate text-sm font-medium">#{ch.name}</span>
                  <span className="text-xs text-muted">{ch.postCount ?? 0} posts</span>
                </Link>
              ))}
            </div>
          )}
        </Panel>
        <Panel icon={MessageSquare} title="Messages" href="/messages">
          {convs === null ? (
            <div className="flex flex-1 items-center justify-center py-4 text-sm text-muted">Loading…</div>
          ) : convs.length === 0 ? (
            <Empty text="No direct messages yet." cta="Start a conversation" href="/messages" />
          ) : (
            <div className="space-y-2">
              {convs.map((conv) => {
                const otherUid = conv.participantIds?.find((id) => id !== user.uid);
                const other = conv.participants?.[otherUid] || {};
                const unread = conv.unread?.[user.uid] || 0;
                return (
                  <Link key={conv.id} href={`/messages/${conv.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-raised">
                    <Avatar profile={other} size={36} />
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm ${unread > 0 ? "font-bold" : "font-medium"}`}>{other.displayName}</p>
                      <p className="truncate text-xs text-muted">{conv.lastMessage || "No messages yet"}</p>
                    </div>
                    {unread > 0 && (
                      <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-[rgb(5_9_20)]">
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          )}
        </Panel>
        <Panel icon={Rocket} title="Recent project updates" href="/showcase">
          {recentShowcase === null ? (
            <div className="flex flex-1 items-center justify-center py-4 text-sm text-muted">Loading…</div>
          ) : recentShowcase.length === 0 ? (
            <Empty text="Share your first robot to start the feed." cta="Open showcase" href="/showcase" />
          ) : (
            <div className="space-y-3">
              {recentShowcase.map((p) => (
                <Link key={p.id} href={`/showcase/${p.id}`} className="flex items-start gap-3 rounded-xl p-2 hover:bg-raised">
                  {p.imageURLs?.[0] ? (
                    <img src={p.imageURLs[0]} alt={p.title} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                  ) : (
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-raised">
                      <Rocket className="h-5 w-5 text-muted" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{p.title}</p>
                    <p className="text-xs text-muted">by {p.authorUsername} · {p.likeCount ?? 0} ♥</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
}
