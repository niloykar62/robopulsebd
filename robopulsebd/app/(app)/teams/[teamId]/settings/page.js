"use client";
import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowLeft, Camera, Loader2, RefreshCw, ToggleLeft, ToggleRight, Trash2, Globe, Lock,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import {
  subscribeTeam, updateTeamInfo, uploadTeamImage,
  regenerateInviteCode, toggleInviteCode, deleteTeam,
} from "@/lib/team";
import TeamAvatar from "@/components/TeamAvatar";
import Spinner from "@/components/Spinner";

const TABS = ["General", "Invite", "Danger"];
const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export default function TeamSettingsPage() {
  const { teamId } = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const toast = useToast();

  const [team, setTeam] = useState(null);
  const [tab, setTab] = useState("General");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [regenBusy, setRegenBusy] = useState(false);
  const [toggleBusy, setToggleBusy] = useState(false);
  const [error, setError] = useState("");

  // form state
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null);

  const avatarRef = useRef(null);
  const bannerRef = useRef(null);
  const [imgBusy, setImgBusy] = useState("");

  useEffect(() => {
    if (!teamId) return;
    return subscribeTeam(teamId, (t) => {
      if (!t) { router.replace("/teams"); return; }
      // redirect non-owners
      if (t.ownerId !== user?.uid) { router.replace(`/teams/${teamId}`); return; }
      setTeam(t);
      const f = { name: t.name, description: t.description || "", visibility: t.visibility };
      setForm((prev) => (prev && !sameJSON(prev, saved) ? prev : f));
      setSaved(f);
    });
  }, [teamId, user?.uid, router]);

  if (!team || !form) return <Spinner full label="Loading settings…" />;

  const dirty = !sameJSON(form, saved);
  const inviteURL = typeof window !== "undefined"
    ? `${window.location.origin}/invite/${team.inviteCode}`
    : "";

  async function handleSave(e) {
    e.preventDefault();
    setError("");
    if (!form.name.trim() || form.name.trim().length < 3) return setError("Team name must be at least 3 characters.");
    setSaving(true);
    try {
      await updateTeamInfo(teamId, form);
      toast.success("Settings saved.");
    } catch (err) {
      setError(friendlyError(err));
    } finally {
      setSaving(false);
    }
  }

  async function pickImage(kind, file) {
    if (!file) return;
    setImgBusy(kind);
    try {
      await uploadTeamImage(teamId, file, kind);
      toast.success(kind === "avatar" ? "Team photo updated." : "Banner updated.");
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setImgBusy("");
    }
  }

  async function handleRegen() {
    if (!confirm("Generate a new invite link? The old link will stop working immediately.")) return;
    setRegenBusy(true);
    try {
      await regenerateInviteCode(teamId);
      toast.success("New invite link generated.");
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setRegenBusy(false);
    }
  }

  async function handleToggle() {
    setToggleBusy(true);
    try {
      await toggleInviteCode(teamId, !team.inviteCodeEnabled);
      toast.success(team.inviteCodeEnabled ? "Invite link disabled." : "Invite link enabled.");
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setToggleBusy(false);
    }
  }

  async function handleDelete() {
    const confirmed = prompt(`Type "${team.name}" to confirm deletion. This cannot be undone.`);
    if (confirmed !== team.name) return;
    setDeleting(true);
    try {
      await deleteTeam(teamId, user.uid);
      toast.success("Team deleted.");
      router.replace("/teams");
    } catch (e) {
      toast.error(friendlyError(e));
      setDeleting(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href={`/teams/${teamId}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" />Back to team
        </Link>
        <h1 className="font-display text-3xl font-bold">Team Settings</h1>
        <p className="mt-1 text-muted">{team.name}</p>
      </div>

      <div className="flex gap-1 rounded-xl border border-line bg-surface p-1" role="tablist">
        {TABS.map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${tab === t ? "bg-accent/15 text-accent" : "text-muted hover:text-ink"}`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* ── general tab ───────────────────────────────────────────────────── */}
      {tab === "General" && (
        <form onSubmit={handleSave} className="space-y-6">
          {/* images */}
          <div className="card overflow-hidden">
            <div
              className="relative h-32 bg-gradient-to-r from-accent2/40 to-accent/40"
              style={team.bannerURL ? { backgroundImage: `url(${team.bannerURL})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}
            >
              <button
                type="button"
                onClick={() => bannerRef.current?.click()}
                disabled={!!imgBusy}
                className="btn absolute right-3 top-3 bg-black/55 text-white hover:bg-black/70"
              >
                {imgBusy === "banner" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}
                {team.bannerURL ? "Change banner" : "Add banner"}
              </button>
              <input ref={bannerRef} type="file" accept="image/*" hidden onChange={(e) => { pickImage("banner", e.target.files[0]); e.target.value = ""; }} />
            </div>
            <div className="-mt-8 flex items-end gap-4 px-5 pb-5">
              <button
                type="button"
                onClick={() => avatarRef.current?.click()}
                disabled={!!imgBusy}
                className="group relative"
                aria-label="Change team photo"
              >
                <TeamAvatar team={team} size={64} />
                <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-black/55 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
                  {imgBusy === "avatar" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
                </span>
              </button>
              <input ref={avatarRef} type="file" accept="image/*" hidden onChange={(e) => { pickImage("avatar", e.target.files[0]); e.target.value = ""; }} />
              <p className="pb-1 text-xs text-muted">Images up to 5 MB. Changes save immediately.</p>
            </div>
          </div>

          {/* text fields */}
          <div className="card space-y-5 p-5">
            <div>
              <label className="label" htmlFor="t-name">Team name</label>
              <input
                id="t-name"
                className="input"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                maxLength={60}
              />
            </div>
            <div>
              <label className="label" htmlFor="t-desc">Description</label>
              <textarea
                id="t-desc"
                className="input resize-none"
                rows={3}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                maxLength={280}
              />
            </div>

            <fieldset>
              <legend className="label">Visibility</legend>
              {[
                ["private", Lock, "Private", "New members need approval to join."],
                ["public", Globe, "Public", "Anyone with the link can join without approval."],
              ].map(([val, Icon, title, desc]) => (
                <label
                  key={val}
                  className={`mt-2 flex cursor-pointer gap-3 rounded-xl border p-3 ${form.visibility === val ? "border-accent bg-accent/10" : "border-line"}`}
                >
                  <input
                    type="radio"
                    name="vis"
                    className="mt-1 accent-[rgb(var(--accent))]"
                    checked={form.visibility === val}
                    onChange={() => setForm({ ...form, visibility: val })}
                  />
                  <span>
                    <span className="flex items-center gap-1.5 text-sm font-medium"><Icon className="h-3.5 w-3.5" />{title}</span>
                    <span className="text-xs text-muted">{desc}</span>
                  </span>
                </label>
              ))}
            </fieldset>
          </div>

          {/* save bar */}
          <div className="sticky bottom-20 z-20 flex items-center justify-end gap-3 rounded-2xl border border-line bg-surface/95 p-3 backdrop-blur md:bottom-4">
            {error && <p className="mr-auto text-sm text-red-400" role="alert">{error}</p>}
            <button type="button" className="btn-ghost" disabled={!dirty || saving} onClick={() => setForm(saved)}>Discard</button>
            <button className="btn-primary" disabled={!dirty || saving}>
              {saving ? <><Loader2 className="h-4 w-4 animate-spin" />Saving…</> : "Save changes"}
            </button>
          </div>
        </form>
      )}

      {/* ── invite tab ────────────────────────────────────────────────────── */}
      {tab === "Invite" && (
        <div className="space-y-5">
          <div className="card space-y-4 p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold">Invite link</h2>
                <p className="mt-1 text-sm text-muted">
                  Anyone who opens this link will join the team immediately,
                  bypassing the join-request queue.
                </p>
              </div>
              <button
                onClick={handleToggle}
                disabled={toggleBusy}
                className="shrink-0 text-muted hover:text-ink"
                aria-label={team.inviteCodeEnabled ? "Disable invite link" : "Enable invite link"}
              >
                {toggleBusy ? (
                  <Loader2 className="h-6 w-6 animate-spin" />
                ) : team.inviteCodeEnabled ? (
                  <ToggleRight className="h-6 w-6 text-accent" />
                ) : (
                  <ToggleLeft className="h-6 w-6" />
                )}
              </button>
            </div>

            {team.inviteCodeEnabled ? (
              <>
                <div className="flex items-center gap-2 rounded-xl border border-line bg-raised px-3 py-2">
                  <span className="min-w-0 flex-1 truncate font-mono text-xs">{inviteURL}</span>
                  <button
                    onClick={async () => { await navigator.clipboard.writeText(inviteURL); toast.success("Copied!"); }}
                    className="btn-ghost py-1.5 text-xs"
                  >
                    Copy
                  </button>
                </div>
                <button
                  onClick={handleRegen}
                  disabled={regenBusy}
                  className="btn-ghost gap-2 text-sm"
                >
                  {regenBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                  Generate new link
                </button>
                <p className="text-xs text-muted">
                  Generating a new link immediately invalidates the old one.
                </p>
              </>
            ) : (
              <p className="rounded-xl border border-dashed border-line p-4 text-center text-sm text-muted">
                Invite link is disabled. Toggle it on to allow direct joins.
              </p>
            )}
          </div>
        </div>
      )}

      {/* ── danger tab ────────────────────────────────────────────────────── */}
      {tab === "Danger" && (
        <div className="space-y-5">
          <div className="card space-y-4 border-red-500/30 p-5">
            <h2 className="flex items-center gap-2 font-display text-base font-semibold text-red-400">
              <Trash2 className="h-4 w-4" />Delete team
            </h2>
            <p className="text-sm text-muted">
              Permanently deletes the team and all its data. This cannot be undone.
              All members will lose access immediately.
            </p>
            <button
              className="btn gap-2 border border-red-500/40 bg-red-500/10 text-red-400 hover:bg-red-500/20"
              onClick={handleDelete}
              disabled={deleting}
            >
              {deleting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
              Delete this team
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
