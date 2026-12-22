"use client";
import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, CalendarDays, Clock, MapPin, User,
  CheckCircle2, HelpCircle, XCircle, Pencil, Trash2, Loader2, Camera,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  getEvent, subscribeRsvp, subscribeRsvpCounts, subscribeEventRsvps,
  setRsvp, deleteEvent, updateEvent, uploadEventCover,
} from "@/lib/events";
import Avatar from "@/components/Avatar";
import Spinner from "@/components/Spinner";

// ── helpers ────────────────────────────────────────────────────────────────────
function fmtFull(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
}
function toLocalInput(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ── RSVP button group ──────────────────────────────────────────────────────────
function RsvpButtons({ eventId, event, user, profile }) {
  const toast = useToast();
  const [myStatus, setMyStatus] = useState(null);
  const [counts, setCounts] = useState({ going: 0, maybe: 0, not_going: 0 });
  const [busy, setBusy] = useState("");

  useEffect(() => subscribeRsvp(eventId, user.uid, setMyStatus), [eventId, user.uid]);
  useEffect(() => subscribeRsvpCounts(eventId, setCounts), [eventId]);

  async function respond(status) {
    if (busy) return;
    setBusy(status);
    try { await setRsvp(eventId, user, profile, status, event); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setBusy(""); }
  }

  const btns = [
    { status: "going", label: "Going", icon: CheckCircle2, active: "bg-emerald-500/15 text-emerald-400 border-emerald-500/40" },
    { status: "maybe", label: "Maybe", icon: HelpCircle, active: "bg-amber-500/15 text-amber-400 border-amber-500/40" },
    { status: "not_going", label: "Can't go", icon: XCircle, active: "bg-red-500/15 text-red-400 border-red-500/40" },
  ];

  return (
    <div className="card p-5 space-y-3">
      <h2 className="font-display text-base font-semibold">RSVP</h2>
      <div className="flex flex-wrap gap-2">
        {btns.map(({ status, label, icon: Icon, active }) => (
          <button
            key={status}
            onClick={() => respond(status)}
            disabled={!!busy}
            className={`btn border text-sm ${myStatus === status ? active : "border-line bg-transparent text-muted hover:text-ink"}`}
          >
            {busy === status ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon className="h-4 w-4" />}
            {label}
          </button>
        ))}
      </div>
      <div className="flex gap-4 text-xs text-muted">
        <span className="flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />{counts.going} going</span>
        <span className="flex items-center gap-1"><HelpCircle className="h-3.5 w-3.5 text-amber-400" />{counts.maybe} maybe</span>
        <span className="flex items-center gap-1"><XCircle className="h-3.5 w-3.5 text-red-400" />{counts.not_going} can't go</span>
      </div>
    </div>
  );
}

// ── attendees list ─────────────────────────────────────────────────────────────
function AttendeesList({ eventId }) {
  const [rsvps, setRsvps] = useState(null);
  useEffect(() => subscribeEventRsvps(eventId, setRsvps), [eventId]);
  const going = rsvps?.filter((r) => r.status === "going") ?? [];
  const maybe = rsvps?.filter((r) => r.status === "maybe") ?? [];
  if (!rsvps || (going.length === 0 && maybe.length === 0)) return null;
  return (
    <div className="card p-5 space-y-3">
      <h2 className="font-display text-base font-semibold">Attendees</h2>
      {going.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Going</p>
          <div className="flex flex-wrap gap-2">
            {going.map((r) => (
              <div key={r.uid} className="flex items-center gap-1.5" title={r.displayName}>
                <Avatar profile={r} size={28} />
                <span className="text-xs">{r.displayName}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {maybe.length > 0 && (
        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">Maybe</p>
          <div className="flex flex-wrap gap-2">
            {maybe.map((r) => (
              <div key={r.uid} className="flex items-center gap-1.5" title={r.displayName}>
                <Avatar profile={r} size={28} />
                <span className="text-xs">{r.displayName}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ── edit modal ─────────────────────────────────────────────────────────────────
function EditModal({ event, uid, onClose }) {
  const toast = useToast();
  const [form, setForm] = useState({
    title: event.title,
    description: event.description || "",
    location: event.location || "",
    startAt: toLocalInput(event.startAt),
    endAt: toLocalInput(event.endAt),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault(); setError("");
    if (!form.title.trim()) return setError("Title is required.");
    const startAt = new Date(form.startAt);
    const endAt = form.endAt ? new Date(form.endAt) : null;
    if (endAt && endAt <= startAt) return setError("End time must be after start time.");
    setSaving(true);
    try {
      await updateEvent(event.id, uid, { ...form, startAt, endAt });
      toast.success("Event updated.");
      onClose();
    } catch (err) { setError(friendlyError(err)); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6">
        <h2 className="mb-5 font-display text-xl font-bold">Edit event</h2>
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label" htmlFor="et">Title</label><input id="et" className="input" value={form.title} onChange={set("title")} maxLength={120} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div><label className="label" htmlFor="es">Starts</label><input id="es" type="datetime-local" className="input" value={form.startAt} onChange={set("startAt")} /></div>
            <div><label className="label" htmlFor="ee">Ends</label><input id="ee" type="datetime-local" className="input" value={form.endAt} onChange={set("endAt")} /></div>
          </div>
          <div><label className="label" htmlFor="el">Location</label><input id="el" className="input" value={form.location} onChange={set("location")} maxLength={200} /></div>
          <div><label className="label" htmlFor="ed">Description</label><textarea id="ed" className="input resize-none" rows={3} value={form.description} onChange={set("description")} maxLength={1000} /></div>
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
          <div className="flex justify-end gap-3">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn-primary" disabled={saving}>{saving ? "Saving…" : "Save changes"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function EventDetailPage() {
  const { eventId } = useParams();
  const router = useRouter();
  const { user, profile } = useAuth();
  const toast = useToast();
  const [event, setEvent] = useState(null);
  const [showEdit, setShowEdit] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [imgBusy, setImgBusy] = useState(false);
  const coverRef = { current: null };

  useEffect(() => {
    if (!eventId) return;
    getEvent(eventId).then((ev) => { if (!ev) router.replace("/events"); else setEvent(ev); });
  }, [eventId, router]);

  if (!event) return <Spinner full label="Loading event…" />;

  const isOrganiser = event.createdBy === user.uid;

  async function handleDelete() {
    if (!confirm("Delete this event? This cannot be undone.")) return;
    setDeleting(true);
    try { await deleteEvent(eventId, user.uid); toast.success("Event deleted."); router.replace("/events"); }
    catch (e) { toast.error(friendlyError(e)); setDeleting(false); }
  }

  async function pickCover(file) {
    if (!file) return;
    setImgBusy(true);
    try { const url = await uploadEventCover(eventId, user.uid, file); setEvent((ev) => ({ ...ev, coverURL: url })); toast.success("Cover updated."); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setImgBusy(false); }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link href="/events" className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
        <ArrowLeft className="h-4 w-4" />Back to events
      </Link>

      <div className="card overflow-hidden">
        {/* cover */}
        <div
          className="relative h-40 bg-gradient-to-r from-accent2/40 to-accent/40"
          style={event.coverURL ? { backgroundImage: `url(${event.coverURL})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
        >
          {isOrganiser && (
            <>
              <button
                type="button"
                onClick={() => { const inp = document.getElementById("ev-cover-inp"); inp?.click(); }}
                disabled={imgBusy}
                className="btn absolute right-3 top-3 bg-black/55 text-white hover:bg-black/70"
              >
                {imgBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                {event.coverURL ? "Change cover" : "Add cover"}
              </button>
              <input id="ev-cover-inp" type="file" accept="image/*" hidden
                onChange={(e) => { pickCover(e.target.files[0]); e.target.value = ""; }} />
            </>
          )}
        </div>

        {/* details */}
        <div className="p-5 space-y-3">
          <div className="flex items-start justify-between gap-4">
            <h1 className="font-display text-2xl font-bold">{event.title}</h1>
            {isOrganiser && (
              <div className="flex shrink-0 gap-2">
                <button className="btn-ghost gap-1.5 py-1.5 text-xs" onClick={() => setShowEdit(true)}>
                  <Pencil className="h-3.5 w-3.5" />Edit
                </button>
                <button className="btn gap-1.5 border border-red-500/40 bg-red-500/10 py-1.5 text-xs text-red-400 hover:bg-red-500/20" onClick={handleDelete} disabled={deleting}>
                  {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}Delete
                </button>
              </div>
            )}
          </div>

          <div className="space-y-1.5 text-sm text-muted">
            <p className="flex items-center gap-2"><CalendarDays className="h-4 w-4 shrink-0" />{fmtFull(event.startAt)}</p>
            {event.endAt && <p className="flex items-center gap-2"><Clock className="h-4 w-4 shrink-0" />Ends {fmtFull(event.endAt)}</p>}
            {event.location && <p className="flex items-center gap-2"><MapPin className="h-4 w-4 shrink-0" />{event.location}</p>}
            <p className="flex items-center gap-2"><User className="h-4 w-4 shrink-0" />Organised by {event.createdByName}</p>
          </div>

          {event.description && <p className="text-sm whitespace-pre-wrap">{event.description}</p>}
        </div>
      </div>

      <RsvpButtons eventId={eventId} event={event} user={user} profile={profile} />
      <AttendeesList eventId={eventId} />

      {showEdit && <EditModal event={event} uid={user.uid} onClose={() => setShowEdit(false)} />}
    </div>
  );
}
