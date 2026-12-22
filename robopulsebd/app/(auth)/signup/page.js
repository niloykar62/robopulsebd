"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import GoogleButton from "@/components/GoogleButton";
import { useAuth, friendlyError } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { USERNAME_RE, normalizeUsername } from "@/lib/profile";

export default function SignupPage() {
  const { signUp } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const [f, setF] = useState({ fullName: "", username: "", email: "", password: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const set = (k) => (e) => setF({ ...f, [k]: k === "username" ? normalizeUsername(e.target.value) : e.target.value });
  const usernameOk = !f.username || USERNAME_RE.test(f.username);

  async function submit(e) {
    e.preventDefault();
    if (f.password.length < 8) { setError("Use a password with at least 8 characters."); return; }
    setBusy(true); setError("");
    try {
      await signUp({ ...f, fullName: f.fullName.trim(), email: f.email.trim() });
      toast.success("Account created. Check your email to verify your address.");
      router.replace("/dashboard");
    } catch (err) { setError(friendlyError(err)); }
    finally { setBusy(false); }
  }
  return (
    <AuthShell title="Create your account" subtitle="Join teams, take part in the community and track your robotics work."
      footer={<>Already have an account? <Link href="/login" className="font-semibold text-accent hover:underline">Log in</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div><label className="label" htmlFor="fn">Full name</label>
          <input id="fn" required autoComplete="name" className="input" value={f.fullName} onChange={set("fullName")} /></div>
        <div><label className="label" htmlFor="un">Username</label>
          <input id="un" required autoComplete="username" className="input" value={f.username} onChange={set("username")} aria-invalid={!usernameOk} />
          <p className={`hint ${usernameOk ? "" : "text-red-400"}`}>3 to 20 characters: lowercase letters, numbers and underscore.</p></div>
        <div><label className="label" htmlFor="em">Email</label>
          <input id="em" type="email" required autoComplete="email" className="input" value={f.email} onChange={set("email")} /></div>
        <div><label className="label" htmlFor="pw">Password</label>
          <input id="pw" type="password" required autoComplete="new-password" className="input" value={f.password} onChange={set("password")} />
          <p className="hint">At least 8 characters.</p></div>
        {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
        <button className="btn-primary w-full" disabled={busy || !f.fullName || !f.username || !usernameOk || !f.email || !f.password}>{busy ? "Creating account…" : "Create account"}</button>
        <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
        <GoogleButton label="Sign up with Google" />
      </form>
    </AuthShell>
  );
}
