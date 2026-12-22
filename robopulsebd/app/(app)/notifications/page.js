"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell, CheckCheck, Users, CalendarDays, MessageSquare,
  CheckCircle2, XCircle, UserCheck,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { subscribeNotifications, markNotifRead, markAllRead } from "@/lib/notifications";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";
import { relativeTime } from "@/components/ChatMessage";

// ── icon per notification type ─────────────────────────────────────────────────
function NotifIcon({ type }) {
  const map = {
    join_approved: { Icon: CheckCircle2, cls: "text-emerald-400" },
    join_rejected: { Icon: XCircle, cls: "text-red-400" },
    event_rsvp:    { Icon: CalendarDays, cls: "text-accent" },
    new_dm:        { Icon: MessageSquare, cls: "text-accent2" },
    mention:       { Icon: UserCheck, cls: "text-amber-400" },
    team_invite:   { Icon: Users, cls: "text-accent" },
  };
  const { Icon, cls } = map[type] || { Icon: Bell, cls: "text-muted" };
  return (
    <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-raised ${cls}`}>
      <Icon className="h-4 w-4" />
    </div>
  );
}

// ── single notification row ────────────────────────────────────────────────────
function NotifRow({ notif, uid }) {
  const toast = useToast();

  async function handleRead() {
    if (!notif.read) await markNotifRead(uid, notif.id);
  }

  const inner = (
    <div
      className={`flex items-start gap-3 rounded-xl border p-3 transition
        ${notif.read ? "border-line opacity-70" : "border-accent/30 bg-accent/5"}`}
      onClick={handleRead}
    >
      <NotifIcon type={notif.type} />
      <div className="min-w-0 flex-1">
        <p className={`text-sm ${notif.read ? "" : "font-semibold"}`}>{notif.title}</p>
        {notif.body && <p className="mt-0.5 truncate text-xs text-muted">{notif.body}</p>}
        <p className="mt-1 text-xs text-muted">{relativeTime(notif.createdAt)}</p>
      </div>
      {!notif.read && <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-accent" />}
    </div>
  );

  if (notif.link) {
    return (
      <Link href={notif.link} className="block" onClick={handleRead}>
        {inner}
      </Link>
    );
  }
  return <div className="cursor-default">{inner}</div>;
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function NotificationsPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [notifs, setNotifs] = useState(null);
  const [marking, setMarking] = useState(false);

  useEffect(() => {
    if (!user) return;
    return subscribeNotifications(user.uid, setNotifs);
  }, [user?.uid]);

  const unreadCount = notifs?.filter((n) => !n.read).length ?? 0;

  async function handleMarkAll() {
    setMarking(true);
    try { await markAllRead(user.uid, notifs); toast.success("All marked as read."); }
    catch (e) { toast.error("Could not mark all as read."); }
    finally { setMarking(false); }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Notifications</h1>
          <p className="mt-1 text-muted">
            {unreadCount > 0 ? `${unreadCount} unread` : "You're all caught up."}
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            className="btn-ghost gap-2 text-sm"
            onClick={handleMarkAll}
            disabled={marking}
          >
            <CheckCheck className="h-4 w-4" />Mark all read
          </button>
        )}
      </div>

      {notifs === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : notifs.length === 0 ? (
        <div className="card flex flex-col items-center gap-4 p-10 text-center">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-raised">
            <Bell className="h-8 w-8 text-muted" />
          </div>
          <div>
            <p className="font-display text-lg font-semibold">Nothing yet</p>
            <p className="mt-1 text-sm text-muted">Join requests, RSVPs and messages will appear here.</p>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {notifs.map((n) => <NotifRow key={n.id} notif={n} uid={user.uid} />)}
        </div>
      )}
    </div>
  );
}
