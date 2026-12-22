// Shared team avatar component used by Teams pages and Dashboard.
export default function TeamAvatar({ team, size = 40 }) {
  if (team?.avatarURL) {
    return (
      <img
        src={team.avatarURL}
        alt={team.name}
        style={{ width: size, height: size }}
        className="shrink-0 rounded-xl object-cover"
      />
    );
  }
  const initials = (team?.name || "T")
    .split(" ")
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
  return (
    <div
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      className="flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent2/60 to-accent/60 font-display font-bold text-ink"
    >
      {initials}
    </div>
  );
}
