"use client";
import { useRef, useState } from "react";
import { Camera, Loader2 } from "lucide-react";
import { useToast } from "@/context/ToastContext";
import { friendlyError } from "@/context/AuthContext";
import { uploadProfileImage } from "@/lib/profile";
import Avatar from "./Avatar";

export default function ImageUpload({ profile }) {
  const toast = useToast();
  const [busy, setBusy] = useState("");
  const avatarRef = useRef(null);
  const coverRef = useRef(null);
  async function pick(kind, file) {
    if (!file) return;
    setBusy(kind);
    try { await uploadProfileImage(profile.uid, file, kind); toast.success(kind === "avatar" ? "Profile picture updated." : "Cover image updated."); }
    catch (e) { toast.error(friendlyError(e)); }
    finally { setBusy(""); }
  }
  return (
    <div className="card overflow-hidden">
      <div className="relative h-36 bg-gradient-to-r from-accent2/40 to-accent/40 sm:h-44" style={profile.coverURL ? { backgroundImage: `url(${profile.coverURL})`, backgroundSize: "cover", backgroundPosition: "center" } : undefined}>
        <button type="button" onClick={() => coverRef.current?.click()} disabled={!!busy} className="btn absolute right-3 top-3 bg-black/55 text-white hover:bg-black/70">
          {busy === "cover" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Camera className="h-4 w-4" />}{profile.coverURL ? "Change cover" : "Add cover"}
        </button>
        <input ref={coverRef} type="file" accept="image/*" hidden onChange={(e) => { pick("cover", e.target.files[0]); e.target.value = ""; }} />
      </div>
      <div className="-mt-10 flex items-end gap-4 px-5 pb-5">
        <button type="button" onClick={() => avatarRef.current?.click()} disabled={!!busy} className="group relative rounded-full ring-4 ring-surface" aria-label="Change profile picture">
          <Avatar profile={profile} size={84} />
          <span className="absolute inset-0 flex items-center justify-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
            {busy === "avatar" ? <Loader2 className="h-5 w-5 animate-spin" /> : <Camera className="h-5 w-5" />}
          </span>
        </button>
        <input ref={avatarRef} type="file" accept="image/*" hidden onChange={(e) => { pick("avatar", e.target.files[0]); e.target.value = ""; }} />
        <p className="pb-1 text-xs text-muted">Images up to 5 MB. Changes save immediately.</p>
      </div>
    </div>
  );
}
