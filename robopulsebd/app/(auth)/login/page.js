"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import AuthShell from "@/components/AuthShell";
import GoogleButton from "@/components/GoogleButton";
import { useAuth, friendlyError } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";

export default function LoginPage() {
  const { signIn } = useAuth();
  const toast = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const next = searchParams.get("next") || "/dashboard";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError("");
    try { await signIn(email.trim(), password); router.replace(next); }
    catch (err) { setError(friendlyError(err)); toast.error(friendlyError(err)); }
    finally { setBusy(false); }
  }
  return (
    <AuthShell title="Welcome back" subtitle="Log in to your teams, tasks and community."
      footer={<>New to RoboPulseBD? <Link href="/signup" className="font-semibold text-accent hover:underline">Create an account</Link></>}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <div><label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" autoComplete="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><div className="flex items-center justify-between"><label className="label" htmlFor="pw">Password</label>
          <Link href="/forgot-password" className="mb-1.5 text-xs text-accent hover:underline">Forgot password?</Link></div>
          <input id="pw" type="password" autoComplete="current-password" required className="input" value={password} onChange={(e) => setPassword(e.target.value)} /></div>
        {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
        <button className="btn-primary w-full" disabled={busy || !email || !password}>{busy ? "Logging in…" : "Log in"}</button>
        <div className="flex items-center gap-3 text-xs text-muted"><span className="h-px flex-1 bg-line" />or<span className="h-px flex-1 bg-line" /></div>
        <GoogleButton label="Log in with Google" />
      </form>
    </AuthShell>
  );
}
