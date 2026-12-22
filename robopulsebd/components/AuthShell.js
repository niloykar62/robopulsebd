import Logo from "./Logo";

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <main className="grid min-h-dvh lg:grid-cols-[1.05fr_1fr]">
      <section className="relative hidden overflow-hidden border-r border-line bg-surface lg:flex lg:flex-col lg:justify-between lg:p-12">
        <Logo />
        <div>
          <svg viewBox="0 0 600 120" className="mb-10 w-full" fill="none" aria-hidden>
            <path className="pulse-line" d="M0 70H170l22-52 34 98 30-70 22 24H600" stroke="rgb(var(--accent))" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          <h2 className="font-display text-4xl font-bold leading-tight">Every robot starts with a team.</h2>
          <p className="mt-4 max-w-md text-muted">Private team workspaces, an open community, tasks, events and project showcases for builders across Bangladesh.</p>
        </div>
        <p className="text-sm text-muted">Team spaces stay private. Joining always needs an owner&apos;s approval.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-10">
        <div className="w-full max-w-md">
          <div className="mb-8 lg:hidden"><Logo /></div>
          <h1 className="font-display text-3xl font-bold">{title}</h1>
          <p className="mt-2 text-sm text-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <div className="mt-6 text-center text-sm text-muted">{footer}</div>
        </div>
      </section>
    </main>
  );
}
