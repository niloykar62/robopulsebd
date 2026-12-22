export default function Logo({ size = 28, text = true }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
        <rect x="1" y="1" width="30" height="30" rx="9" stroke="rgb(var(--accent))" strokeWidth="2" />
        <path d="M5 17h6l3-8 4 15 3-7h6" stroke="rgb(var(--accent))" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      {text && <span className="font-display text-xl font-bold tracking-tight">RoboPulse<span className="text-accent">BD</span></span>}
    </span>
  );
}
