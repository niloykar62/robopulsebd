"use client";
import { useState } from "react";
import Link from "next/link";
import { MailCheck } from "lucide-react";
import AuthShell from "@/components/AuthShell";
import { useAuth, friendlyError } from "@/context/AuthContext";

export default function ForgotPage() {
  const { resetPassword } = useAuth();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function submit(e) {
    e.preventDefault(); setBusy(true); setError("");
    try { await resetPassword(email.trim()); setSent(true); }
    catch (err) { if (err?.code === "auth/user-not-found") setSent(true); else setError(friendlyError(err)); }
    finally { setBusy(false); }
  }
  return (
    <AuthShell title="Reset your password" subtitle="Enter your email and we'll send a reset link."
      footer={<Link href="/login" className="font-semibold text-accent hover:underline">Back to log in</Link>}>
      {sent ? (
        <div className="card flex items-start gap-3 p-4 text-sm"><MailCheck className="mt-0.5 h-5 w-5 shrink-0 text-accent" />
          <p>If an account exists for <b>{email}</b>, a reset link is on its way. Check your spam folder if it doesn&apos;t arrive in a few minutes.</p></div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <div><label className="label" htmlFor="e">Email</label>
            <input id="e" type="email" required className="input" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
          {error && <p className="text-sm text-red-400" role="alert">{error}</p>}
          <button className="btn-primary w-full" disabled={busy || !email}>{busy ? "Sending…" : "Send reset link"}</button>
        </form>
      )}
    </AuthShell>
  );
}
