/* eslint-disable @next/next/no-img-element */
export default function Avatar({ profile, size = 40, showStatus = false }) {
  const initials = (profile?.fullName || "?").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <span className="relative inline-block shrink-0" style={{ width: size, height: size }}>
      {profile?.photoURL ? (
        <img src={profile.photoURL} alt="" className="h-full w-full rounded-full object-cover" referrerPolicy="no-referrer" />
      ) : (
        <span className="flex h-full w-full items-center justify-center rounded-full bg-gradient-to-br from-accent to-accent2 font-display font-bold text-[rgb(5_9_20)]" style={{ fontSize: size * 0.38 }}>{initials}</span>
      )}
      {showStatus && <span className={`absolute bottom-0 right-0 h-3 w-3 rounded-full border-2 border-surface ${profile?.online ? "bg-emerald-400" : "bg-muted"}`} title={profile?.online ? "Online" : "Offline"} />}
    </span>
  );
}
