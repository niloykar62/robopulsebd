"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, X, MailWarning, Search, Shield, Loader2 } from "lucide-react";
import { useAuth, friendlyError } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { setPresence } from "@/lib/profile";
import { subscribeConversations } from "@/lib/messages";
import { subscribeUnreadCount } from "@/lib/notifications";
import { isAdmin } from "@/lib/admin";
import { NAV, MOBILE_PRIMARY } from "@/lib/nav";
import Logo from "./Logo";
import Avatar from "./Avatar";
import Spinner from "./Spinner";
import ThemeToggle from "./ThemeToggle";

// ── inline search bar (sidebar) ────────────────────────────────────────────────
function SearchBar() {
  const router = useRouter();
  const [q, setQ] = useState("");
  function submit(e) {
    e.preventDefault();
    if (!q.trim()) return;
    router.push(`/search?q=${encodeURIComponent(q.trim())}`);
    setQ("");
  }
  return (
    <form onSubmit={submit} className="relative">
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
      <input
        className="input py-2 pl-9 text-sm"
        placeholder="Search…"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Global search"
      />
    </form>
  );
}

export default function AppShell({ children }) {
  const { user, profile, loading, logout, resendVerification, refreshUser } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [totalUnread, setTotalUnread] = useState(0);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [adminUser, setAdminUser] = useState(false);

  useEffect(() => { if (!loading && !user) router.replace("/login"); }, [user, loading, router]);
  useEffect(() => setOpen(false), [path]);

  useEffect(() => {
    if (!user) return;
    return subscribeConversations(user.uid, (convs) => {
      setTotalUnread(convs.reduce((sum, c) => sum + (c.unread?.[user.uid] || 0), 0));
    });
  }, [user?.uid]);

  useEffect(() => {
    if (!user) return;
    return subscribeUnreadCount(user.uid, setUnreadNotifs);
  }, [user?.uid]);

  // Check admin status once
  useEffect(() => {
    if (!user) return;
    isAdmin(user.uid).then(setAdminUser);
  }, [user?.uid]);

  const showOnline = profile?.privacy?.showOnline !== false;
  useEffect(() => {
    if (!user || !profile) return;
    const uid = user.uid;
    setPresence(uid, true, showOnline);
    const beat = setInterval(() => document.visibilityState === "visible" && setPresence(uid, true, showOnline), 60000);
    const onVis = () => setPresence(uid, document.visibilityState === "visible", showOnline);
    document.addEventListener("visibilitychange", onVis);
    window.addEventListener("pagehide", () => setPresence(uid, false));
    return () => { clearInterval(beat); document.removeEventListener("visibilitychange", onVis); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.uid, !!profile, showOnline]);

  if (loading || !user || !profile) return <Spinner full label="Loading your workspace" />;

  // Redirect banned users
  if (profile.banned) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-4 p-8 text-center">
        <Shield className="h-12 w-12 text-red-400" />
        <p className="font-display text-2xl font-bold">Account suspended</p>
        <p className="text-sm text-muted max-w-sm">
          {profile.banReason || "Your account has been suspended. Contact support if you believe this is an error."}
        </p>
        <button onClick={() => { logout(); router.replace("/login"); }} className="btn-ghost">Log out</button>
      </div>
    );
  }

  const unverified = !user.emailVerified && user.providerData.some((p) => p.providerId === "password");
  const isActive = (href) => path === href || path.startsWith(href + "/");

  async function signOut() { await setPresence(user.uid, false); await logout(); router.replace("/login"); }

  const NavLinks = ({ onNav }) => (
    <nav className="flex flex-col gap-1" aria-label="Main">
      {NAV.map(({ href, label, icon: Icon }) => {
        const dmBadge = href === "/messages" && totalUnread > 0;
        const notifBadge = href === "/notifications" && unreadNotifs > 0;
        const showBadge = dmBadge || notifBadge;
        const badgeCount = dmBadge ? totalUnread : unreadNotifs;
        return (
          <Link key={href} href={href} onClick={onNav} aria-current={isActive(href) ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive(href) ? "bg-accent/15 text-accent" : "text-muted hover:bg-raised hover:text-ink"}`}>
            <Icon className="h-[18px] w-[18px]" />
            <span className="flex-1">{label}</span>
            {showBadge && (
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-[rgb(5_9_20)]">
                {badgeCount > 99 ? "99+" : badgeCount}
              </span>
            )}
          </Link>
        );
      })}
      {adminUser && (
        <Link href="/admin" onClick={onNav}
          className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${isActive("/admin") ? "bg-accent/15 text-accent" : "text-muted hover:bg-raised hover:text-ink"}`}>
          <Shield className="h-[18px] w-[18px]" />
          <span className="flex-1">Admin</span>
        </Link>
      )}
    </nav>
  );

  const Account = () => (
    <div className="space-y-2">
      <ThemeToggle />
      <Link href={`/profile/${profile.username}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-raised">
        <Avatar profile={profile} size={36} showStatus />
        <span className="min-w-0 text-sm">
          <span className="block truncate font-semibold">{profile.fullName}</span>
          <span className="block truncate text-xs text-muted">@{profile.username}</span>
        </span>
      </Link>
      <Link href="/settings" className="btn-ghost w-full justify-start text-sm">Settings</Link>
      <button onClick={signOut} className="btn-ghost w-full justify-start"><LogOut className="h-4 w-4" />Log out</button>
    </div>
  );

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[17rem_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col gap-4 overflow-y-auto border-r border-line bg-surface p-4 md:flex">
        <div className="px-2 pt-1"><Logo /></div>
        <SearchBar />
        <div className="flex-1"><NavLinks /></div>
        <Account />
      </aside>

      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-line bg-surface/95 px-4 py-3 backdrop-blur md:hidden"
        style={{ paddingTop: "calc(0.75rem + env(safe-area-inset-top, 0px))" }}>
        <Logo size={24} />
        <div className="flex items-center gap-2">
          <Link href="/search" className="rounded-lg p-2 hover:bg-raised" aria-label="Search">
            <Search className="h-5 w-5 text-muted" />
          </Link>
          {totalUnread > 0 && (
            <Link href="/messages">
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-[rgb(5_9_20)]">
                {totalUnread > 99 ? "99+" : totalUnread}
              </span>
            </Link>
          )}
          {unreadNotifs > 0 && (
            <Link href="/notifications">
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-accent/70 px-1.5 text-[10px] font-bold text-[rgb(5_9_20)]">
                {unreadNotifs > 99 ? "99+" : unreadNotifs}
              </span>
            </Link>
          )}
          <button onClick={() => setOpen(true)} aria-label="Open menu" className="rounded-lg p-2 hover:bg-raised">
            <Menu className="h-5 w-5" />
          </button>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 md:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-0 flex h-full w-72 flex-col gap-4 overflow-y-auto bg-surface p-4">
            <div className="flex items-center justify-between">
              <Logo size={24} />
              <button onClick={() => setOpen(false)} aria-label="Close menu"><X className="h-5 w-5" /></button>
            </div>
            <SearchBar />
            <div className="flex-1"><NavLinks onNav={() => setOpen(false)} /></div>
            <Account />
          </div>
        </div>
      )}

      <div className="min-w-0 pb-24 md:pb-0">
        {unverified && (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-300">
            <MailWarning className="h-4 w-4 shrink-0" />
            <span className="flex-1">Verify your email to post and send messages. We sent a link to {user.email}.</span>
            <button className="font-semibold underline" onClick={async () => { try { await resendVerification(); toast.success("Verification email sent."); } catch (e) { toast.error(friendlyError(e)); } }}>Resend email</button>
            <button className="font-semibold underline" onClick={async () => { await refreshUser(); toast.success("Status refreshed."); }}>I&apos;ve verified</button>
          </div>
        )}
        <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8 md:py-10">{children}</main>
      </div>

      <nav className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-surface/95 backdrop-blur md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }} aria-label="Quick navigation">
        {NAV.filter((n) => MOBILE_PRIMARY.includes(n.href)).map(({ href, label, icon: Icon }) => {
          const showBadge = (href === "/messages" && totalUnread > 0) || (href === "/notifications" && unreadNotifs > 0);
          return (
            <Link key={href} href={href} className={`relative flex flex-col items-center gap-1 py-2.5 text-[11px] ${isActive(href) ? "text-accent" : "text-muted"}`}>
              <span className="relative">
                <Icon className="h-5 w-5" />
                {showBadge && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-accent" />}
              </span>
              {label.replace("Open ", "").replace("My ", "").replace(" & Projects", "")}
            </Link>
          );
        })}
        <button onClick={() => setOpen(true)} className="flex flex-col items-center gap-1 py-2.5 text-[11px] text-muted">
          <Menu className="h-5 w-5" />More
        </button>
      </nav>
    </div>
  );
}
