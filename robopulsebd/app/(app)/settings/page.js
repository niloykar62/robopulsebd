"use client";
import { useEffect, useState } from "react";
import { MailCheck, MailWarning, KeyRound } from "lucide-react";
import { useAuth, friendlyError } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { EXPERIENCE, SOCIALS, USERNAME_RE, normalizeUsername, saveProfile } from "@/lib/profile";
import ImageUpload from "@/components/ImageUpload";
import TagInput from "@/components/TagInput";

const TABS = ["Profile", "Privacy", "Account"];
const sameJSON = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const toForm = (p) => ({
  fullName: p.fullName || "", username: p.username || "", bio: p.bio || "", institution: p.institution || "",
  experience: p.experience || "Beginner", interests: p.interests || [], skills: p.skills || [],
  socials: { github: "", linkedin: "", youtube: "", facebook: "", website: "", ...(p.socials || {}) },
  privacy: { profileVisibility: "members", showOnline: true, showInstitution: true, ...(p.privacy || {}) },
});

export default function SettingsPage() {
  const { user, profile, resetPassword, resendVerification, refreshUser } = useAuth();
  const toast = useToast();
  const [tab, setTab] = useState("Profile");
  const [form, setForm] = useState(() => toForm(profile));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(() => toForm(profile));

  useEffect(() => { // pick up server changes only when the form has no unsaved edits
    const next = toForm(profile);
    setForm((f) => (sameJSON(f, saved) ? next : f));
    setSaved(next);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile]);

  const dirty = !sameJSON(form, saved);
  const set = (k) => (e) => setForm({ ...form, [k]: k === "username" ? normalizeUsername(e.target.value) : e.target.value });
  const setSocial = (k) => (e) => setForm({ ...form, socials: { ...form.socials, [k]: e.target.value } });
  const setPrivacy = (k, v) => setForm({ ...form, privacy: { ...form.privacy, [k]: v } });

  async function save(e) {
    e.preventDefault(); setError("");
    if (!form.fullName.trim()) return setError("Enter your full name.");
    if (!USERNAME_RE.test(form.username)) return setError("Username must be 3 to 20 characters: lowercase letters, numbers, underscore.");
    for (const s of SOCIALS) {
      const v = form.socials[s.key].trim();
      if (v && !/^https?:\/\//i.test(v)) return setError(`${s.label} link must start with https://`);
    }
    setSaving(true);
    try {
      const { username, ...rest } = form;
      const socials = Object.fromEntries(Object.entries(form.socials).map(([k, v]) => [k, v.trim()]));
      await saveProfile(profile.uid, { ...rest, username, fullName: form.fullName.trim(), bio: form.bio.trim(), institution: form.institution.trim(), socials }, profile.username);
      toast.success("Changes saved.");
    } catch (err) { setError(friendlyError(err)); toast.error(friendlyError(err)); }
    finally { setSaving(false); }
  }

  const SaveBar = () => (
    <div className="sticky bottom-20 z-20 flex items-center justify-end gap-3 rounded-2xl border border-line bg-surface/95 p-3 backdrop-blur md:bottom-4">
      {error && <p className="mr-auto text-sm text-red-400" role="alert">{error}</p>}
      <button type="button" className="btn-ghost" disabled={!dirty || saving} onClick={() => { setForm(saved); setError(""); }}>Discard</button>
      <button className="btn-primary" disabled={!dirty || saving}>{saving ? "Saving…" : "Save changes"}</button>
    </div>
  );

  const verified = user.emailVerified;
  const hasPassword = user.providerData.some((p) => p.providerId === "password");

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <h1 className="font-display text-3xl font-bold">Settings</h1>
      <div className="flex gap-1 rounded-xl bg-surface p-1 border border-line" role="tablist">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`flex-1 rounded-lg px-3 py-2 text-sm font-medium transition ${tab === t ? "bg-accent/15 text-accent" : "text-muted hover:text-ink"}`}>{t}</button>
        ))}
      </div>

      {tab === "Profile" && (
        <form onSubmit={save} className="space-y-6">
          <ImageUpload profile={profile} />
          <div className="card space-y-5 p-5">
            <div className="grid gap-5 sm:grid-cols-2">
              <div><label className="label" htmlFor="fn">Full name</label><input id="fn" className="input" value={form.fullName} onChange={set("fullName")} maxLength={60} /></div>
              <div><label className="label" htmlFor="un">Username</label><input id="un" className="input" value={form.username} onChange={set("username")} maxLength={20} />
                <p className="hint">Your profile is found by @{form.username || "username"}.</p></div>
            </div>
            <div><label className="label" htmlFor="bio">Biography</label><textarea id="bio" rows={3} maxLength={280} className="input resize-none" value={form.bio} onChange={set("bio")} placeholder="What do you build, and what do you want to learn?" />
              <p className="hint text-right">{form.bio.length}/280</p></div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div><label className="label" htmlFor="inst">Institution or organization <span className="text-muted">(optional)</span></label><input id="inst" className="input" value={form.institution} onChange={set("institution")} maxLength={80} /></div>
              <div><label className="label" htmlFor="exp">Experience level</label>
                <select id="exp" className="input" value={form.experience} onChange={set("experience")}>{EXPERIENCE.map((x) => <option key={x}>{x}</option>)}</select></div>
            </div>
            <div><label className="label" htmlFor="int">Robotics interests</label><TagInput id="int" value={form.interests} onChange={(v) => setForm({ ...form, interests: v })} placeholder="e.g. Line following, Drones" /></div>
            <div><label className="label" htmlFor="sk">Skills</label><TagInput id="sk" value={form.skills} onChange={(v) => setForm({ ...form, skills: v })} placeholder="e.g. Arduino, ESP32, ROS, Python" /></div>
          </div>
          <div className="card space-y-4 p-5">
            <h2 className="font-display text-lg font-semibold">Social links</h2>
            {SOCIALS.map((s) => (
              <div key={s.key}><label className="label" htmlFor={s.key}>{s.label}</label><input id={s.key} type="url" className="input" value={form.socials[s.key]} onChange={setSocial(s.key)} placeholder={s.placeholder} /></div>
            ))}
          </div>
          <div className="card p-5"><h2 className="font-display text-lg font-semibold">Teams, projects and achievements</h2>
            <p className="mt-1 text-sm text-muted">These fill in automatically once you join teams (Phase 2), share projects and win competitions (Phase 6).</p></div>
          <SaveBar />
        </form>
      )}

      {tab === "Privacy" && (
        <form onSubmit={save} className="space-y-6">
          <div className="card space-y-6 p-5">
            <fieldset>
              <legend className="label">Who can view your profile</legend>
              {[["members", "All signed-in members", "Appears in search and can be opened by anyone with an account."], ["private", "Only me", "Your profile is hidden from other members and from search."]].map(([v, t, d]) => (
                <label key={v} className={`mt-2 flex cursor-pointer gap-3 rounded-xl border p-3 ${form.privacy.profileVisibility === v ? "border-accent bg-accent/10" : "border-line"}`}>
                  <input type="radio" name="vis" className="mt-1 accent-[rgb(var(--accent))]" checked={form.privacy.profileVisibility === v} onChange={() => setPrivacy("profileVisibility", v)} />
                  <span><span className="block text-sm font-medium">{t}</span><span className="text-xs text-muted">{d}</span></span>
                </label>
              ))}
            </fieldset>
            {[["showOnline", "Show my online status", "Others see a green dot when you're active. Turn off to appear offline."], ["showInstitution", "Show my institution", "Display your institution on your profile."]].map(([k, t, d]) => (
              <label key={k} className="flex cursor-pointer items-start justify-between gap-4">
                <span><span className="block text-sm font-medium">{t}</span><span className="text-xs text-muted">{d}</span></span>
                <input type="checkbox" role="switch" className="mt-1 h-5 w-5 accent-[rgb(var(--accent))]" checked={!!form.privacy[k]} onChange={(e) => setPrivacy(k, e.target.checked)} />
              </label>
            ))}
          </div>
          <p className="text-sm text-muted">Private team content is never affected by these settings. It stays visible only to that team&apos;s approved members.</p>
          <SaveBar />
        </form>
      )}

      {tab === "Account" && (
        <div className="space-y-6">
          <div className="card space-y-4 p-5">
            <h2 className="font-display text-lg font-semibold">Email</h2>
            <div className="flex flex-wrap items-center gap-3 text-sm">
              {verified ? <MailCheck className="h-5 w-5 text-emerald-400" /> : <MailWarning className="h-5 w-5 text-amber-400" />}
              <span className="font-medium">{user.email}</span>
              <span className={`rounded-full px-2.5 py-0.5 text-xs ${verified ? "bg-emerald-500/15 text-emerald-400" : "bg-amber-500/15 text-amber-400"}`}>{verified ? "Verified" : "Not verified"}</span>
            </div>
            {!verified && (
              <div className="flex flex-wrap gap-2">
                <button className="btn-ghost" onClick={async () => { try { await resendVerification(); toast.success("Verification email sent."); } catch (e) { toast.error(friendlyError(e)); } }}>Resend verification email</button>
                <button className="btn-ghost" onClick={async () => { await refreshUser(); toast.success("Status refreshed."); }}>I&apos;ve verified</button>
              </div>
            )}
          </div>
          <div className="card space-y-3 p-5">
            <h2 className="flex items-center gap-2 font-display text-lg font-semibold"><KeyRound className="h-5 w-5 text-accent" />Password</h2>
            {hasPassword ? (
              <>
                <p className="text-sm text-muted">We&apos;ll email you a secure link to set a new password.</p>
                <button className="btn-ghost" onClick={async () => { try { await resetPassword(user.email); toast.success("Password reset email sent."); } catch (e) { toast.error(friendlyError(e)); } }}>Email me a reset link</button>
              </>
            ) : <p className="text-sm text-muted">You sign in with Google, so there is no RoboPulseBD password to manage.</p>}
          </div>
        </div>
      )}
    </div>
  );
}
