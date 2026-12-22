import Link from "next/link";

// All phases are now complete. This component is kept as a fallback.
export const MODULES = {};

export default function ComingSoon({ slug }) {
  return (
    <div className="card mx-auto max-w-xl p-8 text-center">
      <h1 className="font-display text-2xl font-bold">Coming soon</h1>
      <p className="mt-3 text-muted">This section is not available yet.</p>
      <div className="mt-6"><Link href="/dashboard" className="btn-primary">Back to dashboard</Link></div>
    </div>
  );
}
