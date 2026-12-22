"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus, X, CalendarDays, MapPin, Clock, ChevronLeft, ChevronRight, Loader2,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import { subscribeUpcomingEvents, subscribeEventsInRange, createEvent } from "@/lib/events";
import Spinner from "@/components/Spinner";

// ── helpers ────────────────────────────────────────────────────────────────────
function fmtDate(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
}
function fmtTime(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
}
function toLocalInput(date) {
  // Returns "YYYY-MM-DDTHH:mm" for datetime-local input
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

// ── create event modal ─────────────────────────────────────────────────────────
function CreateEventModal({ onClose, onCreated }) {
  const { user, profile } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({
    title: "", description: "", location: "",
    startAt: toLocalInput(new Date(Date.now() + 86400000)),
    endAt: "",
    type: "public",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const titleRef = useRef(null);
  useEffect(() => { titleRef.current?.focus(); }, []);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e) {
    e.preventDefault(); setError("");
    if (!form.title.trim()) return setError("Title is required.");
    if (!form.startAt) return setError("Start date/time is required.");
    const startAt = new Date(form.startAt);
    const endAt = form.endAt ? new Date(form.endAt) : null;
    if (endAt && endAt <= startAt) return setError("End time must be after start time.");
    setSaving(true);
    try {
      const id = await createEvent(user, profile, { ...form, startAt, endAt });
      toast.success("Event created.");
      onCreated(id);
    } catch (err) { setError(friendlyError(err)); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true" aria-labelledby="create-event-title">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="card relative w-full max-w-lg max-h-[90dvh] overflow-y-auto p-6">
        <div className="mb-5 flex items-center justify-between">
          <h2 id="create-event-title" className="font-display text-xl font-bold">Create event</h2>
          <button onClick={onClose} className="rounded-lg p-1.5 hover:bg-raised" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <form onSubmit={submit} className="space-y-4">
          <div>
            <label className="label" htmlFor="ev-title">Title</label>
            <input ref={titleRef} id="ev-title" className="input" value={form.title} onChange={set("title")} maxLength={120} placeholder="e.g. Monthly Robotics Meetup" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="ev-start">Starts</label>
              <input id="ev-start" type="datetime-local" className="input" value={form.startAt} onChange={set("startAt")} />
            </div>
            <div>
              <label className="label" htmlFor="ev-end">Ends <span className="text-muted">(optional)</span></label>
              <input id="ev-end" type="datetime-local" className="input" value={form.endAt} onChange={set("endAt")} />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="ev-loc">Location <span className="text-muted">(optional)</span></label>
            <input id="ev-loc" className="input" value={form.location} onChange={set("location")} maxLength={200} placeholder="Online, or a physical address" />
          </div>
          <div>
            <label className="label" htmlFor="ev-desc">Description <span className="text-muted">(optional)</span></label>
            <textarea id="ev-desc" className="input resize-none" rows={3} value={form.description} onChange={set("description")} maxLength={1000} placeholder="What will happen at this event?" />
          </div>
          <fieldset>
            <legend className="label">Visibility</legend>
            {[["public", "Public", "Visible to all members."], ["team", "Team only", "Only visible to your team (Phase 5)."]].map(([v, t, d]) => (
              <label key={v} className={`mt-2 flex cursor-pointer gap-3 rounded-xl border p-3 ${form.type === v ? "border-accent bg-accent/10" : "border-line"}`}>
                <input type="radio" name="ev-type" className="mt-1 accent-[rgb(var(--accent))]" checked={form.type === v} onChange={() => setForm((f) => ({ ...f, type: v }))} />
                <span><span className="block text-sm font-medium">{t}</span><span className="text-xs text-muted">{d}</span></span>
              </label>
            ))}
          </fieldset>
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
          <div className="flex justify-end gap-3 pt-1">
            <button type="button" className="btn-ghost" onClick={onClose} disabled={saving}>Cancel</button>
            <button className="btn-primary" disabled={saving}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Creating…</> : "Create event"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── event card ─────────────────────────────────────────────────────────────────
function EventCard({ event }) {
  const start = event.startAt?.toDate ? event.startAt.toDate() : new Date(event.startAt);
  return (
    <Link href={`/events/${event.id}`} className="card flex gap-4 p-4 transition hover:border-accent">
      {/* date block */}
      <div className="flex w-14 shrink-0 flex-col items-center rounded-xl bg-accent/10 py-2 text-center">
        <span className="text-xs font-semibold uppercase text-accent">{start.toLocaleString("default", { month: "short" })}</span>
        <span className="font-display text-2xl font-bold leading-none">{start.getDate()}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-display font-semibold">{event.title}</p>
        <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
          <Clock className="h-3.5 w-3.5" />{fmtTime(event.startAt)}
          {event.endAt && <> – {fmtTime(event.endAt)}</>}
        </p>
        {event.location && (
          <p className="mt-0.5 flex items-center gap-1 text-xs text-muted">
            <MapPin className="h-3.5 w-3.5" />{event.location}
          </p>
        )}
        <div className="mt-1.5 flex items-center gap-3 text-xs text-muted">
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            {event.rsvpCounts?.going ?? 0} going
          </span>
          {(event.rsvpCounts?.maybe ?? 0) > 0 && (
            <span>{event.rsvpCounts.maybe} maybe</span>
          )}
        </div>
      </div>
    </Link>
  );
}

// ── mini calendar ──────────────────────────────────────────────────────────────
function MiniCalendar({ onSelect, selectedDate }) {
  const today = new Date();
  const [view, setView] = useState({ year: today.getFullYear(), month: today.getMonth() });
  const [calEvents, setCalEvents] = useState([]);

  useEffect(() => {
    const start = new Date(view.year, view.month, 1);
    const end = new Date(view.year, view.month + 1, 0, 23, 59, 59);
    const unsub = subscribeEventsInRange(start, end, setCalEvents);
    return unsub;
  }, [view.year, view.month]);

  const daysInMonth = new Date(view.year, view.month + 1, 0).getDate();
  const firstDow = new Date(view.year, view.month, 1).getDay();

  // Build set of days that have events
  const eventDays = new Set(
    calEvents.map((e) => {
      const d = e.startAt?.toDate ? e.startAt.toDate() : new Date(e.startAt);
      return d.getDate();
    })
  );

  function prev() { setView((v) => v.month === 0 ? { year: v.year - 1, month: 11 } : { ...v, month: v.month - 1 }); }
  function next() { setView((v) => v.month === 11 ? { year: v.year + 1, month: 0 } : { ...v, month: v.month + 1 }); }

  const isSelected = (day) => selectedDate?.getFullYear() === view.year && selectedDate?.getMonth() === view.month && selectedDate?.getDate() === day;
  const isToday = (day) => today.getFullYear() === view.year && today.getMonth() === view.month && today.getDate() === day;

  return (
    <div className="card p-4">
      <div className="mb-3 flex items-center justify-between">
        <button onClick={prev} className="rounded-lg p-1 hover:bg-raised" aria-label="Previous month"><ChevronLeft className="h-4 w-4" /></button>
        <span className="font-display text-sm font-semibold">{MONTHS[view.month]} {view.year}</span>
        <button onClick={next} className="rounded-lg p-1 hover:bg-raised" aria-label="Next month"><ChevronRight className="h-4 w-4" /></button>
      </div>
      <div className="grid grid-cols-7 text-center text-[11px] text-muted">
        {DAYS.map((d) => <span key={d} className="pb-1 font-semibold">{d[0]}</span>)}
        {Array.from({ length: firstDow }).map((_, i) => <span key={"e" + i} />)}
        {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => (
          <button
            key={day}
            onClick={() => onSelect(new Date(view.year, view.month, day))}
            className={`relative mx-auto flex h-7 w-7 items-center justify-center rounded-full text-xs transition
              ${isSelected(day) ? "bg-accent text-[rgb(5_9_20)] font-bold" : isToday(day) ? "border border-accent text-accent" : "hover:bg-raised"}`}
          >
            {day}
            {eventDays.has(day) && !isSelected(day) && (
              <span className="absolute bottom-0.5 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-accent/70" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── page ───────────────────────────────────────────────────────────────────────
export default function EventsPage() {
  const router = useRouter();
  const [events, setEvents] = useState(null);
  const [showCreate, setShowCreate] = useState(false);
  const [selectedDate, setSelectedDate] = useState(null);
  const [dayEvents, setDayEvents] = useState(null);

  useEffect(() => subscribeUpcomingEvents(setEvents), []);

  // When a calendar day is selected, load events for that day
  useEffect(() => {
    if (!selectedDate) { setDayEvents(null); return; }
    const start = new Date(selectedDate); start.setHours(0, 0, 0, 0);
    const end = new Date(selectedDate); end.setHours(23, 59, 59, 999);
    const unsub = subscribeEventsInRange(start, end, setDayEvents);
    return unsub;
  }, [selectedDate]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">Events & Calendar</h1>
          <p className="mt-1 text-muted">Upcoming meetups, workshops and community gatherings.</p>
        </div>
        <button className="btn-primary" onClick={() => setShowCreate(true)}>
          <Plus className="h-4 w-4" />Create event
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
        {/* event list */}
        <div className="space-y-4">
          {selectedDate && (
            <div className="flex items-center justify-between">
              <h2 className="font-display font-semibold">
                {selectedDate.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
              </h2>
              <button className="text-xs text-muted hover:text-ink" onClick={() => setSelectedDate(null)}>
                Clear filter ×
              </button>
            </div>
          )}

          {(selectedDate ? dayEvents : events) === null ? (
            <div className="flex justify-center py-16"><Spinner /></div>
          ) : (selectedDate ? dayEvents : events).length === 0 ? (
            <div className="card flex flex-col items-center gap-4 p-10 text-center">
              <CalendarDays className="h-10 w-10 text-muted" />
              <div>
                <p className="font-display text-lg font-semibold">{selectedDate ? "No events this day" : "No upcoming events"}</p>
                <p className="mt-1 text-sm text-muted">Create the first event and invite the community.</p>
              </div>
              <button className="btn-primary" onClick={() => setShowCreate(true)}><Plus className="h-4 w-4" />Create event</button>
            </div>
          ) : (
            <div className="space-y-3">
              {(selectedDate ? dayEvents : events).map((ev) => <EventCard key={ev.id} event={ev} />)}
            </div>
          )}
        </div>

        {/* calendar sidebar */}
        <div className="space-y-4">
          <MiniCalendar onSelect={setSelectedDate} selectedDate={selectedDate} />
          <div className="card p-4 text-sm text-muted">
            <p className="font-semibold text-ink mb-1">Quick tips</p>
            <ul className="space-y-1 text-xs">
              <li>• Dots on dates mark events.</li>
              <li>• Click a date to filter events.</li>
              <li>• Click an event to RSVP.</li>
            </ul>
          </div>
        </div>
      </div>

      {showCreate && (
        <CreateEventModal
          onClose={() => setShowCreate(false)}
          onCreated={(id) => { setShowCreate(false); router.push(`/events/${id}`); }}
        />
      )}
    </div>
  );
}
